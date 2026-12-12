"""
CellKit — générateur Blender
De la séquence d'ADN à la protéine repliée (fictive), plus la cellule en coupe.

Usage (Blender installé) :
    blender -b -P cellkit_blender.py -- --seq ATGTGC... --out ./export
Usage (module Python bpy) :
    python cellkit_blender.py --seq ATGTGC... --out ./export

Sorties dans --out :
    cellkit.blend        toutes les scènes, une collection par étape
    cell.glb             cellule animale en coupe
    dna.glb              double hélice B de la séquence
    translation.glb      ARNm + ribosome + chaîne naissante
    protein.glb          protéine repliée (trace Cα + chaînes latérales)
    cellkit_data.json    séquence, ARNm, protéine, structure secondaire, coordonnées
    render_*.png         aperçus (si --render)

Unités : 1 unité Blender = 1 nm pour l'ADN, l'ARNm et la protéine.
La cellule est à une échelle schématique (non réaliste en taille relative).
Le repliement est un modèle pédagogique fictif, pas une prédiction de structure.
"""
import argparse
import json
import math
import os
import sys

import bpy  # bpy avant bmesh (requis en mode module)
import bmesh
from mathutils import Matrix, Vector

# ----------------------------------------------------------------------------
# Biologie : code génétique, classes d'acides aminés, repliement fictif
# ----------------------------------------------------------------------------
CODE = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG"
IX = {"T": 0, "C": 1, "A": 2, "G": 3}
COMP = {"A": "T", "T": "A", "G": "C", "C": "G"}


def tr(codon):
    return CODE[IX[codon[0]] * 16 + IX[codon[1]] * 4 + IX[codon[2]]]


def aa_class(a):
    if a in "KRH":
        return "pos"
    if a in "DE":
        return "neg"
    if a in "AVLIMFWC":
        return "hyd"
    if a in "GP":
        return "spe"
    return "pol"


def translate(seq):
    prot, stopped = [], False
    if seq.startswith("ATG"):
        for i in range(0, len(seq) - 2, 3):
            a = tr(seq[i:i + 3])
            if a == "*":
                stopped = True
                break
            prot.append(a)
    return prot, stopped


def secondary(prot, hot=False, chaperone=True):
    ss = ["H" if a in "AELKMQR" else "E" if a in "VIYFTWC" else "L" for a in prot]
    i = 0
    while i < len(ss):
        j = i
        while j < len(ss) and ss[j] == ss[i]:
            j += 1
        if (ss[i] == "H" and j - i < 4) or (ss[i] == "E" and j - i < 2):
            for k in range(i, j):
                ss[k] = "L"
        i = j
    if hot and not chaperone:
        ss = ["L" if i % 3 == 0 else x for i, x in enumerate(ss)]
    return ss


def rot_axis(v, k, t):
    return Matrix.Rotation(t, 3, k) @ v


def fold(prot, ss, hydro=True, disulfide=True, chaperone=True, ph=7, temp=37):
    """Même modèle que la maquette : géométrie en Å."""
    hot, ph_ext = temp > 50, ph != 7
    pos, d = Vector((0, 0, 0)), Vector((1, 0, 0))
    pts, loop_n = [], 0
    segs, i = [], 0
    while i < len(ss):
        j = i
        while j < len(ss) and ss[j] == ss[i]:
            j += 1
        segs.append((ss[i], j - i))
        i = j
    for t, n in segs:
        up = Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))
        u = d.cross(up).normalized()
        w = d.cross(u)
        if t == "H":
            for k in range(n):
                c, a = pos + d * (1.5 * k), math.radians(100 * k)
                pts.append(c + u * (2.3 * math.cos(a)) + w * (2.3 * math.sin(a)))
            pos = pos + d * (1.5 * n)
        elif t == "E":
            for k in range(n):
                pts.append(pos + d * (3.3 * k) + w * (0.8 if k % 2 else -0.8))
            pos = pos + d * (3.3 * n)
        else:
            ax = Vector((0, 1, 0)) if loop_n % 2 == 0 else Vector((0, 0, 1))
            tot = (0.95 if hydro else 0.25) * math.pi
            for k in range(n):
                d = rot_axis(d, ax, tot / n).normalized()
                pos = pos + d * 3.0
                pts.append(pos.copy())
            loop_n += 1
    if not pts:
        return [], []
    cen = sum(pts, Vector()) / len(pts)
    f = (0.15 if hot and not chaperone else 0.35) if hydro else 0.0
    q = []
    for i, p in enumerate(pts):
        k = aa_class(prot[i])
        r = p.copy()
        if k == "hyd":
            r = p + (cen - p) * f
        elif hydro:
            r = p + (p - cen) * 0.08
        if ph_ext and k in ("pos", "neg"):
            r = cen + (r - cen) * 1.15
        if hot:
            a = 1.0 if chaperone else 3.2
            r = r + Vector((math.sin(i * 12.9) * a, math.cos(i * 7.3) * a, math.sin(i * 3.1 + 1) * a))
        q.append(r)
    cys = [i for i, a in enumerate(prot) if a == "C"]
    pairs = []
    if disulfide:
        a, b = 0, len(cys) - 1
        while a < b:
            pairs.append((cys[a], cys[b]))
            a, b = a + 1, b - 1
    for a, b in pairs:
        m = (q[a] + q[b]) / 2
        dd = (q[a] - q[b]).normalized()
        q[a], q[b] = m + dd * 2.4, m - dd * 2.4
    c2 = sum(q, Vector()) / len(q)
    return [p - c2 for p in q], pairs


