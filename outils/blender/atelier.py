"""Outils de modélisation partagés par les scripts Blender de CellKit.

Repère d'écriture : celui de three.js (y en haut) ; P() convertit vers Blender.
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector

MOD = ''; SORTIE = ''
def dossier(mod, sous):
    global MOD, SORTIE
    MOD = mod; SORTIE = os.path.join(mod, sous); os.makedirs(SORTIE, exist_ok=True)

def P(v): return Vector((v[0], -v[2], v[1]))
def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

def vide(): bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(h, rug=.45, coat=.35):
    n = f'k_{h[1:]}_{int(rug*100)}'
    if n in bpy.data.materials: return bpy.data.materials[n]
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(h); b.inputs['Roughness'].default_value = rug
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .35
    return m
def actif(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def applique(o):
    actif(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def objet(nom, bm, m=None):
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return o
def joindre(nom, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    obs[0].name = nom; return obs[0]

def spheres(nom, l, m=None, sub=2):
    bm = bmesh.new()
    for x, y, z, r in l:
        g = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        bmesh.ops.translate(bm, verts=g['verts'], vec=P((x, y, z)))
    return objet(nom, bm, m)
def tube(nom, pts, r, m=None, n=10, bouts=True, repere=None):
    """Tube à rayon variable ; repère transporté pour éviter les torsions."""
    pts = [P(p) for p in pts]; k = len(pts); bm = bmesh.new(); an = []
    rr = r if callable(r) else (lambda u: r)
    ref = P(repere) if repere else None   # un repère imposé : deux tubes de même tracé se superposent sans vriller
    for i, p in enumerate(pts):
        t = (pts[min(k - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        if ref is None: ref = t.orthogonal().normalized()
        ref = (ref - t * ref.dot(t)).normalized(); b = t.cross(ref)
        an.append([bm.verts.new(p + rr(i / (k - 1)) * (ref * math.cos(a) + b * math.sin(a))) for a in [2 * math.pi * j / n for j in range(n)]])
    for a, b in zip(an, an[1:]):
        for j in range(n): bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    if bouts: bm.faces.new(an[0][::-1]); bm.faces.new(an[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objet(nom, bm, m)
def fondre(nom, obs, m, voxel, grain=0., taille=.6, faces=9000, lisse=6):
    """Réunit des volumes en une seule surface organique (remaillage voxel)."""
    o = joindre(nom, obs)
    o.data.materials.clear(); o.data.materials.append(m)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    s = o.modifiers.new('s', 'SMOOTH'); s.iterations = lisse; s.factor = .5
    if grain:
        t = bpy.data.textures.new(nom, 'CLOUDS'); t.noise_scale = taille; t.noise_depth = 3
        d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = grain; d.mid_level = .5
    applique(o)
    if len(o.data.polygons) > faces / 2:
        d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = min(1, faces / (2 * len(o.data.polygons))); applique(o)
    for p in o.data.polygons: p.use_smooth = True
    return o
def bouboule(nom, l, m, voxel=.07, **k): return fondre(nom, [spheres(nom + '_s', l)], m, voxel, **k)
def lobe(c, r, n, g, aplat=(1, 1, 1), petit=.42):
    """Une protéine globulaire : un paquet serré de petites boules."""
    rd = random.Random(g); l = [(c[0], c[1], c[2], r * .72)]
    for i in range(n):
        z = 1 - 2 * (i + .5) / n; a = i * 2.39996; q = math.sqrt(1 - z * z); d = r * rd.uniform(.62, .8)
        l.append((c[0] + d * q * math.cos(a) * aplat[0], c[1] + d * z * aplat[1], c[2] + d * q * math.sin(a) * aplat[2], r * petit * rd.uniform(.75, 1.1)))
    return l
def helice(a, b, r, tours, n=60, ph=0):
    a, b = Vector(a), Vector(b); t = (b - a).normalized(); u = t.orthogonal().normalized(); v = t.cross(u)
    return [tuple(a.lerp(b, i / n) + r * (u * math.cos(ph + 2 * math.pi * tours * i / n) + v * math.sin(ph + 2 * math.pi * tours * i / n))) for i in range(n + 1)]

def reprendre(kit, sauf=()):
    """Importe le modèle d'origine, soude, sépare par matière. Rend {matière: objet}."""
    bpy.ops.import_scene.gltf(filepath=os.path.join(MOD, kit + '.glb'))
    res = {}
    for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
        base = o.name; actif(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(o.data); bm.free()
        if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
        for q in list(bpy.context.selected_objects):
            if not q.data.polygons: bpy.data.objects.remove(q); continue
            idx = q.data.polygons[0].material_index; mm = q.data.materials[idx]
            q.data.materials.clear(); q.data.materials.append(mm)
            for p in q.data.polygons: p.use_smooth = True; p.material_index = 0
            cle = mm.name.split('.')[0].replace('ck_', '')
            q.name = f'{base}__{cle}'
            if cle in sauf: bpy.data.objects.remove(q); continue
            res.setdefault(cle, []).append(q)
    return res
def coque(nom, a, b, c, ep, m, gondole=.012, nt=160, nf=40):
    """Demi-ellipsoïde creux, ouvert vers z+ (three), à bord arrondi."""
    bm = bmesh.new(); prof = []
    for k in range(nf + 1): prof.append((k / nf * math.pi / 2, 0.))
    for k in range(1, 6): prof.append((math.pi / 2, k / 6))
    for k in range(nf, -1, -1): prof.append((k / nf * math.pi / 2, 1.))
    an = []
    for f, e in prof:
        t = ep * e; av = .32 * ep * math.sin(math.pi * e) if 0 < e < 1 else 0
        if f < 1e-6: an.append([bm.verts.new(P((0, 0, -(c - t))))]); continue
        l = []
        for j in range(nt):
            h = 2 * math.pi * j / nt; q = 1 + gondole * (math.sin(3 * h + 1) + .6 * math.sin(5 * h + 4 * f)) * math.sin(f)
            l.append(bm.verts.new(P(((a - t) * q * math.sin(f) * math.cos(h), (b - t) * q * math.sin(f) * math.sin(h), -(c - t) * math.cos(f) + av))))
        an.append(l)
    for A, B in zip(an, an[1:]):
        for j in range(nt):
            k = (j + 1) % nt
            if len(A) == 1: bm.faces.new((A[0], B[k], B[j]))
            elif len(B) == 1: bm.faces.new((A[j], A[k], B[0]))
            else: bm.faces.new((A[j], A[k], B[k], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objet(nom, bm, m)
def oter(r, cle, debut=''):
    for o in list(r[cle]):
        if o.name.startswith(debut): r[cle].remove(o); bpy.data.objects.remove(o)
def boite(o):
    c = [o.matrix_world @ v.co for v in o.data.vertices]; c = [(p.x, p.z, -p.y) for p in c]
    return [min(p[i] for p in c) for i in range(3)], [max(p[i] for p in c) for i in range(3)]

def creux(o):
    """Couleur par sommet : assombrit les creux, éclaircit un peu les bosses."""
    me = o.data; n = len(me.vertices); s = [Vector() for _ in range(n)]; k = [0] * n; L = [0.] * n
    for e in me.edges:
        a, b = e.vertices; d = me.vertices[b].co - me.vertices[a].co
        s[a] += d; s[b] -= d; k[a] += 1; k[b] += 1; L[a] += d.length; L[b] += d.length
    c = [(s[i].dot(me.vertices[i].normal) / L[i] if L[i] else 0) for i in range(n)]
    for _ in range(3):
        q = [0.] * n; w = [0] * n
        for e in me.edges:
            a, b = e.vertices; q[a] += c[b]; q[b] += c[a]; w[a] += 1; w[b] += 1
        c = [(c[i] + q[i] / w[i]) / 2 if w[i] else c[i] for i in range(n)]
    at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for i in range(n):
        f = max(.5, min(1.0, .93 - 2.1 * c[i])); at.data[i].color = (f, f * (1 - .06 * (1 - f)), f, 1)
    me.color_attributes.active_color = at; me.color_attributes.render_color_index = 0

def formes(o, etats):
    """Clés de forme : `etats` = {nom: objet de même topologie}. La page anime le passage de l'une à l'autre."""
    o.shape_key_add(name='base')
    for nom, q in etats.items():
        k = o.shape_key_add(name=nom); k.value = 0
        for i, v in enumerate(q.data.vertices): k.data[i].co = v.co
        bpy.data.objects.remove(q)
    return o

def sortir(kit):
    t = 0; vivant = any(o.type == 'MESH' and o.data.shape_keys for o in bpy.context.scene.objects)
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        if not o.data.color_attributes: creux(o)
        o.data.calc_loop_triangles(); t += len(o.data.loop_triangles)
        a, b = boite(o); print('   ', o.name, len(o.data.vertices), [round(x, 2) for x in a], [round(x, 2) for x in b])
    f = os.path.join(SORTIE, kit + '.glb')
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_apply=not vivant, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=False, export_animations=False)
    print('OK', kit, t, 'triangles', os.path.getsize(f) // 1024, 'Ko')


def cellule(bm, place, n=3, arrondi=.45):
    """Ajoute une cellule : un cube arrondi dont `place(u, v, w)` donne la position (u, v, w dans [-1, 1])."""
    vs = {}
    def som(p):
        if p not in vs:
            q = Vector([c / n for c in p]); s = q.normalized() * 1.12; r = q.lerp(s, arrondi)
            vs[p] = bm.verts.new(P(place(*[max(-1, min(1, c)) for c in r])))
        return vs[p]
    for ax in range(3):
        for s in (-n, n):
            for i in range(-n, n, 1):
                for j in range(-n, n, 1):
                    def pt(a, b):
                        q = [0, 0, 0]; q[ax] = s; q[(ax + 1) % 3] = a; q[(ax + 2) % 3] = b; return tuple(q)
                    f = [som(pt(i, j)), som(pt(i + 1, j)), som(pt(i + 1, j + 1)), som(pt(i, j + 1))]
                    bm.faces.new(f if s > 0 else f[::-1])

def extruder(nom, contour, z0, z1, m):
    """Un contour (x, y) épaissi de z0 à z1."""
    bm = bmesh.new(); a = [bm.verts.new(P((x, y, z0))) for x, y in contour]; b = [bm.verts.new(P((x, y, z1))) for x, y in contour]
    n = len(contour); bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    o = objet(nom, bm, m); angles(o); return o
def angles(o, deg=35):
    """Lisse les surfaces mais garde les arêtes vives."""
    actif(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg))
def teinter(o, f):
    """Couleur par sommet choisie : f(x, y, z) rend une valeur de gris de 0 à 1."""
    at = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for v in o.data.vertices: g = f(v.co.x, v.co.z, -v.co.y); at.data[v.index].color = (g, g, g, 1)
    o.data.color_attributes.active_color = at
def mitos(nom, l, m=None):
    """Des mitochondries : (x, y, z, angle, longueur)."""
    return joindre(nom, [tube('m', [(x + L * math.cos(a) * (u - .5), y + L * math.sin(a) * (u - .5), z) for u in [i / 10 for i in range(11)]], (lambda L: lambda u: L * .27 * max(.05, math.sin(math.pi * u)) ** .45)(L), m or mat('#D07A3A', .45), n=10) for x, y, z, a, L in l])

def lisse(pts, n=12):
    """Catmull-Rom, comme la courbe de three.js."""
    p = [Vector(q) for q in pts]; p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]; r = []
    for i in range(1, len(p) - 2):
        for k in range(n):
            t = k / n; a, b, c, d = p[i - 1:i + 3]
            r.append(tuple(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return r + [tuple(p[-2])]

def feuille(L, W, m, base=(0, 0, 0), az=0., mont=.5, arc=.9, dents=0, pli=.25, nu=26, nv=8, pointe=.8, nerv=None):
    """Un limbe : L longueur, W demi-largeur, az azimut, mont pente au départ, arc retombée."""
    bm = bmesh.new(); g = []
    def place(u, v):
        # la ligne médiane monte puis retombe
        a = mont - arc * u; x = L * (u - .0) * math.cos(mont - arc * u / 2); y = L * u * math.sin(mont - arc * u / 2)
        w = W * math.sin(math.pi * min(1, max(0, u)) ** pointe) ** .85
        if dents and abs(v) > .99: w *= 1 + .1 * math.sin(dents * math.pi * 2 * u)
        z = w * v; h = pli * abs(z) + .03 * W * math.sin(u * 22 + 3 * abs(v)) * abs(v)
        x -= h * math.sin(a); y += h * math.cos(a)
        return (base[0] + x * math.cos(az) - z * math.sin(az), base[1] + y, base[2] + x * math.sin(az) + z * math.cos(az))
    for i in range(nu + 1): g.append([bm.verts.new(P(place(.002 + .996 * i / nu, 2 * j / nv - 1))) for j in range(nv + 1)])
    for i in range(nu):
        for j in range(nv): bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = objet('f', bm, m); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .02 * max(W, .4) + .008; s.offset = 0; applique(o)
    if nerv: return joindre('f', [o, tube('n', [place(.002 + .95 * i / 14, 0) for i in range(15)], lambda u: .035 * W * (1.3 - u) + .006, nerv, n=6)])
    return o

def coque_carree(nom, cx, cy, a, b, c, ep, m, e=.42, nt=72, nf=18):
    """Une cellule végétale (boîte aux coins ronds) ouverte vers z+."""
    s = lambda v: math.copysign(abs(v) ** e, v); bm = bmesh.new(); prof = [(k / nf * math.pi / 2, 0.) for k in range(nf + 1)] + [(math.pi / 2, .5)] + [(k / nf * math.pi / 2, 1.) for k in range(nf, -1, -1)]; an = []
    for f, t in prof:
        d = ep * t; av = .25 * ep if t == .5 else 0
        if f < 1e-6: an.append([bm.verts.new(P((cx, cy, -(c - d))))]); continue
        an.append([bm.verts.new(P((cx + (a - d) * s(math.sin(f)) * s(math.cos(h)), cy + (b - d) * s(math.sin(f)) * s(math.sin(h)), -(c - d) * s(math.cos(f)) + av))) for h in [2 * math.pi * j / nt + .01 for j in range(nt)]])
    for A, B in zip(an, an[1:]):
        for j in range(nt):
            k = (j + 1) % nt
            if len(A) == 1: bm.faces.new((A[0], B[k], B[j]))
            elif len(B) == 1: bm.faces.new((A[j], A[k], B[0]))
            else: bm.faces.new((A[j], A[k], B[k], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return objet(nom, bm, m)

def terre(nom, x0, x1, y0, y1, z0, z1, g=1, grains=60):
    """Un bloc de sol à la surface bosselée, coupé net devant."""
    bm = bmesh.new(); nx, nz = 60, 16; rd = random.Random(g); T = []
    f = lambda x, z: y1 + .06 * math.sin(3 * x + g) + .05 * math.sin(5.3 * x + 2 * z) + .05 * math.sin(4 * z + x)
    for i in range(nx + 1): T.append([bm.verts.new(P((x0 + (x1 - x0) * i / nx, f(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz), z0 + (z1 - z0) * j / nz))) for j in range(nz + 1)])
    for i in range(nx):
        for j in range(nz): bm.faces.new((T[i][j], T[i][j + 1], T[i + 1][j + 1], T[i + 1][j]))
    bord = [T[i][nz] for i in range(nx + 1)] + [T[nx][j] for j in range(nz - 1, -1, -1)] + [T[i][0] for i in range(nx - 1, -1, -1)] + [T[0][j] for j in range(1, nz)]
    bas = [bm.verts.new((v.co.x, v.co.y, y0)) for v in bord]; n = len(bord)
    for i in range(n): bm.faces.new((bord[i], bord[(i + 1) % n], bas[(i + 1) % n], bas[i]))
    bm.faces.new(bas); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=[q for q in bm.faces if len(q.verts) > 4])
    o = objet('t', bm, mat('#A98458', .9, 0)); angles(o)
    l = [(rd.uniform(x0 + .1, x1 - .1), rd.uniform(y0 + .1, y1 - .15), z1 - .02, rd.uniform(.04, .13)) for _ in range(grains)] + [(x, f(x, z) - .02, z, rd.uniform(.04, .1)) for x, z in [(rd.uniform(x0 + .1, x1 - .1), rd.uniform(z0 + .1, z1 - .1)) for _ in range(grains // 2)]]
    q = spheres('g', l, mat('#7E5F3C', .9, 0), sub=2)
    return joindre(nom, [o, q])

def racines(base, dirs, L, r, m, g=1, prof=1):
    """Des racines qui descendent en se ramifiant."""
    rd = random.Random(g); obs = []
    def une(p, d, L, r, k):
        pts = [Vector(p)]; n = 10
        for i in range(n): d = (d + Vector((rd.uniform(-.22, .22), rd.uniform(-.12, .02), rd.uniform(-.18, .18)))).normalized(); pts.append(pts[-1] + d * L / n)
        obs.append(tube('r', pts, lambda u: r * (1 - .8 * u) + .004, m, n=7))
        if k:
            for i in (3, 5, 7): une(tuple(pts[i]), (d + Vector((rd.choice((-1, 1)) * rd.uniform(.5, .9), -.1, rd.uniform(-.3, .3)))).normalized(), L * .42, r * .5, k - 1)
    for d in dirs: une(base, Vector(d).normalized(), L * rd.uniform(.8, 1.1), r, prof)
    return obs

# ------------------------------------------------------------------ rendre une image (les dessins « 2D façon 3D »)
def studio(fichier, L, H, large, echantillons=160, centre=(0, 0), vise=None):
    """Rend la scène de face, fond transparent. `large` : largeur montrée ; `centre` : le milieu (x, y) ; `vise` : direction de vue."""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = echantillons; s.cycles.use_denoising = False; s.cycles.max_bounces = 5
    s.render.film_transparent = True; s.render.resolution_x = L; s.render.resolution_y = H; s.render.resolution_percentage = 100
    s.view_settings.view_transform = 'Standard'; s.render.threads_mode = 'AUTO'
    w = s.world or bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, .97, .94, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .62
    for m in bpy.data.materials:
        # la couleur par sommet (creux, stries) doit aussi compter au rendu
        if not m.use_nodes or m.get('vu'): continue
        nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
        if not b or b.inputs['Base Color'].is_linked: continue
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1
        x.inputs[6].default_value = b.inputs['Base Color'].default_value; nt.links.new(a.outputs[0], x.inputs[7]); nt.links.new(x.outputs[2], b.inputs['Base Color']); m['vu'] = 1
    for o in s.objects:
        if o.type == 'MESH' and not o.data.color_attributes: creux(o)
    def soleil(d, e, taille):
        l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.angle = taille; o = bpy.data.objects.new('l', l); s.collection.objects.link(o)
        o.rotation_euler = (-P(d)).to_track_quat('-Z', 'Y').to_euler()
    soleil((-.55, .9, .9), 2.1, .5); soleil((.9, .1, .7), .5, 1.2)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = large * max(1, H / L) if H > L else large; c.clip_end = 200
    o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o
    d = P(vise or (0, 0, 1)).normalized(); o.location = P((centre[0], centre[1], 0)) + d * 50; o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = fichier
    bpy.ops.render.render(write_still=True)
