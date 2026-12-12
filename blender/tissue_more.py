#!/usr/bin/env python3
"""Les tissus qui n'avaient pas de pièce 3D.

Cinq tissus humains (alvéole, foie, tubule rénal, glande gastrique, tube
séminifère) et quatre tissus végétaux (mésophylle de feuille de lis,
méristème apical de racine, xylème, anthère). Chacun suit la représentation
des atlas d'histologie, avec ses cellules caractéristiques à leur place :

  alveole     pneumocytes I en voile, pneumocytes II cubiques à corps
              lamellaires, capillaires collés à la paroi, macrophage
  hepatique   travées d'hépatocytes d'une cellule d'épaisseur, sinusoïde
              bordé d'un endothélium fenêtré, cellule de Kupffer,
              canalicules biliaires entre hépatocytes
  tubulaire   tubule proximal en coupe : cellules cubiques, bordure en
              brosse haute côté lumière, mitochondries basales en palissade
  gastrique   glande fundique : cellules à mucus en surface, cellules
              pariétales au collet, cellules principales au fond
  germinal    tube séminifère : cellules de Sertoli de la base à la lumière,
              barrière (joints serrés) près de la base, spermatogonies,
              spermatocytes, spermatides, cellules myoïdes autour
  parenchyme  feuille bifaciale : cuticule, épiderme, palissade, lacuneux,
              stomate, faisceau (xylème, phloème, gaine)
  meristeme   pointe de racine : coiffe, centre quiescent, files de petites
              cellules à gros noyau, quelques mitoses
  xyleme      vaisseaux à épaississements annelés, spiralés et ponctués,
              plaques perforées, parenchyme vivant, tube criblé
  sporogene   loge d'anthère : épiderme, endothécium, assise moyenne,
              tapis, cellules mères des microspores, tétrades

    python3 -I tissue_more.py              # tout
    python3 -I tissue_more.py foie 24      # un seul, échantillons
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_argv = sys.argv
sys.argv = [sys.argv[0]]

import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import cellkit_blender as ck  # noqa: E402
from cellkit_blender import PAL, Builder, new_coll, setup_world  # noqa: E402
import tissue_cases as tc  # noqa: E402  (palette et box)

sys.argv = _argv
box = tc.box

PAL.update({
    "type1": "#E9D6D0", "type2": "#E3B7A8", "lamellar": "#F4E6A0",
    "rbc": "#C0392B", "capillary": "#E7A0A0", "macro": "#B8A2CF",
    "hepato": "#E8C2A6", "endo": "#D9C9C0", "kupffer": "#A98FC9", "bile": "#7FA55A",
    "tubule": "#E9CDB8", "mucous": "#EEE7F2", "parietal": "#E7A5A0", "chief": "#A79BD8",
    "zymogen": "#6A5BB0", "sertoli": "#E8DCC8", "spermatogonie": "#B9A6E0",
    "spermatocyte": "#CDB9EE", "spermatide": "#9C8CC8", "myoid": "#C99A7A",
    "paroi_v": "#CFE0B5", "chloro_v": "#4E8A3A", "cuticule": "#E8E0A8", "air": "#F7F7F2",
    "garde": "#8DBA6A", "lignine": "#9A6B3F", "phloem": "#C7D9A0", "meri": "#E5EFD3",
    "chromo": "#4F3F7A", "coiffe": "#E8DDB8", "quiescent": "#F2D27A",
    "tapis": "#D9A86B", "endothecium": "#C9B07A", "callose": "#E8EEF6", "pollenmere": "#EADBF2",
})


# ------------------------------------------------------------- géométrie --

def sector(b, r0, r1, a0, a1, z0, z1, key, seg=10, **kw):
    """Prisme en secteur d'anneau : une cellule dans une paroi courbe."""
    bm = b.bm
    rings = []
    for z in (z0, z1):
        ring = []
        for r in (r0, r1):
            for i in range(seg + 1):
                t = a0 + (a1 - a0) * i / seg
                ring.append(bm.verts.new((r * math.cos(t), r * math.sin(t), z)))
        rings.append(ring)
    n = seg + 1
    lo, hi = rings
    faces = []
    for i in range(seg):
        faces.append((lo[i], lo[i + 1], lo[n + i + 1], lo[n + i]))          # bas
        faces.append((hi[i], hi[n + i], hi[n + i + 1], hi[i + 1]))          # haut
        faces.append((lo[i], lo[i + 1], hi[i + 1], hi[i]) [::-1])           # intérieur
        faces.append((lo[n + i], hi[n + i], hi[n + i + 1], lo[n + i + 1]) [::-1])  # extérieur
    faces.append((lo[0], hi[0], hi[n], lo[n]))
    faces.append((lo[seg], lo[n + seg], hi[n + seg], hi[seg]))
    for f in faces:
        try:
            bm.faces.new(f)
        except ValueError:
            pass
    b._assign(lo + hi, b._idx(key, **kw))


