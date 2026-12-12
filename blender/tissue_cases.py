#!/usr/bin/env python3
"""Un jeu de pièces 3D par tissu réel.

`tissue_parts.py` modélisait un épithélium générique et un tissu excitable
générique. Or les pages comparent maintenant des tissus nommés, et leur
intérêt tient justement à ce qu'ils ne se ressemblent pas : un intestin est
une assise de cellules hautes à bordure en brosse, une peau est un empilement
coiffé de cellules mortes, une barrière cérébrale est une seule couche très
plate ceinturée en continu. Les dessiner pareil effacerait ce que la page
cherche à montrer.

    python3 -I tissue_cases.py             # les sept scènes
    python3 -I tissue_cases.py peau 96     # une seule, avec plus d'échantillons

Sorties dans tissue_cases/ : un .glb par pièce, un PNG par scène.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (doit précéder bmesh)
from mathutils import Matrix, Vector  # noqa: E402

import cellkit_blender as ck  # noqa: E402
from cellkit_blender import PAL, Builder, material, new_coll, setup_world  # noqa: E402

PAL.update({
    "apical": "#9EC4D8", "basal": "#D9C48E", "lamina": "#A8761F",
    "tight": "#D4542A", "adher": "#4F3F7A", "gapj": "#1F5C4A",
    "corne": "#D9CDB6", "astro": "#8FB3C2", "pericyte": "#B79BE8",
    "alive": "#CFE3D8", "hypoxic": "#F0D9A8", "necrotic": "#3B3B3B",
    "matrix": "#E6E1D2", "myo": "#E8A882", "disc": "#C0392B",
    "neuron": "#C9BEE4", "smooth": "#D9BFA8",
    "mucin": "#E6E0F0", "kerato": "#4E3F63", "stria": "#CF8F72",
    "synapse": "#D4542A", "axon": "#9F93C9",
})

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tissue_cases")


def box(b, center, size, key, **kw):
    import bmesh
    m = Matrix.Translation(center) @ Matrix.Diagonal((*size, 1))
    res = bmesh.ops.create_cube(b.bm, size=1.0, matrix=m)
    idx = b._idx(key, **kw)
    for v in res["verts"]:
        for f in v.link_faces:
            f.material_index = idx


def hemi(b, radius, key, arc=math.pi, seg=46, center=(0, 0, 0), **kw):
    rings, verts = [], []
    for i in range(seg + 1):
        t = -math.pi / 2 + math.pi * i / seg
        ring = []
        for j in range(seg + 1):
            p = arc * j / seg
            ring.append(b.bm.verts.new(Vector((
                radius * math.cos(t) * math.cos(p),
                radius * math.cos(t) * math.sin(p),
                radius * math.sin(t))) + Vector(center)))
        rings.append(ring)
        verts += ring
    m = material("ck_" + key, PAL[key], **kw)
    if m not in b.mats:
        b.mats.append(m)
    idx = b.mats.index(m)
    for i in range(seg):
        a, c = rings[i], rings[i + 1]
        for j in range(len(a) - 1):
            f = b.bm.faces.new((a[j], a[j + 1], c[j + 1], c[j]))
            f.material_index = idx
            f.smooth = True



def half_tube(b, r, z0, z1, key, seg=48, arc=math.pi, phase=0.0, **kw):
    """Une demi-paroi cylindrique, le long de l'axe X. Sert à couper un
    vaisseau en long pour qu'on voie la lumière."""
    rings, verts = [], []
    for i in range(2):
        x = z0 if i == 0 else z1
        ring = []
        for j in range(seg + 1):
            t = phase + arc * j / seg
            ring.append(b.bm.verts.new(Vector((x, r * math.cos(t), r * math.sin(t)))))
        rings.append(ring)
        verts += ring
    m = material("ck_" + key, PAL[key], **kw)
    if m not in b.mats:
        b.mats.append(m)
    idx = b.mats.index(m)
    a, c = rings[0], rings[1]
    for j in range(seg):
        f = b.bm.faces.new((a[j], a[j + 1], c[j + 1], c[j]))
        f.material_index = idx
        f.smooth = True


