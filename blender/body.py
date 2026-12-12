"""Un corps humain, construit sur le canon des proportions.

Le schema precedent etait un bonhomme en pate a modeler. Celui-ci est bati sur
les reperes canoniques : 7,5 hauteurs de tete, epaules a deux tetes de large,
entrejambe a mi-hauteur exacte, genoux et chevilles a leur place.

La chair est faite de metaballes : c'est la primitive qui donne des volumes
organiques qui se fondent, la ou des capsules collees donnent des articulations
de jouet. Elle est convertie en maillage, puis decimee.

Les organes sont des maillages a part : ce sont eux qui portent les points,
donc ils doivent exister pour de vrai et non etre des taches peintes.

Echelle : le corps fait 10 unites de haut, pour 1,75 m. Une unite = 17,5 cm.
"""

import json
import math
import json
import os

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "body")

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "base")

with open(os.path.join(BASE, "reperes.json"), encoding="utf-8") as _f:
    REPERES = {k: Vector(v) for k, v in json.load(_f).items()}

# Les reperes ne sont plus deduits d'un canon : ils sont lus dans le modele.
# MakeHuman livre un squelette de petits cubes nommes joint-*, dont le centre
# donne la position reelle de chaque articulation sur CE corps. C'est plus sur
# qu'une proportion supposee, et ca suit automatiquement toute base qu'on
# importerait a la place.
H = 10.0
SOLE = 0.0
ANKLE = REPERES["l-ankle"].z
KNEE = REPERES["l-knee"].z
CROTCH = REPERES["pelvis"].z
NAVEL = REPERES["spine-3"].z
NIPPLE = REPERES["spine-1"].z
SHOULDER = REPERES["l-shoulder"].z
CHIN = REPERES["jaw"].z
CROWN = H
YEUX = REPERES["l-eye"].z
OEIL_X = REPERES["l-eye"].x
NEZ = (YEUX + CHIN) / 2

SHOULDER_HALF = REPERES["l-shoulder"].x
HIP_HALF = REPERES["l-upper-leg"].x

MAT = {
    "flesh": ((0.87, 0.83, 0.77), 0.62, 0.66),
    "brain": ((0.70, 0.60, 0.86), 0.46, 0.0),
    "heart": ((0.78, 0.26, 0.21), 0.40, 0.0),
    "lung": ((0.80, 0.66, 0.68), 0.52, 0.0),
    "gut": ((0.88, 0.69, 0.40), 0.48, 0.0),
    "gonad": ((0.56, 0.70, 0.76), 0.44, 0.0),
    "bone": ((0.90, 0.88, 0.82), 0.58, 0.0),
    "muscle": ((0.66, 0.22, 0.20), 0.46, 0.0),
    "muscle_sup": ((0.70, 0.27, 0.24), 0.5, 0.0),
    "eye": ((0.93, 0.92, 0.90), 0.18, 0.0),
    "liver": ((0.48, 0.17, 0.14), 0.44, 0.0),
    "kidney": ((0.58, 0.24, 0.22), 0.42, 0.0),
    "stomach": ((0.84, 0.60, 0.54), 0.48, 0.0),
    "spleen": ((0.40, 0.16, 0.26), 0.44, 0.0),
    "artery": ((0.86, 0.16, 0.18), 0.34, 0.0),
    "vein": ((0.24, 0.42, 0.88), 0.34, 0.0),
}

# Les vaisseaux emettent : c'est ce qui les fait lire a travers une chair sombre.
GLOW = {"artery": 1.5, "vein": 1.2}


