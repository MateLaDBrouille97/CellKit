/**
 * La division cellulaire : mitose ou méiose, chez l'animal ou le végétal.
 *
 * Sur les chiffres, les deux régimes ne se valent pas et le modèle le dit.
 * La phase S se calcule : 6 × 10⁹ paires de bases diploïdes, soit 1,2 × 10¹⁰
 * nucléotides à 2 ATP la liaison, plus les amorces et la ligature. La division
 * elle-même tourne autour de 10⁸ ATP d'après une source faible, et sa
 * répartition entre phases est modélisée, pas mesurée.
 */

export type Mode = 'mitose' | 'meiose'
export type Kingdom = 'animal' | 'vegetal'

export const REPLICATION = 2.4e10
export const PRIMERS = 5e8
export const LIGASE = 5e7
export const S_TOTAL = REPLICATION + PRIMERS + LIGASE
/** Toute la division, hors phase S. Ordre de grandeur, source faible. */
export const M_TOTAL = 1e8

export interface Phase {
  n: string
  name: string
  lede: string
  /** Part du budget de division. Modélisée, non mesurée. */
  share: number
  beats: string[]
  outcome: string
  outcomeNote: string
}

const S_PHASE: Phase = {
  n: 'S',
  name: 'Réplication',
  lede: "Six à huit heures de phase S, au cœur d'une interphase de près d'un jour, où rien ne se voit au microscope. C'est pourtant là que passe la quasi-totalité de la facture.",
  share: 0,
  beats: [
    'Des dizaines de milliers d’origines s’ouvrent, par vagues',
    'Le génome entier est copié en une seule passe',
    'Le brin retardé se fait en 50 millions de fragments',
    'La ligase recoud tout',
  ],
  outcome: '2n, chromosomes doublés',
  outcomeNote: 'Chaque chromosome est désormais deux chromatides sœurs tenues par la cohésine.',
}

export const MITOSE: Phase[] = [
  S_PHASE,
  {
    n: '01', name: 'Prophase', share: 0.2,
    lede: "La chromatine se condense. Un chromosome visible au microscope est de l'ADN replié des milliers de fois.",
    beats: ['La condensine replie la chromatine', 'Les chromatides sœurs deviennent distinguables',
      'Le nucléole disparaît', 'Les centrosomes migrent vers les pôles'],
    outcome: 'Chromosomes visibles',
    outcomeNote: 'La condensation est un processus actif : elle consomme, elle ne se fait pas toute seule.',
  },
  {
    n: '02', name: 'Prométaphase', share: 0.2,
    lede: "L'enveloppe nucléaire se rompt. Les microtubules partent à la pêche et capturent les kinétochores.",
    beats: ['L’enveloppe nucléaire se désassemble', 'Les microtubules explorent au hasard',
      'Un kinétochore capturé stabilise la fibre', 'Chaque chromosome doit être attaché aux deux pôles'],
    outcome: 'Capture en cours',
    outcomeNote: 'La recherche est aléatoire : c’est la capture qui stabilise, pas une visée.',
  },
  {
    n: '03', name: 'Métaphase', share: 0.1,
    lede: "Tout s'aligne sur la plaque. Le point de contrôle refuse de laisser partir l'anaphase tant qu'un seul chromosome n'est pas sous tension.",
    beats: ['Les chromosomes s’alignent à mi-chemin', 'Chaque kinétochore tire vers son pôle',
      'Le point de contrôle mesure la tension', 'Un seul attachement manquant bloque tout'],
    outcome: 'Alignement vérifié',
    outcomeNote: 'Un seul kinétochore non attaché suffit à retenir toute la cellule : il émet un signal qui bloque l’anaphase (point de contrôle du fuseau).',
  },
  {
    n: '04', name: 'Anaphase', share: 0.3,
    lede: "La cohésine est coupée, les chromatides partent. Puis les pôles eux-mêmes s'écartent.",
    beats: ['La séparase coupe la cohésine', 'Anaphase A : les chromatides remontent vers les pôles',
      'Anaphase B : les pôles s’éloignent l’un de l’autre', 'Le mouvement est irréversible'],
    outcome: '2 × 2n séparés',
    outcomeNote: 'Une fois la cohésine coupée, rien ne revient en arrière.',
  },
  {
    n: '05', name: 'Télophase', share: 0.1,
    lede: 'Les enveloppes se reforment autour de chaque lot. La chromatine se décondense.',
    beats: ['Deux enveloppes nucléaires se reforment', 'Les chromosomes se décondensent',
      'Le nucléole réapparaît', 'Le fuseau se démonte'],
    outcome: 'Deux noyaux',
    outcomeNote: 'La cellule a deux noyaux mais n’est pas encore deux cellules.',
  },
  {
    n: '06', name: 'Cytodiérèse', share: 0.1,
    lede: "La séparation physique. C'est ici que l'animal et le végétal divergent le plus nettement.",
    beats: ['Le plan de division est déjà fixé', 'Le matériel se met en place à l’équateur',
      'La séparation progresse jusqu’au bout', 'Deux cellules filles indépendantes'],
    outcome: 'Deux cellules',
    outcomeNote: 'Même résultat, deux mécanismes sans rapport.',
  },
]