def polar(r, a, z):
    return (r * math.cos(a), r * math.sin(a), z)


def cell_box(b, c, s, key, **kw):
    """Une cellule végétale : un pavé à arêtes douces."""
    box(b, Vector(c), s, key, **kw)


# ================================================================ HUMAIN ==

def alveole(colls):
    rng = random.Random(21)
    R, T = 40.0, 0.6
    b = Builder("Cellules")
    # Paroi alvéolaire en demi-sphère, pavée de grands pneumocytes I.
    for k in range(6):
        a0, a1 = k * math.pi / 6, (k + 1) * math.pi / 6 - 0.03
        for j in range(2):
            p0, p1 = j * math.pi / 4, (j + 1) * math.pi / 4 - 0.03
            bm = b.bm
            seg = 8
            grid = []
            for ii in range(seg + 1):
                row = []
                for jj in range(seg + 1):
                    th = a0 + (a1 - a0) * ii / seg
                    ph = p0 + (p1 - p0) * jj / seg
                    row.append(bm.verts.new((R * math.cos(ph) * math.cos(th), R * math.cos(ph) * math.sin(th) * -1,
                                             R * math.sin(ph))))
                grid.append(row)
            vs = []
            for ii in range(seg):
                for jj in range(seg):
                    bm.faces.new((grid[ii][jj], grid[ii + 1][jj], grid[ii + 1][jj + 1], grid[ii][jj + 1]))
            for row in grid:
                vs += row
            b._assign(vs, b._idx("type1", alpha=0.55, rough=0.35))
            th, ph = (a0 + a1) / 2, (p0 + p1) / 2
            n = Vector((math.cos(ph) * math.cos(th), -math.cos(ph) * math.sin(th), math.sin(ph)))
            b.sphere(n * (R - 0.8), 2.2, "nucleus", seg=12, scale=(1.4, 1.4, 0.45),
                     rot=n.to_track_quat("Z", "Y").to_matrix())
    # Pneumocytes II : cubiques, corps lamellaires (le surfactant).
    for (th, ph) in ((0.9, 0.35), (2.2, 0.95)):
        n = Vector((math.cos(ph) * math.cos(th), -math.cos(ph) * math.sin(th), math.sin(ph)))
        c = n * (R - 3.2)
        b.sphere(c, 4.6, "type2", seg=16, scale=(1, 1, 0.8), rot=n.to_track_quat("Z", "Y").to_matrix())
        b.sphere(c - n * 1.0, 1.6, "nucleus", seg=12)
        for _ in range(6):
            b.sphere(c + Vector((rng.uniform(-2.5, 2.5), rng.uniform(-2.5, 2.5), rng.uniform(-1.5, 1.5))),
                     0.7, "lamellar", seg=8)
    # Macrophage alvéolaire posé à l'intérieur.
    b.sphere((6, -14, 8), 4.2, "macro", seg=16, scale=(1.2, 1, 0.8))
    b.sphere((6, -14, 8), 1.8, "nucleus", seg=12, scale=(1.4, 1, 0.8))
    b.build(colls["cells"])

    # Capillaires plaqués contre la paroi, globules rouges en file.
    b = Builder("Capillaires")
    for k in range(4):
        ph = 0.2 + k * 0.36
        pts = [Vector((math.cos(ph) * math.cos(t) * (R + 3.6), -math.cos(ph) * math.sin(t) * (R + 3.6),
                       math.sin(ph) * (R + 3.6))) for t in [i * math.pi / 24 for i in range(25)]]
        for i in range(24):
            b.cyl(pts[i], pts[i + 1], 3.4, "capillary", seg=12, alpha=0.45)
            if i % 3 == 1:
                d = (pts[i + 1] - pts[i]).normalized()
                b.sphere(pts[i], 3.0, "rbc", seg=14, scale=(1, 1, 0.32),
                         rot=d.to_track_quat("Z", "Y").to_matrix())
    b.build(colls["gap"])
    return (0.2, -1, 0.45)