def mat(key):
    name = "body_" + key
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    rgb, rough, alpha = MAT[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    if alpha:
        b.inputs["Alpha"].default_value = 1 - alpha
        m.blend_method = "BLEND"
    if key in GLOW:
        b.inputs["Emission Color"].default_value = (*rgb, 1)
        b.inputs["Emission Strength"].default_value = GLOW[key]
    return m


BVH = None
CORPS = None


def charge_corps(coll):
    """Importe la base humaine CC0 et la met en place.

    Toute la geometrie procedurale de la version precedente a disparu d'ici.
    Elle est remplacee par un maillage importe parce qu'un corps humain
    realiste ne s'ecrit pas en code : des ellipses loftees donnent des formes
    lisses et regulieres, c'est-a-dire un mannequin, et aucune finesse de
    voxel n'y change rien. Le maillage vient de MakeHuman, en CC0 — voir
    base/LICENCE.txt, et import_base.py pour la facon dont il est extrait.
    """
    global CORPS
    chemin = os.path.join(BASE, "corps_base.obj")
    avant = set(bpy.context.scene.objects)
    bpy.ops.wm.obj_import(filepath=chemin, forward_axis="Y", up_axis="Z")
    neufs = [o for o in bpy.context.scene.objects if o not in avant]
    if not neufs:
        raise RuntimeError("l'import de %s n'a rien produit" % chemin)
    ob = neufs[0]
    ob.name = "Corps"
    for autre in neufs[1:]:
        bpy.data.objects.remove(autre, do_unlink=True)
    for lien in list(ob.users_collection):
        if lien is not coll:
            lien.objects.unlink(ob)
    if ob.name not in coll.objects:
        coll.objects.link(ob)
    ob.data.materials.clear()
    ob.data.materials.append(mat("flesh"))
    for poly in ob.data.polygons:
        poly.use_smooth = True
        poly.material_index = 0
    CORPS = ob
    return ob


def bvh():
    """L'arbre de collision du corps, construit une fois."""
    global BVH
    if BVH is None:
        if CORPS is None:
            raise RuntimeError("charge_corps n'a pas ete appele")
        BVH = BVHTree.FromObject(CORPS, bpy.context.evaluated_depsgraph_get())
    return BVH


def inside(p, clear=0.0):
    """Le point est-il dans le corps ?

    On ne teste plus des sections elliptiques : le corps n'est plus decrit par
    des sections. On interroge le maillage lui-meme, par parite de rayon — un
    rayon partant d'un point interieur traverse la surface un nombre impair de
    fois. C'est la seule methode qui reste vraie quelle que soit la base
    importee.

    `clear` est une distance de securite : le point doit etre dedans ET a plus
    de `clear` de la peau, ce qui empeche un vaisseau d'affleurer.
    """
    arbre = bvh()
    if clear > 0:
        proche = arbre.find_nearest(p)
        if proche[0] is None or proche[3] < clear:
            return False
    direction = Vector((0.5773, 0.5773, 0.5773))
    origine = Vector(p)
    croisements = 0
    for _ in range(64):
        hit = arbre.ray_cast(origine, direction)
        if hit[0] is None:
            break
        croisements += 1
        origine = hit[0] + direction * 1e-4
    return croisements % 2 == 1


def build_flesh(coll):
    """La chair. Le nom reste, le contenu a change de nature : ce n'est plus
    une geometrie construite mais une base importee."""
    return charge_corps(coll)


def blob(coll, name, key, loc, radius, scale=(1, 1, 1), rot=None, seg=28):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=radius)
    m = Matrix.Diagonal(Vector(scale).to_4d())
    if rot is not None:
        m = rot.to_matrix().to_4x4() @ m
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(loc))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    ob.data.materials.append(mat(key))
    for p in me.polygons:
        p.use_smooth = True
    coll.objects.link(ob)
    return ob


def build_eyes(coll):
    """Les globes, legerement en retrait du bord de l'orbite."""
    for sx in (-1, 1):
        blob(coll, "Oeil", "eye", (sx * OEIL_X, -0.472, YEUX), 0.094,
             scale=(1.0, 1.0, 1.0), seg=24)


ORGANES = os.path.join(BASE, "organes")


def build_organs(coll):
    """Les visceres reels de l'atlas, charges depuis base/organes.

    Les ellipsoides ont disparu : a l'interieur d'un corps importe realiste,
    le contraste sautait aux yeux. Ces maillages viennent de coupes
    anatomiques — lobes pulmonaires avec leurs scissures, foie echancre, cadre
    colique autour des anses grêles, cerveau circonvolue.

    Ils sont en CC-BY-SA, pas en CC0 comme le corps : voir
    base/organes/LICENCE.txt. C'est pourquoi main() les exporte dans
    organes.glb, separe de corps.glb.

    Les ancrages ne sont plus poses a la main : ce sont les centres de gravite
    des organes eux-memes.
    """
    with open(os.path.join(ORGANES, "index.json"), encoding="utf-8") as f:
        index = json.load(f)

    groupes = {}
    for entree in index:
        avant = set(bpy.context.scene.objects)
        bpy.ops.wm.obj_import(
            filepath=os.path.join(ORGANES, entree["fichier"]),
            forward_axis="Y", up_axis="Z")
        neufs = [o for o in bpy.context.scene.objects if o not in avant]
        if not neufs:
            raise RuntimeError("import rate : %s" % entree["fichier"])
        ob = neufs[0]
        ob.name = entree["nom"]
        for autre in neufs[1:]:
            bpy.data.objects.remove(autre, do_unlink=True)
        for lien in list(ob.users_collection):
            if lien is not coll:
                lien.objects.unlink(ob)
        if ob.name not in coll.objects:
            coll.objects.link(ob)
        ob.data.materials.clear()
        ob.data.materials.append(mat(entree["matiere"]))
        for poly in ob.data.polygons:
            poly.use_smooth = True
            poly.material_index = 0
        groupes.setdefault(entree["nom"], []).append(ob)

    def centre(nom):
        pts = [ob.matrix_world @ v.co
               for ob in groupes.get(nom, []) for v in ob.data.vertices]
        return tuple(sum(q[k] for q in pts) / len(pts) for k in range(3))

    anchors = {
        "cerveau": centre("Cerveau"),
        "coeur": centre("Coeur"),
        "intestin": centre("Intestin"),
        "gonades": centre("Gonade"),
        # La peau n'est pas un organe : son point se pose sur la cuisse, ou
        # l'etiquette de l'application ne recouvre aucune autre.
        "peau": (REPERES["l-upper-leg"].x * 0.80, -0.22,
                 (CROTCH + KNEE) / 2 + 0.30),
    }
    print("ORGANES %d objets, %d faces" % (
        sum(len(v) for v in groupes.values()),
        sum(len(o.data.polygons) for v in groupes.values() for o in v)))
    return anchors


