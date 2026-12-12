#!/usr/bin/env python3
"""Les trois scènes du niveau tissulaire.

- epithelium : une feuille de huit cellules prismatiques, apical en haut,
  lame basale dessous, avec les trois sortes de jonctions aux interfaces.
- couple     : une file de cellules reliées par des canaux, l'onde en cours.
- agregat    : un sphéroïde coupé, couronne vivante et cœur nécrotique.

Chaque scène sort en .glb et en PNG, comme les onze kits.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (doit précéder bmesh)
from mathutils import Matrix, Vector  # noqa: E402

from cellkit_blender import (  # noqa: E402
    PAL, Builder, export_glb, material, new_coll, render, setup_world,
)

# Teintes propres au niveau tissulaire, ajoutées à la palette partagée.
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
})


def box(b, center, size, key, **kw):
    """Un pavé droit : la bibliothèque partagée n'en a pas, et une dalle
    rectangulaire ne se fait pas proprement avec un cylindre."""
    import bmesh
    m = Matrix.Translation(center) @ Matrix.Diagonal((*size, 1))
    res = bmesh.ops.create_cube(b.bm, size=1.0, matrix=m)
    idx = b._idx(key, **kw)
    for v in res["verts"]:
        for f in v.link_faces:
            f.material_index = idx
    return res


def epithelium(coll):
    """Huit cellules prismatiques jointives, avec leurs trois jonctions."""
    b = Builder("Epithelium")
    n, w, h, gap = 6, 1.6, 2.8, 0.08
    x0 = -(n * (w + gap)) / 2
    for i in range(n):
        x = x0 + i * (w + gap) + w / 2
        # Le corps de la cellule : un prisme à huit pans, plus organique
        # qu'un cube et plus lisible qu'une sphère.
        b.cyl((x, 0, 0), (x, 0, h), w / 2, "cytosol", seg=8, alpha=0.42, rough=0.3)
        # Face apicale, en haut, et pied basal, en bas.
        b.cyl((x, 0, h - 0.07), (x, 0, h + 0.1), w / 2 * 0.99, "apical", seg=8)
        b.cyl((x, 0, -0.1), (x, 0, 0.07), w / 2 * 0.99, "basal", seg=8)
        b.sphere((x, 0, h * 0.42), 0.42, "nucleus", seg=14)
        # Quelques mitochondries, pour que la tuile reste reconnaissable.
        for k in range(2):
            b.sphere((x + (0.3 if k else -0.32), 0.18, h * (0.68 + 0.12 * k)), 0.16,
                     "mito", seg=10, scale=(1.7, 0.8, 0.8))
    # Les jonctions, aux sept interfaces.
    for i in range(n - 1):
        x = x0 + i * (w + gap) + w + gap / 2
        b.cyl((x, -w / 2 * 0.8, h - 0.22), (x, w / 2 * 0.8, h - 0.22), 0.075, "tight", seg=8)
        for z in (h * 0.62, h * 0.47):
            b.cyl((x, -w / 2 * 0.6, z), (x, w / 2 * 0.6, z), 0.055, "adher", seg=8)
        b.cyl((x - 0.1, 0, h * 0.3), (x + 0.1, 0, h * 0.3), 0.085, "gapj", seg=10)
    ob = b.build(coll)
    # La lame basale : une dalle rectangulaire sous la feuille, à peine plus
    # large que la rangée elle-même.
    lam = Builder("LameBasale")
    box(lam, (0, 0, -0.2), (n * (w + gap) * 1.03, w * 1.1, 0.16), "lamina")
    lam.build(coll)
    return ob


def couple(coll):
    """Une file de cellules couplées, l'onde traversant les premières."""
    b = Builder("Couple")
    n, r, gap = 6, 0.95, 0.5
    x0 = -(n * (2 * r + gap)) / 2
    front = 3  # jusqu'où l'onde est passée
    for i in range(n):
        x = x0 + i * (2 * r + gap) + r
        key = "mito" if i < front else "cytosol"
        b.sphere((x, 0, 0), r, key, seg=24, scale=(1.25, 0.85, 0.85), alpha=0.45, rough=0.3)
        b.sphere((x, 0, 0), 0.34, "nucleus", seg=16)
    # Les ponts : un canal cylindrique entre chaque paire de voisines.
    for i in range(n - 1):
        xa = x0 + i * (2 * r + gap) + r + r * 1.18
        xb = x0 + (i + 1) * (2 * r + gap) + r - r * 1.18
        b.cyl((xa, 0, 0), (xb, 0, 0), 0.2, "gapj", seg=14)
        for off in (-0.4, 0.4):
            b.cyl((xa, 0, off), (xb, 0, off), 0.12, "gapj", seg=10)
    return b.build(coll)


