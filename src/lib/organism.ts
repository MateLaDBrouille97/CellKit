/**
 * Le niveau 01 : on désigne un endroit sur un organisme, et on descend.
 *
 * Quatre sites humains mènent à des pages déjà construites. Le reste est
 * déclaré « à construire » — l'état ne se devine pas de la présence d'un lien,
 * sinon une page qui n'existe pas passerait pour prête.
 */

export type Kind = 'humain' | 'vegetal'
export type Ready = 'prêt' | 'à construire'

export interface Process {
  name: string
  note: string
  /** Coût en ATP, ou tiret quand il n'y a rien de solide à dire. */
  cost: string
  to?: string
}

export interface Site {
  n: string
  name: string
  /** Position du point sur le schéma, en coordonnées du viewBox 1440×1080. */
  at: [number, number]
  /** Côté où tirer l'étiquette sur le schéma végétal : -1 à gauche, +1 à droite. */
  side: -1 | 1
  /** Clé d'ancrage dans le maillage du corps, pour les sites humains. */
  anchor?: string
  sub: string
  size: string
  lede: string
  to?: string
  ready: Ready
  facts: [string, string][]
  processes: Process[]
}

export const HUMAIN: Site[] = [
  {
    n: '01', name: 'Peau', anchor: 'peau', at: [614, 430], side: -1,
    sub: 'Épiderme', size: '1,8 m² · 0,1 mm d’épaisseur',
    lede: 'La barrière qui tient debout sans jonctions serrées : c’est la couche cornée qui fait le travail.',
    to: '/tissu/peau', ready: 'prêt',
    facts: [['Tissu', 'Épithélium stratifié'], ['Cellule', 'Kératinocyte'], ['Renouvellement', '≈ 28 jours']],
    processes: [
      { name: 'Kératinisation', note: 'Montée et mort programmée des kératinocytes', cost: '—' },
      { name: 'Mitose', note: 'La couche basale se renouvelle en continu', cost: '≈ 10¹⁰ ATP', to: '/division' },
    ],
  },
  {
    n: '02', name: 'Cerveau', anchor: 'cerveau', at: [720, 178], side: -1,
    sub: 'Cortex et barrière', size: '86 milliards de neurones',
    lede: 'Deux pages s’y rejoignent : la barrière hémato-encéphalique et le tissu excitable du cortex.',
    to: '/neurone', ready: 'prêt',
    facts: [['Tissu', 'Excitable et barrière'], ['Cellule', 'Neurone, astrocyte'], ['Division', 'quasi nulle']],
    processes: [
      { name: 'Conduction', note: 'Le couplage décide : trop fort, c’est la crise', cost: '—', to: '/neurone' },
      { name: 'Barrière', note: 'Retirer les jonctions serrées effondre la mesure', cost: '—' },
    ],
  },
  {
    n: '03', name: 'Cœur', anchor: 'coeur', at: [728, 352], side: 1,
    sub: 'Myocarde', size: '≈ 2 milliards de battements',
    lede: 'Le tissu où un couplage maximal est normal, alors qu’il déclenche une crise dans le cortex.',
    ready: 'à construire',
    facts: [['Tissu', 'Excitable'], ['Cellule', 'Cardiomyocyte'], ['Division', 'quasi nulle']],
    processes: [{ name: 'Conduction', note: 'Même geste, issue opposée au cortex', cost: '—' }],
  },
  {
    n: '04', name: 'Intestin', anchor: 'intestin', at: [716, 482], side: 1,
    sub: 'Crypte et villosité', size: '≈ 32 m² de surface',
    lede: 'Le tissu qui se renouvelle le plus vite du corps : c’est ici que la mitose se raconte.',
    to: '/division', ready: 'prêt',
    facts: [['Tissu', 'Épithélium simple'], ['Cellule', 'Entérocyte'], ['Renouvellement', '3 à 5 jours']],
    processes: [
      { name: 'Mitose', note: 'La crypte remplace la villosité entière', cost: '≈ 10¹⁰ ATP', to: '/division' },
      { name: 'Barrière', note: 'Les jonctions serrées font chuter la mesure de 230 à 44', cost: '—' },
    ],
  },
  {
    n: '05', name: 'Gonades', anchor: 'gonades', at: [688, 594], side: -1,
    sub: 'Tubes séminifères, ovaire', size: 'n → 2n',
    lede: 'Le seul endroit du corps où la méiose a lieu. Une réplication, deux divisions, et le brassage.',
    to: '/division?mode=meiose', ready: 'prêt',
    facts: [['Tissu', 'Germinal'], ['Cellule', 'Spermatocyte, ovocyte'], ['Particularité', 'réduction chromosomique']],
    processes: [
      { name: 'Méiose', note: 'Une réplication payée une fois, deux divisions', cost: '≈ 10¹⁰ ATP', to: '/division?mode=meiose' },
      { name: 'Recombinaison', note: 'Des cassures double brin volontaires, puis réparées', cost: 'coût mal connu' },
    ],
  },
]