def tube(bm, a, b, r, seg=6):
    d = Vector(b) - Vector(a)
    if d.length < 1e-5:
        return
    tmp = bmesh.new()
    bmesh.ops.create_cone(tmp, cap_ends=True, segments=seg,
                          radius1=r, radius2=r, depth=d.length)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(tmp, matrix=rot, verts=tmp.verts)
    bmesh.ops.translate(tmp, verts=tmp.verts, vec=(Vector(a) + Vector(b)) / 2)
    me = bpy.data.meshes.new("t")
    tmp.to_mesh(me)
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    tmp.free()


def contenu(a, b, clear):
    """Le segment entier tient-il dans la chair ?

    Tester la seule extremite laissait des branches sortir puis rentrer : on
    echantillonne aussi le long du segment.
    """
    for t in (0.0, 0.34, 0.67, 1.0):
        if not inside(a.lerp(b, t), clear):
            return False
    return True


def grow(segs, start, direction, radius, length, depth, rng, spread=38.0):
    """Arborisation recursive, bornee par la chair.

    A chaque bifurcation, la loi de Murray : le cube du rayon mere egale la
    somme des cubes des filles. Pour une bifurcation symetrique, chaque fille
    fait donc 2^(-1/3) = 0,794 fois sa mere. Ce n'est pas un coefficient
    choisi a l'oeil : c'est le rapport qui minimise le cout de pompage.
    """
    if depth <= 0 or radius < 0.0055:
        return
    d = Vector(direction).normalized()
    end = Vector(start) + d * length
    clear = radius + 0.04
    if not contenu(Vector(start), end, clear):
        # On tente une seule fois de rentrer vers l'axe du corps.
        back = (Vector((0, 0, end.z)) - end).normalized()
        end = Vector(start) + (d * 0.5 + back * 0.5).normalized() * length * 0.7
        if not contenu(Vector(start), end, clear):
            return
    segs.append((Vector(start), end, radius))
    child = radius * (2 ** (-1 / 3))
    for side in (-1, 1):
        axis = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))
        if axis.length < 1e-6:
            axis = Vector((0, 1, 0))
        q = Matrix.Rotation(math.radians(spread * rng.uniform(0.6, 1.3)) * side,
                            4, axis.normalized())
        nd = d.copy()
        nd.rotate(q)
        grow(segs, end, nd, child, length * 0.76, depth - 1, rng, spread)


def trunk(segs, path, rng, branch_depth=6, branch_every=1):
    """Un tronc : une suite de points, et des ramifications qui en partent."""
    pts = [(Vector(p), r) for p, r in path]
    for i in range(len(pts) - 1):
        (a, ra), (b, rb) = pts[i], pts[i + 1]
        steps = max(2, int(math.ceil((b - a).length / 0.22)))
        for k in range(steps):
            u0, u1 = k / steps, (k + 1) / steps
            p0, p1 = a.lerp(b, u0), a.lerp(b, u1)
            r = ra + (rb - ra) * u1
            segs.append((p0, p1, r))
            if k % branch_every == 0 and k > 0:
                d = (p1 - p0).normalized()
                axis = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))
                q = Matrix.Rotation(math.radians(rng.uniform(55, 95)), 4,
                                    (axis if axis.length > 1e-6 else Vector((0, 1, 0))).normalized())
                nd = d.copy()
                nd.rotate(q)
                grow(segs, p1, nd, r * (2 ** (-1 / 3)), 0.26, branch_depth, rng)