def hepatique(colls):
    rng = random.Random(31)
    S = 22.0          # hépatocyte ~20-30 µm
    b = Builder("Cellules")
    for side in (-1, 1):
        y = side * (S / 2 + 6.5)
        for i in range(5):
            for j in range(2):
                c = Vector((-2 * S + i * S, y, j * S))
                box(b, c, (S - 0.8, S - 0.8, S - 0.8), "hepato", alpha=0.5, rough=0.3)
                nuclei = 2 if (i + j) % 3 == 0 else 1   # une partie des hépatocytes est binucléée
                for k in range(nuclei):
                    b.sphere(c + Vector(((k - (nuclei - 1) / 2) * 6, 0, 0)), 3.4, "nucleus", seg=14)
                for _ in range(5):
                    b.sphere(c + Vector((rng.uniform(-8, 8), rng.uniform(-8, 8), rng.uniform(-8, 8))),
                             0.9, "mito", seg=8, scale=(1.8, 0.8, 0.8))
    b.build(colls["cells"])

    # Sinusoïde : endothélium mince et fenêtré, espace de Disse derrière.
    b = Builder("Sinusoide")
    for side in (-1, 1):
        y = side * 4.6
        for i in range(10):
            box(b, (-2.25 * S + i * S / 2 + S / 4 - S / 4, y, S / 2), (S / 2 - 0.6, 0.5, 2 * S - 1), "endo",
                alpha=0.6)
    b.sphere((4, 0, S * 0.6), 4.0, "kupffer", seg=14, scale=(1.6, 0.9, 1.0))
    b.sphere((4, 0, S * 0.6), 1.6, "nucleus", seg=10)
    for k in range(3):
        b.sphere((-30 + k * 26, 0, S * 0.2 + k * 6), 3.0, "rbc", seg=14, scale=(1, 0.32, 1))
    b.build(colls["gap"])

    # Canalicules biliaires : entre deux hépatocytes voisins, dans la travée.
    b = Builder("Canalicules")
    for side in (-1, 1):
        y = side * (S / 2 + 6.5)
        b.cyl((-2.5 * S, y, S / 2), (2.5 * S, y, S / 2), 0.7, "bile", seg=10)
        for i in range(4):
            x = -1.5 * S + i * S
            b.cyl((x, y, -S / 2), (x, y, 1.5 * S), 0.6, "bile", seg=8)
    b.build(colls["tight"])
    return (0.3, -1, 0.35)


def tubulaire(colls):
    rng = random.Random(41)
    RI, RO, Z = 12.0, 26.0, 16.0
    NCELL = 7
    b = Builder("Cellules")
    for k in range(NCELL):
        a0 = k * math.pi / NCELL + 0.02
        a1 = (k + 1) * math.pi / NCELL - 0.02
        sector(b, RI, RO, a0, a1, -Z / 2, Z / 2, "tubule", alpha=0.5, rough=0.3)
        am = (a0 + a1) / 2
        b.sphere(polar(RI + 6.5, am, 0), 2.8, "nucleus", seg=14)
        # Mitochondries basales en palissade : la « striation basale ».
        for m in range(5):
            aa = a0 + (a1 - a0) * (m + 0.5) / 5
            b.cyl(polar(RO - 5.5, aa, rng.uniform(-5, 5)), polar(RO - 0.8, aa, rng.uniform(-5, 5)),
                  0.55, "mito", seg=6)
    b.build(colls["cells"])

    b = Builder("Brosse")
    for k in range(NCELL):
        a0, a1 = k * math.pi / NCELL + 0.04, (k + 1) * math.pi / NCELL - 0.04
        for _ in range(140):
            a = rng.uniform(a0, a1)
            z = rng.uniform(-Z / 2 + 0.5, Z / 2 - 0.5)
            b.cyl(polar(RI, a, z), polar(RI - rng.uniform(2.5, 3.2), a, z), 0.13, "apical", seg=5)
    b.build(colls["brush"])

    b = Builder("JonctionsSerrees")
    for k in range(1, NCELL):
        a = k * math.pi / NCELL
        b.cyl(polar(RI + 0.6, a, -Z / 2), polar(RI + 0.6, a, Z / 2), 0.45, "tight", seg=8)
    b.build(colls["tight"])

    b = Builder("LameBasale")
    sector(b, RO + 0.2, RO + 1.2, 0, math.pi, -Z / 2 - 0.5, Z / 2 + 0.5, "lamina", seg=40)
    b.build(colls["lamina"])
    return (0.0, -0.6, 1.0)


