"""Cuisson du relief d'une enveloppe cellulaire : copie détaillée déplacée -> normal map + occlusion,
cuites sur le modèle léger. Usage : python3 -I cuire_cellule.py -- src.glb dst.glb taille Objet:preset [...]"""
import bpy, sys
a = sys.argv[sys.argv.index('--')+1:]
src, dst, tex, cibles = a[0], a[1], int(a[2]), dict(x.split(':') for x in a[3:])
# preset -> liste (type de texture, échelle, force), force négative = creux
PRESETS = {
  'membrane': [('CLOUDS', 2.4, 0.06), ('VORONOI', 0.16, 0.035)],         # plis doux + grain des protéines
  'paroi_cellulose': [('CLOUDS', 3.0, 0.05), ('STUCCI', 0.5, 0.02)],    # couches de microfibrilles, douces
  'chitine': [('CLOUDS', 2.0, 0.06), ('VORONOI', 0.25, 0.04)],          # paroi épaisse, granuleuse
  'peptidoglycane': [('CLOUDS', 2.4, 0.04), ('VORONOI', 0.12, -0.03)],  # filet : petites mailles
  'enveloppe_nucleaire': [('CLOUDS', 1.8, 0.03), ('VORONOI', 0.07, -0.025)],  # pores nucléaires
}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16
def lin2srgb(v): return 12.92*v if v <= 0.0031308 else 1.055*v**(1/2.4) - 0.055
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name in cibles]:
    preset = PRESETS[cibles[o.name]]
    mat = o.data.materials[0]; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
    vc = len(o.data.color_attributes) > 0
    base = tuple(bsdf.inputs['Base Color'].default_value)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    o.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.01)
    bpy.ops.object.mode_set(mode='OBJECT')
    hi = o.copy(); hi.data = o.data.copy(); bpy.context.collection.objects.link(hi)
    nf = len(o.data.polygons)
    s = hi.modifiers.new('sub', 'SUBSURF'); s.levels = s.render_levels = (4 if nf < 600 else 3 if nf < 4000 else 2)
    if nf < 600: s.subdivision_type = 'SIMPLE'   # garder les arêtes d'une paroi en boîte
    for i, (kind, ech, force) in enumerate(preset):
        t = bpy.data.textures.new(f'{o.name}_{i}', kind); t.noise_scale = ech
        d = hi.modifiers.new(f'd{i}', 'DISPLACE'); d.texture = t; d.strength = force; d.mid_level = 0.5
    def image(nom):
        im = bpy.data.images.new(nom, tex, tex); im.colorspace_settings.name = 'Non-Color'
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n
        return im, n
    def cuire(kind):
        bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.08, max_ray_distance=0.16, margin=4)
    nim, nn = image(o.name + '_normal'); cuire('NORMAL')
    sans_ao = cibles[o.name] in ('paroi_cellulose',)   # boîte à arêtes vives : l'occlusion y laisse des traces
    if not vc and not sans_ao:
        aim, an = image(o.name + '_ao'); cuire('AO')
        ao = list(aim.pixels); out = [0.0]*len(ao)
        for i in range(0, len(ao), 4):
            k = 0.78 + 0.22*ao[i]
            for c in range(3): out[i+c] = lin2srgb(base[c]*k)
            out[i+3] = 1.0
        col = bpy.data.images.new(o.name + '_couleur', tex, tex); col.pixels = out
        cn = nt.nodes.new('ShaderNodeTexImage'); cn.image = col
        nt.links.new(cn.outputs['Color'], bsdf.inputs['Base Color']); nt.nodes.remove(an)
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.6 if sans_ao else 0.9
    nt.links.new(nn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    bpy.data.objects.remove(hi)
    print('cuit', o.name, cibles[o.name], 'vc' if vc else 'couleur+AO')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=82,
    export_vertex_color='ACTIVE', export_apply=True)
print('OK', dst)
