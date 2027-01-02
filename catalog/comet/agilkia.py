"""Sample the DLR SPG SHAP4S stereo model along the landing corridor."""
from base64 import b64encode
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import spiceypy as sp

# Four rebound encounters, in 67P/C-G_CK km.
SITES = np.array([[2.123468, -.959272, .497006], [2.422859, -.572916, -.169830],
                  [2.450316, -.085915, -.3375], [2.446170, -.067350, -.347848]])
ROOT = Path(__file__).resolve().parents[2]


def grid(indices=None):
    # Use the same vertex ordering and edge subdivision as the browser.
    script = """
    const fs=require('node:fs'),vm=require('node:vm');
    const files=['catalog/comet/67p.js','src/voyages/body-shape.js',
      'src/voyages/comet-data.js','src/voyages/philae-terrain.js'];
    global.window=global;
    for(const f of files)vm.runInThisContext(fs.readFileSync(f,'utf8'));
    const input=JSON.parse(fs.readFileSync(0,'utf8')),base=cometShape();
    if(!input)console.log(JSON.stringify([Array.from(base.points),Array.from(base.faces)]));
    else{
      const {points,nodes}=philaeRefine(base,input);
      console.log(JSON.stringify(Array.from(nodes,i=>points.slice(3*i,3*i+3))));
    }
    """
    out = subprocess.check_output(['node', '-e', script], cwd=ROOT, text=True,
                                  input=json.dumps(indices))
    return json.loads(out)


def distance(v):
    closest = np.full(len(v), np.inf)
    for a, b in zip(SITES, SITES[1:]):
        u = b-a
        t = np.clip(((v-a)*u).sum(1)/(u@u), 0., 1.)
        closest = np.minimum(closest, np.linalg.norm(v-a-t[:, None]*u, axis=1))
    return closest


def main(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != (
            '3188628819a11a5396c2803fba1c0a47ad3767a43312ca39c9b4d200a6bcaabb'):
        raise ValueError('Expected ROS_CG_M004_OSPGDLR_N_V1.BDS')
    handle = sp.dasopr(str(path))
    seg = sp.dlabfs(handle)
    points, faces = grid()
    pts = np.array(points).reshape(-1, 3)
    tri = np.array(faces).reshape(-1, 3)
    # Refine all faces touching the transition, even on its outer edge.
    mask = distance(pts)[tri].min(1) < .153
    patch = np.flatnonzero(mask).tolist()
    local = np.array(grid(patch))
    print(len(patch), 'parent plates and', len(local), 'elevations')
    weight = np.clip((.146-distance(local))/.084, 0., 1.)
    weight = weight**2*(3-2*weight)
    offset = np.zeros(len(local))
    for i, p in enumerate(local):
        if weight[i] == 0:
            continue
        u = p-[1.1, -.42, .06]
        u /= np.linalg.norm(u)
        _, point, ok = sp.dskx02(handle, seg, p+u*.1, -u)
        if not ok or np.linalg.norm(point-p) > .09:
            raise ValueError('Off-surface sample')
        offset[i] = (point-p)@u*weight[i]
    sp.dascls(handle)
    height = np.rint(offset*32000).astype('<i2')
    payload = dict(faces=patch, height=b64encode(height.tobytes()).decode())
    print('Offset range in metres', min(offset)*1000, max(offset)*1000)
    data = json.dumps(payload, separators=(',', ':'))
    path = Path(__file__).with_suffix('.js')
    path.write_text("'use strict';\n// DLR SHAP4S displacement on SHAP5. See README.md.\n"
                    "const philaeRelief="+data+";\n", encoding='utf-8')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
