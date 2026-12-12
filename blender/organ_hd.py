"""Organes isolés, en haute fidélité, un fichier par organe.

Les viscères de la page de garde sont légers : on les voit à travers la
peau, petits. Sur la page d'un organe, on le regarde de près et seul : il
faut alors la vraie surface — circonvolutions du cortex, lobules du
cervelet, tronc cérébral ; chambres du cœur avec leurs gros vaisseaux et
leurs artères coronaires ; lobes pulmonaires avec trachée et bronches ;
foie avec vésicule biliaire, artère hépatique et veine porte ; reins avec
uretère, vaisseaux rénaux et surrénales ; testicule, épididyme, canal
déférent.

Le rendu suit les conventions des atlas : artères rouges, veines et artères
pulmonaires bleues, bile verte. La surface reçoit des couleurs par sommet :
la teinte de chaque tissu, assombrie dans les creux (sillons, scissures) et
légèrement marbrée, ce qui donne le relief que les manuels obtiennent à
l'aquarelle.

Source : Z-Anatomy / BodyParts3D (CC-BY-SA). Sorties sous la même licence,
dans organes_hd/<cle>.glb.

    python3 organ_hd.py [cle ...]
"""
import math
import os
import re
import sys

import bpy
import bmesh  # noqa: E402
from mathutils import Vector, noise

ICI = os.path.dirname(os.path.abspath(__file__))
FBX = "/tmp/za/Resources/Models/FBX"
OUT = os.path.join(ICI, "organes_hd")
WANT = sys.argv[1:]
sys.argv = [sys.argv[0]]

# Couleurs de tissu frais, d'après les planches d'anatomie (sRGB).
TEINTE = {
    "myocarde": "#9C3A30", "graisse": "#E3C27A", "artere": "#C8372D", "veine": "#3F5E9E",
    "art_pulm": "#4A6DB0", "veine_pulm": "#B44A57",
    "cortex": "#D8B0A6", "cervelet": "#C99C94", "tronc": "#E2C7B8", "blanche": "#D9B8AE",
    "poumon": "#D99A9C", "cartilage": "#E8DCCB",
    "foie": "#7C2E26", "vesicule": "#5E7D3A", "porte": "#5B4F9A",
    "estomac": "#D9A196", "oesophage": "#C98A80",
    "grele": "#E2B2A0", "colon": "#D4A08A", "appendice": "#CF9A88",
    "rein": "#8A3A2E", "ureter": "#E2C9A8", "surrenale": "#D9A441",
    "os": "#E8DDC4", "cartilage_costal": "#D3DFE3",
    "muscle": "#A8443A", "tendon": "#E6DCC8",
    "testicule": "#EAE0D2", "epididyme": "#C98B78", "deferent": "#E8D5BE",
}
# Préfixe du nom d'objet : il dit à l'application quel aspect lui donner.
GENRE = {
    "artere": "A", "veine": "V", "art_pulm": "V", "veine_pulm": "A", "graisse": "F",
    "cartilage": "C", "cartilage_costal": "C", "tendon": "C", "vesicule": "G", "porte": "V", "ureter": "C", "deferent": "C",
}

# Ce qui ressemble à un nom d'organe sans en être un (artères, valves, œil).
EXCLU = re.compile(r"(leaflet|valve|eyeball|Branch|branch|artery|vein|fasciculus|tubercle|nerve|tract|\.j$)")
SANS_SUBDIV = {"cerveau"}

