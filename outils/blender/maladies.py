"""Les organes et tissus malades qui étaient trompeurs : artère, poumons, rein polykystique, agrégat tumoral, amanite.

python3 outils/blender/maladies.py public/models [artere poumon_muco poumon_emphyseme rein_kystes tubule_kyste amas amanite]
→ public/models/fonctions/*.glb (l'agrégat : public/models/tissus/amas_tout.glb)
Les stades passent soit par des clés de forme, soit par plusieurs volumes que la page fond l'un dans l'autre.
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, math, random
import numpy as np
from scipy.ndimage import zoom
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import atelier
from atelier import *
from tissus_vivants import volume

def peindre(o, f):
    """Couleur par sommet : f(X, Y, Z) rend un tableau n × 3 de couleurs linéaires."""
    n = len(o.data.vertices); c = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('co', c); c = c.reshape(-1, 3)
    col = f(c[:, 0], c[:, 2], -c[:, 1]); a = np.ones((n, 4), np.float32); a[:, :3] = np.clip(col, 0, 1)
    at = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', a.ravel()); o.data.color_attributes.active_color = at; return o
L3 = lambda h: np.array(lin(h)[:3], np.float32)
def mele(a, b, t): t = np.clip(t, 0, 1)[:, None]; return a * (1 - t) + b * t
def worley(X, Y, Z, pas, g=0):
    """Distance au plus proche point d'un semis : un grain de tissu."""
    P_ = np.stack([X, Y, Z], 1) / pas; b = np.floor(P_); d = np.full(len(X), 9., np.float32)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for k in (-1, 0, 1):
                q = b + (i, j, k); h = np.sin(q @ np.array([127.1, 311.7, 74.7]) + g) * 43758.5; r = np.stack([h % 1, (h * 1.7) % 1, (h * 2.3) % 1], 1)
                d = np.minimum(d, np.linalg.norm(q + r - P_, axis=1))
    return d

# ------------------------------------------------------------------ l'artère ouverte en long
def artere():
    NX, NP, NR = 90, 40, 8; XM = 3.1; g_ = lambda x, w: math.exp(-(x / w) ** 2)
    def bosse(x, f, h=.98): t = max(0, min(1, (f / math.pi - .3) / .7)); return h * g_(x, 1.25) * t * t * (3 - 2 * t)
    def couche(nom, r0, r1, m, z=0., x0=-XM, x1=XM, bandes=0):
        """r0, r1 : rayons interne et externe selon (x, angle) ; angle 0 en haut, π en bas ; on garde l'arrière."""
        bm = bmesh.new(); V = {}
        def v(i, j, k):
            q = (i, j, k)
            if q not in V:
                x = x0 + (x1 - x0) * i / NX; f = math.pi * j / NP; a, b = r0(x, f), r1(x, f); r = a + (b - a) * k / NR; V[q] = bm.verts.new(P((x, r * math.cos(f), z - r * math.sin(f))))
            return V[q]
        for i in range(NX):
            for j in range(NP): bm.faces.new((v(i, j, 0), v(i + 1, j, 0), v(i + 1, j + 1, 0), v(i, j + 1, 0))); bm.faces.new((v(i, j, NR), v(i, j + 1, NR), v(i + 1, j + 1, NR), v(i + 1, j, NR)))
            for k in range(NR):
                bm.faces.new((v(i, 0, k), v(i, 0, k + 1), v(i + 1, 0, k + 1), v(i + 1, 0, k))); bm.faces.new((v(i, NP, k), v(i + 1, NP, k), v(i + 1, NP, k + 1), v(i, NP, k + 1)))
        for i in (0, NX):
            for j in range(NP):
                for k in range(NR): bm.faces.new((v(i, j, k), v(i, j + 1, k), v(i, j + 1, k + 1), v(i, j, k + 1)))
        ordre = [(i, j, k) for (i, j, k) in V]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = objet(nom, bm, m); angles(o, 50)
        if bandes:
            at = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
            for n, (i, j, k) in enumerate(ordre): c = 1. if k % 2 else .72; at.data[n].color = (c, c * (1 if k % 2 else .92), c * (1 if k % 2 else .9), 1)
            o.data.color_attributes.active_color = at
        return o
    A = lambda x: 1.1 * g_(x, 1.15)
    fissure = lambda x, f: .5 * g_(x - .15, .1) * max(0, min(1, (f / math.pi - .62) / .3))
    c = lambda k: (lambda x, f: k)
    I = mat('#F6D9CB', .4, .4); M = mat('#C8604F', .5, .3); D = mat('#E8C9A0', .7, .1)
    ri = {'base': lambda x, f: 1., 'plaque': lambda x, f: 1. - bosse(x, f), 'rupture': lambda x, f: 1. - bosse(x, f) + fissure(x, f), 'anevrisme': lambda x, f: 1. + A(x)}
    re = {'base': c(1.07), 'plaque': c(1.07), 'rupture': c(1.07), 'anevrisme': lambda x, f: 1.05 + A(x)}
    formes(couche('Intima', ri['base'], re['base'], I), {k: couche('q', ri[k], re[k], I) for k in ('plaque', 'rupture', 'anevrisme')})
    formes(couche('Media', c(1.07), c(1.42), M, bandes=1), dict(anevrisme=couche('q', lambda x, f: 1.05 + A(x), lambda x, f: 1.42 + A(x) - .2 * g_(x, 1.15), M)))
    formes(couche('Adventice', c(1.42), c(1.66), D), dict(anevrisme=couche('q', lambda x, f: 1.42 + A(x) - .2 * g_(x, 1.15), lambda x, f: 1.66 + A(x) - .3 * g_(x, 1.15), D)))
    # le cœur lipidique, pris dans l'épaisseur de l'intima ; il affleure sur la coupe
    h = lambda x, f: max(0., bosse(x, f) - .16) * (1 if abs(x) < 1.7 else 0); J = mat('#EFC85A', .5, .3)
    pl = lambda z, fs=0: couche('q', lambda x, f: 1.03 - .74 * h(x, f) + fs * fissure(x, f) * .4, lambda x, f: 1.03, J, z=z, x0=-1.75, x1=1.75)
    formes(couche('Coeur_lipidique', c(1.03), c(1.035), J, z=-.06, x0=-1.75, x1=1.75), dict(plaque=pl(.02), rupture=pl(.02, 1)))
    rd = random.Random(3); S0, S1 = [], []
    for _ in range(400):
        if len(S1) >= 46: break
        x = rd.uniform(-1.3, 1.3); hh = h(x, math.pi); y = -1.0 + rd.uniform(.02, .68) * hh
        if hh < .2 or any(math.hypot(x - a, y - b) < .125 for a, b, *_ in S1): continue
        S1.append((x, y, .03, rd.uniform(.055, .08))); S0.append((x, -1.03, -.08, .004))
    s = mat('#F8E3A0', .4, .5); formes(spheres('Spumeuses', S0, s), dict(plaque=spheres('q', S1, s)))
    # le caillot, posé sur la fissure
    o = bouboule('Caillot', [(rd.uniform(-.75, .8), rd.uniform(-.05, .95), -rd.uniform(.02, .7), rd.uniform(.16, .27)) for _ in range(46)], mat('#7A1717', .55, .3), voxel=.06, grain=.08, taille=.2, faces=9000); o.location = P((.15, -.08, 0))
    sortir('artere')

