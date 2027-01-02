"""Export a single, self-contained WebGL mesh from authored Blender geometry.

glTF units are meters, Y up. The custom byte vector identifies the surface
finish, rigid link, contact group and optional detail layer. UVs use glTF's
upper-left origin. No source paths, editor settings or author metadata.
"""
from hashlib import sha256
from pathlib import Path
import gzip
import json
import struct


class Model:
    def __init__(self, name, credit, scale):
        self.name = name
        self.extras = None
        self.credit = credit
        self.scale = scale
        self.data = bytearray()
        self.lookup = {}
        self.faces = bytearray()
        self.lo = [32767]*3
        self.hi = [-32767]*3

    def vertex(self, pos, normal, uv, rgb, tags):
        p = tuple(round(v*32767/self.scale) for v in pos)
        assert .97 < sum(v*v for v in normal) < 1.03
        n = tuple(max(-127, min(127, round(v*127))) for v in normal)
        t = tuple(round(65535*max(0, min(v, 1))) for v in uv)
        c = tuple(round(max(0, min(v, 1))*255) for v in rgb)
        key = struct.pack('<3hxx3bx2H3BB4B', *p, *n, *t, *c, 255, *tags)
        if key in self.lookup:
            return self.lookup[key]
        index = len(self.lookup)
        self.lookup[key] = index
        for i in range(3):
            self.lo[i] = min(self.lo[i], p[i])
            self.hi[i] = max(self.hi[i], p[i])
        self.data.extend(key)
        return index

    def triangle(self, a, b, c):
        if a != b and b != c and c != a:
            self.faces.extend(struct.pack('<3H', a, b, c))

    def save(self, folder):
        n = len(self.lookup)
        assert 0 < n <= 65535 and len(self.data) == n*24 and len(self.faces) % 6 == 0
        attrs, accessors = {}, []

        def slot(name, offset, code, kind, normalized=True, **kwargs):
            attrs[name] = len(accessors)
            accessors.append(dict(bufferView=0, byteOffset=offset, componentType=code, count=n,
                                  type=kind, normalized=normalized, **kwargs))
        slot('POSITION', 0, 5122, 'VEC3', min=self.lo, max=self.hi)
        slot('NORMAL', 8, 5120, 'VEC3')
        slot('TEXCOORD_0', 12, 5123, 'VEC2')
        slot('COLOR_0', 16, 5121, 'VEC4')
        slot('_COSMOS', 20, 5121, 'VEC4', False)
        accessors.append(dict(bufferView=1, componentType=5123, count=len(self.faces)//2, type='SCALAR'))
        extension = ['KHR_mesh_quantization']
        binary = self.data+self.faces
        document = {
            'asset': dict(version='2.0', generator='COSMOS', copyright=self.credit),
            'extensionsRequired': extension, 'extensionsUsed': extension,
            'scene': 0, 'scenes': [dict(nodes=[0])],
            'nodes': [dict(mesh=0, name=self.name, scale=[self.scale]*3)],
            'meshes': [dict(primitives=[dict(attributes=attrs, indices=5, material=0)])],
            'materials': [dict(doubleSided=True, pbrMetallicRoughness=dict(metallicFactor=0))],
            'accessors': accessors,
            'bufferViews': [dict(buffer=0, byteLength=len(self.data), byteStride=24, target=34962),
                            dict(buffer=0, byteOffset=len(self.data), byteLength=len(self.faces), target=34963)],
            'buffers': [dict(byteLength=len(binary))]
        }
        if self.extras:
            document['meshes'][0]['extras'] = self.extras
        meta = json.dumps(document, separators=(',', ':')).encode('ascii')
        meta += b' '*(-len(meta) % 4)
        binary += b'\0'*(-len(binary) % 4)
        blob = struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(binary), len(meta), b'JSON')
        blob += meta + struct.pack('<I4s', len(binary), b'BIN\0') + binary
        zipped = gzip.compress(blob, compresslevel=9, mtime=0)
        output = Path(folder) / (self.name+'-'+sha256(zipped).hexdigest()[:12]+'.glb.gz')
        output.write_bytes(zipped)
        print('Model', self.name, n, 'unique vertices,', len(self.faces)//6, 'triangles')
        print('Bounds', [round(a*self.scale/32767, 3) for a in self.lo+self.hi])
        print('Package', output.name, len(zipped), len(blob), sha256(blob).hexdigest())