# ============================================================ épithéliums
N = 6


def ep_frame(w, h):
    """Abscisses des cellules et des interfaces, pour une largeur de cellule."""
    pitch = w + 0.6
    row = N * pitch
    return (lambda i: -row / 2 + i * pitch + pitch / 2,
            lambda i: -row / 2 + (i + 1) * pitch - 0.3, row, pitch)


def intestin(colls):
    """Assise unique de cellules hautes, bordure en brosse dense.

    Conforme aux coupes de référence : noyau basal, complexe de jonction
    apical (zonula occludens puis zonula adherens juste dessous, desmosomes
    plus bas), microvillosités de 1 à 2 µm pour une cellule de 20 à 30 µm,
    et une cellule caliciforme à mucus parmi les entérocytes."""
    W, H = 12.0, 24.0
    cx, sx, row, pitch = ep_frame(W, H)
    rng = random.Random(3)
    GOBLET = 3

    b = Builder("Cellules")
    for i in range(N):
        b.cyl((cx(i), 0, 0), (cx(i), 0, H), W / 2, "cytosol", seg=8, alpha=0.4, rough=0.3)
        if i == GOBLET:
            # Cellule caliciforme : noyau écrasé à la base, calice de mucus.
            b.sphere((cx(i), 0, H * 0.18), 2.8, "nucleus", seg=18, scale=(1.2, 1.2, 0.55))
            for _ in range(26):
                b.sphere((cx(i) + rng.uniform(-3.2, 3.2), rng.uniform(-3.2, 3.2),
                          H * rng.uniform(0.55, 0.92)), rng.uniform(1.0, 1.6), "mucin", seg=10)
            continue
        b.sphere((cx(i), 0, H * 0.3), 3.2, "nucleus", seg=18)
        for k in range(4):
            b.sphere((cx(i) + rng.uniform(-3, 3), rng.uniform(-2, 2), H * (0.55 + 0.1 * k)),
                     1.0, "mito", seg=10, scale=(1.8, 0.8, 0.8))
    b.build(colls["cells"])

    # La bordure en brosse : 1 à 2 µm de haut, quelques milliers par cellule
    # (on en dessine une fraction). La cellule caliciforme en a très peu.
    b = Builder("Brosse")
    for i in range(N):
        n = 30 if i == GOBLET else 170
        for _ in range(n):
            a, r = rng.uniform(0, 2 * math.pi), rng.uniform(0, W / 2 * 0.86)
            x, y = cx(i) + r * math.cos(a), r * math.sin(a)
            b.cyl((x, y, H), (x, y, H + rng.uniform(1.5, 2.2)), 0.14, "apical", seg=5)
    b.build(colls["brush"])

    b = Builder("JonctionsSerrees")
    for i in range(N - 1):
        b.cyl((sx(i), -W / 2 * 0.86, H - 1.0), (sx(i), W / 2 * 0.86, H - 1.0), 0.5, "tight", seg=10)
    b.build(colls["tight"])

    # Zonula adherens collée sous le joint serré, desmosomes plus bas.
    b = Builder("JonctionsAdherentes")
    for i in range(N - 1):
        b.cyl((sx(i), -W / 2 * 0.8, H - 2.4), (sx(i), W / 2 * 0.8, H - 2.4), 0.4, "adher", seg=8)
        for y in (-2.5, 2.5):
            b.sphere((sx(i), y, H * 0.5), 0.7, "adher", seg=8, scale=(0.6, 1.4, 1.0))
    b.build(colls["adher"])

    b = Builder("JonctionsCommunicantes")
    for i in range(N - 1):
        for y in (-2.4, 0, 2.4):
            b.cyl((sx(i) - 0.7, y, H * 0.18), (sx(i) + 0.7, y, H * 0.18), 0.62, "gapj", seg=12)
    b.build(colls["gap"])

    b = Builder("LameBasale")
    box(b, (0, 0, -1.4), (row * 1.03, W * 1.15, 1.1), "lamina")
    b.build(colls["lamina"])
    return (0.24, -1, 0.3)


