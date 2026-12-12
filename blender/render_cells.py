"""Rendus des deux cellules et de leurs organites, pour la maquette.

Les planches montraient jusqu'ici des schemas plats. On y met les vraies
pieces 3D, rendues dans la peau du projet, pour que la maquette parle du
produit tel qu'il sera et non d'une intention.

    python3 render_cells.py [--rapide]
"""

import os
import sys

import bpy
from mathutils import Vector

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
FLAGS = set(sys.argv[1:])
sys.argv = [sys.argv[0]]

import cellkit_blender as ck  # noqa: E402
import cell_parts as animale  # noqa: E402
import cell_plant as vegetale  # noqa: E402

OUT = os.path.join(ICI, "rendus", "cellules")
RAPIDE = "--rapide" in FLAGS


def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ck.setup_world()
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    return cam


def rend(nom, cam, objs, direction, w, h, samples):
    ck.frame(cam, objs, direction)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.view_settings.view_transform = "Standard"
    sc.render.filepath = os.path.join(OUT, nom + ".png")
    bpy.ops.render.render(write_still=True)
    print("RENDU", nom, "%dx%d" % (w, h))


def construit(module):
    """Monte toutes les pieces d'une cellule dans une meme scene."""
    groupes = {}
    for nom, fn in module.PARTS:
        coll = ck.new_coll(nom)
        fn(coll)
        groupes[nom] = [o for o in coll.all_objects]
    return groupes


def main():
    os.makedirs(OUT, exist_ok=True)
    w, h, s = (720, 460, 48) if RAPIDE else (1040, 660, 100)
    wd, hd, sd = (460, 380, 40) if RAPIDE else (560, 460, 70)

    for etiquette, module, vue, pieces in (
        ("vegetale", vegetale, (0.52, 1, 0.16),
         ["paroi", "vacuole", "chloroplastes", "noyau", "plasmodesmes"]),
        ("animale", animale, (0.35, 1, 0.42),
         ["nucleus", "mitochondria", "golgi", "er", "lysosomes"]),
    ):
        cam = scene()
        groupes = construit(module)
        tous = [o for v in groupes.values() for o in v]
        rend("cellule_" + etiquette, cam, tous, vue, w, h, s)

        # Chaque piece isolee : c'est ce que la maquette montre dans la
        # colonne des elements, et ca doit etre la meme geometrie que
        # l'ensemble, pas un dessin a part.
        for piece in pieces:
            objs = groupes.get(piece)
            if not objs:
                print("ABSENT", etiquette, piece)
                continue
            for coll in bpy.data.collections:
                coll.hide_render = coll.name != piece
            rend("%s_%s" % (etiquette, piece), cam, objs, vue, wd, hd, sd)
            for coll in bpy.data.collections:
                coll.hide_render = False


if __name__ == "__main__":
    main()
