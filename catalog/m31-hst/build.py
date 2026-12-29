"""Extract the COSMOS Hubble field from Williams et al. (2014), Table 5."""

import argparse
import hashlib
import math
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

TABLE = 'J/ApJS/215/9/table5'
RA, DEC = 11.645191, 42.195580  # AP 1184, Johnson et al. (2015), Table 2
RADIUS = 120  # arcseconds
COLUMNS = 'RAJ2000 DEJ2000 F475W F814W q_F475W q_F814W s_F475W s_F814W'.split()
URL = 'https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?' + urlencode({
    '-source': TABLE, '-out.max': 150000, '-out': ','.join(COLUMNS),
    'q_F475W': 'T', 'q_F814W': 'T', 's_F475W': '>=15', 's_F814W': '>=15',
    '-c': f'{RA:.6f} {DEC:.6f}', '-c.rs': RADIUS,
})

HEADER = """// NASA/ESA HST, PHAT, Williams et al. (2014), Table 5, via CDS VizieR.
// https://doi.org/10.26093/cds/vizier.22150009
// Within 120 arcsec of AP 1184. Both optical bands require GST=T and S/N >= 15.
// J2000 RA, Dec (degrees), F475W, F814W (ACS Vega magnitudes). Brightest F475W first.
// Row numbers are local identifiers. See source.md for the query and provenance.
window.M31_HST = (() => {
  const packed = '"""
FOOTER = """';
  const stars = new Array(packed.length / 18 * 4);
  for (let i = 0, j = 0; i < packed.length; i += 18) {
    stars[j++] = (116000000000 + parseInt(packed.slice(i, i+6), 36)) / 1e10;
    stars[j++] = (421600000000 + parseInt(packed.slice(i+6, i+12), 36)) / 1e10;
    stars[j++] = parseInt(packed.slice(i+12, i+15), 36) / 1000;
    stars[j++] = parseInt(packed.slice(i+15, i+18), 36) / 1000;
  }
  return stars;
})();
"""


def separation(ra, dec):
    """Great-circle separation from AP 1184 in arcseconds."""
    d1, d2 = math.radians(DEC), math.radians(dec)
    h = math.sin((d2-d1)/2)**2 + math.cos(d1)*math.cos(d2)*math.sin(math.radians(ra-RA)/2)**2
    return 7200 * math.degrees(math.asin(math.sqrt(h)))


def read_stars(tsv):
    lines = tsv.splitlines()
    if [line for line in lines if line.startswith('#Name: ')][-1:] != ['#Name: ' + TABLE]:
        raise ValueError('Expected only the real PHAT photometry table')
    fields = [line.split('\t') for line in lines if line.strip() and not line.startswith('#')]
    if fields[0] != COLUMNS or fields[1][:4] != ['deg', 'deg', 'mag', 'mag']:
        raise ValueError('Unexpected columns or units')
    stars = []
    for row in fields[3:]:
        ra, dec, g, i = map(float, row[:4])
        if row[4:6] != ['T', 'T'] or not all(float(q) >= 15 for q in row[6:8]):
            raise ValueError('Unexpected quality flags or S/N')
        if not (0 < g < 40 and 0 < i < 40 and separation(ra, dec) <= RADIUS):
            raise ValueError('Unexpected magnitude or position')
        stars.append((g, i, ra, dec))
    if len(stars) != 76600 or len({s[2:] for s in stars}) != len(stars):
        raise ValueError('Catalog changed, truncated or duplicated')
    return sorted(stars)


def digits(value, width):
    """Store fixed-width integers using only ASCII letters and digits."""
    if not 0 <= value < 36**width:
        raise ValueError('Value does not fit')
    result = ''
    for _ in range(width):
        value, r = divmod(value, 36)
        result = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + result
    return result


def serialize(stars):
    return HEADER + ''.join(
        digits(round(ra*1e10)-116000000000, 6) + digits(round(dec*1e10)-421600000000, 6)
        + digits(round(g*1000), 3) + digits(round(i*1000), 3)
        for g, i, ra, dec in stars
    ) + FOOTER


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tsv', nargs='?', type=Path, help='Local VizieR TSV from the same query')
    args = parser.parse_args()
    if args.tsv:
        payload = args.tsv.read_bytes()
    else:
        print(URL)
        with urlopen(URL, timeout=180) as response:
            payload = response.read(11_000_000)
    stars = read_stars(payload.decode('utf-8'))
    data = serialize(stars).encode('ascii')
    output = Path(__file__).with_name('phat.js')
    output.write_bytes(data)
    print(f'{len(stars):,} sources in {output.name}, {len(data):,} bytes')
    print('SHA-256', hashlib.sha256(data).hexdigest())