def peau(colls):
    """Épiderme fin : basale, épineuse, granuleuse, cornée.

    Références (histologie Leeds, StatPearls) : une assise basale cubique à
    cylindrique qui se divise ; une épineuse de 8 à 10 assises (on en montre
    trois) cousue de desmosomes ; une granuleuse de 3 à 5 assises (deux ici)
    aplaties, chargées de grains de kératohyaline, seule assise à joints
    serrés ; une cornée de cellules mortes sans noyau, empilées à plat."""
    W = 13.0
    cx, sx, row, pitch = ep_frame(W, 0)
    rng = random.Random(7)

    # (hauteur, assise) : chaque assise est plus plate que celle du dessous.
    layers = [(7.0, "basale"), (5.4, "epineuse"), (4.8, "epineuse"), (4.2, "epineuse"),
              (3.0, "granuleuse"), (2.4, "granuleuse")]
    zs, z = [], 0.0
    for h, name in layers:
        zs.append((z, h, name))
        z += h + 0.4

    b = Builder("Cellules")
    for li, (z0, h, name) in enumerate(zs):
        widen = 0.46 + li * 0.024
        off = (pitch / 2) * (li % 2) * 0.5      # assises décalées, comme un mur
        for i in range(N):
            x = cx(i) + off
            b.cyl((x, 0, z0), (x, 0, z0 + h), W * widen, "cytosol",
                  seg=10 if name != "granuleuse" else 6, alpha=0.4, rough=0.3)
            b.sphere((x, 0, z0 + h / 2), max(0.8, 2.3 - li * 0.28), "nucleus",
                     seg=14, scale=(1.0, 1.0, max(0.35, 1.0 - li * 0.14)))
            if name == "granuleuse":
                for _ in range(7):
                    b.sphere((x + rng.uniform(-4.5, 4.5), rng.uniform(-4, 4), z0 + h * rng.uniform(0.3, 0.7)),
                             rng.uniform(0.35, 0.6), "kerato", seg=8)
    b.build(colls["cells"])

    # La couche cornée : des plaques mortes, sans noyau, empilées à plat.
    b = Builder("CoucheCornee")
    for k in range(8):
        box(b, (rng.uniform(-1, 1), 0, z + 0.4 + k * 0.62), (row * (0.99 + k * 0.004), W * 1.02, 0.45), "corne")
    b.build(colls["corne"])

    # Les desmosomes sont partout dans l'épaisseur : la peau est tirée partout.
    b = Builder("Desmosomes")
    for li, (z0, h, name) in enumerate(zs):
        off = (pitch / 2) * (li % 2) * 0.5
        for i in range(N - 1):
            for yy in (-2.6, 0, 2.6):
                b.cyl((sx(i) + off - 0.8, yy, z0 + h / 2), (sx(i) + off + 0.8, yy, z0 + h / 2),
                      0.45, "adher", seg=8)
    b.build(colls["adher"])

    # Le joint serré n'est que dans la granuleuse.
    gz0, gh, _ = zs[-2]
    gz = gz0 + gh / 2
    b = Builder("JonctionsSerrees")
    for i in range(N - 1):
        b.cyl((sx(i), -W / 2 * 0.6, gz), (sx(i), W / 2 * 0.6, gz), 0.5, "tight", seg=10)
    b.build(colls["tight"])

    b = Builder("JonctionsCommunicantes")
    for i in range(N - 1):
        b.cyl((sx(i) - 0.7, 0, zs[1][0] + 2), (sx(i) + 0.7, 0, zs[1][0] + 2), 0.55, "gapj", seg=10)
    b.build(colls["gap"])

    # Les hémidesmosomes clouent l'épiderme au derme.
    b = Builder("Hemidesmosomes")
    box(b, (0, 0, -1.2), (row * 1.03, W * 1.1, 1.0), "lamina")
    for i in range(N):
        for yy in (-3, 0, 3):
            b.cyl((cx(i), yy, -0.6), (cx(i), yy, 0.6), 0.4, "lamina", seg=6)
    b.build(colls["lamina"])
    return (0.2, -1, 0.26)