export const VEGETAL: Site[] = [
  {
    n: '01', name: 'Pistil', at: [720, 300], side: 1,
    sub: 'Ovaire et ovule', size: 'Le pendant végétal de la gonade',
    lede: 'La méiose se joue ici aussi, et produit les spores plutôt que les gamètes directement.',
    to: '/division?mode=meiose&regne=vegetal', ready: 'prêt',
    facts: [['Tissu', 'Sporogène'], ['Cellule', 'Cellule mère de mégaspore'], ['Particularité', 'spores, pas gamètes']],
    processes: [{ name: 'Méiose', note: 'Même mécanisme que la gonade, autre issue', cost: '≈ 10¹⁰ ATP', to: '/division?mode=meiose&regne=vegetal' }],
  },
  {
    n: '02', name: 'Feuille', at: [648, 468], side: -1,
    sub: 'Mésophylle', size: '≈ 50 chloroplastes par cellule',
    lede: 'Le kit chloroplaste existe déjà : c’est la cellule de cette feuille, vue de l’intérieur.',
    to: '/chloroplaste', ready: 'prêt',
    facts: [['Tissu', 'Parenchyme'], ['Cellule', 'Cellule chlorophyllienne'], ['Particularité', 'paroi et grande vacuole']],
    processes: [{ name: 'Photosynthèse', note: 'Le kit est déjà construit', cost: 'produit de l’ATP', to: '/chloroplaste' }],
  },
  {
    n: '03', name: 'Tige', at: [720, 620], side: 1,
    sub: 'Faisceaux conducteurs', size: 'Xylème et phloème',
    lede: 'Des cellules mortes qui conduisent l’eau : la paroi reste quand le cytoplasme est parti.',
    ready: 'à construire',
    facts: [['Tissu', 'Conducteur'], ['Cellule', 'Vaisseau, tube criblé'], ['Particularité', 'cellules mortes fonctionnelles']],
    processes: [{ name: 'Différenciation', note: 'Mourir est ici la fonction', cost: '—' }],
  },
  {
    n: '04', name: 'Racine', at: [752, 752], side: 1,
    sub: 'Méristème apical', size: 'Mitoses en continu',
    lede: 'Le pendant végétal de la crypte intestinale : c’est ici que la plante fabrique ses cellules.',
    to: '/division', ready: 'prêt',
    facts: [['Tissu', 'Méristématique'], ['Cellule', 'Cellule indifférenciée'], ['Particularité', 'plaque cellulaire']],
    processes: [{ name: 'Mitose', note: 'Cytodiérèse par plaque cellulaire, pas par anneau', cost: '≈ 10¹⁰ ATP', to: '/division' }],
  },
]

export const sitesOf = (k: Kind): Site[] => (k === 'humain' ? HUMAIN : VEGETAL)

/** L'échelle : le fil qui tient l'application. Sans elle, passer d'un corps à une vésicule n'a aucun repère. */
export const LADDER: [string, string, string][] = [
  ['Organisme', '1,7 m', '40 cm'],
  ['Organe', '10 cm', '10 cm'],
  ['Tissu', '1 mm', '1 mm'],
  ['Cellule', '20 µm', '50 µm'],
  ['Molécule', '10 nm', '10 nm'],
]
