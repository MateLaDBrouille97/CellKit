"""Les dessins « 2D façon 3D » : des cellules modélisées dans Blender, rendues de face, calées sur les coordonnées des SVG.

python3 outils/blender/dessins.py public/images/dessins [nom…]   → *.webp (fond transparent)
Le SVG pose par-dessus les noms, les flèches et ce qui bouge.
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, math, random, tempfile
import numpy as np, cv2
from mathutils import Vector
from atelier import *

SORT = ''; K = 40; CX = CY = 0
def cadre(x, y, w, h):
    """La fenêtre du SVG à rendre ; S() convertit ses coordonnées."""
    global CX, CY, W, H; CX, CY, W, H = x + w / 2, y + h / 2, w, h; vide()
def S(x, y, z=0): return ((x - CX) / K, (CY - y) / K, z)
def u(v): return v / K
def rendre(nom, ech=2., spp=140, vise=None, qualite=86):
    f = os.path.join(tempfile.gettempdir(), nom + '.png'); studio(f, round(W * ech), round(H * ech), W / K, spp, vise=vise)
    a = cv2.imread(f, cv2.IMREAD_UNCHANGED); al = a[:, :, 3:]; c = a[:, :, :3]
    c = cv2.fastNlMeansDenoisingColored(c, None, 2.2, 4, 5, 13)
    cv2.imwrite(os.path.join(SORT, nom + '.webp'), np.concatenate([c, al], 2), [cv2.IMWRITE_WEBP_QUALITY, qualite])
    print('OK', nom, os.path.getsize(os.path.join(SORT, nom + '.webp')) // 1024, 'Ko', flush=True)

def deplacer(o, p, rz=0., e=1.):
    o.location = P(p); o.scale = (e, e, e); o.rotation_euler = (0, -rz, 0); return o
def noyau(x, y, a, b, c='#8A6BB8'):
    """Un noyau ouvert : enveloppe, chromatine, nucléole."""
    o = coque('n', u(a), u(b), .75, .09, mat(c, .45)); deplacer(o, S(x, y, -.05)); rd = random.Random(3); l = []
    for i in range(26):
        t, q = rd.uniform(0, 6.28), math.sqrt(rd.uniform(.05, .8)); l.append((x + a * .82 * q * math.cos(t), y + b * .82 * q * math.sin(t)))
    spheres('c', [S(p, q, -.5 * math.sqrt(max(.05, 1 - ((p - x) / a) ** 2 - ((q - y) / b) ** 2)) + .02) + (rd.uniform(.08, .15),) for p, q in l], mat('#B9A2DB', .5))
    bouboule('nu', [S(x + a * .2, y + b * .12, -.2) + (.2,), S(x + a * .28, y - b * .05, -.22) + (.14,)], mat('#54398A', .4), voxel=.05)
def mito(x, y, angle, L, c='#D9793C', dedans='#F3BE93', z=-.25):
    """Une mitochondrie ouverte, avec ses crêtes. angle en degrés, L en unités du SVG."""
    a, b = u(L) / 2, u(L) * .235; o = [coque('m', a, b, b, .05, mat(c, .4)), ]
    f = coque('d', a * .86, b * .78, b * .8, .03, mat(dedans, .5), gondole=0); o.append(f); n = max(4, int(L / 6))
    for i in range(n):
        x0 = -a * .72 + 1.44 * a * i / (n - 1); h = b * .8 * math.sqrt(max(.1, 1 - (x0 / (a * .92)) ** 2)); s = 1 if i % 2 else -1
        o.append(tube('k', [(x0 + .02 * math.sin(j), s * h * (1 - 1.5 * j / 8), -b * .3) for j in range(9)], .036, mat(c, .4), n=8))
    return deplacer(joindre('mito', o), S(x, y, z), math.radians(angle))
def reticulum(x, y, w, n=4, c='#B78FD0'):
    """Des citernes empilées, semées de ribosomes."""
    rd = random.Random(5)
    for k in range(n):
        yy = y + k * 10; pts = [(x + w * i / 40, yy + 5 * math.sin(i / 40 * 9 + k * .3)) for i in range(41)]
        bm = bmesh.new(); g = [[bm.verts.new(P(S(px, py, z))) for z in np.linspace(-.65, .0, 6)] for px, py in pts]
        for A, B in zip(g, g[1:]):
            for j in range(5): bm.faces.new((A[j], B[j], B[j + 1], A[j + 1]))
        o = objet('re', bm, mat(c, .45)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .1; s.offset = 0; v = o.modifiers.new('b', 'BEVEL'); v.width = .04; v.segments = 3; applique(o)
        spheres('rb', [S(px, py - 4.2, rd.uniform(-.1, .05)) + (.036,) for px, py in pts[1::3]] + [S(px, py + 4.2, rd.uniform(-.1, .05)) + (.036,) for px, py in pts[2::3]], mat('#5E3E93', .4), sub=2)
def golgi(x, y, w, n=4, c='#5B93C7'):
    for k in range(n):
        L = w * (1 - .13 * k); pts = [S(x + L * (i / 24 - .5), y + k * 8 - 9 * (2 * i / 24 - 1) ** 2 * (1 - .1 * k), -.2) for i in range(25)]
        o = tube('g', pts, lambda t: .062 + .05 * abs(2 * t - 1) ** 5, mat(c, .35, .6), n=12); o.scale = (1, 3.2, 1); o.location = P((0, 0, .42))
    spheres('v', [S(x + dx, y + dy, .05) + (r,) for dx, dy, r in ((-w * .62, 4, .1), (w * .64, 10, .11), (w * .5, 28, .09), (-w * .45, 26, .1), (0, 40, .1))], mat('#9CC3E4', .35, .6), sub=3)
def bordure(x0, x1, y, h, pas=9., c='#F0C3B0', rangs=4):
    rd = random.Random(2); l = []
    for r in range(rangs):
        for x in np.arange(x0 + (pas / 2 if r % 2 else 0), x1, pas):
            z = .12 - .28 * r; H_ = h * rd.uniform(.93, 1.05); l.append(tube('v', [S(x + .8 * math.sin(i + x), y + 4 - (H_ + 4) * i / 8, z) for i in range(9)], lambda t: u(pas) * .37 * (1 if t < .85 else math.sqrt(max(.02, 1 - ((t - .85) / .15) ** 2))), mat(c, .4), n=10))
    joindre('brosse', l)
def corps(x, y, a, b, prof=1., c='#F1CDBD', fond='#F9E8DF'):
    coque_carree('corps', *S(x, y)[:2], u(a), u(b), prof, .13, mat(c, .4, .4), e=.17)
    o = coque_carree('fond', *S(x, y)[:2], u(a) - .1, u(b) - .1, prof - .18, .02, mat(fond, .7, .1), e=.17); return o
def vaisseau(y0, y1, c, fond, cell):
    """Un petit vaisseau ouvert sur toute la largeur : endothélium et ses noyaux."""
    coque_carree('v', *S(CX, (y0 + y1) / 2)[:2], u(W) * .8, u(y1 - y0) / 2, .9, .1, mat(c, .4, .5), e=.25)
    coque_carree('w', *S(CX, (y0 + y1) / 2)[:2], u(W) * .8, u(y1 - y0) / 2 - .09, .74, .02, mat(fond, .55, .3), e=.25)
    for x in np.arange(CX - W / 2 + 40, CX + W / 2, 130):
        for y in (y0 + 1, y1 - 1): o = spheres('n', [(0, 0, 0, 1)], mat(cell, .4), sub=3); o.scale = (.42, .3, .1); o.location = P(S(x + (60 if y > y0 + 5 else 0), y, .0))

def cellule_proximale():
    cadre(0, 60, 440, 300); corps(220, 221, 170, 125); bordure(56, 386, 98, 27)
    noyau(160, 205, 50, 40); reticulum(228, 160, 82, 4); golgi(272, 224, 52)
    # le labyrinthe basal : la membrane se replie entre les mitochondries, tout contre la pompe
    for x in (78, 118, 157, 197, 238, 279, 320, 360): o = tube('p', [S(x + 2 * math.sin(i), 343 - 62 * i / 12, 0) for i in range(13)], .06, mat('#E3AE9A', .45), n=8); o.scale = (1, 5, 1); o.location = P((0, 0, -.4))
    for x, y, a, L in ((97, 306, 84, 60), (138, 304, 95, 62), (177, 308, 88, 58), (218, 305, 97, 62), (259, 306, 84, 60), (300, 304, 93, 62), (341, 306, 88, 58)): mito(x, y, a, L)
    rendre('cellule_proximale')
def enterocyte():
    cadre(0, 60, 440, 300); corps(220, 221, 170, 125); bordure(56, 386, 98, 27)
    noyau(140, 258, 52, 42); reticulum(216, 152, 86, 4); golgi(272, 224, 52)
    for x, y, a, L in ((250, 302, 72, 54), (300, 308, 95, 54), (350, 298, 80, 54), (340, 150, 25, 46), (86, 160, -50, 46)): mito(x, y, a, L)
    rendre('enterocyte')
def capillaire(): cadre(0, 384, 440, 76); vaisseau(390, 456, '#E08A7C', '#F3C3BA', '#8A6BB8'); rendre('capillaire')
def chylifere(): cadre(0, 384, 440, 76); vaisseau(390, 456, '#DCC98C', '#F6EED0', '#8A6BB8'); rendre('chylifere')

def globule(nom, c):
    cadre(-20, -15, 40, 30); bm = bmesh.new(); an = []
    for i in range(24):
        q = i / 23; r = .42 * q; h = .5 * .42 * math.sqrt(max(0, 1 - q * q)) * (.42 + 1.1 * q * q)
        an.append((r, h))
    prof = [(r, h) for r, h in an] + [(r, -h) for r, h in an[-2::-1]]; g = []
    for r, h in prof: g.append([bm.verts.new(P((max(r, .001) * math.cos(a), h, max(r, .001) * math.sin(a)))) for a in [2 * math.pi * j / 48 for j in range(48)]])
    for A, B in zip(g, g[1:]):
        for j in range(48): bm.faces.new((A[j], A[(j + 1) % 48], B[(j + 1) % 48], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = objet('g', bm, mat(c, .32, .6)); o.rotation_euler = (math.radians(38), 0, 0); rendre(nom, 4)
def globule_rouge(): globule('globule_rouge', '#C62A22')
def globule_sombre(): globule('globule_sombre', '#7E2F4E')

TR = {'orange': '#D4542A', 'jaune': '#E3B53E', 'bleu': '#6FA8D6', 'vert': '#4E9A4E', 'tilleul': '#8CB86E'}
def transporteurs():
    """Un transporteur : des hélices serrées autour d'un passage, qui dépassent de la membrane."""
    for nom, c in TR.items():
        cadre(-14, -20, 28, 40); l = []
        for k in range(8):
            a = 2 * math.pi * k / 8 + .2; r = .2; l.append(tube('h', helice((r * math.cos(a), -.36, r * math.sin(a)), (r * 1.12 * math.cos(a + .3), .36, r * 1.12 * math.sin(a + .3)), .025, 6, 60), .072, mat(c, .35, .6), n=10))
        rendre('transporteur_' + nom, 4)