def gastrique(colls):
    rng = random.Random(51)
    RI, RO = 3.5, 17.0
    b = Builder("Cellules")
    z = 0.0
    zones = [("chief", 2), ("parietal", 2), ("mucous", 2)]   # du fond vers la surface
    for kind, n in zones:
        for _ in range(n):
            h = 11.0 if kind != "mucous" else 13.0
            for k in range(4):
                a0, a1 = k * math.pi / 4 + 0.03, (k + 1) * math.pi / 4 - 0.03
                if kind == "parietal" and k % 2 == 1:
                    kk = "chief"
                else:
                    kk = kind
                sector(b, RI, RO - (3 if kind == "parietal" and k % 2 == 0 else 0) * 0, a0, a1, z, z + h - 0.5,
                       kk, alpha=0.5, rough=0.3)
                am = (a0 + a1) / 2
                if kk == "mucous":
                    b.sphere(polar(RO - 3.5, am, z + h * 0.3), 2.0, "nucleus", seg=12, scale=(1, 1, 0.6))
                    for _ in range(5):
                        b.sphere(polar(rng.uniform(RI + 1.5, RI + 6), am + rng.uniform(-0.2, 0.2),
                                       z + h * rng.uniform(0.5, 0.9)), 1.0, "mucin", seg=8)
                elif kk == "parietal":
                    b.sphere(polar((RI + RO) / 2, am, z + h / 2), 2.4, "nucleus", seg=12)
                    # canalicule intracellulaire, propre à la cellule pariétale
                    b.torus(polar((RI + RO) / 2 - 1.5, am, z + h / 2), 3.0, 0.35, "lamina", seg=18, rseg=5)
                else:
                    b.sphere(polar(RO - 3.0, am, z + h * 0.5), 2.2, "nucleus", seg=12)
                    for _ in range(5):
                        b.sphere(polar(rng.uniform(RI + 1.2, RI + 4.5), am + rng.uniform(-0.25, 0.25),
                                       z + h * rng.uniform(0.25, 0.75)), 0.7, "zymogen", seg=8)
            z += h
    b.build(colls["cells"])

    b = Builder("LameBasale")
    sector(b, RO + 0.3, RO + 1.3, 0, math.pi, -0.5, z + 0.5, "lamina", seg=36, alpha=0.35)
    b.build(colls["lamina"])

    b = Builder("JonctionsSerrees")
    for k in range(1, 4):
        a = k * math.pi / 4
        b.cyl(polar(RI + 0.6, a, 0), polar(RI + 0.6, a, z), 0.4, "tight", seg=8)
    b.build(colls["tight"])
    return (0.2, 1, 0.12)


