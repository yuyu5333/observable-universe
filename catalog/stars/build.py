"""Build a distance-sorted subset of HYG 4.0. Only the standard library is needed."""

import argparse
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import urllib.request


SOURCE = "https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v40.csv.gz"
SHA256 = "8e3ff9e67445e558a759b117910850cff1b1d4d492f45f715c2ee2db3d869bac"
PC_TO_LY = 3.261563777
CREDIT = """// HYG v4.0 by David Nash / Astronexus, filtered, converted, rounded and sorted.
// https://github.com/astronexus/HYG-Database/tree/main/hyg/CURRENT
// Adapted catalog under CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/
// RA (deg), Dec (deg), distance (ly), visual magnitude, B-V (0.5 when unknown)
"""


def extract(archive):
    if hashlib.sha256(archive).hexdigest() != SHA256:
        raise ValueError("Unexpected version of the HYG archive")
    stars = []
    missing = 0
    with gzip.open(io.BytesIO(archive), mode="rt", encoding="utf-8") as stream:
        for row in csv.DictReader(stream):
            pc = float(row["dist"])
            if not 0 < pc < 100000:
                continue
            ly = pc * PC_TO_LY
            mag = float(row["mag"])
            if ly > 200 and mag > 7:
                continue
            ra = round(float(row["ra"]) * 15, 5) % 360
            dec = round(float(row["dec"]), 5)
            if not row["ci"]:
                missing += 1
            identity = '|'.join(row[field] for field in ('id', 'hip', 'spect', 'proper'))
            if not row["ci"]:
                identity += '|1'
            stars.append(([ra, dec, round(ly, 3), mag, float(row["ci"] or 0.5)], identity))
    stars.sort(key=lambda star: star[0][2])
    points, sources = zip(*stars)
    if len(stars) != 24577 or not all(0 <= ra < 360 and -90 <= dec <= 90 and d > 0
                                     for ra, dec, d, _, _ in points):
        raise ValueError("Unexpected catalog size or coordinates")
    print(f"{len(stars)} stars, including {missing} missing B-V values")
    data = json.dumps([value for star in points for value in star],
                      separators=(",", ":"), allow_nan=False)
    records = [json.dumps(s) for s in sources]
    groups = [','.join(records[i:i+16]) for i in range(0, len(records), 16)]
    return (CREDIT + "window.STARS = " + data + ";\n" +
            "// HYG ID | HIP | spectrum | proper name | missing B-V flag when applicable\n" +
            "window.HYG_SOURCES = [\n" + ',\n'.join(groups) + "\n];\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", nargs="?", type=Path, help="Local hygdata_v40.csv.gz")
    args = parser.parse_args()
    if args.archive:
        payload = args.archive.read_bytes()
    else:
        with urllib.request.urlopen(SOURCE, timeout=60) as response:
            payload = response.read(14_000_000)
    output = Path(__file__).with_name("star-data.js")
    output.write_text(extract(payload), encoding="ascii")
    print(f"{output.stat().st_size} bytes written to {output}")
