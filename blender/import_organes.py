"""Importe les visceres reels de l'atlas Z-Anatomy / BodyParts3D.

Pourquoi : les organes etaient des ellipsoides. A l'interieur d'un corps
importe et realiste, le contraste sautait aux yeux. La meme lecon que pour le
corps vaut ici — un foie, des lobes pulmonaires ou un cerveau ne se devinent
pas, ils se mesurent sur des coupes anatomiques.

LICENCE, ET ELLE DIFFERE DU CORPS : ces maillages sont en CC-BY-SA, pas en
CC0. Attribution obligatoire de BodyParts3D (CC-BY-SA 2.1 Japon) et de
Z-Anatomy (CC-BY-SA 4.0), et tout derive du modele doit etre redistribue sous
la meme licence. C'est pourquoi ils sont exportes dans un FICHIER SEPARE du
corps : organes.glb est CC-BY-SA, corps.glb reste CC0, et les deux licences
ne se melangent pas dans un meme artefact. Le code de l'application n'est pas
touche : CC-BY-SA n'est pas un copyleft logiciel.

    python3 import_organes.py [dossier/des/fbx]
"""

import os
import sys

import bpy
import bmesh  # noqa: E402  (bmesh exige que bpy soit charge avant)
from mathutils import Matrix, Vector

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import body as B  # noqa: E402

SORTIE = os.path.join(ICI, "base", "organes")
SORTIE_M = os.path.join(ICI, "base", "muscles")
FBX = sys.argv[1] if len(sys.argv) > 1 else "/tmp/za/Resources/Models/FBX"
sys.argv = [sys.argv[0]]

# Quoi prendre, dans quel fichier, sous quel nom chez nous, et quel budget de
# faces. L'atlas est tres fin : le cerveau seul pese 135 000 faces, ce qui n'a
# pas de sens pour une page web. On decime par organe plutot qu'en bloc, pour
# garder du detail la ou il se voit (foie, lobes) et en lacher la ou il ne se
# voit pas (cerveau vu a travers la peau).
PRISES = [
    ("VisceralSystem100.fbx", "Liver", "Foie", "liver", 3400),
    ("VisceralSystem100.fbx", "Stomach", "Estomac", "stomach", 2600),
    ("VisceralSystem100.fbx", "Pancreas", "Pancreas", "stomach", 1800),
    ("VisceralSystem100.fbx", "Gallbladder", "Vesicule", "liver", 700),
    ("VisceralSystem100.fbx", "Oesophagus", "Oesophage", "gut", 900),
    ("VisceralSystem100.fbx", "Urinary bladder", "Vessie", "gonad", 900),
    ("VisceralSystem100.fbx", "Kidney.l", "Rein", "kidney", 1500),
    ("VisceralSystem100.fbx", "Kidney.r", "Rein", "kidney", 1500),
    ("VisceralSystem100.fbx", "Testis.l", "Gonade", "gonad", 700),
    ("VisceralSystem100.fbx", "Testis.r", "Gonade", "gonad", 700),
    ("VisceralSystem100.fbx", "Superior lobe of left lung", "Poumon", "lung", 2400),
    ("VisceralSystem100.fbx", "Inferior lobe of left lung", "Poumon", "lung", 2400),
    ("VisceralSystem100.fbx", "Superior lobe of right lung", "Poumon", "lung", 2100),
    ("VisceralSystem100.fbx", "Middle lobe of right lung", "Poumon", "lung", 1900),
    ("VisceralSystem100.fbx", "Inferior lobe of right lung", "Poumon", "lung", 2300),
    ("VisceralSystem100.fbx", "Ascending colon", "Intestin", "gut", 2600),
    ("VisceralSystem100.fbx", "Transverse colon", "Intestin", "gut", 2500),
    ("VisceralSystem100.fbx", "Descending colon", "Intestin", "gut", 2600),
    ("VisceralSystem100.fbx", "Sigmoid colon", "Intestin", "gut", 1500),
    ("VisceralSystem100.fbx", "Duodenum", "Intestin", "gut", 1200),
    ("VisceralSystem100.fbx", "Jejunum", "Intestin", "gut", 3000),
    ("LymphoidOrgans100.fbx", "Spleen", "Rate", "spleen", 1200),
    ("CardioVascular41.fbx", "Left ventricle", "Coeur", "heart", 2600),
    ("CardioVascular41.fbx", "Right ventricle", "Coeur", "heart", 2600),
    ("CardioVascular41.fbx", "Left atrium", "Coeur", "heart", 1400),
    ("CardioVascular41.fbx", "Right atrium", "Coeur", "heart", 2400),
    ("NervousSystem100.fbx", "White matter of telencephalon.l", "Cerveau", "brain", 6000),
    ("NervousSystem100.fbx", "White matter of telencephalon.r", "Cerveau", "brain", 6000),
    # Le sternum : sa moelle rouge fabrique des cellules sanguines toute la vie.
    ("SkeletalSystem100.fbx", "Manubrium of sternum", "Sternum", "bone", 1600),
    ("SkeletalSystem100.fbx", "Body of sternum", "Sternum", "bone", 2400),
    ("SkeletalSystem100.fbx", "Xiphoid process", "Sternum", "bone", 600),
    # Le quadriceps : le muscle squelettique de la descente.
    ("MuscularSystem100.fbx", "Rectus femoris muscle.r", "Quadriceps", "muscle", 1500),
    ("MuscularSystem100.fbx", "Vastus lateralis muscle.r", "Quadriceps", "muscle", 1500),
    ("MuscularSystem100.fbx", "Vastus medialis muscle.r", "Quadriceps", "muscle", 1200),
    ("MuscularSystem100.fbx", "Vastus intermedius muscle.r", "Quadriceps", "muscle", 900),
    ("MuscularSystem100.fbx", "Rectus femoris muscle.l", "Quadriceps", "muscle", 1500),
    ("MuscularSystem100.fbx", "Vastus lateralis muscle.l", "Quadriceps", "muscle", 1500),
    ("MuscularSystem100.fbx", "Vastus medialis muscle.l", "Quadriceps", "muscle", 1200),
    ("MuscularSystem100.fbx", "Vastus intermedius muscle.l", "Quadriceps", "muscle", 900),
]