def paroi_air_sang():
    """Du haut vers le bas : pneumocytes plats et pneumocyte II, lames basales fusionnées, endothélium, sang."""
    cadre(12, 256, 776, 156); rd = random.Random(8)
    def plat(x0, x1, y, ep, c, bosse=0., sens=1):
        bm = bmesh.new(); g = []; n = 60
        for i in range(n + 1):
            t = i / n; x = x0 + (x1 - x0) * t; b = bosse * math.exp(-((t - .5) / .1) ** 2); e = ep * min(1, (min(t, 1 - t) / .02 + .25)); h = y + 1.2 * math.sin(t * 9 + x0)
            g.append([bm.verts.new(P(S(x, h - e / 2 - (b if sens > 0 else 0), z))) for z in (-1.4, -.2, .05)] + [bm.verts.new(P(S(x, h + e / 2 + (0 if sens > 0 else b), z))) for z in (.05, -.2, -1.4)])
        for A, B in zip(g, g[1:]):
            for j in range(6): bm.faces.new((A[j], B[j], B[(j + 1) % 6], A[(j + 1) % 6]))
        bm.faces.new(g[0]); bm.faces.new(g[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = objet('p', bm, mat(c, .4, .4)); angles(o, 50)
        if bosse: q = spheres('n', [(0, 0, 0, 1)], mat('#8A6BB8', .4), sub=3); q.scale = (u(15), .22, u(bosse * .5)); q.location = P(S((x0 + x1) / 2, y - sens * bosse * .32, .06))
    # le sang : un creux tapissé d'endothélium
    coque_carree('s', *S(400, 356)[:2], u(560), u(59), 1.5, .1, mat('#E2978A', .45, .4), e=.25); coque_carree('t', *S(400, 356)[:2], u(560), u(55), 1.34, .02, mat('#F2BDB3', .55, .2), e=.25)
    for k in range(6):
        if k != 3: plat(20 + k * 122, 140 + k * 122, 286, 5, '#F0B9AA', 9)
    plat(-40, 850, 290.4, 3.6, '#A9705F')
    for k in range(5): plat(-30 + k * 170, 139 + k * 170, 294.6, 5.6, '#E3907F', 6, -1)
    # le pneumocyte II : rond, plein de corps lamellaires (le surfactant)
    x = 446; o = coque_carree('II', *S(x, 274)[:2], u(37), u(17), .7, .07, mat('#E9A48F', .4, .4), e=.6); coque_carree('III', *S(x, 274)[:2], u(35), u(15), .6, .02, mat('#F9E1D6', .6), e=.6)
    for i in range(12): tube('v', [S(x - 27 + i * 5, 258.5 + abs(i - 5.5) * .45 - 5 * j / 5, -.15) for j in range(6)], .035, mat('#F0B9AA', .4), n=8)
    q = spheres('n', [(0, 0, 0, 1)], mat('#8A6BB8', .4), sub=3); q.scale = (.32, .3, .22); q.location = P(S(x - 14, 277, -.2))
    for dx, dy, r in ((6, -5, .13), (17, 2, .15), (5, 7, .12), (24, -7, .1), (15, 11, .1)):
        for j in range(3): tube('l', [S(x + dx + K * r * (1 - j * .32) * math.cos(a), 275 + dy + K * r * (1 - j * .32) * math.sin(a), -.1) for a in [2 * math.pi * i / 20 for i in range(21)]], .02, mat('#D9A93E', .35, .6), n=7)
    rendre('paroi_air_sang')

def cardio(nom, c, fond, mi, mid, fibre, noy, casse=False):
    cadre(0, 6, 300, 108); rd = random.Random(6)
    o = coque_carree('c', *S(121, 60)[:2], u(116), u(46), 1., .1, mat(c, .45, .3), e=.35); f = coque_carree('f', *S(121, 60)[:2], u(113), u(43), .86, .02, mat(fond, .65, .1), e=.35)
    if casse:
        # la membrane est percée : on retire des morceaux du bord
        for ob in (o, f):
            bm = bmesh.new(); bm.from_mesh(ob.data); tr = [S(x, y)[:2] + (r,) for x, y, r in ((236, 50, .32), (180, 14, .24), (60, 106, .26), (120, 106, .16), (233, 86, .2))]
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if any(math.hypot(v.co.x - a, v.co.z - b) < r for a, b, r in tr)], context='VERTS'); bm.to_mesh(ob.data); bm.free()
    # les myofibrilles et leurs sarcomères
    for y in (30, 47, 73, 90):
        coupe_ = [(12, 230)] if not casse else [(14, 60), (70, 128), (140, 176), (190, 224)]
        for a, b in coupe_:
            n = max(1, round((b - a) / 14)); tube('m', [S(a + (b - a) * i / 120, y + (2.5 * math.sin(i * .09 + a) if casse else 0), -.42) for i in range(121)], lambda t: .075 + .03 * math.cos(2 * math.pi * t * n), mat(fibre, .5), n=10)
    q = spheres('n', [(0, 0, 0, 1)], mat(noy, .4), sub=3); q.scale = (.42, .3, .24); q.location = P(S(122, 60, -.4))
    for x, y, a, L in ((48, 60, 4, 38), (98, 38, -3, 34), (88, 82, 5, 36), (196, 60, -4, 38), (180, 38, 3, 32), (170, 82, -5, 34)): mito(x, y, a, L * (1.12 if nom != 'cardio_sain' else 1), mi, mid, -.1)
    coque_carree('v', *S(272, 60)[:2], u(20), u(75), .7, .08, mat('#E08A7C', .4, .5), e=.4); coque_carree('w', *S(272, 60)[:2], u(18), u(73), .58, .02, mat('#F6D0C8', .55), e=.4)
    rendre(nom, 2.5)
