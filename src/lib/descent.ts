/**
 * La descente d'échelle : organisme, organe, tissu, cellule, molécule.
 *
 * L'échelle annonçait ces cinq niveaux depuis le début, mais l'application
 * n'en livrait que trois : on sautait de l'organisme au tissu, et la mitose
 * vivait sur une page à part. Ce fichier tient les deux niveaux qui
 * manquaient et le fil qui les relie.
 *
 * Deux règles le traversent :
 *  - la mitose appartient au TISSU, pas à la cellule. Une cellule seule ne se
 *    renouvelle pas ; c'est le tissu qui se renouvelle, et seulement là où ses
 *    voisines laissent la place. D'où le champ `division` porté par le tissu.
 *  - un lien n'est jamais la preuve qu'une page existe. Une épreuve sans
 *    page porte `to` absent et s'affiche « à construire ».
 */

import type { Kingdom } from '@/lib/division'

export type Kind = 'humain' | 'vegetal' | 'bacterie' | 'champignon'
export type CellType = 'animale' | 'vegetale' | 'bacterienne' | 'fongique'
/** Le règne d'un tissu. La division (mitose / méiose) ne connaît que les deux premiers. */
export type Realm = Kingdom | 'bacterie' | 'champignon'

export const kindOfKingdom = (k: Realm): Kind =>
  k === 'vegetal' ? 'vegetal' : k === 'bacterie' ? 'bacterie' : k === 'champignon' ? 'champignon' : 'humain'
export const cellOfKind = (k: Kind): CellType => KINDS[k].cell

/**
 * Les quatre organismes. Pour une bactérie, l'échelle s'adapte : il n'y a ni
 * organe ni tissu, la cellule est l'organisme. On garde les cinq barreaux,
 * mais ils changent de nom : population (la boîte), colonie, communauté de
 * cellules, cellule, molécule. Le champignon, lui, a de faux tissus : des
 * hyphes entremêlées (plectenchyme), pas des cellules soudées.
 */
export const KINDS: Record<Kind, {
  label: string; organism: string; size: string; cell: CellType
  ladder: [string, string, string, string, string]; hint: string; color: string
}> = {
  humain: { label: 'Humain', organism: 'Humain', size: '1,7 m', cell: 'animale',
    ladder: ['Organisme', 'Organe', 'Tissu', 'Cellule', 'Molécule'], hint: 'le corps', color: '#1F5C4A' },
  vegetal: { label: 'Végétal', organism: 'Lis', size: '≈ 1 m', cell: 'vegetale',
    ladder: ['Organisme', 'Organe', 'Tissu', 'Cellule', 'Molécule'], hint: 'une plante', color: '#6E9A4E' },
  bacterie: { label: 'Bactéries', organism: 'Bactéries', size: '9 cm (boîte)', cell: 'bacterienne',
    ladder: ['Population', 'Colonie', 'Communauté', 'Cellule', 'Molécule'], hint: 'une boîte de Petri', color: '#B8901E' },
  champignon: { label: 'Champignons', organism: 'Champignons', size: '≈ 12 cm', cell: 'fongique',
    ladder: ['Organisme', 'Organe', 'Pseudo-tissu', 'Cellule', 'Molécule'], hint: 'un champignon', color: '#8A6A4E' },
}

export const CELLS: Record<CellType, {
  label: string; size: string; title: string; lede: string; motion: string
  up: { tissue: string; label: string }
}> = {
  animale: { label: 'Cellule animale', size: '20 µm', title: 'Un galet sans paroi',
    lede: 'Rien ne la contraint de l’extérieur : le noyau se place au centre, et la forme suit le cytosquelette.',
    motion: 'Vésicules du réticulum au Golgi puis à la membrane (1 à 3 µm/s), endocytose vers l’endosome, mitochondries qui dérivent, lysosomes qui sautent d’un microtubule à l’autre. Temps réel.',
    up: { tissue: 'intestin', label: 'Épithélium intestinal' } },
  vegetale: { label: 'Cellule végétale', size: '50 µm', title: 'Une boîte pleine d’eau',
    lede: 'La paroi donne la forme, la vacuole prend la place, et tout le reste est plaqué contre les bords.',
    motion: 'Cyclose : chloroplastes, mitochondries et dictyosomes avancent par à-coups sur l’actine (courses de 1 à 4 µm/s, arrêts) ; vésicules du Golgi vers la paroi ; passages par les plasmodesmes. Temps réel.',
    up: { tissue: 'parenchyme', label: 'Mésophylle' } },
  bacterienne: { label: 'Cellule bactérienne', size: '2 µm', title: 'Sans noyau, sans organites',
    lede: 'Escherichia coli : l’ADN flotte en un nucléoïde, les ribosomes remplissent tout, et trois enveloppes (deux membranes, une paroi) la ferment. Dix fois plus petite qu’une cellule animale.',
    motion: 'Les flagelles tournent comme des hélices (moteur rotatif, ~100 tours/s) ; les ribosomes s’agitent ; le nucléoïde se réorganise pendant qu’il se réplique. Ralenti.',
    up: { tissue: 'coli', label: 'Colonie d’E. coli' } },
  fongique: { label: 'Cellule fongique', size: '5 µm', title: 'Un noyau, une paroi de chitine',
    lede: 'La levure : un vrai noyau et des organites comme chez l’animal, une paroi comme chez la plante — mais de chitine, pas de cellulose — et une grande vacuole.',
    motion: 'Mitochondries en réseau qui glissent sous la membrane, citernes du Golgi dispersées, gouttelettes de lipides. Temps réel.',
    up: { tissue: 'levure', label: 'Levures' } },
}

/* ------------------------------------------------------------- routes --- */

export const route = {
  organisme: '/organisme',
  organe: (key: string) => `/organe/${key}`,
  tissu: (key: string) => `/tissu/${key}`,
  cellule: (t: CellType) => `/cellule?type=${t}`,
  molecule: '/molecule',
}

/** Les cinq barreaux. Taille humaine, puis végétale. */
export const LADDER: [string, string, string][] = [
  ['Organisme', '1,7 m', '40 cm'],
  ['Organe', '10 cm', '10 cm'],
  ['Tissu', '1 mm', '1 mm'],
  ['Cellule', '20 µm', '50 µm'],
  ['Molécule', '10 nm', '10 nm'],
]

/* -------------------------------------------------------------- organes --- */

export interface Organ {
  key: string
  name: string
  kind: Kind
  size: string
  lede: string
  /** Début des noms de pièces dans le modèle : organes.glb, ou plante.glb pour le végétal. */
  meshes?: string[]
  /** Fichier d'où sortir les pièces. Par défaut : les viscères. */
  url?: string
  /** Version haute fidélité, isolée (page de l'organe, loupe). */
  hd?: string
  /** La peau : c'est le corps entier qui la montre. */
  body?: boolean
  /** Pièces du spécimen de la page de garde qui désignent cet organe, si ce
   *  ne sont pas les mêmes que celles qu'on isole. */
  regions?: string[]
  tissues: string[]
  facts: [string, string][]
}

export const PLANTE = '/models/plant/plante.glb'
export const MICRO = {
  bacteries: '/models/microbes/bacteries.glb',
  champignon: '/models/microbes/champignon.glb',
  levure: '/models/microbes/levure.glb',
  mycorhize: '/models/microbes/mycorhize.glb',
}
export const VISCERES = '/models/body/organes.glb'

