"""CellKit — la plante entiere, en 3D, pour la page de garde : un lis.

Un lis (Lilium) et pas une plante composite : la premiere version melait une
fleur de monocotyledone (six tepales) a des feuilles petiolees a nervure
pennee et a une racine pivotante, deux traits de dicotyledone. Le lis est
coherent de bout en bout et c'est un materiel classique d'enseignement :
  - feuilles sessiles, lanceolees, a nervures paralleles, en spirale ;
  - un bulbe d'ecailles charnues (une tige courte) sous la terre ;
  - des racines adventives fasciculees nees du plateau du bulbe ;
  - six tepales, six etamines, un pistil a ovaire tricarpelle et stigmate
    trilobe ; l'anthere de lis est un modele d'etude de la meiose.

La plante etait un dessin SVG : une tige, deux taches vertes, une fleur en
ellipses. A cote d'un corps en volume, elle se lisait comme un pictogramme.
Celle-ci est construite comme une vraie plante a fleur, a la meme hauteur
que le corps (10 unites), et chaque piece porte le nom de sa region pour que
l'application sache ce que le curseur survole :

    Fleur_*    perianthe, etamines et pistil (ovaire, style, stigmate)
    Feuille_*  limbe arque et plie le long de la nervure, nervure en relief
    Tige       un seul tube qui s'affine, avec un leger S
    Racine_*   pivot et racines laterales, a nu sous une motte de terre
    Sol        la motte, decorative

Le pistil est au centre de la fleur, entoure des etamines : c'est lui que la
descente vise (le tissu sporogene y fait sa meiose).

Usage : python3 plant.py
Sortie : plant/plante.glb, plant/regions.json
"""

import json
import math
import os
import random
import sys

sys.argv = [sys.argv[0]]
import cellkit_blender as ck  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "plant")
os.makedirs(OUT, exist_ok=True)
rnd = random.Random(7)

SOL_Z = 2.0      # surface de la motte
TETE_Z = 9.0     # receptacle de la fleur

COL = {
    "petale": "#E27BA6", "petale_coeur": "#F4D7E2",
    "filet": "#F3E6C4", "anthere": "#B8612A",
    "ovaire": "#9DBF6A", "style": "#D5E6A2", "stigmate": "#E6CF5C",
    "sepale": "#6F9B4C", "tige": "#6E9A4E",
    "feuille": "#5D9044", "nervure": "#9CC27A",
    "racine": "#D8C3A0", "sol": "#6B4F3A", "bulbe": "#EEE2C4",
}


def mat(key, rough=0.55, sss=0.0):
    m = ck.material("pl_" + key, COL[key], rough=rough, sss=sss)
    m.use_backface_culling = False   # glTF : doubleSided
    return m


def hexrgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    a, b = (hexrgb(a) if isinstance(a, str) else a), (hexrgb(b) if isinstance(b, str) else b)
    return [x + (y - x) * t for x, y in zip(a, b)]


def ramp(stops, t):
    """Degrade sur une liste de (position, couleur)."""
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            return mix(c0, c1, (t - t0) / max(t1 - t0, 1e-6))
    return hexrgb(stops[-1][1]) if isinstance(stops[-1][1], str) else stops[-1][1]


def mat_vc(key, rough=0.55, sss=0.0):
    """Materiau dont la couleur vient des sommets (degrades, macules)."""
    name = "pl_vc_" + key
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = ck.material(name, "#FFFFFF", rough=rough, sss=sss)
    nt = m.node_tree
    p = nt.nodes.get("Principled BSDF")
    ca = nt.nodes.new("ShaderNodeVertexColor")
    ca.layer_name = "Col"
    nt.links.new(ca.outputs["Color"], p.inputs["Base Color"])
    m.use_backface_culling = False
    return m


def lin(c):
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def objet(coll, nom, verts, faces, key, cols=None, **kw):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    for f in me.polygons:
        f.use_smooth = True
    if cols is not None and len(cols) == len(me.vertices):
        attr = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        for i, c in enumerate(cols):
            attr.data[i].color = lin(c) + [1.0]
        me.color_attributes.active_color = attr
        me.materials.append(mat_vc(key, **kw))
    else:
        me.materials.append(mat(key, **kw))
    ob = bpy.data.objects.new(nom, me)
    coll.objects.link(ob)
    return ob


