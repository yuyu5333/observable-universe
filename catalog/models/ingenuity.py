"""Adapt the original NASA model to the atlas rig in Blender 4.5."""
from hashlib import sha256
from pathlib import Path
from math import hypot
import sys
import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from mesh_pack import Model

source, folder = sys.argv[sys.argv.index('--')+1:]
assert sha256(Path(source).read_bytes()).hexdigest() == '9e5a5398ab335eae7d46335085301ce46fb7de052300b645debe8bac6d39f2b5'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(source).resolve()))
model = Model('ingenuity', 'NASA/Brian E. Kumanchik', 1)
objects = sorted((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: o.name)
assert len(objects) == 11
axis = bpy.data.objects['rotors_01'].matrix_world.translation
assert (axis.xy-bpy.data.objects['rotors_02'].matrix_world.translation.xy).length < 1e-6
floor = min((o.matrix_world @ v.co).z for o in objects for v in o.data.vertices)

# Replace the original compressed textures with the atlas finishes.
# The panel grid and the silver foil folds stay attached as the craft turns.
materials = {
    'carbon fiber': ((.018, .021, .025), 1),
    'gunmetal': ((.104, .108, .12), 1),
    'gunmetal_dark': ((.036, .038, .046), 1),
    'aluminum': ((.69, .68, .64), 1),
    'grey_brushed': ((.37, .385, .417), 1),
    'gold': ((.95, .491, .086), 1),
    'chopper_sp': ((.014, .026, .105), 3),
    'binoculars': ((.012, .026, .046), 6),
    'foil_silver': ((.73, .73, .702), 12),
    'blades': ((.017, .016, .017), 1)
}


def axes(p):
    # Blender Z up and +X nose to Y up and -Z nose.
    return -p.y, p.z, -p.x


blades = []
for obj in objects:
    mesh = obj.data
    mesh.calc_loop_triangles()
    wm = obj.matrix_world
    normal = wm.to_3x3().inverted().transposed()
    bone = {'rotors_01': 2, 'rotors_02': 3}.get(obj.name, 1)
    foot = int(obj.name[-1]) if obj.name.startswith('leg_') else 0
    points = [wm @ v.co for v in mesh.vertices]
    for tri in mesh.loop_triangles:
        if tri.area < 1e-12 or tri.normal.length_squared < .25:
            continue
        mat = mesh.materials[tri.material_index].name
        color, finish = materials[mat]
        face = []
        for loop in tri.loops:
            p = points[mesh.loops[loop].vertex_index]
            x, y, z = axis.y-p.y, p.z-floor, axis.x-p.x
            n = mesh.corner_normals[loop].vector
            if n.length_squared < .25:
                n = tri.normal
            v = axes((normal @ n).normalized())
            uv = (0, 0)
            paint = color
            if mat == 'chopper_sp':
                uv = (.5+x/.425, .5+z/.166)
            elif mat == 'foil_silver':
                uv = (.5+(x if abs(v[2]) > abs(v[0]) else z)*4.8,
                      (y-.12)*6 if abs(v[1]) < .7 else .5+x*4.8)
                # Lightly darken the foil below the top plate.
                paint = [k*(.92-.37*max(0, 1-abs(.269-y)*28)) for k in paint]
            elif mat == 'blades':
                # Radial coordinates also locate the tip stripes.
                r = hypot(x, z)
                uv = (r, .5+v[1]*.5)
                if .531 < r < .565:
                    paint = (.84, .68, .35)
            face.append(model.vertex((x, y, z), v, uv, paint, (finish, bone, foot, int(mat == 'blades'))))
        if mat == 'blades':
            blades.append(face)
        else:
            model.triangle(*face)
# Store blades last. The moving view can expose the hubs and replace
# only the rapidly turning surfaces with an integrated sweep.
hub_count = len(model.faces)//2
for face in blades:
    model.triangle(*face)
model.extras = {'hubs': hub_count}
print('Floor', floor, 'stationary index count', hub_count)
model.save(folder)
