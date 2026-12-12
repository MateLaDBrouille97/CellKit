"""Rendu studio de la figure humaine.

Les rendus de controle (/tmp/body_*.png) servaient a juger la forme : chair
opaque, lumiere plate, petite resolution. Celui-ci sert a montrer le modele :
chair translucide, organes lisibles au travers, eclairage a trois sources et
un contre-jour qui detoure la silhouette — sans lui, un corps translucide se
dissout dans un fond clair.

    python3 render_body.py [--vaisseaux] [--rapide]
    python3 render_body.py --blend      # ecrit la scene, ne rend rien
    python3 render_body.py --peau       # peau opaque au lieu du mode anatomique
"""

import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body as B  # noqa: E402

FLAGS = set(sys.argv[1:])
sys.argv = [sys.argv[0]]

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rendus")
SOL = (0.905, 0.893, 0.860, 1.0)    # #E8E4DB, le sol de la maquette
# Le fond doit etre plus sombre que le corps : une chair translucide claire
# devant un fond clair n'a plus de silhouette, elle se dissout.
FOND = (0.722, 0.698, 0.655, 1.0)


def srgb(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
                 for v in c[:3]) + (1.0,)


def surface(nom, couleur, energie, taille, pos, cible):
    """Une source rectangulaire orientee vers un point."""
    data = bpy.data.lights.new(nom, "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y = taille
    data.energy = energie
    data.color = couleur
    ob = bpy.data.objects.new(nom, data)
    ob.location = Vector(pos)
    ob.rotation_euler = (Vector(cible) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def decor():
    """Un sol et un fond, pour que le corps se pose quelque part."""
    mats = {}
    for nom, couleur in (("sol", SOL), ("fond", FOND)):
        mat = bpy.data.materials.new(nom)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = srgb(couleur)
        bsdf.inputs["Roughness"].default_value = 0.94
        mats[nom] = mat

    for nom, taille, loc, rot in (
        ("Sol", 60, (0, 0, 0), (0, 0, 0)),
        ("Fond", 60, (0, 13, 0), (math.radians(90), 0, 0)),
    ):
        mesh = bpy.data.meshes.new(nom)
        half = taille / 2
        mesh.from_pydata(
            [(-half, -half, 0), (half, -half, 0), (half, half, 0), (-half, half, 0)],
            [], [(0, 1, 2, 3)])
        ob = bpy.data.objects.new(nom, mesh)
        ob.location = loc
        ob.rotation_euler = rot
        ob.data.materials.append(mats["sol" if nom == "Sol" else "fond"])
        bpy.context.scene.collection.objects.link(ob)


def peau():
    """Peau opaque a diffusion sous-cutanee.

    Le mode anatomique et le mode realiste s'excluent : une peau credible est
    opaque, donc elle cache les organes. La diffusion compte plus que la
    couleur — c'est la lumiere qui ressort a quelques millimetres du point
    d'entree, rouge parce que le sang absorbe le reste, qui distingue une peau
    d'un plastique de la meme teinte.
    """
    m = bpy.data.materials.get("body_flesh")
    if not m:
        return
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb((0.76, 0.58, 0.49))
    b.inputs["Alpha"].default_value = 1.0
    b.inputs["Roughness"].default_value = 0.46
    for nom, val in (("Subsurface Weight", 0.28),
                     ("Subsurface Scale", 0.09),
                     ("Specular IOR Level", 0.42),
                     ("Coat Weight", 0.06)):
        if nom in b.inputs:
            b.inputs[nom].default_value = val
    if "Subsurface Radius" in b.inputs:
        b.inputs["Subsurface Radius"].default_value = (1.0, 0.33, 0.20)
    m.blend_method = "OPAQUE" if hasattr(m, "blend_method") else None

    # Une peau n'a pas une rugosite uniforme : le front et le nez brillent,
    # les joues moins. Un bruit fin suffit a casser l'aspect plastique.
    tex = nt.nodes.new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = 42.0
    tex.inputs["Detail"].default_value = 6.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.38
    ramp.color_ramp.elements[0].color = (0.36, 0.36, 0.36, 1)
    ramp.color_ramp.elements[1].position = 0.64
    ramp.color_ramp.elements[1].color = (0.56, 0.56, 0.56, 1)
    nt.links.new(tex.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Roughness"])


def matieres():
    """Chair translucide, organes opaques.

    La transparence passe par l'alpha plutot que par la transmission : la
    transmission refracte, donc elle deforme les organes qu'on cherche
    justement a lire. L'alpha les laisse nets.
    """
    chair = bpy.data.materials.get("body_flesh")
    if chair:
        b = chair.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = srgb((0.89, 0.86, 0.81))
        b.inputs["Roughness"].default_value = 0.58
        b.inputs["Alpha"].default_value = 0.30
        if "Specular IOR Level" in b.inputs:
            b.inputs["Specular IOR Level"].default_value = 0.30
        chair.blend_method = "BLEND"
        chair.show_transparent_back = False

    for mat in bpy.data.materials:
        if not mat.name.startswith("body_") or mat.name == "body_flesh":
            continue
        b = mat.node_tree.nodes.get("Principled BSDF")
        if not b:
            continue
        b.inputs["Roughness"].default_value = 0.46
        b.inputs["Alpha"].default_value = 1.0
        mat.blend_method = "OPAQUE"


def pose_camera(nom, direction, distance, hauteur, lentille):
    cible = Vector((0, 0, hauteur))
    pos = cible + Vector(direction).normalized() * distance
    cam = bpy.data.objects.new(nom, bpy.data.cameras.new(nom))
    cam.data.lens = lentille
    cam.location = pos
    cam.rotation_euler = (cible - pos).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(cam)
    return cam


def prise(nom, direction, distance, hauteur, lentille, w, h, samples):
    for ob in list(bpy.context.scene.objects):
        if ob.type == "CAMERA":
            bpy.data.objects.remove(ob, do_unlink=True)
    cible = Vector((0, 0, hauteur))
    pos = cible + Vector(direction).normalized() * distance
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    cam.data.lens = lentille
    cam.location = pos
    cam.rotation_euler = (cible - pos).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(cam)

    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = w, h
    suffixe = "_peau" if "--peau" in FLAGS else ""
    sc.render.filepath = os.path.join(OUT, nom + suffixe + ".png")
    sc.cycles.samples = samples
    bpy.ops.render.render(write_still=True)
    print("RENDU", nom, "%dx%d" % (w, h), "%d samples" % samples)


def main():
    rapide = "--rapide" in FLAGS
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)

    sc = bpy.context.scene
    monde = bpy.data.worlds.new("Studio")
    monde.use_nodes = True
    fond = monde.node_tree.nodes["Background"]
    fond.inputs[0].default_value = srgb((0.96, 0.95, 0.93))
    fond.inputs[1].default_value = 0.22
    sc.world = monde

    coll = sc.collection
    B.build_flesh(coll)
    B.build_organs(coll)
    B.build_eyes(coll)
    if "--vaisseaux" in FLAGS:
        B.build_vessels(coll)
    decor()
    matieres()
    if "--peau" in FLAGS:
        peau()
        # Les organes ne se voient plus derriere une peau opaque : on les sort
        # du rendu plutot que de les tracer pour rien.
        for ob in list(sc.objects):
            if ob.type == "MESH" and ob.name.split(".")[0] in (
                    "Cerveau", "Coeur", "Poumon", "Intestin", "Gonade", "Foie",
                    "Rein", "Estomac", "Rate", "Vaisseaux_artery", "Vaisseaux_vein"):
                ob.hide_render = True

    tete = Vector((0, 0, B.H * 0.58))
    # Cle a gauche, complement a droite plus faible et plus froid, et un
    # contre-jour : sur un fond clair, une chair translucide sans contre-jour
    # n'a plus de silhouette du tout.
    surface("Cle", (1.0, 0.97, 0.93), 520, (7, 7), (-7.5, -8.0, 11.0), tete)
    surface("Complement", (0.93, 0.96, 1.0), 190, (8, 8), (8.5, -6.0, 5.5), tete)
    surface("Contrejour", (1.0, 0.99, 0.96), 950, (5, 9), (2.5, 9.0, 8.5), tete)

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.use_denoising = True
    sc.cycles.transparent_max_bounces = 24
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Filmic" if "Filmic" in [
        v.name for v in sc.view_settings.bl_rna.properties["view_transform"].enum_items
    ] else sc.view_settings.view_transform

    if "--blend" in FLAGS:
        # Les quatre cadrages des rendus deviennent des cameras nommees, pour
        # qu'ouvrir le fichier donne tout de suite les vues de travail.
        for nom, d, dist, haut, lent in (
            ("Cam_face", (0, -1, 0.05), 20.0, B.H * 0.50, 58),
            ("Cam_troisquarts", (0.70, -1, 0.07), 20.0, B.H * 0.50, 58),
            ("Cam_profil", (1, -0.10, 0.05), 20.0, B.H * 0.50, 58),
            ("Cam_buste", (0.55, -1, 0.16), 7.6, 8.1, 56),
        ):
            cam = pose_camera(nom, d, dist, haut, lent)
            if nom == "Cam_troisquarts":
                sc.camera = cam
        sc.render.resolution_x, sc.render.resolution_y = 720, 1180
        sc.cycles.samples = 86
        chemin = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                              "corps_humain.blend")
        bpy.ops.wm.save_as_mainfile(filepath=chemin)
        print("BLEND", chemin, "%.1f Mo" % (os.path.getsize(chemin) / 1e6))
        return

    w, h, s = (480, 800, 40) if rapide else (720, 1180, 86)
    prise("humain_face", (0, -1, 0.05), 20.0, B.H * 0.50, 58, w, h, s)
    prise("humain_troisquarts", (0.70, -1, 0.07), 20.0, B.H * 0.50, 58, w, h, s)
    prise("humain_profil", (1, -0.10, 0.05), 20.0, B.H * 0.50, 58, w, h, s)
    prise("humain_buste", (0.55, -1, 0.16), 7.6, 8.1, 56, w, int(h * 0.82), s)


if __name__ == "__main__":
    main()
