"""Lot « plantes et champignons » : racine, mycorhize, quatre multiplications sans fleur, ovule, graine, hyphe.

    python3 plantes_champignons.py <dossier public/models> [modèle ...]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import atelier
from atelier import *
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
atelier.dossier(args[0], 'fonctions'); VOULUS = args[1:]
VERT, VERT2, NERV, RAC = '#6FA04B', '#8DBB5C', '#B9D38D', '#EADBB8'

def racine():
    """Une racine coupée en escalier : chaque couche dépasse de la précédente, du dehors vers le centre."""
    rd = random.Random(2)
    def anneau(nom, r0, r1, n, z1, m, L=3.2, dec=0., esp=.95, nn=3):
        bm = bmesh.new(); da = 2 * math.pi / n
        for i in range(n):
            a = (i + dec) * da
            for k in range(2):
                za = z1 - k * L / 2 - (.35 * L / 2 if i % 2 else 0) * 0; h = L / 4
                def place(u, v, w): r = (r0 + r1) / 2 + (r1 - r0) / 2 * .96 * u; t = a + da / 2 * esp * w; return (r * math.cos(t), r * math.sin(t), za - h + h * .985 * v)
                cellule(bm, place, n=nn, arrondi=.42)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return objet(nom, bm, m)
    anneau('Epiderme', 2.72, 3.05, 46, -1.0, mat('#E9D9AE', .5), nn=2)
    joindre('Cortex', [anneau('c', a, b, n, z, mat('#F6EDD6', .5), dec=d, nn=2) for a, b, n, z, d in ((2.27, 2.7, 34, -.65, .2), (1.86, 2.25, 28, -.42, .5), (1.5, 1.84, 23, -.2, .1))])
    N = 20; anneau('Endoderme', 1.16, 1.47, N, .1, mat('#E3BE78', .45), esp=.86)
    cb = []
    for i in range(N):   # la bande de Caspary, dans l'épaisseur des parois radiales
        a = (i + .5) * 2 * math.pi / N; q = lambda r, z: (r * math.cos(a), r * math.sin(a), z)
        cb.append(tube('b', [q(1.32, .13), q(1.32, -3.0)], .052, mat('#C8431F', .35), n=8)); cb.append(spheres('s', [(*q(1.32, .13), .066)], mat('#C8431F', .35)))
    joindre('Caspary', cb)
    anneau('Pericycle', .93, 1.13, 18, .3, mat('#EBD3B8', .5), nn=2)
    fond = tube('Moelle', [(0, 0, -3), (0, 0, .3)], .92, mat('#F3E6CC', .55), n=48); angles(fond)
    X = []
    def vais(x, y, r, z): o = tube('x', [(x, y, -2.8), (x, y, z)], r, mat('#5E8FC4', .35), n=20, bouts=False); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = r * .28; s.offset = -1; applique(o); angles(o); X.append(o)
    vais(0, 0, .235, .75)
    for k in range(4):
        a = k * math.pi / 2
        for d, r in ((.37, .15), (.6, .11), (.78, .075)): vais(d * math.cos(a), d * math.sin(a), r, .72 - d * .2)
    joindre('Xyleme', X)
    ph = []
    for k in range(4):
        a = (k + .5) * math.pi / 2
        for i in range(7): b = i * 2.399; q = .075 * math.sqrt(i); ph.append(tube('p', [(.6 * math.cos(a) + q * math.cos(b), .6 * math.sin(a) + q * math.sin(b), -2.8), (.6 * math.cos(a) + q * math.cos(b), .6 * math.sin(a) + q * math.sin(b), .55)], .062, mat('#E08A3E', .4), n=9))
    joindre('Phloeme', ph)
    P0 = []
    for i in range(54):   # les poils absorbants
        a = i * 2.39996; z = -1.35 - 2.6 * ((i * .618) % 1); L = rd.uniform(.9, 1.7)
        P0.append(tube('p', lisse([(3.0 * math.cos(a), 3.0 * math.sin(a), z), ((3 + L * .5) * math.cos(a + .04), (3 + L * .5) * math.sin(a + .04), z + rd.uniform(-.15, .15)), ((3 + L) * math.cos(a + rd.uniform(-.08, .1)), (3 + L) * math.sin(a + rd.uniform(-.05, .1)), z + rd.uniform(-.3, .3))], 6), lambda u: .062 * (1 - .25 * u), mat('#EFE3C0', .45), n=8))
    # le poil suivi par la goutte, à droite
    P0.append(tube('p', lisse([(3.0, .1, -1.25), (3.9, .14, -1.2), (4.9, .05, -1.15)], 8), .085, mat('#EFE3C0', .45), n=10)); joindre('Poils', P0)
    S = []
    for i in range(70):
        a = rd.uniform(0, 6.28); r = rd.uniform(3.75, 4.9); 
        if abs(a - 0) < .16 or a > 6.12: continue
        S.append((r * math.cos(a), r * math.sin(a), rd.uniform(-3.6, -1.3), rd.uniform(.09, .26)))
    fondre('Sol', [spheres('s', S)], mat('#9A7850', .9, 0), .06, grain=.12, taille=.2, faces=16000, lisse=1)

HYPHE = [(-7.6, -2.5, -.2), (-5.4, -1.7, .2), (-3.2, -.5, .25), (-1.6, 0, .3), (.4, 0, .3), (3.0, 0, .3), (5.6, 0, .3)]
CEL = [(1.15, 1.55), (3.95, 1.55), (1.15, -1.55), (3.95, -1.55)]
def mycorhize():
    """Le cortex d'une racine, coupé : deux cellules hébergent un arbuscule."""
    ob = [coque_carree('c', x, y, 1.34, 1.34, 1.3, .1, mat('#EFE2BE', .5)) for x, y in CEL]; joindre('Cellules', ob)
    joindre('Epiderme', [coque_carree('e', -1.05, y, .72, .98, 1.2, .1, mat('#DCC490', .5)) for y in (-1.95, 1.95)] + [coque_carree('e', 6.0, y, .6, 1.34, 1.1, .1, mat('#E3BE78', .5)) for y in (-1.55, 1.55)])
    spheres('Noyaux', [(x + (.75 if i % 2 == 0 else .8), y - .72, -.25, .27) for i, (x, y) in enumerate(CEL)] + [(-1.05, y, -.35, .2) for y in (-1.95, 1.95)], mat('#7B5EA7', .4), sub=3)
    m = mat('#D6A24A', .4); rd = random.Random(5)
    obs = [tube('h', lisse(HYPHE), lambda u: .13 - .03 * u, n=12)]
    def fil(p, d, L, r, k):
        pts = [Vector(p)]; n = 12
        for i in range(n): d = (d + Vector((rd.uniform(-.2, .2), rd.uniform(-.2, .2), rd.uniform(-.12, .12)))).normalized(); pts.append(pts[-1] + d * L / n)
        obs.append(tube('f', pts, lambda u: r * (1 - .6 * u), n=8))
        if k:
            for i in (4, 8): fil(pts[i], (d + Vector((rd.uniform(-.3, .2), rd.choice((-1, 1)) * rd.uniform(.6, 1), rd.uniform(-.2, .2)))).normalized(), L * .62, r * .7, k - 1)
    for p, d in (((-5.4, -1.7, .2), (-.6, 1, 0)), ((-6.6, -2.2, 0), (-1, .5, 0)), ((-3.2, -.5, .25), (-.5, 1, -.1)), ((-4.4, -1.1, .25), (-.2, -1, 0))): fil(p, Vector(d).normalized(), 2.5, .085, 2)
    fondre('Hyphes', obs, m, .045, faces=26000, lisse=2)
    for n, (cx, cy) in (('A', CEL[0]), ('B', CEL[3])):
        s = 1 if cy > 0 else -1; T = [tube('t', lisse([(cx, 0, .3), (cx, .25 * s, .15), (cx, .7 * s, -.1)]), .1, n=10)]
        def arb(p, d, L, r, k):
            q = p + d * L; T.append(tube('a', lisse([tuple(p), tuple((p + q) / 2 + Vector((rd.uniform(-.05, .05), 0, rd.uniform(-.05, .05)))), tuple(q)], 4), lambda u: max(.026, r * (1 - .3 * u)), n=7))
            if k == 0: return
            for t in (-1, 1):
                e = Vector((d.x + t * rd.uniform(.45, .8) * abs(d.y) + .1 * t, d.y - t * rd.uniform(.35, .7) * d.x, rd.uniform(-.45, .35))); arb(q, e.normalized(), L * .74, r * .74, k - 1)
        arb(Vector((cx, .7 * s, -.1)), Vector((0, s, 0)), .52, .1, 5)
        o = joindre(f'Arbuscule_{n}', T); o.data.materials.clear(); o.data.materials.append(mat('#E08A2E', .4))
    spheres('Spores', [(-7.0, 1.6, -.3, .42), (-4.7, 2.2, -.4, .34), (-6.4, -3.1, -.2, .36)], mat('#E9C25A', .35), sub=4)
    S = [(rd.uniform(-8.2, -2.2), rd.uniform(-3.6, 3.3), rd.uniform(-1.5, -.7), rd.uniform(.12, .4)) for _ in range(75)]
    fondre('Sol', [spheres('s', S)], mat('#A98458', .9, 0), .075, grain=.16, taille=.25, faces=18000, lisse=1)

