"""CellKit — la cellule vegetale, en un .glb par organite.

Elle n'existait pas : le projet n'avait que la cellule animale, alors que le
parcours propose les deux. Ce n'est pas une cellule animale repeinte en vert.
Trois traits la font reconnaitre, et ce sont eux qu'on construit en premier :

  - la PAROI la rend prismatique. Une cellule animale est un galet, une
    cellule vegetale est une boite : c'est le signal le plus fort des deux.
  - la VACUOLE occupe l'essentiel du volume et plaque tout le reste contre la
    paroi. Le noyau n'est pas au centre, il est ecrase sur le cote.
  - les CHLOROPLASTES sont des lentilles, pas des spheres, et leurs grana se
    voient a la coupe.

Comme pour la cellule animale, la moitie avant est retiree : on regarde une
coupe, pas un objet ferme.

Usage : python3 cell_plant.py
Sorties dans cell_plant/ : paroi.glb, membrane.glb, vacuole.glb, noyau.glb,
chloroplastes.glb, mitochondries.glb, golgi.glb, er.glb, plasmodesmes.glb,
anchors.json
"""

import json
import math
import os
import random
import sys

sys.argv = [sys.argv[0]]
import cellkit_blender as ck  # noqa: E402
import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cell_plant")
os.makedirs(OUT, exist_ok=True)

# Demi-dimensions interieures, en unites de scene. La cellule vegetale est
# plus grande et plus anguleuse que l'animale, qui tient dans un rayon de 10.
LX, LY, LZ = 11.0, 9.0, 8.0
PAROI = 0.85          # epaisseur de la paroi
VAC = (6.4, 4.9, 4.3)  # demi-dimensions de la vacuole
NOYAU = Vector((-8.7, 0.0, 3.4))   # plaque contre la paroi, en haut a gauche
rnd = random.Random(11)


def coupe(bm):
    """Retire la moitie avant pour qu'on voie l'interieur."""
    bmesh.ops.bisect_plane(
        bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
        plane_co=(0, 0, 0), plane_no=(0, -1, 0), clear_outer=True)


def remplit(bm):
    """Bouche l'ouverture laissee par la coupe.

    Une coque coupee est un cadre vide : on voit au travers et le volume
    n'existe plus. En refermant la section, la vacuole se lit comme une coupe
    de manuel — une surface pleine de suc vacuolaire — au lieu d'un bac.
    """
    bords = [e for e in bm.edges if len(e.link_faces) == 1]
    if bords:
        bmesh.ops.holes_fill(bm, edges=bords, sides=0)
    return bm


def pose(coll, bm, nom, key, epaisseur=0.0, **kw):
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    me.materials.append(ck.material("ck_" + key, ck.PAL[key], **kw))
    ob = bpy.data.objects.new(nom, me)
    coll.objects.link(ob)
    if epaisseur:
        m = ob.modifiers.new("ep", "SOLIDIFY")
        m.thickness, m.offset = epaisseur, -1
    return ob


def boite(dims, loc=(0, 0, 0), arrondi=0.0, lisse=0):
    """Une boite, eventuellement adoucie — une cellule vegetale a des aretes
    nettes mais pas vives."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    bmesh.ops.scale(bm, vec=Vector(dims), verts=bm.verts)
    if arrondi:
        bmesh.ops.bevel(bm, geom=bm.verts[:] + bm.edges[:], offset=arrondi,
                        segments=max(2, lisse), affect="EDGES", profile=0.5)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def lentille(r, ecrase, loc, rot):
    """Un chloroplaste : une lentille, pas une sphere."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=14, radius=r)
    bmesh.ops.scale(bm, vec=Vector((1.0, 1.0, ecrase)), verts=bm.verts)
    M = (Matrix.Rotation(rot[0], 4, "X") @ Matrix.Rotation(rot[1], 4, "Y")
         @ Matrix.Rotation(rot[2], 4, "Z"))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


# --- paroi ------------------------------------------------------------------
def part_paroi(c):
    """La paroi pecto-cellulosique, et la lamelle moyenne qui la borde.

    C'est elle qui donne sa forme a la cellule : tout le reste s'y adosse.
    """
    bm = boite((LX + PAROI, LY + PAROI, LZ + PAROI), arrondi=0.55, lisse=3)
    coupe(bm)
    pose(c, bm, "Paroi", "paroi", epaisseur=PAROI, rough=0.72)
    bm = boite((LX + PAROI + 0.16, LY + PAROI + 0.16, LZ + PAROI + 0.16),
               arrondi=0.6, lisse=3)
    coupe(bm)
    pose(c, bm, "Lamelle_moyenne", "lamelle", epaisseur=0.14, rough=0.8)


