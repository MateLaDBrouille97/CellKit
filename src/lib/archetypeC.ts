/** Archétype C — clé et serrure.
 *
 *  Trois groupes de variantes, chacun avec son score de correspondance.
 *  L'affinité est leur PRODUIT, pas leur moyenne : c'est ce qui fait qu'un
 *  seul mauvais choix suffit à tout faire échouer, comme dans une vraie
 *  liaison. Un modèle additif laisserait croire qu'on peut compenser.
 */

export interface Option {
  label: string
  /** Correspondance apportée par cette variante, en pourcentage. */
  score: number
  color: string
}

export interface Group {
  label: string
  options: Option[]
}

/** Ce que voient les fonctions de rendu : les choix et l'affinité calculée. */
export interface CView {
  /** Index choisi dans chaque groupe. */
  c: number[]
  aff: number
  bound: boolean
  contrib: { label: string; score: number; color: string }[]
}

export interface CPage {
  /** Identifiant au catalogue : donne le numéro, la catégorie et le rendu. */
  id: string
  lede: string
  /** Intitulé de la mesure d'ensemble. */
  fitLabel: string
  probeName: string
  targetName: string
  /** Seuil d'emboîtement, en pourcentage. */
  threshold: number
  defaults: number[]
  groups: Group[]
  sceneTag: (v: CView) => string
  verdict: (v: CView) => string
  reading: (v: CView) => string
  probes: { text: string; done: (v: CView) => boolean }[]
  caveat: string
}

export function view(page: CPage, c: number[]): CView {
  let aff = 100
  const contrib = page.groups.map((g, i) => {
    const o = g.options[c[i]]
    aff = aff * (o.score / 100)
    return { label: g.label, score: o.score, color: o.color }
  })
  const rounded = Math.round(aff)
  return { c, aff: rounded, bound: rounded >= page.threshold, contrib }
}
