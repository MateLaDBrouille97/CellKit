# CellKit

Kits de biologie cellulaire interactifs en 3D. On assemble un élément biologique
étape par étape, puis on le met à l'épreuve dans une chambre d'essai.

## Lancer

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # bundle de production dans dist/
npm run preview  # sert le build
```

## Ce que contient l'app

| Écran | Route | Ce qu'on y fait |
|---|---|---|
| Établi | `/` | Poser les organites d'une cellule animale, orbiter autour du modèle |
| Catalogue | `/kits` | Les 11 kits, filtrables par famille |
| Kit | `/kits/:id` | Assemblage en 6 étapes, puis chambre d'essai avec réglages |
| Atelier protéines | `/proteines` | Écrire un gène, le transcrire, le traduire, replier la protéine |
| Chambre de culture | `/chambre` | Soumettre la cellule à un milieu et à une perturbation |

Les 11 kits : insuline, mitochondrie, neurone, chloroplaste, membrane et canaux,
chromosome, CRISPR-Cas9, anticorps, PETase, virus, bactérie.

## Pile

Vite · React 19 · TypeScript · Tailwind v4 · Zustand · React Router ·
three.js via React Three Fiber et drei.

## Organisation

```
src/
  lib/genetics.ts   code génétique, traduction, structure secondaire, repliement
  lib/kits.ts       données des 11 kits (généré depuis les JSON de contenu)
  lib/types.ts      types des kits et calcul de la chambre d'essai
  components/       Stage3D (canvas R3F), ModelGLB, DnaHelix, ProteinMesh, ui
  pages/            Workbench, Catalog, KitPage, ProteinLab, Chamber
  store.ts          état global Zustand, persisté dans le navigateur
public/
  models/*.glb      modèles exportés depuis Blender
  renders/*.webp    rendus Blender utilisés par les vignettes du catalogue
```

### 3D : modèles chargés et géométrie générée

Deux approches cohabitent. Les organites et les kits sont des `.glb` produits par
le générateur Blender (`cellkit_blender.py`, `kits_blender.py`), chargés avec
`useGLTF`. La double hélice et la protéine sont au contraire **construites à la
volée** dans `DnaHelix.tsx` et `ProteinMesh.tsx` à partir de la séquence tapée par
l'utilisateur : change une base, la géométrie change.

### Régénérer les modèles

Les scripts Blender vivent hors de ce dépôt. Pour refaire un `.glb` :

```bash
blender -b -P cellkit_blender.py -- --seq ATG... --out ./export
blender -b -P kits_blender.py
```
Copier ensuite les `.glb` dans `public/models/`.

## Avertissement

Outil pédagogique. Le repliement des protéines suit des règles simplifiées et
n'est pas une prédiction de structure ; les pourcentages des chambres d'essai
illustrent des tendances et ne sont pas des mesures.
# CellKit
