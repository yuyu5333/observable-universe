"""Extract and bin calibrated WISE W1 surface brightness from the z0MGS FITS."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import array
import base64
import hashlib
import math
import re
import subprocess
import sys

URL = 'https://irsa.ipac.caltech.edu/data/WISE/z0MGS/images/PGC2557/PGC2557_w1_gauss15.fits'
SIZE = 5820
START = (SIZE - 2048) // 2


def ranges(request, cap):
    return subprocess.check_output(['curl', '--fail', '--silent', '--show-error',
                                    '--connect-timeout', '10', '--max-time', '100',
                                    '--max-filesize', str(cap), '--range', request, URL])


def fetch(start):
    # Fetch alternate rows of the central square from the uncompressed primary data array.
    offsets = [5760 + 8 * ((start + k) * SIZE + START) for k in range(0,256,2)]
    payload = ranges(','.join(f'{x}-{x + 16383}' for x in offsets), 2145000)
    fields = re.findall(rb'(?is)Content-range: bytes (\d+)-(\d+)/\d+\r\n\r\n(.{16384})', payload)
    if [(int(a), int(b)) for a, b, row in fields] != [(x, x + 16383) for x in offsets]:
        raise ValueError(f'Invalid byte ranges for row {start}: {payload[:130]!r}')
    print(f'Fetched {len(fields)} rows from {start}', flush=True)
    return b''.join(record[2] for record in fields)


def download():
    hdr = ranges('0-5759', 5760)
    fields = {hdr[i:i + 8].strip().decode(): hdr[i+10:i+80].split(b' / ')[0].strip().decode()
              for i in range(0, 5760, 80) if hdr[i+8:i+10] == b'= '}
    if not (fields['BITPIX'] == '-64' and fields['NAXIS1'] == fields['NAXIS2'] == '5820'
            and 'MJY/SR' in fields['BUNIT'] and 'TAN' in fields['CTYPE1']
            and float(fields['CRVAL1']) == 10.68465 and float(fields['CRVAL2']) == 41.268978
            and float(fields['CRPIX1']) == float(fields['CRPIX2']) == 2910.5
            and abs(float(fields['CD1_1']) + 5.5/3600) < 1e-12
            and abs(float(fields['CD2_2']) - 5.5/3600) < 1e-12):
        raise ValueError('Unexpected FITS geometry or units')
    with ThreadPoolExecutor(2) as pool:
        return b''.join(pool.map(fetch, range(START, START + 2048, 256)))


def extract(source):
    if hashlib.sha256(source).hexdigest() != '02aee99d32520c03fdd329b7fe454fc18241db207497c3ec7a9471c6a12ffe43':
        raise ValueError('Unexpected FITS values. Verify source and sampling before refreshing.')
    grid = array.array('d', source)
    if sys.byteorder == 'little':
        grid.byteswap()
    values = bytearray()
    for i in range(0, len(grid), 2):
        # Mean of pairs preserves the surface-brightness unit (MJy/sr).
        flux = (grid[i] + grid[i + 1]) / 2
        # Keep signed sky-noise samples. A 0.05 step gives about 2.5% peak
        # relative rounding at high intensity and <0.00021 MJy/sr at zero.
        values.append(round(20 * math.asinh(flux / 0.008)) + 44)
    if len(values) != 1024**2:
        raise ValueError('Incomplete field')
    return values


JS = """// z0MGS DR1, Leroy et al. (2019), doi:10.26131/IRSA6. WISE W1 surface brightness.
// TAN J2000. Column index increases west, row index increases north. See README.md.
(()=>{
  const raw=atob([
    @PAYLOAD@
  ].join(''));
  const lut=Float32Array.from({length:256},(_,i)=>.008*Math.sinh((i-44)/20));
  const data=new Float32Array(raw.length);
  for(let i=0;i<data.length;i++)data[i]=lut[raw.charCodeAt(i)];
  window.M31_FLUX={
    width:1024,height:1024,ra:10.68465,dec:41.268978,degPerPixel:11/3600,
    x0:511.5,y0:511.75,projection:'TAN',frame:'J2000',band:'WISE W1',microns:3.4,
    unit:'MJy/sr',fwhmArcsec:15,data
  };
})();
"""


if __name__ == '__main__':
    raw = Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else download()
    payload = base64.b64encode(extract(raw)).decode('ascii')
    pieces = (repr(payload[i:i+2048]) for i in range(0, len(payload), 2048))
    out = Path(__file__).with_name('m31-flux.js')
    out.write_text(JS.replace('@PAYLOAD@', ',\n    '.join(pieces)), encoding='utf-8')
    print(f'{out.name} ({out.stat().st_size:,} bytes)')
