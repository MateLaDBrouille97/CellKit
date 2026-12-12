"""CellKit — les bacteries et les champignons, en 3D.

Specimens (niveau organisme / colonie) :
  specimens/bacteries.glb   boite de Petri : biofilm de Bacillus subtilis
                            (plisse, mat) et colonie d'Escherichia coli (lisse,
                            brillante), sur gelose
  specimens/champignon.glb  champignon de Paris (Agaricus bisporus) : chapeau,
                            lamelles, pied et anneau, et son mycelium dans le sol
  specimens/levure.glb      levures (Saccharomyces cerevisiae) qui bourgeonnent
  specimens/mycorhize.glb   racine de lis colonisee par un champignon
                            mycorhizien a arbuscules (Rhizophagus) : hyphes,
                            arbuscules, vesicules, spores. Bleu = coloration au
                            bleu trypan, la convention des laboratoires.

Cellules, une piece par .glb, coupees en deux comme les autres :
  cell_bact/   Escherichia coli (Gram negatif)
  cell_fungi/  levure

Usage : python3 microbes.py
"""

import math
import os
import random
import sys

sys.argv = [sys.argv[0]]
import cellkit_blender as ck  # noqa: E402
import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402

ICI = os.path.dirname(os.path.abspath(__file__))
rnd = random.Random(7)


# --------------------------------------------------------------- outils ---
def objet(coll, bm, nom, hexcol, lisse=True, epaisseur=0.0, **kw):
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = lisse
    me.materials.append(ck.material("mx_" + nom.split("_")[0] + hexcol, hexcol, **kw))
    ob = bpy.data.objects.new(nom, me)
    coll.objects.link(ob)
    if epaisseur:
        m = ob.modifiers.new("ep", "SOLIDIFY")
        m.thickness, m.offset = epaisseur, -1
    return ob


def coupe(bm, n=(0, -1, 0)):
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                           plane_co=(0, 0, 0), plane_no=n, clear_outer=True)


