"""Rebuild the 2MRS layer from the NASA HEASARC public TDAT file."""
import argparse
import gzip
import hashlib
import json
import re
from pathlib import Path
from urllib.request import urlopen

URL = 'https://heasarc.gsfc.nasa.gov/FTP/heasarc/dbase/tdat_files/heasarc_twomassrsc.tdat.gz'
DIGEST = '7ae5f2560b4abc4d6857a665139ffcd77f870a4be90a5501c46e9d7c702e75e7'
H0 = 70  # km/s/Mpc, adopted for this visualization
MLY_PER_MPC = 3.26156
C = 299792.458  # km/s


def read_catalog(compressed):
    if hashlib.sha256(compressed).hexdigest() != DIGEST:
        raise ValueError("Source differs from the 2020-09-30 HEASARC snapshot. Check the new release.")
    header, body = gzip.decompress(compressed).decode().split('<DATA>\n')
    columns = header.split('line[1] = ')[1].splitlines()[0].split()
    records = body.split('<END>')[0].splitlines()
    points = []
    measured = 0
    for line in records:
        row = dict(zip(columns, line.split('|')))
        if not row['radial_velocity']:
            continue
        measured += 1
        v = int(row['radial_velocity'])
        if not 500 < v < 0.1 * C:
            continue
        ra, dec = float(row['ra']), float(row['dec'])
        if not (0 <= ra < 360 and -90 <= dec <= 90):
            raise ValueError(row['name'])
        name = re.fullmatch(r'2MASS J(\d{8}[+-]\d{7})', row['name'])
        if not name:
            raise ValueError(row['name'])
        other = re.fullmatch(r'(MESSIER|NGC|IC|UGC)_0*([1-9]\d*[A-Z]?)', row['alt_name'])
        alias = ''
        if other:
            alias = ('M' if other[1] == 'MESSIER' else other[1] + ' ') + other[2]
        source = '|'.join((name[1], str(v), row['morph_type'], row['axis_ratio'],
                           row['log_k20_semimajor_axis'], alias))
        points.append((round(ra, 4) % 360, round(dec, 4), round(v / H0 * MLY_PER_MPC, 1), source))
    if (len(records), measured, len(points)) != (44599, 43533, 43390):
        raise ValueError("Unexpected 2MRS row counts")
    return sorted(points, key=lambda p: p[2])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path, nargs='?', help='Optional local HEASARC TDAT gzip file')
    archive = parser.parse_args().archive
    if archive:
        data = archive.read_bytes()
    else:
        with urlopen(URL, timeout=90) as response:
            data = response.read(4_000_000)
    points = read_catalog(data)
    rows = [f'{ra},{dec},{distance}' for ra, dec, distance, _ in points]
    names = [json.dumps(point[3]) for point in points]
    sources = [','.join(names[i:i + 16]) for i in range(0, len(names), 16)]
    groups = [','.join(rows[i:i + 16]) for i in range(0, len(rows), 16)]
    output = Path(__file__).with_name('galaxy-data.js')
    output.write_text(
        '// Huchra et al. (2012), 2MRS via NASA HEASARC. See galaxy-source.md.\n'
        '// J2000 RA (deg), Dec (deg), estimated redshift distance (million light-years).\n'
        'window.GALAXIES = [\n' + ',\n'.join(groups) + '\n];\n'
        '// 2MASS J suffix | velocity | morphology | b/a | log K20 semimajor axis | selected alias\n'
        'window.TWOMASS_SOURCES = [\n' + ',\n'.join(sources) + '\n];\n', encoding='utf-8')
    print(f'{len(points):,} galaxies, {points[0][2]}–{points[-1][2]} Mly, {output.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