def asexuee():
    v, v2, nv, rc = mat(VERT, .5), mat(VERT2, .5), mat(NERV, .5), mat(RAC, .6)
    def rosette(base, s, g, n=5):
        rd = random.Random(g); o = []
        for i in range(n):
            a = 2 * math.pi * i / n + .3 + rd.uniform(-.15, .15); h = rd.uniform(.85, 1.15) * s; q = Vector(base) + Vector((math.cos(a) * .55 * s, h, math.sin(a) * .5 * s))
            o.append(tube('p', lisse([base, tuple(Vector(base) + Vector((math.cos(a) * .2 * s, h * .6, math.sin(a) * .2 * s))), tuple(q)], 6), .035 * s, v2, n=7))
            for d in (-1.0, 0, 1.0): o.append(feuille(.72 * s, .3 * s, v, tuple(q), a + d, .35, .9, dents=8, nerv=nv, nu=22, nv=6))
        return o
    # 1 · le fraisier et son stolon
    terre('S_sol', -3.4, 3.4, -1.7, 0, -1.2, .75, 1)
    M = rosette((-2.0, .05, 0), 1.15, 3, 6) + racines((-2.0, 0, .55), [(-.4, -1, .15), (0, -1, .2), (.4, -1, .15)], 1.15, .05, rc, 2)
    fr = bouboule('f', [(-1.15, .62 - .1 * k, .55, .24 - .055 * k) for k in range(4)], mat('#D2322D', .35), .03, faces=3000)
    gr = [(-1.15 + r * math.cos(a), y, .55 + r * math.sin(a), .017) for y, r in ((.66, .24), (.55, .23), (.44, .19), (.35, .14)) for a in [k * .7 + y * 9 for k in range(9)]]
    M += [fr, spheres('g', gr, mat('#F2D36B', .4), sub=1), tube('q', lisse([(-2.0, .1, 0), (-1.6, 1.05, .3), (-1.2, 1.05, .5), (-1.15, .82, .55)]), .022, v2, n=6)] + [feuille(.2, .06, v, (-1.15, .83, .55), k * 1.05, -.1, .8, nu=8, nv=4) for k in range(6)]
    joindre('S_mere', M)
    tube('S_stolon', lisse([(-1.95, .12, .1), (-1.0, .42, .25), (.3, .3, .3), (1.4, .28, .25), (2.1, .08, .15)], 16), .045, mat('#C0705A', .45), n=9)
    joindre('S_fille', rosette((0, 0, 0), .8, 8, 5)); joindre('S_racines', racines((0, 0, .4), [(-.35, -1, .1), (.1, -1, .15), (.45, -1, .1)], .95, .04, rc, 6))
    # 2 · la pomme de terre
    terre('T_sol', -3.0, 3.0, -2.6, 0, -1.2, .1, 5, 90)
    tb = bouboule('t', [(-.75, -1.35, .15, .62), (-.2, -1.3, .15, .74), (.4, -1.35, .15, .7), (.85, -1.4, .15, .52)], mat('#C08F52', .65, .1), .05, grain=.07, taille=.35, faces=9000)
    yeux = [(-.75, -.86, .4), (0, -.62, .4), (.7, -.82, .4), (.1, -1.45, .86), (-.6, -1.6, .7)]
    joindre('T_tubercule', [tb, spheres('y', [(x, y, z, .07) for x, y, z in yeux], mat('#7E5F3C', .7))])
    for k, (x, y, z) in enumerate(yeux[:3]):
        rd = random.Random(k); hh = (2.4, 2.9, 2.3)[k]; dx = (k - 1) * .5; o = [tube('t', lisse([(0, 0, 0), (dx * .3, hh * .45, -.05), (dx, hh, -.1)]), lambda u: .075 * (1 - .4 * u), v2, n=9)]
        for i in range(5): u = .45 + .13 * i; o.append(feuille(.62 * (1.15 - .4 * u), .24, v, (dx * u * u, hh * u, -.07), i * 2.4 + k, .55, .9, nerv=nv, nu=14, nv=6))
        joindre(f'T_pousse_{k}', o)
    joindre('T_racines', racines((-.1, -.72, .5), [(-1, -.3, .2), (1, -.3, .2)], 1.5, .035, rc, 9))
    # 3 · la bouture
    o = tube('B_verre', [(0, -1.7, 0), (0, .55, 0)], lambda u: .95 + .13 * u, mat('#DCEBF0', .08, 1), n=48, bouts=False); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .05; applique(o); angles(o)
    e = tube('B_eau', [(0, -1.66, 0), (0, -.1, 0)], lambda u: .9 + .08 * u, mat('#8FC0DE', .1, 1), n=48); angles(e)
    t = [tube('t', lisse([(.05, -1.0, 0), (0, .2, 0), (-.08, 1.5, 0), (.05, 2.5, 0)]), lambda u: .1 - .03 * u, v2, n=12)]
    for i, y in enumerate((.95, 1.35, 1.75, 2.1, 2.42)): t.append(feuille(1.05 - .1 * i, .36 - .03 * i, v, (-.05, y, 0), i * 2.5 + .3, .6, .95, nerv=nv))
    joindre('B_tige', t); joindre('B_racines', racines((0, 0, 0), [(math.cos(a), -1.4, math.sin(a)) for a in (0, 1.05, 2.1, 3.15, 4.2, 5.25)], .75, .032, rc, 4))
    # 4 · l'apomixie : le pissenlit, et son ovule ouvert
    ob = [tube('t', lisse([(-2.3, -2.6, 0), (-2.2, -1, 0), (-2.0, .6, 0)]), .06, v2, n=9), spheres('c', [(-2.0, .72, 0, .2)], mat('#D9C48A', .6), sub=3)]
    for i in range(70):
        z = 1 - 2 * (i + .5) / 70; a = i * 2.39996; q = math.sqrt(1 - z * z); d = Vector((q * math.cos(a), z, q * math.sin(a)))
        if d.y < -.75: continue
        c = Vector((-2.0, .72, 0)); f = c + d * .95; ob.append(tube('s', [tuple(c + d * .2), tuple(c + d * .34)], .025, mat('#8A6A3C', .6), n=5)); ob.append(tube('s', [tuple(c + d * .34), tuple(f)], .007, mat('#EFEBDD', .6), n=4)); w = d.orthogonal().normalized(); b = d.cross(w)
        for j in range(8): h = w * math.cos(j * .785) + b * math.sin(j * .785); ob.append(tube('s', [tuple(f), tuple(f + (h * .8 + d * .35) * .22)], .005, mat('#FBFAF2', .6), n=3))
    for i in range(7): ob.append(feuille(1.0, .16, v, (-2.3, -2.6, 0), i * .9, .35, .6, dents=5, nerv=nv, nu=16, nv=4))
    joindre('A_pissenlit', ob)
    q = [coque('c', 1.35, 1.95, 1.1, .12, mat('#D9BC84', .5)), coque('c', 1.1, 1.65, .92, .1, mat('#EBD9AE', .5)), coque('c', .72, 1.2, .7, .05, mat('#F9F1DC', .5))]
    for x in q: x.location = P((.85, -.5, 0))
    bpy.context.view_layer.update(); joindre('A_ovule', q)
    # l'embryon : une boule, puis deux cotylédons
    bouboule('A_embryon', [(0, 0, 0, .3), (0, -.28, 0, .2), (0, -.48, 0, .13), (-.2, .3, 0, .2), (.2, .3, 0, .2), (-.24, .52, 0, .15), (.24, .52, 0, .15)], mat('#7FB05A', .45), .04, faces=4000)
    spheres('A_oosphere', [(0, 0, 0, .3)], mat('#E98AA0', .4), sub=4)
    pl = [spheres('p', [(0, 0, 0, .3)], mat('#E9B02E', .5), sub=3), spheres('e', [(.31 * math.sqrt(1 - z * z) * math.cos(a), .31 * z, .31 * math.sqrt(1 - z * z) * math.sin(a), .035) for z, a in [(1 - 2 * (i + .5) / 60, i * 2.399) for i in range(60)]], mat('#F4CE5E', .5), sub=1)]
    pl += [tube('x', [(-.45, -.45, .4), (.45, .45, .4)], .05, mat('#D4542A', .4), n=8), tube('x', [(-.45, .45, .4), (.45, -.45, .4)], .05, mat('#D4542A', .4), n=8)]; joindre('A_pollen', pl)