def agregat(coll, cut=True):
    """Sphéroïde en coupe : couronne vivante, zone de souffrance, cœur mort."""
    b = Builder("Agregat")
    R = 2.6
    rim, hypo = R * 0.42, R * 0.62

    def shell(radius, key, alpha=1.0):
        # Une demi-sphère quand on coupe, pour que l'intérieur se voie.
        seg = 48
        arc = math.pi if cut else 2 * math.pi
        rings = []
        verts = []
        for i in range(seg + 1):
            t = -math.pi / 2 + math.pi * i / seg
            ring = []
            for j in range(seg + (0 if arc >= 2 * math.pi - 1e-6 else 1)):
                p = arc * j / seg
                v = Vector((radius * math.cos(t) * math.cos(p),
                            radius * math.cos(t) * math.sin(p),
                            radius * math.sin(t)))
                ring.append(b.bm.verts.new(v))
            rings.append(ring)
            verts += ring
        m = material("ck_" + key, PAL[key], alpha=alpha)
        if m not in b.mats:
            b.mats.append(m)
        idx = b.mats.index(m)
        for i in range(seg):
            a, c = rings[i], rings[i + 1]
            for j in range(len(a) - 1):
                f = b.bm.faces.new((a[j], a[j + 1], c[j + 1], c[j]))
                f.material_index = idx
                f.smooth = True

    shell(R, "alive")
    shell(hypo, "hypoxic")
    shell(rim, "necrotic")
    ob = b.build(coll)
    # Des cellules posées sur la tranche, pour qu'on lise que c'est un amas.
    grain = Builder("Grain")
    import random
    rng = random.Random(11)
    for _ in range(170):
        u, v = rng.uniform(0, math.pi * 2), rng.uniform(-1, 1)
        rad = R * (0.72 + 0.28 * rng.random()) ** 0.5
        s = math.sqrt(1 - v * v)
        p = Vector((rad * s * math.cos(u), abs(rad * s * math.sin(u)), rad * v))
        if p.y < 0.08:
            continue
        key = "alive" if rad > hypo else ("hypoxic" if rad > rim else "necrotic")
        grain.sphere(p, 0.15, key, seg=8)
    grain.build(coll)
    return ob


SCENES = {
    "epithelium": (epithelium, (0.26, -1, 0.3)),
    "couple": (couple, (0.2, -1, 0.3)),
    "agregat": (agregat, (0.3, 1, 0.26)),
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    which = argv[0] if argv else "all"
    samples = int(argv[1]) if len(argv) > 1 else 96
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tissue")
    os.makedirs(out, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    cam = setup_world()
    names = list(SCENES) if which == "all" else [which]
    colls = {}
    for name in names:
        fn, _ = SCENES[name]
        c = new_coll(name)
        fn(c)
        colls[name] = c

    for name in names:
        c = colls[name]
        objs = list(c.all_objects)
        _, direction = SCENES[name]
        png = os.path.join(out, name + ".png")
        render(png, list(colls.values()), c, cam, objs, direction, samples)
        export_glb(os.path.join(out, name + ".glb"), c)
        print("écrit :", png)


if __name__ == "__main__":
    main()