def stability(prot, ss, pairs, hydro, chaperone, ph, temp):
    n_h = sum(1 for a in prot if aa_class(a) == "hyd")
    n_ch = sum(1 for a in prot if aa_class(a) in ("pos", "neg"))
    dg = -((n_h * 1.2 if hydro else 0) + ss.count("H") * 0.4 + ss.count("E") * 0.5 + len(pairs) * 2.5)
    if not hydro:
        dg += 6
    if temp > 50:
        dg += 4 if chaperone else 9
    if ph != 7:
        dg += n_ch * 0.8
    verdict = "stable" if dg < -8 else "fragile" if dg < -3 else "dépliée / agrégation"
    return round(dg, 1), verdict


# ----------------------------------------------------------------------------
# Blender : matériaux et constructeur de maillages
# ----------------------------------------------------------------------------
def srgb(h, a=1.0):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (*lin, a)


def set_input(node, names, value):
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = value
            return


def material(name, hexcol, rough=0.45, sss=0.0, alpha=1.0, coat=0.0, emit=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    col = srgb(hexcol)
    set_input(p, ["Base Color"], col)
    set_input(p, ["Roughness"], rough)
    if sss:
        set_input(p, ["Subsurface Weight", "Subsurface"], sss)
        set_input(p, ["Subsurface Radius"], (0.6, 0.4, 0.3))
    if coat:
        set_input(p, ["Coat Weight", "Clearcoat"], coat)
    if emit:
        set_input(p, ["Emission Color", "Emission"], col)
        set_input(p, ["Emission Strength"], emit)
    if alpha < 1:
        set_input(p, ["Alpha"], alpha)
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            m.blend_method = "BLEND"
    m.diffuse_color = col
    return m


PAL = {
    # bases
    "A": "#3FA27A", "T": "#E9905B", "G": "#8C6FD6", "C": "#4F82D6", "U": "#E9905B",
    "backbone": "#2E3B3A", "phosphate": "#6E7C79",
    # acides aminés
    "hyd": "#F0A06A", "pol": "#A8DCC4", "pos": "#5F86D1", "neg": "#B79BE8", "spe": "#CFC9BD",
    # structure secondaire
    "ssH": "#8C6FD6", "ssE": "#E9905B", "ssL": "#9AA39F", "disulfide": "#E0B23C",
    # cellule
    "membrane": "#E7B9A2", "cytosol": "#FBEFE6", "nucleus": "#C9B8EE", "nucleolus": "#6E58A8",
    "chromatin": "#8E78C9", "er": "#B8A3E6", "ribosome": "#4F3F7A", "golgi": "#3E8A6E",
    "mito": "#F2A779", "cristae": "#C9764A", "lyso": "#B79BE8", "vesicle": "#F4C46A",
    "cyto": "#9AA39F", "rrna_large": "#5E7C8C", "rrna_small": "#8FB3C2", "cap": "#F5E3B5",
    # cellule vegetale
    "paroi": "#D6C7A4", "lamelle": "#BCA87E", "vacuole": "#CDE2DF",
    "chloro": "#4C9A5E", "grana": "#2C6B45", "amidon": "#EFE8D6",
    "plasmodesme": "#B8A67C",
}


class Builder:
    """Accumule des primitives dans un seul maillage multi-matériaux."""

    def __init__(self, name):
        self.name, self.bm, self.mats = name, bmesh.new(), []

    def _idx(self, key, **kw):
        m = material("ck_" + key, PAL[key], **kw)
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def _assign(self, verts, idx):
        for v in verts:
            for f in v.link_faces:
                f.material_index = idx
                f.smooth = True

    def sphere(self, c, r, key, seg=16, scale=(1, 1, 1), rot=None, **kw):
        m = Matrix.Translation(c)
        if rot is not None:
            m = m @ rot.to_4x4()
        m = m @ Matrix.Diagonal((*scale, 1))
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(8, seg // 2), radius=r, matrix=m)
        self._assign(res["verts"], self._idx(key, **kw))

    def cyl(self, a, b, r, key, seg=10, r2=None, **kw):
        a, b = Vector(a), Vector(b)
        d = b - a
        L = d.length
        if L < 1e-6:
            return
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        m = Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4()
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg,
                                    radius1=r, radius2=r if r2 is None else r2, depth=L, matrix=m)
        self._assign(res["verts"], self._idx(key, **kw))

    def torus(self, c, R, r, key, rot=None, seg=32, rseg=10, arc=2 * math.pi, **kw):
        verts = []
        rings = []
        for i in range(seg + (0 if arc >= 2 * math.pi - 1e-6 else 1)):
            t = arc * i / seg
            ring = []
            for j in range(rseg):
                p = 2 * math.pi * j / rseg
                v = Vector(((R + r * math.cos(p)) * math.cos(t), (R + r * math.cos(p)) * math.sin(t), r * math.sin(p)))
                if rot is not None:
                    v = rot @ v
                ring.append(self.bm.verts.new(v + Vector(c)))
            rings.append(ring)
            verts += ring
        closed = arc >= 2 * math.pi - 1e-6
        n = len(rings)
        for i in range(n if closed else n - 1):
            a, b = rings[i], rings[(i + 1) % n]
            for j in range(rseg):
                self.bm.faces.new((a[j], a[(j + 1) % rseg], b[(j + 1) % rseg], b[j]))
        self._assign(verts, self._idx(key, **kw))

    def build(self, coll):
        me = bpy.data.meshes.new(self.name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        ob = bpy.data.objects.new(self.name, me)
        coll.objects.link(ob)
        return ob


def tube(name, points, radius, coll, mat_keys=None, splits=None, res=6):
    """Tube lisse (courbe de Bézier) converti en maillage, segments colorés."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = 4
    cu.resolution_u = res
    cu.use_fill_caps = True
    keys = mat_keys or ["backbone"]
    for k in keys:
        cu.materials.append(material("ck_" + k, PAL[k]))
    runs = splits or [(0, len(points), 0)]
    for a, b, mi in runs:
        pts = points[max(0, a - 1):min(len(points), b + 1)] if splits else points[a:b]
        if len(pts) < 2:
            continue
        sp = cu.splines.new("BEZIER")
        sp.bezier_points.add(len(pts) - 1)
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = "AUTO"
        sp.material_index = mi
        sp.use_smooth = True
    ob = bpy.data.objects.new(name + "_curve", cu)
    coll.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    mob = bpy.data.objects.new(name, me)
    coll.objects.link(mob)
    bpy.data.objects.remove(ob)
    return mob


def new_coll(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


# ----------------------------------------------------------------------------
# Scènes
# ----------------------------------------------------------------------------
def build_dna(seq, coll):
    """B-ADN : rayon 1 nm, 0,34 nm / pb, 36° / pb, sillons majeur/mineur (décalage 155°)."""
    b = Builder("ADN_double_helice")
    s1, s2 = [], []
    for i, base in enumerate(seq):
        t = math.radians(36 * i)
        z = 0.34 * i
        p1 = Vector((math.cos(t), math.sin(t), z))
        p2 = Vector((math.cos(t + math.radians(155)), math.sin(t + math.radians(155)), z))
        s1.append(p1)
        s2.append(p2)
        m = (p1 + p2) / 2
        b.cyl(p1 * Vector((0.88, 0.88, 1)), m, 0.12, base, rough=0.35, coat=0.3)
        b.cyl(m, p2 * Vector((0.88, 0.88, 1)), 0.12, COMP[base], rough=0.35, coat=0.3)
        b.sphere(p1, 0.16, "phosphate", seg=12)
        b.sphere(p2, 0.16, "phosphate", seg=12)
    ob = b.build(coll)
    t1 = tube("ADN_brin_codant", s1, 0.09, coll, ["backbone"])
    t2 = tube("ADN_brin_matrice", s2, 0.09, coll, ["backbone"])
    # couché à l'horizontale et centré
    off = Vector((0, 0, -0.34 * (len(seq) - 1) / 2))
    for o in (ob, t1, t2):
        o.location = Matrix.Rotation(math.radians(90), 3, "Y") @ off
        o.rotation_euler = (0, math.radians(90), 0)
    return [ob, t1, t2]


def build_translation(seq, prot, coll):
    """ARNm (5'→3') ondulé, coiffe, queue poly-A, ribosome au milieu, chaîne naissante."""
    rna = seq.replace("T", "U")
    n = len(rna)
    step = 0.6
    pts = [Vector(((i - n / 2) * step, 0, 0.35 * math.sin(i * 0.35))) for i in range(n)]
    b = Builder("ARNm_bases")
    for i, base in enumerate(rna):
        p = pts[i]
        b.cyl(p, p + Vector((0, 0, -0.9)), 0.11, base, rough=0.35)
        b.sphere(p + Vector((0, 0, -0.95)), 0.17, base, seg=12)
    b.sphere(pts[0] + Vector((-0.5, 0, 0)), 0.35, "cap", seg=16)
    tail = [pts[-1] + Vector((0.5 * (k + 1), 0, 0.25 * math.sin(k * 0.6))) for k in range(14)]
    for p in tail:
        b.cyl(p, p + Vector((0, 0, -0.6)), 0.08, "A")
    # ribosome sur un codon au milieu
    k = min(len(prot), n // 3) // 2
    rc = pts[min(k * 3 + 1, n - 1)]
    b.sphere(rc + Vector((0, 0, 1.4)), 1.9, "rrna_large", seg=32, scale=(1.15, 1, 0.85), rough=0.6, sss=0.15)
    b.sphere(rc + Vector((0, 0, -1.1)), 1.35, "rrna_small", seg=28, scale=(1.2, 0.9, 0.7), rough=0.6, sss=0.15)
    # chaîne naissante sortant par le tunnel du grand sous-ensemble
    chain = prot[:k]
    prev = rc + Vector((0, 0, 3.2))
    for j, a in enumerate(chain):
        p = rc + Vector((0.55 * math.sin(j * 0.9), 0.4 * math.cos(j * 0.7), 3.2 + 0.45 * j))
        b.sphere(p, 0.26, aa_class(a), seg=14, coat=0.2)
        if j:
            b.cyl(prev, p, 0.06, "backbone")
        prev = p
    ob = b.build(coll)
    t = tube("ARNm_squelette", pts + tail, 0.09, coll, ["backbone"])
    return [ob, t]


def build_protein(prot, ss, coords, pairs, coll):
    """Trace Cα lissée colorée par structure secondaire + centroïdes de chaînes latérales."""
    s = 0.1  # Å → nm
    P = [p * s for p in coords]
    keys = ["ssH", "ssE", "ssL"]
    runs, i = [], 0
    while i < len(ss):
        j = i
        while j < len(ss) and ss[j] == ss[i]:
            j += 1
        runs.append((i, j, {"H": 0, "E": 1, "L": 2}[ss[i]]))
        i = j
    t = tube("Proteine_chaine_principale", P, 0.06, coll, keys, runs, res=10)
    b = Builder("Proteine_chaines_laterales")
    for i, a in enumerate(prot):
        prev = P[i - 1] if i > 0 else P[i] - (P[i + 1] - P[i] if len(P) > 1 else Vector((0.1, 0, 0)))
        nxt = P[i + 1] if i + 1 < len(P) else P[i] + (P[i] - P[i - 1] if len(P) > 1 else Vector((0.1, 0, 0)))
        out = (P[i] - (prev + nxt) / 2)
        out = out.normalized() if out.length > 1e-5 else Vector((0, 0, 1))
        sc = P[i] + out * 0.24
        b.cyl(P[i], sc, 0.025, "backbone")
        b.sphere(sc, 0.085 if a != "G" else 0.05, aa_class(a), seg=16, coat=0.25, rough=0.35)
        b.sphere(P[i], 0.045, "backbone", seg=10)
    for a_, b_ in pairs:
        b.cyl(P[a_], P[b_], 0.035, "disulfide", rough=0.25)
    # repères N-ter / C-ter
    if P:
        b.sphere(P[0], 0.075, "pos", seg=14, emit=0.5)
        b.sphere(P[-1], 0.075, "neg", seg=14, emit=0.5)
    ob = b.build(coll)
    return [t, ob]


def build_cell(coll, rng_seed=7):
    """Cellule animale schématique en coupe (moitié avant retirée)."""
    import random
    rnd = random.Random(rng_seed)
    objs = []

    def cut_shell(name, r, scale, thick, key, **kw):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=r,
                                  matrix=Matrix.Diagonal((*scale, 1)))
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, 0), plane_no=(0, -1, 0), clear_outer=True)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = True
        me.materials.append(material("ck_" + key, PAL[key], **kw))
        ob = bpy.data.objects.new(name, me)
        coll.objects.link(ob)
        mod = ob.modifiers.new("epaisseur", "SOLIDIFY")
        mod.thickness = thick
        mod.offset = -1
        return ob

    objs.append(cut_shell("Membrane_plasmique", 10, (1.15, 1, 0.82), 0.35, "membrane", rough=0.5, sss=0.25))
    objs.append(cut_shell("Cytosol_fond", 9.6, (1.15, 1, 0.82), 0.05, "cytosol", rough=0.85))
    nuc = cut_shell("Noyau_enveloppe", 3.2, (1, 1, 0.92), 0.22, "nucleus", rough=0.45, sss=0.3)
    nuc.location = (-1.2, 0, 0.4)
    objs.append(nuc)

    b = Builder("Organites")
    # fond cytoplasmique : coque interne derrière les organites
    # nucléole + chromatine
    b.sphere(Vector((-0.7, 0.6, 0.9)), 1.0, "nucleolus", seg=28, rough=0.6, sss=0.2)
    for _ in range(26):
        c = Vector((-1.2 + rnd.uniform(-2.2, 2.2), rnd.uniform(0.2, 2.4), 0.4 + rnd.uniform(-2.0, 2.0)))
        if (c - Vector((-1.2, 0, 0.4))).length < 2.7:
            b.sphere(c, rnd.uniform(0.18, 0.32), "chromatin", seg=12, scale=(1.6, 0.8, 0.8))
    # pores nucléaires
    for k in range(18):
        t, ph = rnd.uniform(0, math.pi), rnd.uniform(-1.2, 1.2)
        n = Vector((math.cos(t) * math.cos(ph), math.sin(t) * math.cos(ph), math.sin(ph)))
        c = Vector((-1.2, 0, 0.4)) + n * 3.2
        b.torus(c, 0.22, 0.07, "nucleolus", rot=Vector((0, 0, 1)).rotation_difference(n).to_matrix(), seg=12, rseg=6)
    # RE rugueux : arcs concentriques autour du noyau + ribosomes
    for k, R in enumerate((4.0, 4.6, 5.2)):
        rotm = Matrix.Rotation(math.radians(90), 3, "X") @ Matrix.Rotation(math.radians(20 + k * 12), 3, "Z")
        b.torus(Vector((-1.2, 0.8, 0.4)), R, 0.2, "er", rot=rotm, seg=40, rseg=8, arc=math.radians(150), rough=0.5, sss=0.2)
        for j in range(26):
            t = math.radians(150) * j / 25
            v = rotm @ Vector(((R + 0.26) * math.cos(t), (R + 0.26) * math.sin(t), 0))
            b.sphere(Vector((-1.2, 0.8, 0.4)) + v, 0.08, "ribosome", seg=8)
    # appareil de Golgi : citernes courbes empilées
    g0 = Vector((5.2, 1.2, -1.2))
    for k in range(5):
        rotm = Matrix.Rotation(math.radians(90), 3, "X") @ Matrix.Rotation(math.radians(-60), 3, "Z")
        b.torus(g0 + Vector((0.38 * k, 0, 0.3 * k)), 1.4 - 0.12 * k, 0.16, "golgi", rot=rotm, seg=28, rseg=8,
                arc=math.radians(120), rough=0.5, sss=0.2)
    for k in range(8):
        b.sphere(g0 + Vector((rnd.uniform(0.5, 2.4), rnd.uniform(0.2, 1.2), rnd.uniform(-0.5, 2.2))), 0.18, "vesicle", seg=12)
    # mitochondries avec crêtes
    for k in range(7):
        c = Vector((rnd.uniform(-8, 8), rnd.uniform(0.6, 2.8), rnd.uniform(-5.5, 5.5)))
        if (c - Vector((-1.2, 0, 0.4))).length < 4.6 or (c.x / 11) ** 2 + (c.z / 7.6) ** 2 > 0.85:
            continue
        rot = Matrix.Rotation(rnd.uniform(0, math.pi), 3, "Y")
        b.sphere(c, 1.0, "mito", seg=28, scale=(1.7, 0.65, 0.65), rot=rot, rough=0.45, sss=0.25)
        for j in range(4):
            off = rot @ Vector((-1.0 + 0.66 * j, -0.5, 0))
            b.sphere(c + off, 0.5, "cristae", seg=12, scale=(0.12, 0.8, 0.9), rot=rot)
    # lysosomes, vésicules, ribosomes libres
    for k in range(10):
        c = Vector((rnd.uniform(-9, 9), rnd.uniform(0.3, 2.5), rnd.uniform(-6, 6)))
        if (c - Vector((-1.2, 0, 0.4))).length > 4 and (c.x / 11) ** 2 + (c.z / 7.6) ** 2 < 0.85:
            b.sphere(c, rnd.uniform(0.35, 0.6), "lyso" if k % 2 else "vesicle", seg=16, sss=0.2)
    for k in range(160):
        c = Vector((rnd.uniform(-10, 10), rnd.uniform(0.2, 3), rnd.uniform(-7, 7)))
        if (c - Vector((-1.2, 0, 0.4))).length > 3.8 and (c.x / 11.2) ** 2 + (c.z / 7.9) ** 2 < 0.9:
            b.sphere(c, 0.07, "ribosome", seg=8)
    objs.append(b.build(coll))
    # cytosquelette (microtubules)
    for k in range(9):
        a = rnd.uniform(0, 2 * math.pi)
        pts = [Vector((-1.2, 0.4, 0.4)) + Vector((math.cos(a) * r * 1.1, 0.3 + 0.2 * math.sin(r), math.sin(a) * r * 0.75))
               for r in (3.4, 5, 6.5, 8.2)]
        objs.append(tube(f"Microtubule_{k}", pts, 0.05, coll, ["cyto"]))
    return objs


# ----------------------------------------------------------------------------
# Rendu et export
# ----------------------------------------------------------------------------
def setup_world():
    sc = bpy.context.scene
    w = bpy.data.worlds.new("CellKit")
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = srgb("#F5F3EE")
    bg.inputs[1].default_value = 1.0
    sc.world = w
    sun = bpy.data.objects.new("Soleil", bpy.data.lights.new("Soleil", "SUN"))
    sun.data.energy = 3.2
    sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(30))
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    cam.data.lens = 50
    sc.collection.objects.link(cam)
    sc.camera = cam
    return cam


def bounds(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in objs:
        oe = o.evaluated_get(dg)
        pts += [oe.matrix_world @ Vector(c) for c in oe.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return (lo + hi) / 2, (hi - lo).length / 2


def frame(cam, objs, direction=(0.35, -1, 0.45), margin=1.05):
    c, r = bounds(objs)
    fov = cam.data.angle
    dist = r / math.sin(fov / 2) * margin
    d = Vector(direction).normalized()
    cam.location = c - d * dist
    cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.clip_end = dist * 4


def render(path, colls, active, cam, objs, direction, samples):
    for c in colls:
        c.hide_render = c is not active
    frame(cam, objs, direction)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1280, 800
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Standard"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def export_glb(path, coll):
    bpy.ops.object.select_all(action="DESELECT")
    for o in coll.all_objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = coll.all_objects[0]
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format="GLB",
                              export_apply=True, export_yup=True)


# ----------------------------------------------------------------------------
def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser(description="CellKit → Blender")
    ap.add_argument("--seq", default="ATGTGCGCTGAACTGCTGAAAGCTCCGGGTGTTATCGTTTTCACCTGCTAA")
    ap.add_argument("--out", default="./export")
    ap.add_argument("--ph", type=int, default=7)
    ap.add_argument("--temp", type=int, default=37)
    ap.add_argument("--no-hydro", action="store_true")
    ap.add_argument("--no-disulfide", action="store_true")
    ap.add_argument("--no-chaperone", action="store_true")
    ap.add_argument("--render", action="store_true")
    ap.add_argument("--samples", type=int, default=24)
    a = ap.parse_args(argv)

    seq = "".join(ch for ch in a.seq.upper() if ch in "ACGT")
    os.makedirs(a.out, exist_ok=True)
    prot, stopped = translate(seq)
    if not prot:
        sys.exit("La séquence doit commencer par ATG et coder au moins un acide aminé.")
    hydro, disul, chap = not a.no_hydro, not a.no_disulfide, not a.no_chaperone
    ss = secondary(prot, a.temp > 50, chap)
    coords, pairs = fold(prot, ss, hydro, disul, chap, a.ph, a.temp)
    dg, verdict = stability(prot, ss, pairs, hydro, chap, a.ph, a.temp)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    cam = setup_world()
    c_cell, c_dna, c_tl, c_prot = (new_coll(n) for n in
                                    ("01_Cellule", "02_ADN", "03_Traduction", "04_Proteine"))
    o_cell = build_cell(c_cell)
    o_dna = build_dna(seq, c_dna)
    o_tl = build_translation(seq, prot, c_tl)
    o_prot = build_protein(prot, ss, coords, pairs, c_prot)
    # dans le .blend, on aligne les étapes de gauche à droite
    shifts = {c_dna: 30, c_tl: 50, c_prot: 72}
    for c, x in shifts.items():
        for o in c.objects:
            o.location.x += x

    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(a.out, "cellkit.blend")))

    # exports glb centrés sur l'origine
    for c, x, name in ((c_cell, 0, "cell"), (c_dna, 30, "dna"), (c_tl, 50, "translation"), (c_prot, 72, "protein")):
        for o in c.objects:
            o.location.x -= x
        export_glb(os.path.abspath(os.path.join(a.out, name + ".glb")), c)
        for o in c.objects:
            o.location.x += x

    if a.render:
        colls = [c_cell, c_dna, c_tl, c_prot]
        render(os.path.join(a.out, "render_1_cellule.png"), colls, c_cell, cam, o_cell, (0.25, 1, -0.35), a.samples)
        render(os.path.join(a.out, "render_2_adn.png"), colls, c_dna, cam, o_dna, (0.15, 1, -0.25), a.samples)
        render(os.path.join(a.out, "render_3_traduction.png"), colls, c_tl, cam, o_tl, (0.2, 1, -0.3), a.samples)
        render(os.path.join(a.out, "render_4_proteine.png"), colls, c_prot, cam, o_prot, (0.4, 1, -0.35), a.samples)

    data = {
        "sequence_adn_5_3": seq,
        "brin_matrice_3_5": "".join(COMP[b] for b in seq),
        "arnm_5_3": seq.replace("T", "U"),
        "codons": [seq[i:i + 3].replace("T", "U") for i in range(0, 3 * (len(prot) + (1 if stopped else 0)), 3)],
        "proteine": "".join(prot),
        "codon_stop": stopped,
        "structure_secondaire": "".join(ss),
        "conditions": {"effet_hydrophobe": hydro, "ponts_disulfure": disul, "chaperonne": chap, "pH": a.ph, "temperature_C": a.temp},
        "ponts_disulfure": [[i + 1, j + 1] for i, j in pairs],
        "stabilite_dG_fictif_kcal_mol": dg,
        "verdict": verdict,
        "coordonnees_CA_nm": [[round(v * 0.1, 3) for v in p] for p in coords],
        "avertissement": "Repliement fictif à visée pédagogique, pas une prédiction de structure.",
    }
    with open(os.path.join(a.out, "cellkit_data.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print("OK", data["proteine"], data["structure_secondaire"], dg, verdict)


if __name__ == "__main__":
    main()