def germinal(colls):
    rng = random.Random(61)
    RL, RB, Z = 30.0, 90.0, 12.0           # lumière, base ; ~200 µm de diamètre
    A0, A1 = math.radians(55), math.radians(125)
    b = Builder("Cellules")
    # Cellules de Sertoli : de la base à la lumière.
    NS = 5
    for k in range(NS):
        a = A0 + (A1 - A0) * (k + 0.5) / NS
        sector(b, RL + 2, RB - 1, a - 0.035, a + 0.035, -Z / 2, Z / 2, "sertoli", alpha=0.45, rough=0.3)
        b.sphere(polar(RB - 10, a, 0), 3.4, "nucleus", seg=14, scale=(1.4, 0.8, 1))
    # Lignée germinale, de la base vers la lumière.
    for k in range(NS):
        a = A0 + (A1 - A0) * (k + 1) / NS
        if a >= A1:
            continue
        b.sphere(polar(RB - 5, a, 0), 4.2, "spermatogonie", seg=14, scale=(1, 1, 0.9))
        b.sphere(polar(RB - 5, a, 0), 2.6, "nucleus", seg=12)
        for r in (RB - 22, RB - 36):
            c = Vector(polar(r, a + rng.uniform(-0.04, 0.04), 0))
            b.sphere(c, 6.0, "spermatocyte", seg=16, alpha=0.6)
            for t in range(4):     # chromosomes appariés en prophase I
                b.cyl(c + Vector((rng.uniform(-2, 2), rng.uniform(-2, 2), -1.5)),
                      c + Vector((rng.uniform(-2, 2), rng.uniform(-2, 2), 1.5)), 0.4, "chromo", seg=5)
        for r in (RB - 50, RB - 56):
            c = Vector(polar(r, a + rng.uniform(-0.05, 0.05), 0))
            b.sphere(c, 3.0, "spermatide", seg=12)
        tip = Vector(polar(RL + 3, a, 0))
        b.sphere(tip, 1.6, "spermatide", seg=10, scale=(1, 2.2, 0.8),
                 rot=Matrix.Rotation(a - math.pi / 2, 3, "Z"))
        b.cyl(tip, Vector(polar(RL - 14, a + 0.05, 0)), 0.22, "spermatide", seg=5)   # flagelle dans la lumière
    b.build(colls["cells"])

    # Barrière hémato-testiculaire : joints serrés entre Sertoli, près de la base.
    b = Builder("JonctionsSerrees")
    for k in range(1, NS):
        a = A0 + (A1 - A0) * k / NS
        b.cyl(polar(RB - 12, a, -Z / 2), polar(RB - 12, a, Z / 2), 0.6, "tight", seg=8)
    b.build(colls["tight"])

    b = Builder("LameBasale")
    sector(b, RB, RB + 1, A0, A1, -Z / 2, Z / 2, "lamina", seg=30)
    for k in range(6):
        a = A0 + (A1 - A0) * (k + 0.5) / 6
        b.sphere(polar(RB + 3, a, 0), 2.2, "myoid", seg=12, scale=(0.5, 3.2, 1),
                 rot=Matrix.Rotation(a, 3, "Z"))
    b.build(colls["lamina"])
    return (0.0, -0.4, 1.0)


# =============================================================== VÉGÉTAL ==