def part_membrane(c):
    """Le plasmalemme, plaque contre la paroi par la turgescence."""
    bm = boite((LX - 0.08, LY - 0.08, LZ - 0.08), arrondi=0.5, lisse=3)
    coupe(bm)
    pose(c, bm, "Membrane_plasmique", "membrane", epaisseur=0.22,
         rough=0.5, sss=0.25)


# --- vacuole ----------------------------------------------------------------
def part_vacuole(c):
    """La vacuole et son tonoplaste.

    Elle prend l'essentiel du volume : c'est elle qui explique pourquoi tous
    les organites d'une cellule vegetale sont en peripherie.
    """
    bm = boite(VAC, arrondi=1.5, lisse=4)
    coupe(bm)
    remplit(bm)
    pose(c, bm, "Vacuole", "vacuole", rough=0.18, alpha=0.62, coat=0.4)
    bm = boite((VAC[0] + 0.1, VAC[1] + 0.1, VAC[2] + 0.1), arrondi=1.5, lisse=4)
    coupe(bm)
    pose(c, bm, "Tonoplaste", "membrane", epaisseur=0.14, rough=0.45, sss=0.2)


# --- noyau ------------------------------------------------------------------
def part_noyau(c):
    """Le noyau, ecrase entre la vacuole et la paroi. Il n'est pas au centre :
    c'est une difference qu'un schema classique rate souvent."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=2.15)
    bmesh.ops.scale(bm, vec=Vector((0.72, 1.05, 1.0)), verts=bm.verts)
    bmesh.ops.translate(bm, vec=NOYAU, verts=bm.verts)
    coupe(bm)
    pose(c, bm, "Noyau", "nucleus", epaisseur=0.16, rough=0.4, sss=0.4)

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=0.85)
    bmesh.ops.translate(bm, vec=NOYAU + Vector((0.2, 0.5, -0.2)), verts=bm.verts)
    coupe(bm)
    pose(c, bm, "Nucleole", "nucleolus", rough=0.5)


# --- chloroplastes ----------------------------------------------------------
def positions_peripheriques(n, marge=1.6):
    """Des places dans le mince cytoplasme entre vacuole et membrane.

    Tout l'interieur etant pris par la vacuole, il n'y a de place que la — et
    c'est precisement ce qu'on veut montrer.
    """
    places = []
    essais = 0
    while len(places) < n and essais < 4000:
        essais += 1
        p = Vector((rnd.uniform(-LX + marge, LX - marge),
                    rnd.uniform(0.6, LY - marge),
                    rnd.uniform(-LZ + marge, LZ - marge)))
        dans_vacuole = all(abs(p[i]) < VAC[i] + 0.9 for i in range(3))
        if dans_vacuole:
            continue
        if (p - NOYAU).length < 3.8:
            continue
        if any((p - q).length < 2.6 for q in places):
            continue
        places.append(p)
    return places


def part_chloroplastes(c):
    for p in positions_peripheriques(11):
        rot = (rnd.uniform(0, math.pi), rnd.uniform(0, math.pi),
               rnd.uniform(0, math.pi))
        bm = lentille(1.45, 0.46, p, rot)
        coupe(bm)
        pose(c, bm, "Chloroplaste", "chloro", rough=0.4, sss=0.35)
        # Les grana : des piles de thylakoides, visibles a la coupe.
        for k in range(3):
            d = Vector((rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6),
                        rnd.uniform(-0.2, 0.2)))
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=14,
                                  radius1=0.34, radius2=0.34, depth=0.42)
            M = (Matrix.Rotation(rot[0], 4, "X") @ Matrix.Rotation(rot[1], 4, "Y")
                 @ Matrix.Rotation(rot[2], 4, "Z"))
            bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
            bmesh.ops.translate(bm, vec=p + d, verts=bm.verts)
            coupe(bm)
            pose(c, bm, "Granum", "grana", rough=0.5)
        # Un grain d'amidon : la photosynthese laisse une trace visible.
        if rnd.random() < 0.5:
            bm = bmesh.new()
            bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=0.42)
            bmesh.ops.translate(bm, vec=p + Vector((0.5, -0.3, 0.2)), verts=bm.verts)
            coupe(bm)
            pose(c, bm, "Amidon", "amidon", rough=0.6)


# --- organites partages -----------------------------------------------------
def part_mitochondries(c):
    for p in positions_peripheriques(8, marge=1.1)[:8]:
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=22, v_segments=11, radius=0.95)
        bmesh.ops.scale(bm, vec=Vector((1.7, 0.62, 0.62)), verts=bm.verts)
        M = Matrix.Rotation(rnd.uniform(0, math.pi), 4, "Z")
        bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        bmesh.ops.translate(bm, vec=p, verts=bm.verts)
        coupe(bm)
        pose(c, bm, "Mitochondrie", "mito", epaisseur=0.12, rough=0.45, sss=0.3)


def part_golgi(c):
    """Les dictyosomes : chez le vegetal ils sont dissemines, pas groupes en
    un appareil unique comme chez l'animal."""
    for p in positions_peripheriques(4, marge=1.8)[:4]:
        for k in range(4):
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=22,
                                  radius1=1.0 - 0.1 * k, radius2=1.0 - 0.1 * k,
                                  depth=0.16)
            bmesh.ops.translate(bm, vec=p + Vector((0, 0, 0.34 * k)), verts=bm.verts)
            coupe(bm)
            pose(c, bm, "Dictyosome", "golgi", rough=0.45)