def sphere(r, loc=(0, 0, 0), sc=(1, 1, 1), seg=(24, 12)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    bmesh.ops.scale(bm, vec=Vector(sc), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def tube(bm, pts, r, seg=6):
    """Ajoute a bm un tube passant par pts (segments + rotules)."""
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        d = b - a
        L = d.length
        if L < 1e-5:
            continue
        geom = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=L)
        vs = geom["verts"]
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        bmesh.ops.transform(bm, matrix=q.to_matrix().to_4x4(), verts=vs)
        bmesh.ops.translate(bm, vec=(a + b) / 2, verts=vs)
    return bm


def capsule(R, L, seg=40, rings=20):
    """Batonnet a bouts hemispheriques, couche selon x (longueur totale L)."""
    bm = sphere(R, seg=(seg, rings))
    demi = L / 2 - R
    for v in bm.verts:
        v.co.x += demi if v.co.x > 0 else -demi
    return bm


def lathe(profil, seg=48):
    """Revolution autour de z d'un profil [(r, z)]."""
    bm = bmesh.new()
    anneaux = []
    for r, z in profil:
        anneau = [bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z))
                  for k in range(seg)]
        anneaux.append(anneau)
    for a, b in zip(anneaux, anneaux[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    return bm


def disque_polaire(R, hauteur, rayon_bord, n_r=40, n_t=160, centre=(0, 0, 0)):
    """Une colonie : disque polaire dont la hauteur et le bord sont donnes
    par des fonctions (r_norm, theta)."""
    bm = bmesh.new()
    cx, cy, cz = centre
    grille = []
    for i in range(n_r + 1):
        u = i / n_r
        ligne = []
        for k in range(n_t):
            th = 2 * math.pi * k / n_t
            rr = R * rayon_bord(th) * u
            ligne.append(bm.verts.new((cx + rr * math.cos(th), cy + rr * math.sin(th), cz + hauteur(u, th))))
        grille.append(ligne)
    for i in range(n_r):
        for k in range(n_t):
            a, b = grille[i], grille[i + 1]
            bm.faces.new((a[k], a[(k + 1) % n_t], b[(k + 1) % n_t], b[k]))
    # dessous plat, pour fermer
    bas = [bm.verts.new((v.co.x, v.co.y, cz)) for v in grille[-1]]
    bm.faces.new(list(reversed(bas)))
    for k in range(n_t):
        bm.faces.new((grille[-1][k], bas[k], bas[(k + 1) % n_t], grille[-1][(k + 1) % n_t]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return bm


# ------------------------------------------------------------ specimens ---
def bacteries(c):
    """Une boite de Petri de 9 cm (rayon 4,5 unites)."""
    bm = lathe([(0.0, 0.0), (4.5, 0.0), (4.5, 0.75), (4.42, 0.75), (4.42, 0.06), (0.0, 0.06)], seg=96)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    objet(c, bm, "Boite", "#DCE7EA", alpha=0.22, rough=0.05, coat=1.0)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=96, radius1=4.4, radius2=4.4, depth=0.42)
    bmesh.ops.translate(bm, vec=(0, 0, 0.27), verts=bm.verts)
    objet(c, bm, "Gelose", "#D8B55E", alpha=0.82, rough=0.15, coat=0.6, sss=0.3)
    top = 0.48

    # Bacillus subtilis sur milieu MSgg : colonie plate, MATE et hydrophobe,
    # creusee de plis radiaux (la matrice TasA/EPS se gondole en poussant).
    def h_bs(u, th):
        base = 0.16 * (1 - u ** 3)
        plis = 0.11 * max(0.0, math.sin(th * 13 + 4.5 * u + 2 * noise.noise(Vector((u * 3, th, 0.5))))) ** 2 * (0.35 + u)
        rides = 0.035 * noise.noise(Vector((math.cos(th) * u * 9, math.sin(th) * u * 9, 1.3)))
        return base + (plis + rides) * (1 - u ** 8)
    bord = lambda th: 1 + 0.07 * math.sin(7 * th + 1) + 0.04 * math.sin(17 * th) + 0.03 * noise.noise(Vector((math.cos(th) * 3, math.sin(th) * 3, 2)))
    bm = disque_polaire(2.05, h_bs, bord, n_r=46, n_t=220, centre=(-1.65, 0.55, top))
    objet(c, bm, "Biofilm_subtilis", "#E8DFC4", rough=0.92)

    # Escherichia coli : colonie ronde, bombee, a bord entier, luisante.
    h_ec = lambda u, th: 0.24 * max(0.0, 1 - u * u) ** 0.55
    bm = disque_polaire(1.25, h_ec, lambda th: 1 + 0.01 * math.sin(5 * th), n_r=28, n_t=120, centre=(2.05, -0.95, top))
    objet(c, bm, "Colonie_coli", "#EFE6D0", rough=0.18, coat=0.8, sss=0.3)
    # quelques colonies filles, plus petites
    for (x, y, r) in [(2.9, 1.4, 0.42), (1.1, -2.6, 0.33), (3.3, -2.3, 0.28)]:
        bm = disque_polaire(r, h_ec, lambda th: 1.0, n_r=10, n_t=40, centre=(x, y, top))
        objet(c, bm, "Colonie_coli_petite", "#EFE6D0", rough=0.18, coat=0.8, sss=0.3)


def mycelium_reseau(rng, depart, n, prof, rayon_sol):
    """Un reseau d'hyphes qui part de la base du pied et explore le sol."""
    segs = []
    pile = [(Vector(depart), Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), -0.6)).normalized(), 0)]
    while pile and len(segs) < n:
        p, d, g = pile.pop(0)
        pts = [p]
        for _ in range(rng.randint(4, 9)):
            d = (d + Vector((rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), rng.uniform(-0.25, 0.15)))).normalized()
            q = pts[-1] + d * rng.uniform(0.25, 0.45)
            q.z = max(-prof, min(-0.08, q.z))
            if Vector((q.x, q.y)).length > rayon_sol - 0.1:
                break
            pts.append(q)
        if len(pts) > 1:
            segs.append((pts, max(0.022, 0.06 - 0.01 * g)))
            for _ in range(3 if g < 4 else 2):
                if rng.random() < 0.9:
                    k = rng.randint(1, len(pts) - 1)
                    pile.append((pts[k], (d + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), 0))).normalized(), g + 1))
    return segs