# ------------------------------------------------------------------ les poumons, coupés de face
ZP = -.15; EC = 12.
def poumons():
    """Rend la distance signée des deux poumons réels sur une grille, et l'arbre bronchique dans le plan de coupe."""
    bpy.ops.import_scene.gltf(filepath=os.path.join(atelier.MOD, 'organes', 'poumon.glb')); T = []
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and o.name.startswith('O_poumon'):
            bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.transform(bm, matrix=o.matrix_world, verts=bm.verts); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            for v in bm.verts: x, y, z = v.co; v.co = (x * EC, (z - 1.30) * EC, -y * EC)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces); T.append(BVHTree.FromBMesh(bm)); bm.free()
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    dirs = [Vector(d).normalized() for d in ((1, .13, .21), (-.9, .3, .17), (.11, 1, -.23), (.2, -1, .31), (.17, .23, 1), (-.27, .11, -1), (.6, .7, .5))]
    def dedans(t, q):
        n = 0
        for d in dirs:
            o, c = q, 0
            while c < 40:
                h = t.ray_cast(o, d)[0]
                if h is None: break
                c += 1; o = h + d * 1e-4
            n += c % 2
        return n > len(dirs) / 2
    lo, hi, p = (-1.75, -1.8, -1.35), (1.75, 1.8, .15), .075; ax = [np.arange(lo[i], hi[i] + p, p) for i in range(3)]; D = np.empty([len(a) for a in ax], np.float32)
    for i, x in enumerate(ax[0]):
        for j, y in enumerate(ax[1]):
            for k, z in enumerate(ax[2]):
                q = Vector((x, y, z)); m = 9.
                for t in T:
                    d = t.find_nearest(q)[3]
                    if d is not None: m = min(m, -d if d < .8 and dedans(t, q) else d)
                D[i, j, k] = m
    from scipy.interpolate import RegularGridInterpolator as RI
    from scipy.ndimage import gaussian_filter
    D = gaussian_filter(np.clip(D, -.8, .5), 1.) + .01
    f = RI(ax, D, bounds_error=False, fill_value=2.); return lambda X, Y, Z: f(np.stack([X, Y, Z], -1)).astype(np.float32)