def cardio_sain(): cardio('cardio_sain', '#D98C79', '#F6D3C7', '#D9793C', '#F3BE93', '#C4513A', '#8A6BB8')
def cardio_pale(): cardio('cardio_pale', '#EBC0B3', '#F8E6DF', '#B9A48F', '#DCCFBF', '#CF9384', '#9A86BC')
def cardio_mort(): cardio('cardio_mort', '#CFC5BA', '#EEE8DF', '#A9A299', '#CDC7BD', '#B9A79C', '#B9AFC4', True)

def epithelium(nom, mort):
    cadre(0, 16, 330, 72)
    for i, x in enumerate((30, 76, 122, 168, 214, 260, 306)):
        m = mort and i == 2; c, f = ('#D3C9BD', '#EFE9E0') if m else ('#EDB6A6', '#FAE3D9')
        o = coque_carree('c', *S(x, 54 + (3 if m else 0))[:2], u(23 if not m else 18), u(27 if not m else 23), .7, .08, mat(c, .4, .4), e=.25); coque_carree('f', *S(x, 54 + (3 if m else 0))[:2], u(21.5 if not m else 16.5), u(25.5 if not m else 21.5), .58, .02, mat(f, .65), e=.25)
        if not m:
            for r in range(3):
                for k in range(8): tube('v', [S(x - 18 + k * 5 + r, 28 - 8 * j / 6, .02 - .2 * r) for j in range(7)], .045, mat('#F0C3B0', .4), n=8)
            q = spheres('n', [(0, 0, 0, 1)], mat('#8A6BB8', .4), sub=3); q.scale = (.24, .22, .28); q.location = P(S(x, 64, -.15)); mito(x - 8, 43, 70, 15); mito(x + 9, 45, 100, 14)
        else:
            # une cellule qui meurt : rétractée, noyau en morceaux, bulles à la surface
            spheres('n', [S(x + a, 62 + b, -.05) + (r,) for a, b, r in ((-6, 0, .1), (3, 4, .08), (6, -5, .09), (-2, -7, .06))], mat('#6D5A8C', .4), sub=3)
            spheres('b', [S(x + a, b, .05) + (r,) for a, b, r in ((-12, 32, .15), (2, 30, .19), (13, 34, .12))], mat('#E2DACF', .4), sub=3)
    rendre(nom, 2.5)
