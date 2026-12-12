"""Molecules reelles, tirees du dictionnaire des composants chimiques de la wwPDB.

Chaque atome est a sa coordonnee publiee, chaque liaison vient de la table de
connectivite du CCD : rien n'est dessine a la main. Le CCD est livre localement
par biotite (components.bcif, 64 Mo), ce qui evite d'avoir a joindre la PDB.

Sortie : un .glb par molecule, modele billes-et-batonnets.

Echelle : 1 unite Blender = 1 angstrom / 6. Une ATP fait donc ~2,9 unites de
long. Ce n'est pas l'echelle de la scene cellulaire (1 unite = 1 um) : a
l'echelle vraie, une ATP serait invisible. Le niveau moleculaire a sa propre
echelle, et l'echelle de gauche de l'interface est la pour le dire.
"""

import math
import os
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector

import biotite.structure.info as info

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "molecules")
SCALE = 1.0 / 6.0

# Couleurs par element : la convention CPK, retouchee pour tenir dans la
# palette papier de CellKit. La regle de Goodsell tient — meme couleur,
# meme chose — sans que la scene vire au neon.
CPK = {
    "C": (0.17, 0.19, 0.19),
    "H": (0.93, 0.92, 0.89),
    "N": (0.31, 0.43, 0.76),
    "O": (0.78, 0.26, 0.16),
    "P": (0.85, 0.55, 0.16),
    "S": (0.85, 0.72, 0.22),
    "FE": (0.70, 0.35, 0.18),
    "MG": (0.38, 0.62, 0.42),
    "N1+": (0.31, 0.43, 0.76),
}

# Rayons de billes : une fraction du rayon de van der Waals, pour que les
# liaisons restent visibles. C'est la convention billes-et-batonnets.
# Rayons en angstroms : environ un quart du rayon de van der Waals.
BALL = {"H": 0.30, "C": 0.42, "N": 0.42, "O": 0.40, "P": 0.56, "S": 0.54,
        "FE": 0.64, "MG": 0.60}

STICK = 0.16  # en angstroms, comme les rayons


def material(key, rgb):
    name = "mol_" + key
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1)
    b.inputs["Roughness"].default_value = 0.38
    if "Specular IOR Level" in b.inputs:
        b.inputs["Specular IOR Level"].default_value = 0.4
    return m


def element_key(el):
    return (el or "C").upper().strip()


def build(code, coll, with_h=True):
    """Construit une molecule du CCD en billes-et-batonnets."""
    arr = info.residue(code)
    if arr.bonds is None:
        raise RuntimeError(code + " : pas de table de liaisons dans le CCD")

    keep = [i for i in range(arr.array_length())
            if with_h or element_key(arr.element[i]) != "H"]
    index = {old: new for new, old in enumerate(keep)}
    coords = [Vector(tuple(arr.coord[i])) * SCALE for i in keep]
    elements = [element_key(arr.element[i]) for i in keep]

    # On recentre sur le barycentre, pour que la molecule tourne sur elle-meme.
    centre = sum(coords, Vector()) / len(coords)
    coords = [c - centre for c in coords]

    # --- les billes, une par element pour grouper les materiaux ---
    by_el = {}
    for i, el in enumerate(elements):
        by_el.setdefault(el, []).append(i)

    objects = []
    for el, idxs in by_el.items():
        bm = bmesh.new()
        r = BALL.get(el, 0.42) * SCALE
        for i in idxs:
            tmp = bmesh.new()
            bmesh.ops.create_uvsphere(tmp, u_segments=14, v_segments=10, radius=r)
            bmesh.ops.translate(tmp, verts=tmp.verts, vec=coords[i])
            tmp.to_mesh(bpy.data.meshes.new("tmp"))
            me = bpy.data.meshes[-1]
            bm.from_mesh(me)
            bpy.data.meshes.remove(me)
            tmp.free()
        me = bpy.data.meshes.new(code + "_" + el)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(code + "_" + el, me)
        ob.data.materials.append(material(el, CPK.get(el, (0.5, 0.5, 0.5))))
        coll.objects.link(ob)
        objects.append(ob)

    # --- les batonnets : un demi-cylindre de chaque couleur, comme il se doit ---
    half = {}
    for a, b, order in arr.bonds.as_array():
        if a not in index or b not in index:
            continue
        pa, pb = coords[index[a]], coords[index[b]]
        mid = (pa + pb) / 2
        for start, end, el in ((pa, mid, elements[index[a]]),
                               (pb, mid, elements[index[b]])):
            half.setdefault(el, []).append((start, end))

    for el, segs in half.items():
        bm = bmesh.new()
        for start, end in segs:
            d = end - start
            length = d.length
            if length < 1e-6:
                continue
            tmp = bmesh.new()
            bmesh.ops.create_cone(tmp, cap_ends=True, segments=8,
                                  radius1=STICK * SCALE, radius2=STICK * SCALE, depth=length)
            rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
            bmesh.ops.transform(tmp, matrix=rot, verts=tmp.verts)
            bmesh.ops.translate(tmp, verts=tmp.verts, vec=(start + end) / 2)
            me = bpy.data.meshes.new("tmp")
            tmp.to_mesh(me)
            bm.from_mesh(me)
            bpy.data.meshes.remove(me)
            tmp.free()
        me = bpy.data.meshes.new(code + "_bond_" + el)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(code + "_bond_" + el, me)
        ob.data.materials.append(material(el, CPK.get(el, (0.5, 0.5, 0.5))))
        coll.objects.link(ob)
        objects.append(ob)

    return objects, arr


def export(code, path):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in bpy.context.scene.objects:
        ob.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_yup=True, export_apply=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    wanted = [
        ("ATP", "Adénosine triphosphate", True),
        ("ADP", "Adénosine diphosphate", True),
        ("GTP", "Guanosine triphosphate", True),
        ("CLA", "Chlorophylle a", False),   # 137 atomes : sans hydrogènes
        ("HEM", "Hème b", False),
        ("NAD", "NAD+", False),
    ]
    meta = {}
    for code, label, with_h in wanted:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        coll = bpy.context.scene.collection
        try:
            objs, arr = build(code, coll, with_h=with_h)
        except Exception as e:
            print("ÉCHEC", code, e)
            continue
        path = os.path.join(OUT, code.lower() + ".glb")
        export(code, path)
        size = (arr.coord.max(0) - arr.coord.min(0))
        meta[code] = {
            "label": label,
            "fullName": info.full_name(code),
            "atoms": int(arr.array_length()),
            "bonds": int(len(arr.bonds.as_array())),
            "hydrogens": bool(with_h),
            "extentAngstrom": [round(float(x), 1) for x in size],
            "file": "molecules/" + code.lower() + ".glb",
            "kb": round(os.path.getsize(path) / 1024),
        }
        print("EXPORT %-4s %3d atomes  %5d Ko  %s" % (code, arr.array_length(), meta[code]["kb"], path))

    import json
    with open(os.path.join(OUT, "metadata.json"), "w", encoding="utf-8") as f:
        json.dump({
            "source": "wwPDB Chemical Component Dictionary, livré avec biotite",
            "scale": "1 unité = 1 Å / 6",
            "molecules": meta,
        }, f, ensure_ascii=False, indent=2)
    print("META", len(meta), "molécules")


if __name__ == "__main__":
    main()