def parenchyme(colls):
    """Feuille de lis, bifaciale : l'assise palissadique est moins tranchée
    que chez une dicotylédone, mais elle est là."""
    rng = random.Random(71)
    D = 14.0                      # profondeur de la tranche
    b = Builder("Cellules")
    xs = [-40 + i * 10 for i in range(9)]
    # Épiderme supérieur
    for x in xs:
        cell_box(b, (x, 0, 40), (9.4, D, 7), "paroi_v", alpha=0.35, rough=0.4)
        b.sphere((x, 0, 39), 1.4, "nucleus", seg=10, scale=(1.4, 1, 0.6))
    # Palissade : colonnes serrées
    for i in range(16):
        x = -42 + i * 5.4
        cell_box(b, (x, 0, 27), (4.8, D * 0.85, 17), "paroi_v", alpha=0.3, rough=0.4)
        b.sphere((x, 0, 27), 1.2, "nucleus", seg=10)
    # Lacuneux : cellules arrondies, espaces d'air
    for i in range(12):
        x = -40 + i * 7.2 + rng.uniform(-1, 1)
        for zz in (13, 6):
            if abs(x - 4) < 8 and zz == 6:
                continue          # chambre sous-stomatique
            b.sphere((x, rng.uniform(-2, 2), zz + rng.uniform(-1, 1)), 3.4, "paroi_v", seg=12,
                     scale=(1.0, 1.4, 0.8), alpha=0.3, rough=0.4)
    # Épiderme inférieur, avec un stomate
    for x in xs:
        if abs(x - 0) < 6:
            continue
        cell_box(b, (x, 0, 0), (9.4, D, 5), "paroi_v", alpha=0.35, rough=0.4)
    b.build(colls["cells"])

    b = Builder("Chloroplastes")
    for i in range(16):
        x = -42 + i * 5.4
        for _ in range(9):
            side = rng.choice((-1, 1))
            b.sphere((x + side * 2.0, rng.uniform(-5, 5), rng.uniform(20, 34)), 0.9, "chloro_v", seg=8,
                     scale=(0.45, 1.0, 1.0))
    for i in range(12):
        x = -40 + i * 7.2
        for _ in range(3):
            b.sphere((x + rng.uniform(-2.5, 2.5), rng.uniform(-3, 3), rng.uniform(5, 15)), 0.85, "chloro_v", seg=8,
                     scale=(1, 1, 0.5))
    # Cellules de garde : deux reins autour de l'ostiole
    for s in (-1, 1):
        b.sphere((s * 2.6, 0, 0.5), 2.4, "garde", seg=14, scale=(0.9, 2.2, 1.1))
    b.build(colls["brush"])

    b = Builder("Cuticule")
    box(b, (0, 0, 44.2), (92, D * 1.02, 0.6), "cuticule")
    box(b, (0, 0, -3.2), (92, D * 1.02, 0.5), "cuticule")
    b.build(colls["corne"])

    # Faisceau : gaine, xylème (vers le haut), phloème (vers le bas)
    b = Builder("Faisceau")
    cx_, cz = 26.0, 11.0
    for k in range(10):
        a = k * 2 * math.pi / 10
        b.sphere((cx_ + 7 * math.cos(a), 0, cz + 6 * math.sin(a)), 2.4, "paroi_v", seg=10, alpha=0.5)
    for (dx, dz, r) in ((-1.6, 2.4, 1.6), (1.6, 2.2, 1.3), (0, 3.6, 1.0)):
        b.cyl((cx_ + dx, -D / 2, cz + dz), (cx_ + dx, D / 2, cz + dz), r, "lignine", seg=12, alpha=0.7)
    for (dx, dz) in ((-1.5, -2.2), (1.2, -2.6), (0, -1.6)):
        b.cyl((cx_ + dx, -D / 2, cz + dz), (cx_ + dx, D / 2, cz + dz), 0.8, "phloem", seg=8)
    b.build(colls["lamina"])
    return (0.15, -1, 0.3)


def meristeme(colls):
    """Pointe de racine en coupe longitudinale (le modèle classique est la
    racine d'oignon, proche parent du lis). La racine s'effile en ogive ; les
    files de cellules convergent vers le centre quiescent ; la coiffe enveloppe
    la pointe comme un dé, ses cellules externes se détachent. Au-dessus du
    méristème, les cellules s'allongent : c'est la zone d'élongation."""
    rng = random.Random(81)
    W = 22.0

    def half(z):                       # demi-largeur de la racine à la hauteur z
        return W * math.sqrt(min(z, 26.0) / 26.0) if z > 0 else 0.0

    b = Builder("Cellules")
    mitoses = []
    z, h = 4.0, 3.6
    while z < 92:
        w = half(z + h / 2)
        n = max(2, int(round(2 * w / 4.6)))
        cw = 2 * w / n
        for f in range(n):
            x = -w + cw * (f + 0.5)
            stele = abs(x) < W * 0.25
            edge = f in (0, n - 1)
            key = "meri" if not edge else "paroi_v"
            cell_box(b, (x, 0, z + h / 2), (cw - 0.35, 6.0, h - 0.35),
                     "phloem" if stele and z > 30 else key, alpha=0.45, rough=0.35)
            if z < 44 and rng.random() < 0.06 and not edge:
                mitoses.append((x, z + h / 2, min(cw, h)))
            else:
                b.sphere((x, 0, z + h / 2), min(1.5, min(cw, h) * 0.34), "nucleus", seg=10,
                         scale=(1, 1, 1 if z < 44 else 0.7))
        z += h
        if z > 44:                     # zone d'élongation
            h = min(h * 1.22, 14.0)
    # Centre quiescent : quelques cellules pâles, rarement en division
    for x in (-2.2, 2.2):
        cell_box(b, (x, 0, 2.0), (4.2, 6, 3.6), "quiescent", alpha=0.6)
        b.sphere((x, 0, 2.0), 1.2, "nucleus", seg=10)
    # Coiffe en dé à coudre : couches qui suivent l'ogive, plus grandes vers
    # l'extérieur ; les cellules externes se détachent (cellules bordantes).
    for layer in range(4):
        off = 4.0 + layer * 4.6
        k = 0
        for t in [i / 10.0 for i in range(-10, 11)]:
            zz = -off + abs(t) * (30 + layer * 3)
            xx = t * (W + off * 0.9)
            ang = math.atan2(1.0, t * 1.6) if t else math.pi / 2
            loose = (layer == 3 and k % 3 == 0)
            b.sphere((xx * (1.08 if loose else 1), 0, zz - (2.0 if loose else 0)), 2.4 + layer * 0.35, "coiffe",
                     seg=12, scale=(1.4, 1.5, 0.9), rot=Matrix.Rotation(-ang + math.pi / 2, 3, "Y"), alpha=0.55)
            k += 1
    b.build(colls["cells"])

    b = Builder("Mitoses")
    for (x, zc, s_) in mitoses:
        for k in range(5):
            b.cyl((x - s_ * 0.3 + k * s_ * 0.15, -1.4, zc - 0.5), (x - s_ * 0.3 + k * s_ * 0.15, 1.4, zc + 0.5),
                  0.22, "chromo", seg=5)
    b.build(colls["gap"])
    return (0.1, -1, 0.1)