# Les muscles superficiels du corps entier (couche « Muscles »), et les os longs
# qui servent seulement de reperes pour recaler les membres.
MUSCLES = ['Sternocostal head of pectoralis major muscle', 'Clavicular head of pectoralis major muscle', '(Abdominal part of pectoralis major muscle)', 'Acromial part of deltoid muscle', 'Clavicular part of deltoid muscle', 'Scapular spinal part of deltoid muscle', 'Long head of biceps brachii', 'Short head of biceps brachii', 'Brachialis muscle', 'Lateral head of triceps brachii', 'Long head of triceps brachii', 'Brachioradialis muscle', 'Extensor carpi radialis longus', 'Flexor carpi radialis', 'Palmaris longus muscle', 'Rectus abdominis muscle', 'External abdominal oblique muscle', 'Serratus anterior muscle', 'Latissimus dorsi muscle', 'Descending part of trapezius muscle', 'Transverse part of trapezius muscle', 'Ascending part of trapezius muscle', 'Infraspinatus muscle', 'Teres major muscle', 'Sternocleidomastoid muscle', 'Temporalis muscle', 'Superficial part of masseter', 'Frontalis muscle', 'Gluteus maximus muscle', 'Gluteus medius muscle', 'Tensor fasciae latae', 'Sartorius muscle', 'Gracilis muscle', 'Adductor longus', 'Long head of biceps femoris', 'Semitendinosus muscle', 'Semimembranosus muscle', 'Medial head of gastrocnemius', 'Lateral head of gastrocnemius', 'Soleus muscle', 'Tibialis anterior muscle', 'Fibularis longus muscle', 'Extensor digitorum longus']

BRAS = ("deltoid", "biceps brachii", "triceps", "brachialis", "brachioradialis", "carpi", "palmaris")
JAMBE = ("gluteus", "tensor", "sartorius", "gracilis", "adductor", "femoris", "semitendinosus", "semimembranosus",
         "gastrocnemius", "soleus", "tibialis", "fibularis", "extensor digitorum")


def groupe(nom):
    n = nom.lower()
    return "bras" if any(k in n for k in BRAS) else "jambe" if any(k in n for k in JAMBE) else "tronc"


for _m in MUSCLES:
    for _c in ("l", "r"):
        PRISES.append(("MuscularSystem100.fbx", "%s.%s" % (_m, _c), "Muscle_" + groupe(_m), "muscle_sup", 420))
# Les os du bras, montrés pour eux-mêmes (organe « Os du bras ») : ils suivent
# le bras comme les muscles. Rangés après tout le reste, pour que les fichiers
# déjà produits gardent leur numéro.
OS_BRAS = {"Humerus": 1400, "Radius": 700, "Ulna": 800}
for _c in ("l", "r"):
    for _o, _b in OS_BRAS.items():
        PRISES.append(("SkeletalSystem100.fbx", "%s.%s" % (_o, _c), _o, "bone", _b))