def arbre(f):
    """Des bronches qui se divisent en partageant à chaque fois le territoire qui reste."""
    rd = np.random.default_rng(5); q = rd.uniform((-1.7, -1.7), (1.7, 1.7), (9000, 2)); q = q[f(q[:, 0], q[:, 1], np.full(len(q), ZP - .05)) < -.13]; seg = []
    seg.append(((0, 1.95), (0, .78), .1, 0))
    def pousse(p, pts, r, n):
        if len(pts) < 9 or n > 7: return
        c = pts.mean(0); d = c - p; L = np.linalg.norm(d); b = p + d * (.5 if n > 1 else .45); seg.append((tuple(p), tuple(b), r, n)); w = (pts - p) @ np.array([-d[1], d[0]])
        for m in (w > 0, w <= 0): pousse(b, pts[m], max(.013, r * .76), n + 1)
    for s, hil in ((-1, (-.42, .42)), (1, (.5, .32))):
        seg.append(((0, .78), hil, .08, 0)); pousse(np.array(hil), q[q[:, 0] * s > .02], .066, 1)
    print('bronches', len(seg)); return seg
def dist_seg(X, Y, Z, seg, k, plus=0., liss=0.):
    """k : facteur sur le rayon, ou fonction (rayon, rang, indice) ; liss : arrondi des embranchements."""
    d = np.full(X.shape, 9., np.float32); acc = np.zeros(X.shape, np.float32)
    for i, ((ax, ay), (bx, by), r, n) in enumerate(seg):
        ux, uy = bx - ax, by - ay; t = np.clip(((X - ax) * ux + (Y - ay) * uy) / (ux * ux + uy * uy), 0, 1); q = np.sqrt((X - ax - t * ux) ** 2 + (Y - ay - t * uy) ** 2 + (Z - ZP) ** 2) - (k(r, n, i, t) if callable(k) else r * k) - plus
        if liss: acc += np.exp(-np.clip(q / liss, -60, 60))
        else: d = np.minimum(d, q)
    return -liss * np.log(np.maximum(acc, 1e-30)) if liss else d
PAROI = .017
def bronches(nom, seg, k, faces=26000):
    def g(X, Y, Z):
        d = dist_seg(X, Y, Z, seg, k, 0, .012); d = np.maximum(d - PAROI, -np.maximum(d, Y - 1.99)); return np.maximum(np.maximum(d, Z - ZP - .012), Y - 1.9)
    return volume(nom, g, (-1.6, -1.75, ZP - .3), (1.6, 1.95, ZP + .04), .0135, mat('#F4DDD0', .45, .4), faces=faces)
def mucus(nom, seg, k, faces=12000):
    return volume(nom, lambda X, Y, Z: np.maximum(dist_seg(X, Y, Z, seg, k, 0, .012), Z - ZP - .004), (-1.6, -1.75, ZP - .3), (1.6, 1.3, ZP + .03), .0135, mat('#C9C25A', .25, .7), faces=faces)
def deux_plus_proches(X, Y, Z, C, ou=False):
    a = np.full(X.shape, 9., np.float32); b = a.copy(); q = np.zeros(X.shape, np.int32)
    for i, (x, y, z, r_) in enumerate(C):
        d = np.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2) - r_; m = d < a; b = np.where(m, a, np.minimum(b, d)); a = np.where(m, d, a); q[m] = i
    return (a, b, q) if ou else (a, b)
sain = lambda r, n, i, t: r
dilate = lambda r, n, i, t: r * (1 if n == 0 else 1.45 + .3 * np.sin(t * 8 + i)) + (.006 if n else 0)
def parenchyme(nom, f, seg, poches, gris=0., faces=42000, k=sain):
    """poches : [(x, y, z, r)] d'air, là où les cloisons ont cédé."""
    def g(X, Y, Z):
        s = X.shape; f_ = f(X.ravel(), Y.ravel(), Z.ravel()).reshape(s); d = np.maximum(f_, Z - ZP); d = np.maximum(d, -dist_seg(X, Y, Z, seg, k, PAROI * .7, .012))
        if poches:
            a, b = deux_plus_proches(X, Y, Z, poches); d = np.maximum(d, -np.maximum(np.maximum(a, -(b - a) / 2 + .02), f_ + .035))
        return d
    o = volume(nom, g, (-1.75, -1.8, -1.3), (1.75, 1.8, ZP + .05), .026, mat('#FFFFFF', .55, .25), faces=faces)
    def coul(X, Y, Z):
        w = worley(X, Y, Z, .075); c = mele(L3('#C9675E'), L3('#EFA99C'), w * 1.25)
        if poches:
            D = np.min(np.stack([np.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2) - r for x, y, z, r in poches]), axis=0); c = np.where((np.abs(D) < .03)[:, None], c * .55 + L3('#CFC1B4') * .3, c)
        if gris: c = np.where((worley(X, Y, Z, .16, 4) < .3 * gris)[:, None], c * .12, c * (1 - .25 * gris))
        return c
    return peindre(o, coul)
