#!/usr/bin/env python3
"""Le niveau tissulaire en pièces séparées, comme `cell_parts.py` l'a fait
pour la cellule.

Chaque pièce sort dans son propre .glb, dans un repère commun, pour que les
pages puissent les montrer ou les masquer une par une — c'est ce que demandent
leurs mécaniques : retirer un type de jonction, couper un pont, faire varier
le rayon d'un agrégat.

    python3 -I tissue_parts.py            # les trois jeux
    python3 -I tissue_parts.py epithelium # un seul
    python3 -I tissue_parts.py all 128    # avec plus d'échantillons au rendu

Sorties dans tissue_parts/ : les .glb, un rendu PNG par jeu, et metadata.json
qui donne les repères et les échelles réelles.
"""
import json
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (doit précéder bmesh)
from mathutils import Matrix, Vector  # noqa: E402

import cellkit_blender as ck  # noqa: E402
from cellkit_blender import PAL, Builder, material, new_coll, render, setup_world  # noqa: E402

PAL.update({
    "apical": "#9EC4D8",
    "basal": "#D9C48E",
    "lamina": "#A8761F",
    "tight": "#D4542A",
    "adher": "#4F3F7A",
    "gapj": "#1F5C4A",
    "alive": "#CFE3D8",
    "hypoxic": "#F0D9A8",
    "necrotic": "#3B3B3B",
    "vessel": "#C0392B",
    "quiet": "#F0EAE0",
    "firing": "#F2A779",
})

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tissue_parts")

# Une unité Blender = 1 µm. Les tailles ci-dessous sont donc les vraies.
CELL_W = 12.0     # largeur d'une cellule épithéliale
CELL_H = 22.0     # hauteur d'une cellule prismatique
N_CELLS = 6
GAP = 0.6
PITCH = CELL_W + GAP
ROW = N_CELLS * PITCH


def box(b, center, size, key, **kw):
    """Un pavé droit : la bibliothèque partagée n'en a pas."""
    import bmesh
    m = Matrix.Translation(center) @ Matrix.Diagonal((*size, 1))
    res = bmesh.ops.create_cube(b.bm, size=1.0, matrix=m)
    idx = b._idx(key, **kw)
    for v in res["verts"]:
        for f in v.link_faces:
            f.material_index = idx


def hemi(b, radius, key, arc=math.pi, seg=52, **kw):
    """Une demi-coquille ouverte, pour montrer l'intérieur d'un agrégat."""
    rings, verts = [], []
    closed = arc >= 2 * math.pi - 1e-6
    for i in range(seg + 1):
        t = -math.pi / 2 + math.pi * i / seg
        ring = []
        for j in range(seg + (0 if closed else 1)):
            p = arc * j / seg
            ring.append(b.bm.verts.new(Vector((
                radius * math.cos(t) * math.cos(p),
                radius * math.cos(t) * math.sin(p),
                radius * math.sin(t)))))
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


def cell_x(i):
    return -ROW / 2 + i * PITCH + PITCH / 2


def seam_x(i):
    """Abscisse de l'interface entre la cellule i et la suivante."""
    return -ROW / 2 + (i + 1) * PITCH - GAP / 2


# ----------------------------------------------------------------- épithélium
def ep_bodies(c):
    b = Builder("Corps")
    for i in range(N_CELLS):
        b.cyl((cell_x(i), 0, 0), (cell_x(i), 0, CELL_H), CELL_W / 2, "cytosol",
              seg=8, alpha=0.4, rough=0.3)
    b.build(c)


def ep_nuclei(c):
    b = Builder("Noyaux")
    for i in range(N_CELLS):
        b.sphere((cell_x(i), 0, CELL_H * 0.4), 3.1, "nucleus", seg=18)
    b.build(c)


def ep_mitochondria(c):
    """Les mitochondries de la tuile : sans elles la feuille scelle encore
    mais ne pompe plus. La page a besoin de pouvoir les masquer."""
    b = Builder("Mitochondries")
    rng = random.Random(5)
    for i in range(N_CELLS):
        for k in range(3):
            b.sphere((cell_x(i) + rng.uniform(-3.4, 3.4),
                      rng.uniform(-2.2, 2.2),
                      CELL_H * (0.6 + 0.11 * k)), 1.25, "mito", seg=10,
                     scale=(1.8, 0.85, 0.85))
    b.build(c)