def cerveau(colls):
    """Un capillaire coupé en long. L'endothélium cérébral n'est pas un
    revêtement posé à plat : c'est un tube, et sa paroi est si mince qu'une
    feuille vue de côté ne montrerait rien. Quatre cellules se succèdent le
    long du vaisseau, soudées par une ceinture continue, entourées des pieds
    astrocytaires et d'un péricyte."""
    R_OUT, R_IN = 9.0, 7.0
    L = 96.0
    NC = 4
    seg_len = L / NC
    rng = random.Random(13)

    b = Builder("Paroi")
    half_tube(b, R_OUT, -L / 2, L / 2, "cytosol", phase=math.pi / 2, alpha=0.45, rough=0.3)
    half_tube(b, R_IN, -L / 2, L / 2, "cytosol", phase=math.pi / 2, alpha=0.3, rough=0.25)
    for i in range(NC):
        x = -L / 2 + seg_len * (i + 0.5)
        b.sphere((x, -(R_IN + 1.0), 0), 2.0, "nucleus", seg=16, scale=(1.8, 0.5, 1.4))
        for k in range(4):
            b.sphere((x + rng.uniform(-8, 8), -(R_IN + 0.9), rng.uniform(-3, 3)),
                     0.75, "mito", seg=8, scale=(2.0, 0.5, 0.8))
    b.build(colls["cells"])

    # La ceinture serrée : un anneau complet à chaque frontière de cellule.
    # C'est sa continuité qui fait la barrière — pas sa quantité.
    b = Builder("CeintureSerree")
    for i in range(1, NC):
        x = -L / 2 + seg_len * i
        b.torus((x, 0, 0), (R_OUT + R_IN) / 2, 0.55, "tight",
                rot=Matrix.Rotation(math.radians(90), 3, "Y"), seg=40, rseg=8)
    b.build(colls["tight"])

    b = Builder("JonctionsAdherentes")
    for i in range(1, NC):
        x = -L / 2 + seg_len * i + 1.6
        b.torus((x, 0, 0), (R_OUT + R_IN) / 2, 0.34, "adher",
                rot=Matrix.Rotation(math.radians(90), 3, "Y"), seg=36, rseg=6)
    b.build(colls["adher"])

    # Les pieds astrocytaires enveloppent le vaisseau ; ce sont eux qui
    # demandent à l'endothélium de rester serré.
    b = Builder("PiedsAstrocytaires")
    for i in range(7):
        x = -L / 2 + 7 + i * (L - 14) / 6
        for t in (0.58, 1.42):
            th = math.pi * t
            b.sphere((x, (R_OUT + 1.6) * math.cos(th), (R_OUT + 1.6) * math.sin(th)),
                     3.4, "astro", seg=14, scale=(1.5, 0.5, 0.5),
                     rot=Matrix.Rotation(th, 3, "X"))
    b.build(colls["gap"])

    b = Builder("LameBasale")
    half_tube(b, R_OUT + 0.7, -L / 2, L / 2, "lamina", phase=math.pi / 2, alpha=0.5)
    b.sphere((-14, -(R_OUT + 2.8) * 0.9, -(R_OUT + 2.8) * 0.42), 3.0, "pericyte",
             seg=16, scale=(3.2, 0.5, 0.55))
    b.build(colls["lamina"])
    return (0.26, -1, 0.42)


EPITHELIA = {"intestin": intestin, "peau": peau, "cerveau": cerveau}
EP_PARTS = ["cells", "tight", "adher", "gap", "lamina", "brush", "corne"]