def poumon_muco():
    f = poumons(); seg = arbre(f); parenchyme('Parenchyme_0', f, seg, None); parenchyme('Parenchyme_1', f, seg, None, .35, k=dilate)
    bronches('Bronches_0', seg, sain); bronches('Bronches_1', seg, dilate)
    b = [s for k, s in enumerate(seg) if s[3] >= 1 and (k * 7) % 10 < 7]; mucus('Mucus_0', b, lambda r, n, i, t: r * (.5 + .12 * np.sin(7 * t + i))); mucus('Mucus_1', b, lambda r, n, i, t: r * (1.25 + .25 * np.sin(7 * t + i)))
    rd = random.Random(4); B = []
    for (ax, ay), (bx, by), r, n in b:
        for _ in range(2 if n < 4 else 1):
            t = rd.random(); q = rd.uniform(-.8, .8) * r; L = math.hypot(bx - ax, by - ay); x, y = ax + (bx - ax) * t - (by - ay) / L * q, ay + (by - ay) * t + (bx - ax) / L * q; a = rd.uniform(0, 3); B.append(tube('b', [(x + .02 * k * math.cos(a), y + .02 * k * math.sin(a), ZP + .015) for k in (-1, -.4, .4, 1)], .009, mat('#6B4A7E', .4), n=6))
    joindre('Bacteries', B); sortir('poumon_muco')