export const ORGANS: Organ[] = [
  {
    key: 'peau', name: 'Peau', kind: 'humain', size: '1,8 m²', body: true,
    lede: 'Le plus grand organe du corps, et le seul qu’on voit en entier : la barrière tient par des cellules mortes empilées.',
    tissues: ['peau'],
    facts: [['Surface', '≈ 1,8 m²'], ['Épaisseur', '0,1 à 4 mm'], ['Renouvellement', '≈ 28 jours']],
  },
  {
    key: 'cerveau', name: 'Cerveau', kind: 'humain', size: '1,4 kg', hd: '/models/organes/cerveau.glb', meshes: ['Cerveau'],
    lede: 'Deux tissus s’y superposent : celui qui conduit, et celui qui protège. Ni l’un ni l’autre ne se renouvelle.',
    tissues: ['cortex', 'cortex-somesthesique', 'cortex-auditif', 'cortex-visuel', 'hippocampe', 'cervelet', 'tronc', 'blanche', 'bhe'],
    facts: [['Neurones', '≈ 86 milliards'], ['Consommation', '≈ 20 % du glucose'], ['Division', 'quasi nulle']],
  },
  {
    key: 'coeur', name: 'Cœur', kind: 'humain', size: '300 g', hd: '/models/organes/coeur.glb', meshes: ['Coeur'],
    lede: 'Un seul tissu, et un couplage maximal entre ses cellules — ce qui, dans le cortex, serait une crise.',
    tissues: ['myocarde'],
    facts: [['Battements', '≈ 2,5 à 3 milliards par vie'], ['Cellule', 'Cardiomyocyte'], ['Division', 'quasi nulle']],
  },
  {
    key: 'vaisseaux', name: 'Vaisseaux sanguins', kind: 'humain', size: '8 µm à 3 cm',
    lede: 'Artères à paroi épaisse et musclée, veines à paroi mince et à valvules, capillaires d’une seule couche de cellules : c’est seulement là que le sang échange avec les tissus.',
    tissues: [],
    facts: [['Artère', 'trois tuniques, média musclée et élastique'], ['Veine', 'paroi mince, valvules'], ['Capillaire', 'une seule couche d’endothélium'], ['Débit au repos', '≈ 5 L par minute']],
  },
  {
    key: 'poumon', name: 'Poumon', kind: 'humain', size: '≈ 1 kg', hd: '/models/organes/poumon.glb', meshes: ['Poumon'],
    lede: 'Un épithélium si mince que l’oxygène le traverse. La finesse est ici la fonction.',
    tissues: ['bronche', 'alveole'],
    facts: [['Surface d’échange', '≈ 100 m² (70 à 140 selon la mesure)'], ['Barrière', '< 1 µm'], ['Lobes', '3 à droite, 2 à gauche']],
  },
  {
    key: 'intestin', name: 'Intestin', kind: 'humain', size: '≈ 7 m', hd: '/models/organes/intestin.glb', meshes: ['Intestin'],
    lede: 'Le tissu qui se renouvelle le plus vite du corps. C’est ici que la mitose se raconte, un cran plus bas.',
    tissues: ['intestin', 'intestin-muscle'],
    facts: [['Surface', '≈ 32 m²'], ['Cellule', 'Entérocyte'], ['Renouvellement', '3 à 5 jours']],
  },
  {
    key: 'foie', name: 'Foie', kind: 'humain', size: '1,5 kg', hd: '/models/organes/foie.glb', meshes: ['Foie', 'Vesicule'],
    lede: 'Le seul organe qui se régénère vraiment : on peut en retirer les deux tiers.',
    tissues: ['hepatique'],
    facts: [['Fonctions', '> 500 recensées'], ['Cellule', 'Hépatocyte'], ['Régénération', 'jusqu’aux 2/3 retirés']],
  },
  {
    key: 'rein', name: 'Rein', kind: 'humain', size: '2 × 150 g', hd: '/models/organes/rein.glb', meshes: ['Rein'],
    lede: 'Un million de filtres par rein, et un épithélium qui récupère presque tout ce qu’il a laissé passer.',
    tissues: ['tubulaire'],
    facts: [['Néphrons', '≈ 1 million par rein'], ['Filtré par jour', '≈ 180 L'], ['Uriné', '≈ 1,5 L']],
  },
  {
    key: 'estomac', name: 'Estomac', kind: 'humain', size: '1 à 1,5 L', hd: '/models/organes/estomac.glb', meshes: ['Estomac'],
    lede: 'Un épithélium qui tient à pH 2 sans se digérer lui-même — en se renouvelant plus vite que l’acide ne l’attaque.',
    tissues: ['gastrique'],
    facts: [['pH', '1,5 à 3,5'], ['Cellule', 'À mucus, pariétale'], ['Renouvellement', '3 à 6 jours']],
  },
  {
    key: 'pancreas', name: 'Pancréas', kind: 'humain', size: '12 à 15 cm', meshes: ['Pancreas'],
    lede: 'Deux glandes en une : l’essentiel fabrique les enzymes de la digestion ; dispersés dedans, les îlots de Langerhans règlent le sucre du sang.',
    tissues: [],
    facts: [['Part exocrine', 'enzymes vers le duodénum'], ['Îlots', 'cellules β (insuline), α (glucagon), δ (somatostatine)'], ['Îlot humain', 'types mélangés, le long des capillaires']],
  },
  {
    key: 'gonades', name: 'Gonades', kind: 'humain', size: 'n → 2n', hd: '/models/organes/gonades.glb', meshes: ['Gonade'],
    lede: 'Le seul endroit du corps où la division réduit le nombre de chromosomes au lieu de le conserver.',
    tissues: ['germinal', 'ovaire'],
    facts: [['Particularité', 'réduction chromosomique'], ['Cellule', 'Spermatocyte, ovocyte'], ['Division', 'méiose']],
  },
  {
    key: 'quadriceps', name: 'Quadriceps', kind: 'humain', size: '≈ 40 cm', hd: '/models/organes/quadriceps.glb', meshes: ['Quadriceps'],
    lede: 'Quatre chefs, un tendon, la rotule : le muscle qui tend le genou. Chacune de ses fibres est une seule cellule de plusieurs centimètres.',
    tissues: ['muscle'],
    facts: [['Chefs', 'droit fémoral, trois vastes'], ['Fibre', 'jusqu’à 10 cm, des centaines de noyaux'], ['Réparation', 'cellules satellites PAX7']],
  },
  {
    key: 'sternum', name: 'Sternum', kind: 'humain', size: '≈ 17 cm', hd: '/models/organes/sternum.glb', meshes: ['Sternum'],
    lede: 'Un os plat qui cache une usine : sa moelle rouge fabrique des cellules sanguines toute la vie, quand celle des os longs a viré au jaune.',
    tissues: ['moelle'],
    facts: [['Production', '≈ 500 milliards de cellules / jour'], ['Moelle', 'rouge à vie'], ['Usage', 'site de ponction médullaire']],
  },
  {
    key: 'bras', name: 'Os du bras', kind: 'humain', size: '≈ 60 cm', hd: '/models/organes/bras.glb', meshes: ['Humerus', 'Radius', 'Ulna'],
    lede: 'L’humérus, puis le radius et l’ulna : des os longs, durs dehors, creux dedans. Leur paroi est faite d’ostéons, et elle se reconstruit toute la vie.',
    tissues: ['os'],
    facts: [['Type', 'os longs'], ['Pièces', 'humérus, radius, ulna'], ['Diaphyse', 'os cortical, moelle jaune'], ['Épiphyses', 'os spongieux, cartilage articulaire']],
  },

  {
    key: 'fleur', name: 'Fleur', kind: 'vegetal', size: '≈ 12 cm', url: PLANTE, meshes: ['Fleur'],
    lede: 'Six tépales, six étamines, un pistil : la fleur de lis. La méiose s’y joue deux fois, dans les anthères et dans l’ovaire.',
    tissues: ['sporogene'],
    facts: [['Pièces', '6 tépales, 6 étamines, 1 pistil'], ['Ovaire', 'à trois carpelles'], ['Division', 'méiose']],
  },
  {
    key: 'feuille', name: 'Feuille', kind: 'vegetal', size: '≈ 10 cm', url: PLANTE, meshes: ['Feuille_4'],
    lede: 'Sessile, lancéolée, à nervures parallèles : une feuille de monocotylédone, insérée en spirale le long de la tige.',
    tissues: ['stomates', 'parenchyme'],
    facts: [['Nervation', 'parallèle'], ['Insertion', 'sessile, en spirale'], ['Stomates', 'surtout face inférieure']],
  },
  {
    key: 'tige', name: 'Tige', kind: 'vegetal', size: '≈ 8 mm de section', url: PLANTE, meshes: ['Tige'],
    lede: 'Chez le lis, les faisceaux conducteurs sont dispersés dans la tige, comme chez toute monocotylédone. Le bulbe, sous terre, est lui aussi une tige.',
    tissues: ['xyleme'],
    facts: [['Faisceaux', 'dispersés (atactostèle)'], ['Conduction', 'xylème et phloème'], ['Particularité', 'vaisseaux morts']],
  },
  {
    key: 'racine', name: 'Racine', kind: 'vegetal', size: '≈ 15 cm', url: PLANTE, meshes: ['Racine'],
    lede: 'Pas de pivot : des racines adventives en faisceau, nées du plateau du bulbe. Leur pointe est le pendant végétal de la crypte intestinale.',
    tissues: ['meristeme'],
    facts: [['Système', 'fasciculé, adventif'], ['Origine', 'plateau du bulbe'], ['Pointe', 'méristème et coiffe']],
  },

  {
    key: 'biofilm', name: 'Biofilm de B. subtilis', kind: 'bacterie', size: '≈ 2 cm', url: MICRO.bacteries, meshes: ['Biofilm'],
    lede: 'Des milliards de cellules génétiquement identiques qui se partagent le travail : certaines nagent, d’autres fabriquent la colle, d’autres deviennent spores. Les plis viennent de la matrice qui gonfle.',
    tissues: ['biofilm'],
    facts: [['Espèce', 'Bacillus subtilis (Gram +)'], ['Aspect', 'plissé, mat, hydrophobe'], ['Matrice', 'protéine TasA, exopolysaccharides']],
  },
  {
    key: 'colonie', name: 'Colonie d’E. coli', kind: 'bacterie', size: '≈ 5 mm', url: MICRO.bacteries, meshes: ['Colonie'],
    lede: 'Une colonie née d’une seule cellule, qui se divise toutes les vingt minutes quand tout va bien. Les clones ne sont pas pour autant tous pareils.',
    tissues: ['coli'],
    facts: [['Espèce', 'Escherichia coli (Gram −)'], ['Doublement', '≈ 20 min à 37 °C'], ['Habitat', 'intestin des mammifères']],
  },
  {
    key: 'carpophore', name: 'Carpophore', kind: 'champignon', size: '≈ 8 cm', url: MICRO.champignon, meshes: ['Chapeau', 'Pied'],
    lede: 'Ce qu’on appelle « le champignon » n’est que l’organe qui fait les spores. Sous le chapeau, les lames portent des millions de basides, où se fait la méiose.',
    tissues: ['hymenium'],
    facts: [['Espèce', 'Agaricus bisporus'], ['Spores', 'des milliards, brunes'], ['Baside', 'à deux spores seulement']],
  },
  {
    key: 'mycelium', name: 'Mycélium', kind: 'champignon', size: 'des mètres', url: MICRO.champignon, meshes: ['Mycelium'], regions: ['Mycelium', 'Sol'],
    lede: 'Le vrai corps du champignon : un réseau de filaments (hyphes) qui pousse par la pointe et explore le sol, invisible.',
    tissues: ['hyphe'],
    facts: [['Croissance', 'par l’apex seulement'], ['Cloisons', 'percées d’un pore'], ['Paroi', 'chitine et glucanes']],
  },
  {
    key: 'levure', name: 'Levure', kind: 'champignon', size: '≈ 5 µm', url: MICRO.levure, meshes: ['Levure'],
    lede: 'Un champignon d’une seule cellule. Elle se multiplie en bourgeonnant : la mère vieillit, la fille repart à zéro.',
    tissues: ['levure'],
    facts: [['Espèce', 'Saccharomyces cerevisiae'], ['Division', 'bourgeonnement'], ['Durée de vie', '≈ 25 bourgeons']],
  },
  {
    key: 'mycorhize', name: 'Mycorhize à arbuscules', kind: 'champignon', size: '≈ 1 mm', url: MICRO.mycorhize, meshes: ['Racine', 'Mycorhize'],
    lede: 'Un champignon qui vit DANS la racine du lis : il lui apporte le phosphate du sol, la plante lui donne sucres et lipides. Environ 72 % des plantes vasculaires vivent ainsi (Brundrett et Tedersoo 2018).',
    tissues: ['arbuscule'],
    facts: [['Champignon', 'Rhizophagus (Gloméromycètes)'], ['Échange', 'phosphate ↔ carbone'], ['Âge', '> 400 millions d’années']],
  },
]

/* --------------------------------------------------------------- tissus --- */

export interface Test {
  name: string
  note: string
  to?: string
}

export interface Tissue {
  key: string
  organ: string
  name: string
  size: string
  kingdom: Realm
  lede: string
  /** Rythme de renouvellement, tel qu'on le lit. */
  renewal: string
  /** Comment ce tissu se divise. Absent : il ne se divise pas — c'est une réponse, pas un manque. */
  division?: 'mitose' | 'meiose' | 'scission'
  neighbour: string
  facts: [string, string][]
  tests: Test[]
  /** Pièces 3D, sous /models/tissus/<prefix>_<part>.glb. */
  model?: { prefix: string; parts: string[] }
  /** Ce qui bouge dans la scène, et à quelle vitesse par rapport au réel. */
  life?: string
  /** Références qui ont servi à vérifier la représentation. */
  refs?: { label: string; url: string }[]
  /** Tissu simulé cellule par cellule (divisions, différenciation). */
  sim?: string
}