# ======================================================= tissus excitables
def coeur(colls):
    """Cardiomyocytes : cylindres de ~100 µm sur 10 à 25, noyau central,
    stries transversales au pas du sarcomère (~2 µm), ramifiés, soudés bout à
    bout par des disques intercalaires qui portent jonctions communicantes
    (connexine 43), desmosomes et fascia adherens."""
    b = Builder("Cellules")
    L, R = 34.0, 5.0
    rows = [(-9.0, 0), (0.0, 1), (9.0, 0)]
    a = L / 2
    for y, off in rows:
        for i in range(3):
            x = -L * 1.05 + i * (L + 2.0) + off * (L / 2)
            b.sphere((x, y, 0), R, "myo", seg=22, scale=(L / (2 * R), 1.0, 0.8),
                     alpha=0.5, rough=0.3)
            b.sphere((x, y, 0), 2.2, "nucleus", seg=14, scale=(1.6, 1, 1))
            # Stries : une bande sombre tous les 2 µm (pas du sarcomère).
            u = -a + 2.0
            while u < a - 1.5:
                r = R * math.sqrt(max(0.0, 1 - (u / a) ** 2)) * 1.0
                if r > 1.2:
                    b.torus((x + u, y, 0), r, 0.09, "stria",
                            rot=Matrix.Rotation(math.radians(90), 3, "Y"), seg=20, rseg=4)
                u += 2.0
    # Deux ramifications obliques : le myocarde est un réseau, pas des files.
    for (x0, y0, x1, y1) in ((-6.0, -7.5, 6.0, -1.5), (20.0, 1.5, 30.0, 7.5)):
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        ang = math.atan2(y1 - y0, x1 - x0)
        ln = math.hypot(x1 - x0, y1 - y0)
        b.sphere((mx, my, 0), 2.6, "myo", seg=14, scale=(ln / 5.2 + 0.6, 1.0, 0.8),
                 rot=Matrix.Rotation(ang, 3, "Z"), alpha=0.5, rough=0.3)
    b.build(colls["cells"])

    b = Builder("DisquesIntercalaires")
    for y, off in rows:
        for i in range(2):
            x = -L * 1.05 + i * (L + 2.0) + off * (L / 2) + L / 2 + 1.0
            # Disque en marches d'escalier, comme en microscopie électronique.
            b.cyl((x - 0.5, y - 1.6, 0), (x + 0.5, y - 1.6, 0), R * 0.55, "disc", seg=16)
            b.cyl((x + 0.3, y + 1.8, 0), (x + 1.3, y + 1.8, 0), R * 0.5, "disc", seg=16)
    b.build(colls["disc"])

    b = Builder("JonctionsCommunicantes")
    for y, off in rows:
        for i in range(2):
            x = -L * 1.05 + i * (L + 2.0) + off * (L / 2) + L / 2 + 1.0
            for z in (-2.0, 0.0, 2.0):
                b.cyl((x - 1.4, y, z), (x + 1.4, y, z), 0.7, "gapj", seg=10)
    b.build(colls["gap"])
    return (0.3, -1, 0.5)