def poumon_emphyseme():
    f = poumons(); seg = arbre(f); rd = np.random.default_rng(9); q = rd.uniform((-1.6, -1.6, -.75), (1.6, 1.6, ZP + .04), (6000, 3)); q = q[f(q[:, 0], q[:, 1], q[:, 2]) < -.1]; C = []
    for x, y, z in q:
        # les sommets d'abord, comme chez la plupart des fumeurs
        r = rd.uniform(.09, .2) * (1.25 if y > .1 else .8)
        if rd.random() < (.95 if y > .1 else .45) and all((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 > (.72 * (r + s)) ** 2 for a, b, c, s in C): C.append((x, y, z, r))
        if len(C) >= 150: break
    print('poches', len(C)); C = np.array(C); ordre = np.argsort(-C[:, 1] - rd.random(len(C)) * 1.6); C = C[ordre]
    parenchyme('Parenchyme_0', f, seg, None)
    parenchyme('Parenchyme_1', f, seg, [(x, y, z, r * .75) for x, y, z, r in C[:45]], .7); parenchyme('Parenchyme_2', f, seg, [(x, y, z, r * 1.12) for x, y, z, r in C], 1.)
    bronches('Bronches', seg, sain); sortir('poumon_emphyseme')

# ------------------------------------------------------------------ le rein, coupé de face, et ses kystes
def rein_kystes():
    rd = np.random.default_rng(12); PY = [math.radians(a) for a in (62, 96, 128, 160, 200, 232, 264, 298)]; SX = .42
    def rein(X, Y, Z):
        x = X - .42 * (Y / 1.75) ** 2 + .1; d = (np.sqrt((x / 1.05) ** 2 + (Y / 1.8) ** 2 + (Z / .88) ** 2) - 1) * .9
        h = np.sqrt(((X - 1.22) / .62) ** 2 + (Y / .5) ** 2 + (Z / .6) ** 2) - 1; h = h * .5; k = .16; m = np.clip(.5 - .5 * (d + h) / k, 0, 1); return d * (1 - m) + -h * m + k * m * (1 - m)
    pap = [(SX + .42 * math.cos(a), .72 * math.sin(a)) for a in PY]
    def bassinet(X, Y, Z):
        d = np.sqrt(((X - .78) / 1.3) ** 2 + (Y / 1.1) ** 2 + Z ** 2) - .24
        for (x, y) in pap:
            ux, uy = x - .7, y; t = np.clip(((X - .7) * ux + Y * uy) / (ux * ux + uy * uy), 0, 1); d = np.minimum(d, np.sqrt((X - .7 - t * ux) ** 2 + (Y - t * uy) ** 2 + Z ** 2) - (.06 + .05 * t))
        return d
    q = rd.uniform((-1.15, -1.8, -.85), (1.2, 1.8, .06), (20000, 3)); d = rein(q[:, 0], q[:, 1], q[:, 2]); q = q[(d < .03) & (bassinet(q[:, 0], q[:, 1], q[:, 2]) > .12)]; C = []
    for p in q:
        r = float(rd.choice([.13, .18, .24, .33, .42], p=[.3, .28, .22, .13, .07]))
        if all(np.linalg.norm(p - a[:3]) > .7 * (r + a[3]) for a in C): C.append(np.array([*p, r, rd.random()]))
        if len(C) >= 105: break
    C = np.array(C); C = C[np.argsort(rd.random(len(C)))]; print('kystes', len(C))
    BL, BR_, CO, PYR, GR = L3('#8FBBD3'), L3('#8A4A34'), L3('#B4483B'), L3('#742019'), L3('#E9C06E')
    def stade(nom, n, kr, e, faces):
        """n kystes, rayon × kr, rein agrandi × e."""
        K = [(x * e, y * e, z * e, r * kr * e, h) for x, y, z, r, h in C[:n]]
        def f(X, Y, Z):
            d = rein(X / e, Y / e, Z / e) * e; b = bassinet(X / e, Y / e, Z / e) * e
            if K:
                o = deux_plus_proches(X, Y, Z, [k[:4] for k in K]); k = .08; m = np.clip(.5 + .5 * (o[0] - .05 - d) / k, 0, 1)
                d = (o[0] - .05) * (1 - m) + d * m - k * m * (1 - m); d = np.maximum(d, -np.maximum(o[0], -(o[1] - o[0]) / 2 + .034))
            return np.maximum(np.maximum(d, Z), -b)
        o = volume(nom, f, (-1.6 * e, -2.15 * e, -1.25 * e), (1.65 * e, 2.15 * e, .05), .036, mat('#FFFFFF', .42, .45), faces=faces)
        def coul(X, Y, Z):
            x, y, z = X / e, Y / e, Z / e; d = rein(x, y, z); a = np.arctan2(y / .72 * .42, x - SX); da = np.min(np.stack([np.abs((a - p + math.pi) % (2 * math.pi) - math.pi) for p in [math.atan2(.42 * math.sin(p), .42 * math.cos(p)) for p in PY]]), axis=0); rr = np.hypot(x - SX, y * .6)
            c = mele(CO, L3('#CC6A57'), worley(X, Y, Z, .09)); pyr = (d < -.24) & (da < .22) & (rr > .3); strie = .86 + .14 * np.sin(a * 90); c = np.where(pyr[:, None], PYR * strie[:, None] * 1.15, c); b = bassinet(x, y, z); c = np.where((b < .07)[:, None], GR, c)
            if K:
                D = np.stack([np.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2) - r for x, y, z, r, _ in K]); i = D.argmin(0); m = D.min(0); fond = np.where((np.array([k[4] for k in K])[i] < .1)[:, None], BR_, BL); c = np.where((m < .03)[:, None], fond, c); c = np.where(((m >= .03) & (m < .1) & (Z < -.03))[:, None], c * .45 + fond * .5, c)
            return c
        return peindre(o, coul)
    stade('Rein_0', 0, 1, 1., 60000); stade('Rein_1', 34, .72, 1.1, 60000); stade('Rein_2', 80, 1.0, 1.3, 62000); stade('Rein_3', 105, 1.22, 1.55, 64000)
    # le hile : artère, veine, uretère (à la taille du rein sain ; la page les écarte quand il grossit)
    tube('Artere_renale', lisse([(.55, .2, -.12), (1.1, .3, -.1), (1.7, .42, -.12), (2.5, .5, -.15)], 8), lambda u: .09 + .035 * u, mat('#C62A22', .35, .6), n=16); tube('Veine_renale', lisse([(.55, -.02, .02), (1.15, .06, .06), (1.75, .12, .04), (2.5, .14, 0)], 8), lambda u: .12 + .04 * u, mat('#4A78BE', .35, .6), n=16)
    tube('Uretere', lisse([(.7, -.08, -.06), (1.1, -.25, -.08), (1.35, -.8, -.12), (1.4, -1.6, -.15), (1.32, -2.6, -.15)], 10), lambda u: .17 - .1 * min(1, u * 2.4), mat('#F1D79A', .45, .4), n=16)
    sortir('rein_kystes')

