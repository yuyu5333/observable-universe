"""Build the small Philae state table from local ESA SPICE kernels.

Use python philae.py /directory/with/kernels from this directory.
See README.md for source URLs, units and limits.
"""
from hashlib import sha256
from pathlib import Path
import sys

import numpy as np
import spiceypy as sp

KERNELS = {
    'NAIF0011.TLS': 'cdbb9adc1addca89',
    'ROS_160929_STEP.TSC': '65cfe18deb2bd61f',
    'RSSD0002.TF': '76f42c49ff20e494',
    'ROS_V38.TF': '0ae0efe386e897e2',
    'CORB_DV_257_03___T19_00345.BSP': '245ef0d7142e7d9b',
    'CATT_DV_145_02_______00216.BC': 'a3012a8dad9e2d1c',
    'LANDER_170904_STEP.TSC': '94c6c3c648a78a31',
    'RATT_DV_145_01_01_T6_00216.BC': '049003938e0e9e37',
    'LATT_EME2LDR_SDL_V1_0.BC': 'f42651f79d82767c',
    'LATT_ROS2LDR_SDL_ROMAP_V1_0.BC': '911ab8053a565f47',
    'LATT_CFF2LDR_FSS_V2_0.BC': 'b60bbcca1e9a1994',
    'LORB_SUN_J2000_SDL_V1_1.BSP': '33209e5d4d293cd3',
    'LORB_C_G_FIXED_RBD_7_V2_0.BSP': '17e399207c8f3b10',
}
FRAME = '67P/C-G_CK'
LANDER, NUCLEUS = -226800, 1000012


def table(start, times, fine=False):
    rows = []
    for t in times:
        state = sp.spkgeo(LANDER, t, FRAME, NUCLEUS)[0]
        sun = sp.spkgeo(10, t, FRAME, NUCLEUS)[0][:3]
        q = sp.m2q(sp.pxform(FRAME, 'ECLIPJ2000', t))
        values = np.r_[(t-start)*1000, state[:3]*1e6, state[3:]*1e9,
                       sun*1e7/np.linalg.norm(sun), q*1e7]
        fields = list(map(str, np.rint(values).astype(np.int64)))
        sec = t-start
        if fine and (27899.99 < sec < 27901.01 or 31825.99 < sec < 31827.01):
            # Derivatives amplify rounding over these subsecond intervals.
            fields[1:4] = [f'{position:.3f}' for position in values[1:4]]
        rows.append(','.join(fields))
    return '[\n  ['+'],\n  ['.join(rows)+']\n]'


def attitudes(start, touch, end):
    # Do not splice in overlapping, inconsistent solutions from the
    # preliminary EME kernel. Use it only at separation and contact.
    rows = []

    def add(t, label):
        q = sp.m2q(sp.pxform('ROS_LANDER', FRAME, t))
        values = np.r_[label*1000, q*1e5]
        rows.append(','.join(map(str, np.rint(values).astype(np.int64))))

    add(start, 0)
    for lo, hi in [(7302, 10500), (12342, 15540), (15622, 17820),
                   (18142, 21970), (22697, 25060)]:
        for sec in [*range(lo, hi, 30), hi]:
            add(start+sec, sec)
    add(touch-.001, touch-start)
    add(end+.001, end-start)
    prefix = "'use strict';\n// ROS_LANDER to comet. Elapsed ms and wxyz × 1e5.\n"
    return prefix+"const philaePoses=[\n  ["+"],\n  [".join(rows)+"]\n];\n"


def main(directory):
    paths = [directory / name for name in KERNELS]
    for path in paths:
        if not sha256(path.read_bytes()).hexdigest().startswith(KERNELS[path.name]):
            raise ValueError('Unexpected product version for '+path.name)
    for path in paths[:-1]:
        sp.furnsh(str(path))
    launch = sp.spkcov(str(paths[-2]), LANDER)[0]
    touch, end = sp.spkcov(str(paths[-1]), LANDER)[:]
    # Both solutions include first contact. Retain both boundary states.
    descent = table(launch, np.r_[np.arange(launch, touch, 150), touch])
    sp.furnsh(str(paths[-1]))
    # Resolve the rapid changes of velocity at two intermediate encounters.
    def bend(t):
        return np.r_[t-.98+np.arange(20)/20, t, t+.02]

    seconds = np.r_[np.arange(0, 2756, 90), bend(2757),
                    np.arange(2847, 6682, 90), bend(6683),
                    np.arange(6713, end-touch, 30)]
    rebound = table(launch, np.r_[touch+seconds, end], fine=True)
    payload = ("'use strict';\n"
               "// ESA Rosetta SPICE. Elapsed ms, mm, µm/s, Sun and wxyz × 1e7.\n"
               "const philaeDescent="+descent+",philaeRebound="+rebound+";\n")
    Path(__file__).with_suffix('.js').write_text(payload, encoding='utf-8')
    pose = Path(__file__).with_name('philae-attitude.js')
    pose.write_text(attitudes(launch, touch, end), encoding='utf-8')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
