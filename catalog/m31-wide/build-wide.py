"""Build the offline M31 wide-field sample from Massey et al. (2016), Table 5."""
from argparse import ArgumentParser
from base64 import b64encode
from collections import Counter
from hashlib import sha256
from pathlib import Path
import struct
import subprocess
import urllib.parse

COLUMNS = 'LGGS,RAJ2000,DEJ2000,Vmag,e_Vmag,B-V,e_B-V,Cwd,Mm'
URL = 'https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?' + urllib.parse.urlencode({
    '-source': 'J/AJ/152/62/catalog',
    'Gal': 'M31',
    '-out': COLUMNS,
    '-out.max': '400000',
})


def units(text, scale):
    """Hundredths of a second of RA time, or tenths of an arcsecond of Dec."""
    h, m, s = text.split()
    return (3600 * int(h) + 60 * int(m)) * scale + round(float(s) * scale)


def encode(row):
    label, ra, dec, v, ev, bv, ebv, cwd, member = row
    v, ev, bv, ebv = [round(float(f) * 1000) for f in (v, ev, bv, ebv)]
    if cwd != 'I' or ev > 100 or ebv > 150 or not -500 <= bv <= 2500:
        return None
    if member == '0' or (v < 17000 and member != '1'):
        return None
    a = units(ra, 100) - 220000
    d = units(dec, 10) - 1420000
    # Names retain the earlier coordinates. Encode the exact differences,
    # including cases where LGGS names have a seconds field rounded to 60.
    ra_old = units(f'{label[1:3]} {label[3:5]} {label[5:10]}', 100)
    dec_old = units(f'{label[11:13]} {label[13:15]} {label[15:19]}', 10)
    dec_adjust = dec_old - (d + 1420000)
    if not (len(label) == 19 and label.startswith('J00') and ra_old == a + 220001
            and 0 <= dec_adjust <= 2 and member in ('', '1', '2', '3')
            and 0 <= a < 131072 and 0 <= d < 131072 and 16000 <= v < 24192):
        raise ValueError(f'Source outside the encoding range: {label}')
    v_flags = ((v - 16000) | ((a >> 16) << 13) | ((d >> 16) << 14)
               | (int(label[15:17] == '60') << 15))
    color_flags = (bv + 500) | (dec_adjust << 12) | (int(member or 0) << 14)
    err_flags = ev | (int(label[5:7] == '60') << 7)
    packed = struct.pack('<HHHHBB', a & 65535, d & 65535, v_flags, color_flags, err_flags, ebv)
    return v, label, member, packed


def select(source):
    text = source.decode('utf-8')
    if COLUMNS.replace(',', '\t') not in text or '#Name: J/AJ/152/62/catalog' not in text:
        raise ValueError('Check source schema and catalog')
    rows = [line for line in text.splitlines() if line.startswith('J00')]
    if len(rows) != 371781:
        raise ValueError('Missing M31 rows')
    points = []
    for line in rows:
        record = encode([f.strip() for f in line.split('\t')])
        if record:
            points.append(record)
    if Counter(record[2] for record in points) != {'1': 641, '2': 33, '3': 28, '': 120006}:
        raise ValueError('Unexpected sample counts')
    return b''.join(record[-1] for record in sorted(points))


# All packed entries are 10 bytes. Keep the reported decimal precision,
# including the one-sigma errors and the original LGGS identifier.
JS = r"""// LGGS M31 field. Massey et al. (2006, 2016), via CDS VizieR J/AJ/152/62.
// These are field detections. See README.md for selection and membership.
(()=>{
  const raw=atob([
    @PAYLOAD@
  ].join(''));
  const bytes=new DataView(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer);
  const count=bytes.byteLength/10, data=new Float64Array(count*4);
  for(let i=0;i<count;i++){
    const p=i*10,v=bytes.getUint16(p+4,true),bv=bytes.getUint16(p+6,true);
    const ra=220000+bytes.getUint16(p,true)+((v>>13)&1)*65536;
    const dec=1420000+bytes.getUint16(p+2,true)+((v>>14)&1)*65536;
    data[i*4]=ra/24000;
    data[i*4+1]=dec/36000;
    data[i*4+2]=(16000+(v&8191))/1000;
    data[i*4+3]=((bv&4095)-500)/1000;
  }
  const pad=(n,w=2)=>String(n).padStart(w,'0');
  const namePart=(value,scale,carry)=>{
    const minutes=Math.floor(value/(scale*60))-carry, seconds=value-minutes*60*scale;
    return pad(Math.floor(minutes/60))+pad(minutes%60)+pad(Math.floor(seconds/scale))+
      '.'+pad(seconds%scale,scale===100?2:1);
  };
  window.M31_WIDE=data;
  window.m31WideId=i=>{
    if(!Number.isInteger(i)||i<0||i>=count)return null;
    const p=i*10, ra=Math.round(data[4*i]*24000)+1;
    const dec=Math.round(data[4*i+1]*36000)+((bytes.getUint8(p+7)>>4)&3);
    return 'LGGS J'+namePart(ra,100,bytes.getUint8(p+8)>>7)+'+'+namePart(dec,10,bytes.getUint8(p+5)>>7);
  };
  window.m31WideInfo=i=>{
    const id=window.m31WideId(i);
    if(!id)return null;
    return {id,vError:(bytes.getUint8(i*10+8)&127)/1000,bvError:bytes.getUint8(i*10+9)/1000,
      membership:(bytes.getUint8(i*10+7)>>6)||null};
  };
})();
"""


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('tsv', type=Path, nargs='?', help='Optional local copy of the VizieR response')
    path = parser.parse_args().tsv
    source = path.read_bytes() if path else subprocess.check_output([
        'curl', '--connect-timeout', '15', '--max-time', '240', '--max-filesize', '40000000',
        '--fail', '--location', '--silent', '--show-error', '--compressed', URL])
    packed = select(source)
    payload = b64encode(packed).decode('ascii')
    chunks = (repr(payload[i:i + 2048]) for i in range(0, len(payload), 2048))
    out = Path(__file__).with_name('m31-wide.js')
    out.write_text(JS.replace('@PAYLOAD@', ',\n    '.join(chunks)), encoding='utf-8')
    print(f'{len(packed) // 10:,} sources, {out.stat().st_size:,} bytes, SHA-256 of records {sha256(packed).hexdigest()}')


if __name__ == '__main__':
    main()
