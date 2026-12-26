"""Les tissus des pages qui montraient encore un dessin plat : myocarde, grappe d'alvéoles, paroi de l'estomac.

python3 outils/blender/tissus_vivants.py public/models [myocarde alveoles estomac_paroi]
→ public/models/fonctions/*.glb   (demande scikit-image, pour les volumes creux)
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, math, random
import numpy as np
from skimage.measure import marching_cubes
from mathutils import Vector
from atelier import *

def volume(nom, f, lo, hi, pas, m, faces=60000):
    """La surface f(x, y, z) = 0 (négatif dedans), dans le repère de three.js."""
    ax = [np.arange(lo[i], hi[i] + pas, pas, dtype=np.float32) for i in range(3)]
    X, Y, Z = np.meshgrid(*ax, indexing='ij'); d = f(X, Y, Z).astype(np.float32)
    v, t, _, _ = marching_cubes(d, 0., spacing=(pas,) * 3)
    v = v + np.array(lo); me = bpy.data.meshes.new(nom)
    me.from_pydata([(x, -z, y) for x, y, z in v.tolist()], [], t[:, ::-1].tolist()); me.materials.append(m)
    o = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    s = o.modifiers.new('s', 'SMOOTH'); s.iterations = 3; s.factor = .5; applique(o)
    if len(me.polygons) > faces: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = faces / len(o.data.polygons); applique(o)
    for p in o.data.polygons: p.use_smooth = True
    return o

# ------------------------------------------------------------------ le myocarde
def marche(y):
    """Le disque intercalaire en escalier : le même décalage pour les deux cellules qu'il unit."""
    k = [-.09, .07, -.05, .1, -.06]; i = (y + .45) / .9 * 5; a = int(max(0, min(4, i)))
    f = i - a; s = min(1, max(0, (f - .55) / .45)) if a < 4 else 0
    return k[a] + (k[min(4, a + 1)] - k[a]) * s