def epithelium_sain(): epithelium('epithelium_sain', False)
def epithelium_atteint(): epithelium('epithelium_atteint', True)

def boule_cellule(nom, c, noy, ech=4, bras=0):
    """Une cellule ronde (lymphocyte) ou à bras (cellule dendritique)."""
    cadre(-16, -16, 32, 32); rd = random.Random(9); r = .27 if not bras else .2; obs = [spheres('b', lobe((0, 0, 0), r, 40, 4, petit=.2) + [(0, 0, 0, r)], None)]
    for k in range(bras):
        a = 2 * math.pi * k / bras + .3; obs.append(tube('t', [(q * math.cos(a + .3 * q), q * math.sin(a + .3 * q), .05 * math.sin(k)) for q in [.1 + .27 * i / 8 for i in range(9)]], lambda t: .075 - .05 * t, n=8))
    fondre('c', obs, mat(c, .4, .5), .022, faces=16000); q = spheres('n', [(0, 0, 0, 1)], mat(noy, .4), sub=3); q.scale = (r * .62, .06, r * .58); q.location = P((0, 0, r * .92)); rendre(nom, ech)
def lymphocyte_violet(): boule_cellule('lymphocyte_violet', '#8767B5', '#4B3478')
def lymphocyte_bleu(): boule_cellule('lymphocyte_bleu', '#6FA8D6', '#2F5C8E')
def dendritique(): boule_cellule('dendritique', '#E3B53E', '#9A7414', bras=8)
def enzyme(): cadre(-10, -10, 20, 20); bouboule('e', lobe((0, 0, 0), .19, 16, 5), mat('#5FAE5F', .4, .5), voxel=.02, faces=8000); rendre('enzyme', 4)
def peptide(nom, c): cadre(-10, -6, 20, 12); spheres('p', [((i - 3) * .066, .035 * math.sin(i * 1.9), .03 * math.cos(i * 2), .05) for i in range(7)], mat(c, .35, .6), sub=3); rendre(nom, 5)
def gluten(): peptide('gluten', '#D9A23A')
def gluten_modifie(): peptide('gluten_modifie', '#B8431F')
def anticorps():
    cadre(-10, -12, 20, 24); l = [(0, -.05 * k, 0, .055) for k in range(5)]
    for s in (-1, 1): l += [(s * .045 * k, .04 + .05 * k, 0, .052) for k in range(1, 5)]
    bouboule('a', l, mat('#C04A2A', .35, .5), voxel=.016, faces=6000); rendre('anticorps', 5)