export const TISSUES: Tissue[] = [
  {
    key: 'intestin', organ: 'intestin', name: 'Épithélium intestinal', size: '1 mm', kingdom: 'animal',
    lede: 'La crypte fabrique, la villosité use. Entre les deux, une cellule parcourt le tissu en trois jours et meurt au sommet.',
    renewal: '3 à 5 jours', division: 'mitose',
    neighbour: 'Les jonctions serrées soudent les cellules entre elles : la barrière ne tient pas par la cellule, elle tient par ce qui les relie.',
    facts: [['Cellule', 'Entérocyte'], ['Renouvellement', '3 à 5 jours'], ['Jonctions', 'serrées, adhérentes'], ['Mitoses', 'dans la crypte seulement']],
    tests: [
      { name: 'Suivre une division de crypte', note: 'Une réplication payée, deux cellules filles, et la file repart vers le sommet.', to: '/division' },
      { name: 'Retirer les jonctions serrées', note: 'La barrière s’effondre, et la mesure le dit.' },
      { name: 'Quand la division déraille', note: 'Un amas qui ne s’arrête plus de diviser étouffe en son centre.', to: '/tissu/amas' },
    ],
    model: { prefix: 'intestin', parts: ['cells', 'brush', 'tight', 'adher', 'gap', 'lamina'] },
    life: 'Chaque cellule est simulée : les souches LGR5 et les cellules d’amplification se divisent, les filles montent la crypte, choisissent entérocyte (Notch) ou lignée sécrétoire (ATOH1), puis tombent au sommet de la villosité. Temps compressé : 1 s ≈ 2 h.',
    refs: [{ label: 'Helander et Fändriks 2014 — surface du tube digestif réévaluée, ≈ 32 m²', url: 'https://doi.org/10.3109/00365521.2014.898326' }, { label: 'Ondes calciques intercellulaires (revue)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4496049' }, { label: 'Human Protein Atlas — intestin grêle, types cellulaires', url: 'https://www.proteinatlas.org/ENSG00000099812-MISP/single+cell/small+intestine' }],
    sim: 'intestin',
  },
  {
    key: 'intestin-muscle', organ: 'intestin', name: 'Muscle lisse intestinal', size: '0,5 mm', kingdom: 'animal',
    lede: 'Il pousse le contenu par vagues. Couplage fort, comme au cœur, mais lent.',
    renewal: 'lent', division: 'mitose',
    neighbour: 'Les cellules musculaires lisses se transmettent la contraction de proche en proche : c’est le voisinage qui fait la vague.',
    facts: [['Cellule', 'Myocyte lisse'], ['Renouvellement', 'lent'], ['Jonctions', 'communicantes'], ['Contraction', 'péristaltique']],
    tests: [{ name: 'Couper le couplage', note: 'La vague s’arrête net au premier défaut.' }],
    model: { prefix: 'intestin-muscle', parts: ['cells', 'disc', 'gap'] },
    life: 'Onde lente lancée par une cellule interstitielle de Cajal, propagée par les jonctions communicantes : accélérée.',
    refs: [{ label: 'OpenStax — muscle lisse', url: 'https://openstax.org/books/anatomy-and-physiology/pages/10-8-smooth-muscle' }],
  },
  {
    key: 'amas', organ: 'intestin', name: 'Agrégat tumoral', size: '0,5 mm', kingdom: 'animal',
    lede: 'Ce qui arrive quand la mitose ne s’arrête plus : l’amas grossit jusqu’à ce que son centre manque d’oxygène.',
    renewal: 'sans frein', division: 'mitose',
    neighbour: 'Au-delà de quelques centaines de micromètres, la diffusion ne suffit plus : le cœur de l’amas devient hypoxique, puis nécrotique. Le voisinage, ici, est ce qui étouffe.',
    facts: [['Limite de diffusion', '≈ 150 à 200 µm'], ['Couches', 'vivante, hypoxique, nécrosée'], ['Mitoses', 'sans frein'], ['Issue', 'il lui faut un vaisseau'], ['Dessin', 'un quartier ôté, cellules agrandies']],
    tests: [{ name: 'Faire grossir l’amas', note: 'Le centre meurt avant que la surface s’arrête.' }],
    model: { prefix: 'amas', parts: ['tout'] },
    life: 'Le sphéroïde respire lentement : purement indicatif.',
    refs: [{ label: 'Sutherland 1988 — les sphéroïdes tumoraux (Science)', url: 'https://doi.org/10.1126/science.2451290' }],
  },
  {
    key: 'peau', organ: 'peau', name: 'Épiderme', size: '0,1 mm', kingdom: 'animal',
    lede: 'Une barrière sans jonctions serrées au sommet : ce sont les cellules mortes qui font le travail.',
    renewal: '≈ 28 jours', division: 'mitose',
    neighbour: 'Les cellules ne se soudent pas pour filtrer : elles montent, se chargent de kératine, meurent, et c’est leur cadavre empilé qui protège. Le voisinage est une file d’attente, pas un joint.',
    facts: [['Cellule', 'Kératinocyte'], ['Renouvellement', '≈ 28 jours'], ['Couches', '4 à 5'], ['Mitoses', 'couche basale seulement']],
    tests: [{ name: 'Monter une cellule jusqu’à la surface', note: 'Elle meurt en route, et c’est la fonction.' }],
    model: { prefix: 'peau', parts: ['cells', 'corne', 'tight', 'adher', 'gap', 'lamina'] },
    life: 'Chaque cellule est simulée : les basales se divisent (fuseau vertical ou à plat), les filles montent, éteignent K5/K14, allument K1/K10 puis la filaggrine, perdent leur noyau et tombent. Le mélanocyte cède ses mélanosomes. Temps compressé : 1 s ≈ 11 h.',
    refs: [{ label: 'Ondes calciques dans l’épiderme', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8945820' }, { label: 'StatPearls — couches de l’épiderme', url: 'https://www.ncbi.nlm.nih.gov/books/NBK470464/' }, { label: 'Histologie Leeds — épiderme', url: 'https://www.histology.leeds.ac.uk/skin/epidermis_layers.php' }],
    sim: 'peau',
  },
  {
    key: 'cortex', organ: 'cerveau', name: 'Cortex moteur', size: '1 mm', kingdom: 'animal',
    lede: 'Le même geste qu’au cœur, l’issue opposée : ici, synchroniser tout le monde s’appelle une crise.',
    renewal: 'quasi nul',
    neighbour: 'Un réseau excitable n’a pas intérêt à être couplé au maximum : il doit propager sans se synchroniser. Le voisinage sert à transmettre, pas à unifier.',
    facts: [['Cellule', 'Neurone, astrocyte'], ['Renouvellement', 'quasi nul'], ['Couplage', 'faible et modulé'], ['Mitoses', 'quasi nulles']],
    tests: [{ name: 'Déclencher un potentiel d’action', note: 'Ce qu’un neurone fait seul, avant que le réseau s’en mêle.', to: '/neurone' }],
    model: { prefix: 'cortex', parts: ['cells', 'gap', 'disc', 'tight', 'lamina'] },
    life: 'Éclairs : des potentiels d’action. Ils durent ~1 ms ; ici ralentis pour être vus.',
    sim: 'cortex',
    refs: [{ label: 'Azevedo et al. 2009 — ≈ 86 milliards de neurones dans le cerveau humain', url: 'https://doi.org/10.1002/cne.21974' }],
  },
  {
    key: 'cortex-somesthesique', organ: 'cerveau', name: 'Cortex somesthésique', size: '1 mm', kingdom: 'animal',
    lede: 'Juste derrière le sillon central, le cortex reçoit le toucher. Sa couche IV, épaisse et serrée de petits neurones étoilés, accueille les messages du thalamus.',
    renewal: 'quasi nul',
    neighbour: 'Les neurones d’une même colonne, de la surface au fond, répondent au même petit bout de peau : le cortex sensoriel est rangé en colonnes.',
    facts: [['Cellule', 'Neurone étoilé, pyramidal'], ['Couche IV', 'épaisse (granulaire)'], ['Entrée', 'thalamus (noyau VPL)'], ['Mitoses', 'quasi nulles']],
    tests: [{ name: 'Déclencher un potentiel d’action', note: 'Ce qu’un neurone fait seul, avant que le réseau s’en mêle.', to: '/neurone' }],
    model: { prefix: 'cortex', parts: ['cells', 'gap', 'disc', 'tight', 'lamina'] },
    life: 'Éclairs : des potentiels d’action. Ils durent ~1 ms ; ici ralentis pour être vus.',
    sim: 'cortex-somesthesique',
    refs: [{ label: 'Amunts & Zilles 2015 — les aires du cortex, au-delà de la carte de Brodmann', url: 'https://doi.org/10.1016/j.neuron.2015.12.001' }],
  },
  {
    key: 'cortex-auditif', organ: 'cerveau', name: 'Cortex auditif', size: '1 mm', kingdom: 'animal',
    lede: 'Au fond de la scissure latérale, sur le gyrus de Heschl. Lui aussi est granulaire : sa couche IV reçoit le corps géniculé médian du thalamus.',
    renewal: 'quasi nul',
    neighbour: 'Les neurones y sont rangés par fréquence, des graves aux aigus, comme les touches d’un piano : une carte tonotopique.',
    facts: [['Cellule', 'Neurone étoilé, pyramidal'], ['Couche IV', 'épaisse (granulaire)'], ['Entrée', 'thalamus (corps géniculé médian)'], ['Mitoses', 'quasi nulles']],
    tests: [{ name: 'Déclencher un potentiel d’action', note: 'Ce qu’un neurone fait seul, avant que le réseau s’en mêle.', to: '/neurone' }],
    model: { prefix: 'cortex', parts: ['cells', 'gap', 'disc', 'tight', 'lamina'] },
    life: 'Éclairs : des potentiels d’action. Ils durent ~1 ms ; ici ralentis pour être vus.',
    sim: 'cortex-auditif',
    refs: [{ label: 'Amunts & Zilles 2015 — les aires du cortex, au-delà de la carte de Brodmann', url: 'https://doi.org/10.1016/j.neuron.2015.12.001' }],
  },
  {
    key: 'cortex-visuel', organ: 'cerveau', name: 'Cortex visuel (V1)', size: '1 mm', kingdom: 'animal',
    lede: 'Le long de la scissure calcarine. Sa couche IV est si épaisse et si riche en myéline qu’on la voit à l’œil nu : la strie de Gennari.',
    renewal: 'quasi nul',
    neighbour: 'Chaque point du champ visuel a sa petite zone de V1, et des points voisins dans l’image restent voisins dans le cortex : une carte rétinotopique.',
    facts: [['Cellule', 'Neurone étoilé, pyramidal'], ['Couche IV', 'très épaisse, strie de Gennari'], ['Entrée', 'thalamus (corps géniculé latéral)'], ['Mitoses', 'quasi nulles']],
    tests: [{ name: 'Déclencher un potentiel d’action', note: 'Ce qu’un neurone fait seul, avant que le réseau s’en mêle.', to: '/neurone' }],
    model: { prefix: 'cortex', parts: ['cells', 'gap', 'disc', 'tight', 'lamina'] },
    life: 'Éclairs : des potentiels d’action. Ils durent ~1 ms ; ici ralentis pour être vus.',
    sim: 'cortex-visuel',
    refs: [
      { label: 'Sánchez-Panchuelo et al. 2012 — la strie de Gennari visible en IRM 7 T, alignée sur V1', url: 'https://doi.org/10.1002/jmri.22822' },
      { label: 'Amunts & Zilles 2015 — les aires du cortex, au-delà de la carte de Brodmann', url: 'https://doi.org/10.1016/j.neuron.2015.12.001' },
    ],
  },
  {
    key: 'hippocampe', organ: 'cerveau', name: 'Hippocampe', size: '1 mm', kingdom: 'animal', division: 'mitose',
    lede: 'Sur la face interne du lobe temporal, une corne enroulée dans un V. Pas du néocortex : trois couches, et un circuit à sens unique qui fixe les souvenirs.',
    renewal: 'débattu',
    neighbour: 'Chaque étage ne parle qu’au suivant : gyrus denté, puis CA3, puis CA1. Une lésion à un seul endroit suffit à couper la boucle.',
    facts: [['Cellule', 'Pyramidal, grain'], ['Couches', '3'], ['Circuit', 'gyrus denté → CA3 → CA1'], ['Mitoses', 'niche sous-granulaire (débattue chez l’humain)']],
    tests: [{ name: 'Déclencher un potentiel d’action', note: 'Ce qu’un neurone fait seul, avant que le réseau s’en mêle.', to: '/neurone' }],
    life: 'Éclairs : des potentiels d’action. Ils durent ~1 ms ; ici ralentis pour être vus.',
    sim: 'hippocampe',
    refs: [
      { label: 'Sorrells et al. 2018 — chez l’humain, la neurogenèse du gyrus denté chute dès l’enfance', url: 'https://doi.org/10.1038/nature25975' },
      { label: 'Moreno-Jiménez et al. 2021 — des preuves de neurogenèse adulte chez l’humain', url: 'https://doi.org/10.1523/JNEUROSCI.0675-20.2020' },
      { label: 'Tosoni et al. 2023 — ce que le séquençage cellule unique dit (et ne dit pas)', url: 'https://doi.org/10.1016/j.neuron.2023.03.010' },
    ],
  },
  {
    key: 'cervelet', organ: 'cerveau', name: 'Cortex cérébelleux', size: '1 mm', kingdom: 'animal',
    lede: 'Trois couches, pas six. Les grains, innombrables, envoient leurs fibres en travers des arbres plats des cellules de Purkinje, seule sortie du cervelet.',
    renewal: 'quasi nul',
    neighbour: 'Tout est rangé à angle droit : les fibres parallèles courent le long de la lamelle, les arbres des cellules de Purkinje se dressent en travers, comme des peignes que traversent des fils.',
    facts: [['Cellule', 'Purkinje, grain'], ['Couches', '3 : moléculaire, Purkinje, grains'], ['Sortie', 'Purkinje seulement (inhibitrice)'], ['Mitoses', 'quasi nulles']],
    tests: [{ name: 'Déclencher un potentiel d’action', note: 'Ce qu’un neurone fait seul, avant que le réseau s’en mêle.', to: '/neurone' }],
    life: 'Éclairs : des potentiels d’action. Ils durent ~1 ms ; ici ralentis pour être vus.',
    sim: 'cervelet',
    refs: [
      { label: 'Ransdell & Nerbonne 2018 — les cellules de Purkinje, seule sortie du cortex cérébelleux', url: 'https://doi.org/10.1007/s00018-018-2868-y' },
      { label: 'Azevedo et al. 2009 — ≈ 86 milliards de neurones dans le cerveau humain', url: 'https://doi.org/10.1002/cne.21974' },
    ],
  },
  {
    key: 'tronc', organ: 'cerveau', name: 'Tronc cérébral', size: '1 cm', kingdom: 'animal',
    lede: 'Une coupe du mésencéphale. Pas de couches : des noyaux de neurones, comme la substance noire, mêlés aux faisceaux qui relient le cerveau à la moelle.',
    renewal: 'quasi nul',
    neighbour: 'Tout passe par ici, dans un espace de quelques centimètres : une petite lésion du tronc cérébral peut toucher à la fois la vigilance, les yeux et les membres.',
    facts: [['Cellule', 'Neurone à dopamine, motoneurone'], ['Organisation', 'noyaux et faisceaux'], ['Neurotransmetteurs', 'dopamine, acétylcholine, glutamate'], ['Mitoses', 'quasi nulles']],
    tests: [{ name: 'Déclencher un potentiel d’action', note: 'Ce qu’un neurone fait seul, avant que le réseau s’en mêle.', to: '/neurone' }],
    life: 'Éclairs : des potentiels d’action. Ils durent ~1 ms ; ici ralentis pour être vus.',
    sim: 'tronc',
    refs: [{ label: 'Chinta & Andersen 2005 — les neurones à dopamine de la substance noire', url: 'https://doi.org/10.1016/j.biocel.2004.09.009' }],
  },
  {
    key: 'blanche', organ: 'cerveau', name: 'Substance blanche', size: '1 mm', kingdom: 'animal', division: 'mitose',
    lede: 'Presque pas de neurones : leurs axones, gainés de myéline, en faisceaux. Entre eux, les oligodendrocytes entretiennent les gaines toute la vie.',
    renewal: 'lent',
    neighbour: 'Un oligodendrocyte gaine des segments de plusieurs axones voisins : quand il meurt, ce sont plusieurs câbles qui perdent un tronçon.',
    facts: [['Cellule', 'Oligodendrocyte, précurseur'], ['Contenu', 'axones myélinisés'], ['Vitesse', 'jusqu’à ~100 m/s sur les gros axones gainés'], ['Mitoses', 'précurseurs (OPC)']],
    tests: [{ name: 'Déclencher un potentiel d’action', note: 'Ce qu’un neurone fait seul, avant que le réseau s’en mêle.', to: '/neurone' }],
    life: 'Éclairs : des potentiels d’action. Ils durent ~1 ms ; ici ralentis pour être vus.',
    sim: 'blanche',
    refs: [{ label: 'Yeung et al. 2014 — chez l’humain, les oligodendrocytes de la substance blanche se renouvellent lentement', url: 'https://doi.org/10.1016/j.cell.2014.10.011' }],
  },
  {
    key: 'bhe', organ: 'cerveau', name: 'Barrière hémato-encéphalique', size: '0,01 mm', kingdom: 'animal',
    lede: 'Un épithélium si serré qu’il décide de ce qui entre dans le cerveau — et qui bloque aussi la plupart des médicaments.',
    renewal: 'lent', division: 'mitose',
    neighbour: 'Les cellules endothéliales sont cousues par des jonctions serrées continues. Ce qui entre doit traverser les cellules, pas passer entre elles.',
    facts: [['Cellule', 'Endothéliale, astrocyte'], ['Renouvellement', 'lent'], ['Jonctions', 'serrées continues'], ['Mitoses', 'rares']],
    tests: [{ name: 'Retirer les jonctions serrées', note: 'Tout passe, y compris ce qui ne devrait pas.' }],
    model: { prefix: 'cerveau', parts: ['cells', 'tight', 'adher', 'gap', 'lamina'] },
    life: 'Le sang file dans la lumière du capillaire (accéléré) ; la ceinture serrée ne laisse rien passer entre les cellules.',
  },
  {
    key: 'myocarde', organ: 'coeur', name: 'Myocarde', size: '0,1 mm', kingdom: 'animal',
    lede: 'Le tissu où un couplage maximal est normal — alors que le même couplage, dans le cortex, est une crise.',
    renewal: 'quasi nul',
    neighbour: 'Les disques intercalaires et les jonctions communicantes font passer le courant d’une cellule à l’autre sans délai. Le tissu bat comme une seule cellule : c’est le but.',
    facts: [['Cellule', 'Cardiomyocyte'], ['Renouvellement', '< 1 % par an'], ['Jonctions', 'communicantes, disques'], ['Mitoses', 'quasi nulles']],
    tests: [{ name: 'Monter le couplage au maximum', note: 'Au cœur c’est normal. La même manette, au cortex, déclenche une crise.' }],
    model: { prefix: 'coeur', parts: ['cells', 'disc', 'gap'] },
    life: 'Chaque cellule est simulée : le nœud sinusal donne le rythme, l’onde traverse l’oreillette, attend au nœud AV, repart par Purkinje dans le ventricule ; chaque cardiomyocyte s’éclaire (calcium) puis se raccourcit. Rarement, un cardiomyocyte entre en cycle et finit binucléé.',
    refs: [{ label: 'Bergmann et al. 2009 — renouvellement des cardiomyocytes, ≈ 1 % par an chez le jeune adulte, moins ensuite', url: 'https://doi.org/10.1126/science.1164680' }, { label: 'Disque intercalaire : jonctions communicantes, adhérentes, desmosomes', url: 'https://pmc.ncbi.nlm.nih.gov/articles/pmid/29876873' }],
    sim: 'myocarde',
  },
  {
    key: 'alveole', organ: 'poumon', name: 'Épithélium alvéolaire', size: '< 1 µm', kingdom: 'animal',
    lede: 'Moins d’un micromètre d’épaisseur : c’est la minceur qui laisse passer l’oxygène.',
    renewal: 'lent', division: 'mitose',
    neighbour: 'Les pneumocytes de type I s’étalent en voile ; ceux de type II, plus rares, sont ceux qui se divisent pour réparer.',
    facts: [['Cellule', 'Pneumocyte I et II'], ['Épaisseur', '< 1 µm'], ['Surface', '≈ 100 m² (70 à 140 selon la mesure)'], ['Réparation', 'par les type II']],
    tests: [{ name: 'Épaissir la barrière', note: 'L’échange chute bien avant que la barrière paraisse abîmée.' }],
    life: 'Respiration ~15 cycles/min, en temps réel ; la diffusion de l’O₂ (bleu) est ralentie.',
    model: { prefix: 'alveole', parts: ['cells', 'gap'] },
    refs: [{ label: 'Gehr, Bachofen et Weibel 1978 — morphométrie du poumon humain normal', url: 'https://doi.org/10.1016/0034-5687(78)90104-4' }],
  },
  {
    key: 'bronche', organ: 'poumon', name: 'Épithélium bronchique', size: '50 µm', kingdom: 'animal',
    lede: 'Un tapis roulant de mucus, poussé par des cils : ce qu’on respire de poussière remonte vers la gorge.',
    renewal: 'quelques mois', division: 'mitose',
    neighbour: 'Les cellules basales, en dessous, ne voient jamais l’air : ce sont elles qui remplacent celles du dessus quand elles meurent.',
    facts: [['Cellules', 'basale, club, ciliée, caliciforme'], ['Cils', '≈ 200 par cellule'], ['Renouvellement', 'lent, rapide après lésion'], ['Mitoses', 'cellules basales']],
    tests: [{ name: 'Arrêter les cils', note: 'Le mucus stagne : c’est ce que fait le tabac.' }],
    life: 'Chaque cellule est simulée : une basale se divise quand une cellule de surface meurt, sa fille monte, passe par le stade club et devient ciliée ou caliciforme ; les cils battent en onde et poussent le mucus.',
    refs: [{ label: 'Rock et al. 2009 — cellules basales souches', url: 'https://doi.org/10.1073/pnas.0906850106' }, { label: 'Montoro et al. 2018 — ionocytes', url: 'https://doi.org/10.1038/s41586-018-0393-7' }],
    sim: 'bronche',
  },
  {
    key: 'muscle', organ: 'quadriceps', name: 'Muscle squelettique', size: '0,1 mm', kingdom: 'animal',
    lede: 'Des cellules géantes, striées, aux centaines de noyaux, qui ne se divisent jamais — et des cellules souches endormies à leur surface pour les réparer.',
    renewal: 'sur lésion', division: 'mitose',
    neighbour: 'Chaque fibre est enveloppée de sa lame basale ; la cellule satellite vit dessous, collée à la fibre. Les fibres d’une même unité motrice se contractent ensemble.',
    facts: [['Cellule', 'Fibre (syncytium)'], ['Types', 'lente I, rapide IIa/IIx'], ['Sarcomère', '≈ 2,5 µm au repos'], ['Mitoses', 'cellules satellites seulement']],
    tests: [{ name: 'Léser une fibre', note: 'Nécrose, macrophages, satellites, fusion : trois semaines en trente secondes.' }],
    life: 'Chaque cellule est simulée : à chaque influx, le calcium s’allume et les sarcomères raccourcissent. Régulièrement, un segment de fibre est lésé : macrophages, cellule satellite qui s’active et se divise, myoblastes, fusion en myotube aux noyaux centraux, maturation.',
    refs: [{ label: 'Relaix & Zammit 2012 — cellules satellites', url: 'https://doi.org/10.1242/dev.069088' }, { label: 'Kuang et al. 2007 — division asymétrique', url: 'https://doi.org/10.1016/j.cell.2007.03.044' }],
    sim: 'muscle',
  },
  {
    key: 'moelle', organ: 'sternum', name: 'Moelle osseuse rouge', size: '1 mm', kingdom: 'animal',
    lede: 'Une souche, quatre usines : globules rouges, polynucléaires, plaquettes, lymphocytes B. Tout part de quelques cellules qui ne se divisent presque jamais.',
    renewal: 'continu', division: 'mitose',
    neighbour: 'La souche n’existe que dans sa niche : cellules réticulaires et vaisseaux la retiennent (CXCL12) et l’empêchent de s’épuiser.',
    facts: [['Production', '≈ 2 millions de rouges / s'], ['Souche', 'CD34+, rare'], ['Îlot', 'macrophage + érythroblastes'], ['Mitoses', 'progéniteurs surtout']],
    tests: [{ name: 'Retirer la niche', note: 'La souche se divise jusqu’à s’épuiser.' }],
    life: 'Chaque cellule est simulée : la souche se divise rarement, le progéniteur choisit sa lignée ; l’érythroblaste expulse son noyau, le neutrophile segmente le sien, le mégacaryocyte grossit sans se diviser et lâche ses plaquettes dans le sinusoïde. Temps compressé : 1 s ≈ 6 h.',
    refs: [{ label: 'Chasis & Mohandas 2008 — îlot érythroblastique', url: 'https://doi.org/10.1182/blood-2008-03-077883' }],
    sim: 'moelle',
  },
  {
    key: 'os', organ: 'bras', name: 'Os cortical', size: '0,2 mm', kingdom: 'animal',
    lede: 'Un tissu dur mais vivant : des ostéoclastes le creusent, des ostéoblastes le rebouchent, et les ostéocytes emmurés dirigent le chantier.',
    renewal: 'remodelage', division: 'mitose',
    neighbour: 'Les ostéocytes se touchent par des prolongements logés dans des canalicules : un réseau qui sent les contraintes et commande où creuser (RANKL) et où freiner la formation (sclérostine).',
    facts: [['Unité', 'ostéon (≈ 0,2 mm de diamètre)'], ['Ostéocytes', '≈ 42 milliards'], ['Résorption', '≈ 3 semaines'], ['Formation', '≈ 3 mois']],
    tests: [{ name: 'Suivre une unité de remodelage', note: 'Ostéoclastes devant, ostéoblastes derrière : un nouvel ostéon se forme.' }],
    life: 'Chaque cellule est simulée : les ostéoclastes creusent un tunnel en avançant, des précurseurs arrivent par le vaisseau et fusionnent ; derrière, les ostéoblastes déposent l’ostéoïde en lamelles, certains s’y laissent emmurer et deviennent ostéocytes, les autres s’aplatissent en cellules bordantes. Temps compressé : 1 s ≈ 4 h.',
    refs: [
      { label: 'Buenzli & Sims 2015 — le réseau des ostéocytes', url: 'https://doi.org/10.1016/j.bone.2015.02.016' },
      { label: 'Nakashima et al. 2011 — RANKL des ostéocytes', url: 'https://doi.org/10.1038/nm.2452' },
      { label: 'Sims & Martin 2014 — le couplage dans l’unité de remodelage', url: 'https://doi.org/10.1038/bonekey.2013.215' },
    ],
    sim: 'os',
  },
  {
    key: 'hepatique', organ: 'foie', name: 'Parenchyme hépatique', size: '1 mm', kingdom: 'animal',
    lede: 'Des cellules au repos qui savent en sortir : retirez une partie du foie, et elles se remettent à se diviser.',
    renewal: 'à la demande', division: 'mitose',
    neighbour: 'Les hépatocytes s’alignent en travées le long des capillaires. C’est la perte de masse, pas l’usure, qui les réveille.',
    facts: [['Cellule', 'Hépatocyte'], ['Au repos', 'la plupart du temps'], ['Régénération', 'en quelques semaines'], ['Mitoses', 'sur demande']],
    tests: [{ name: 'Retirer les deux tiers', note: 'Le tissu reconstruit la masse, pas la forme.' }],
    life: 'Onde calcique entre hépatocytes en temps réel ; sang (rouge) et bile (vert) circulent en sens contraire, accélérés.',
    refs: [{ label: 'Ondes calciques intercellulaires (revue)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4496049' }],
    model: { prefix: 'hepatique', parts: ['cells', 'tight', 'gap'] },
  },
  {
    key: 'tubulaire', organ: 'rein', name: 'Épithélium tubulaire', size: '50 µm', kingdom: 'animal',
    lede: 'Il réabsorbe 99 % de ce que le glomérule a filtré. Ce que l’urine contient, c’est ce qu’il a laissé partir.',
    renewal: 'lent', division: 'mitose',
    neighbour: 'Une bordure en brosse côté lumière, des pompes côté sang : la cellule a deux faces, et c’est la jonction serrée qui les empêche de se mélanger.',
    facts: [['Cellule', 'Cellule tubulaire'], ['Réabsorption', '≈ 99 %'], ['Polarité', 'apicale / basale'], ['Mitoses', 'lentes']],
    tests: [{ name: 'Inverser la polarité', note: 'La pompe travaille, mais dans le mauvais sens.' }],
    life: 'Chaque cellule est simulée : filtration au glomérule, reprise du glucose et de l’eau au tubule proximal, recyclage de l’urée entre le canal collecteur et l’anse, et réparation d’une cellule perdue par une voisine qui se divise.',
    model: { prefix: 'tubulaire', parts: ['cells', 'tight', 'lamina', 'brush'] },
    sim: 'tubulaire',
  },
  {
    key: 'gastrique', organ: 'estomac', name: 'Épithélium gastrique', size: '0,5 mm', kingdom: 'animal',
    lede: 'Le mucus protège, le renouvellement fait le reste : la paroi est refaite plus vite que l’acide ne la ronge.',
    renewal: '3 à 6 jours', division: 'mitose',
    neighbour: 'Les cellules à mucus forment un tapis continu ; les cellules pariétales, en profondeur, pompent l’acide sans s’y exposer.',
    facts: [['Cellule', 'À mucus, pariétale'], ['pH', '1,5 à 3,5'], ['Renouvellement', '3 à 6 jours'], ['Mitoses', 'dans les glandes']],
    tests: [{ name: 'Ralentir le renouvellement', note: 'L’ulcère apparaît là où l’acide gagne la course.' }],
    life: 'Les cellules pariétales pompent des H⁺ vers la lumière de la glande : accéléré.',
    model: { prefix: 'gastrique', parts: ['cells', 'tight', 'lamina'] },
  },
  {
    key: 'germinal', organ: 'gonades', name: 'Épithélium séminifère', size: '0,2 mm', kingdom: 'animal',
    lede: 'Dans le testicule, une réplication, deux divisions : la paroi des tubes séminifères fabrique des spermatozoïdes en continu, de la puberté à la fin de la vie.',
    renewal: 'continu', division: 'meiose',
    neighbour: 'Les cellules germinales mûrissent en s’éloignant de la base, nourries par les cellules de Sertoli qui les enveloppent.',
    facts: [['Cellule', 'Spermatocyte'], ['Division', 'méiose'], ['Issue', '4 spermatides n'], ['Brassage', 'crossing-over']],
    tests: [{ name: 'Suivre une méiose', note: 'Une réplication payée une fois, et quatre cellules à l’arrivée.', to: '/division?mode=meiose' }],
    life: 'Chaque cellule est simulée : la spermatogonie se divise par mitose, la fille engagée franchit la barrière de Sertoli, fait la méiose I (homologues appariés, crossing-over, rose maternel / bleu paternel) puis la méiose II, et les quatre spermatides mûrissent jusqu’à la lumière. Temps compressé : 1 s ≈ 2 jours.',
    model: { prefix: 'germinal', parts: ['cells', 'tight', 'lamina'] },
    sim: 'germinal',
  },
  {
    key: 'ovaire', organ: 'gonades', name: 'Cortex ovarien', size: '2 mm', kingdom: 'animal',
    lede: 'Dans l’ovaire, la méiose se fait par à-coups : arrêtée avant la naissance, reprise un follicule à la fois, à chaque cycle. Le curseur fait défiler les 28 jours.',
    renewal: 'cycle de 28 jours', division: 'meiose',
    neighbour: 'Chaque ovocyte est enfermé dans son follicule : les cellules de la granulosa le nourrissent par des jonctions qui traversent la zone pellucide, les thèques autour fabriquent les androgènes que la granulosa transforme en œstradiol.',
    facts: [['Cellule', 'Ovocyte, granulosa, thèque'], ['Division', 'méiose, arrêtée deux fois'], ['Issue', '1 ovocyte + globules polaires'], ['Réserve', 'fixée avant la naissance']],
    tests: [{ name: 'Voir le cycle complet', note: 'Ovaire et endomètre, avec les hormones.', to: '/planche/cycle' }],
    life: 'Les cellules de la granulosa bougent en permanence. Le curseur fait avancer le cycle : cohorte, dominance, atrésie, ovulation, corps jaune puis corps blanc. Schéma : tailles relatives compressées.',
  },

  {
    key: 'stomates', organ: 'feuille', name: 'Épiderme et stomates', size: '0,3 mm', kingdom: 'vegetal',
    lede: 'Une feuille de lis pousse par sa base. Dans certaines files de l’épiderme, une division inégale fabrique un stomate.',
    renewal: 'pendant la croissance', division: 'mitose',
    neighbour: 'Pas de jonctions serrées ici : la cuticule fait l’étanchéité, et les stomates sont les seules portes réglables.',
    facts: [['Cellules', 'revêtement, garde'], ['Stomates', 'en files, face inférieure'], ['Type', 'anomocytique'], ['Mitoses', 'base de la feuille']],
    tests: [{ name: 'Fermer les stomates', note: 'L’eau est sauvée, la photosynthèse s’arrête.' }],
    life: 'Chaque cellule est simulée : divisions à la base, division asymétrique (SPEECHLESS) dans les files à stomates, mère de stomate (MUTE), une division en long, deux cellules de garde (FAMA) qui ouvrent l’ostiole. Temps compressé : 1 s ≈ 1 h.',
    refs: [{ label: 'Raissig et al. 2017 — MUTE et stomates de graminée (comparaison)', url: 'https://doi.org/10.1126/science.aal3254' }],
    sim: 'stomates',
  },
  {
    key: 'parenchyme', organ: 'feuille', name: 'Mésophylle', size: '0,3 mm', kingdom: 'vegetal',
    lede: 'La feuille de lis est bifaciale : une palissade sous l’épiderme supérieur, un lacuneux plein d’air au-dessous, des stomates en face inférieure.',
    renewal: 'saisonnier',
    neighbour: 'Les plasmodesmes traversent les parois et relient les cytoplasmes : un tissu végétal est un continuum, pas un empilement de boîtes isolées.',
    facts: [['Cellule', 'Chlorophyllienne'], ['Assises', 'palissade, lacuneux'], ['Échanges', 'stomates, lacunes'], ['Mitoses', 'aucune, adulte']],
    tests: [{ name: 'Éclairer un chloroplaste', note: 'Ce que fait une seule de ces usines.', to: '/chloroplaste' }],
    life: 'Cyclose : chloroplastes en « stop-and-go », courses de 1 à 4 µm/s, en temps réel ; le CO₂ (gris) entre par l’ostiole.',
    refs: [{ label: 'Mouvements stop-and-go des dictyosomes (Nebenführ 1999)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC59480' }, { label: 'Taiz, cyclose', url: 'https://learninglink.oup.com/access/content/taiz-plant-physiology-6e-student-resources/taiz-plant-physiology-6e-topic-1-9-directed-organelle-movement-and-cytoplasmic-streaming' }, { label: 'Feuille bifaciale chez Lilium', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10583841' }],
    model: { prefix: 'parenchyme', parts: ['cells', 'lamina', 'brush', 'corne'] },
  },
  {
    key: 'meristeme', organ: 'racine', name: 'Méristème apical', size: '1 mm', kingdom: 'vegetal',
    lede: 'Le pendant végétal de la crypte : des files de petites cellules à gros noyau, un centre quiescent, une coiffe qui protège. La pointe de racine d’oignon, proche du lis, est la préparation classique des mitoses.',
    renewal: 'continu', division: 'mitose',
    neighbour: 'La cellule ne peut pas se serrer en deux : la paroi l’en empêche. Elle construit donc une nouvelle paroi au milieu, la plaque cellulaire.',
    facts: [['Cellule', 'Indifférenciée'], ['Mitoses', 'continues'], ['Cytodiérèse', 'plaque cellulaire'], ['Croissance', 'par l’apex']],
    tests: [{ name: 'Suivre une mitose végétale', note: 'Tout comme chez l’animal, sauf la fin.', to: '/division?mode=mitose&regne=vegetal' }],
    life: 'Chaque cellule est simulée : divisions par plaque cellulaire au méristème, élongation, puis différenciation selon la file — poils absorbants, bande de Caspary, vaisseau qui se lignifie et meurt. Temps compressé : 1 s ≈ 1 h.',
    refs: [{ label: 'Pointe de racine d’oignon (Radboud)', url: 'https://vcbio.science.ru.nl/en/image-gallery/show/PL0196/print' }, { label: 'Centre quiescent et cellules initiales', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5076558' }],
    model: { prefix: 'meristeme', parts: ['cells', 'gap'] },
    sim: 'meristeme',
  },
  {
    key: 'xyleme', organ: 'tige', name: 'Xylème', size: '50 µm', kingdom: 'vegetal',
    lede: 'Mourir est ici la fonction : le vaisseau ne conduit l’eau qu’une fois vidé de son cytoplasme. Ses parois se renforcent d’anneaux, puis d’une spirale, puis de ponctuations.',
    renewal: 'nul',
    neighbour: 'Les éléments de vaisseau s’ouvrent bout à bout par leurs plaques perforées et forment un tube continu ; à côté, le parenchyme et le tube criblé restent vivants.',
    facts: [['Cellule', 'Élément de vaisseau (mort)'], ['Paroi', 'lignifiée'], ['Épaississements', 'annelés, spiralés, ponctués'], ['Mitoses', 'aucune']],
    tests: [{ name: 'Monter l’eau', note: 'Elle est tirée d’en haut, pas poussée d’en bas.' }],
    life: 'Chaque cellule est simulée : le procambium se divise près de l’apex ; en descendant, les files deviennent protoxylème, métaxylème (lignine puis mort), tube criblé (perd son noyau) et cellule compagne, fibres. L’eau monte, le sucre descend.',
    refs: [{ label: 'Britannica — tissus conducteurs', url: 'https://WWW.Britannica.com/plant/angiosperm/Organization-of-the-vascular-tissue' }, { label: 'UF/IFAS — types de cellules du xylème', url: 'https://propg.ifas.ufl.edu/01-biology/02-cell-types/12-celltypes-xylem.html' }],
    model: { prefix: 'xyleme', parts: ['cells', 'lamina'] },
    sim: 'xyleme',
  },
  {
    key: 'sporogene', organ: 'fleur', name: 'Tissu sporogène de l’anthère', size: '0,1 mm', kingdom: 'vegetal',
    lede: 'Dans chaque loge d’anthère, les cellules mères des microspores font leur méiose, nourries par le tapis. L’anthère de lis est un matériel classique pour la voir.',
    renewal: 'saisonnier', division: 'meiose',
    neighbour: 'Quatre assises entourent la loge : épiderme, endothécium à bandes fibreuses, assise moyenne, tapis. Le tapis nourrit les cellules mères, puis disparaît.',
    facts: [['Cellule', 'Mère des microspores'], ['Division', 'méiose'], ['Issue', 'tétrades de 4 microspores'], ['Particularité', 'toutes viables, au contraire de l’ovule']],
    tests: [{ name: 'Suivre une méiose végétale', note: 'Même mécanisme que la gonade, autre issue.', to: '/division?mode=meiose&regne=vegetal' }],
    life: 'Chaque cellule est simulée : callose, méiose I puis II avec cloisons (tétrade), libération par la callase du tapis, exine, mitose pollinique asymétrique, puis mort programmée du tapis. Le cycle recommence.',
    refs: [{ label: 'Méiose dans l’anthère de lis (Radboud)', url: 'https://vcbio.science.ru.nl/en/image-gallery/show/PL0154/print' }, { label: 'Assises de la paroi de l’anthère', url: 'https://academic.oup.com/plcell/article/34/12/4677/6711406' }],
    model: { prefix: 'sporogene', parts: ['cells', 'gap', 'lamina'] },
    sim: 'sporogene',
  },
  {
    key: 'biofilm', organ: 'biofilm', name: 'Communauté du biofilm', size: '50 µm', kingdom: 'bacterie',
    lede: 'Mêmes gènes, destins différents : la quantité de Spo0A phosphorylé dans chaque cellule décide si elle nage, fabrique la matrice, mange ses sœurs ou devient spore.',
    renewal: '≈ 1 h par division', division: 'scission',
    neighbour: 'Les cellules à matrice forment de longues chaînes collées par la protéine TasA et des polysaccharides. Ce sont elles qui tiennent le biofilm, et qui le plissent en gonflant.',
    facts: [['Mobiles', 'flagelles (hag, SigD)'], ['Matrice', 'tasA, epsA–O'], ['Spores', 'Spo0A~P élevé'], ['Division', 'scission binaire']],
    tests: [{ name: 'Affamer le biofilm', note: 'Le sommet passe aux spores : elles survivent des siècles.' }],
    life: 'Chaque cellule est simulée : division binaire (anneau FtsZ), chaînes de cellules à matrice, cellules mobiles à la base, sporulation au sommet (septum asymétrique, préspore avalée, mère qui se lyse), cannibales qui tuent leurs voisines. Temps compressé : 1 s ≈ 10 min.',
    refs: [{ label: 'Vlamakis et al. 2008 — division du travail dans le biofilm', url: 'https://doi.org/10.1101/gad.1645008' }, { label: 'Vlamakis et al. 2013 — revue biofilm B. subtilis', url: 'https://doi.org/10.1038/nrmicro2960' }],
    sim: 'biofilm',
  },
  {
    key: 'coli', organ: 'colonie', name: 'Microcolonie d’E. coli', size: '30 µm', kingdom: 'bacterie',
    lede: 'Une cellule, puis deux, puis cent : la microcolonie vue au microscope. Certaines cellules s’endorment, d’autres se passent un plasmide.',
    renewal: '≈ 20 min par division', division: 'scission',
    neighbour: 'Les cellules se poussent en grandissant : la colonie s’étale en patchs alignés. Un donneur peut tendre un pilus vers sa voisine et lui transmettre un plasmide.',
    facts: [['Division', 'anneau FtsZ, au milieu'], ['Transfert', 'conjugaison (plasmide F)'], ['Persistantes', '≈ 1 cellule sur 10⁵'], ['Nage', 'courses et culbutes']],
    tests: [{ name: 'Ajouter un antibiotique', note: 'Les cellules en croissance meurent, les persistantes endormies survivent.' }],
    life: 'Chaque cellule est simulée : allongement et division au milieu, cellules qui se poussent, conjugaison d’un plasmide (les receveuses s’allument en vert), cellule persistante qui s’arrête de croître, bactéries libres qui nagent en courses et culbutes. Temps compressé : 1 s ≈ 2 min.',
    refs: [{ label: 'Balaban et al. 2004 — persistance', url: 'https://doi.org/10.1126/science.1099390' }],
    sim: 'coli',
  },
  {
    key: 'hymenium', organ: 'carpophore', name: 'Hyménium des lames', size: '50 µm', kingdom: 'champignon',
    lede: 'Chaque baside reçoit deux noyaux (un de chaque parent), les fusionne, fait la méiose, et pousse des spores au bout de stérigmates. Chez Agaricus bisporus : deux spores, pas quatre.',
    renewal: 'continu, pendant la sporée', division: 'meiose',
    neighbour: 'Les basides se tiennent en palissade de part et d’autre de la lame. Les spores sont lancées d’un coup par une goutte d’eau (goutte de Buller), juste assez loin pour tomber entre les lames.',
    facts: [['Baside', 'dicaryon → 2n → méiose'], ['Spores', '2 par baside, binucléées'], ['Éjection', 'goutte de Buller'], ['Vitesse', '≈ 1 m/s, sur 0,1 mm']],
    tests: [{ name: 'Suivre une baside', note: 'Fusion des noyaux, méiose, quatre noyaux, deux spores.' }],
    life: 'Chaque cellule est simulée : baside à deux noyaux, caryogamie, méiose I et II sans division de la cellule (rose et bleu : les deux parents), stérigmates, migration des noyaux dans les spores, puis éjection. Temps compressé : 1 s ≈ 15 min.',
    refs: [{ label: 'Kamzolkina et al. 2006 — méiose et noyaux chez Agaricus bisporus', url: 'https://doi.org/10.3852/mycologia.98.5.763' }],
    sim: 'hymenium',
  },
  {
    key: 'hyphe', organ: 'mycelium', name: 'Hyphes du mycélium', size: '0,1 mm', kingdom: 'champignon',
    lede: 'Un filament qui ne pousse que par sa pointe : tout ce qu’il faut pour construire la paroi y arrive en vésicules, rassemblées dans un point dense, le Spitzenkörper.',
    renewal: 'croissance continue', division: 'mitose',
    neighbour: 'Les cloisons (septa) sont percées d’un pore : le cytoplasme, et même les noyaux, passent d’un compartiment à l’autre. Le mycélium est un seul grand réseau.',
    facts: [['Pointe', 'Spitzenkörper'], ['Cloisons', 'septa à pore (dolipore)'], ['Ramification', 'sous l’apex'], ['Anses d’anastomose', 'absentes chez A. bisporus']],
    tests: [{ name: 'Couper une hyphe', note: 'Les pores se bouchent, le reste du réseau ne saigne pas.' }],
    life: 'Chaque compartiment est simulé : la pointe s’allonge, une cloison se forme derrière elle, des branches partent sous l’apex ; les vésicules (or) remontent vers les pointes. Temps compressé : 1 s ≈ 5 min.',
    refs: [{ label: 'Riquelme et al. 2018 — croissance apicale des hyphes', url: 'https://doi.org/10.1128/MMBR.00068-17' }],
    sim: 'hyphe',
  },
  {
    key: 'levure', organ: 'levure', name: 'Levures en bourgeonnement', size: '30 µm', kingdom: 'champignon',
    lede: 'La division est inégale : la mère garde ses cicatrices et son âge, la fille naît plus petite et neuve. Affamées, certaines font la méiose et donnent un asque à quatre spores.',
    renewal: '≈ 90 min par bourgeon', division: 'mitose',
    neighbour: 'Pas de tissu : chaque cellule vit seule. Mais une fille n’est pas sa mère — un programme propre (ACE2) lui fait couper la paroi de séparation.',
    facts: [['Division', 'bourgeonnement, asymétrique'], ['Mitose', 'fermée (enveloppe intacte)'], ['Vieillissement', '≈ 25 bourgeons par mère'], ['Méiose', 'asque à 4 spores']],
    tests: [{ name: 'Compter les cicatrices', note: 'Chaque anneau de chitine est un bourgeon passé : l’âge de la mère.' }],
    life: 'Chaque cellule est simulée : le bourgeon grossit, le noyau se divise dans le col, la fille se détache (ACE2, chitinase) ; la mère accumule ses cicatrices et finit par mourir de vieillesse. Une cellule affamée fait la méiose et forme un asque. Temps compressé : 1 s ≈ 5 min.',
    refs: [{ label: 'Steinkraus et al. 2008 — vieillissement réplicatif de la levure', url: 'https://doi.org/10.1146/annurev.cellbio.23.090506.123509' }],
    sim: 'levure',
  },
  {
    key: 'arbuscule', organ: 'mycorhize', name: 'Cortex colonisé', size: '0,2 mm', kingdom: 'champignon',
    lede: 'Le champignon entre entre les cellules, pousse dans une cellule du cortex et y ramifie un arbuscule : un arbre minuscule où se font les échanges. Puis l’arbuscule s’effondre, et la cellule s’en remet.',
    renewal: 'arbuscule : ≈ 1 semaine', division: 'mitose',
    neighbour: 'L’arbuscule est DANS la cellule mais pas dans son cytoplasme : la membrane de la plante l’enveloppe (membrane périarbusculaire), et c’est à travers elle que tout passe.',
    facts: [['Entrée', 'hyphopode sur l’épiderme'], ['Échange', 'phosphate → plante ; lipides, sucres → champignon'], ['Gènes de la plante', 'RAM1, PT4, STR'], ['Coloration', 'bleu trypan']],
    tests: [{ name: 'Couper le phosphate du sol', note: 'Plus rien à donner : la plante cesse de nourrir le champignon.' }],
    life: 'Chaque cellule est simulée : l’hyphe arrive du sol, forme un hyphopode, traverse l’épiderme, court entre les cellules du cortex et y bâtit des arbuscules ; phosphate (orange) vers la plante, lipides (vert) vers le champignon ; l’arbuscule meurt et un autre pousse ailleurs.',
    refs: [{ label: 'Gutjahr & Parniske 2013 — colonisation des racines', url: 'https://doi.org/10.1146/annurev-cellbio-101512-122413' }, { label: 'Luginbuehl et al. 2017 — les lipides nourrissent le champignon', url: 'https://doi.org/10.1126/science.aan0081' }],
    sim: 'arbuscule',
  },
]

/* -------------------------------------------------------------- cellule --- */

export interface CellElement {
  key: string
  label: string
  /** 'deux' : présent dans les deux cellules. 'propre' : exclusif à celle-ci. */
  scope: 'deux' | 'propre'
  note: string
  file: string
  /** Le niveau d'en dessous, pour la loupe : une pièce moléculaire. */
  molecule?: { url: string; label: string }
}

/** Pièces toujours affichées, qui ne figurent pas dans la liste des éléments. */
export const CELL_FRAME: Record<CellType, string[]> = {
  animale: ['membrane', 'cytoskeleton', 'ribosomes', 'endosome', 'pit', 'proteasome'],
  vegetale: ['membrane'],
  bacterienne: [],
  fongique: [],
}

export const CELL_DIR: Record<CellType, string> = {
  animale: '/models/cell',
  vegetale: '/models/cell_plant',
  bacterienne: '/models/cell_bact',
  fongique: '/models/cell_fungi',
}

export const CELL_ELEMENTS: Record<CellType, CellElement[]> = {
  animale: [
    { key: 'noyau', label: 'Noyau', scope: 'deux', file: 'nucleus', molecule: { url: '/models/dna.glb', label: 'L’ADN, double hélice' },
      note: 'Au centre, libre de se placer : rien ne le repousse.' },
    { key: 'mito', label: 'Mitochondrie', scope: 'deux', file: 'mitochondria', molecule: { url: '/models/mitochondrie.glb', label: 'Crêtes et membrane interne' },
      note: 'Elles respirent ici comme chez le végétal. La différence n’est pas là.' },
    { key: 'er', label: 'Réticulum', scope: 'deux', file: 'er', molecule: { url: '/models/translation.glb', label: 'Un ribosome traduit l’ARNm' },
      note: 'Les ribosomes y traduisent, puis la protéine part vers le Golgi.' },
    { key: 'golgi', label: 'Appareil de Golgi', scope: 'deux', file: 'golgi', molecule: { url: '/models/protein.glb', label: 'Une protéine repliée, à trier' },
      note: 'Groupé en un seul appareil, contrairement aux dictyosomes dispersés du végétal.' },
    { key: 'lyso', label: 'Lysosome', scope: 'propre', file: 'lysosomes', molecule: { url: '/models/protein.glb', label: 'Des enzymes de dégradation' },
      note: 'La digestion intracellulaire. Chez le végétal, c’est la vacuole qui s’en charge.' },
  ],
  vegetale: [
    { key: 'paroi', label: 'Paroi', scope: 'propre', file: 'paroi',
      note: 'Elle rend la cellule prismatique. C’est le signal le plus fort des deux : un galet contre une boîte.' },
    { key: 'vacuole', label: 'Vacuole', scope: 'propre', file: 'vacuole',
      note: 'Elle prend l’essentiel du volume, et c’est elle qui plaque tout le reste contre la paroi.' },
    { key: 'chloro', label: 'Chloroplaste', scope: 'propre', file: 'chloroplastes', molecule: { url: '/models/chloroplaste.glb', label: 'Thylakoïdes et grana' },
      note: 'Des lentilles, pas des sphères. Leurs grana se voient à la coupe.' },
    { key: 'plasmo', label: 'Plasmodesme', scope: 'propre', file: 'plasmodesmes',
      note: 'Les canaux qui traversent la paroi : une cellule végétale n’est jamais isolée.' },
    { key: 'noyau', label: 'Noyau', scope: 'deux', file: 'noyau', molecule: { url: '/models/dna.glb', label: 'L’ADN, double hélice' },
      note: 'Même organite que chez l’animal, mais écrasé sur le côté par la vacuole.' },
    { key: 'mito', label: 'Mitochondrie', scope: 'deux', file: 'mitochondries', molecule: { url: '/models/mitochondrie.glb', label: 'Crêtes et membrane interne' },
      note: 'Elle respire aussi chez la plante, de jour comme de nuit.' },
    { key: 'er', label: 'Réticulum', scope: 'deux', file: 'er', molecule: { url: '/models/translation.glb', label: 'Un ribosome traduit l’ARNm' },
      note: 'Quelques saccules autour du noyau, le même rôle qu’ailleurs.' },
    { key: 'golgi', label: 'Dictyosomes', scope: 'deux', file: 'golgi', molecule: { url: '/models/protein.glb', label: 'Une protéine repliée, à trier' },
      note: 'Le Golgi végétal est éclaté en petites piles dispersées.' },
  ],
  bacterienne: [
    { key: 'membrane', label: 'Membrane plasmique', scope: 'deux', file: 'membrane', molecule: { url: '/models/membrane.glb', label: 'Une bicouche de lipides' },
      note: 'La seule chose qu’elle partage vraiment avec nos cellules. Elle fait aussi le travail des mitochondries : la respiration s’y passe.' },
    { key: 'ribosomes', label: 'Ribosomes (70S)', scope: 'deux', file: 'ribosomes', molecule: { url: '/models/translation.glb', label: 'Un ribosome traduit l’ARNm' },
      note: 'Plus petits que les nôtres (70S contre 80S) : c’est cette différence que visent beaucoup d’antibiotiques.' },
    { key: 'nucleoide', label: 'Nucléoïde', scope: 'propre', file: 'nucleoide', molecule: { url: '/models/dna.glb', label: 'L’ADN, double hélice' },
      note: 'Un chromosome circulaire de 4,6 millions de paires de bases, replié sans enveloppe. Pas de noyau : transcription et traduction se font en même temps.' },
    { key: 'paroi', label: 'Peptidoglycane', scope: 'propre', file: 'paroi',
      note: 'Un filet de sucres et de peptides entre les deux membranes. La pénicilline empêche de le tisser.' },
    { key: 'membrane_externe', label: 'Membrane externe', scope: 'propre', file: 'membrane_externe',
      note: 'Propre aux bactéries Gram négatif comme E. coli. Elle porte le lipopolysaccharide, que notre système immunitaire reconnaît.' },
    { key: 'plasmide', label: 'Plasmides', scope: 'propre', file: 'plasmide', molecule: { url: '/models/dna.glb', label: 'L’ADN, double hélice' },
      note: 'De petits ADN circulaires en plus du chromosome, qui passent d’une bactérie à l’autre : c’est ainsi que voyagent les résistances.' },
    { key: 'flagelles', label: 'Flagelles', scope: 'propre', file: 'flagelles',
      note: 'Des hélices rigides entraînées par un vrai moteur rotatif, à la base, alimenté par un flux de protons.' },
    { key: 'pili', label: 'Pili', scope: 'propre', file: 'pili',
      note: 'Des poils d’accroche ; le pilus sexuel sert à transmettre un plasmide.' },
  ],
  fongique: [
    { key: 'noyau', label: 'Noyau', scope: 'deux', file: 'noyau', molecule: { url: '/models/dna.glb', label: 'L’ADN, double hélice' },
      note: 'Un vrai noyau, comme chez nous. Sa mitose est « fermée » : l’enveloppe ne disparaît pas.' },
    { key: 'mito', label: 'Mitochondries', scope: 'deux', file: 'mitochondries', molecule: { url: '/models/mitochondrie.glb', label: 'Crêtes et membrane interne' },
      note: 'En réseau tubulaire sous la membrane. Privée d’oxygène, la levure s’en passe et fermente.' },
    { key: 'er', label: 'Réticulum', scope: 'deux', file: 'er', molecule: { url: '/models/translation.glb', label: 'Un ribosome traduit l’ARNm' },
      note: 'Autour du noyau et en feuillets plaqués sous la membrane.' },
    { key: 'golgi', label: 'Citernes du Golgi', scope: 'deux', file: 'golgi', molecule: { url: '/models/protein.glb', label: 'Une protéine repliée, à trier' },
      note: 'Isolées et dispersées, comme chez la plante, pas empilées comme chez l’animal.' },
    { key: 'peroxysomes', label: 'Peroxysomes', scope: 'deux', file: 'peroxysomes',
      note: 'Ils brûlent les acides gras ; c’est chez la levure qu’on a appris à les fabriquer.' },
    { key: 'gouttelettes', label: 'Gouttelettes lipidiques', scope: 'deux', file: 'gouttelettes',
      note: 'Des réserves de graisse, entourées d’une demi-membrane.' },
    { key: 'paroi', label: 'Paroi de chitine', scope: 'propre', file: 'paroi',
      note: 'Une paroi, comme la plante — mais de chitine et de glucanes, la matière des carapaces d’insectes. L’anneau est une cicatrice de bourgeon.' },
    { key: 'vacuole', label: 'Vacuole', scope: 'propre', file: 'vacuole',
      note: 'Grande, comme chez la plante : elle stocke et digère, le rôle de nos lysosomes.' },
    { key: 'membrane', label: 'Membrane plasmique', scope: 'deux', file: 'membrane', molecule: { url: '/models/membrane.glb', label: 'Une bicouche de lipides' },
      note: 'Son stérol est l’ergostérol, pas le cholestérol : c’est la cible des antifongiques.' },
  ],
}

/**
 * Ce qui se joue dans une cellule entre deux divisions. L'ordre suit le
 * trajet d'une protéine : lue dans le noyau, fabriquée sur le réticulum,
 * triée au Golgi, livrée ou détruite. La division, elle, est au niveau du
 * dessus.
 */
export const CELL_PROCESSES: { name: string; where: string; note: string; to: string }[] = [
  { name: 'Transcription', where: 'noyau',
    note: 'L’ADN ne sort jamais. On en copie un passage en ARN, et c’est la copie qui voyage.', to: '/fonction/transcription' },
  { name: 'Traduction', where: 'réticulum',
    note: 'Le ribosome lit l’ARN trois bases à la fois et enfile les acides aminés.', to: '/fonction/traduction' },
  { name: 'Tri et adressage', where: 'Golgi',
    note: 'Chaque protéine reçoit son étiquette de destination. Se tromper d’étiquette, c’est livrer au mauvais endroit.', to: '/fonction/golgi' },
  { name: 'Recyclage', where: 'lysosome',
    note: 'Ce qui est mal replié ou périmé est démonté, et les acides aminés repartent au pot commun.', to: '/demonter' },
]

/* ------------------------------------------------------------- lookups --- */

export const organOf = (key?: string): Organ | undefined => ORGANS.find((o) => o.key === key)
export const tissueOf = (key?: string): Tissue | undefined => TISSUES.find((t) => t.key === key)
export const organsOf = (k: Kind): Organ[] => ORGANS.filter((o) => o.kind === k)
export const tissuesOf = (organ: Organ): Tissue[] =>
  organ.tissues.map((k) => tissueOf(k)).filter((t): t is Tissue => !!t)

/** Un tissu se lit « ne se divise pas » quand il n'a pas de mode de division. */
export const divides = (t: Tissue): boolean => !!t.division

/* --------------------------------------------------------------- échelle --- */

export const DEFAULT: Record<Kind, { organ: string; tissue: string }> = {
  humain: { organ: 'intestin', tissue: 'intestin' },
  vegetal: { organ: 'feuille', tissue: 'parenchyme' },
  bacterie: { organ: 'biofilm', tissue: 'biofilm' },
  champignon: { organ: 'carpophore', tissue: 'hymenium' },
}

/** Les barreaux, reliés au contexte : l'organe et le tissu qu'on traverse. */
export function ladderRows(kind: Kind, ctx: { organ?: string; tissue?: string } = {}) {
  const organ = organOf(ctx.organ) ?? organOf(DEFAULT[kind].organ)!
  const tissue = tissueOf(ctx.tissue) ?? tissuesOf(organ)[0] ?? tissueOf(DEFAULT[kind].tissue)!
  const K = KINDS[kind]
  const cell = CELLS[K.cell]
  const n = K.ladder
  return [
    { name: n[0], size: K.size, to: route.organisme, hint: K.hint },
    { name: n[1], size: organ.size, to: route.organe(organ.key), hint: organ.name.toLowerCase() },
    { name: n[2], size: tissue.size, to: route.tissu(tissue.key), hint: tissue.name.toLowerCase() },
    { name: n[3], size: cell.size, to: route.cellule(K.cell), hint: cell.label.replace('Cellule ', '') },
    { name: n[4], size: '10 nm', to: route.molecule, hint: 'l’établi' },
  ]
}

/* --------------------------------------------------------------- régions --- */

/**
 * Ce que le curseur survole, rendu en organe. Les noms viennent des modèles :
 * three.js renomme « Cerveau.001 » en « Cerveau001 », d'où le test sur le
 * début du nom. La chair du corps (« Corps… ») est la peau.
 */
export function regionOfMesh(kind: Kind, names: string[]): string | null {
  for (const n of names) {
    if (kind === 'humain' && n.startsWith('Corps')) return 'peau'
    const hit = ORGANS.find((o) => o.kind === kind && !o.body &&
      (kind === 'vegetal'
        ? n.startsWith(o.name)          // Fleur_, Feuille_, Tige, Racine_
        : (o.regions ?? o.meshes ?? []).some((m) => n.startsWith(m))))
    if (hit) return hit.key
  }
  return null
}

/** Pour la plante, la région entière s'allume, pas seulement la feuille visée. */
export const regionPrefix = (key: string): string[] => {
  const o = organOf(key)
  if (!o) return []
  return o.kind === 'vegetal' ? [o.name] : (o.regions ?? o.meshes ?? [])
}

/* ------------------------------------------------------------- vignettes --- */

export const thumbOrgan = (key: string) => `/thumbs/organe_${key}.webp`
export const thumbTissue = (key: string) => `/thumbs/tissu_${key}.webp`
export const thumbElement = (t: CellType, key: string) => `/thumbs/cell_${t}_${key}.webp`
export const thumbCell = (t: CellType) => `/thumbs/cell_cellule_${t}.webp`

/** Ce qu'on montre d'un organe isolé : la version fine si elle existe. */
export const isolated = (o: Organ): { url?: string; meshes: string[] } =>
  o.hd ? { url: o.hd, meshes: [''] } : { url: o.url, meshes: o.meshes ?? [] }