def rep(nom, sx=1, dy=0.0):
    """Un repere du modele, eventuellement miroir, decale en profondeur."""
    v = REPERES[nom].copy()
    return Vector((sx * v.x, v.y + dy, v.z))


def vessel_paths(dy):
    """Les troncs majeurs, le long des articulations reelles du modele.

    La version precedente placait les vaisseaux a des fractions d'une
    demi-largeur supposee. Le modele livre maintenant la position de chaque
    articulation : le tronc du bras suit epaule -> coude -> main, celui de la
    jambe hanche -> genou -> cheville. Les vaisseaux suivent donc le corps au
    lieu de suivre une idee du corps.
    """
    heart = Vector((0.16, -0.12 + dy, NIPPLE + 0.06))
    arch = Vector((0.04, 0.06 + dy, NIPPLE + 0.46))
    paths = []
    # Aorte : crosse, puis descente le long du rachis, dont on a les niveaux.
    paths.append([(heart, 0.085), (arch, 0.075),
                  (rep("spine-2", dy=dy + 0.02), 0.064),
                  (rep("spine-3", dy=dy + 0.02), 0.056),
                  (rep("pelvis", dy=dy + 0.02), 0.048)])
    for sx in (-1, 1):
        # Carotides, vers la machoire puis le crane.
        paths.append([(arch, 0.045),
                      (Vector((sx * 0.13, 0.02 + dy, CHIN - 0.16)), 0.034),
                      (Vector((sx * 0.12, 0.10 + dy, YEUX - 0.10)), 0.026)])
        # Subclaviere puis bras, articulation par articulation.
        paths.append([(arch, 0.05),
                      (rep("l-clavicle", sx, dy), 0.044),
                      (rep("l-shoulder", sx, dy), 0.038),
                      (rep("l-elbow", sx, dy), 0.029),
                      (rep("l-hand", sx, dy), 0.020),
                      (rep("l-finger-3-1", sx, dy), 0.014)])
        # Iliaque puis jambe.
        paths.append([(rep("pelvis", dy=dy + 0.02), 0.046),
                      (rep("l-upper-leg", sx, dy), 0.040),
                      (rep("l-knee", sx, dy), 0.031),
                      (rep("l-ankle", sx, dy), 0.022),
                      (rep("l-foot-1", sx, dy), 0.016)])
    return paths


def vessel_segments():
    """Les segments du reseau, en donnees.

    Cuits en maillage, 5 500 cylindres identiques font 2,4 Mo. En segments ils
    font quelques centaines de Ko, et three.js les dessine en un seul
    InstancedMesh. C'est la meme lecon que les molecules : ce qui se repete se
    livre en donnees.
    """
    import random
    out = {}
    for key, dy, seed, scale in (("artery", -0.015, 7, 1.0), ("vein", 0.055, 11, 1.18)):
        rng = random.Random(seed)
        segs = []
        for path in vessel_paths(dy):
            trunk(segs, [(p, r * scale) for p, r in path], rng)
        # Garde-fou final : les troncs eux-memes n'etaient testes nulle part,
        # et quelques-uns sortaient aux epaules et au crane.
        segs = [(a, b, r) for a, b, r in segs if contenu(a, b, r)]
        # glTF : (x, y, z) Blender devient (x, z, -y).
        out[key] = [[round(a.x, 3), round(a.z, 3), round(-a.y, 3),
                     round(b.x, 3), round(b.z, 3), round(-b.y, 3), round(r, 4)]
                    for a, b, r in segs]
    return out


def build_vessels(coll):
    """Version maillee, pour les rendus Blender uniquement."""
    import random
    out = {}
    for key, dy, seed, scale in (("artery", -0.015, 7, 1.0), ("vein", 0.055, 11, 1.18)):
        rng = random.Random(seed)
        segs = []
        for path in vessel_paths(dy):
            trunk(segs, [(p, r * scale) for p, r in path], rng)
        # Garde-fou final : les troncs eux-memes n'etaient testes nulle part,
        # et quelques-uns sortaient aux epaules et au crane.
        segs = [(a, b, r) for a, b, r in segs if contenu(a, b, r)]
        bm = bmesh.new()
        for a, b, r in segs:
            tube(bm, a, b, r)
        me = bpy.data.meshes.new("Vaisseaux_" + key)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new("Vaisseaux_" + key, me)
        ob.data.materials.append(mat(key))
        for poly in me.polygons:
            poly.use_smooth = True
        coll.objects.link(ob)
        out[key] = (ob, len(segs))
    return out


