"""Rendus des organes pris un par un, pour le niveau 02 de la descente.

Le niveau organe manquait : l'echelle annonce organisme, organe, tissu,
cellule, molecule, mais on sautait directement de l'organisme au tissu. Ces
rendus lui donnent de quoi exister. Ce sont les memes maillages que ceux
deja places dans le corps — on ne redessine rien, on cadre autrement.

    python3 render_organes.py [--rapide]
"""

import json
import os
import sys

import bpy
from mathutils import Vector

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
FLAGS = set(sys.argv[1:])
sys.argv = [sys.argv[0]]

import body as B  # noqa: E402
import render_body as R  # noqa: E402

OUT = os.path.join(ICI, "rendus", "organes")
RAPIDE = "--rapide" in FLAGS

# Les organes qui portent un niveau tissu derriere eux. L'ordre suit celui
# des sites de la planche organisme.
PRISES = [
    ("cerveau", ["Cerveau"]),
    ("coeur", ["Coeur"]),
    ("poumon", ["Poumon"]),
    ("intestin", ["Intestin"]),
    ("foie", ["Foie"]),
    ("rein", ["Rein"]),
    ("estomac", ["Estomac"]),
    ("gonade", ["Gonade"]),
]


def main():
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    monde = bpy.data.worlds.new("Studio")
    monde.use_nodes = True
    fond = monde.node_tree.nodes["Background"]
    fond.inputs[0].default_value = R.srgb((0.96, 0.95, 0.93))
    fond.inputs[1].default_value = 0.42
    sc.world = monde

    coll = sc.collection
    B.build_flesh(coll)
    B.build_organs(coll)
    # La chair sert ici de repere d'echelle seulement : on la sort du rendu,
    # chaque organe est montre seul.
    if B.CORPS:
        B.CORPS.hide_render = True
    R.matieres()

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True

    par_nom = {}
    for ob in coll.objects:
        if ob.type != "MESH":
            continue
        par_nom.setdefault(ob.name.split(".")[0], []).append(ob)

    w, h, s = (480, 400, 36) if RAPIDE else (760, 620, 90)
    index = {}
    for etiquette, noms in PRISES:
        objs = [o for n in noms for o in par_nom.get(n, [])]
        if not objs:
            print("ABSENT", etiquette)
            continue
        for ob in coll.objects:
            if ob.type == "MESH":
                ob.hide_render = ob not in objs

        pts = [ob.matrix_world @ Vector(c) for ob in objs for c in ob.bound_box]
        centre = sum(pts, Vector()) / len(pts)
        rayon = max((p - centre).length for p in pts)

        # L'eclairage suit l'organe : a cette echelle, les sources du corps
        # entier laisseraient la piece dans le noir.
        for lum in [o for o in list(sc.objects) if o.type == "LIGHT"]:
            bpy.data.objects.remove(lum, do_unlink=True)
        taille = max(rayon * 3.0, 1.2)
        R.surface("Cle", (1, 0.97, 0.93), rayon * rayon * 95,
                  (taille, taille), centre + Vector((-2.2, -2.6, 2.4)) * rayon, centre)
        R.surface("Comp", (0.93, 0.96, 1), rayon * rayon * 34,
                  (taille, taille), centre + Vector((2.6, -1.8, 0.6)) * rayon, centre)
        R.surface("Cj", (1, 0.99, 0.96), rayon * rayon * 150,
                  (taille * 0.7, taille), centre + Vector((0.9, 2.8, 1.6)) * rayon, centre)

        for o in list(sc.objects):
            if o.type == "CAMERA":
                bpy.data.objects.remove(o, do_unlink=True)
        cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
        cam.data.lens = 72
        direction = Vector((0.62, -1, 0.34)).normalized()
        cam.location = centre + direction * (rayon * 4.4)
        cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(cam)
        sc.camera = cam

        sc.render.resolution_x, sc.render.resolution_y = w, h
        sc.cycles.samples = s
        sc.render.filepath = os.path.join(OUT, etiquette + ".png")
        bpy.ops.render.render(write_still=True)
        index[etiquette] = {"pieces": len(objs),
                            "rayon": round(rayon, 3),
                            "centre": [round(v, 3) for v in centre]}
        print("RENDU %-10s %d pièce(s), rayon %.2f" % (etiquette, len(objs), rayon))

    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
    print("TOTAL", len(index), "organes")


if __name__ == "__main__":
    main()