def fuseau(nom, c, contracte):
    """Une cellule musculaire lisse : 80 × 24 dans le dessin ; contractée, elle se plisse."""
    cadre(-42, -13, 84, 26); bm = bmesh.new(); g = []; N, T = 90, 40
    for i in range(N + 1):
        t = i / N; r = .26 * max(.04, math.sin(math.pi * t) ** .8); l = []
        for j in range(T):
            a = 2 * math.pi * j / T; q = r * (1 + (.09 * math.sin(26 * t + 3 * math.sin(a)) * math.sin(math.pi * t) if contracte else .02 * math.sin(5 * a)))
            l.append(bm.verts.new(P((-1. + 2 * t, q * math.cos(a), q * math.sin(a)))))
        g.append(l)
    for A, B in zip(g, g[1:]):
        for j in range(T): bm.faces.new((A[j], A[(j + 1) % T], B[(j + 1) % T], B[j]))
    bm.faces.new(g[0]); bm.faces.new(g[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); objet('f', bm, mat(c, .4, .4))
    q = spheres('n', [(0, 0, 0, 1)], mat('#7B5EA7', .4), sub=3); q.scale = (.21, .06, .075); q.location = P((0, 0, .235)); rendre(nom, 4)
def fuseau_contracte(): fuseau('fuseau_contracte', '#CB452E', True)
def fuseau_relache(): fuseau('fuseau_relache', '#A9C2DE', False)
def fuseau_repos(): fuseau('fuseau_repos', '#E9A898', False)
def etoile(nom, c, noy, bras, L=.42, r=.17, g=3):
    cadre(-24, -20, 48, 40); rd = random.Random(g); obs = [spheres('b', [(0, 0, 0, r)], None, sub=3)]
    for k in range(bras):
        a = 2 * math.pi * k / bras + rd.uniform(-.2, .2); l = L * rd.uniform(.85, 1.15); pts = [((.05 + l * i / 10) * math.cos(a + .25 * math.sin(i * .5 + k)), (.05 + l * i / 10) * .82 * math.sin(a + .25 * math.sin(i * .5 + k)), .04 * math.sin(i + k)) for i in range(11)]
        obs.append(tube('t', pts, lambda t: .07 * (1 - t) ** .8 + .014, n=9))
        for s in (-1, 1): p = pts[6]; obs.append(tube('u', [(p[0] + .16 * j / 5 * math.cos(a + s * .7), p[1] + .16 * j / 5 * math.sin(a + s * .7), p[2]) for j in range(6)], lambda t: .026 * (1 - t) + .01, n=7))
    fondre('c', obs, mat(c, .4, .5), .015, faces=22000, lisse=3); q = spheres('n', [(0, 0, 0, 1)], mat(noy, .4), sub=3); q.scale = (r * .55, .05, r * .55); q.location = P((0, 0, r * .92)); rendre(nom, 4)
def cajal(): etoile('cajal', '#5FAE5F', '#2F6B3A', 5)
def neurone_violet(): etoile('neurone_violet', '#9C82C9', '#4F3F7A', 6, g=5)
def neurone_jaune(): etoile('neurone_jaune', '#E3B53E', '#8C6A10', 6, g=7)
def neurone_bleu(): etoile('neurone_bleu', '#6FA8D6', '#2C4A7A', 6, g=9)
def bol(): cadre(-38, -20, 76, 40); rd = random.Random(1); bouboule('b', [(rd.uniform(-.55, .55), rd.uniform(-.13, .13), rd.uniform(-.1, .1), rd.uniform(.16, .25)) for _ in range(34)], mat('#D3AC45', .55, .2), voxel=.03, grain=.04, taille=.15, faces=16000); rendre('bol', 4)

TOUT = ['cellule_proximale', 'enterocyte', 'capillaire', 'chylifere', 'globule_rouge', 'globule_sombre', 'transporteurs', 'paroi_air_sang', 'cardio_sain', 'cardio_pale', 'cardio_mort', 'epithelium_sain', 'epithelium_atteint',
        'lymphocyte_violet', 'lymphocyte_bleu', 'dendritique', 'enzyme', 'gluten', 'gluten_modifie', 'anticorps', 'fuseau_contracte', 'fuseau_relache', 'fuseau_repos', 'cajal', 'neurone_violet', 'neurone_jaune', 'neurone_bleu', 'bol']
if __name__ == '__main__':
    SORT = sys.argv[1]; os.makedirs(SORT, exist_ok=True)
    for f in (sys.argv[2:] or TOUT): globals()[f]()
