"""Optional editable scene and interchange rig for the COSMOS explorer.

The web asset uses the same joints with terrain-aware placement at runtime.
The studio clip is an in-place walking reference on a level floor.
"""
import bpy
from mathutils import Matrix, Vector
from garment import TO_BLENDER

JOINTS = ['Life support']
for suffix in ('.R', '.L'):
    JOINTS += [name+suffix for name in ['Upper arm', 'Forearm', 'Glove', 'Thigh', 'Shin', 'Boot']]
PARENTS = [-1,0,1,2,0,4,5,0,7,8,0,10,11]
LENGTHS = [.96]+[.287,.264,.192,.414,.39,.124]*2
FINISH = {
    0:'Graphite',1:'Brushed alloy',6:'Optics',9:'Gold sun filter',14:'Woven shell',
    15:'Reinforced rubber',16:'Air hose',17:'Telemetry',18:'Mission patch',19:'Beacon'
}


def binding(row, index):
    local = Matrix([row[:3], row[3:6], row[6:9]]).transposed()
    orient = TO_BLENDER @ local
    if index:
        orient = orient @ Matrix.Diagonal((1.,-1.,-1.))
    out = orient.to_4x4()
    out.translation = TO_BLENDER @ Vector(row[9:])
    return out


def finish(kind):
    m = bpy.data.materials.new(FINISH.get(kind,'Hardware'))
    m.use_nodes = True
    n = m.node_tree
    shader = next(node for node in n.nodes if node.type == 'BSDF_PRINCIPLED')
    color = n.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Shell colors'
    color.location = (-380,260)
    n.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = {9:.135,14:.76,15:.69,0:.33}.get(kind,.38)
    shader.inputs['Metallic'].default_value = {9:.83,1:.43,0:.24,16:.28}.get(kind,.01)
    if kind == 9:
        shader.inputs['Coat Weight'].default_value = .65
    if kind in [17,19]:
        shader.inputs['Emission Color'].default_value = (.11,.77,1,1)
        shader.inputs['Emission Strength'].default_value = .09 if kind==17 else 1.5
    return m


def assemble(kit,points,normals,faces,surface,colors):
    mesh = bpy.data.meshes.new('Pressure garment and instruments')
    mesh.from_pydata([TO_BLENDER @ p for p in points], [], faces)
    avatar = bpy.data.objects.new('COSMOS Explorer',mesh)
    bpy.context.collection.objects.link(avatar)
    groups = [avatar.vertex_groups.new(name=label) for label in JOINTS]
    # Finish deform layers before taking references to UV/color data.
    # Blender may relocate attribute storage when a new layer is added.
    assert len(mesh.vertices) == len(surface)
    for i,group in enumerate(groups):
        group.add([k for k,f in enumerate(surface) if f[3]==i+1],1.,'REPLACE')
    kind_list = sorted(set(f[2] for f in surface))
    for kind in kind_list:
        mesh.materials.append(finish(kind))
    for k,poly in enumerate(mesh.polygons):
        poly.use_smooth = True
        poly.material_index = kind_list.index(surface[faces[k][0]][2])
    mesh.update()
    mesh.normals_split_custom_set_from_vertices([TO_BLENDER @ n for n in normals])
    uv = mesh.uv_layers.new(name='Tailoring')
    for i,face in enumerate(faces):
        for j,k in enumerate(face):
            uv.data[i*3+j].uv = surface[k][0]
    rgb = mesh.color_attributes.new(name='Shell colors',type='BYTE_COLOR',domain='POINT')
    for i,value in enumerate(colors):
        rgb.data[i].color = [*value,1]
    armature = bpy.data.armatures.new('Surface skeleton')
    armature.display_type = 'STICK'
    rig = bpy.data.objects.new('Explorer rig',armature)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bones = []
    for i,name in enumerate(JOINTS):
        bone = armature.edit_bones.new(name)
        if i:
            bone.parent = bones[PARENTS[i]]
        bone.head = (0,0,0)
        bone.tail = (0,LENGTHS[i],0)
        bone.matrix = binding(kit['bind'][i],i)
        bone.inherit_scale = 'NONE'
        bones.append(bone)
    bpy.ops.object.mode_set(mode='OBJECT')
    avatar.parent = rig
    skin = avatar.modifiers.new(name='Joint motion',type='ARMATURE')
    skin.object = rig
    return avatar,rig