def cortex(colls):
    """Néocortex : neurones pyramidaux (corps triangulaire, dendrite apicale
    vers la surface, dendrites basales, axone vers la profondeur), deux
    interneurones couplés par une jonction communicante, des boutons
    synaptiques sur les dendrites, et deux astrocytes étoilés. La plupart
    des contacts sont chimiques : les ponts électriques restent rares."""
    b = Builder("Cellules")
    rng = random.Random(5)
    pyr = [(-30, 0, -4), (-10, 3, 2), (10, -2, -2), (30, 2, 3)]
    for (x, y, z) in pyr:
        b.sphere((x, y, z), 4.2, "neuron", seg=20, scale=(1.0, 1.0, 1.45), alpha=0.55, rough=0.3)
        b.sphere((x, y, z), 1.9, "nucleus", seg=14)
        # dendrite apicale vers la surface (z+), qui s'affine et se ramifie
        top = (x + rng.uniform(-2, 2), y, z + 42)
        b.cyl((x, y, z + 5), top, 1.1, "neuron", seg=8, r2=0.35)
        for k in range(3):
            zz = z + 16 + k * 9
            b.cyl((x, y, zz), (x + rng.choice((-1, 1)) * rng.uniform(6, 10), y + rng.uniform(-2, 2), zz + 7),
                  0.45, "neuron", seg=6, r2=0.2)
        b.cyl(top, (top[0] - 7, y, top[2] + 5), 0.35, "neuron", seg=6, r2=0.15)
        b.cyl(top, (top[0] + 7, y, top[2] + 5), 0.35, "neuron", seg=6, r2=0.15)
        # dendrites basales
        for k in range(5):
            ang = -math.pi + k * math.pi / 4 + rng.uniform(-0.2, 0.2)
            b.cyl((x, y, z - 3), (x + 11 * math.cos(ang), y + rng.uniform(-3, 3), z - 3 + 9 * math.sin(ang) * 0.6),
                  0.6, "neuron", seg=6, r2=0.2)
    b.build(colls["cells"])

    # Axones et interneurones dans une pièce à part : c'est le câblage.
    b = Builder("Axones")
    for (x, y, z) in pyr:
        b.cyl((x, y, z - 6), (x + rng.uniform(-3, 3), y, z - 34), 0.35, "axon", seg=6)
        b.sphere((x, y, z - 7), 0.9, "axon", seg=8)          # segment initial
    inter = [(-20, 4, 20), (0, -3, 22)]
    for (x, y, z) in inter:
        b.sphere((x, y, z), 3.0, "neuron", seg=16, alpha=0.55, rough=0.3)
        b.sphere((x, y, z), 1.4, "nucleus", seg=12)
        for k in range(6):
            ang = k * math.pi / 3
            b.cyl((x, y, z), (x + 8 * math.cos(ang), y, z + 8 * math.sin(ang)), 0.4, "neuron", seg=6, r2=0.15)
    b.build(colls["disc"])

    # Boutons synaptiques (chimiques) le long des dendrites apicales.
    b = Builder("Synapses")
    for (x, y, z) in pyr:
        for k in range(4):
            zz = z + 10 + k * 8
            b.sphere((x + 1.6, y - 0.6, zz), 0.8, "synapse", seg=8)
    b.build(colls["tight"])

    # Un seul pont électrique, entre les deux interneurones.
    b = Builder("JonctionsCommunicantes")
    (xa, ya, za), (xb, yb, zb) = inter
    b.cyl((xa + 3, ya, za), (xb - 3, yb, zb), 0.7, "gapj", seg=10)
    b.build(colls["gap"])

    # Astrocytes : corps étoilé, prolongements fins.
    b = Builder("Astrocytes")
    for (x, y, z) in ((-20, -6, -14), (20, 6, 12)):
        b.sphere((x, y, z), 2.4, "astro", seg=14)
        for k in range(10):
            th, ph = rng.uniform(0, 2 * math.pi), rng.uniform(-1.2, 1.2)
            e = rng.uniform(7, 11)
            b.cyl((x, y, z), (x + e * math.cos(th) * math.cos(ph), y + e * math.sin(ph), z + e * math.sin(th) * math.cos(ph)),
                  0.45, "astro", seg=5, r2=0.12)
    b.build(colls["lamina"])
    return (0.15, -1, 0.25)