def ovule():
    """L'ovule ouvert ; le micropyle est en bas."""
    T = [coque('c', 2.5, 3.3, 1.9, .2, mat('#D8B878', .5), gondole=.02), coque('c', 2.15, 2.95, 1.62, .17, mat('#E8D2A0', .5), gondole=.02), coque('c', 1.85, 2.65, 1.4, .1, mat('#F3E8CC', .5))]
    for i, o in enumerate(T):   # le micropyle : une fente dans les téguments
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1); c = objet('k', b); c.scale = (.42, 3, 1.4); c.location = P((0, -3.1, 0)); bpy.context.view_layer.update()
        q = o.modifiers.new('b', 'BOOLEAN'); q.object = c; q.solver = 'EXACT'; applique(o); bpy.data.objects.remove(c); angles(o, 50)
    joindre('Teguments', T)
    coque('Sac', 1.42, 2.2, 1.15, .06, mat('#FBF3E0', .4), gondole=.015).location = P((0, .05, 0))
    bpy.context.view_layer.update()
    tube('Funicule', lisse([(2.35, -1.6, -.6), (3.1, -2.1, -.7), (3.9, -2.2, -.8), (4.6, -1.9, -.9)]), lambda u: .34 - .06 * u, mat('#A9CB74', .5), n=16)
    N = lambda l, h='#8E3E5E': spheres('n', l, mat(h, .4), sub=3)
    joindre('Antipodes', [bouboule('a', [(x, y, -.1, .3)], mat('#C9C3B6', .45), .04, grain=.05, taille=.3, faces=2500) for x, y in ((-.45, 1.55), (0, 1.75), (.45, 1.55))] + [N([(x, y, .16, .1) for x, y in ((-.45, 1.55), (0, 1.75), (.45, 1.55))], '#6E6A60')])
    cc = coque('Cellule_centrale', 1.18, 1.05, .85, .05, mat('#F6C97E', .4), gondole=.03); cc.location = P((0, .3, 0)); bpy.context.view_layer.update()
    spheres('Noyaux_polaires', [(-.17, .3, .0, .21), (.17, .3, .0, .21)], mat('#D98A1E', .35), sub=4)
    bouboule('Oosphere', [(0, 0, 0, .42), (0, -.2, 0, .3)], mat('#EE9BB0', .4), .04, faces=4000); spheres('Oosphere_noyau', [(0, .06, .33, .17)], mat('#B8375A', .35), sub=3)
    for n, x in (('G', -.62), ('D', .62)): joindre('Synergide_' + n, [bouboule('s', [(x, -1.35, -.1, .33), (x * .8, -1.65, -.1, .26), (x * .6, -1.88, -.05, .16)], mat('#A9C2E6', .4), .04, faces=3500), N([(x, -1.42, .2, .11)], '#4A6FA8')])