def champignon(c):
    R_SOL = 3.6
    # le sol, en coupe : on voit le mycelium au travers
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=72, radius1=R_SOL, radius2=R_SOL, depth=3.0)
    bmesh.ops.translate(bm, vec=(0, 0, -1.5), verts=bm.verts)
    objet(c, bm, "Sol", "#6E4C33", alpha=0.42, rough=0.95)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=72, radius1=R_SOL + 0.02, radius2=R_SOL + 0.02, depth=0.08)
    bmesh.ops.translate(bm, vec=(0, 0, 0.0), verts=bm.verts)
    objet(c, bm, "Sol_litiere", "#5A3E2A", rough=1.0)

    bm = bmesh.new()
    for pts, r in mycelium_reseau(rnd, (0, 0, -0.1), 420, 2.8, R_SOL):
        tube(bm, pts, r, seg=5)
    # cordons myceliens (rhizomorphes), plus epais
    for k in range(5):
        a = k * 2 * math.pi / 5 + 0.3
        pts = [Vector((0, 0, -0.15))]
        for j in range(1, 9):
            pts.append(Vector((math.cos(a) * j * 0.38 + rnd.uniform(-0.1, 0.1), math.sin(a) * j * 0.38 + rnd.uniform(-0.1, 0.1), -0.2 - j * 0.12)))
        tube(bm, pts, 0.07, seg=7)
    objet(c, bm, "Mycelium", "#F3EFE4", rough=0.7, sss=0.2)

    # le pied : un peu renfle a la base, plein, blanc
    prof = [(0.0, -0.05), (0.62, -0.05), (0.66, 0.25), (0.58, 0.9), (0.5, 2.0), (0.46, 3.2), (0.44, 3.75), (0.0, 3.75)]
    objet(c, lathe(prof), "Pied", "#EEE7DA", rough=0.6, sss=0.25)
    # l'anneau : reste du voile partiel qui fermait les lamelles
    prof = [(0.47, 3.05), (0.62, 2.98), (0.82, 2.82), (0.86, 2.78), (0.62, 2.92), (0.47, 3.12)]
    objet(c, lathe(prof), "Pied_anneau", "#E9E1D2", rough=0.7)
    # le chapeau : convexe, la marge legerement enroulee
    prof = []
    for i in range(0, 25):
        t = i / 24
        a = t * math.pi / 2
        prof.append((2.45 * math.sin(a) + 0.0, 3.75 + 1.55 * math.cos(a) ** 0.9))
    prof += [(2.5, 3.65), (2.38, 3.55), (2.2, 3.62), (0.5, 3.8), (0.0, 3.8)]
    bm = lathe(prof[::-1], seg=72)
    for v in bm.verts:   # petites ecailles brunes, irregularite
        v.co += v.normal * 0.02 * noise.noise(v.co * 3.0)
    objet(c, bm, "Chapeau", "#D8C2A2", rough=0.75, sss=0.15)
    # les lamelles : lames radiales, brun-rose a maturite (spores brunes)
    bm = bmesh.new()
    n = 96
    for k in range(n):
        a = 2 * math.pi * k / n
        r0 = 0.55 if k % 2 == 0 else (1.15 if k % 4 == 1 else 1.7)
        r1 = 2.3
        geom = bmesh.ops.create_cube(bm, size=1.0)
        vs = geom["verts"]
        bmesh.ops.scale(bm, vec=((r1 - r0), 0.022, 0.42), verts=vs)
        for v in vs:   # la lame est plus haute au milieu qu'aux bouts
            u = (v.co.x + (r1 - r0) / 2) / (r1 - r0)
            if v.co.z < 0:
                v.co.z *= 0.35 + 1.4 * math.sin(math.pi * min(1, max(0, u)))
        bmesh.ops.translate(bm, vec=((r0 + r1) / 2, 0, 3.62), verts=vs)
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(a, 3, "Z"), verts=vs)
    objet(c, bm, "Chapeau_lamelles", "#7B5243", lisse=False, rough=0.85)