def intestin_muscle(colls):
    """Muscle lisse : des fuseaux serrés en nappe, et une cellule meneuse qui
    impose le rythme de l'onde lente."""
    b = Builder("Cellules")
    for row in range(3):
        y = -11 + row * 11
        for i in range(5):
            x = -42 + i * 21 + (10 if row % 2 else 0)
            b.sphere((x, y, 0), 4.4, "smooth", seg=18, scale=(2.3, 0.85, 0.7),
                     alpha=0.5, rough=0.3)
            b.sphere((x, y, 0), 1.7, "nucleus", seg=12, scale=(2.0, 1, 1))
    b.build(colls["cells"])

    b = Builder("CelluleMeneuse")
    b.sphere((-52, 0, 2.5), 4.0, "disc", seg=18, scale=(1.3, 1.3, 0.9))
    for a in range(5):
        th = -0.9 + a * 0.45
        b.cyl((-52, 0, 2.5), (-52 + 15 * math.cos(th), 15 * math.sin(th), 1.0),
              0.6, "disc", seg=6)
    b.build(colls["disc"])

    b = Builder("JonctionsCommunicantes")
    for row in range(3):
        y = -11 + row * 11
        for i in range(4):
            x = -42 + i * 21 + (10 if row % 2 else 0) + 10.5
            b.cyl((x - 1.2, y, 0), (x + 1.2, y, 0), 0.75, "gapj", seg=10)
    b.build(colls["gap"])
    return (0.1, -1, 0.8)


EXCITABLE = {"coeur": coeur, "cortex": cortex, "intestin-muscle": intestin_muscle}
EX_PARTS = ["cells", "gap", "disc", "tight", "lamina"]


# ================================================================== amas
def amas(colls):
    """Les quatre amas côte à côte, aux proportions vraies. Leurs zones
    viennent du même profil que la page : le cartilage est énorme et intact,
    l'îlot minuscule et déjà à la limite."""
    b = Builder("Amas")
    # (nom, rayon µm, fraction vivante, fraction souffrance)
    cases = [
        ("ilot", 75, 1.0, 0.62),
        ("spheroide", 150, 1.0, 0.0),
        ("organoide", 300, 1.0, 0.49),
        ("cartilage", 450, 1.0, 0.0),
    ]
    x = -520.0
    for (name, R, alive, hypo) in cases:
        x += R
        hemi(b, R, "alive", center=(x, 0, R * 0.25))
        if hypo > 0:
            hemi(b, R * hypo, "hypoxic", center=(x, 0, R * 0.25))
            hemi(b, R * hypo * 0.72, "necrotic", center=(x, 0, R * 0.25))
        x += R + 70
    b.build(colls["cells"])
    return (0.12, 1, 0.22)


AMAS = {"amas": amas}
AM_PARTS = ["cells"]


SCENES = {}
for k, fn in EPITHELIA.items():
    SCENES[k] = (fn, EP_PARTS)
for k, fn in EXCITABLE.items():
    SCENES[k] = (fn, EX_PARTS)
for k, fn in AMAS.items():
    SCENES[k] = (fn, AM_PARTS)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    which = argv[0] if argv else "all"
    samples = int(argv[1]) if len(argv) > 1 else 80
    os.makedirs(OUT, exist_ok=True)

    names = list(SCENES) if which == "all" else [which]
    for name in names:
        fn, parts = SCENES[name]
        bpy.ops.wm.read_factory_settings(use_empty=True)
        cam = setup_world()
        colls = {p: new_coll(name + "_" + p) for p in parts}
        direction = fn(colls)

        used = {p: c for p, c in colls.items() if len(c.all_objects)}
        for p, c in used.items():
            ck.export_glb(os.path.join(OUT, "%s_%s.glb" % (name, p)), c)

        objs = [o for c in used.values() for o in c.all_objects]
        sc = bpy.context.scene
        sc.render.engine = "CYCLES"
        sc.cycles.device = "CPU"
        sc.cycles.samples = samples
        sc.cycles.use_denoising = True
        sc.render.resolution_x, sc.render.resolution_y = 1280, 800
        sc.view_settings.view_transform = "Standard"
        ck.frame(cam, objs, direction)
        sc.render.filepath = os.path.join(OUT, name + ".png")
        bpy.ops.render.render(write_still=True)
        print("rendu :", sc.render.filepath, "·", len(used), "pièces")


if __name__ == "__main__":
    main()