# --------------------------------------------------------------- primitives --

def tube(coll, nom, pts, rayons, key, cotes=10, bouts=True, colfn=None, **kw):
    """Tube le long d'une polyligne, repere transporte (pas de vrille)."""
    pts = [Vector(p) for p in pts]
    n = len(pts)
    tang = []
    for i in range(n):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, n - 1)]
        tang.append((b - a).normalized())
    ref = Vector((0, 0, 1)) if abs(tang[0].z) < 0.9 else Vector((1, 0, 0))
    nrm = tang[0].cross(ref).normalized()
    verts, faces, cols = [], [], []
    for i in range(n):
        if i:
            # transport parallele de la normale
            nrm = (nrm - tang[i] * nrm.dot(tang[i])).normalized()
        bi = tang[i].cross(nrm)
        r = rayons[i]
        for k in range(cotes):
            t = 2 * math.pi * k / cotes
            verts.append(pts[i] + (nrm * math.cos(t) + bi * math.sin(t)) * r)
            if colfn:
                cols.append(colfn(i / max(n - 1, 1), k / cotes))
    for i in range(n - 1):
        for k in range(cotes):
            a = i * cotes + k
            b = i * cotes + (k + 1) % cotes
            faces.append((a, b, b + cotes, a + cotes))
    if bouts:
        for i, sens in ((0, -1), (n - 1, 1)):
            c = len(verts)
            verts.append(pts[i] + tang[i] * rayons[i] * 0.6 * sens)
            if colfn:
                cols.append(colfn(i / max(n - 1, 1), 0.0))
            for k in range(cotes):
                a = i * cotes + k
                b = i * cotes + (k + 1) % cotes
                faces.append((a, b, c) if sens > 0 else (b, a, c))
    return objet(coll, nom, verts, faces, key, cols=cols if colfn else None, **kw)