def xyleme(colls):
    """Trois vaisseaux côte à côte, du protoxylème au métaxylème : anneaux,
    spirale, ponctuations ; plaques perforées entre éléments ; parenchyme
    vivant et tube criblé à côté."""
    b = Builder("Parois")
    L = 80.0
    for x, r in ((-14, 4.0), (0, 5.5), (15, 7.5)):
        b.cyl((x, 0, -L / 2), (x, 0, L / 2), r, "paroi_v", seg=24, alpha=0.25, rough=0.3)
    # parenchyme vivant
    for z in range(-36, 40, 12):
        cell_box(b, (-25, 0, z), (7, 8, 11), "paroi_v", alpha=0.4)
        b.sphere((-25, 0, z), 1.6, "nucleus", seg=10)
    # tube criblé + cellule compagne
    b.cyl((27, 0, -L / 2), (27, 0, L / 2), 3.6, "phloem", seg=16, alpha=0.4)
    for z in range(-36, 41, 20):
        b.cyl((27, 0, z - 0.3), (27, 0, z + 0.3), 3.5, "phloem", seg=16)     # plaque criblée
        cell_box(b, (32.5, 0, z + 8), (3, 4, 16), "meri", alpha=0.5)
        b.sphere((32.5, 0, z + 8), 1.2, "nucleus", seg=10)
    b.build(colls["cells"])

    b = Builder("Lignine")
    # protoxylème annelé
    for z in range(-38, 39, 4):
        b.torus((-14, 0, z), 3.8, 0.45, "lignine", seg=20, rseg=5)
    # spirale
    pts = [(0 + 5.2 * math.cos(t), 5.2 * math.sin(t), -L / 2 + t * 1.1) for t in [i * 0.25 for i in range(int(L / 1.1 / 0.25))]]
    for i in range(len(pts) - 1):
        b.cyl(pts[i], pts[i + 1], 0.45, "lignine", seg=5)
    # métaxylème ponctué : paroi épaisse percée de ponctuations
    for z in range(-38, 39, 3):
        for k in range(10):
            a = k * 2 * math.pi / 10 + (z % 2) * 0.3
            b.sphere((15 + 7.4 * math.cos(a), 7.4 * math.sin(a), z), 0.9, "lignine", seg=6, scale=(0.4, 1.6, 0.6),
                     rot=Matrix.Rotation(a, 3, "Z"))
    # plaques perforées (simple) : un rebord, pas de paroi
    for x, r, zs in ((-14, 4.0, (-20, 15)), (0, 5.5, (-8, 24)), (15, 7.5, (0,))):
        for z in zs:
            b.torus((x, 0, z), r - 0.4, 0.5, "lignine", seg=24, rseg=6)
    b.build(colls["lamina"])
    return (0.25, -1, 0.15)


