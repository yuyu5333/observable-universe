"""Build the wearable surface model from the equipment kit and Blender."""
from pathlib import Path
import json
import sys
import bpy
from math import sqrt, sin, cos, pi
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from garment import Garment, FROM_BLENDER
from mesh_pack import Model

args = sys.argv[sys.argv.index('--')+1:]
source, folder = args[:2]
kit = json.loads(Path(source).read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
pieces = Garment().cut()
transforms = []
for row in kit['bind']:
    m = Matrix([row[:3], row[3:6], row[6:9]]).transposed()
    transforms.append((m,Vector(row[9:])))
points, normals, surface, lower, upper = [], [], [], [], []


def vertex(p,n,uv,color,finish,joint):
    mat,offset = transforms[joint-1]
    points.append(mat @ Vector(p)+offset)
    normals.append((mat @ Vector(n)).normalized())
    surface.append([uv,color,finish,joint])
    return len(points)-1


def tri(a,b,c,low):
    cross = (points[b]-points[a]).cross(points[c]-points[a])
    if cross.length_squared < 1e-18:
        return
    if cross.dot(normals[a]+normals[b]+normals[c])<0:
        b,c = c,b
    (lower if low else upper).append((a,b,c))


data = kit['v']
for j,joint in enumerate(kit['joint']):
    i = j*12
    vertex(data[i:i+3], data[i+3:i+6], data[i+6:i+8], data[i+8:i+11], int(data[i+11]), joint)
for i in range(0,len(kit['faces']),3):
    tri(*kit['faces'][i:i+3],i<kit['lower'])

for o, paint, uv in pieces:
    mesh = o.data
    joint = o['joint']
    mesh.calc_loop_triangles()
    color = [c/255 for c in paint[:3]]
    loop = o.get('loop',0)
    # Smooth stitched UV boundaries but keep molded bevels crisp.
    if loop:
        for i in range(0,len(mesh.vertices),loop):
            a,b = mesh.vertices[i],mesh.vertices[i+loop-1]
            assert (a.co-b.co).length < 1e-5, (o.name, i)
    index = {}
    for face in mesh.loop_triangles:
        ids = []
        for i in face.loops:
            v = mesh.loops[i].vertex_index
            pt = FROM_BLENDER @ mesh.vertices[v].co
            n = mesh.corner_normals[i].vector
            if loop and v%loop in [0,loop-1]:
                a = v-v%loop
                n = (mesh.vertices[a].normal+mesh.vertices[a+loop-1].normal).normalized()
            tex = uv[v] if uv else ((pt.x*3+pt.z*3)%1,(pt.y*3)%1)
            key = (v,*n)
            if key not in index:
                index[key] = vertex(pt,FROM_BLENDER @ n,tex,color,paint[3],joint)
            ids.append(index[key])
        tri(*ids,joint>1 or max(points[i].y for i in ids)<1.408)

print('Input',len(points),'vertices',len(lower)+len(upper),'triangles')
# Bake small-scale occlusion in the reference pose. Restrict the rays
# to a few centimeters so a hand passing a hip leaves no painted shadow.
bvh = BVHTree.FromPolygons(points,lower+upper,all_triangles=True)
samples = 20
rays = []
for j in range(samples):
    z = sqrt((j+.5)/samples)
    r = sqrt(1-z*z)
    a = j*pi*(3-sqrt(5))
    rays.append(Vector((r*cos(a),r*sin(a),z)))
colors = []
for k,point in enumerate(points):
    uv,rgb,finish,joint = surface[k]
    ao = 0
    if finish not in [9,17,18,19] and '--draft' not in args:
        n = normals[k]
        start = point+n*.00094
        axis = n.to_track_quat('Z','Y')
        for ray in rays:
            dist = bvh.ray_cast(start,axis @ ray,.054)[3]
            if dist is not None:
                ao += (1-dist/.054)**1.35
    scale = 1-.51*(ao/samples)**.79
    if finish==14:
        scale *= 1.02
    # The application works in display RGB. Standard glTF COLOR_0 stores
    # linear values, so convert here and decode once during loading.
    colors.append([((min(1,c*scale)+.055)/1.055)**2.4 for c in rgb])

model = Model('explorer','COSMOS',2)
model.extras = dict(bind=kit['bind'],lower=len(lower)*3)
indices = []
for k,p in enumerate(points):
    uv,color,finish,joint=surface[k]
    digit = kit['grip'][k] if k < len(kit['grip']) else 0
    assert not digit or (joint == 10 and 1 <= digit <= 5)
    indices.append(model.vertex(p,normals[k],uv,colors[k],(finish,joint,digit,0)))
for a,b,c in lower+upper:
    model.triangle(indices[a],indices[b],indices[c])
model.save(folder)
if '--studio' in args:
    from studio import studio
    studio(Path(folder),kit,points,normals,lower+upper,surface,colors)