def levure(c):
    """Quelques levures qui bourgeonnent ; cicatrices de bourgeonnement."""
    meres = [((0, 0, 0), 1.0), ((2.3, 0.4, 0.3), 0.95), ((1.0, 2.0, -0.4), 0.9),
             ((-1.8, 1.4, 0.5), 1.05), ((-0.6, -2.1, 0.2), 0.92), ((2.2, -1.8, -0.3), 0.88)]
    for i, (p, r) in enumerate(meres):
        p = Vector(p)
        objet(c, sphere(r, p, (1.12, 1.0, 1.0)), "Levure", "#EEE4C6", rough=0.45, sss=0.35)
        # un bourgeon, a un pole
        d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.6, 0.6))).normalized()
        br = r * rnd.uniform(0.35, 0.7)
        objet(c, sphere(br, p + d * (r * 1.05 + br * 0.85), (1.05, 1, 1)), "Levure_bourgeon", "#F1E9CF", rough=0.45, sss=0.35)
        # cicatrices de bourgeonnement (anneaux de chitine)
        for k in range(1 if i % 2 else 0):
            e = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))).normalized()
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=False, segments=20, radius1=0.13 * r, radius2=0.11 * r, depth=0.04)
            q = Vector((0, 0, 1)).rotation_difference(e)
            bmesh.ops.transform(bm, matrix=q.to_matrix().to_4x4(), verts=bm.verts)
            bmesh.ops.translate(bm, vec=p + Vector((e.x * 1.12, e.y, e.z)) * r, verts=bm.verts)
            objet(c, bm, "Levure_cicatrice", "#B9A57A", rough=0.6)


def mycorhize(c):
    """Une racine de lis, ouverte en long, colonisee par Rhizophagus."""
    L, R = 9.0, 1.15
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=R, radius2=R, depth=L)
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=bm.verts)
    coupe(bm)
    objet(c, bm, "Racine_hote", "#ECE4C8", alpha=0.45, rough=0.6, sss=0.3)
    # cylindre central (stele), pour situer
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.32, radius2=0.32, depth=L)
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=bm.verts)
    coupe(bm)
    objet(c, bm, "Racine_stele", "#D9C98E", rough=0.6)
    bleu, bleu_clair = "#3F6FB5", "#6F96CF"
    # hyphes intraradicales : courent entre les cellules du cortex
    bm = bmesh.new()
    for k in range(5):
        rr = rnd.uniform(0.55, 0.95)
        a0 = rnd.uniform(0.2, math.pi - 0.2)
        pts = []
        for j in range(40):
            x = -L / 2 + 0.3 + j * (L - 0.6) / 39
            a = a0 + 0.25 * math.sin(j * 0.5 + k)
            pts.append((x, rr * math.cos(a) * 0.4 + 0.0, rr * math.sin(a)))
        tube(bm, pts, 0.035, seg=5)
    objet(c, bm, "Mycorhize_hyphes", bleu, rough=0.5)
    # arbuscules : arbres d'hyphes fines, chacun DANS une cellule corticale
    bm = bmesh.new()
    for k in range(9):
        base = Vector((rnd.uniform(-3.6, 3.6), rnd.uniform(-0.1, 0.25), rnd.uniform(0.45, 0.85)))
        def branche(p, d, g):
            if g > 4:
                return
            q = p + d * (0.22 / (1 + g * 0.3))
            tube(bm, [p, q], 0.028 * (1 - g * 0.15), seg=4)
            for s in (-1, 1):
                nd = (d + Vector((s * 0.6, rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4)))).normalized()
                branche(q, nd, g + 1)
        branche(base, Vector((0, 0.3, 1)).normalized(), 0)
    objet(c, bm, "Mycorhize_arbuscules", bleu, rough=0.5)
    # vesicules de reserve (lipides)
    for k in range(5):
        p = (rnd.uniform(-4, 4), rnd.uniform(0.0, 0.3), rnd.uniform(-0.8, 0.8))
        objet(c, sphere(0.17, p, (1.5, 1, 1)), "Mycorhize_vesicules", bleu_clair, rough=0.4, sss=0.2)
    # myceilum extraradical et spores dans le sol
    bm = bmesh.new()
    tips = []
    for k in range(14):
        a = rnd.uniform(0, 2 * math.pi)
        p = Vector((rnd.uniform(-4, 4), R * math.cos(a), R * math.sin(a)))
        d = Vector((rnd.uniform(-0.3, 0.3), math.cos(a), math.sin(a))).normalized()
        pts = [p]
        for j in range(10):
            d = (d + Vector((rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3)))).normalized()
            pts.append(pts[-1] + d * 0.32)
        tube(bm, pts, 0.03, seg=4)
        tips.append(pts[-1])
    objet(c, bm, "Mycorhize_externe", bleu_clair, rough=0.5)
    for p in tips[::3]:
        objet(c, sphere(0.3, p, seg=(18, 10)), "Mycorhize_spores", "#E0BE62", rough=0.35, sss=0.3)