export const MEIOSE: Phase[] = [
  S_PHASE,
  {
    n: '01', name: 'Prophase I', share: 0.3,
    lede: "Les homologues s'apparient et échangent. Des cassures double brin volontaires, puis réparées en croisant les brins.",
    beats: ['Les chromosomes homologues s’apparient', 'Des cassures double brin sont créées volontairement',
      'La réparation croise les brins : c’est le brassage', 'Les chiasmas tiennent les homologues ensemble'],
    outcome: 'Brassage fait',
    outcomeNote: 'Le coût énergétique de la recombinaison n’est pas chiffré ici, faute de mesure fiable.',
  },
  {
    n: '02', name: 'Métaphase I', share: 0.1,
    lede: "Ce sont les paires d'homologues qui s'alignent, pas les chromosomes un par un. C'est toute la différence avec la mitose.",
    beats: ['Les paires d’homologues s’alignent', 'Chaque homologue est attaché à un seul pôle',
      'L’orientation de chaque paire est tirée au hasard', 'Deuxième source de brassage'],
    outcome: 'Paires alignées',
    outcomeNote: 'L’orientation indépendante de chaque paire multiplie les combinaisons.',
  },
  {
    n: '03', name: 'Anaphase I', share: 0.2,
    lede: "Les homologues se séparent, mais les chromatides sœurs restent ensemble. C'est ça, la réduction.",
    beats: ['Les homologues partent chacun vers un pôle', 'La cohésine des centromères est protégée',
      'Les chromatides sœurs restent appariées', 'Le nombre de chromosomes est divisé par deux'],
    outcome: 'n, chromatides doublées',
    outcomeNote: 'La réduction se joue ici, et nulle part ailleurs.',
  },
  {
    n: '04', name: 'Cytodiérèse I', share: 0.1,
    lede: 'Deux cellules, chacune avec un lot réduit mais des chromosomes encore doubles.',
    beats: ['Séparation physique', 'Pas de nouvelle réplication', 'Chaque cellule est haploïde',
      'Chaque chromosome reste deux chromatides'],
    outcome: '2 cellules n',
    outcomeNote: 'Pas de phase S entre les deux divisions : c’est ce qui rend la méiose économe.',
  },
  {
    n: '05', name: 'Métaphase II', share: 0.1,
    lede: 'Comme une mitose, mais dans une cellule déjà haploïde.',
    beats: ['Les chromosomes s’alignent un par un', 'Les kinétochores sœurs regardent des pôles opposés',
      'Le point de contrôle fonctionne à nouveau', 'Deux cellules le font en parallèle'],
    outcome: 'Alignement',
    outcomeNote: 'Mécaniquement, une mitose ordinaire.',
  },
  {
    n: '06', name: 'Anaphase II', share: 0.1,
    lede: 'Les chromatides sœurs se séparent enfin.',
    beats: ['La cohésine centromérique est coupée', 'Les chromatides partent vers les pôles',
      'Dans les deux cellules à la fois', 'Quatre lots au total'],
    outcome: '4 lots n',
    outcomeNote: 'La deuxième division ressemble à la mitose, sur du matériel déjà réduit.',
  },
  {
    n: '07', name: 'Cytodiérèse II', share: 0.1,
    lede: "Quatre cellules filles, toutes différentes, pour une seule réplication payée.",
    beats: ['Séparation des quatre lots', 'Chaque cellule est haploïde',
      'Toutes sont génétiquement différentes', 'La réplication a été payée une seule fois'],
    outcome: '4 cellules n',
    outcomeNote: 'La facture de la phase S se répartit sur quatre cellules au lieu de deux. Chez le mâle et dans l’anthère, quatre gamètes ; chez la femelle, une seule cellule devient l’ovocyte, les autres sont des globules polaires.',
  },
]