def tubule_kyste():
    """Trois tubules ouverts devant ; au milieu de chacun, la paroi se dilate en kyste."""
    NX, NT, S = 30, 9, 4; X0, X1 = -3.1, 3.1; T = [(1.62, -1.25, 1.12), (.0, 1.2, 1.3), (-1.62, -1.0, 1.0)]; A0, A1 = math.radians(62), math.radians(298)
    def fabrique(k):
        """k = 0 sain, 1 début, 2 kyste. Rend paroi, noyaux et cils, toujours de même topologie."""
        amp = (0, .38, 1)[k]; bm = bmesh.new(); N, Cl = [], []; rn = random.Random(6)
        for y0, xc, R in T:
            def ray(x): u = (x - xc) / (.62 + .5 * amp); b = math.exp(-abs(u) ** 3.2); return .4 + amp * (R - .4) * b - .1 * amp * math.exp(-((abs(u) - 1.45) / .22) ** 2)
            def pos(i, a, h): x = X0 + (X1 - X0) * i; r = ray(x) - h; return P((x, y0 + r * math.cos(a), r * math.sin(a) * .95 - .0)) if False else P((x, y0 + r * math.sin(a - math.pi / 2) * -1 if False else y0 + r * math.sin(a), r * math.cos(a)))
            g = []; ep = .12 - .045 * amp
            for i in range(NX * S + 1):
                l = []
                for j in range(NT * S + 1):
                    u = (i % S) / S * 2 - 1 if i < NX * S else -1; v = (j % S) / S * 2 - 1 if j < NT * S else -1; d = (1 - u ** 4) * (1 - v ** 4); a = A0 + (A1 - A0) * j / (NT * S); l.append((bm.verts.new(pos(i / (NX * S), a, .02 + ep * (.55 + .45 * d))), bm.verts.new(pos(i / (NX * S), a, -.02))))
                g.append(l)
            for A, B in zip(g, g[1:]):
                for j in range(NT * S): bm.faces.new((A[j][0], B[j][0], B[j + 1][0], A[j + 1][0])); bm.faces.new((A[j][1], A[j + 1][1], B[j + 1][1], B[j][1]))
                for j in (0, NT * S): bm.faces.new((A[j][0], A[j][1], B[j][1], B[j][0]))
            for i in range(NX):
                for j in range(NT):
                    a = A0 + (A1 - A0) * (j + .5) / NT; p = pos((i + .5) / NX, a, .02 + ep * .75); N.append(p); q = pos((i + .5) / NX, a + .05, .02 + ep + .2); Cl.append((pos((i + .5) / NX, a, .02 + ep * .95), q))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = objet('Tubules', bm, mat('#EDB9A2', .45, .35))
        bm = bmesh.new()
        for p in N: q = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.05); bmesh.ops.translate(bm, verts=q['verts'], vec=p)
        n = objet('Noyaux', bm, mat('#7B5EA7', .4)); inv = lambda p: (p.x, p.z, -p.y)
        c = joindre('Cils', [tube('c', [inv(a.lerp(b, t)) for t in (0, .5, 1)], .011, mat('#E3B53E', .4), n=4, repere=(1, .01, 0)) for a, b in Cl]); return o, n, c
    B, D, K = fabrique(0), fabrique(1), fabrique(2)
    for b, d, k in zip(B, D, K): formes(b, dict(debut=d, kyste=k))
    # la fibrose qui s'installe entre les tubules
    rd = random.Random(2); joindre('Fibrose', [tube('f', [(X0 + (X1 - X0) * i / 30, y + .12 * math.sin(i * .6 + g_), -1.75 + .1 * math.cos(i * .5 + g_)) for i in range(31)], .035, mat('#E9E1D3', .6, .1), n=6) for y, g_ in [(rd.uniform(-2.3, 2.3), rd.uniform(0, 6)) for _ in range(26)]])
    sortir('tubule_kyste')

