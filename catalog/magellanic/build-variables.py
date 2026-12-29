"""Project OGLE variable-star directions near both Magellanic Clouds."""
from base64 import b64encode
from hashlib import sha256
from math import cos, hypot, radians, sin
from pathlib import Path
from struct import pack
from sys import argv
from urllib.request import urlopen

# J2000 center (degrees), nominal radius and adopted distance (light-years).
FIELDS = {
    'lmc': (80.894, -69.756, 16000, 160000),
    'smc': (13.187, -72.829, 9000, 200000),
}
SHA256 = {
    'lmc-cep': 'a76880c2e2ed096ac30496a9ca80bdfa4f3471178391440dd97c899984c6ac7a',
    'lmc-rrlyr': '8f748548eef2c7d15de4bbb16e038543ccaa09755504109270f01b9551a25c74',
    'smc-cep': '9467eeaff8344070f880182065ef9c92eebd1f57c1ac439a011a1b9892d9158d',
    'smc-rrlyr': '625ff30058dc5545c840cf9c614c1b5e773526f612bc933d783f67d987682e97',
}


def read(cloud, family):
    key = f'{cloud}-{family}'
    if len(argv) > 1:
        raw = (Path(argv[1]) / (key + '-ident.dat')).read_bytes()
    else:
        url = f'https://ogle.astrouw.edu.pl/ogle/ogle4/OCVS/{cloud}/{family}/ident.dat'
        with urlopen(url, timeout=60) as stream:
            raw = stream.read(10000000)
    if sha256(raw).hexdigest() != SHA256[key]:
        raise ValueError(f'Check the updated OGLE file before rebuilding {key}.')
    return raw.decode('ascii').splitlines()


def angle(text):
    a, b, c = map(float, text.lstrip('+-').split(':'))
    return radians(a + b / 60 + c / 3600) * (-1 if text[0] == '-' else 1)


def extract(cloud, family):
    ra0, dec0, radius, distance = FIELDS[cloud]
    ra0, dec0 = radians(ra0), radians(dec0)
    stars = bytearray()
    rows = read(cloud, family)
    for row in rows:
        name, _, h, d = row.split()[:4]
        if not name.startswith(f'OGLE-{cloud.upper()}-{family.upper()}-'):
            raise ValueError(name)
        ra, dec = 15 * angle(h), angle(d)
        # Intersect each measured direction with the same tangent plane.
        da = ra - ra0
        z = cos(dec0) * cos(dec) * cos(da) + sin(dec0) * sin(dec)
        if z <= 0:
            continue
        x = cos(dec) * sin(da) / z * distance / radius
        y = (cos(dec0) * sin(dec) - sin(dec0) * cos(dec) * cos(da)) / z * distance / radius
        if hypot(x, y) <= 1:
            stars += pack('<hh', round(x * 32767), round(y * 32767))
    print(cloud, family, len(stars) // 4, 'of', len(rows))
    return stars


def build():
    raw, groups = bytearray(), []
    for cloud in FIELDS:
        counts = []
        for family in ('cep', 'rrlyr'):
            stars = extract(cloud, family)
            counts.append(len(stars) // 4)
            raw.extend(stars)
        groups.append(f'{cloud}:{{cep:next({counts[0]}),rr:next({counts[1]})}}')
    text = b64encode(raw).decode('ascii')
    chunks = (repr(text[i:i + 2048]) for i in range(0, len(text), 2048))
    script = """// Sky positions from the OGLE Collection of Variable Stars.
// Soszynski et al. (2015, 2016, 2017, 2019). See README.md.
(()=>{
  const raw=atob([
    @PAYLOAD@
  ].join(''));
  let i=0;
  function next(n){
    const offsets=new Int16Array(n*2);
    for(let j=0;j<offsets.length;j++)offsets[j]=raw.charCodeAt(i++)|(raw.charCodeAt(i++)<<8);
    return offsets;
  }
  window.MAGELLANIC={@GROUPS@};
})();
"""
    result = script.replace('@PAYLOAD@', ',\n    '.join(chunks)).replace('@GROUPS@', ','.join(groups))
    out = Path(__file__).with_name('variables.js')
    out.write_text(result, encoding='ascii')
    print(out.name, len(result), sha256(result.encode('ascii')).hexdigest())


if __name__ == '__main__':
    build()