def ep_apical(c):
    """La face du haut, avec ses microvillosités : elle n'apparaît que si la
    feuille a trouvé son axe."""
    b = Builder("Apical")
    rng = random.Random(9)
    for i in range(N_CELLS):
        b.cyl((cell_x(i), 0, CELL_H - 0.5), (cell_x(i), 0, CELL_H + 0.6),
              CELL_W / 2 * 0.99, "apical", seg=8)
        for _ in range(46):
            a = rng.uniform(0, 2 * math.pi)
            r = rng.uniform(0, CELL_W / 2 * 0.8)
            x, y = cell_x(i) + r * math.cos(a), r * math.sin(a)
            b.cyl((x, y, CELL_H + 0.5), (x, y, CELL_H + rng.uniform(2.6, 4.0)),
                  0.42, "apical", seg=6)
    b.build(c)


def ep_basal(c):
    b = Builder("Basal")
    for i in range(N_CELLS):
        b.cyl((cell_x(i), 0, -0.6), (cell_x(i), 0, 0.5), CELL_W / 2 * 0.99, "basal", seg=8)
    b.build(c)


def ep_lamina(c):
    b = Builder("LameBasale")
    box(b, (0, 0, -1.6), (ROW * 1.04, CELL_W * 1.15, 1.2), "lamina")
    b.build(c)


def ep_tight(c):
    """Le joint serré : une ceinture continue en haut de chaque interface.
    C'est lui qui scelle ET qui sépare le haut du bas."""
    b = Builder("JonctionsSerrees")
    for i in range(N_CELLS - 1):
        x = seam_x(i)
        b.cyl((x, -CELL_W / 2 * 0.86, CELL_H - 1.7),
              (x, CELL_W / 2 * 0.86, CELL_H - 1.7), 0.62, "tight", seg=10)
    b.build(c)


def ep_adherens(c):
    b = Builder("JonctionsAdherentes")
    for i in range(N_CELLS - 1):
        x = seam_x(i)
        for z in (CELL_H * 0.66, CELL_H * 0.5, CELL_H * 0.34):
            b.cyl((x, -CELL_W / 2 * 0.7, z), (x, CELL_W / 2 * 0.7, z), 0.42, "adher", seg=8)
    b.build(c)


def ep_gap(c):
    b = Builder("JonctionsCommunicantes")
    for i in range(N_CELLS - 1):
        x = seam_x(i)
        for y in (-2.4, 0.0, 2.4):
            b.cyl((x - 0.7, y, CELL_H * 0.2), (x + 0.7, y, CELL_H * 0.2), 0.66, "gapj", seg=12)
    b.build(c)


# ------------------------------------------------------------ tissu excitable
EX_N = 6
EX_R = 9.0
EX_GAP = 3.4
EX_PITCH = 2 * EX_R * 1.25 + EX_GAP


def ex_x(i):
    return -(EX_N * EX_PITCH) / 2 + i * EX_PITCH + EX_PITCH / 2


def ex_cell(i, state):
    """Une cellule par fichier : la page allume celles que l'onde a atteintes."""
    def build(c):
        b = Builder("Cellule%d_%s" % (i + 1, state))
        b.sphere((ex_x(i), 0, 0), EX_R, "firing" if state == "active" else "quiet",
                 seg=26, scale=(1.25, 0.85, 0.85), alpha=0.5, rough=0.3)
        b.sphere((ex_x(i), 0, 0), 3.0, "nucleus", seg=16)
        b.build(c)
    return build


def ex_bridge(i):
    """Un pont par fichier : couper le couplage, c'est masquer un pont."""
    def build(c):
        b = Builder("Pont%d" % (i + 1))
        xa = ex_x(i) + EX_R * 1.2
        xb = ex_x(i + 1) - EX_R * 1.2
        b.cyl((xa, 0, 0), (xb, 0, 0), 1.5, "gapj", seg=14)
        for off in (-2.9, 2.9):
            b.cyl((xa, 0, off), (xb, 0, off), 0.9, "gapj", seg=10)
        b.build(c)
    return build


# ---------------------------------------------------------------- agrégat
# Les coquilles sortent au rayon 1 : la page les met à l'échelle qu'elle veut,
# ce qui couvre n'importe quel rayon sans réexporter quoi que ce soit.
def ag_shell(key):
    def build(c):
        b = Builder("Coquille_" + key)
        hemi(b, 1.0, key)
        b.build(c)
    return build


