"""Extract the z0MGS WISE W3 brightness field on the existing M31 W1 grid."""
from pathlib import Path
import array
import base64
import hashlib
import importlib.util
import math
import sys

SOURCE = 'https://irsa.ipac.caltech.edu/data/WISE/z0MGS/images/PGC2557/PGC2557_w3_gauss15.fits'
DIGEST = 'd29769c015f165c64e2fe9008870e9cf24557b2b32340d51b02e5c950b200ecf'


def download():
    # Reuse only the W1 reader's FITS range requests and grid validation.
    # The W1 build entry point never runs, so its data file remains untouched.
    path = Path(__file__).with_name('build-surface.py')
    spec = importlib.util.spec_from_file_location("m31_surface", path)
    reader = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(reader)
    reader.URL = SOURCE
    return reader.download()


def encode(raw):
    if len(raw) != 2048 * 1024 * 8 or hashlib.sha256(raw).hexdigest() != DIGEST:
        raise ValueError('Unexpected W3 data. Check the FITS product and sampling grid.')
    cells = array.array('d', raw)
    if sys.byteorder == 'little':
        cells.byteswap()
    # Retain negative fluctuations and all bright sources. No interpolation,
    # foreground mask, continuum subtraction or star formation calibration.
    packed = bytearray()
    for i in range(0, len(cells), 2):
        brightness = (cells[i] + cells[i + 1]) / 2
        packed.append(round(23 * math.asinh(brightness / 0.04)) + 36)
    return packed


JS = """// z0MGS DR1, Leroy et al. (2019), doi:10.26131/IRSA6. See W3.md.
// WISE 12 micron surface brightness, including stellar continuum.
(()=>{
  const raw=atob([
    @PAYLOAD@
  ].join(''));
  const lut=Float32Array.from({length:256},(_,i)=>.04*Math.sinh((i-36)/23));
  const data=new Float32Array(raw.length);
  for(let i=0;i<data.length;i++)data[i]=lut[raw.charCodeAt(i)];
  window.M31_DUST={
    width:1024,height:1024,ra:10.68465,dec:41.268978,degPerPixel:11/3600,
    x0:511.5,y0:511.75,projection:'TAN',frame:'J2000',band:'WISE W3',microns:12,
    unit:'MJy/sr',fwhmArcsec:15,data
  };
})();
"""


if __name__ == '__main__':
    raw = Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else download()
    payload = base64.b64encode(encode(raw)).decode('ascii')
    pieces = (repr(payload[i:i+2048]) for i in range(0, len(payload), 2048))
    out = Path(__file__).with_name('m31-dust.js')
    out.write_text(JS.replace('@PAYLOAD@', ',\n    '.join(pieces)), encoding='utf-8')
    print(f'{out.name} ({out.stat().st_size:,} bytes)')
