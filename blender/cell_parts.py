"""CellKit — exporte la cellule animale en un .glb par organite, plus les points d'ancrage du cycle.

Usage : python cell_parts.py
Sorties dans cell_parts/ : membrane.glb, nucleus.glb, er.glb, ribosomes.glb, golgi.glb,
mitochondria.glb, lysosomes.glb, cytoskeleton.glb, anchors.json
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

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cell_parts")
os.makedirs(OUT, exist_ok=True)

NUC = Vector((-1.2, 0, 0.4))
ER_CENTER = Vector((-1.2, 0.8, 0.4))
GOLGI = Vector((5.2, 1.2, -1.2))
# Les trois stations du retour : la fossette d'endocytose, l'endosome de tri,
# et le protéasome où la protéine est démontée.
PIT = Vector((9.4, 1.0, 2.2))
ENDO = Vector((6.4, 1.0, -2.6))
PROTEA = Vector((1.6, 1.0, -3.0))
rnd = random.Random(7)


def shell(coll, name, r, scale, thick, key, loc=(0, 0, 0), **kw):
    """Demi-coque lisse : la moitié avant est retirée pour voir l'intérieur."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=r, matrix=Matrix.Diagonal((*scale, 1)))
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                           plane_co=(0, 0, 0), plane_no=(0, -1, 0), clear_outer=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(ck.material("ck_" + key, ck.PAL[key], **kw))
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    coll.objects.link(ob)
    m = ob.modifiers.new("ep", "SOLIDIFY")
    m.thickness, m.offset = thick, -1
    return ob


def inside(p):
    """Vrai si le point est dans le cytoplasme, hors du noyau."""
    return (p - NUC).length > 4.0 and (p.x / 11.0) ** 2 + (p.z / 7.6) ** 2 < 0.85


# --- membrane plasmique + fond de cytosol -----------------------------------
def part_membrane(c):
    shell(c, "Membrane_plasmique", 10, (1.15, 1, 0.82), 0.35, "membrane", rough=0.5, sss=0.25)
    shell(c, "Cytosol", 9.6, (1.15, 1, 0.82), 0.05, "cytosol", rough=0.85)


# --- noyau : enveloppe, nucléole, chromatine, pores -------------------------
def part_nucleus(c):
    n = shell(c, "Noyau_enveloppe", 3.2, (1, 1, 0.92), 0.22, "nucleus", rough=0.45, sss=0.3)
    n.location = NUC
    b = ck.Builder("Noyau_contenu")
    b.sphere(NUC + Vector((0.5, 0.6, 0.5)), 1.0, "nucleolus", seg=28, rough=0.6, sss=0.2)
    for _ in range(26):
        p = NUC + Vector((rnd.uniform(-2.2, 2.2), rnd.uniform(0.2, 2.4), rnd.uniform(-2.0, 2.0)))
        if (p - NUC).length < 2.7:
            b.sphere(p, rnd.uniform(0.18, 0.32), "chromatin", seg=12, scale=(1.6, 0.8, 0.8))
    for _ in range(18):
        t, ph = rnd.uniform(0, math.pi), rnd.uniform(-1.2, 1.2)
        d = Vector((math.cos(t) * math.cos(ph), math.sin(t) * math.cos(ph), math.sin(ph)))
        b.torus(NUC + d * 3.2, 0.22, 0.07, "nucleolus",
                rot=Vector((0, 0, 1)).rotation_difference(d).to_matrix(), seg=12, rseg=6)
    b.build(c)


# --- réticulum endoplasmique : arcs concentriques ---------------------------
def er_arcs():
    for k, R in enumerate((4.0, 4.6, 5.2)):
        yield k, R, Matrix.Rotation(math.radians(90), 3, "X") @ Matrix.Rotation(math.radians(20 + k * 12), 3, "Z")


def part_er(c):
    b = ck.Builder("Reticulum")
    for k, R, rot in er_arcs():
        b.torus(ER_CENTER, R, 0.2, "er", rot=rot, seg=40, rseg=8,
                arc=math.radians(150), rough=0.5, sss=0.2)
    b.build(c)


# --- ribosomes : sur le RE et libres dans le cytosol ------------------------
def part_ribosomes(c):
    b = ck.Builder("Ribosomes")
    for k, R, rot in er_arcs():
        for j in range(26):
            t = math.radians(150) * j / 25
            v = rot @ Vector(((R + 0.26) * math.cos(t), (R + 0.26) * math.sin(t), 0))
            b.sphere(ER_CENTER + v, 0.08, "ribosome", seg=8)
    for _ in range(160):
        p = Vector((rnd.uniform(-10, 10), rnd.uniform(0.2, 3), rnd.uniform(-7, 7)))
        if inside(p):
            b.sphere(p, 0.07, "ribosome", seg=8)
    b.build(c)