def sporogene(colls):
    """Loge d'anthère de lis au moment de la méiose : l'anthère de lis est
    un matériel classique d'étude de la méiose."""
    rng = random.Random(91)
    D = 12.0
    b = Builder("Cellules")
    layers = [(44, 50, "paroi_v", 26), (38, 44, "endothecium", 22), (34.5, 38, "paroi_v", 22),
              (28, 34.5, "tapis", 18)]
    for (r0, r1, key, n) in layers:
        for k in range(n):
            a0, a1 = k * 2 * math.pi / n + 0.01, (k + 1) * 2 * math.pi / n - 0.01
            sector(b, r0, r1, a0, a1, -D / 2, D / 2, key, seg=4, alpha=0.5, rough=0.35)
            am = (a0 + a1) / 2
            if key == "tapis":   # cellules du tapis : souvent binucléées
                for d in (-0.05, 0.05):
                    b.sphere(polar((r0 + r1) / 2, am + d, 0), 1.0, "nucleus", seg=8)
            elif key != "paroi_v" or r0 > 40:
                b.sphere(polar((r0 + r1) / 2, am, 0), 1.1, "nucleus", seg=8, scale=(0.6, 1, 1))
    # Cellules mères des microspores, et quelques tétrades
    pos = [(0, 0), (-12, 8), (12, 7), (-11, -10), (11, -11), (0, 15), (0, -16), (-19, -1), (19, 0)]
    for i, (x, y) in enumerate(pos):
        if i in (3, 6):        # tétrades : quatre microspores dans la callose
            b.sphere((x, y, 0), 6.6, "callose", seg=16, alpha=0.3)
            for (dx, dy, dz) in ((2.6, 0, 1.8), (-2.6, 0, 1.8), (0, 2.6, -1.8), (0, -2.6, -1.8)):
                b.sphere((x + dx, y + dy, dz), 2.6, "pollenmere", seg=12)
                b.sphere((x + dx, y + dy, dz), 1.0, "nucleus", seg=8)
        else:
            b.sphere((x, y, 0), 5.8, "pollenmere", seg=16, alpha=0.55)
            b.sphere((x, y, 0), 2.8, "nucleus", seg=12)
    b.build(colls["cells"])

    # Bandes fibreuses de l'endothécium et chromosomes en méiose
    b = Builder("Chromosomes")
    for i, (x, y) in enumerate(pos):
        if i in (3, 6):
            continue
        for t in range(5):
            b.cyl((x + rng.uniform(-1.6, 1.6), y + rng.uniform(-1.6, 1.6), -1.4),
                  (x + rng.uniform(-1.6, 1.6), y + rng.uniform(-1.6, 1.6), 1.4), 0.3, "chromo", seg=5)
    b.build(colls["gap"])
    b = Builder("Endothecium")
    for k in range(44):
        a = k * 2 * math.pi / 44
        b.cyl(polar(38.4, a, -D / 2), polar(43.6, a, D / 2), 0.25, "lignine", seg=4)
    b.build(colls["lamina"])
    return (0.0, -0.3, 1.0)


SCENES = {
    "alveole": alveole, "hepatique": hepatique, "tubulaire": tubulaire,
    "gastrique": gastrique, "germinal": germinal,
    "parenchyme": parenchyme, "meristeme": meristeme, "xyleme": xyleme, "sporogene": sporogene,
}
PARTS = ["cells", "tight", "gap", "lamina", "brush", "corne"]


def main():
    argv = sys.argv[1:]
    which = argv[0] if argv else "all"
    samples = int(argv[1]) if len(argv) > 1 else 24
    os.makedirs(tc.OUT, exist_ok=True)
    for name in (list(SCENES) if which == "all" else [which]):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        cam = setup_world()
        colls = {p: new_coll(name + "_" + p) for p in PARTS}
        direction = SCENES[name](colls)
        used = {p: c for p, c in colls.items() if len(c.all_objects)}
        for p, c in used.items():
            ck.export_glb(os.path.join(tc.OUT, "%s_%s.glb" % (name, p)), c)
        objs = [o for c in used.values() for o in c.all_objects]
        sc = bpy.context.scene
        sc.render.engine = "CYCLES"
        sc.cycles.device = "CPU"
        sc.cycles.samples = samples
        sc.cycles.use_denoising = True
        sc.render.resolution_x, sc.render.resolution_y = 1280, 800
        sc.view_settings.view_transform = "Standard"
        ck.frame(cam, objs, direction)
        sc.render.filepath = os.path.join(tc.OUT, name + ".png")
        bpy.ops.render.render(write_still=True)
        print("rendu :", name, "·", ",".join(used))


if __name__ == "__main__":
    main()