def ellipsoide(coll, nom, centre, r, key, seg=18, anneaux=12, rot=None, colfn=None, **kw):
    verts, faces, cols = [], [], []
    R = rot or Matrix.Identity(3)
    for i in range(anneaux + 1):
        ph = math.pi * i / anneaux
        for j in range(seg):
            th = 2 * math.pi * j / seg
            v = Vector((r[0] * math.sin(ph) * math.cos(th),
                        r[1] * math.sin(ph) * math.sin(th),
                        r[2] * math.cos(ph)))
            verts.append(Vector(centre) + R @ v)
            if colfn:
                cols.append(colfn(i / anneaux, j / seg))
    for i in range(anneaux):
        for j in range(seg):
            a = i * seg + j
            b = i * seg + (j + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    return objet(coll, nom, verts, faces, key, cols=cols if colfn else None, **kw)


def lame(coll, nom, longueur, largeur, profil, forme, base, cadre, key,
         nu=26, nv=12, colfn=None, **kw):
    """Surface mince (feuille, petale) : profil(u) donne la demi-largeur,
    forme(u, v) le decalage hors plan. cadre = (axe, cote, normale)."""
    ax, co, no = cadre
    verts, faces, cols = [], [], []
    for i in range(nu + 1):
        u = i / nu
        w = largeur * profil(u)
        for j in range(nv + 1):
            v = -1 + 2 * j / nv
            off = forme(u, v)
            verts.append(Vector(base) + ax * (u * longueur) + co * (v * w) + no * off)
            if colfn:
                cols.append(colfn(u, v, i, j))
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j
            faces.append((a, a + 1, a + nv + 2, a + nv + 1))
    return objet(coll, nom, verts, faces, key, cols=cols if colfn else None, **kw)


def repere(azimut, elevation):
    """Axe partant de la tige, cote horizontal, normale vers le haut."""
    ax = Vector((math.cos(azimut) * math.cos(elevation),
                 math.sin(azimut) * math.cos(elevation),
                 math.sin(elevation)))
    co = Vector((-math.sin(azimut), math.cos(azimut), 0))
    no = ax.cross(co).normalized() * -1
    if no.z < 0:
        no = -no
    return ax, co, no


# ------------------------------------------------------------------- tige --

def axe_tige(z):
    """Position de la tige a la hauteur z : un S discret."""
    t = (z - SOL_Z) / (TETE_Z - SOL_Z)
    return Vector((0.18 * math.sin(t * math.pi * 1.2), 0.1 * math.sin(t * math.pi * 2.1), z))


def tige(coll):
    zs = [SOL_Z - 0.6 + i * (TETE_Z - SOL_Z + 0.6) / 40 for i in range(41)]
    pts = [axe_tige(z) for z in zs]
    ray = [0.16 - 0.07 * (i / 40) for i in range(41)]
    def coul(t, k):
        c = ramp([(0, "#6B4A3A"), (0.08, "#5E7F3E"), (0.5, "#6E9A4E"), (1, "#7FA85A")], t)
        # fines stries longitudinales, comme une tige de lis
        return [x * (0.94 + 0.06 * math.cos(k * 2 * math.pi * 7)) for x in c]
    tube(coll, "Tige", pts, ray, "tige", cotes=14, colfn=coul)


# ---------------------------------------------------------------- feuilles --

def feuilles(c):
    """Feuilles de lis : sessiles, lanceolees, nervures paralleles, inserees
    en spirale (angle d'or) le long de la tige."""
    n_f = 16
    for n in range(n_f):
        t = n / (n_f - 1)
        z = SOL_Z + 0.5 + t * (TETE_Z - SOL_Z - 1.6)
        az = n * math.radians(137.5)
        el = 0.35 + 0.55 * t
        L = 2.1 - 1.0 * t
        W = 0.38 - 0.16 * t
        base = axe_tige(z)
        cadre = repere(az, el)
        retombe = 0.6

        def profil(u):
            return (math.sin(math.pi * u ** 0.7) ** 0.9) * (1 - 0.5 * u) + 0.015

        def forme(u, v, L=L, W=W, retombe=retombe):
            return -retombe * (u ** 1.7) * L * 0.42 + 0.25 * W * abs(v) ** 1.6

        def coulf(u, v, i, j):
            c = ramp([(0, "#9BBF6A"), (0.25, "#5E9244"), (1, "#3F7432")], u)
            # nervures paralleles legerement plus claires, marge plus claire
            vein = max(0.0, 1 - abs(((v + 1) * 2.5) % 1 - 0.5) * 8)
            c = mix(c, "#A9CC86", 0.25 * vein + 0.25 * max(0.0, abs(v) - 0.85) / 0.15)
            return c
        lame(c, "Feuille_%d" % n, L, W, profil, forme, base, cadre, "feuille", sss=0.15,
             nu=30, nv=14, colfn=coulf)
        ax, co, no = cadre
        # nervures paralleles : elles convergent a la pointe
        for v0 in (-0.6, -0.3, 0.0, 0.3, 0.6):
            pts = [base + ax * (u / 14 * L) + co * (v0 * W * profil(u / 14)) + no * (forme(u / 14, v0) + 0.01)
                   for u in range(15)]
            tube(c, "Feuille_%d_nervure_%d" % (n, int((v0 + 1) * 10)), pts,
                 [0.012 if v0 else 0.02] * 15, "nervure", cotes=5)


# ------------------------------------------------------------------- fleur --

def fleur(c):
    centre = axe_tige(TETE_Z)
    ellipsoide(c, "Fleur_receptacle", centre + Vector((0, 0, 0.05)),
               (0.22, 0.22, 0.16), "sepale")
    # sepales verts sous la corolle
    for k in range(5):
        az = 2 * math.pi * k / 5 + 0.3
        lame(c, "Fleur_sepale_%d" % k, 0.55, 0.14,
             lambda u: math.sin(math.pi * u) ** 0.7 + 0.02,
             lambda u, v: 0.05 * v * v - 0.15 * u * u,
             centre, repere(az, -0.35), "sepale", nu=10, nv=6)

    def tepale(u, v, i, j):
        """Gorge vert-jaune, coeur blanc, rose vers la pointe, macules
        pourpres sur la moitie basse : la livree d'un lis oriental."""
        c = ramp([(0, "#C9D98A"), (0.12, "#F2EBC8"), (0.32, "#F7D6E3"), (0.6, "#E27BA6"), (1, "#C4507F")], u)
        # nervure mediane plus claire (sillon nectarifere)
        c = mix(c, "#FBF3E6", 0.55 * max(0.0, 1 - abs(v) * 7) * (1 - u))
        # macules : un semis regulier mais decale, sur 15-55 % de la longueur
        if 0.14 < u < 0.56 and abs(v) < 0.75:
            h = math.sin(i * 12.9898 + j * 78.233 + k_tep[0] * 3.1) * 43758.5453
            if (h - math.floor(h)) < 0.11:
                c = mix(c, "#8A1F4C", 0.85)
        return c
    k_tep = [0]

    # six tepales en deux verticilles, creuses et recourbes a la pointe
    for k in range(6):
        k_tep[0] = k
        az = 2 * math.pi * k / 6 + (0.0 if k % 2 == 0 else 0.0)
        interne = k % 2
        el = 0.72 if interne else 0.55
        L = 2.1 if interne else 2.3
        W = 0.62 if interne else 0.52
        lame(c, "Fleur_petale_%d" % k, L, W,
             lambda u: (math.sin(math.pi * u ** 0.62) ** 0.85) * (0.3 + 0.7 * u ** 0.4) + 0.004,
             lambda u, v, W=W, L=L: 0.45 * W * v * v * (1.1 - u) - 0.9 * max(u - 0.4, 0) ** 2 * L
             + 0.04 * math.sin(v * 3.1) * u,
             centre + Vector((0, 0, 0.12 + 0.03 * interne)), repere(az + 0.08 * interne, el),
             "petale", nu=56, nv=22, sss=0.3, rough=0.45, colfn=tepale)

    # etamines : filet arque, anthere oblongue
    for k in range(6):
        az = 2 * math.pi * (k + 0.5) / 6
        d = Vector((math.cos(az), math.sin(az), 0))
        pts = [centre + Vector((0, 0, 0.15)) + d * (0.08 + 0.32 * t ** 1.4) + Vector((0, 0, 1.1 * t))
               for t in [i / 10 for i in range(11)]]
        tube(c, "Fleur_etamine_%d" % k, pts, [0.022] * 11, "filet", cotes=6)
        tip = pts[-1]
        rot = Matrix.Rotation(az, 3, "Z") @ Matrix.Rotation(math.pi / 2, 3, "Y")
        ellipsoide(c, "Fleur_etamine_%d_anthere" % k, tip + Vector((0, 0, 0.02)),
                   (0.06, 0.05, 0.15), "anthere", seg=10, anneaux=8, rot=rot)

    # pistil : ovaire, style, stigmate trilobe
    ellipsoide(c, "Fleur_pistil_ovaire", centre + Vector((0, 0, 0.42)),
               (0.17, 0.17, 0.3), "ovaire")
    sty = [centre + Vector((0.02 * math.sin(t * 3), 0, 0.68 + 1.05 * t)) for t in [i / 10 for i in range(11)]]
    tube(c, "Fleur_pistil_style", sty, [0.05 - 0.015 * i / 10 for i in range(11)], "style", cotes=8)
    top = sty[-1]
    for k in range(3):
        az = 2 * math.pi * k / 3
        ellipsoide(c, "Fleur_pistil_stigmate_%d" % k,
                   top + Vector((math.cos(az) * 0.06, math.sin(az) * 0.06, 0.03)),
                   (0.07, 0.07, 0.05), "stigmate", seg=10, anneaux=8)


# ------------------------------------------------------------------ racines --

def racine(c, nom, depart, direction, L, r0, n=18, sinueux=0.18):
    pts, d = [Vector(depart)], Vector(direction).normalized()
    pas = L / n
    for i in range(n):
        d = (d + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.6, 0.2))) * sinueux).normalized()
        if d.z > -0.15:
            d.z -= 0.25
            d.normalize()
        pts.append(pts[-1] + d * pas)
    ray = [r0 * (1 - i / (n + 1)) ** 1.2 + 0.006 for i in range(n + 1)]
    tube(c, nom, pts, ray, "racine", cotes=7, sss=0.1,
         colfn=lambda t, k: ramp([(0, "#CDB48E"), (0.7, "#E4D3B2"), (1, "#F2E8D2")], t))
    return pts, ray