# -------------------------------------------------------------- cellules ---
def bact_part(nom, c):
    """Escherichia coli, ~2 x 0,8 µm, a l'echelle de la cellule animale."""
    Lc, Rc = 20.0, 4.3
    if nom == "membrane_externe":
        bm = capsule(Rc, Lc); coupe(bm)
        objet(c, bm, "Membrane_externe", "#D9A48C", epaisseur=0.16, rough=0.5, sss=0.2)
    elif nom == "paroi":
        bm = capsule(Rc - 0.3, Lc - 0.6); coupe(bm)
        objet(c, bm, "Peptidoglycane", "#C9B27A", epaisseur=0.12, rough=0.75)
    elif nom == "membrane":
        bm = capsule(Rc - 0.62, Lc - 1.24); coupe(bm)
        objet(c, bm, "Membrane_interne", "#E7B9A2", epaisseur=0.18, rough=0.45, sss=0.25)
    elif nom == "nucleoide":
        bm = bmesh.new()
        p = Vector((0, 0.6, 0))
        pts = [p.copy()]
        for _ in range(900):
            d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * 0.32
            q = pts[-1] + d
            # replie dans un ellipsoide central (le nucleoide n'a pas d'enveloppe)
            if (q.x / 6.0) ** 2 + ((q.y - 0.4) / 2.4) ** 2 + (q.z / 2.4) ** 2 > 1:
                q = pts[-1] - d * 0.5
            pts.append(q)
        tube(bm, pts[::2], 0.09, seg=4)
        coupe(bm)
        objet(c, bm, "Nucleoide", "#8E78C9", rough=0.5)
    elif nom == "ribosomes":
        for _ in range(140):
            while True:
                q = Vector((rnd.uniform(-8.5, 8.5), rnd.uniform(0.2, 3.3), rnd.uniform(-3.3, 3.3)))
                inside = (abs(q.x) < 6.5 and q.y ** 2 + q.z ** 2 < 3.3 ** 2) or (abs(q.x) - 6.5) ** 2 + q.y ** 2 + q.z ** 2 < 3.3 ** 2
                nucl = (q.x / 6.0) ** 2 + ((q.y - 0.4) / 2.4) ** 2 + (q.z / 2.4) ** 2 < 1
                if inside and not nucl:
                    break
            objet(c, sphere(0.2, q, seg=(8, 5)), "Ribosome", "#4F3F7A", rough=0.5)
    elif nom == "plasmide":
        for p in [Vector((6.0, 1.2, 1.4)), Vector((-6.6, 1.5, -1.0))]:
            bm = bmesh.new()
            pts = []
            for k in range(41):
                a = 2 * math.pi * k / 40
                pts.append(p + Vector((0.75 * math.cos(a), 0.12 * math.sin(3 * a), 0.75 * math.sin(a))))
            tube(bm, pts, 0.08, seg=5)
            objet(c, bm, "Plasmide", "#3FA27A", rough=0.45)
    elif nom == "flagelles":
        bm = bmesh.new()
        moteur = bmesh.new()
        for k, (x, a) in enumerate([(-6, 0.4), (-2, 2.2), (2.5, 1.2), (6, 2.6), (-8.6, 1.5)]):
            base = Vector((x, Rc * math.cos(a), Rc * math.sin(a)))
            if x < -8:
                base = Vector((-Lc / 2, 1.0, 0.5))
            d = (base - Vector((x * 0.6, 0, 0))).normalized()
            d = (d + Vector((-1.2, 0, 0))).normalized()     # les flagelles s'alignent en faisceau
            u = d.orthogonal().normalized()
            w = d.cross(u)
            pts = []
            for j in range(120):
                s = j * 0.22
                pts.append(base + d * s + (u * math.cos(s * 2.6) + w * math.sin(s * 2.6)) * 0.55 * min(1, s / 1.5))
            tube(bm, pts, 0.1, seg=5)
            # corps basal : un rotor dans la membrane
            g = bmesh.ops.create_cone(moteur, cap_ends=True, segments=16, radius1=0.45, radius2=0.45, depth=0.6)
            q = Vector((0, 0, 1)).rotation_difference(d)
            bmesh.ops.transform(moteur, matrix=q.to_matrix().to_4x4(), verts=g["verts"])
            bmesh.ops.translate(moteur, vec=base - d * 0.4, verts=g["verts"])
        objet(c, bm, "Flagelle", "#9A8F6A", rough=0.55)
        objet(c, moteur, "Moteur_flagellaire", "#5A5A60", rough=0.4)
    elif nom == "pili":
        bm = bmesh.new()
        for _ in range(46):
            a = rnd.uniform(0.05, math.pi - 0.05)
            x = rnd.uniform(-8, 8)
            base = Vector((x, Rc * math.cos(a) * 0.98, Rc * math.sin(a) * 0.98))
            n = Vector((0, math.cos(a), math.sin(a)))
            tube(bm, [base, base + n * rnd.uniform(1.8, 3.0)], 0.06, seg=4)
        objet(c, bm, "Pili", "#B8A67C", rough=0.6)


