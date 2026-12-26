"""La synapse et le neurone agrandi.

python3 outils/blender/neurones.py public/models [synapse fente neurone_pyramidal]
→ public/models/fonctions/*.glb
La fusion de la vésicule est faite de clés de forme (amarree → serree → pore → omega → plate).
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, math, random
from mathutils import Vector
from atelier import *

BOUTON, EPINE, ASTRO = '#F2B99B', '#F4D3B8', '#93C083'

# ------------------------------------------------------------------ la synapse entière
def mito_ouverte(nom, x, y, z, ang, L):
    a, b = L / 2, L * .24; o = [coque('m', a, b, b, .045, mat('#D9793C', .4), nt=56, nf=14), coque('d', a * .87, b * .8, b * .8, .02, mat('#F3BE93', .5), gondole=0, nt=48, nf=12)]
    for i in range(6):
        x0 = -a * .68 + 1.36 * a * i / 5; h = b * .78 * math.sqrt(max(.1, 1 - (x0 / (a * .92)) ** 2)); s = 1 if i % 2 else -1
        o.append(tube('k', [(x0 + .02 * math.sin(j), s * h * (1 - 1.5 * j / 8), -b * .3) for j in range(9)], .035, mat('#D9793C', .4), n=7))
    o = joindre(nom, o); o.location = P((x, y, z)); o.rotation_euler = (0, -ang, 0); actif(o); bpy.ops.object.transform_apply(location=True, rotation=True); return o
def poser(o, x, y, plat=None):
    """Déplace la coque ; `plat` = (niveau, sens) aplatit la face qui regarde la fente."""
    for v in o.data.vertices:
        h = v.co.z + y
        if plat:
            n, s = plat; d = (h - n) * s
            if d > 0: h = n + s * .1 * math.tanh(d * 2)
        v.co.z = h; v.co.x += x
    return o
def synapse():
    rd = random.Random(5)
    # le bouton, ouvert vers nous, au bout de l'axone
    poser(coque('Bouton', 2.55, 1.85, 1.8, .12, mat(BOUTON, .42, .4)), 0, 2.0, (.42, -1))
    tube('Axone', lisse([(-.1, 3.55, -.75), (-.15, 4.3, -.8), (.2, 5.2, -.85), (.9, 6.0, -.9)], 10), lambda u: .5 - .1 * math.sin(math.pi * min(1, u * 1.6)), mat(BOUTON, .42, .4), n=22)
    # l'épine : une tête, un col, une dendrite
    poser(coque('Epine', 1.95, 1.35, 1.45, .11, mat(EPINE, .45, .35)), 0, -1.2, (-.08, 1))
    tube('Col', lisse([(0, -2.38, -.55), (.05, -2.9, -.6), (.0, -3.5, -.65)], 8), lambda u: .42 - .08 * math.sin(math.pi * u), mat(EPINE, .45, .35), n=20)
    fondre('Dendrite', [tube('d', lisse([(-4.4, -4.25, -.7), (-2, -4.05, -.7), (0, -4.1, -.7), (2.2, -4.2, -.7), (4.4, -4.05, -.7)], 8), .68, n=22), tube('d2', [(0, -3.3, -.65), (0, -4.0, -.7)], lambda u: .36 + .2 * u, n=18),
                        tube('e', lisse([(-2.9, -3.7, -.5), (-3.0, -3.2, -.3), (-3.05, -2.95, -.25)], 5), .15, n=12), spheres('e2', [(-3.08, -2.75, -.22, .3)])], mat(EPINE, .45, .35), .07, faces=9000)
    # la zone active et la densité postsynaptique, face à face
    za = spheres('Zone_active', [(0, 0, 0, 1)], mat('#C2573A', .5), sub=3); za.scale = (1.15, .75, .07); za.location = P((0, .5, -.72)); actif(za); bpy.ops.object.transform_apply(location=True, scale=True)
    rangs = [(rd.uniform(-1.25, 1.25), -.36 - abs(rd.gauss(0, .1)), rd.uniform(-1.05, .02), rd.uniform(.08, .14)) for _ in range(110)]
    bouboule('Densite', rangs, mat('#8767B5', .5), voxel=.045, faces=9000)
    joindre('Recepteurs', [tube('r', [(x, -.3, z), (x, .1, z)], lambda u: .05 + .035 * u, mat('#4E9A4E' if (i + j) % 3 else '#7B5EA7', .4), n=9) for i, x in enumerate([-1.05 + .3 * k for k in range(8)]) for j, z in enumerate((-.06, -.42, -.8))])
    # les vésicules : une réserve, et une rangée amarrée
    V = [(-1.0 + .4 * k, .74, -.12 - .16 * (k % 2), .15) for k in range(6)]
    n = 0
    while len(V) < 60 and n < 9000:
        n += 1; p = (rd.gauss(0, .85), 1.15 + abs(rd.gauss(0, .6)), rd.uniform(-1.15, -.05), .15)
        if (p[0] / 2.15) ** 2 + ((p[1] - 2) / 1.5) ** 2 + (p[2] / 1.55) ** 2 > .8 or p[1] < .98 or (p[1] > 2.05 and abs(p[0]) > .75): continue
        if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 > .093 for q in V): V.append(p)
    print('vésicules', len(V)); spheres('Vesicules', V, mat('#F6E3A6', .35, .6), sub=3)
    mito_ouverte('Mito_G', -1.35, 2.55, -.35, .5, 1.25); mito_ouverte('Mito_D', 1.3, 2.65, -.35, -.55, 1.25)
    # l'astrocyte : un corps en étoile dont un prolongement s'enroule autour de la fente
    d = [spheres('c', [(4.6, 3.6, -1.0, .85), (4.3, 3.2, -.9, .6)])]
    for k, b in enumerate([(6.3, 4.6), (5.0, 5.4), (6.5, 3.0), (3.4, 4.9)]): d.append(tube('b', lisse([(4.6, 3.6, -1.0), ((4.6 + b[0]) / 2 + .15 * math.sin(k), (3.6 + b[1]) / 2 + .2, -1.1), (b[0], b[1], -1.1 - .1 * k)], 6), lambda u: .42 - .3 * u, n=14))
    d.append(tube('p', lisse([(4.5, 3.3, -.95), (3.9, 2.2, -.7), (3.1, 1.0, -.55), (2.55, .2, -.5), (2.5, -.7, -.55), (2.75, -1.6, -.7)], 8), lambda u: .58 - .2 * u, n=18))
    d.append(tube('q', lisse([(3.4, 1.4, -.8), (1.9, .55, -2.15), (-.6, .3, -2.3), (-2.3, .2, -1.3), (-2.55, .1, -.65), (-2.6, -.8, -.7)], 8), lambda u: .42 - .12 * u, n=16))
    fondre('Astrocyte', d, mat(ASTRO, .5, .35), .075, grain=.08, taille=.7, faces=20000); q = spheres('Noyau_astrocyte', [(0, 0, 0, 1)], mat('#5B8A4E', .4), sub=3); q.scale = (.42, .22, .36); q.location = P((4.55, 3.65, -.24))
    sortir('synapse')

# ------------------------------------------------------------------ la fente agrandie
YP, YE, EP = 1.35, -1.5, .3          # face interne : milieu des deux membranes, épaisseur
RV, HAUT = 1.15, 3.02                # la vésicule : rayon, centre une fois amarrée
MB = 4.6                             # demi-largeur des membranes
def coupe_tournee(nom, prof, ep, m, rect=None, nt=44):
    """Un profil (r, y) épaissi, tourné d'un demi-tour derrière le plan de coupe z = 0. `rect` étale le dernier point en rectangle."""
    n = len(prof); N = []
    for i in range(n):
        a, b = prof[max(0, i - 1)], prof[min(n - 1, i + 1)]; t = Vector((b[0] - a[0], b[1] - a[1])); t = t.normalized() if t.length > 1e-9 else Vector((1, 0)); N.append((-t.y, t.x))
    bm = bmesh.new(); F = []
    def pt(r, y, h, i):
        x, z = r * math.cos(h), -r * math.sin(h)
        if rect and i >= rect[0]:
            q = (i - rect[0]) / (n - 1 - rect[0]); c, s = math.cos(h), math.sin(h); k = min(rect[1] / max(1e-6, abs(c)), rect[2] / max(1e-6, s)); r0 = prof[rect[0]][0]; g = r0 + (k - r0) * q
            x, z = g * c, -g * s; b = max(0, abs(x) - 3.5) / 1.1; y += rect[3] * 1.0 * b * b
        return P((x, y, z))
    for e in (-.5, .5):
        F.append([[bm.verts.new(pt(max(0., prof[i][0] + N[i][0] * ep * e), prof[i][1] + N[i][1] * ep * e, math.pi * j / nt, i)) for j in range(nt + 1)] for i in range(n)])
    A, B = F
    for i in range(n - 1):
        for j in range(nt): bm.faces.new((A[i][j], A[i + 1][j], A[i + 1][j + 1], A[i][j + 1])); bm.faces.new((B[i][j], B[i][j + 1], B[i + 1][j + 1], B[i + 1][j]))
        for j in (0, nt): bm.faces.new((A[i][j], B[i][j], B[i + 1][j], A[i + 1][j]) if j == 0 else (A[i][j], A[i + 1][j], B[i + 1][j], B[i][j]))
    for i in (0, n - 1):
        for j in range(nt): bm.faces.new((A[i][j], A[i][j + 1], B[i][j + 1], B[i][j]))
    o = objet(nom, bm, m); return o