# ------------------------------------------------------------------ l'agrégat tumoral, un quartier ôté
def amas():
    rd = random.Random(21); R, rc = 50., 4.7; pts = []; a = rc * 1.86
    for i in range(-9, 10):
        for j in range(-9, 10):
            for k in range(-9, 10):
                p = Vector((a * (i + .5 * ((j + k) % 2)), a * (j * .866 + .289 * (k % 2)), a * k * .816)) + Vector([rd.uniform(-1.1, 1.1) for _ in range(3)])
                if p.length < R * (1 + .03 * math.sin(4 * p.x / R + 3 * p.y / R)): pts.append(p)
    Q = dict(Vivantes=[], Hypoxiques=[], Necrose=[]); N = dict(Vivantes=[], Hypoxiques=[]); mit = []; col = dict(Vivantes='#E9907A', Hypoxiques='#B7A3C4', Necrose='#5E4A3A'); bms = {k: bmesh.new() for k in Q}; vus = 0
    for p in pts:
        # le quartier ôté : x > 0 et z > 0
        r = p.length + rd.uniform(-2, 2); prof = min(p.x, p.z) if p.x > 0 and p.z > 0 else None
        if prof is not None and min(p.x, p.z) > rc * .55: continue
        d = max(-p.x, -p.z, -99) if not (p.x > 0 and p.z > 0) else 0
        coupe_ = (p.x > -rc * 1.6 and p.z > -rc * .4) or (p.z > -rc * 1.6 and p.x > -rc * .4)
        if p.length < R - 2.1 * rc and not coupe_: continue
        vus += 1; z = 'Vivantes' if r > 34 else 'Hypoxiques' if r > 19 else 'Necrose'; bm = bms[z]
        for _ in range(1 if z != 'Necrose' else 3):
            rr = rc * rd.uniform(1.02, 1.14) if z != 'Necrose' else rc * rd.uniform(.3, .62); o = p + (Vector([rd.uniform(-2.6, 2.6) for _ in range(3)]) if z == 'Necrose' else Vector())
            q = bmesh.ops.create_icosphere(bm, subdivisions=3 if z != 'Necrose' else 2, radius=1); e = [rd.uniform(.9, 1.1) for _ in range(3)]; h = rd.uniform(0, 6)
            for v in q['verts']:
                c = v.co; b = 1 + .05 * math.sin(3 * c.x + h) * math.cos(3 * c.y - h) + (.16 * math.sin(6 * c.x + h) * math.sin(5 * c.z + h) if z == 'Necrose' else 0); w = [o.x + c.x * rr * e[0] * b, o.y + c.y * rr * e[1] * b, o.z + c.z * rr * e[2] * b]
                # la coupe est nette : ce qui dépasse dans le quartier ôté est ramené sur le plan le plus proche
                if w[0] > 0 and w[2] > 0:
                    if w[0] < w[2]: w[0] = 0
                    else: w[2] = 0
                v.co = P(w)
        if z != 'Necrose' and coupe_:
            n = [p.x, p.y, p.z]; ax = 0 if p.z > p.x else 2; n[ax] = min(n[ax], .3)
            if n[ax] > -rc * .75:
                n[ax] = -.6
                if z == 'Vivantes' and rd.random() < .16: mit.append((n, ax, rd.uniform(0, 3)))
                else: N[z].append((*n, rc * (.46 if z == 'Vivantes' else .36)))
    print('cellules', vus)
    m = volume('Matrice', lambda X, Y, Z: np.maximum(np.sqrt(X ** 2 + Y ** 2 + Z ** 2) - R + 5.5, np.minimum(X, Z) + 1.2), (-52, -52, -52), (52, 52, 52), 1.6, mat('#D9B7AC', .7, .1), faces=9000); angles(m, 40)
    for z, bm in bms.items(): bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = objet(z, bm, mat(col[z], .5, .3)); angles(o, 40)
    for z, l in N.items(): spheres('Noyaux_' + z, l, mat('#6A4C93' if z == 'Vivantes' else '#5E5570', .4), sub=2)
    # les cellules en division : une plaque de chromosomes et son fuseau
    M = []
    for (n, ax, h) in mit:
        u = Vector((0, math.cos(h), math.sin(h))) if ax == 0 else Vector((math.cos(h), math.sin(h), 0)); w = Vector((0, -math.sin(h), math.cos(h))) if ax == 0 else Vector((-math.sin(h), math.cos(h), 0)); c = Vector(n); c[ax] = .3
        for k in range(-2, 3): M.append(tube('c', [c + u * k * .75 + w * s for s in (-.55, 0, .55)], .36, mat('#3D2470', .4), n=7))
        for s in (-1, 1):
            for k in (-1, 0, 1): M.append(tube('f', [c + u * k * .7, c + w * s * 2.9], .1, mat('#4E9A4E', .4), n=5))
    joindre('Mitoses', M)
    # le quartier ôté se tourne vers la caméra de la page Tissu
    for o in bpy.data.objects: o.data.transform(__import__('mathutils').Matrix.Rotation(math.radians(-34), 4, 'Z'))
    atelier.SORTIE = os.path.join(atelier.MOD, 'tissus'); sortir('amas_tout'); atelier.SORTIE = os.path.join(atelier.MOD, 'fonctions')