def ag_grain(c):
    """Le grain cellulaire posé sur la tranche, pour qu'on lise un amas et non
    une bille lisse. Exporté au rayon 1, comme les coquilles."""
    b = Builder("Grain")
    rng = random.Random(11)
    placed = 0
    while placed < 240:
        u, v = rng.uniform(0, 2 * math.pi), rng.uniform(-1, 1)
        rad = (0.62 + 0.38 * rng.random()) ** 0.5
        s = math.sqrt(1 - v * v)
        p = Vector((rad * s * math.cos(u), abs(rad * s * math.sin(u)), rad * v))
        if p.y < 0.04:
            continue
        key = "alive" if rad > 0.62 else ("hypoxic" if rad > 0.42 else "necrotic")
        b.sphere(p, 0.055, key, seg=8)
        placed += 1
    b.build(c)


def ag_vessel(c):
    """Le capillaire posé au centre : une source d'oxygène de plus."""
    b = Builder("Capillaire")
    b.cyl((0, 0, -1.15), (0, 0, 1.15), 0.09, "vessel", seg=16)
    b.build(c)


def scale_ladder(c):
    """Les trois objets côte à côte, à l'échelle réelle les uns des autres.
    Une cellule fait une douzaine de micromètres, la feuille en fait soixante-
    quinze, l'agrégat quatre cents : c'est ce rapport qui dit ce qu'apporte
    l'échelon, et le mettre à l'œil vaut mieux que l'écrire."""
    b = Builder("Echelle")

    # 1. Une cellule seule, posée à gauche.
    x0 = -300.0
    b.cyl((x0, 0, 0), (x0, 0, CELL_H), CELL_W / 2, "cytosol", seg=8, alpha=0.45, rough=0.3)
    b.sphere((x0, 0, CELL_H * 0.4), 3.1, "nucleus", seg=16)

    # 2. La feuille de six cellules, au milieu.
    x1 = -205.0
    for i in range(N_CELLS):
        x = x1 + (i - (N_CELLS - 1) / 2) * PITCH
        b.cyl((x, 0, 0), (x, 0, CELL_H), CELL_W / 2, "cytosol", seg=8, alpha=0.45, rough=0.3)
        b.sphere((x, 0, CELL_H * 0.4), 3.1, "nucleus", seg=16)
        b.cyl((x, 0, CELL_H - 0.5), (x, 0, CELL_H + 0.6), CELL_W / 2 * 0.99, "apical", seg=8)
    box(b, (x1, 0, -1.6), (ROW * 1.02, CELL_W * 1.15, 1.2), "lamina")

    ob = b.build(c)

    # 3. L'agrégat, à droite, rayon 200 µm — là où le cœur mort est installé.
    agg = Builder("EchelleAgregat")
    R = 200.0
    hemi(agg, R, "alive")
    hemi(agg, R * 0.62, "hypoxic")
    hemi(agg, R * 0.42, "necrotic")
    agg_ob = agg.build(c)
    agg_ob.location = (175.0, 0, R * 0.5)
    return ob


SETS = {
    "epithelium": {
        "parts": [
            ("bodies", ep_bodies), ("nuclei", ep_nuclei), ("mitochondria", ep_mitochondria),
            ("apical", ep_apical), ("basal", ep_basal), ("lamina", ep_lamina),
            ("tight", ep_tight), ("adherens", ep_adherens), ("gap", ep_gap),
        ],
        "direction": (0.26, -1, 0.3),
    },
    "excitable": {
        "parts": (
            [("cell%d_quiet" % (i + 1), ex_cell(i, "quiet")) for i in range(EX_N)]
            + [("cell%d_active" % (i + 1), ex_cell(i, "active")) for i in range(EX_N)]
            + [("bridge%d" % (i + 1), ex_bridge(i)) for i in range(EX_N - 1)]
        ),
        "direction": (0.2, -1, 0.3),
        # Au rendu, on montre l'onde à mi-course : trois cellules allumées.
        "render_only": (["cell%d_active" % (i + 1) for i in range(3)]
                        + ["cell%d_quiet" % (i + 1) for i in range(3, EX_N)]
                        + ["bridge%d" % (i + 1) for i in range(EX_N - 1)]),
    },
    "ladder": {
        "parts": [("ladder", scale_ladder)],
        "direction": (0.08, 1, 0.16),
    },
    "aggregate": {
        "parts": [
            ("shell_alive", ag_shell("alive")),
            ("shell_hypoxic", ag_shell("hypoxic")),
            ("shell_necrotic", ag_shell("necrotic")),
            ("grain", ag_grain),
            ("vessel", ag_vessel),
        ],
        "direction": (0.3, 1, 0.26),
        "render_only": ["shell_alive", "shell_hypoxic", "shell_necrotic", "grain"],
        # Les coquilles sortent au rayon 1 ; au rendu on les met aux rayons
        # qu'affiche la page par défaut.
        "render_scale": {"shell_alive": 1.0, "shell_hypoxic": 0.62,
                         "shell_necrotic": 0.42, "grain": 1.0, "vessel": 1.0},
    },
}