def graine():
    coque('Tegument', 2.5, 3.2, 1.9, .24, mat('#A8703A', .45), gondole=.02); a = coque('Albumen', 2.24, 2.94, 1.6, .9, mat('#F6EACB', .6), gondole=.01)
    rd = random.Random(3); l = []
    for _ in range(900):
        x, y = rd.uniform(-2.2, 2.2), rd.uniform(-2.9, 2.9); q = (x / 2.15) ** 2 + (y / 2.85) ** 2
        if q > 1 or (x / 1.15) ** 2 + (y / 1.95) ** 2 < 1.05: continue
        l.append((x, y, .3 * math.sin(math.pi * min(1, max(0, (1 - q) * 1.15))) - .02, rd.uniform(.07, .13)))
    spheres('Reserves', l, mat('#FFFAEC', .5), sub=2)
    e = bouboule('Embryon', [(0, -1.6 + .08 * k, -.1, .17 + .25 * math.sin(math.pi / 2 * k / 15)) for k in range(16)] + [(s * (.2 + .32 * (k / 24) ** .8), -.4 + .075 * k, -.1, .36 * (1 - .45 * (k / 24) ** 3)) for s in (-1, 1) for k in range(25)], mat('#8DBB5C', .45), .045, faces=9000, lisse=5)

