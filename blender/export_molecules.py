"""Molecules reelles en donnees, pas en geometrie.

Un .glb de spheres pese 667 Ko pour 47 atomes et demande des milliers d'appels
de dessin. Les memes atomes en JSON pesent 2 Ko, et three.js en fait deux
InstancedMesh : une passe pour toutes les billes, une pour tous les batonnets.

Source : dictionnaire des composants chimiques de la wwPDB, livre avec biotite.
"""
import json, os
import biotite.structure.info as info

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "molecules")
WANTED = [
    ("ATP", "Adénosine triphosphate", True),
    ("ADP", "Adénosine diphosphate", True),
    ("GTP", "Guanosine triphosphate", True),
    ("CLA", "Chlorophylle a", False),
    ("HEM", "Hème b", False),
    ("NAD", "NAD+", False),
    ("GLC", "Glucose", True),
]

def dump(code, label, with_h):
    arr = info.residue(code)
    keep = [i for i in range(arr.array_length())
            if with_h or (arr.element[i] or "C").upper().strip() != "H"]
    idx = {o: n for n, o in enumerate(keep)}
    centre = arr.coord[keep].mean(axis=0)
    atoms = [[(arr.element[i] or "C").upper().strip()]
             + [round(float(c), 3) for c in (arr.coord[i] - centre)] for i in keep]
    bonds = [[idx[a], idx[b], int(o)] for a, b, o in arr.bonds.as_array()
             if a in idx and b in idx]
    return {
        "code": code, "label": label, "fullName": info.full_name(code),
        "hydrogens": with_h, "unit": "angstrom",
        "atoms": atoms, "bonds": bonds,
    }

os.makedirs(OUT, exist_ok=True)
index = {}
for code, label, with_h in WANTED:
    try:
        d = dump(code, label, with_h)
    except Exception as e:
        print("ÉCHEC", code, str(e)[:70]); continue
    p = os.path.join(OUT, code.lower() + ".json")
    with open(p, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    kb = os.path.getsize(p) / 1024
    index[code] = {"label": label, "atoms": len(d["atoms"]), "bonds": len(d["bonds"]),
                   "file": code.lower() + ".json", "kb": round(kb, 1)}
    print("%-4s %3d atomes %3d liaisons %6.1f Ko" % (code, len(d["atoms"]), len(d["bonds"]), kb))

with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
    json.dump({"source": "wwPDB Chemical Component Dictionary (via biotite)",
               "note": "Coordonnées en ångströms, centrées sur le barycentre.",
               "molecules": index}, f, ensure_ascii=False, indent=2)
print("TOTAL %.1f Ko" % (sum(v["kb"] for v in index.values())))
