"""Les dix kits vivants : un .glb par page, en pièces nommées que la page anime.

    python3 kits_vivants.py <dossier public/models> [kit ...]      (bpy, ou blender -b -P)

- remodelés ici : neurone, anticorps, CRISPR, PETase (enzyme), pompe et aquaporine
  de la membrane, récepteur de l'insuline, cellule hôte du virus ;
- repris du modèle d'origine : mitochondrie, chloroplaste, bactérie, virus,
  bicouche, insuline — soudés, lissés, séparés par matière.
Chaque pièce porte une couleur par sommet : les creux sont plus sombres.
Coordonnées écrites dans le repère de three.js (y en haut) ; P() convertit.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import atelier
from atelier import *

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
atelier.dossier(args[0], 'kits'); VOULUS = args[1:]

# ------------------------------------------------------------------ les kits

def axone(x): return (x, .22 * math.sin(x * .7), .12 * math.sin(x * .45 + 1))

def neurone():
    rd = random.Random(4); C = Vector((-5, 0, 0)); obs = [spheres('c', [(-5, 0, 0, 1.0), (-4.45, 0, 0, .72), (-5.35, .35, 0, .7), (-5.3, -.4, .1, .7)])]
    epines = []
    def branche(p, d, r, L, prof):
        pts = [p]; n = 14
        for i in range(n):
            d = (d + Vector((rd.uniform(-.16, .16), rd.uniform(-.16, .16), rd.uniform(-.16, .16)))).normalized(); pts.append(pts[-1] + d * L / n)
            if i % (3 if prof == 0 else 5) == 1:
                e = d.orthogonal(); e.rotate(__import__('mathutils').Quaternion(d, rd.uniform(0, 6.28))); q = pts[-1] + e.normalized() * (r * (1 - .5 * i / n) + .05); epines.append((q.x, q.y, q.z, .045))
        obs.append(tube('d', pts, lambda u: r * (1 - .5 * u) + .012, n=9))
        if prof < 2:
            for s in (-1, 1):
                q = Vector((d.x, d.y, d.z)) + Vector((rd.uniform(-.15, .15), s * rd.uniform(.35, .6), rd.uniform(-.5, .5))); branche(pts[-1], q.normalized(), r * .52, L * .66, prof + 1)
    for a in (75, 112, 150, 186, 222, 258, 292):
        d = Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), rd.uniform(-.45, .35))).normalized()
        branche(C + d * .6, d, .3, 1.75, 0)
    obs.append(tube('h', [axone(-4.3 + i * .09) for i in range(16)], lambda u: .5 * (1 - u) ** 1.6 + .15, n=14))
    corps = fondre('Corps', obs, mat('#C9B8EE', .42), .05, grain=.03, taille=.35, faces=34000, lisse=3)
    cut = spheres('cut', [(-4.95, .05, .98, .74)], sub=4)
    b = corps.modifiers.new('b', 'BOOLEAN'); b.object = cut; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; applique(corps); bpy.data.objects.remove(cut)
    for p in corps.data.polygons: p.use_smooth = True
    spheres('Epines', epines, mat('#B9A5E6', .5), sub=1)
    spheres('Noyau', [(-4.95, .05, .5, .44)], mat('#6B4FA8', .35), sub=4)
    spheres('Nucleole', [(-4.86, .13, .87, .12)], mat('#3D2A73', .35), sub=3)
    tube('Axone', [axone(-3.2 + i * .1) for i in range(79)], .13, mat('#B59FE4', .45), n=12)
    for k in range(7):
        x0 = -2.95 + k * 1.06; f = lambda u: .3 * min(1, (max(0, math.sin(math.pi * min(max(u, .0), 1)))) ** .28 + .42) if 0 < u < 1 else .15
        tube(f'Myeline_{k}', [axone(x0 + .93 * i / 26) for i in range(27)], f, mat('#F3DFA6', .5), n=20)
    bout = axone(4.6); T = []; B = []
    for a, L in ((58, 1.5), (30, 1.9), (3, 2.05), (-26, 1.85), (-55, 1.45)):
        q = [(bout[0] + L * u * math.cos(math.radians(a) * u ** .5), bout[1] + L * u * math.sin(math.radians(a) * u ** .5), bout[2] + .35 * u * math.sin(a)) for u in [i / 16 for i in range(17)]]
        T.append(tube('t', q, lambda u: .12 - .06 * u, n=9)); B.append((*q[-1], .24)); print('BOUTON', [round(c, 2) for c in q[-1]])
    fondre('Terminaisons', T, mat('#B59FE4', .45), .035, faces=9000, lisse=3)
    bouboule('Boutons', B, mat('#E8925A', .4), .05, grain=.03, taille=.2, faces=6000)

def mitochondrie():
    r = reprendre('mitochondrie'); oter(r, 'outer'); oter(r, 'innerm', 'Membrane_interne')
    coque('Coque__outer', 3.12, 1.42, 1.4, .1, mat('#E9A878', .45)); coque('Coque__innerm', 2.92, 1.24, 1.22, .09, mat('#D98A52', .45))
def chloroplaste():
    r = reprendre('chloroplaste'); oter(r, 'chlo')
    coque('Coque__chlo', 3.2, 1.36, 1.6, .09, mat('#A9CF8C', .45)); coque('Coque__interne', 3.06, 1.22, 1.46, .06, mat('#C4DFAC', .5))

def membrane():
    r = reprendre('membrane', sauf=('water',)); print('POMPE', boite(r['pump'][0]), 'AQP', boite(r['aqp'][0]))
    p = boite(r['pump'][0]); q = boite(r['aqp'][0])
    for k in ('pump', 'aqp'):
        for o in r[k]: bpy.data.objects.remove(o)
    px, pz = (p[0][0] + p[1][0]) / 2, (p[0][2] + p[1][2]) / 2; ax, az = (q[0][0] + q[1][0]) / 2, (q[0][2] + q[1][2]) / 2
    # pompe Na+/K+ : dix hélices dans la bicouche, trois lobes vers le cytosol (en bas), petite tête dehors
    h = [(px + .42 * math.cos(a), y, pz + .42 * math.sin(a), .27) for a in [k * .698 for k in range(9)] for y in (-1., -.6, -.2, .2, .6, 1.)]
    bouboule('Pompe', h + lobe((px - .45, -1.75, pz + .1), .62, 14, 3) + lobe((px + .5, -1.65, pz + .1), .58, 14, 5) + lobe((px, -2.15, pz), .55, 12, 7) + lobe((px, 1.35, pz), .5, 12, 9), mat('#5F86D1', .38), .07, grain=.05, taille=.3, faces=14000, lisse=4)
    # aquaporine : quatre canaux accolés, chacun percé
    obs = []
    for a in (45, 135, 225, 315):
        cx, cz = ax + .52 * math.cos(math.radians(a)), az + .52 * math.sin(math.radians(a))
        obs.append(spheres('a', [(cx + .29 * math.cos(t), y, cz + .29 * math.sin(t), .19) for t in [k * 1.0472 for k in range(6)] for y in (-1.15, -.75, -.35, .05, .45, .85, 1.2)]))
    fondre('Aquaporine', obs, mat('#7B5EA7', .4), .055, grain=.03, taille=.25, faces=14000, lisse=3)

def petase():
    r = reprendre('petase')
    e = [o for k in ('enzyme2', 'enzyme') if k in r for o in r[k]]
    fondre('Enzyme', e, mat('#8FCFB4', .42), .07, grain=.06, taille=.3, faces=26000, lisse=4)

def bacterie():
    r = reprendre('bacterie'); oter(r, 'wall'); oter(r, 'inner')
    coque('Coque__wall', 3.22, 1.4, 1.35, .11, mat('#E4C987', .5)); coque('Coque__inner', 3.02, 1.2, 1.15, .07, mat('#A8D8C8', .45))

def insuline():
    r = reprendre('insuline')
    for o in r['disulfide']:
        actif(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT')
        for i, q in enumerate(list(bpy.context.selected_objects)): q.name = f'Pont_{i}'; print('PONT', i, boite(q))
    # le récepteur : une protéine en creux, l'hormone vient se loger dedans
    rd = random.Random(8); l = []
    for i in range(26):
        a = math.pi * (1.02 + .96 * i / 25)
        for z in (-1.0, -.35, .35, 1.0): l.append((2.75 * math.cos(a) + rd.uniform(-.12, .12), 2.3 * math.sin(a) + rd.uniform(-.12, .12), z * 1.1, .62 * rd.uniform(.85, 1.15)))
    pied = [(s * .75, -2.9 - .4 * k, 0, .5 - .03 * k) for s in (-1, 1) for k in range(6)]
    o = bouboule('Recepteur', l + pied, mat('#7FA2D6', .42), .1, grain=.14, taille=.5, faces=20000, lisse=4)

def anticorps():
    L, H, G = mat('#C9B8EE', .4), mat('#5F86D1', .4), mat('#5FA79A', .5)
    def dom(c, g, d=(0, 1, 0)):
        d = Vector(d).normalized(); return [x for s in (-1, 1) for x in lobe(tuple(Vector(c) + d * .27 * s), .52, 13, g + s, petit=.4)]
    lourd, leger, boucles = [], [], []
    for s in (-1, 1):
        d = Vector((s * .72, .7, 0)).normalized(); n = Vector((-d.y * s, d.x * s, 0))
        base = Vector((s * .75, .55, 0))
        for k in range(2):
            c = base + d * (.75 + 1.42 * k)
            lourd.append(dom(c - n * .4, 10 + k * 3 + s, d)); leger.append(dom(c + n * .42, 30 + k * 3 + s, d))
        pt = base + d * (.75 + 1.42 + .82); boucles += [(*(pt + n * (.55 * j / 2) + Vector((0, 0, .28 * m))), .2) for j in (-2, -1, 0, 1, 2) for m in (-1, 1)]
        print('PARATOPE', s, [round(x, 2) for x in pt], [round(x, 2) for x in d])
    fondre('Bras_lourds', [spheres('x', [q for x in lourd for q in x])], H, .07, grain=.07, taille=.25, faces=20000, lisse=3)
    fondre('Bras_legers', [spheres('x', [q for x in leger for q in x])], L, .07, grain=.07, taille=.25, faces=20000, lisse=3)
    bouboule('Boucles', boucles, mat('#E2B23A', .4), .05, grain=.05, taille=.2, faces=5000, lisse=3)
    fc = [q for s in (-1, 1) for k in range(2) for q in dom((s * .5, -1.05 - 1.4 * k, 0), 50 + k * 3 + s)]
    bouboule('Fc', fc, mat('#4A6FB8', .4), .07, grain=.07, taille=.25, faces=16000, lisse=3)
    joindre('Charniere', [tube('c', [(s * (.16 + 1.12 * u ** 1.9), -.5 + 1.2 * u, .06 * math.sin(9 * u)) for u in [i / 14 for i in range(15)]], .11, H) for s in (-1, 1)])
    joindre('Ponts', [tube('p', [(-.24 - .1 * k, -.2 + .28 * k, .0), (.24 + .1 * k, -.2 + .28 * k, 0)], .055, mat('#E2B23A', .3)) for k in range(3)])
    joindre('Sucres', [spheres('g', [(s * .1, -1.45 - .2 * k, .42 + .06 * (k % 2), .13) for k in range(5)], G) for s in (-1, 1)])
    for s in (-1, 1):
        d = Vector((s * .72, .7, 0)).normalized(); base = Vector((s * .75, .55, 0)); c = base + d * 4.05
        bouboule(f'Antigene_{"G" if s < 0 else "D"}', lobe(tuple(c), .85, 20, 70 + s), mat('#E8925A', .42), .07, grain=.1, taille=.3, faces=9000, lisse=3)

def virus():
    r = reprendre('virus'); oter(r, 'envelope'); coque('Coque__envelope', 2.55, 2.55, 2.55, .16, mat('#EBC0A4', .45), gondole=.006)
    rd = random.Random(2); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=70, y_segments=40, size=1)
    for v in bm.verts: v.co.x *= 5.2; v.co.y *= 2.3
    o = objet('Hote', bm, mat('#F0C9A8', .5)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .55; applique(o)
    t = bpy.data.textures.new('h', 'CLOUDS'); t.noise_scale = .7
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = .28; applique(o)
    o.location = P((0, -5.0, 0)); bpy.context.view_layer.update(); actif(o); bpy.ops.object.transform_apply(location=True)
    for p in o.data.polygons: p.use_smooth = True
    l = []
    for x in (-3.6, -2.1, -.75, .75, 2.1, 3.6):
        for z in ((-.9, .7) if abs(x) > 1 else (.1,)):
            l += [(x, -4.9 + .16 * k, z, .12) for k in range(6)] + [(x + s * .2, -3.95 + .12 * k, z, .16) for s in (-1, 1) for k in range(3)]
    bouboule('Recepteurs', l, mat('#5F86D1', .4), .05, faces=14000, lisse=2)
    # anticorps posés sur les spicules : de petits Y tournés vers le virus
    obs = []
    for k in range(9):
        a = -math.pi * (.02 + k * .12); u = Vector((math.cos(a), math.sin(a), .12)); w = Vector((-u.y, u.x, 0)); q = u * 3.35
        obs.append(tube('y', [q, q + u * .55], .1))
        for s in (-1, 1): obs.append(tube('y', [q, q - u * .38 + w * .3 * s], .1))
    fondre('Anticorps', obs, mat('#2F8F6B', .4), .045, faces=9000, lisse=2)

def crispr():
    N, PAS, TW = 40, .3, math.radians(34.3); D, F = 9, 29; COUPE = F - 3; X0 = -N * PAS / 2
    BASE = {'A': '#5FA79A', 'T': '#E2B23A', 'G': '#7B5EA7', 'C': '#5F86D1', 'U': '#E2B23A'}; CP = {'A': 'T', 'T': 'A', 'G': 'C', 'C': 'G'}
    rd = random.Random(12); seq = [rd.choice('ACGT') for _ in range(N)]; seq[F:F + 3] = ['T', 'G', 'G']
    def pt(i, dec, r=1.): a = i * TW + dec; return Vector((X0 + i * PAS, r * math.cos(a), r * math.sin(a)))
    def ouv(i): return max(0., min(1., min(i - D + .5, F - i - .5) / 2.5))
    def libre(i):  # le brin non visé, écarté de la bulle vers l'avant
        o = ouv(i); a = pt(i, 2.4); b = Vector((X0 + i * PAS, -.15 + .25 * math.sin(i), 1.75)); return a.lerp(b, o)
    for cote, plage in (('gauche', range(0, COUPE)), ('droite', range(COUPE, N))):
        plage = list(plage); fin = lambda f, sub=5: [tuple(f(plage[0] + k / sub)) for k in range((len(plage) - 1) * sub + 1)]
        obs = [tube('a', fin(lambda i: pt(i, 0)), .13, mat('#E8E2D4', .5), n=9), tube('b', fin(libre), .13, mat('#A9B3BE', .5), n=9)]
        for i in plage:
            a, b = pt(i, 0, .88), libre(i); pam = F <= i < F + 3
            m1 = mat('#D4542A', .35) if pam else mat(BASE[CP[seq[i]]], .45); m2 = mat('#D4542A', .35) if pam else mat(BASE[seq[i]], .45)
            if ouv(i) > .05: obs += [tube('n', [a, a * 1 - Vector((0, a.y, a.z)) * .5], .075, m1, n=7), tube('n', [b, b + (Vector((b.x, 0, 0)) - b).normalized() * .42], .075, m2, n=7)]
            else: c = (a + b) / 2; obs += [tube('n', [a, c], .075, m1, n=7), tube('n', [c, b], .075, m2, n=7)]
        joindre('ADN_' + cote, obs)
    gd = [tuple(pt(D + k / 5, 2.4)) for k in range((F - D - 1) * 5 + 1)]
    q0 = Vector(gd[0]); epi = [tuple(q0 + Vector((-.9 * math.sin(u * 2.4), -2.3 * u, -1.1 * u))) for u in [k / 20 for k in range(20, 0, -1)]]
    obs = [tube('g', epi + gd, .14, mat('#E8783A', .4), n=9)]
    for i in range(D, F): a = pt(i, 2.4, .9); obs.append(tube('n', [a, (a.x, a.y * .42, a.z * .42)], .075, mat('#F0A06A', .45), n=7))
    joindre('Guide', obs)
    # Cas9 : deux lobes en gouttière autour de l'ADN, ouverts vers nous
    def goutt(a0, a1, x0, x1, R, g, r=.72):
        rd = random.Random(g); l = []; na = 5
        for i in range(int((x1 - x0) / .62) + 1):
            for j in range(na):
                a = math.radians(a0 + (a1 - a0) * j / (na - 1) + rd.uniform(-5, 5)); f = 1 + .22 * math.sin(i * 1.3 + g); l.append((x0 + i * .62, (R * f + .1) * math.cos(a), (R * f) * math.sin(a), r * rd.uniform(.8, 1.2)))
        return l
    bouboule('Lobe_REC', goutt(35, -80, -3.4, 2.1, 2.25, 3), mat('#A8DCC4', .42), .1, grain=.16, taille=.45, faces=24000, lisse=4)
    bouboule('Lobe_NUC', goutt(-105, -215, -2.4, 3.2, 2.2, 6), mat('#6F93DC', .42), .1, grain=.16, taille=.45, faces=24000, lisse=4)
    c = pt(COUPE - .5, 0); print('COUPE x', c.x)
    spheres('Ciseaux', [(c.x, c.y * 1.25, c.z * 1.25, .22), (c.x, -.1, 2.0, .22)], mat('#D4542A', .3), sub=3)

for k, f in dict(neurone=neurone, mitochondrie=mitochondrie, chloroplaste=chloroplaste, membrane=membrane, petase=petase, bacterie=bacterie, insuline=insuline, anticorps=anticorps, virus=virus, crispr=crispr).items():
    if VOULUS and k not in VOULUS: continue
    print('==', k); vide(); f(); sortir(k)