def fongi_part(nom, c):
    """Levure, ~5 µm : ellipsoide, paroi epaisse, grande vacuole."""
    A, B = 11.0, 9.0
    NOY = Vector((-3.2, 1.2, 1.0))
    VAC = Vector((3.4, 0.8, -0.6))
    if nom == "paroi":
        bm = sphere(1.0, sc=(A, B, B), seg=(48, 24)); coupe(bm)
        objet(c, bm, "Paroi_chitine", "#CFC09A", epaisseur=0.75, rough=0.8)
        # cicatrice de bourgeonnement : anneau de chitine
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=False, segments=28, radius1=2.0, radius2=1.7, depth=0.6)
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=bm.verts)
        bmesh.ops.translate(bm, vec=(A - 0.2, 0, 0), verts=bm.verts)
        coupe(bm)
        objet(c, bm, "Cicatrice", "#A89464", rough=0.7)
    elif nom == "membrane":
        bm = sphere(1.0, sc=(A - 0.85, B - 0.85, B - 0.85), seg=(48, 24)); coupe(bm)
        objet(c, bm, "Membrane", "#E7B9A2", epaisseur=0.2, rough=0.45, sss=0.25)
    elif nom == "noyau":
        bm = sphere(2.5, NOY, seg=(36, 18)); coupe(bm)
        objet(c, bm, "Noyau", "#C9B8EE", epaisseur=0.16, rough=0.4, sss=0.4)
        bm = sphere(1.1, NOY + Vector((-1.2, 0.6, 0.4)), (1, 0.55, 1)); coupe(bm)
        objet(c, bm, "Nucleole", "#6E58A8", rough=0.5)
    elif nom == "vacuole":
        bm = sphere(3.7, VAC, seg=(40, 20)); coupe(bm)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if len(e.link_faces) == 1], sides=0)
        objet(c, bm, "Vacuole", "#CDE2DF", alpha=0.65, rough=0.18, coat=0.4)
    elif nom == "mitochondries":
        # chez la levure, un reseau tubulaire sous la membrane
        for k in range(7):
            a = rnd.uniform(0.3, math.pi - 0.3)
            x0 = rnd.uniform(-7, 6)
            bm = bmesh.new()
            pts = []
            for j in range(10):
                x = x0 + j * 0.55
                rr = (B - 1.9) * math.sqrt(max(0.05, 1 - (x / (A - 1.5)) ** 2))
                aa = a + 0.08 * j
                pts.append((x, rr * math.cos(aa), rr * math.sin(aa)))
            tube(bm, pts, 0.42, seg=8)
            objet(c, bm, "Mitochondrie", "#F2A779", rough=0.45, sss=0.3)
    elif nom == "er":
        bm = sphere(1.0, NOY, (2.95, 2.95, 2.95), seg=(36, 18)); coupe(bm)
        objet(c, bm, "Enveloppe_RE", "#B8A3E6", epaisseur=0.1, rough=0.45, sss=0.2)
        # RE cortical : des feuillets plaques sous la membrane
        for k in range(6):
            a = rnd.uniform(0.2, math.pi - 0.2)
            x = rnd.uniform(-7.5, 7.5)
            rr = (B - 1.25) * math.sqrt(max(0.05, 1 - (x / (A - 1.2)) ** 2))
            p = Vector((x, rr * math.cos(a), rr * math.sin(a)))
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=1.6, radius2=1.6, depth=0.12)
            q = Vector((0, 0, 1)).rotation_difference(Vector((0, math.cos(a), math.sin(a))))
            bmesh.ops.transform(bm, matrix=q.to_matrix().to_4x4(), verts=bm.verts)
            bmesh.ops.translate(bm, vec=p, verts=bm.verts)
            objet(c, bm, "RE_cortical", "#B8A3E6", rough=0.45, sss=0.2)
    elif nom == "golgi":
        # citernes isolees et dispersees, comme chez la plante
        for k in range(6):
            p = Vector((rnd.uniform(-6, 7), rnd.uniform(1.0, 5.0), rnd.uniform(-4, 4)))
            if (p - VAC).length < 4.6 or (p - NOY).length < 3.2:
                continue
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=18, radius1=0.7, radius2=0.7, depth=0.14)
            bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rnd.uniform(0, 3), 3, "X"), verts=bm.verts)
            bmesh.ops.translate(bm, vec=p, verts=bm.verts)
            objet(c, bm, "Citerne_Golgi", "#3E8A6E", rough=0.45)
    elif nom == "gouttelettes":
        for k in range(5):
            p = Vector((rnd.uniform(-7, 7), rnd.uniform(0.6, 5), rnd.uniform(-4.5, 4.5)))
            if (p - VAC).length < 4.4 or (p - NOY).length < 3.0:
                continue
            objet(c, sphere(0.55, p, seg=(14, 8)), "Gouttelette_lipidique", "#F4E3A0", rough=0.25, coat=0.5)
    elif nom == "peroxysomes":
        for k in range(6):
            p = Vector((rnd.uniform(-7, 7), rnd.uniform(0.6, 5), rnd.uniform(-4.5, 4.5)))
            if (p - VAC).length < 4.3 or (p - NOY).length < 2.9:
                continue
            objet(c, sphere(0.38, p, seg=(12, 7)), "Peroxysome", "#B79BE8", rough=0.4)


BACT = ["membrane_externe", "paroi", "membrane", "nucleoide", "ribosomes", "plasmide", "flagelles", "pili"]
FONGI = ["paroi", "membrane", "noyau", "vacuole", "mitochondries", "er", "golgi", "gouttelettes", "peroxysomes"]


def exporte(nom, fn, dossier):
    os.makedirs(os.path.join(ICI, dossier), exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    c = ck.new_coll(nom)
    fn(c)
    ck.export_glb(os.path.join(ICI, dossier, nom + ".glb"), c)
    print("EXPORT %-28s %3d objets" % (dossier + "/" + nom, len(c.all_objects)))


if __name__ == "__main__":
    for nom, fn in [("bacteries", bacteries), ("champignon", champignon), ("levure", levure), ("mycorhize", mycorhize)]:
        exporte(nom, fn, "specimens")
    for p in BACT:
        exporte(p, lambda c, p=p: bact_part(p, c), "cell_bact")
    for p in FONGI:
        exporte(p, lambda c, p=p: fongi_part(p, c), "cell_fungi")