def build_muscles(coll):
    """La couche des muscles superficiels (base/muscles, recales par
    import_organes.py). Exportee a part : muscles.glb, CC-BY-SA comme les
    visceres."""
    dossier = os.path.join(BASE, "muscles")
    chemin_index = os.path.join(dossier, "index.json")
    if not os.path.exists(chemin_index):
        return []
    with open(chemin_index, encoding="utf-8") as f:
        index = json.load(f)
    obs = []
    for entree in index:
        avant = set(bpy.context.scene.objects)
        bpy.ops.wm.obj_import(filepath=os.path.join(dossier, entree["fichier"]), forward_axis="Y", up_axis="Z")
        neufs = [o for o in bpy.context.scene.objects if o not in avant]
        ob = neufs[0]
        ob.name = entree["nom"]
        for lien in list(ob.users_collection):
            if lien is not coll:
                lien.objects.unlink(ob)
        if ob.name not in coll.objects:
            coll.objects.link(ob)
        ob.data.materials.clear()
        ob.data.materials.append(mat("muscle_sup"))
        for poly in ob.data.polygons:
            poly.use_smooth = True
        obs.append(ob)
    return obs


def main():
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    coll = bpy.context.scene.collection

    flesh = build_flesh(coll)
    anchors = build_organs(coll)
    muscles = set(build_muscles(coll))
    vessels = vessel_segments()
    for k, segs in vessels.items():
        print("VAISSEAUX %-7s %4d segments" % (k, len(segs)))

    tris = sum(len(o.data.polygons) for o in coll.objects if o.type == "MESH")
    print("FACES", tris, "| corps:", len(flesh.data.polygons))

    # Deux fichiers, deux licences. Le corps est en CC0, les visceres en
    # CC-BY-SA : les fondre dans un seul .glb ferait basculer l'ensemble sous
    # CC-BY-SA, et le corps y perdrait son statut. Voir base/organes/LICENCE.txt.
    def exporte(nom, objets):
        for o in bpy.context.scene.objects:
            o.select_set(o in objets)
        bpy.ops.export_scene.gltf(
            filepath=os.path.join(OUT, nom), export_format="GLB",
            use_selection=True, export_yup=True, export_apply=True)
        return os.path.getsize(os.path.join(OUT, nom)) / 1024

    corps_obj = {flesh} | {o for o in coll.objects if o.name.startswith("Oeil")}
    organes_obj = {o for o in coll.objects
                   if o.type == "MESH" and o not in corps_obj and o not in muscles}
    kb = exporte("corps.glb", corps_obj)
    kbo = exporte("organes.glb", organes_obj)
    if muscles:
        kbm = exporte("muscles.glb", muscles)
        print("EXPORT muscles.glb %d Ko (CC-BY-SA)" % kbm)

    # glTF : (x, y, z) Blender devient (x, z, -y).
    def to_gltf(p):
        return [round(p[0], 3), round(p[2], 3), round(-p[1], 3)]

    meta = {
        "height": H,
        "note": "Base humaine MakeHuman CC0, repères lus dans le modèle. "
                "Organes dans organes.glb, sous CC-BY-SA.",
        "landmarks": {k: round(v, 3) for k, v in
                      (("sole", SOLE), ("ankle", ANKLE), ("knee", KNEE),
                       ("crotch", CROTCH), ("navel", NAVEL), ("nipple", NIPPLE),
                       ("shoulder", SHOULDER), ("chin", CHIN), ("crown", CROWN))},
        "anchors": {k: to_gltf(v) for k, v in anchors.items()},
    }
    with open(os.path.join(OUT, "vaisseaux.json"), "w", encoding="utf-8") as f:
        json.dump({
            "note": "Segments [ax,ay,az,bx,by,bz,r] en coordonnées glTF. "
                    "Arborisation selon la loi de Murray : r0³ = r1³ + r2³.",
            "vessels": vessels,
        }, f, ensure_ascii=False, separators=(",", ":"))
    vkb = os.path.getsize(os.path.join(OUT, "vaisseaux.json")) / 1024
    print("EXPORT vaisseaux.json %.0f Ko" % vkb)
    with open(os.path.join(OUT, "corps.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print("EXPORT corps.glb %.0f Ko (CC0) | organes.glb %.0f Ko (CC-BY-SA)"
          % (kb, kbo))
    print("EXPORT ancrages: %s" % ", ".join(anchors))


if __name__ == "__main__":
    main()