export const phasesOf = (mode: Mode): Phase[] => (mode === 'mitose' ? MITOSE : MEIOSE)

/**
 * Ce que la scène doit montrer. Déduit du NOM de la phase, jamais de son rang :
 * en méiose les cytodiérèses sont aux rangs 4 et 7, et une logique indexée sur
 * la mitose ne les déclenchait pas — donc le basculement animal/végétal, qui
 * est toute la raison d'être du choix, ne partait jamais.
 */
export interface SceneState {
  replicating: boolean
  condensing: boolean
  /** Enveloppe nucléaire présente. */
  envelope: boolean
  /** Deux lots séparés, donc deux enveloppes. */
  split: boolean
  spindle: boolean
  /** Enveloppe en train de se rompre, dessinée en pointillé. */
  breaking: boolean
  aligned: boolean
  separating: boolean
  cytokinesis: boolean
  furrow: boolean
  plate: boolean
  /** Ce que l'étiquette de scène doit nommer. */
  label: string
  /** Nom exact de la phase (« Prophase I », « Anaphase »…) : la scène 3D s'en sert. */
  name: string
}

export function sceneFor(phase: Phase, kingdom: Kingdom): SceneState {
  const n = phase.name
  const replicating = n === 'Réplication'
  const condensing = n.startsWith('Prophase')
  const prometa = n.startsWith('Prométaphase')
  const meta = n.startsWith('Métaphase')
  const ana = n.startsWith('Anaphase')
  const telo = n.startsWith('Télophase')
  const cyto = n.startsWith('Cytodiérèse')
  const split = telo || cyto
  const plant = kingdom === 'vegetal'
  return {
    replicating, condensing, split,
    envelope: replicating || condensing || split,
    spindle: prometa || meta || ana,
    breaking: condensing,
    aligned: meta,
    separating: ana,
    cytokinesis: cyto,
    furrow: cyto && !plant,
    plate: cyto && plant,
    label: cyto ? (plant ? 'Plaque cellulaire' : 'Anneau contractile') : n,
    name: n,
  }
}

export interface DivisionBill {
  costs: number[]
  cumulative: number[]
  total: number
  /** Part de la division hors phase S, en pour cent. */
  mShare: number
  /** Cellules filles produites. */
  cells: number
}

export function billFor(mode: Mode): DivisionBill {
  const list = phasesOf(mode)
  const costs = list.map((p, i) => (i === 0 ? S_TOTAL : p.share * M_TOTAL))
  const cumulative: number[] = []
  let run = 0
  for (const c of costs) { run += c; cumulative.push(run) }
  const total = run
  return {
    costs, cumulative, total,
    mShare: (M_TOTAL / total) * 100,
    cells: mode === 'mitose' ? 2 : 4,
  }
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/** Notation scientifique lisible : 2,5 × 10¹⁰. */
export function sci(v: number): string {
  if (v <= 0) return '0'
  const e = Math.floor(Math.log10(v))
  const m = Math.round((v / Math.pow(10, e)) * 10) / 10
  const exp = String(e).split('').map((d) => SUP[+d] ?? d).join('')
  return `${String(m).replace('.', ',')} × 10${exp}`
}