def hyphe():
    """Une hyphe ouverte sur le côté ; la pointe est à droite."""
    X0, XT, X1, R = -7.6, 3.6, 6.6, 1.5
    def r_(x, k): return R * k if x < XT else R * k * math.sqrt(max(0, 1 - ((x - XT) / (X1 - XT + (k - 1) * .6)) ** 2.1))
    def goutt(nom, k, ep, m, a0=-math.radians(218), a1=math.radians(38)):
        bm = bmesh.new(); nx, na = 90, 40; xt = X1 + (k - 1) * .6; G = []
        xs = [X0 + (XT - X0) * i / 40 for i in range(40)] + [XT + (xt - XT) * math.sin(math.pi / 2 * i / 50) for i in range(51)]
        for x in xs: r = r_(min(x, xt - 1e-5), k); G.append([bm.verts.new(P((x, r * math.sin(a0 + (a1 - a0) * j / na), r * math.cos(a0 + (a1 - a0) * j / na)))) for j in range(na + 1)])
        # l'ouverture regarde vers z+ : on tourne l'arc
        for A, B in zip(G, G[1:]):
            for j in range(na): bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = objet(nom, bm, m); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = ep; s.offset = 0; applique(o); angles(o, 50); return o
    goutt('Paroi', 1.0, .16, mat('#D9BC84', .5), math.radians(52), math.radians(308)); goutt('Membrane', .9, .05, mat('#E99A7E', .4), math.radians(54), math.radians(306))
    for i, x in enumerate((-4.7,)):
        bm = bmesh.new(); n = 60; a0, a1 = math.radians(54), math.radians(306); G = [[bm.verts.new(P((x + dx, r * math.sin(a0 + (a1 - a0) * j / n), r * math.cos(a0 + (a1 - a0) * j / n)))) for j in range(n + 1)] for r, dx in ((1.36, -.09), (.3, -.09), (.24, 0), (.3, .09), (1.36, .09))]
        for A, B in zip(G, G[1:]):
            for j in range(n): bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = objet('Septum', bm, mat('#D9BC84', .5)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .02; applique(o); angles(o)
    spheres('Corps_Woronin', [(-4.7 + s * .3, .3 * math.sin(a), .3 * math.cos(a) - .1, .1) for s in (-1, 1) for a in (.5, 2.3, 4)], mat('#4E8A7A', .4), sub=3)
    spheres('Noyaux', [(-6.3, -.35, -.35, .46), (-2.6, -.4, -.4, .46), (.6, -.45, -.4, .46)], mat('#6E4FA0', .4), sub=4)
    mitos('Mitochondries', [(-5.7, .65, -.35, .1, .9), (-3.5, .6, -.4, -.1, .95), (-1.3, .7, -.4, .15, .95), (1.6, .72, -.4, 0, .9), (2.6, -.7, -.35, .1, .85), (-1.4, -.85, -.4, 0, .8)], mat('#D07A3A', .45))
    g = []
    for x, y in ((-3.6, -.55), (-.5, .15), (1.7, -.15)):
        for k in range(4): g.append(tube('g', [(x - .32 + .02 * k, y + .1 * k, -.55), (x + .32 - .04 * k, y + .1 * k, -.55)], lambda u: .05 + .012 * math.cos(6.28 * u), mat('#E2B23A', .4), n=8))
    joindre('Golgi', g)
    joindre('Microtubules', [tube('m', lisse([(-7.4, y, z), (-3, y + .05, z), (1.5, y, z), (4.6, y * .45, z * .6)], 14), .032, mat('#7B5EA7', .4), n=7) for y, z in ((.42, -.05), (.14, .12), (-.16, .1), (-.46, -.05), (.75, -.5))])
    rd = random.Random(1); joindre('Actine', [tube('a', lisse([(3.3 + rd.uniform(-.4, .4), .9 * math.sin(a), .55 * math.cos(a) - .3), (4.7, .45 * math.sin(a), .3 * math.cos(a) - .15), (5.5, .12 * math.sin(a), .05)], 8), .02, mat('#4F86D9', .4), n=6) for a in [i * .7 for i in range(9)]])
    c = (5.45, 0, -.05); L = []; S = []
    for i in range(46): z = 1 - 2 * (i + .5) / 46; a = i * 2.399; q = math.sqrt(1 - z * z); L.append((c[0] + .5 * q * math.cos(a), c[1] + .5 * z, c[2] + .5 * q * math.sin(a), .1))
    for i in range(40): r = .32 * (i / 40) ** .4; z = 1 - 2 * ((i * .618) % 1); a = i * 2.4; q = math.sqrt(1 - z * z); S.append((c[0] + r * q * math.cos(a), c[1] + r * z, c[2] + r * q * math.sin(a), .055))
    L = [l for l in L if not (l[2] > c[2] + .22)]
    spheres('Spitz_macro', L, mat('#E2B23A', .35), sub=2); spheres('Spitz_micro', S, mat('#D4542A', .35), sub=2)
    # la branche, repliée à l'origine : la page la fait pousser
    b = [tube('b', lisse([(0, .25, 0), (.12, -.9, 0), (.45, -2.0, 0), (.95, -2.95, 0)]), lambda u: .55 * math.sqrt(max(.0004, 1 - max(0, (u - .72) / .28) ** 2.2)), mat('#D9BC84', .5), n=24)]; joindre('Branche', b)

for k, f in dict(racine=racine, mycorhize=mycorhize, asexuee=asexuee, ovule=ovule, graine=graine, hyphe=hyphe).items():
    if VOULUS and k not in VOULUS: continue
    print('==', k); vide(); f(); sortir(k)