# (motif du nom dans l'atlas, teinte, budget de faces par pièce)
ORGANES = {
    "coeur": [
        (r"^(Left|Right) (ventricle|atrium)$", "myocarde", 7000),
        (r"^(Ascending aorta|Arch of aorta|Aortic arch|Brachiocephalic trunk|Left common carotid artery|Left subclavian artery)$", "artere", 1500),
        (r"^(Pulmonary trunk|Bifurcation of pulmonary trunk|Left pulmonary artery|Right pulmonary artery)$", "art_pulm", 1500),
        (r"^(Superior vena cava|Inferior vena cava \(thoracic part\))$", "veine", 1000),
        (r"pulmonary vein$", "veine_pulm", 800),
        (r"^(Right coronary artery|Left coronary artery|Anterior interventricular artery|Circumflex artery of heart|Marginal artery)$", "artere", 2500),
        (r"^(Great cardiac vein|Middle cardiac vein|Coronary sinus)$", "veine", 2500),
    ],
    "cerveau": [
        (r"(gyrus|gyri|pole|cuneus|Insula|operculum|parietal lobule|Paracentral lobule)", "cortex", 520),
        (r"(semilunar lobule|Biventral lobule|Gracile lobule|quadrangular lobule|Tonsil of cerebellum|Flocculus|vermis|Culmen|Declive|Lingula of cerebellum|Central lobule|Wing of central lobule)", "cervelet", 900),
        (r"^(Pons|Midbrain|Medulla oblongata)\.[lr]$", "tronc", 1500),
        (r"^White matter of telencephalon\.[lr]$", "blanche", 5000),
    ],
    "poumon": [
        (r"lobe of (left|right) lung$", "poumon", 7000),
        (r"^(Trachea|Left main bronchus|Right main bronchus|Intermediate bronchus\.r|Left superior lobar bronchus|Left inferior lobar bronchus|Middle lobar bronchus\.r)$", "cartilage", 1500),
    ],
    "foie": [
        (r"^Liver$", "foie", 9000),
        (r"^Gallbladder$", "vesicule", 800),
        (r"^(Proper hepatic artery|Common hepatic artery)$", "artere", 900),
        (r"^Hepatic portal vein$", "porte", 900),
    ],
    "estomac": [
        (r"^Stomach$", "estomac", 9000),
        (r"^Duodenum$", "grele", 2000),
    ],
    "intestin": [
        (r"^(Duodenum|Jejunum)$", "grele", 9000),
        (r"^(Ascending colon|Transverse colon|Descending colon|Sigmoid colon)$", "colon", 7000),
        (r"^Vermiform appendix$", "appendice", 600),
    ],
    "rein": [
        (r"^Kidney\.[lr]$", "rein", 6000),
        (r"^Ureter\.[lr]$", "ureter", 1200),
        (r"^Suprarenal gland\.[lr]$", "surrenale", 2000),
        (r"^(Left|Right) renal artery$", "artere", 400),
        (r"^(Left|Right) renal vein$", "veine", 600),
    ],
    "quadriceps": [
        (r"^(Rectus femoris|Vastus lateralis|Vastus medialis|Vastus intermedius) muscle\.r$", "muscle", 6000),
        (r"^Patellar ligament\.[eo]r$", "tendon", 600),
        (r"^Patella\.r$", "os", 600),
        (r"^Femur\.r$", "os", 3000),
    ],
    "sternum": [
        (r"^(Manubrium of sternum|Body of sternum|Xiphoid process)$", "os", 6000),
        (r"^Costal cartilage of (first|second|third|fourth|fifth|sixth|seventh) rib\.[lr]$", "cartilage_costal", 1400),
    ],
    # l'os long type : l'humérus, avec le radius et l'ulna de l'avant-bras (côté droit)
    "bras": [
        (r"^Humerus\.r$", "os", 12000),
        (r"^(Radius|Ulna)\.r$", "os", 5000),
    ],
    "gonades": [
        (r"^Testis\.[lr]$", "testicule", 4000),
        (r"^Epididymis\.[lr]$", "epididyme", 800),
    ],
}


def srgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def lin(c):
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def material_vc():
    m = bpy.data.materials.get("vc")
    if m:
        return m
    m = bpy.data.materials.new("vc")
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes.get("Principled BSDF")
    ca = nt.nodes.new("ShaderNodeVertexColor")
    ca.layer_name = "Col"
    nt.links.new(ca.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.5
    return m


def colore(me, teinte):
    """Teinte de base, assombrie dans les creux, légèrement marbrée."""
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    cav = {}
    for v in bm.verts:
        if not v.link_edges:
            cav[v.index] = 0.0
            continue
        s = 0.0
        for e in v.link_edges:
            o = e.other_vert(v)
            d = o.co - v.co
            ln = d.length
            if ln > 1e-9:
                s += v.normal.dot(d / ln)
        cav[v.index] = s / len(v.link_edges)
    # deux passes de lissage : on veut des sillons, pas du bruit
    for _ in range(2):
        nv = {}
        for v in bm.verts:
            nb = [cav[e.other_vert(v).index] for e in v.link_edges] or [0.0]
            nv[v.index] = 0.5 * cav[v.index] + 0.5 * sum(nb) / len(nb)
        cav = nv
    base = srgb(TEINTE[teinte])
    size = max(me.vertices[i].co.length for i in range(len(me.vertices))) if len(me.vertices) else 1
    freq = 6.0 / max(size, 1e-6)
    cols = {}
    for v in bm.verts:
        c = max(-1.0, min(1.0, cav[v.index] * 5.0))
        dark = 1.0 - 0.38 * max(c, 0.0) + 0.06 * max(-c, 0.0)
        n = noise.noise(v.co * freq)
        n2 = noise.noise(v.co * freq * 4.0)
        mot = 1.0 + 0.07 * n + 0.04 * n2
        rgb = [min(1.0, max(0.0, x * dark * mot)) for x in base]
        cols[v.index] = lin(rgb) + [1.0]
    bm.free()
    if "Col" in me.color_attributes:
        me.color_attributes.remove(me.color_attributes["Col"])
    attr = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    for i, c in cols.items():
        attr.data[i].color = c
    me.color_attributes.active_color = attr


def prepare(ob, budget, nom, subdiv=True):
    n = len(ob.data.polygons)
    if n > budget:
        d = ob.modifiers.new("dec", "DECIMATE")
        d.ratio = budget / n
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    for m in list(ob.modifiers):
        ob.modifiers.remove(m)
    me.transform(ob.matrix_world)
    # les pièces miroir (.l/.r) ont une échelle négative : sans ce retournement,
    # leurs normales pointent vers l'intérieur et la face visible disparaît
    if ob.matrix_world.determinant() < 0:
        me.flip_normals()
    # les pièces fines de l'atlas : une subdivision les arrondit
    if subdiv and len(me.polygons) < budget * 0.45 and len(me.polygons) < 3000:
        tmp = bpy.data.objects.new("tmp", me)
        bpy.context.scene.collection.objects.link(tmp)
        s = tmp.modifiers.new("sub", "SUBSURF")
        s.levels = 1
        dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
        bpy.data.objects.remove(tmp)
        me = me2
    for p in me.polygons:
        p.use_smooth = True
    me.name = nom
    return me


def main():
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for f in ("CardioVascular41.fbx", "NervousSystem100.fbx", "VisceralSystem100.fbx", "SkeletalSystem100.fbx", "MuscularSystem100.fbx"):
        bpy.ops.import_scene.fbx(filepath=os.path.join(FBX, f))
    sources = [o for o in bpy.context.scene.objects if o.type == "MESH" and len(o.data.polygons) > 0]
    print("SOURCES", len(sources))
    mat = material_vc()
    for cle, specs in ORGANES.items():
        if WANT and cle not in WANT:
            continue
        coll = bpy.data.collections.new("hd_" + cle)
        bpy.context.scene.collection.children.link(coll)
        pris = 0
        for motif, teinte, budget in specs:
            rx = re.compile(motif, re.I)
            for ob in sources:
                nm = re.sub(r"\.\d{3}$", "", ob.name)
                if not rx.search(nm):
                    continue
                if cle == "cerveau" and EXCLU.search(nm):
                    continue
                me = prepare(ob, budget, nm, cle not in SANS_SUBDIV)
                colore(me, teinte)
                me.materials.clear()
                me.materials.append(mat)
                g = GENRE.get(teinte, "O")
                o2 = bpy.data.objects.new("%s_%s_%s" % (g, teinte, nm), me)
                coll.objects.link(o2)
                pris += 1
        # Les homonymes lointains (l'« artère marginale » du côlon, par
        # exemple) n'ont rien à faire là : on écarte ce qui est loin du cœur
        # de l'organe, mesuré sur ses pièces principales (préfixe O).
        main = [o for o in coll.objects if o.name.startswith("O_")]
        if main:
            pts = [v.co for o in main for v in o.data.vertices]
            lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
            hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
            c0, rad = (lo + hi) / 2, (hi - lo).length / 2
            for o in list(coll.objects):
                if o.name.startswith("O_") or not len(o.data.vertices):
                    continue
                cc = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
                if (cc - c0).length > rad * 1.6:
                    print("  ecarte", o.name)
                    bpy.data.objects.remove(o)
                    pris -= 1
        faces = sum(len(o.data.polygons) for o in coll.objects)
        if not pris:
            print("RIEN pour", cle)
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in coll.objects:
            o.select_set(True)
        bpy.context.view_layer.objects.active = coll.objects[0]
        path = os.path.join(OUT, cle + ".glb")
        bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format="GLB",
                                  export_apply=True, export_yup=True)
        print("EXPORT %-8s %3d pieces %7d faces %6.0f Ko" % (cle, pris, faces, os.path.getsize(path) / 1024))
        for o in list(coll.objects):
            bpy.data.objects.remove(o)


if __name__ == "__main__":
    main()