def cardiomyocyte():
    bm = bmesh.new(); an = []; N, T = 104, 18; ry, rz = .4, .34; coul = {}
    sr = lambda c, e: math.copysign(abs(c) ** e, c)
    for i in range(N + 1):
        u = -1 + 2 * i / N; bord = max(0, (abs(u) - .93) / .07); k = math.sqrt(max(0., 1 - bord ** 2 * .75))
        # stries : une bande sombre et une bande claire par sarcomère
        st = math.cos(2 * math.pi * u * 13); l = []
        for j in range(T):
            a = 2 * math.pi * j / T; q = k * (1 + .014 * st) * (1 + .03 * math.sin(3 * a + 2 * u))
            y = ry * q * sr(math.cos(a), .7); z = rz * q * sr(math.sin(a), .7)
            x = u + marche(y) * min(1, max(0, (abs(u) - .55) / .4)) ; v = bm.verts.new(P((x, y, z))); l.append(v); coul[v] = .86 + .14 * st
        an.append(l)
    for A, B in zip(an, an[1:]):
        for j in range(T): bm.faces.new((A[j], A[(j + 1) % T], B[(j + 1) % T], B[j]))
    for l in (an[0], an[-1]):
        c = sum((v.co for v in l), Vector()) / T; v0 = bm.verts.new(c); coul[v0] = .8
        for j in range(T): bm.faces.new((l[j], l[(j + 1) % T], v0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); g = [coul[v] for v in bm.verts]
    o = objet('Cellule', bm, mat('#FFFFFF', .5, .25))
    at = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(g): at.data[i].color = (c, c * .97, c * .96, 1)
    o.data.color_attributes.active_color = at
    return o

def myocarde():
    vide(); rd = random.Random(4); cardiomyocyte()
    n = spheres('Noyau', [(0, 0, 0, 1)], mat('#6A4C93', .4), sub=2); n.scale = (.24, .11, .12); actif(n); bpy.ops.object.transform_apply(scale=True)
    # le disque intercalaire : une plaque plissée, en escalier
    bm = bmesh.new(); g = []
    for i in range(21):
        y = -.36 + .72 * i / 20; w = .3 * math.sqrt(max(.05, 1 - (y / .38) ** 4)); l = []
        for j in range(4): z = -w + 2 * w * j / 3; l.append(bm.verts.new(P((marche(y) + .012 * math.sin(40 * z), y, z))))
        g.append(l)
    for A, B in zip(g, g[1:]):
        for j in range(3): bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
    d = objet('Disque', bm, mat('#8E2F1F', .5)); s = d.modifiers.new('s', 'SOLIDIFY'); s.thickness = .05; s.offset = 0; applique(d)
    tube('Pont', lisse([(-.5, -.5, 0), (-.2, -.36, .02), (.2, .36, .02), (.5, .5, 0)], 8), lambda u: .17 + .08 * abs(2 * u - 1), mat('#FFFFFF', .5, .25), n=16)
    # la cicatrice : des faisceaux de collagène ondulés
    fib = []
    for k in range(11):
        y0, z0, ph = rd.uniform(-.3, .3), rd.uniform(-.22, .22), rd.uniform(0, 6)
        fib.append(tube('f', [(-1.05 + 2.1 * i / 26, y0 + .055 * math.sin(i * .85 + ph) + .05 * math.sin(i * .18 + k), z0 + .04 * math.cos(i * .77 + ph)) for i in range(27)], rd.uniform(.035, .06), mat('#E6DFCF', .6, .1), n=5))
    joindre('Collagene', fib)
    bouboule('Macrophage', lobe((0, 0, 0), .24, 14, 3), mat('#E3B53E', .5), voxel=.03, faces=1200)
    # le gros plan : deux bouts de cellule ouverts, face à face
    for cote, nom in ((-1, 'Bout_gauche'), (1, 'Bout_droit')):
        o = coque_carree(nom, 0, 0, 1.75, .8, .5, .09, mat('#FFFFFF', .5, .25), e=.35)
        for v in o.data.vertices:
            x, y = v.co.x, v.co.z
            v.co.x = x + cote * 2.02 + marche(y * .5) * 1.4 * max(0, min(1, (-cote * x - .2) / 1.2))
        fil = [tube('m', [(cote * 2.02 - 1.55 + 3.1 * i / 60, y, z) for i in range(61)], lambda u: .062 + .02 * math.cos(2 * math.pi * u * 11), mat('#C4513A', .5), n=9) for y, z in [(-.52, -.2), (-.2, -.28), (.2, -.28), (.52, -.2)]]
        joindre('Myofibrilles_' + nom[5:], fil)
    c = []
    for k in range(6):
        a = 2 * math.pi * k / 6; c.append(tube('c', [(-.34 + .68 * i / 20, .07 * math.cos(a + .5 * i / 20), .07 * math.sin(a + .5 * i / 20)) for i in range(21)], lambda u: .042 + .014 * math.cos(4 * math.pi * u), mat('#4E9A4E', .35, .6), n=10))
    joindre('Connexon', c)
    sortir('myocarde')

# ------------------------------------------------------------------ la grappe d'alvéoles
def alveoles(malade=False):
    """malade : l'emphysème, où la plupart des cloisons ont cédé et où il reste moins de capillaires."""
    vide(); rd = random.Random(11); R = .74
    # des boules serrées autour d'un canal : chacune est une alvéole
    c = []
    for i in range(4000):
        p = Vector((rd.uniform(-1.6, 1.6), rd.uniform(-2.1, 1.35), rd.uniform(-1.5, 1.5)))
        if (p.x / 1.65) ** 2 + ((p.y + .35) / 1.95) ** 2 + (p.z / 1.5) ** 2 > 1 or math.hypot(p.x, p.z) < .5 and p.y > -.9: continue
        if all((p - q).length > 1.05 for q in c): c.append(p)
    print('alvéoles', len(c)); C = np.array([tuple(p) for p in c], np.float32)
    def boules(X, Y, Z, r, k=0.):
        d = np.full(X.shape, 9., np.float32)
        for x, y, z in C:
            q = np.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2) - r
            d = np.minimum(d, q) if not k else -np.logaddexp(-d / k, -q / k) * k
        return d
    canal = lambda X, Y, Z, r: np.sqrt(X ** 2 + Z ** 2 + np.maximum(0, -1.0 - Y) ** 2 + np.maximum(0, Y - 3.4) ** 2) - r
    # la coupe : on enlève un quartier devant, en bas à droite
    coupe = lambda X, Y, Z: np.maximum(np.maximum(.35 - Z, -.5 - X), Y - .55)
    def f(X, Y, Z):
        dehors = np.minimum(boules(X, Y, Z, R, .05), canal(X, Y, Z, .38))
        # chaque cavité garde sa cloison ; toutes s'ouvrent sur le canal
        D = np.stack([np.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2) for x, y, z in C]); q = np.argsort(D, axis=0)[:2]; ordre = np.take_along_axis(D, q, 0)
        cloison = -(ordre[1] - ordre[0]) / 2 + .045
        if malade:
            tient = np.random.default_rng(3).random((len(C), len(C))) < .2; tient = tient | tient.T
            cloison = np.where(tient[q[0], q[1]], cloison, -9)
        cav = np.maximum(ordre[0] - (R - (.055 if malade else .075)), cloison)
        creux_ = np.minimum(cav, canal(X, Y, Z, .28))
        for x, y, z in C:
            # l'ouverture de l'alvéole sur le canal
            q = Vector((0, max(-1.0, min(1.2, float(y))), 0)); ab = (q.x - x, q.y - y, q.z - z); n = sum(k * k for k in ab)
            t = np.clip(((X - x) * ab[0] + (Y - y) * ab[1] + (Z - z) * ab[2]) / n, 0, 1)
            creux_ = np.minimum(creux_, np.sqrt((X - x - t * ab[0]) ** 2 + (Y - y - t * ab[1]) ** 2 + (Z - z - t * ab[2]) ** 2) - .27)
        return np.maximum(np.maximum(dehors, -creux_), -coupe(X, Y, Z))
    volume('Sac', f, (-2.5, -3.0, -2.4), (2.5, 3.2, 2.4), .035, mat('#F3BDB4', .42, .4), faces=64000)
    # la bronchiole et ses anneaux de muscle lisse
    joindre('Muscle', [tube('a', [(.385 * math.cos(a), 1.75 + .27 * k + .05 * math.sin(a + k), .385 * math.sin(a)) for a in [2 * math.pi * i / 40 for i in range(41)]], .055, mat('#C9705F', .5), n=8) for k in range(6)])
    # les capillaires : des arcs posés sur chaque alvéole, là où elle est à l'air libre
    b, r = [], []
    for i, p in enumerate(c):
        for k in range(4 if malade else 9):
            n = Vector((rd.gauss(0, 1), rd.gauss(0, 1), rd.gauss(0, 1))).normalized(); u = n.orthogonal().normalized(); v = n.cross(u); h = rd.uniform(-.35, .35); s = []
            def finir(s):
                if len(s) > 3: (b if s[len(s) // 2].x < rd.uniform(-.35, .35) else r).append(tube('c', [tuple(q) for q in s], .03, mat('#3E6FB0', .35, .6) if b and (b[-1] is None) else None, n=5))
            for j in range(41):
                a = 2 * math.pi * j / 40; rr = R + .015; q = p + n * h * rr + (u * math.cos(a) + v * math.sin(a)) * rr * math.sqrt(1 - h * h)
                libre = all((q - o).length > R + .005 for o in c if o is not p) and not (q.z > .33 and q.x > -.52 and q.y < .57) and not (math.hypot(q.x, q.z) < .4 and q.y > .4)
                if libre: s.append(q)
                else: finir(s); s = []
            finir(s)
    for l, n, h in ((b, 'Capillaires_bleus', '#3E6FB0'), (r, 'Capillaires_rouges', '#C62A22')):
        o = joindre(n, l); o.data.materials.clear(); o.data.materials.append(mat(h, .35, .6))
    def dehors(pts):
        l = []
        for q in lisse(pts, 12):
            q = Vector(q)
            for _ in range(20):
                for o in c:
                    d = q - o
                    if d.length < R + .1: q = o + d.normalized() * (R + .1)
            l.append(q)
        for _ in range(3): l = [l[0]] + [(l[i - 1] + l[i] * 2 + l[i + 1]) / 4 for i in range(1, len(l) - 1)] + [l[-1]]
        return l
    # l'artère pulmonaire arrive en bleu, la veine repart en rouge
    tube('Artere', dehors([(-.75, 3.3, .1), (-.72, 2.3, .15), (-.8, 1.5, .3), (-1.15, .95, .62), (-1.7, .35, .9), (-1.6, -.5, 1.2)]), lambda u: .17 - .1 * u, mat('#3E6FB0', .35, .6), n=16)
    tube('Veine', dehors([(.75, 3.3, .1), (.72, 2.3, .15), (.85, 1.5, .3), (1.2, 1.0, .55), (1.8, .75, .6), (2.1, .2, .2)]), lambda u: .17 - .1 * u, mat('#C62A22', .35, .6), n=16)
    if malade:
        # un neutrophile, ouvert sur son noyau en plusieurs lobes : la page en place des copies
        n = [coque('c', .3, .3, .3, .03, mat('#CBB8E4', .45), nt=40, nf=10), spheres('n', [(-.12, .06, -.06, .1), (.02, .13, -.08, .09), (.12, .02, -.06, .1), (.06, -.11, -.08, .09)], mat('#5B3F8E', .4), sub=2), spheres('g', [(.2 * math.cos(a), .2 * math.sin(a), -.08, .02) for a in [.7 * i for i in range(9)]], mat('#E3B53E', .4), sub=1)]
        joindre('Neutrophile', n)
    sortir('alveoles_emphyseme' if malade else 'alveoles')
def alveoles_emphyseme(): alveoles(True)

# ------------------------------------------------------------------ la paroi de l'estomac
def estomac_paroi():
    """Un bloc de paroi en escalier : chaque couche dépasse de celle du dessus. x suit l'axe de l'estomac."""
    vide(); rd = random.Random(7); L = 3.2
    # la muqueuse : des cryptes qui se prolongent en glandes, coupées net devant
    tr = [(x + (.18 if j % 2 else 0), z) for j, z in enumerate((-1.55, -1.1, -.65, -.2)) for x in np.arange(-2.95, 3.1, .42)]
    def muq(X, Y, Z):
        haut = 1.0 + .07 * np.sin(1.9 * X) + .05 * np.cos(2.6 * Z + X); d = np.maximum(np.maximum(np.abs(X) - L, np.maximum(-1.9 - Z, Z + .2)), np.maximum(Y - haut, -.12 - Y))
        for x, z in tr:
            q = np.sqrt((X - x - .03 * np.sin(6 * Y + x * 9)) ** 2 + (Z - z) ** 2)
            r = .05 + .075 * np.clip((Y - .55) / .4, 0, 1) ** 1.5; d = np.maximum(d, -np.maximum(q - r, .02 - Y))
        return d
    volume('Muqueuse', muq, (-3.3, -.25, -2.0), (3.3, 1.25, 0), .032, mat('#F0B4A4', .4, .4), faces=64000)
    # sous-muqueuse : lâche, avec ses vaisseaux
    def bloc(nom, y0, y1, z1, h, g):
        return volume(nom, lambda X, Y, Z: np.maximum(np.maximum(np.abs(X) - L, np.maximum(-1.9 - Z, Z - z1)), np.maximum(Y - y1 - .02 * np.sin(5 * X + g) - .015 * np.sin(7 * Z), y0 - Y)), (-3.3, y0 - .1, -2.0), (3.3, y1 + .12, z1 + .1), .05, mat(h, .7, .1), faces=9000)
    bloc('Sous_muqueuse', -.5, -.12, .22, '#F7E6D8', 1)
    for nom, h, z, y in (('Vaisseau_rouge', '#C62A22', .2, -.27), ('Vaisseau_bleu', '#3E6FB0', .19, -.36)):
        tube(nom, [(-3.15 + 6.3 * i / 50, y + .035 * math.sin(i * .5 + y * 30), z + .02) for i in range(51)], .05, mat(h, .35, .6), n=10)
    # trois couches de muscle, trois directions de fibres
    def fibres(nom, y0, z1, ang, h, g, ep=.17):
        obs = []; ca, sa = math.cos(ang), math.sin(ang); D = 5.5
        for e in range(2):
            for k in np.arange(-D, D, ep * 1.72):
                o = k + (ep * .86 if e else 0); pts = []
                for i in range(61):
                    s = -D + 2 * D * i / 60; x, z = s * ca - o * sa, s * sa + o * ca
                    if abs(x) <= L - .04 and -1.86 <= z <= z1 - .04: pts.append((x, y0 + ep * (.95 + 1.5 * e) + .012 * math.sin(3 * s + k * 7), z))
                if len(pts) > 5: obs.append(tube('f', pts, lambda u: ep * (.93 + .05 * math.sin(20 * u + k)) * min(1, .55 + 6 * min(u, 1 - u)), mat(h, .45, .3), n=7))
        return joindre(nom, obs)
    fibres('Oblique', -1.02, .68, math.radians(38), '#D98370', 1)
    fibres('Circulaire', -1.55, 1.18, math.radians(90), '#C65B48', 2)
    fibres('Longitudinal', -2.08, 1.72, 0, '#DB9484', 3)
    bloc('Sereuse', -2.2, -2.08, 1.95, '#EFE0D2', 4)
    sortir('estomac_paroi')

if __name__ == '__main__':
    dossier(sys.argv[1], 'fonctions')
    for f in (sys.argv[2:] or ['myocarde', 'alveoles', 'estomac_paroi']): globals()[f]()