def part_er(c):
    """Quelques saccules de reticulum autour du noyau."""
    for k in range(5):
        a = math.radians(26 * k - 50)
        p = NOYAU + Vector((math.cos(a) * 3.3, 0.9 + 0.3 * k, math.sin(a) * 3.3))
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=26,
                              radius1=1.5, radius2=1.5, depth=0.14)
        bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.radians(74), 4, "X"),
                            verts=bm.verts)
        bmesh.ops.translate(bm, vec=p, verts=bm.verts)
        coupe(bm)
        pose(c, bm, "Reticulum", "er", rough=0.45, sss=0.2)


def part_plasmodesmes(c):
    """Les canaux qui traversent la paroi.

    Une cellule vegetale n'est pas isolee : ses plasmodesmes la relient a ses
    voisines, et c'est ce qui fait d'un tissu vegetal un continuum.
    """
    for k in range(7):
        z = -LZ + 1.8 + k * (2 * LZ - 3.6) / 6
        for sx in (-1, 1):
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=False, segments=12,
                                  radius1=0.17, radius2=0.17,
                                  depth=PAROI * 2.6)
            bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.radians(90), 4, "Y"),
                                verts=bm.verts)
            bmesh.ops.translate(bm, vec=Vector((sx * (LX + PAROI * 0.5),
                                                rnd.uniform(1.0, LY - 2.0), z)),
                                verts=bm.verts)
            coupe(bm)
            pose(c, bm, "Plasmodesme", "plasmodesme", epaisseur=0.06, rough=0.6)


PARTS = [
    ("paroi", part_paroi), ("membrane", part_membrane), ("vacuole", part_vacuole),
    ("noyau", part_noyau), ("chloroplastes", part_chloroplastes),
    ("mitochondries", part_mitochondries), ("golgi", part_golgi),
    ("er", part_er), ("plasmodesmes", part_plasmodesmes),
]


def to_gltf(v):
    """Blender (x, y, z) → glTF Y-up (x, z, -y), comme l'export."""
    return [round(v.x, 3), round(v.z, 3), round(-v.y, 3)]


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ck.setup_world()
    total = 0
    for nom, fn in PARTS:
        coll = ck.new_coll(nom)
        fn(coll)
        ck.export_glb(os.path.join(OUT, nom + ".glb"), coll)
        n = len(coll.all_objects)
        total += n
        print("EXPORT %-16s %2d objet(s)" % (nom, n))
    print("TOTAL %d objets" % total)

    anchors = {
        "noyau": to_gltf(NOYAU),
        "vacuole": to_gltf(Vector((0, 2.0, 0))),
        "paroi": to_gltf(Vector((LX + PAROI * 0.5, 2.0, 0))),
        "chloroplaste": to_gltf(Vector((5.8, 4.2, 5.2))),
        "plasmodesme": to_gltf(Vector((LX + PAROI * 0.5, 3.0, 0))),
        "note": "Repere three.js (Y vers le haut). Echelle schematique.",
    }
    with open(os.path.join(OUT, "anchors.json"), "w", encoding="utf-8") as f:
        json.dump(anchors, f, ensure_ascii=False, indent=2)
    print("ANCHORS", ", ".join(k for k in anchors if k != "note"))
