import bpy, sys
src, dst, tex = sys.argv[-3], sys.argv[-2], int(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
low = [o for o in bpy.data.objects if o.type=='MESH'][0]
mat = low.data.materials[0]
bsdf = mat.node_tree.nodes['Principled BSDF']
base = tuple(bsdf.inputs['Base Color'].default_value)
# UV
bpy.context.view_layer.objects.active = low; low.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.01)
bpy.ops.object.mode_set(mode='OBJECT')
# copie haute définition, relief granuleux (LPS) + plis doux
high = low.copy(); high.data = low.data.copy(); bpy.context.collection.objects.link(high)
s = high.modifiers.new('sub','SUBSURF'); s.levels = 3; s.render_levels = 3
for nom, kind, taille, force in [('plis','CLOUDS',2.4,0.10), ('grain','VORONOI',0.16,0.06)]:
    t = bpy.data.textures.new(nom, kind)
    if kind=='CLOUDS': t.noise_scale = taille
    else: t.noise_scale = taille; t.distance_metric='DISTANCE'
    d = high.modifiers.new(nom,'DISPLACE'); d.texture = t; d.strength = force; d.mid_level = 0.5
bpy.ops.object.select_all(action='DESELECT')
sc = bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=16
def image(nom, non_couleur):
    im = bpy.data.images.new(nom, tex, tex)
    if non_couleur: im.colorspace_settings.name='Non-Color'
    n = mat.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im
    mat.node_tree.nodes.active = n
    return im, n
def cuire(type_, im):
    high.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low
    bpy.ops.object.bake(type=type_, use_selected_to_active=True, cage_extrusion=0.25, margin=4)
# normales
nim, nn = image('membrane_normal', True); cuire('NORMAL', nim)
# occlusion ambiante
aim, an = image('membrane_ao', True); cuire('AO', aim)
# couleur = base × AO (glTF n'exporte pas l'AO seule sans texture ORM ; on la fusionne)
px_ao = list(aim.pixels); col = bpy.data.images.new('membrane_couleur', tex, tex)
out = [0.0]*len(px_ao)
for i in range(0, len(px_ao), 4):
    a = 0.62 + 0.38*px_ao[i]
    for c in range(3):
        v = base[c]*a
        out[i+c] = 12.92*v if v <= 0.0031308 else 1.055*v**(1/2.4) - 0.055
    out[i+3]=1.0
col.pixels = out
# câblage
nt = mat.node_tree
cn = nt.nodes.new('ShaderNodeTexImage'); cn.image = col
nt.links.new(cn.outputs['Color'], bsdf.inputs['Base Color'])
nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.6
nt.links.new(nn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
nt.nodes.remove(an)
bsdf.inputs['Roughness'].default_value = 0.42
for im in (col, nim): im.file_format='JPEG'
bpy.data.objects.remove(high)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=False,
    export_image_format='JPEG', export_jpeg_quality=82, export_apply=True)
print('OK', dst)