def arrondi(p, n):
    """Rééchantillonne une ligne brisée en n points réguliers."""
    L = [0.]
    for a, b in zip(p, p[1:]): L.append(L[-1] + math.dist(a, b))
    r = []
    for i in range(n):
        s = L[-1] * i / (n - 1); k = 0
        while k < len(L) - 2 and L[k + 1] < s: k += 1
        t = (s - L[k]) / max(1e-9, L[k + 1] - L[k]); r.append((p[k][0] + (p[k + 1][0] - p[k][0]) * t, p[k][1] + (p[k + 1][1] - p[k][1]) * t))
    return r
def fente():
    nA, nB = 30, 42; R0 = 2.35
    def membrane(col, rc):
        """La membrane du bord du pore (rayon col) jusqu'à R0 ; rc : rayon de l'arrondi du col."""
        if col <= .02: p = [(0.001, YP), (R0, YP)]
        else: p = [(col, YP + rc)] + [(col + rc - rc * math.cos(a), YP + rc - rc * math.sin(a)) for a in [math.pi / 2 * k / 10 for k in range(1, 11)]] + [(R0, YP)]
        return arrondi(p, nA) + [(R0 + (MB - R0) * k / 12, YP) for k in range(1, 13)]
    def vesicule(R, yc, col, yb):
        """La sphère, du pôle haut jusqu'au col de rayon `col` posé en yb."""
        if col <= .02: return [(max(.001, R * math.sin(a)), yc + R * math.cos(a)) for a in [math.pi * k / (nB - 1) for k in range(nB)]]
        f = math.pi - math.asin(min(1, col / R)); p = [(max(.001, R * math.sin(f * k / 60)), yc + R * math.cos(f * k / 60)) for k in range(61)]; p.append((col, yb)); return arrondi(p, nB)
    M = mat('#F0B28F', .42, .4); VM = mat('#F0CE7E', .38, .5)
    def mem(col, rc): return coupe_tournee('m', membrane(col, rc), EP, M, rect=(nA - 1, MB, 3.1, 1))
    def ves(*a): return coupe_tournee('v', vesicule(*a), .2, VM)
    # pore : col étroit ; oméga : col large ; plate : la vésicule s'étale dans la membrane
    m0 = mem(0, 0); m0.name = 'Membrane_pre'; formes(m0, dict(serree=mem(0, 0), pore=mem(.16, .22), omega=mem(.62, .3), plate=mem(1.7, .12)))
    v0 = ves(RV, HAUT, 0, 0); v0.name = 'Vesicule'
    plat = arrondi([(.001, YP + .2), (.9, YP + .19), (1.7, YP + .12)], nB)
    formes(v0, dict(serree=ves(RV, HAUT - .28, 0, 0), pore=ves(RV, YP + .3 + RV, .16, YP + .22), omega=ves(1.06, YP + .3 + .86, .62, YP + .3), plate=coupe_tournee('v', plat, .2, VM)))
    # une vésicule neuve, pour la recapture de la membrane
    ves(RV, 0, 0, 0).name = 'Vesicule_neuve'
    spheres('Reserve', [(-3.6, 3.7, -1.9, .85), (3.5, 4.0, -2.0, .85), (-2.2, 4.9, -2.3, .8), (2.0, 5.0, -2.4, .8)], VM, sub=4)
    # la membrane de l'épine
    e = coupe_tournee('Membrane_post', [(.001 + (MB) * k / 24, YE) for k in range(25)], EP, mat('#F4D3B8', .45, .35), rect=(12, MB, 3.1, -1))
    rd = random.Random(8); bouboule('Densite', [(rd.uniform(-3.0, 3.0), YE - .5 - min(.42, abs(rd.gauss(0, .2))), rd.uniform(-2.0, -.12), rd.uniform(.16, .3)) for _ in range(120)], mat('#A48CCB', .55), voxel=.07, faces=11000)
    # les SNARE : quatre hélices, ouvertes, puis serrées en faisceau, puis debout une fois la membrane réunie
    def bande(a, b, ph, r=.1): return helice(a, b, r, 2.2, 40, ph)
    C = {'Synaptobrevine': '#3E6FB0', 'Syntaxine': '#C8453A', 'SNAP25_a': '#4E9A4E', 'SNAP25_b': '#7DB86E'}
    for s, cote in ((-1, 'G'), (1, 'D')):
        z = .16
        zb, zh = (s * .72, YP + .42, z), (s * 2.25, YP + .5, z)       # faisceau serré, entre vésicule et membrane
        cb, ch = (s * 1.95, YP + .2, z), (s * 2.15, YP + 1.75, z)     # debout dans la membrane, après la fusion
        ouvert = {'Synaptobrevine': [(s * .8, HAUT - .92, z), (s * 1.35, HAUT - .95, z), (s * 2.0, HAUT - .55, z), (s * 2.5, HAUT - .1, z)],
                  'Syntaxine': [(s * 1.0, YP + .1, z), (s * 1.35, YP + .4, z), (s * 1.95, YP + .75, z), (s * 2.65, YP + .95, z)],
                  'SNAP25_a': [(s * 1.25, YP + .22, z + .1), (s * 1.7, YP + .4, z + .1), (s * 2.3, YP + .5, z + .1), (s * 2.95, YP + .55, z + .1)],
                  'SNAP25_b': [(s * 1.5, YP + .2, z - .12), (s * 2.0, YP + .28, z - .12), (s * 2.6, YP + .3, z - .12), (s * 3.15, YP + .3, z - .12)]}
        for k, (nom, c) in enumerate(C.items()):
            ph = k * math.pi / 2; g = lambda pts: tube('t', pts, .085, mat(c, .4, .5), n=9, repere=(0, 0, 1))
            o = lisse(ouvert[nom], 14)[:41]; o += [o[-1]] * (41 - len(o)); o = [(x, y + .03 * math.sin(i * .9), w + .03 * math.cos(i * .9)) for i, (x, y, w) in enumerate(o)]
            q = g(o); q.name = f'{nom}_{cote}'; 
            # le faisceau bascule d'un bloc : une rotation, avec une position intermédiaire pour ne pas s'aplatir
            v0, v1 = Vector(zh) - Vector(zb), Vector(ch) - Vector(cb); th = math.atan2(v1.y, v1.x) - math.atan2(v0.y, v0.x); th = (th + math.pi) % (2 * math.pi) - math.pi
            def bloc(u):
                t = g(bande(zb, zh, ph)); w, c0, s0 = Vector(zb).lerp(Vector(cb), u), math.cos(th * u), math.sin(th * u)
                for v in t.data.vertices: x, y = v.co.x - zb[0], v.co.z - zb[1]; v.co.x = w.x + x * c0 - y * s0; v.co.z = w.y + x * s0 + y * c0
                return t
            formes(q, dict(serree=g(bande(zb, zh, ph)), bascule=bloc(.5), debout=bloc(1)))
        # la synaptotagmine : une tige et deux domaines C2 qui prennent le calcium
        def syt(p, t, w): return joindre('s', [tube('t', lisse([p, tuple((Vector(p) + Vector(t)) / 2 + Vector((s * .15, .05, 0))), t], 10),   .05, mat('#8767B5', .4), n=8, repere=(0, 0, 1)), spheres('d', lobe(t, .24, 12, 3) + lobe(w, .24, 12, 4), mat('#8767B5', .4, .5), sub=2)])
        a = syt((s * 1.02, HAUT + .25, .1), (s * 1.75, HAUT + .2, .3), (s * 2.15, HAUT + .45, .3)); a.name = 'Synaptotagmine_' + cote
        formes(a, dict(serree=syt((s * 1.0, HAUT - .1, .1), (s * 1.5, YP + 1.0, .42), (s * 2.0, YP + 1.0, .42)), debout=syt((s * 1.9, YP + .3, .1), (s * 2.55, YP + .55, .42), (s * 3.0, YP + .5, .42))))
        # un canal calcique, quatre domaines autour d'un pore
        cx = s * 3.45; l = []
        for j in range(12):
            h = 2 * math.pi * j / 12; r = .3 if j % 3 else .36; l.append(tube('c', helice((cx + r * math.cos(h), YP - .5, .05 + r * math.sin(h)), (cx + r * 1.1 * math.cos(h + .25), YP + .5, .05 + r * 1.1 * math.sin(h + .25)), .035, 5, 40), .085, mat('#3E6FB0', .35, .6), n=8))
        joindre('Canal_' + cote, l)
    # les récepteurs : un canal dans la membrane, puis deux étages au-dessus de l'épine
    def recepteur(nom, x, z, c, c2, serre):
        l = []
        for j in range(8):
            h = 2 * math.pi * j / 8; r = .23; l.append(tube('h', helice((x + r * math.cos(h), YE - .3, z + r * math.sin(h)), (x + r * math.cos(h + .3), YE + .3, z + r * math.sin(h + .3)), .03, 4, 30), .075, mat(c2, .4, .5), n=8))
        b = []
        for j in range(4):
            h = math.pi / 2 * j + .5; e = .24 if serre else .3; b += lobe((x + e * math.cos(h), YE + .55, z + .7 * e * math.sin(h)), .2, 9, j + 1)
            e = .26 if serre else .36; b += lobe((x + e * math.cos(h), YE + (.9 if serre else .92), z + .7 * e * math.sin(h)), .22, 10, j + 5)
        l.append(bouboule('b', b, mat(c, .4, .5), voxel=.05, faces=5200, lisse=3)); joindre(nom, l)
    for k, x in enumerate((-2.45, 0, 2.45)): recepteur(f'AMPA_{k}', x, .0, '#5FAE5F', '#3F8F3F', False)
    for k, x in enumerate((-1.22, 1.22)): recepteur(f'NMDA_{k}', x, .0, '#9C82C9', '#6A4C93', True)
    # l'astrocyte, contre la fente, et ses transporteurs
    xa = 5.5; bm = bmesh.new(); g = []
    for i in range(41):
        y = 3.6 - 7.4 * i / 40; x = xa + .22 * math.sin(y * 1.3) + .06 * y * y * .5; l = []
        for k in range(9): zz = -3.0 + 3.0 * k / 8; l.append(bm.verts.new(P((x - .1 * zz * .4, y, zz))))
        for k in range(8, -1, -1): zz = -3.0 + 3.0 * k / 8; l.append(bm.verts.new(P((x + 1.1 - .1 * zz * .4, y, zz))))
        g.append(l)
    for A, B in zip(g, g[1:]):
        for j in range(18): bm.faces.new((A[j], A[(j + 1) % 18], B[(j + 1) % 18], B[j]))
    bm.faces.new(g[0]); bm.faces.new(g[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = objet('Astrocyte', bm, mat(ASTRO, .5, .35)); b = o.modifiers.new('b', 'BEVEL'); b.width = .12; b.segments = 4; b.limit_method = 'ANGLE'; applique(o); angles(o, 40)
    for k, y in enumerate((1.0, -.05, -1.1)):
        x = xa + .22 * math.sin(y * 1.3) + .03 * y * y; joindre(f'EAAT_{k}', [tube('h', helice((x - .28, y + .2 * math.cos(h), .08 + .2 * math.sin(h)), (x + .45, y + .24 * math.cos(h + .4), .08 + .24 * math.sin(h + .4)), .035, 4, 30), .085, mat('#D99A2B', .4, .5), n=8) for h in [2 * math.pi * j / 7 for j in range(7)]])
    sortir('fente')

# ------------------------------------------------------------------ le neurone pyramidal
NOEUDS = [-1.0, -.3, .4, 1.1, 1.8, 2.5]
def neurone_pyramidal():
    rd = random.Random(12); C = mat('#E58A66', .45, .4); obs = []; ep = []
    # le corps : une pyramide aux angles doux, d'où partent les dendrites
    obs.append(spheres('s', [(-2.6 + .0 * k, -.05 + .055 * k, 0, .34 - .022 * k) for k in range(12)], sub=3)); obs.append(spheres('s2', [(-2.78, -.16, .05, .2), (-2.42, -.16, 0, .2), (-2.6, -.18, -.12, .2)], sub=3))
    def branche(p, d, L, r, k, courbe=.18, n=12):
        pts = [Vector(p)]; d = Vector(d).normalized()
        for i in range(n): d = (d + Vector((rd.uniform(-1, 1), rd.uniform(-.7, .9), rd.uniform(-1, 1))) * courbe * .5).normalized(); pts.append(pts[-1] + d * L / n)
        f = lambda t: r * (1 - .62 * t); obs.append(tube('d', pts, f, n=9))
        for i in range(3, n * 3):
            t = i / (n * 3); a = pts[int(t * n)].lerp(pts[min(n, int(t * n) + 1)], t * n % 1); h = i * 2.4; u = Vector((math.cos(h), .3 * math.sin(h * 1.7), math.sin(h))); u = (u - d * u.dot(d)).normalized(); R = f(t); l = rd.uniform(.05, .075)
            if L > .5 or i % 2: ep.append(tube('e', [a + u * R * .6, a + u * (R + l * .6), a + u * (R + l)], lambda q: .011 + .016 * q * q, n=6)); ep.append(spheres('t', [tuple(a + u * (R + l)) + (.024,)], sub=1))
        if k:
            for i, s in ((n // 2, 1), (n * 3 // 4, -1)):
                w = d.orthogonal().normalized(); branche(pts[i], d * .8 + (Vector((s, .35, rd.uniform(-.5, .5)))) * .75, L * .5, r * .55, k - 1)
    # la dendrite apicale monte et finit en bouquet
    ap = lisse([(-2.6, .4, 0), (-2.63, 1.1, .04), (-2.56, 1.75, .02), (-2.58, 2.25, 0)], 8); obs.append(tube('a', ap, lambda t: .12 * (1 - .5 * t), n=12))
    for i in range(4, len(ap) - 1):
        for q in (0, 1): h = i * 2.4 + q * 3; u = Vector((math.cos(h), 0, math.sin(h))); a = Vector(ap[i]); ep.append(tube('e', [a + u * .06, a + u * .16], .014, n=6)); ep.append(spheres('t', [tuple(a + u * .165) + (.026,)], sub=1))
    for s, z in ((-1, .1), (1, -.1), (-.35, -.35), (.4, .35)): branche(ap[-1], (s, 1.0, z), .85, .055, 1)
    for y, s, z in ((1.0, -1, .2), (1.35, 1, -.15), (.75, 1, .25)): branche((-2.6, y, 0), (s, .55, z), .85, .05, 1)
    for d in ((-1, -.35, .3), (-.7, -.8, -.4), (.15, -1, .55), (-.9, .1, -.5)): branche((-2.65, -.15, 0), d, 1.05, .085, 1)
    obs.append(tube('cone', [(-2.45, -.1, 0), (-2.28, -.1, 0), (-2.12, -.1, 0)], lambda t: .2 - .13 * t, n=16))
    fondre('Corps', obs + ep, C, .02, faces=60000, lisse=3)
    n = spheres('Noyau', [(0, 0, 0, 1)], mat('#8A6BB8', .4), sub=3); n.scale = (.17, .09, .17); n.location = P((-2.6, .02, .27))
    tube('Segment_initial', [(-2.2 + .5 * k / 8, -.1, 0) for k in range(9)], .066, mat('#F28A5C', .35), n=18)
    X = [(-1.75 + 4.7 * k / 80, -.1 + .0 * k, 0) for k in range(81)]; tube('Axone', X, .05, mat('#C97A55', .45), n=14)
    # les gaines : des tours de membrane, coupées pour montrer l'enroulement
    M = mat('#F4DE9C', .35, .6)
    def gaine(nom, x0, x1, y, z, r=.165):
        l = [tube('g', [(x0 + (x1 - x0) * i / 26, y, z) for i in range(27)], lambda t, e=e: (r - .028 * e) * (1 if .1 + .0 * e < t < .9 else .62 + .38 * math.sin(math.pi / 2 * min(1, min(t, 1 - t) / .1)) ) * (1 + .012 * math.sin(40 * t)), M, n=26) for e in (0,)]
        # le bourrelet externe : le bord de la dernière spire
        l.append(tube('b', [(x0 + .08 + (x1 - x0 - .16) * i / 20, y + (r + .004) * math.sin(1.1 + .5 * i / 20), z + (r + .004) * math.cos(1.1 + .5 * i / 20)) for i in range(21)], .02, mat('#E2B23A', .4), n=7)); return joindre(nom, l)
    for i, (x0, x1) in enumerate(zip([-1.72] + NOEUDS, NOEUDS)): gaine(f'Gaine_{i}', x0 + .055, x1 - .055, -.1, 0)
    joindre('Noeuds', [tube('n', [(x + .06 * k, -.1, 0) for k in (-.5, .5)], .062, mat('#2F7FC1', .35, .6), n=18) for x in NOEUDS])
    # un second axone : le même oligodendrocyte le gaine aussi
    a2 = [(-.6 + 4.1 * k / 40, -2.35 + .05 * math.sin(k * .15), -.5) for k in range(41)]; tube('Axone_voisin', a2, .05, mat('#C9A99B', .5), n=12)
    joindre('Gaines_voisines', [gaine('v', x0 + .05, x0 + .65, -2.35 + .05 * math.sin((x0 + .9) * 1.45), -.5) for x0 in (-.4, .35, 1.1, 1.85, 2.6)])
    O = [spheres('o', [(.5, -1.3, .1, .24), (.62, -1.22, .12, .2), (.4, -1.38, .05, .19)], sub=3)]; bras = []
    for i in (1, 2, 3, 4): xm = (NOEUDS[i - 1] + NOEUDS[i]) / 2; bras.append((i, lisse([(.5, -1.25, .1), ((.5 + xm) / 2 + .1, -.85, .2), (xm, -.28, .1)], 8)))
    for x in (.05, .8, 1.5): O.append(tube('p', lisse([(.5, -1.35, .1), ((.5 + x) / 2, -1.85, -.05), (x, -2.2, -.42)], 8), lambda t: .075 - .04 * t, n=9))
    fondre('Oligodendrocyte', O, mat('#E2B23A', .42, .45), .022, faces=12000, lisse=4)
    for i, p in bras: tube(f'Bras_{i}', p, lambda t: .07 - .035 * t, mat('#E2B23A', .42, .45), n=10)
    q = spheres('Noyau_oligo', [(0, 0, 0, 1)], mat('#A97B12', .4), sub=3); q.scale = (.12, .06, .12); q.location = P((.5, -1.28, .33))
    # l'arborisation finale et ses boutons
    T = []; B = []
    for y, z in ((.55, .1), (.18, -.25), (-.2, .3), (-.55, -.1), (-.95, .1)): T.append(tube('t', lisse([(2.9, -.1, 0), (3.15, -.1 + (y + .1) * .45, z * .5), (3.55, y, z)], 8), lambda t: .045 - .02 * t, n=8)); B.append((3.6, y, z, .085))
    fondre('Terminaison', T, mat('#C97A55', .45), .016, faces=6000, lisse=3); spheres('Boutons', B, mat('#E8A33D', .4, .5), sub=3)
    sortir('neurone_pyramidal')

if __name__ == '__main__':
    dossier(sys.argv[1], 'fonctions')
    for f in (sys.argv[2:] or ['synapse', 'fente', 'neurone_pyramidal']): vide(); print('==', f); globals()[f]()
