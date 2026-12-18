import bpy, bmesh, sys, math
src, dst, texdir = sys.argv[-3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
# préfixe -> (texture, densité : répétitions par unité de longueur, force)
REGLES = [('Feuille_', 'feuille', 3.2, 0.9), ('Fleur_petale_', 'petale', 3.0, 0.7),
          ('Tige_bulbe', 'tige', 2.5, 0.6), ('Tige', 'tige', 2.5, 0.7), ('Racine_', 'racine', 3.5, 0.8)]
def regle(nom):
    if 'nervure' in nom: return None
    for p, t, d, f in REGLES:
        if nom == p or nom.startswith(p): return (t, d, f)
    return None
images = {}
def image(t):
    if t not in images:
        im = bpy.data.images.load(f'{texdir}/{t}.jpg'); im.colorspace_settings.name = 'Non-Color'; images[t] = im
    return images[t]
mats_faites = {}
n = 0
for o in list(bpy.data.objects):
    if o.type != 'MESH': continue
    r = regle(o.name)
    if not r: continue
    t, dens, force = r
    # UV, puis mise à l'échelle pour une densité constante dans l'espace
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    bm = bmesh.new(); bm.from_mesh(o.data); uv = bm.loops.layers.uv.active
    bmesh.ops.transform(bm, matrix=o.matrix_world, verts=bm.verts)
    a3 = sum(f.calc_area() for f in bm.faces)
    def aire_uv(f):
        p = [l[uv].uv for l in f.loops]; s = 0
        for i in range(len(p)): s += p[i].x*p[(i+1)%len(p)].y - p[(i+1)%len(p)].x*p[i].y
        return abs(s)/2
    auv = sum(aire_uv(f) for f in bm.faces); bm.free()
    k = math.sqrt(a3/max(auv,1e-9)) * dens
    for l in o.data.uv_layers.active.data: l.uv = l.uv * k
    # matériau : normal map en plus, couleur de sommet intacte
    for m in o.data.materials:
        if m.name in mats_faites: continue
        nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
        ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = image(t)
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = force
        nt.links.new(ti.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
        mats_faites[m.name] = t
    n += 1
print('objets', n, 'matériaux', mats_faites)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=86,
    export_vertex_color='ACTIVE', export_apply=True)
print('OK')