def bulbe(c):
    """Le bulbe : un plateau (tige tres courte) porteur d'ecailles charnues
    imbriquees. C'est une tige, d'ou son nom de region."""
    z0 = SOL_Z - 0.75
    ellipsoide(c, "Tige_bulbe_plateau", (0, 0, z0 - 0.35), (0.42, 0.42, 0.14), "racine")
    for ring, (n, r, h) in enumerate(((9, 0.55, 0.62), (7, 0.38, 0.6), (5, 0.2, 0.55))):
        for k in range(n):
            az = 2 * math.pi * k / n + ring * 0.35
            d = Vector((math.cos(az), math.sin(az), 0))
            rot = Matrix.Rotation(az, 3, "Z") @ Matrix.Rotation(-0.25 + ring * 0.1, 3, "Y")
            ellipsoide(c, "Tige_bulbe_ecaille_%d_%d" % (ring, k), Vector((0, 0, z0)) + d * r,
                       (0.2, 0.28, h), "bulbe", seg=12, anneaux=10, rot=rot, sss=0.3,
                       colfn=lambda a, b: ramp([(0, "#D9A07A"), (0.25, "#EAD3A6"), (0.7, "#F3EAD3"), (1, "#E9DDBB")], a))


def racines(c):
    """Racines adventives fasciculees : nees du plateau, de calibre voisin."""
    z0 = SOL_Z - 1.15
    for m in range(16):
        az = 2 * math.pi * m / 16 + rnd.uniform(-0.15, 0.15)
        dirc = Vector((math.cos(az) * 0.7, math.sin(az) * 0.7, -1))
        depart = Vector((math.cos(az) * 0.25, math.sin(az) * 0.25, z0))
        pts, ray = racine(c, "Racine_%d" % m, depart, dirc, rnd.uniform(1.2, 1.9), 0.045, n=14, sinueux=0.2)
        if m % 2 == 0:
            j = 7
            az2 = az + rnd.uniform(-0.8, 0.8)
            racine(c, "Racine_%d_ramif" % m, pts[j], (math.cos(az2), math.sin(az2), -0.5), 0.45,
                   ray[j] * 0.6, n=6, sinueux=0.3)


