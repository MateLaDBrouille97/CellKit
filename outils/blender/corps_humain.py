"""Lot « corps humain » : nerf et fibre, glande gastrique, lobule hépatique, thymus, cellules du sang.

    python3 corps_humain.py <dossier public/models> [modèle ...]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import atelier
from atelier import *
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
atelier.dossier(args[0], 'fonctions'); VOULUS = args[1:]


# ------------------------------------------------------------------ du nerf à la fibre
TRONC = [(-7.0, .5, .1), (-5.6, -.7, .35), (-4.2, .1, .5), (-2.6, 1.3, .5)]
FIBRES = [(0, 0)] + [(1.27 * math.sin(math.radians(a)), 1.27 * math.cos(math.radians(a))) for a in (90, 30, -30, -90, 210, 150)]
UNITE = {1: (1.4, 1.27 + .6, 0), 3: (.7, -.93, 1.63), 6: (2.4, 1.2, -1.05)}

def unite():
    for k, (y, z) in enumerate(FIBRES):
        N = 37 * 4; o = tube(f'Fibre_{k}', [(-1 + 8 * i / N, y, z) for i in range(N + 1)], lambda u: .6 * min(1, .55 + 14 * u), mat('#FFFFFF', .5), n=20)
        teinter(o, lambda x, *_: .62 if (round((x + 1) / 8 * N) % 4) == 0 else 1.0)
        l = []
        for i in range(19):
            r = .13 * math.sqrt(i) * 1.0; a = i * 2.39996; yy, zz = y + r * math.sin(a), z + r * math.cos(a)
            l.append(tube('m', [(6.95, yy, zz), (7.35, yy, zz)], .062, mat('#F0B49F', .5), n=8))
        joindre(f'Myofibrilles_{k}', l)
    jaune = mat('#E9C25A', .42)
    obs = [tube('t', lisse(TRONC), .11, jaune, n=12)]
    for k, f in UNITE.items():
        y, z = FIBRES[k]; d = Vector((0, f[1] - y, f[2] - z)).normalized(); m = Vector(TRONC[-1]).lerp(Vector(f), .5) + d * .45
        obs.append(tube('b', lisse([TRONC[-1], tuple(m), f]), lambda u: .1 - .03 * u, jaune, n=10))
        # l'arborisation : des doigts posés sur la fibre
        w = d.cross(Vector((1, 0, 0)))
        for sx, sw in ((.42, .0), (-.4, .1), (.3, .3), (.28, -.3), (-.25, -.28), (-.28, .32)):
            ang = sw / .62; q = Vector((f[0] + sx, y, z)) + (d * math.cos(ang) + w * math.sin(ang)) * .64
            obs.append(tube('d', lisse([f, tuple((Vector(f) + q) / 2 + d * .06), tuple(q)], 5), lambda u: .06 + .03 * u, jaune, n=8)); obs.append(spheres('s', [(*q, .1)], jaune))
    joindre('Axone', obs)
    pts = lisse(TRONC, 40); L = len(pts); G = []
    for i in range(6):
        a = int(L * (.13 + i * .145)); G.append(tube('g', pts[a:a + int(L * .125)], lambda u: .22 * (math.sin(math.pi * min(max(u, .001), .999)) ** .3 * .5 + .55), mat('#F5E8C4', .5), n=16))
    joindre('Myeline', G)
    # la moelle épinière, en tranche, et le motoneurone dans la corne avant
    cx, cy = -7.6, 1.3
    ext = [(cx + 2.0 * math.cos(a) * (1 - .10 * math.exp(-((math.sin(a) - 1) * 3) ** 2)), cy + 1.55 * math.sin(a) * (1 - .1 * math.exp(-(math.cos(a) * 5) ** 2))) for a in [2 * math.pi * i / 72 for i in range(72)]]
    o = extruder('Moelle', ext, -.75, -.25, mat('#F2E9D8', .55)); b = o.modifiers.new('b', 'BEVEL'); b.width = .05; b.segments = 3; b.limit_method = 'ANGLE'; applique(o)
    aile = lambda s: [(cx + s * x, cy + y, -.24, r) for x, y, r in [(.12, 0, .2), (.35, .02, .24), (.55, .3, .24), (.75, .62, .2), (.95, .92, .13), (.6, -.3, .32), (.72, -.6, .36), (.5, -.62, .3)]]
    bouboule('Substance_grise', aile(1) + aile(-1), mat('#E2B6A6', .5), .06, faces=6000, lisse=6)
    rd = random.Random(3); c = Vector((-7.0, .5, .1)); ob = [spheres('c', [(*c, .24)])]
    for i in range(7):
        a = i * .9 + .4; d = Vector((math.cos(a), math.sin(a), .35)); ob.append(tube('d', lisse([tuple(c), tuple(c + d * .35), tuple(c + d * .62 + Vector((rd.uniform(-.1, .1), rd.uniform(-.1, .1), 0)))], 5), lambda u: .09 * (1 - u) + .02, n=8))
    fondre('Motoneurone', ob, mat('#D99A2B', .4), .03, faces=6000, lisse=3)

def plaque():
    """La plaque motrice coupée en deux : bouton, fente, plis, sarcomère."""
    f0 = lambda x: min(.62, 1.35 - 1.78 * math.sqrt(max(0, 1 - (x / 2.9) ** 2)))
    c = [(-4.6, .62)]; x = -4.2; xs = [-4.6 + .04 * i for i in range(231)]; plis = [-1.95 + .65 * k for k in range(7)]; prof = []
    for x in xs:
        d = min(abs(x - q) for q in plis); y = f0(x); prof.append((x, y - (.85 * (1 - (d / .13) ** 4) if d < .13 else 0)))
    ct = prof + [(4.6, -3.7), (-4.6, -3.7)]
    extruder('Fibre', ct, -2.4, 0, mat('#D9785C', .5))
    r = [tube('l', [(x, y + .015, 0.02) for x, y in prof], .045, mat('#8E3522', .45), n=7)]; joindre('Sarcolemme', r)
    rc = []
    for q in [-2.275 + .65 * k for k in range(8)]:
        for z in (-.12, -.7, -1.3, -1.9):
            for dx in (-.09, .09): rc.append(tube('r', [(q + dx, f0(q + dx) - .06, z), (q + dx, f0(q + dx) + .13, z)], lambda u: .05 + .025 * u, mat('#7B5EA7', .4), n=8))
    joindre('Recepteurs', rc)
    o = coque('Bouton', 2.6, 1.5, 1.9, .1, mat('#F2D58A', .42)); o.location = P((0, 1.35, 0)); bpy.context.view_layer.update(); actif(o); bpy.ops.object.transform_apply(location=True)
    tube('Axone', lisse([(0, 2.72, -.8), (.1, 3.6, -.85), (.5, 4.6, -.9), (1.2, 5.6, -1)]), .42, mat('#F2D58A', .42), n=18)
    joindre('Gaine', [tube('g', lisse([(.2, 3.7, -.85), (.5, 4.6, -.9), (1.15, 5.5, -1)], 10), lambda u: .62 * (.72 + .28 * math.sin(math.pi * u) ** .3), mat('#F7EED2', .5), n=20)])
    mitos('Mito_bouton', [(-1.35, 1.75, -.75, .3, .8), (1.3, 1.85, -.8, -.4, .8), (.1, 2.2, -.9, .1, .7)])
    # un sarcomère devant la coupe
    y0 = -2.35
    for s, n in ((-1, 'G'), (1, 'D')):
        ob = [tube('z', [(s * 3.0, y0 - .95, .16), (s * 3.0, y0 + .95, .16)], .09, mat('#5E4A8C', .4), n=8)]
        for k in range(6): y = y0 - .8 + .32 * k; ob.append(tube('a', [(s * 3.0, y, .16), (s * .75, y, .16)], .042, mat('#4F86D9', .4), n=7))
        joindre('Actine_' + n, ob)
    M = []
    for k in range(5):
        y = y0 - .64 + .32 * k; M.append(tube('m', [(-1.75, y, .16), (1.75, y, .16)], .07, mat('#C8453A', .4), n=8))
        for i in range(9):
            for s in (-1, 1): x = s * (.35 + i * .16); M.append(tube('t', [(x, y, .16), (x + s * .05, y + (.12 if i % 2 else -.12), .2)], .028, mat('#E58A6A', .4), n=5))
    joindre('Myosine', M)
    mitos('Mito_fibre', [(-3.9, -1.0, .06, 1.3, .9), (3.9, -1.1, .06, 1.8, .9), (-3.9, -2.6, .06, 1.5, .9), (3.9, -2.7, .06, 1.5, .9)])

# ------------------------------------------------------------------ la glande gastrique
def glande():
    A0, A1 = math.radians(145), math.radians(395)   # l'ouverture regarde vers z+
    ob = {k: bmesh.new() for k in ('Mucus', 'Souche', 'Parietale', 'Endocrine', 'Principale', 'Antre_mucus', 'Antre_G')}
    noy = {k: [] for k in ob}; N = 8
    def cel(ty, y0, y1, a, da, r0, r1, bord):
        ym, h = (y0 + y1) / 2, (y1 - y0) / 2 * .95; rm, dr = (r0 + r1) / 2, (r1 - r0) / 2
        par = ty == 'Parietale'
        if par: rm += .16; dr += .1
        def place(u, v, w):
            k = (.42 + .62 * (u + 1) / 2) if par else (.86 + .1 * (u + 1) / 2)
            r = rm + dr * u; t = a + da * .48 * w * k; return (r * math.cos(t), ym + h * v * (min(1.18, k + .22) if par else 1), r * math.sin(t))
        cellule(ob[ty], place, n=3, arrondi=.4)
        # un noyau affleure sur la tranche des cellules coupées
        if bord: t = a + da * .4 * bord; rr = rm + dr * (.45 if 'ucus' in ty else .1); noy[ty].append((rr * math.cos(t), ym - (.05 if 'ucus' in ty else 0), rr * math.sin(t), .15 if ty != 'Endocrine' else .13))
    H = .82; Y = 4.0
    rangs = ['Mucus'] * 3 + ['Souche'] + ['Parietale', 'Parietale', 'Mixte', 'Parietale', 'Parietale'] + ['Principale'] * 3
    for k, ty in enumerate(rangs):
        y1 = Y - k * H; da = (A1 - A0) / N
        for i in range(N):
            a = A0 + (i + .5 + (.0 if k % 2 else .0)) * da; b = -1 if i == 0 else 1 if i == N - 1 else 0
            t = ('Endocrine' if i in (0, 5) else 'Parietale') if ty == 'Mixte' else ty
            cel(t, y1 - H, y1, a, da, .42, 1.3, b)
            if k > 3: cel('Antre_G' if k in (6, 8) and i in (0, 3, 7) else 'Antre_mucus', y1 - H, y1, a, da, .42, 1.3, b)
    yb = Y - len(rangs) * H
    for i in range(6):   # le fond du tube
        a = A0 + (i + .5) * (A1 - A0) / 6
        for t in ('Principale', 'Antre_mucus'): cel(t, yb - .7, yb + .02, a, (A1 - A0) / 6, .03, 1.0, 0)
    # l'épithélium de surface, autour de l'entrée
    for ir in range(4):
        r = 1.72 + ir * .62; m = 12 + ir * 5
        for i in range(m):
            a = A0 - .0 + (i + .5) * (A1 - A0) / m; da = (A1 - A0) / m; b = -1 if i == 0 else 1 if i == m - 1 else 0
            def place(u, v, w, r=r, a=a, da=da): rr = r + .3 * u; t = a + da * .48 * w; return (rr * math.cos(t), 4.0 + .55 * v - .12 * max(0, 1.9 - rr), rr * math.sin(t))
            cellule(ob['Mucus'], place, n=3, arrondi=.4)
            if b: t = a + da * .4 * b; noy['Mucus'].append((r * math.cos(t), 3.72, r * math.sin(t), .14))
    C = dict(Mucus='#EFE4D2', Souche='#8CC27A', Parietale='#E58C74', Endocrine='#E2B93E', Principale='#8F9BD6', Antre_mucus='#EFE4D2', Antre_G='#E2B93E')
    for k, bm in ob.items(): bmesh.ops.recalc_face_normals(bm, faces=bm.faces); objet(k, bm, mat(C[k], .42)); spheres(k + '_noyaux', noy[k], mat('#6E4FA0', .4))
    # le gel de mucus, posé sur la surface
    bm = bmesh.new(); cellule(bm, lambda u, v, w: ((1.9 + 1.75 * u) * math.cos((A0 + A1) / 2 + (A1 - A0) / 2 * w), 4.95 + .28 * v, (1.9 + 1.75 * u) * math.sin((A0 + A1) / 2 + (A1 - A0) / 2 * w)), n=14, arrondi=.08)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); objet('Gel', bm, mat('#BFD9EA', .2, .8))
    cap = []
    for a in (200, 255, 300, 345):
        a = math.radians(a); rd = random.Random(int(a * 100)); cap.append(tube('c', lisse([((2.0 + rd.uniform(-.15, .2)) * math.cos(a + .08 * math.sin(i * 1.3)), 3.1 - i * 1.0, (2.0 + rd.uniform(-.15, .2)) * math.sin(a + .08 * math.sin(i * 1.3))) for i in range(10)]), .13, mat('#C8453A', .35), n=10))
    joindre('Capillaires', cap)

def parietale():
    """Une cellule pariétale ouverte : canalicule, pompes, mitochondries, noyau."""
    coque('Coque', 3.0, 2.7, 2.2, .13, mat('#EFA68E', .42), gondole=.03)
    br = [[(0, 2.75, -.2), (.05, 1.7, -.35), (-.05, .7, -.45), (.0, -.1, -.5)], [(.03, 1.5, -.38), (.7, 1.0, -.5), (1.35, .85, -.55)], [(-.02, 1.2, -.4), (-.75, .75, -.5), (-1.4, .75, -.55)], [(0, .3, -.45), (.65, -.15, -.55), (1.2, -.35, -.6)], [(0, .35, -.45), (-.7, -.05, -.55), (-1.25, -.2, -.6)]]
    fondre('Canalicule', [tube('b', lisse(q), lambda u: .27 - .07 * u) for q in br], mat('#F2DE8A', .3, .7), .06, grain=.06, taille=.2, faces=14000, lisse=3)
    P0 = []
    for q in br:
        l = [Vector(x) for x in lisse(q, 6)]
        for i in range(2, len(l) - 1, 3):
            t = (l[i + 1] - l[i - 1]).normalized(); w = Vector((-t.y, t.x, 0)).normalized()
            for s in (-1, 1): c = l[i] + w * .27 * s + Vector((0, 0, .1)); P0.append(spheres('p', [(*(c + w * .05 * s), .1), (*(c - w * .03 * s), .085)], mat('#3E6FB0', .35)))
    joindre('Pompes', P0)
    spheres('Noyau', [(0, -1.45, -.5, .72)], mat('#7B4FA0', .4), sub=4)
    rd = random.Random(5); M = []
    ax = [(q[0], q[1]) for b in br for q in lisse(b, 5)]
    for _ in range(4000):
        if len(M) >= 34: break
        x, y = rd.uniform(-2.5, 2.5), rd.uniform(-2.2, 2.2)
        if (x / 2.6) ** 2 + (y / 2.3) ** 2 > .82 or math.hypot(x, y + 1.45) < 1.05 or abs(x) < .55 and y > -.4: continue
        if any(math.hypot(x - m[0], y - m[1]) < .5 for m in M): continue
        if min(math.hypot(x - a, y - b) for a, b in ax) < .42: continue
        M.append((x, y, -.45 + rd.uniform(-.15, .15), rd.uniform(0, 3.1), .62))
    mitos('Mitochondries', M)

# ------------------------------------------------------------------ le lobule hépatique
def lobule():
    R, Hh = 5.0, .5; AP = R * math.cos(math.pi / 6)
    zones = {1: bmesh.new(), 2: bmesh.new(), 3: bmesh.new()}; noy = {1: [], 2: [], 3: []}; sin, can = [], []
    def limite(a): return AP / math.cos(((a - math.radians(0) + math.pi / 6) % (math.pi / 3)) - math.pi / 6)
    def plaque(a, r0, rmax):
        r = r0
        while r + .23 < rmax:
            z = 3 if r < 2.0 else 2 if r < 3.5 else 1; larg = min(.27, r * .115 if r < 2 else .27)
            for y in (0, 1):
                def place(u, v, w): rr = r + .215 * u; t = larg * w; return (rr * math.cos(a) - t * math.sin(a), (y - .5) * Hh * 1.02 + .235 * v, rr * math.sin(a) + t * math.cos(a))
                cellule(zones[z], place, n=2, arrondi=.42)
            noy[z].append((r * math.cos(a), .42, r * math.sin(a), .11)); r += .455
    # vus d'au-dessus : y vers nous ; les coins de l'hexagone à 30 + 60k degrés
    for i in range(12):
        a = math.radians(30 * i + 7.5); plaque(a, .95, 2.3)
    for i in range(24):
        a = math.radians(15 * i + 7.5); plaque(a, 2.42, limite(a) - .18)
        b = math.radians(15 * i); coin = (i % 4) == 2
        sin.append(tube('s', [((r) * math.cos(b), .0, r * math.sin(b)) for r in [.62 + (limite(b) - (.55 if coin else .1) - .62) * k / 14 for k in range(15)]] if i % 2 == 0 else [(r * math.cos(b + .131 * max(0, (2.6 - r) / .9)), 0, r * math.sin(b + .131 * max(0, (2.6 - r) / .9))) for r in [1.9 + (limite(b) - .1 - 1.9) * k / 12 for k in range(13)]], .125, mat('#D8574A', .35), n=9))
        c = math.radians(15 * i + 7.5); can.append(tube('c', [(r * math.cos(c), .5, r * math.sin(c)) for r in [2.4 + (limite(c) - .2 - 2.4) * k / 6 for k in range(7)]], .035, mat('#4E9A3E', .35), n=6))
    for z, bm in zones.items():
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); objet(f'Zone_{z}', bm, mat({1: '#EDB8A2', 2: '#DB9C86', 3: '#C4826E'}[z], .45)); spheres(f'Noyaux_{z}', noy[z], mat('#6E4FA0', .4))
    joindre('Sinusoides', sin); joindre('Canalicules', can)
    def vase(nom, x, z, r, h, m, ep=.06):
        ob = tube(nom, [(x, -.62, z), (x, h, z)], r, m, n=26, bouts=False); s = ob.modifiers.new('s', 'SOLIDIFY'); s.thickness = ep; s.offset = -1; applique(ob); angles(ob); return ob
    vase('Veine_centrale', 0, 0, .56, .85, mat('#4A78BE', .35), .1)
    vp, ah, cb = [], [], []
    for k in range(6):
        a = math.radians(30 + 60 * k); x, z = R * .985 * math.cos(a), R * .985 * math.sin(a); w = (-math.sin(a), math.cos(a))
        vp.append(vase('v', x, z, .33, .78, mat('#7B5EA7', .35))); ah.append(vase('a', x + .47 * w[0] - .1 * math.cos(a), z + .47 * w[1] - .1 * math.sin(a), .16, .9, mat('#D0332A', .35), .05)); cb.append(vase('c', x - .47 * w[0] - .1 * math.cos(a), z - .47 * w[1] - .1 * math.sin(a), .17, .84, mat('#5FA04E', .35), .05))
    joindre('Veines_portes', vp); joindre('Arteres', ah); joindre('Canaux_biliaires', cb)
    bm = bmesh.new(); a = [bm.verts.new(P((1.03 * R * math.cos(math.radians(30 + 60 * k)), -.62, 1.03 * R * math.sin(math.radians(30 + 60 * k))))) for k in range(6)]; f = bm.faces.new(a[::-1]); g = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)], vec=P((0, -.16, 0))); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = objet('Socle', bm, mat('#F0D3C6', .6)); angles(o)

# ------------------------------------------------------------------ le thymus
def thymus():
    """Un lobule ouvert : capsule, cortex bourré de thymocytes, médulla claire, corpuscules de Hassall."""
    A, B, Cc = 4.7, 3.5, 2.4; MX, MY, MA, MB = .75, -.55, 2.15, 1.75
    coque('Capsule', A, B, Cc, .16, mat('#C9A7A0', .5), gondole=.02); coque('Fond_cortex', A - .17, B - .17, Cc - .2, .05, mat('#8570BC', .6), gondole=.02)
    # la médulla : un volume clair, coupé au même plan
    m = spheres('m', [(MX, MY, -.35, 1)], sub=5); m.scale = (MA, 1.0, MB); m.location = P((MX - MX * MA, MY - MY * MB, 0)); bpy.context.view_layer.update(); actif(m); bpy.ops.object.transform_apply(location=True, scale=True)
    m.name = 'Medulla'; m.data.materials.append(mat('#E6DAF2', .55)); t = bpy.data.textures.new('md', 'CLOUDS'); t.noise_scale = .9; d = m.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = .35; applique(m)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.bisect(plane_co=P((0, 0, -.28)), plane_no=P((0, 0, 1)), use_fill=True, clear_outer=True); bpy.ops.object.mode_set(mode='OBJECT'); angles(m)
    rd = random.Random(7); cx, md = [], []
    dansM = lambda x, y, k=1.: ((x - MX) / (MA * k)) ** 2 + ((y - MY) / (MB * k)) ** 2 < 1
    ess = 0
    while len(cx) < 760 and ess < 60000:
        ess += 1; x, y = rd.uniform(-A, A), rd.uniform(-B, B); r = rd.uniform(.1, .15); z = rd.uniform(-.4, -.05)
        if (x / (A - .32)) ** 2 + (y / (B - .32)) ** 2 > 1 or dansM(x, y, 1.05): continue
        if any((x - q[0]) ** 2 + (y - q[1]) ** 2 + (z - q[2]) ** 2 < (r + q[3]) ** 2 * .85 for q in cx): continue
        cx.append((x, y, z, r))
    ess = 0; H = [(1.5, -.2, .42), (.1, -1.15, .34)]
    while len(md) < 75 and ess < 20000:
        ess += 1; x, y = rd.uniform(-2, 4), rd.uniform(-3, 2); r = rd.uniform(.11, .15)
        if not dansM(x, y, .9) or any(math.hypot(x - h[0], y - h[1]) < h[2] + .2 for h in H) or any(math.hypot(x - q[0], y - q[1]) < .28 for q in md): continue
        md.append((x, y, -.2, r))
    spheres('Thymocytes_cortex', cx, mat('#5E4A9C', .42), sub=2); spheres('Thymocytes_medulla', md, mat('#A58FD0', .42), sub=2)
    def etoile(c, r, m, g):
        q = random.Random(g); ob = [spheres('c', [(*c, r)])]
        for i in range(6): a = i * 1.047 + q.uniform(-.3, .3); d = Vector((math.cos(a), math.sin(a), .1)); ob.append(tube('b', [tuple(Vector(c) + d * r * 3.1 * u) for u in (0, .3, .6, 1)], lambda u: r * .55 * (1 - u) + .025, n=7))
        return ob
    ob = [];  [ob.extend(etoile(c, .17, None, i)) for i, c in enumerate([(-3.2, .7, .0), (-2.2, 1.9, .0), (-.3, 2.5, .0), (1.9, 2.3, .0), (-2.9, -1.1, .0), (-1.9, .3, .0), (3.6, .9, 0)])]
    fondre('Cellules_nourricieres', ob, mat('#4FA58F', .42), .045, faces=16000, lisse=2)
    ob = [];  [ob.extend(etoile(c, .19, None, 40 + i)) for i, c in enumerate([(-.6, -.1, -.08), (.9, .55, -.08), (2.2, -1.1, -.08), (1.1, -1.5, -.08)])]
    fondre('Cellules_presentatrices', ob, mat('#E0703A', .42), .045, faces=12000, lisse=2)
    for i, (x, y, r) in enumerate(H):
        ob = []
        for j in range(4):
            q = coque('h', r * (1 - .23 * j), r * (1 - .23 * j), r * .8 * (1 - .23 * j), r * .1, mat(['#E3A93E', '#F3D9A0', '#DE9B33', '#F6E3B8'][j], .4), gondole=.03, nt=40, nf=10); q.location = P((x, y, -.02)); ob.append(q)
        ob.append(spheres('k', [(x, y, -.06, r * .16)], mat('#C9772A', .4))); bpy.context.view_layer.update(); joindre(f'Hassall_{i}', ob)
    v = [tube('v', lisse(q), lambda u: .17 - .05 * u, mat('#C8453A', .35), n=12) for q in ([(-.4, -4.6, .1), (-.55, -3.4, .05), (-1.3, -2.3, .05), (-1.75, -1.0, .05), (-1.7, .3, .05)], [(-.5, -3.3, .05), (.5, -2.75, .05), (1.8, -2.5, .05), (2.9, -1.8, .05)])]
    fondre('Vaisseaux', v, mat('#C8453A', .35), .05, faces=9000, lisse=3)
    tr = [tube('t', lisse(q), lambda u: .2 * (1 - .75 * u), mat('#C9A7A0', .5), n=10) for q in ([(-1.4, 3.4, -.05), (-1.2, 2.7, -.05), (-1.25, 2.0, -.05)], [(3.4, 2.4, -.05), (2.9, 1.8, -.05), (2.75, 1.3, -.05)], [(-4.5, -.4, -.05), (-3.8, -.3, -.05), (-3.3, -.15, -.05)])]
    joindre('Cloisons', tr)

# ------------------------------------------------------------------ les cellules du sang
def sang():
    """Chaque cellule est centrée à l'origine, rayon ≈ 1 : la page les range en arbre."""
    N = mat('#6E4FA0', .4); cy = lambda nom, h, r=1., g=.02: coque(nom, r, r, r * .95, .07, mat(h, .4), gondole=g, nt=72, nf=20)
    def noyau(l, voxel=.05, **k): return fondre('n', [spheres('s', l)], N, voxel, grain=.05, taille=.3, faces=5000, **k)
    joindre('Souche', [cy('c', '#EDA791'), noyau([(0, 0, -.12, .6)]), spheres('u', [(.2, .15, .42, .12), (-.22, -.1, .4, .1)], mat('#4A2F7C'))])
    joindre('Prog_myeloide', [cy('c', '#F0C7A4'), noyau([(.05, .02, -.12, .54)]), spheres('u', [(.15, .1, .37, .1)], mat('#4A2F7C'))])
    joindre('Prog_lymphoide', [cy('c', '#B9CCE8'), noyau([(.05, .02, -.1, .58)]), spheres('u', [(.1, .15, .42, .1)], mat('#4A2F7C'))])
    # globule rouge : un disque creux des deux côtés
    bm = bmesh.new(); g = bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=28, radius=1)
    for v in bm.verts:
        r = min(1, math.hypot(v.co.x, v.co.z)); e = math.sqrt(max(0, 1 - r * r)) * (.18 + .95 * r * r - .55 * r ** 4) * .62; v.co.y = (1 if v.co.y > 0 else -1 if v.co.y < 0 else 0) * e
    o = objet('Rouge', bm, mat('#C62A22', .35)); o.rotation_euler = (.5, 0, .35); bpy.context.view_layer.update(); actif(o); bpy.ops.object.transform_apply(rotation=True)
    rd = random.Random(1); ob = []
    for i, (x, y) in enumerate([(-.6, .35), (.35, .55), (-.15, -.2), (.65, -.15), (-.6, -.65), (.25, -.75)]):
        l = [(x, y, 0, .2)] + [(x + .24 * math.cos(a), y + .2 * math.sin(a), 0, .11) for a in [j * 1.05 + i for j in range(6)]]; ob.append(spheres('p', l))
    q = fondre('Plaquettes', ob, mat('#CFA9DB', .4), .045, grain=.04, taille=.15, faces=8000, lisse=2)
    joindre('Megacaryocyte', [cy('c', '#E9C9DA', 1.25, .05), noyau([(.0, .1, -.1, .42), (.42, .32, -.1, .34), (-.42, .3, -.12, .34), (.35, -.28, -.1, .36), (-.35, -.3, -.1, .36), (.0, .55, -.12, .3)])])
    joindre('Granulocyte', [cy('c', '#F6DDB8'), noyau([(-.42, .12, .0, .27), (-.2, .3, .0, .1), (0, .36, .0, .25), (.2, .25, 0, .1), (.38, .05, 0, .27), (.35, -.2, 0, .1), (.18, -.38, 0, .24)], voxel=.04, lisse=2), spheres('g', [(.75 * math.sqrt(rd.random()) * math.cos(a), .75 * math.sqrt(rd.random()) * math.sin(a), rd.uniform(-.25, .0), .05) for a in [rd.uniform(0, 6.28) for _ in range(46)]], mat('#D07A2A'), sub=1)])
    joindre('Monocyte', [cy('c', '#DCCBC0', 1.08, .04), noyau([(.52 * math.cos(a), .42 * math.sin(a) - .08, -.02, .28) for a in [math.radians(k) for k in range(-10, 200, 21)]])])
    Y = []
    for i in range(12):
        a = i * math.pi / 6; u = Vector((math.cos(a), math.sin(a), 0)); w = Vector((-u.y, u.x, 0)); Y.append(tube('y', [u * .97, u * 1.13], .035))
        for s in (-1, 1): Y.append(tube('y', [u * 1.12, u * 1.24 + w * .1 * s], .035))
    y = fondre('y', Y, mat('#2F8F6B', .4), .022, faces=9000, lisse=1)
    joindre('Lympho_B', [cy('c', '#BFD3EE'), noyau([(.03, 0, -.08, .72)]), y])
    joindre('Precurseur_T', [cy('c', '#C9DDF2'), noyau([(-.03, .02, -.08, .7)])])
    joindre('Cellule_NK', [cy('c', '#BFD3EE', 1.05), noyau([(-.16, .05, -.08, .62)]), spheres('g', [(.72 * math.cos(a), .72 * math.sin(a), -.04, .09) for a in (-.9, -.5, -.1, .3, .7, 1.1)] + [(.55, -.15, -.1, .08), (.55, .2, -.1, .08)], mat('#C8453A'))])

for k, f in dict(unite=unite, plaque=plaque, glande=glande, parietale=parietale, lobule=lobule, thymus=thymus, sang=sang).items():
    if VOULUS and k not in VOULUS: continue
    print('==', k); vide(); f(); sortir(k)