# --- appareil de Golgi : citernes empilées + vésicules ----------------------
def part_golgi(c):
    b = ck.Builder("Golgi")
    rot = Matrix.Rotation(math.radians(90), 3, "X") @ Matrix.Rotation(math.radians(-60), 3, "Z")
    for k in range(5):
        b.torus(GOLGI + Vector((0.38 * k, 0, 0.3 * k)), 1.4 - 0.12 * k, 0.16, "golgi",
                rot=rot, seg=28, rseg=8, arc=math.radians(120), rough=0.5, sss=0.2)
    for _ in range(8):
        b.sphere(GOLGI + Vector((rnd.uniform(0.5, 2.4), rnd.uniform(0.2, 1.2), rnd.uniform(-0.5, 2.2))),
                 0.18, "vesicle", seg=12)
    b.build(c)


# --- mitochondries : enveloppe + crêtes -------------------------------------
def part_mitochondria(c):
    b = ck.Builder("Mitochondries")
    placed = 0
    while placed < 7:
        p = Vector((rnd.uniform(-8, 8), rnd.uniform(0.6, 2.8), rnd.uniform(-5.5, 5.5)))
        if not inside(p) or (p - NUC).length < 4.6:
            continue
        rot = Matrix.Rotation(rnd.uniform(0, math.pi), 3, "Y")
        b.sphere(p, 1.0, "mito", seg=28, scale=(1.7, 0.65, 0.65), rot=rot, rough=0.45, sss=0.25)
        for j in range(4):
            b.sphere(p + rot @ Vector((-1.0 + 0.66 * j, -0.5, 0)), 0.5, "cristae",
                     seg=12, scale=(0.12, 0.8, 0.9), rot=rot)
        placed += 1
    b.build(c)


# --- lysosomes et vésicules libres ------------------------------------------
def part_lysosomes(c):
    b = ck.Builder("Lysosomes")
    placed = 0
    while placed < 10:
        p = Vector((rnd.uniform(-9, 9), rnd.uniform(0.3, 2.5), rnd.uniform(-6, 6)))
        if not inside(p):
            continue
        b.sphere(p, rnd.uniform(0.35, 0.6), "lyso" if placed % 2 else "vesicle", seg=16, sss=0.2)
        placed += 1
    b.build(c)


# --- fossette d'endocytose : cage de clathrine ------------------------------
def clathrin_struts(radius, subdiv=2):
    """Le treillis de la clathrine : hexagones et pentagones, pas des triangles.

    On prend le dual d'un icosaedre subdivise — les centres de ses faces
    triangulaires sont les carrefours du treillis, et chaque arete partagee
    donne une entretoise. C'est la geometrie reelle du manteau.
    """
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    bm.faces.ensure_lookup_table()
    mid = {f.index: f.calc_center_median() for f in bm.faces}
    struts = []
    for e in bm.edges:
        lf = e.link_faces
        if len(lf) == 2:
            struts.append((mid[lf[0].index].copy(), mid[lf[1].index].copy()))
    bm.free()
    return struts


def part_pit(c):
    b = ck.Builder("Fossette_clathrine")
    # la membrane qui s'invagine : une poche, pas encore detachee
    b.sphere(PIT, 0.62, "membrane", seg=24, rough=0.5, sss=0.25)
    # le manteau, cote cytosol seulement
    for a, d in clathrin_struts(0.84):
        if a.y < 0.12 and d.y < 0.12:
            b.cyl(PIT + a, PIT + d, 0.035, "ribosome", seg=6)
    for a, _ in clathrin_struts(0.84):
        if a.y < 0.12:
            b.sphere(PIT + a, 0.06, "ribosome", seg=8)
    # le col pince par la dynamine
    b.torus(PIT + Vector((0, 0.66, 0)), 0.3, 0.09, "vesicle",
            rot=Matrix.Rotation(math.radians(90), 3, "X"), seg=20, rseg=8)
    b.build(c)


# --- endosome de tri : corps multivesiculaire + tubules de recyclage --------
def part_endosome(c):
    # Coupe ouverte : sans cela, les vesicules internes — ce qui en fait un
    # corps multivesiculaire — resteraient invisibles.
    e = shell(c, "Endosome_paroi", 0.95, (1, 1, 1), 0.07, "lyso", loc=ENDO, rough=0.5, sss=0.3)
    e.location = ENDO
    b = ck.Builder("Endosome_contenu")
    for k in range(9):
        a, el = rnd.uniform(0, 2 * math.pi), rnd.uniform(-0.7, 0.7)
        d = Vector((math.cos(a) * math.cos(el), math.sin(el), math.sin(a) * math.cos(el)))
        b.sphere(ENDO + d * rnd.uniform(0.18, 0.5), rnd.uniform(0.1, 0.15), "vesicle", seg=12)
    # tubules de recyclage : fins, c'est leur signature
    for a in (0.5, 2.3, 4.4):
        d = Vector((math.cos(a), 0.3, math.sin(a))).normalized()
        b.cyl(ENDO + d * 0.8, ENDO + d * 2.3, 0.075, "lyso", seg=10, r2=0.05)
        b.sphere(ENDO + d * 2.45, 0.13, "vesicle", seg=12)
    b.build(c)