# ------------------------------------------------------------------ l'amanite phalloïde
def amanite():
    rd = random.Random(8)
    def tour(nom, prof, m, n=96, onde=None, ferme=False):
        """Un profil (r, y) tourné autour de l'axe ; onde(i, angle) déforme le rayon et la hauteur."""
        bm = bmesh.new(); g = []
        for i, (r, y) in enumerate(prof):
            l = []
            for j in range(n): h = 2 * math.pi * j / n; dr, dy = onde(i, h) if onde else (0, 0); l.append(bm.verts.new(P(((r + dr) * math.cos(h), y + dy, (r + dr) * math.sin(h)))))
            g.append(l)
        for A, B in zip(g, g[1:]):
            for j in range(n): bm.faces.new((A[j], A[(j + 1) % n], B[(j + 1) % n], B[j]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return objet(nom, bm, m)
    Y = 1.55; dessus = [(1.38 * math.sin(math.pi / 2 * i / 24), Y + .62 * math.cos(math.pi / 2 * i / 24) ** 1.15) for i in range(25)]; bord = [(1.37, Y - .035), (1.31, Y - .05)]; dessous = [(1.31 - 1.12 * i / 8, Y - .05 + .3 * math.sin(math.pi / 2 * i / 8)) for i in range(1, 9)] + [(.001, Y + .26)]
    c = tour('Chapeau', dessus + bord + dessous, mat('#FFFFFF', .28, .7))
    def vert(X, Y_, Z):
        r = np.hypot(X, Z) / 1.38; a = np.arctan2(Z, X); f = .5 + .5 * np.sin(a * 61 + 3 * np.sin(a * 17)) * np.sin(a * 23 + r * 5); k = mele(L3('#4E5F1C'), L3('#A3AE55'), r ** 1.6); k = k * (1 - .28 * f * np.clip(r * 1.3, 0, 1))[:, None]; return np.where(((Y_ < Y - .015) | ((Y_ < Y + .28) & (r < .93) & (Y_ < Y + .62 * np.sqrt(np.clip(1 - r * r, 0, 1)) - .12)))[:, None], L3('#F6F2E2'), k)
    peindre(c, vert)
    # les lames, blanches, qui n'atteignent pas le pied
    bm = bmesh.new()
    for i in range(110):
        h = 2 * math.pi * i / 110; r0 = .26 if i % 2 == 0 else .62; p = []
        for k in range(9): r = r0 + (1.3 - r0) * k / 8; hy = Y - .05 + .3 * math.sin(math.pi / 2 * (1.31 - r) / 1.12); p.append((r, hy + .01, hy - .17 * math.sin(math.pi * min(1, .12 + .88 * k / 8)) ** .7 - .01))
        for s in (-1, 1): p2 = [[bm.verts.new(P((r * math.cos(h) - s * .006 * math.sin(h), y, r * math.sin(h) + s * .006 * math.cos(h)))) for y in (a, b)] for r, a, b in p]; [bm.faces.new((A[0], B[0], B[1], A[1])) for A, B in zip(p2, p2[1:])]
    objet('Lames', bm, mat('#FBF8EC', .6, .1))
    pied = tour('Pied', [(.17 + .1 * (1 - i / 30) ** 1.5 + (.13 * math.exp(-((i / 30) / .1) ** 2)), -1.35 + (Y + 1.6) * i / 30) for i in range(31)], mat('#FFFFFF', .55, .15), n=40)
    peindre(pied, lambda X, Y_, Z: mele(L3('#F7F3E4'), L3('#D5D6A4'), np.clip(np.sin(Y_ * 26 + 2.2 * np.sin(np.arctan2(Z, X) * 5)) * .9 - .25, 0, 1) * .8))
    # l'anneau, une jupe qui pend ; la volve, un sac déchiré
    j = tour('Anneau', [(.2, 1.02), (.27, 1.03), (.37, .98), (.46, .86), (.52, .72), (.5, .71), (.44, .84), (.35, .95), (.22, .98)], mat('#F6F1DC', .6, .1), onde=lambda i, h: ((.035 * math.sin(h * 13)) * (min(i, 8 - i) / 4), .03 * math.sin(h * 5) * (min(i, 8 - i) / 4)))
    dent = lambda h: .16 * math.sin(h * 3 + 1) + .09 * math.sin(h * 7) + .05 * math.sin(h * 13)
    tour('Volve', [(.001, -1.62), (.3, -1.58), (.44, -1.42), (.47, -1.2), (.46, -1.0), (.52, -.72), (.49, -.71), (.43, -1.0), (.43, -1.2), (.38, -1.38), (.2, -1.45)], mat('#F4EFDD', .65, .1), onde=lambda i, h: (.02 * math.sin(h * 9), dent(h) * (1 if i in (5, 6) else .35 if i in (4, 7) else 0)))
    terre('Sol', -1.6, 1.6, -2.2, -1.45, -1.2, .9, g=3, grains=40)
    M = [feuille(rd.uniform(.35, .6), rd.uniform(.12, .2), mat(rd.choice(['#A8703A', '#8C5A2E', '#C08A45']), .7, .1), (rd.uniform(-1.4, 1.2), -1.4, rd.uniform(-.9, .7)), rd.uniform(0, 6), .25, .5) for _ in range(9)]; joindre('Feuilles', M)
    sortir('amanite')

if __name__ == '__main__':
    dossier(sys.argv[1], 'fonctions')
    for f in (sys.argv[2:] or ['artere', 'poumon_muco', 'poumon_emphyseme', 'rein_kystes', 'tubule_kyste', 'amas', 'amanite']): vide(); print('==', f, flush=True); globals()[f]()
