"""Importe la base humaine CC0 de MakeHuman dans le projet.

Pourquoi une base importee plutot que de la geometrie generee : un corps
humain realiste n'est jamais ecrit en code. Il est scanne sur une personne ou
sculpte a la main, sommet par sommet. Les ellipses loftees de la version
precedente donnaient un mannequin, et aucune finesse de maillage n'y changeait
rien — le probleme etait la methode, pas la resolution.

Licence : les maillages de MakeHuman sont en CC0 (domaine public, usage
commercial inclus, sans attribution obligatoire). Verifie dans
LICENSE.ASSETS.md du depot. MB-Lab a ete ecarte : ses maillages sont en
AGPL-3.0, qui se declenche sur l'usage reseau et obligerait a publier le
source de l'application qui les sert.

Le fichier base.obj contient trois familles de groupes :
  - body        : la peau, le seul maillage qu'on garde
  - helper-*    : des supports pour vetements, cheveux, dents, yeux
  - joint-*     : de petits cubes dont le centre donne un repere anatomique

Ces joints sont une aubaine : au lieu de deviner la hauteur du nombril ou des
epaules a partir d'un canon, on lit les reperes dans le modele lui-meme.

    python3 import_base.py [chemin/vers/base.obj]
"""

import json
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, "base")
HAUTEUR = 10.0  # on garde l'echelle du reste du projet


def lire_obj(chemin):
    """Renvoie (sommets, {groupe: [faces]}). Les faces sont des indices 0-based."""
    sommets = []
    groupes = {}
    courant = None
    with open(chemin, "r", encoding="utf-8", errors="replace") as f:
        for ligne in f:
            if ligne.startswith("v "):
                _, x, y, z = ligne.split()[:4]
                # MakeHuman est en Y vers le haut ; Blender est en Z vers le
                # haut. (x, y, z) devient (x, -z, y).
                sommets.append((float(x), -float(z), float(y)))
            elif ligne.startswith("g "):
                courant = ligne[2:].strip()
                groupes.setdefault(courant, [])
            elif ligne.startswith("f ") and courant is not None:
                face = [int(t.split("/")[0]) - 1 for t in ligne.split()[1:]]
                groupes[courant].append(face)
    return sommets, groupes


def centre(sommets, faces):
    idx = {i for face in faces for i in face}
    if not idx:
        return None
    n = len(idx)
    return tuple(sum(sommets[i][k] for i in idx) / n for k in range(3))


def main():
    source = sys.argv[1] if len(sys.argv) > 1 else \
        "/tmp/mh/makehuman/data/3dobjs/base.obj"
    sommets, groupes = lire_obj(source)
    corps = groupes.get("body")
    if not corps:
        raise SystemExit("pas de groupe 'body' dans %s" % source)

    # Normalisation : hauteur 10, pieds au sol, centre sur l'axe. La meme
    # transformation s'applique aux reperes, sinon ils se decalent du corps.
    utiles = {i for face in corps for i in face}
    zs = [sommets[i][2] for i in utiles]
    xs = [sommets[i][0] for i in utiles]
    ys = [sommets[i][1] for i in utiles]
    brute = max(zs) - min(zs)
    k = HAUTEUR / brute
    dx = (max(xs) + min(xs)) / 2
    dz = min(zs)

    def brut(p):
        return ((p[0] - dx) * k, p[1] * k, (p[2] - dz) * k)

    # Le centrage en profondeur se fait sur le TRONC, pas sur la boite
    # englobante : dans cette pose les bras pendent en avant et tirent le
    # centre de la boite vers l'avant, ce qui decale tout le corps vers
    # l'arriere et met les organes hors de la peau.
    tronc = [brut(sommets[i]) for i in utiles]
    tronc = [q for q in tronc if abs(q[0]) < 0.5 and 5.0 < q[2] < 8.0]
    tys = [q[1] for q in tronc]
    dy = (max(tys) + min(tys)) / 2
    print("CENTRAGE profondeur sur le tronc : %.3f (boite : %.3f)" % (
        dy, (max(ys) + min(ys)) / 2 * k))

    def place(p):
        q = brut(p)
        return (q[0], q[1] - dy, q[2])

    print("ECHELLE  hauteur brute %.3f -> %.1f (facteur %.4f)" % (brute, HAUTEUR, k))

    # Reindexation : on n'ecrit que les sommets que le corps utilise.
    ordre = sorted(utiles)
    neuf = {vieux: i + 1 for i, vieux in enumerate(ordre)}
    os.makedirs(SORTIE, exist_ok=True)
    obj = os.path.join(SORTIE, "corps_base.obj")
    with open(obj, "w", encoding="utf-8") as f:
        f.write("# Base humaine MakeHuman, groupe 'body' seul, CC0.\n")
        f.write("# Normalisee : hauteur %.1f, pieds en z=0, centree en x.\n" % HAUTEUR)
        f.write("o Corps\n")
        for vieux in ordre:
            f.write("v %.6f %.6f %.6f\n" % place(sommets[vieux]))
        for face in corps:
            f.write("f " + " ".join(str(neuf[i]) for i in face) + "\n")
    print("ECRIT %s  %d sommets, %d faces, %.1f Mo" % (
        os.path.basename(obj), len(ordre), len(corps),
        os.path.getsize(obj) / 1e6))

    reperes = {}
    for nom, faces in groupes.items():
        if not nom.startswith("joint-"):
            continue
        c = centre(sommets, faces)
        if c:
            reperes[nom[6:]] = [round(v, 4) for v in place(c)]
    chemin = os.path.join(SORTIE, "reperes.json")
    with open(chemin, "w", encoding="utf-8") as f:
        json.dump(reperes, f, indent=1, sort_keys=True)
    print("ECRIT reperes.json  %d reperes" % len(reperes))
    for k2 in ("head", "jaw", "neck", "l-shoulder", "spine-1", "spine-2",
               "spine-3", "spine-4", "pelvis", "l-upper-leg", "l-knee",
               "l-ankle", "l-eye"):
        if k2 in reperes:
            print("  %-12s %7.3f %7.3f %7.3f" % tuple([k2] + reperes[k2]))

    with open(os.path.join(SORTIE, "LICENCE.txt"), "w", encoding="utf-8") as f:
        f.write(
            "corps_base.obj et reperes.json derivent de la base humaine de\n"
            "MakeHuman (github.com/makehumancommunity/makehuman),\n"
            "fichier makehuman/data/3dobjs/base.obj, groupe 'body'.\n\n"
            "Licence des donnees MakeHuman : Creative Commons CC0 1.0\n"
            "(LICENSE.ASSETS.md du depot). Domaine public : usage commercial\n"
            "inclus, aucune attribution obligatoire, aucune contamination de\n"
            "la licence du projet.\n\n"
            "Le code de MakeHuman est sous AGPL, mais aucun code n'est repris\n"
            "ici : seules les donnees CC0 le sont.\n\n"
            "MB-Lab a ete ecarte : ses maillages sont en AGPL-3.0, qui se\n"
            "declenche sur l'usage reseau et obligerait a publier le source\n"
            "de toute application qui les sert.\n")
    print("ECRIT LICENCE.txt")


if __name__ == "__main__":
    main()