# --- proteasome 26S : coeur 20S en quatre anneaux de sept, plus les coiffes -
def part_proteasome(c):
    b = ck.Builder("Proteasome")
    ring_r, sub_r = 0.5, 0.215
    # coeur 20S : alpha7 - beta7 - beta7 - alpha7, quatre anneaux de sept
    for i, dx in enumerate((-0.51, -0.17, 0.17, 0.51)):
        key = "rrna_small" if i in (0, 3) else "rrna_large"
        for j in range(7):
            a = 2 * math.pi * j / 7 + i * 0.449  # anneaux decales : le canal reste droit
            b.sphere(PROTEA + Vector((dx, math.cos(a) * ring_r, math.sin(a) * ring_r)),
                     sub_r, key, seg=16, rough=0.45)
    # coiffes 19S, detachees du coeur : la taille doit se voir
    for sx in (-1, 1):
        for j in range(6):
            a = 2 * math.pi * j / 6 + 0.3
            b.sphere(PROTEA + Vector((sx * 1.0, math.cos(a) * 0.42, math.sin(a) * 0.42)),
                     0.21, "cap", seg=14, rough=0.5)
        b.sphere(PROTEA + Vector((sx * 1.3, 0, 0)), 0.2, "cap", seg=14, rough=0.5)
    b.build(c)


# --- cytosquelette : microtubules rayonnants --------------------------------
def part_cytoskeleton(c):
    for k in range(9):
        a = rnd.uniform(0, 2 * math.pi)
        pts = [NUC + Vector((0, 0.4, 0)) + Vector((math.cos(a) * r * 1.1, 0.3 + 0.2 * math.sin(r), math.sin(a) * r * 0.75))
               for r in (3.4, 5, 6.5, 8.2)]
        ck.tube(f"Microtubule_{k}", pts, 0.05, c, ["cyto"])


PARTS = [
    ("membrane", part_membrane), ("nucleus", part_nucleus), ("er", part_er),
    ("ribosomes", part_ribosomes), ("golgi", part_golgi), ("mitochondria", part_mitochondria),
    ("lysosomes", part_lysosomes), ("cytoskeleton", part_cytoskeleton),
    ("pit", part_pit), ("endosome", part_endosome), ("proteasome", part_proteasome),
]


def to_gltf(v):
    """Blender (x, y, z) → glTF Y-up (x, z, -y), comme l'export."""
    return [round(v.x, 3), round(v.z, 3), round(-v.y, 3)]


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ck.setup_world()
    for name, fn in PARTS:
        coll = ck.new_coll(name)
        fn(coll)
        ck.export_glb(os.path.join(OUT, name + ".glb"), coll)
        print("EXPORT", name, len(coll.all_objects), "objet(s)")

    # points d'ancrage du cycle, dans le repère de la scène three.js
    er_rot = Matrix.Rotation(math.radians(90), 3, "X") @ Matrix.Rotation(math.radians(20), 3, "Z")
    er_site = ER_CENTER + er_rot @ Vector((4.0 * math.cos(math.radians(60)), 4.0 * math.sin(math.radians(60)), 0))
    pore = NUC + (er_site - NUC).normalized() * 3.2
    anchors = {
        "nucleusCenter": to_gltf(NUC + Vector((0, 0.8, 0))),
        "nucleusEdge": to_gltf(NUC + Vector((1.6, 1.0, 1.4))),
        "pore": to_gltf(pore + Vector((0, 0.6, 0))),
        "erSite": to_gltf(er_site + Vector((0, 0.6, 0))),
        "erExit": to_gltf(er_site + Vector((1.2, 0.4, -1.2))),
        "golgiCis": to_gltf(GOLGI + Vector((-0.6, 0.9, 0))),
        "golgiTrans": to_gltf(GOLGI + Vector((1.9, 0.9, 1.4))),
        "membraneExit": to_gltf(Vector((10.6, 1.0, 0.6))),
        "membraneInsert": to_gltf(Vector((6.8, 1.2, 5.6))),
        "lysosome": to_gltf(Vector((3.0, 1.2, -4.6))),
        "pit": to_gltf(PIT),
        "endosome": to_gltf(ENDO),
        "proteasome": to_gltf(PROTEA),
        "note": "Repère three.js (Y vers le haut). 1 unite = echelle schematique, non realiste.",
    }
    with open(os.path.join(OUT, "anchors.json"), "w", encoding="utf-8") as f:
        json.dump(anchors, f, ensure_ascii=False, indent=2)
    print("ANCHORS", json.dumps(anchors["nucleusCenter"]), json.dumps(anchors["golgiCis"]))