for _c in ("l", "r"):
    for _o in ("Humerus", "Radius", "Femur", "Tibia"):
        PRISES.append(("SkeletalSystem100.fbx", "%s.%s" % (_o, _c), "Os_" + _o + "_" + _c, "repere", 400))


def charge(fichier, voulus):
    """Importe un FBX et ne garde que les objets demandes."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(FBX, fichier))
    pris = {}
    for ob in list(bpy.context.scene.objects):
        if ob.type == "MESH" and ob.name in voulus:
            pris[ob.name] = ob
        elif ob.type == "MESH":
            bpy.data.objects.remove(ob, do_unlink=True)
    manquants = set(voulus) - set(pris)
    if manquants:
        print("MANQUE dans %s : %s" % (fichier, ", ".join(sorted(manquants))))
    return pris


def referme(me):
    """Bouche les orifices des organes.

    L'atlas modelise les organes comme des surfaces ouvertes la ou un vaisseau
    ou un conduit se branche : le coeur a ses orifices valvulaires, l'estomac
    son cardia et son pylore. C'est anatomiquement juste, mais une coque
    ouverte se rend comme un trou sombre, et le test de confinement n'a plus
    de sens dessus. On les referme.
    """
    bm = bmesh.new()
    bm.from_mesh(me)
    bords = [e for e in bm.edges if len(e.link_faces) != 2]
    if bords:
        bmesh.ops.holes_fill(bm, edges=bords, sides=0)
        restants = sum(1 for e in bm.edges if len(e.link_faces) != 2)
        if restants:
            # holes_fill laisse parfois des bords tordus : on triangule ce
            # qui reste plutot que de livrer un maillage perce.
            bmesh.ops.triangle_fill(
                bm, use_beauty=True,
                edges=[e for e in bm.edges if len(e.link_faces) != 2])
    bm.to_mesh(me)
    bm.free()
    return me


def decime(ob, budget):
    n = len(ob.data.polygons)
    if n <= budget:
        return ob.data
    d = ob.modifiers.new("dec", "DECIMATE")
    d.ratio = budget / n
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    # une même pièce peut être prise deux fois (l'humérus : os montré, puis repère) :
    # la décimation ne doit pas s'empiler
    ob.modifiers.remove(d)
    return me


def main():
    os.makedirs(SORTIE, exist_ok=True)
    par_fichier = {}
    for fichier, source, _, _, _ in PRISES:
        par_fichier.setdefault(fichier, set()).add(source)

    brut = []   # (nom, matiere, [(co...)], [face...])
    apres = []  # les os du bras, ajoutés en fin de liste
    for fichier, voulus in par_fichier.items():
        pris = charge(fichier, voulus)
        for f2, source, nom, matiere, budget in PRISES:
            if f2 != fichier or source not in pris:
                continue
            ob = pris[source]
            me = referme(decime(ob, budget))
            M = ob.matrix_world
            co = [M @ v.co for v in me.vertices]
            faces = [tuple(p.vertices) for p in me.polygons]
            (apres if nom in OS_BRAS else brut).append((nom, matiere, co, faces))
            print("PRIS %-34s -> %-10s %6d -> %5d faces" % (
                source[:34], nom, len(ob.data.polygons), len(faces)))

    brut += apres
    if not brut:
        raise SystemExit("rien d'importe")

    # Tous ces fichiers viennent du meme corps source, donc un seul calage
    # vaut pour l'ensemble. On fait correspondre deux reperes anatomiques :
    # le sommet du bloc (apex pulmonaire) et son fond (plancher pelvien).
    # Le calage se fait sur les viscères seuls : le sternum suit, sans peser.
    pts = [p for _, m, co, _ in brut if m not in ("bone", "muscle", "muscle_sup", "repere") for p in co]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    # Le cerveau fait monter le bloc jusqu'au crane : le calage se fait donc
    # sur toute la hauteur cerveau -> plancher pelvien, pas sur les visceres.
    haut_cible = B.YEUX + 0.42          # sommet du crane interieur
    bas_cible = B.CROTCH - 0.42         # plancher pelvien
    k = (haut_cible - bas_cible) / (mx.z - mn.z)
    T = (Matrix.Translation(Vector((0, 0, bas_cible)))
         @ Matrix.Scale(k, 4)
         @ Matrix.Translation(-Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))))
    print("CALAGE facteur %.4f, bloc %.3f -> %.3f" % (k, mn.z, mx.z))

    # Le corps se charge MAINTENANT : chaque import FBX reinitialise la scene
    # et effacerait un corps charge plus tot.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    B.BVH = None
    B.build_flesh(bpy.context.scene.collection)

    # Le tronc de notre corps n'est pas centre sur y=0 : on mesure son centre
    # au nombril et on y glisse le bloc, sinon les visceres reculent dans le
    # dos. Mesure plutot que valeur ecrite en dur.
    vs = [v.co for v in B.CORPS.data.vertices]
    tronc = [v for v in vs if abs(v.z - B.NAVEL) < 0.12 and abs(v.x) < 0.8]
    dy = (min(v.y for v in tronc) + max(v.y for v in tronc)) / 2
    T = Matrix.Translation(Vector((0, dy, 0))) @ T
    centre_bloc = T @ Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, (mn.z + mx.z) / 2))
    T = (Matrix.Translation(centre_bloc) @ Matrix.Scale(0.965, 4)
         @ Matrix.Translation(-centre_bloc)) @ T
    print("GLISSE profondeur %.3f (centre du tronc au nombril)" % dy)

    # Le cerveau se cale a part : sa position par rapport aux visceres depend
    # de la longueur du cou, qui n'est pas la meme d'un corps a l'autre. On
    # mesure la boite cranienne sur NOTRE crane, sur les trois axes, et on y
    # fait entrer le cerveau. Le centrer sur la moyenne des sommets du crane
    # ne marchait pas : l'occiput biaise cette moyenne vers l'arriere, donc le
    # cerveau ressortait par le front.
    cerv = [p for _, m, co, _ in brut if m == "brain" for p in co]
    cmn = Vector((min(p.x for p in cerv), min(p.y for p in cerv), min(p.z for p in cerv)))
    cmx = Vector((max(p.x for p in cerv), max(p.y for p in cerv), max(p.z for p in cerv)))

    bas = B.YEUX - 0.04
    haut = max(v.z for v in vs) - 0.13
    boite = [v for v in vs if bas - 0.05 < v.z < haut + 0.05]
    marge = 0.085
    cible_mn = Vector((min(v.x for v in boite) + marge,
                       min(v.y for v in boite) + marge, bas))
    cible_mx = Vector((max(v.x for v in boite) - marge,
                       max(v.y for v in boite) - marge, haut))
    kc = min((cible_mx[i] - cible_mn[i]) / (cmx[i] - cmn[i]) for i in range(3))
    Tc = (Matrix.Translation((cible_mn + cible_mx) / 2) @ Matrix.Scale(kc, 4)
          @ Matrix.Translation(-(cmn + cmx) / 2))
    print("CERVEAU facteur %.3f, boite cranienne x+-%.2f y %.2f..%.2f z %.2f..%.2f" % (
        kc, cible_mx.x, cible_mn.y, cible_mx.y, cible_mn.z, cible_mx.z))

    # Les muscles des membres ne peuvent pas suivre le calage du tronc : notre
    # corps est en pose « A » (bras et jambes ecartes), l'atlas en position
    # anatomique (bras le long du corps). On les recale donc comme on
    # habille un squelette : chaque os long de l'atlas (humerus, radius, femur,
    # tibia) est envoye sur le segment correspondant de NOTRE squelette
    # (articulations lues dans le modele), et chaque sommet suit les deux
    # segments les plus proches, avec un poids qui decroit avec la distance.
    os_pts = {nom: [T @ p for p in co] for nom, m, co, _ in brut if m == "repere"}

    def bout(pts, haut, medial=False):
        z0, z1 = min(p.z for p in pts), max(p.z for p in pts)
        L = z1 - z0
        sel = [p for p in pts if (p.z > z1 - 0.05 * L if haut else p.z < z0 + 0.05 * L)]
        if medial:
            mx = sorted(abs(p.x) for p in sel)
            lim = mx[len(mx) // 2]
            sel = [p for p in sel if abs(p.x) <= lim]
        return sum(sel, Vector()) / len(sel)

    J = B.REPERES
    segments = []
    if os_pts:
        hum = os_pts.get("Os_Humerus_l", [])
        cote = {"l": "l", "r": "r"}
        if hum and sum(p.x for p in hum) / len(hum) < 0:
            cote = {"l": "r", "r": "l"}     # l'atlas et notre corps n'ont pas la meme gauche
        for c in ("l", "r"):
            b = cote[c]
            h, r, f, t = (os_pts["Os_%s_%s" % (o, c)] for o in ("Humerus", "Radius", "Femur", "Tibia"))
            segments += [
                (bout(h, True), bout(h, False), J[b + "-shoulder"], J[b + "-elbow"]),
                (bout(h, False), bout(r, False), J[b + "-elbow"], J[b + "-hand"]),
                (bout(f, True, medial=True), bout(f, False), J[b + "-upper-leg"], J[b + "-knee"]),
                (bout(f, False), bout(t, False), J[b + "-knee"], J[b + "-ankle"]),
            ]
        # le tronc : deja cale, il ne bouge pas
        segments.append((Vector((0, J["pelvis"].y, J["pelvis"].z)), Vector((0, J["neck"].y, J["neck"].z)),
                         Vector((0, J["pelvis"].y, J["pelvis"].z)), Vector((0, J["neck"].y, J["neck"].z))))
        print("SQUELETTE %d segments recales (gauche atlas -> %s)" % (len(segments), cote["l"]))

    def transfo(a1, b1, a2, b2):
        d1, d2 = b1 - a1, b2 - a2
        q = d1.normalized().rotation_difference(d2.normalized())
        k = d2.length / max(1e-6, d1.length)
        return lambda p: a2 + q @ ((p - a1) * k)

    fonctions = [transfo(*sg) for sg in segments]

    def distance(p, a, b):
        ab = b - a
        u = max(-0.15, min(1.15, (p - a).dot(ab) / max(1e-9, ab.length_squared)))
        return (a + ab * u - p).length

    # un muscle du tronc ne suit pas le bras : seuls les segments de son
    # groupe peuvent l'entrainer (ordre : bras, avant-bras, cuisse, jambe par
    # cote, puis le tronc)
    PERMIS = {"bras": [0, 1, 4, 5, 8], "jambe": [2, 3, 6, 7, 8], "tronc": [8]}

    def peau(p, groupe="tronc"):
        ok = PERMIS[groupe]
        ds = [distance(p, a, b) if i in ok else 1e9 for i, (a, b, _, _) in enumerate(segments)]
        ordre = sorted(range(len(ds)), key=lambda i: ds[i])[:2]
        w = [1.0 / (ds[i] ** 4 + 1e-4) for i in ordre]
        tot = sum(w)
        return sum((fonctions[i](p) * (wi / tot) for i, wi in zip(ordre, w)), Vector())

    total = 0
    index = []
    index_m = []
    os.makedirs(SORTIE_M, exist_ok=True)
    for i, (nom, matiere, co, faces) in enumerate(brut):
        M = Tc if matiere == "brain" else T
        place = [M @ p for p in co]
        if (matiere in ("muscle", "muscle_sup") or nom in OS_BRAS) and segments:
            g = "bras" if nom in OS_BRAS else "jambe" if nom == "Quadriceps" else nom.split("_")[-1]
            place = [peau(p, g) for p in place]
        if matiere == "repere":
            continue
        dossier = SORTIE_M if matiere == "muscle_sup" else SORTIE
        chemin = os.path.join(dossier, "%02d_%s.obj" % (i, nom))
        with open(chemin, "w", encoding="utf-8") as f:
            f.write("# %s — atlas Z-Anatomy / BodyParts3D, CC-BY-SA. Voir LICENCE.txt\n" % nom)
            f.write("o %s\n" % nom)
            for p in place:
                f.write("v %.5f %.5f %.5f\n" % (p.x, p.y, p.z))
            for face in faces:
                f.write("f " + " ".join(str(j + 1) for j in face) + "\n")
        (index_m if matiere == "muscle_sup" else index).append({"fichier": os.path.basename(chemin), "nom": nom,
                      "matiere": matiere, "faces": len(faces)})
        total += len(faces)

    import json
    with open(os.path.join(SORTIE, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, indent=1, ensure_ascii=False)
    with open(os.path.join(SORTIE_M, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index_m, f, indent=1, ensure_ascii=False)
    print("TOTAL %d organes, %d muscles, %d faces" % (len(index), len(index_m), total))

    with open(os.path.join(SORTIE, "LICENCE.txt"), "w", encoding="utf-8") as f:
        f.write(
            "ATTENTION : licence differente de celle du corps.\n\n"
            "Ces maillages derivent de :\n"
            "  BodyParts3D, The Database Center for Life Science — CC-BY-SA 2.1 Japon\n"
            "  Z-Anatomy, atlas d'anatomie libre — CC-BY-SA 4.0\n\n"
            "Obligations : attribuer les deux sources, et redistribuer tout\n"
            "derive du modele sous la meme licence.\n\n"
            "Le corps (../corps_base.obj) est en CC0 et le reste : les organes\n"
            "sont exportes dans organes.glb, separe de corps.glb, pour que les\n"
            "deux licences ne se melangent pas dans un meme fichier.\n\n"
            "CC-BY-SA n'est pas un copyleft logiciel : le code de l'application\n"
            "qui affiche ces modeles n'est pas affecte.\n")
    print("ECRIT LICENCE.txt")


if __name__ == "__main__":
    main()
