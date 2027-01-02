"""Run with Blender 4.5 in background mode. See README for inputs."""
from hashlib import sha256
from pathlib import Path
import sys
import bpy
import bmesh
from math import cos, pi, sin, sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from mesh_pack import Model

source, folder = sys.argv[sys.argv.index('--')+1:]
assert sha256(Path(source).read_bytes()).hexdigest() == '484f00aa5d3739b127b6d413e77149a2d74ae87b76ae57463c4b91965ffb4990'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(source).resolve()))
model = Model('perseverance', 'NASA/JPL-Caltech', 3)
extras = {i: Model(name, 'NASA/JPL-Caltech', 3)
          for i, name in enumerate(['turret', 'wheel', 'generator'], 2)}
# The source has a separate OBJ for each instrument and articulated arm
# segment. Weld UV splits before reducing the dense wheels and suspension.
# The full-resolution inserts reuse the original normals. Only the
# inspected component is requested, with a single front wheel in detail.
budget = {
    'Wheels_objs': 11200, 'suspension': 4650, 'turret_obj': 1770, 'rtg': 2300,
    'hazcams_front': 820, 'hazcams_rear': 670, 'lab': 1320, 'Body_Parts': 2310,
    'head': 1360, 'Mastcam_Z_cams': 770, 'NavCams': 1030, 'lens': 490,
    'bottom': 920, 'antenna_hg': 920, 'Body': 1750
}
# Project base colors onto the simplified mesh in scene-linear space.
# Keep UVs for the close-up inserts and the procedural foil shader.
images = {}
sections = ['mars_2020_01','mars_2020_02','mars_2020_03','mars_2020_04',
            'mars_2020_05','mars_2020_06','mars_2020_07_BLACKOUT','mars_2020_hub',
            'arm_graphics','nameplate','sample_handling_door','cvoidPlaque','blade']


def material(mat):
    if mat is None:
        return (0.56, 0.55, 0.52), None, 1, 0
    if mat.name in ('glass_2', 'glass lens'):
        return (0.009, 0.026, 0.043), None, 6, 0
    tree = mat.node_tree
    shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    base = shader.inputs['Base Color']
    rgb = tuple(base.default_value[:3])
    img = None
    slot = 0
    if base.is_linked:
        node = base.links[0].from_node
        if node.type == 'TEX_IMAGE' and node.image.name in sections:
            source = node.image
            slot = sections.index(source.name)+1
            if source.name not in images:
                w, h = source.size
                raw = np.empty(w*h*4, dtype=np.float32)
                source.pixels.foreach_get(raw)
                images[source.name] = raw.reshape(h, w, 4)
            img = images[source.name]
    finish = 12 if 'foil' in mat.name or 'krinkle' in mat.name else 1
    return rgb, img, finish, slot


def transform(v):
    # Original Blender frame faces -Y. Web world axes are right, up, aft.
    return (-v.x, v.z, v.y)


def region(o):
    name = o.name
    if name in ('head', 'lens', 'Mastcam_Z_cams', 'NavCams', 'top'):
        return 1
    if name.startswith(('turret', 'cover_', 'WATSON', 'PIXL', 'arm.')) or name in ('arm', 'hinge', 'corring_drill'):
        return 2
    if name == 'Wheels_objs':
        return 3
    return 4 if name == 'rtg' else 0


# Bake soft contact into the color across all levels of detail. Work in
# one frame, with a 12 cm cut-off to keep long shadows interactive.
def scene_index():
    points, faces = [], []
    for obj in bpy.data.objects:
        if obj.type != 'MESH':
            continue
        off = len(points)
        points.extend(transform(obj.matrix_world @ v.co) for v in obj.data.vertices)
        faces.extend([off+i for i in t.vertices] for t in obj.data.loop_triangles)
    return BVHTree.FromPolygons(points, faces, all_triangles=True)


bvh = scene_index()
rays, attenuation = [], {}
for i in range(20):
    v = sqrt((i+.5)/20)
    u = sqrt(1-v*v)
    angle = i*pi*(3-sqrt(5))
    rays.append(Vector((u*cos(angle), u*sin(angle), v)))


def shade(p, n):
    k = (p, n)
    if k in attenuation:
        return attenuation[k]
    normal = Vector(n)
    start = Vector(p)+.0012*normal
    rotation = normal.to_track_quat('Z', 'Y')
    ao = 0
    for ray in rays:
        dist = bvh.ray_cast(start, rotation @ ray, .12)[3]
        if dist is not None:
            ao += (1-dist/.12)**1.6
    value = .94 * (1-.83*(ao/len(rays))**.72)
    attenuation[k] = value
    return value


def simplify(o):
    mesh = o.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.000035)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    count = len(mesh.polygons)
    target = budget.get(o.name, max(84, int(count*.4)))
    if count > target:
        dec = o.modifiers.new(name='Viewing distance', type='DECIMATE')
        dec.ratio = target/count
        dec.use_collapse_triangulate = True
        with bpy.context.temp_override(object=o, active_object=o):
            bpy.ops.object.modifier_apply(modifier=dec.name)
        mesh = o.data

def compile_object(o, output, detail=False):
    group = region(o)
    mesh = o.data
    wm = o.matrix_world
    normal = wm.to_3x3().inverted().transposed()
    mats = [material(m) for m in mesh.materials] or [material(None)]
    tex = mesh.uv_layers.active
    mesh.calc_loop_triangles()
    corners = mesh.corner_normals
    pos = [transform(wm @ v.co) for v in mesh.vertices]
    for face in mesh.loop_triangles:
        if face.area<1e-10 or face.normal.length_squared<.25:
            continue
        rgb, im, finish, slot = mats[face.material_index]
        anchor = pos[face.vertices[0]]
        patch = group
        if group == 3 and (anchor[0] < 0 or anchor[2] > -.53):
            if detail:
                continue
            patch = 0
        if mesh.materials and mesh.materials[face.material_index].name == 'transparent':
            continue
        ids = []
        for i in face.loops:
            x, y, z = pos[mesh.loops[i].vertex_index]
            axis = corners[i].vector
            if axis.length_squared<.25:
                axis = face.normal
            n = transform((normal @ axis).normalized())
            wheel = 0
            if o.name == 'Wheels_objs':
                wheel = 1+3*int(x > 0)+int(z > -.53)+int(z > .6)
            uv = (0, 0)
            color = rgb
            if im is not None and tex:
                u, v = tex.data[i].uv
                h, w = im.shape[:2]
                uv = (u if 0 <= u <= 1 else u % 1, 1-(v if 0 <= v <= 1 else v % 1))
                color = im[min(h-1, int((1-uv[1])*h)), min(w-1, int(uv[0]*w)), :3]
            if not detail and finish != 12:
                uv, slot = (0, 0), 0
            dim = shade((x, y, z), n)
            ids.append(output.vertex((x, y, z), n, uv, [v*dim for v in color], (finish, patch, wheel, slot)))
        output.triangle(*ids)


for obj in sorted(bpy.data.objects, key=lambda o: o.name):
    if obj.type == 'MESH':
        part = region(obj)
        if part in extras:
            compile_object(obj, extras[part], True)
        simplify(obj)
        compile_object(obj, model)
model.save(folder)
for insert in extras.values():
    insert.save(folder)