def animate(kit,rig):
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = len(kit['walk'])
    scene.render.fps = 29
    rest = [rig.data.bones[name] for name in JOINTS]
    overrides = {}
    for frame,rows in enumerate(kit['walk'],1):
        poses = [binding(row,i) for i,row in enumerate(rows)]
        for i,name in enumerate(JOINTS):
            b = rig.pose.bones[name]
            parent = PARENTS[i]
            terms = dict(parent_matrix=poses[parent],parent_matrix_local=rest[parent].matrix_local) if i else {}
            b.matrix_basis = rest[i].convert_local_to_pose(poses[i],rest[i].matrix_local,invert=True,**terms)
            if i in overrides and overrides[i].dot(b.rotation_quaternion)<0:
                b.rotation_quaternion.negate()
            overrides[i] = b.rotation_quaternion.copy()
            for key in ('location','rotation_quaternion','scale'):
                b.keyframe_insert(data_path=key,frame=frame,group=name)
    rig.animation_data.action.name='Walk on level ground'
    for frame in (1,7,13,19,25):
        scene.frame_set(frame)
        bpy.context.view_layer.update()
        for i,name in enumerate(JOINTS):
            goal = binding(kit['walk'][frame-1][i],i)
            actual = rig.pose.bones[name].matrix
            assert (actual.translation-goal.translation).length<.001, (name,frame)
    scene.frame_set(7)


def setup_scene():
    scene = bpy.context.scene
    scene.name='COSMOS • Explorer'
    scene.world = bpy.data.worlds.new('Studio sky')
    scene.world.color=(.09,.12,.17)
    scene.render.engine='BLENDER_EEVEE_NEXT'
    scene.render.resolution_x=900
    scene.render.resolution_y=1100
    scene.render.resolution_percentage=100
    scene.render.filepath='//'
    def point(o,at):
        o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
    for name,pos,energy,size,color in [
        ('Key',(2.4,-3.6,4.8),420,2.8,(1,.9,.79)),
        ('Fill',(-3.6,-2.4,1.5),165,3.7,(.58,.77,1)),
        ('Edge',(-.4,2.4,3.7),390,1.65,(.93,.97,1))]:
        light = bpy.data.lights.new(name,'AREA')
        light.energy,light.size,light.color=energy,size,color
        ob = bpy.data.objects.new(name,light)
        ob.location=pos
        scene.collection.objects.link(ob)
        point(ob,(0,0,.95))
    cam = bpy.data.cameras.new('Portrait lens')
    cam.lens=65
    ob = bpy.data.objects.new('Portrait camera',cam)
    scene.camera=ob
    ob.location=(2.37,-3.36,1.62)
    scene.collection.objects.link(ob)
    point(ob,(0,0,.955))
    for screen in bpy.data.screens:
        for area in screen.areas:
            for browser in area.spaces:
                if browser.type=='FILE_BROWSER' and browser.params:
                    # Clear residual bytes after a shorter path in the
                    # file browser's fixed-width directory buffer.
                    browser.params.directory=b'.'*1023
                    browser.params.directory=b'//'
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.overlay.show_extras=False
                space.overlay.show_floor=False
                space.overlay.show_axis_x=False
                space.overlay.show_axis_y=False
                space.shading.color_type='VERTEX'
                space.shading.show_cavity=True
                space.region_3d.view_location=(0,0,.95)
                space.region_3d.view_distance=3.5
                space.region_3d.view_rotation=ob.rotation_euler.to_quaternion()


def studio(folder,kit,points,normals,faces,surface,colors):
    for obj in list(bpy.context.scene.objects):
        bpy.data.objects.remove(obj,do_unlink=True)
    avatar,rig=assemble(kit,points,normals,faces,surface,colors)
    animate(kit,rig)
    setup_scene()
    avatar.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str((folder/'Explorer.glb').resolve()),
        export_format='GLB',use_selection=True,export_yup=True,
        export_animations=True,export_skins=True,export_armature_object_remove=True,
        export_vertex_color='ACTIVE',
        export_frame_range=True,export_force_sampling=True,export_extras=False)
    rig.select_set(False)
    bpy.context.view_layer.objects.active=avatar
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str((folder/'Explorer.blend').resolve()),compress=False,relative_remap=False)