def sol(c):
    """Un sol en coupe, translucide : on voit le bulbe et les racines."""
    seg, R = 48, 1.6
    verts, faces = [], []
    for j in range(seg):
        th = 2 * math.pi * j / seg
        verts.append(Vector((R * math.cos(th), R * math.sin(th), SOL_Z)))
    verts.append(Vector((0, 0, SOL_Z)))
    for j in range(seg):
        faces.append((j, (j + 1) % seg, seg))
    me = bpy.data.meshes.new("Sol")
    me.from_pydata([tuple(v) for v in verts], [], faces)
    m = ck.material("pl_sol_coupe", COL["sol"], rough=0.95, alpha=0.35)
    m.use_backface_culling = False
    me.materials.append(m)
    ob = bpy.data.objects.new("Sol", me)
    c.objects.link(ob)


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ck.setup_world()
    coll = ck.new_coll("plante")
    tige(coll)
    feuilles(coll)
    fleur(coll)
    bulbe(coll)
    racines(coll)
    sol(coll)
    ck.export_glb(os.path.join(OUT, "plante.glb"), coll)
    regions = {
        "Fleur": [round(v, 3) for v in (axe_tige(TETE_Z).x, TETE_Z + 0.9, -axe_tige(TETE_Z).y)],
        "Feuille": [0.9, 4.6, -0.3],
        "Tige": [round(axe_tige(6.2).x, 3), 6.2, round(-axe_tige(6.2).y, 3)],
        "Racine": [0.0, 0.4, 0.0],
        "note": "Repere three.js (Y vers le haut). Hauteur totale ~10, comme le corps.",
    }
    with open(os.path.join(OUT, "regions.json"), "w", encoding="utf-8") as f:
        json.dump(regions, f, ensure_ascii=False, indent=2)
    print("EXPORT plante.glb", len(coll.all_objects), "objets")