def to_gltf(v):
    """Blender (x, y, z) → glTF Y-up (x, z, −y), comme l'export."""
    return [round(v.x, 3), round(v.z, 3), round(-v.y, 3)]


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    which = argv[0] if argv else "all"
    samples = int(argv[1]) if len(argv) > 1 else 96
    os.makedirs(OUT, exist_ok=True)

    names = list(SETS) if which == "all" else [which]
    for setname in names:
        spec = SETS[setname]
        bpy.ops.wm.read_factory_settings(use_empty=True)
        cam = setup_world()

        colls = {}
        for part, fn in spec["parts"]:
            c = new_coll(setname + "_" + part)
            fn(c)
            colls[part] = c

        # Un .glb par pièce, tous dans le même repère.
        for part, c in colls.items():
            ck.export_glb(os.path.join(OUT, "%s_%s.glb" % (setname, part)), c)

        # Le rendu d'ensemble : on n'affiche que ce que la page montre par défaut.
        shown = spec.get("render_only", [p for p, _ in spec["parts"]])
        scales = spec.get("render_scale", {})
        for part, c in colls.items():
            keep = part in shown
            c.hide_render = not keep
            for o in c.all_objects:
                o.hide_render = not keep
                if keep and part in scales:
                    o.scale = (scales[part],) * 3
        bpy.context.view_layer.update()

        objs = [o for p in shown for o in colls[p].all_objects]
        sc = bpy.context.scene
        sc.render.engine = "CYCLES"
        sc.cycles.device = "CPU"
        sc.cycles.samples = samples
        sc.cycles.use_denoising = True
        sc.render.resolution_x, sc.render.resolution_y = 1280, 800
        sc.render.film_transparent = False
        sc.view_settings.view_transform = "Standard"
        ck.frame(cam, objs, spec["direction"])
        sc.render.filepath = os.path.join(OUT, setname + ".png")
        bpy.ops.render.render(write_still=True)
        print("rendu :", sc.render.filepath)

    meta = {
        "unit": "1 unité Blender = 1 µm",
        "epithelium": {
            "cellWidth": CELL_W, "cellHeight": CELL_H, "cells": N_CELLS,
            "rowLength": round(ROW, 2),
            "apicalFace": to_gltf(Vector((0, 0, CELL_H + 1.2))),
            "basalFace": to_gltf(Vector((0, 0, -1.6))),
            "seams": [to_gltf(Vector((seam_x(i), 0, CELL_H * 0.5))) for i in range(N_CELLS - 1)],
            "note": "Les trois jonctions sont dans des fichiers séparés : masquer "
                    "tight, adherens ou gap reproduit le geste de la page.",
        },
        "excitable": {
            "cells": EX_N, "cellRadius": EX_R, "pitch": round(EX_PITCH, 2),
            "centers": [to_gltf(Vector((ex_x(i), 0, 0))) for i in range(EX_N)],
            "note": "Deux versions de chaque cellule, au repos et allumée : "
                    "l'onde s'anime en basculant de l'une à l'autre. Un pont par "
                    "fichier, pour couper le couplage interface par interface.",
        },
        "aggregate": {
            "exportedRadius": 1.0,
            "defaultZones": {"alive": 1.0, "hypoxic": 0.62, "necrotic": 0.42},
            "note": "Les coquilles sortent au rayon 1 : la page les met à l'échelle "
                    "du rayon choisi, et place les deux zones internes d'après le "
                    "profil calculé. Aucun réexport n'est nécessaire.",
        },
    }
    meta["ladder"] = {
        "note": "Rendu comparatif aux proportions réelles : une cellule de "
                "%g µm, une feuille de %g µm, un agrégat de %g µm de diamètre."
                % (CELL_W, round(ROW, 1), 400),
    }
    with open(os.path.join(OUT, "metadata.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print("écrit :", os.path.join(OUT, "metadata.json"))


if __name__ == "__main__":
    main()
