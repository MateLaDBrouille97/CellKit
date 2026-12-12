import anchors from './anchors.json'

export type PartId =
  | 'membrane' | 'nucleus' | 'ribosomes' | 'er'
  | 'golgi' | 'mitochondria' | 'lysosomes' | 'cytoskeleton'

export const ALL_PARTS: PartId[] = [
  'membrane', 'nucleus', 'ribosomes', 'er', 'golgi', 'mitochondria', 'lysosomes', 'cytoskeleton',
]

export interface PartInfo {
  id: PartId
  label: string
  color: string
  /** Membrane que cette pièce apporte, et ce qu'elle permet. */
  membrane: string | null
  membraneRole: string
}

export const PARTS: Record<PartId, PartInfo> = {
  membrane: {
    id: 'membrane', label: 'Membrane plasmique', color: '#E7B9A2',
    membrane: 'Membrane plasmique',
    membraneRole: "Frontière sélective, support des pompes et des récepteurs, surface de fusion pour la sécrétion.",
  },
  nucleus: {
    id: 'nucleus', label: 'Noyau et ADN', color: '#C9B8EE',
    membrane: 'Enveloppe nucléaire',
    membraneRole: "Deux membranes percées de pores : elles séparent la transcription de la traduction.",
  },
  ribosomes: {
    id: 'ribosomes', label: 'Ribosomes', color: '#4F3F7A',
    membrane: null,
    membraneRole: "Seuls organites sans membrane : des assemblages d'ARN et de protéines.",
  },
  er: {
    id: 'er', label: 'Réticulum endoplasmique', color: '#B8A3E6',
    membrane: 'Membrane du réticulum',
    membraneRole: "Point d'entrée de la voie de sécrétion : la chaîne la traverse pendant sa fabrication.",
  },
  golgi: {
    id: 'golgi', label: 'Appareil de Golgi', color: '#3E8A6E',
    membrane: 'Citernes du Golgi',
    membraneRole: "Compartiments empilés, chacun avec ses enzymes : trier commence par séparer.",
  },
  mitochondria: {
    id: 'mitochondria', label: 'Mitochondries', color: '#F2A779',
    membrane: 'Membrane interne mitochondriale',
    membraneRole: "Elle porte la chaîne respiratoire ; le gradient de protons à travers elle fabrique l'ATP.",
  },
  lysosomes: {
    id: 'lysosomes', label: 'Lysosomes', color: '#B79BE8',
    membrane: 'Membrane lysosomale',
    membraneRole: "Elle enferme les enzymes digestives et maintient un pH acide, à l'écart du cytosol.",
  },
  cytoskeleton: {
    id: 'cytoskeleton', label: 'Cytosquelette', color: '#9AA39F',
    membrane: null,
    membraneRole: "Pas de membrane, mais les rails sur lesquels les vésicules sont tirées.",
  },
}

export type Vec3 = [number, number, number]

const A = anchors as unknown as Record<string, Vec3>

/** Ce qu'une phase coute, et ce qu'elle rend. */
export interface Energy {
  /** Cout en ATP pour un cycle, une proteine de 300 acides amines. */
  atp: number
  /** A quoi se rapporte le cout. */
  unit: string
  detail: string
  who: string
  /** Etat du cargo pendant cette phase : il se transforme en avancant. */
  mol: MolKind
  /** Ce que la phase rend a la cellule. Seules les phases du retour en ont. */
  rec?: string
}

/** Les etats successifs du cargo, de l'ADN aux acides amines rendus. */
export type MolKind = 'dna' | 'rna' | 'chain' | 'vesicle' | 'delivered' | 'uptake' | 'sorted' | 'bricks'

export interface Phase {
  n: string
  place: string
  label: string
  requires: PartId[]
  text: string
  membraneEvent: string
  from: Vec3
  to: Vec3
  energy: Energy
}

export const PHASES: Phase[] = [
  {
    n: '01', place: 'Noyau', label: 'Réplication de l’ADN', requires: ['membrane', 'nucleus'],
    text: "Les deux brins se séparent et chaque brin sert de modèle. Une fourche humaine avance de 1 à 2 kb par minute, et des dizaines de milliers d'origines partent en parallèle.",
    membraneEvent: "L'enveloppe nucléaire, faite de deux membranes, garde l'ADN à l'abri du cytoplasme.",
    from: A.nucleusCenter, to: A.nucleusEdge,
    energy: { atp: 6000, unit: '2 par nucléotide ajouté', detail: '1 500 paires copiées, soit 3 000 nucléotides', who: 'Polymérase et hélicase', mol: 'dna' },
  },
  {
    n: '02', place: 'Noyau', label: 'Transcription en ARNm', requires: ['membrane', 'nucleus'],
    text: "L'ARN polymérase II lit le brin matrice et fabrique l'ARN messager, à environ 1,5 à 4 kb par minute. L'uracile y remplace la thymine.",
    membraneEvent: "Cette même enveloppe sépare transcription et traduction : chez la bactérie, les deux seraient couplées.",
    from: A.nucleusCenter, to: A.pore,
    energy: { atp: 3000, unit: '2 par nucléotide ajouté', detail: '1 500 nucléotides d’ARN', who: 'ARN polymérase II', mol: 'rna' },
  },
  {
    n: '03', place: 'Pore', label: 'Export nucléaire', requires: ['membrane', 'nucleus'],
    text: "Coiffé et pourvu de sa queue poly-A, l'ARN messager franchit un pore nucléaire et passe dans le cytoplasme.",
    membraneEvent: "Le pore est un canal qui traverse les deux membranes de l'enveloppe : la seule porte de sortie.",
    from: A.pore, to: A.erSite,
    energy: { atp: 30, unit: '1 GTP par cycle de Ran', detail: 'le gradient de Ran donne la direction, pas la poussée', who: 'GTPase Ran', mol: 'rna' },
  },
  {
    n: '04', place: 'Ribosome', label: 'Traduction', requires: ['membrane', 'ribosomes'],
    text: "Le ribosome lit les codons trois par trois, à 2 à 6 acides aminés par seconde. Un peptide signal fait entrer la chaîne dans le réticulum.",
    membraneEvent: "Le peptide signal ouvre un canal dans la membrane du réticulum : la chaîne la traverse en se fabriquant.",
    from: A.erSite, to: A.erExit,
    energy: { atp: 1202, unit: '4 par acide aminé', detail: '300 acides aminés, plus 2 GTP pour l’initiation', who: 'Synthétase, EF-Tu, EF-G', mol: 'chain' },
  },
  {
    n: '05', place: 'RE → Golgi', label: 'Transport en vésicule', requires: ['membrane', 'er'],
    text: "La protéine quitte le réticulum dans une vésicule COPII, tirée le long des microtubules jusqu'à la face cis du Golgi.",
    membraneEvent: "La vésicule est un morceau de membrane du réticulum qui bourgeonne : le cargo ne traverse jamais le cytosol.",
    from: A.erExit, to: A.golgiCis,
    energy: { atp: 1250, unit: '1 par pas de 8 nm', detail: '10 µm parcourus, soit 1 250 pas', who: 'Kinésine', mol: 'vesicle' },
  },
  {
    n: '06', place: 'Golgi', label: 'Tri et maturation', requires: ['membrane', 'golgi'],
    text: "Le Golgi modifie la protéine, la glycosyle, puis la trie face trans selon son adresse.",
    membraneEvent: "Chaque citerne du Golgi est une membrane distincte, avec ses propres enzymes.",
    from: A.golgiCis, to: A.golgiTrans,
    energy: { atp: 25, unit: '≈ 2 par sucre activé', detail: '≈ 12 sucres sur un N-glycane', who: 'Glycosyltransférases', mol: 'vesicle' },
  },
  {
    n: '07', place: 'Destinations', label: 'Livraison', requires: ['membrane'],
    text: "Trois sorties : sécrétion hors de la cellule, insertion dans la membrane plasmique, ou livraison au lysosome.",
    membraneEvent: "La vésicule fusionne avec la membrane plasmique : sécréter, c'est fusionner deux membranes.",
    from: A.golgiTrans, to: A.membraneExit,
    energy: { atp: 3, unit: '0 pour la fusion', detail: 'la fusion est gratuite ; réarmer les SNARE coûte', who: 'NSF, après coup', mol: 'delivered' },
  },
  // Le trajet ne s'arrete pas a la livraison : il se retourne. Sans ce retour,
  // la membrane gonflerait a chaque fusion et les acides amines ne reviendraient
  // jamais alimenter la traduction.
  {
    n: '08', place: 'Membrane', label: 'Reprise de membrane', requires: ['membrane'],
    text: "Chaque fusion ajoute de la membrane. Une cellule réinternalise l'équivalent de toute sa surface une à cinq fois par heure, et l'équilibre tient parce que le recyclage suit.",
    membraneEvent: "Un manteau de clathrine courbe la membrane en fossette, la dynamine pince le col : la membrane livrée revient.",
    from: A.membraneExit, to: A.pit,
    energy: { atp: 120, unit: '≈ 1 ATP par triskèle décapé', detail: 'un manteau de clathrine en compte une centaine', who: 'Dynamine et Hsc70', mol: 'uptake',
      rec: 'La surface rendue à la cellule' },
  },
  {
    n: '09', place: 'Endosome', label: 'Tri à l’endosome', requires: ['membrane'],
    text: "L'endosome s'acidifie et décide, protéine par protéine : repartir vers la surface par les tubules de recyclage, ou descendre vers le lysosome.",
    membraneEvent: "Les tubules de recyclage bourgeonnent de l'endosome : trier, c'est séparer deux membranes qui n'iront pas au même endroit.",
    from: A.pit, to: A.endosome,
    energy: { atp: 150, unit: '≈ 2 ATP pour 3 protons pompés', detail: 'ordre de grandeur : la pompe tourne en continu, le coût est un débit', who: 'V-ATPase', mol: 'sorted',
      rec: 'Les récepteurs renvoyés à la surface' },
  },
  {
    n: '10', place: 'Protéasome', label: 'Dégradation', requires: ['membrane', 'lysosomes'],
    text: "Protéasome pour le cytosol, lysosome pour le reste. Les acides aminés retournent au pool et repartent en traduction : la boucle se ferme.",
    membraneEvent: "Le protéasome n'a pas de membrane : c'est un tonneau ouvert aux deux bouts, qui ne digère que ce qu'on lui pousse dedans.",
    from: A.endosome, to: A.proteasome,
    energy: { atp: 110, unit: '50 à 160 ATP par protéine', detail: '≈ 80 pour une protéine de 50 kDa avec sa chaîne d’ubiquitine', who: 'Protéasome 26S', mol: 'bricks',
      rec: '300 acides aminés rendus au pool' },
  },
]

export const EXTRA_DESTINATIONS: Vec3[] = [A.membraneInsert, A.lysosome]

export type EntryStatus = 'ok' | 'skip' | 'stop' | 'detour'

export interface TrackEntry {
  phase: Phase
  status: EntryStatus
  /** Multiplicateur de vitesse : < 1 signifie ralenti. */
  speed: number
  text: string
}

export type OutcomeKind = 'complete' | 'stop' | 'detour'

export interface Outcome {
  kind: OutcomeKind
  /** Index de la phase où le cycle s'est arrêté ou a dévié. */
  phase: number
  blocking: PartId | null
}

export interface Track {
  entries: TrackEntry[]
  outcome: Outcome
}

/** Déroule le cycle pour un jeu de pièces donné : ce qui passe, ce qui ralentit, ce qui casse. */
export function buildTrack(placed: PartId[]): Track {
  const has = (id: PartId) => placed.includes(id)
  const entries: TrackEntry[] = []
  let outcome: Outcome = { kind: 'complete', phase: PHASES.length - 1, blocking: null }

  for (let i = 0; i < PHASES.length; i++) {
    const phase = PHASES[i]
    const missing = phase.requires.filter((r) => !has(r))

    if (missing.length) {
      if (!has('membrane')) {
        entries.push({
          phase, status: 'stop', speed: 1,
          text: "Sans membrane, il n'y a pas de cellule : ni frontière, ni gradient, ni surface de fusion. Rien ne peut commencer.",
        })
        outcome = { kind: 'stop', phase: i, blocking: 'membrane' }
        break
      }
      if (i <= 2 && !has('nucleus')) {
        entries.push({
          phase, status: 'skip', speed: 2.2,
          text: "Pas de noyau : ni réplication ni transcription. Le cycle repart des ARN messagers déjà en stock dans le cytoplasme.",
        })
        continue
      }
      if (i === 3 && !has('ribosomes')) {
        entries.push({
          phase, status: 'stop', speed: 1,
          text: "Aucun ribosome : l'ARN messager ne sera jamais lu, quelle que soit la quantité disponible.",
        })
        outcome = { kind: 'stop', phase: i, blocking: 'ribosomes' }
        break
      }
      if (i === 4 && !has('er')) {
        entries.push({
          phase, status: 'detour', speed: 1,
          text: "Pas de réticulum, donc pas de voie de sécrétion. Les ribosomes libres fabriquent quand même les protéines du cytosol, du noyau, des mitochondries et des peroxysomes.",
        })
        outcome = { kind: 'detour', phase: i, blocking: 'er' }
        break
      }
      if (i === 9 && !has('lysosomes')) {
        entries.push({
          phase, status: 'detour', speed: 1,
          text: "Sans lysosome, le protéasome continue de recycler le cytosol, mais les débris membranaires s'entassent sans être digérés.",
        })
        outcome = { kind: 'detour', phase: i, blocking: 'lysosomes' }
        break
      }
      if (i === 5 && !has('golgi')) {
        entries.push({
          phase, status: 'stop', speed: 1,
          text: "Sans Golgi, le cargo ne peut plus être trié : il s'accumule dans le réticulum, qui se dilate.",
        })
        outcome = { kind: 'stop', phase: i, blocking: 'golgi' }
        break
      }
    }

    let speed = 1
    let text = phase.text
    if (!has('mitochondria')) {
      speed *= 0.55
      text += ' La cellule ne vit que de glycolyse : tout avance au ralenti.'
    }
    if (i === 4 && !has('cytoskeleton')) {
      speed *= 0.45
      text += " Sans microtubules, la vésicule dérive au lieu d'être tirée."
    }
    entries.push({ phase, status: 'ok', speed, text })
  }

  return { entries, outcome }
}

export interface Survival {
  duration: string
  why: string
}

/** Estimation qualitative de survie, à partir de la pièce la plus limitante. */
export function estimateSurvival(placed: PartId[]): Survival {
  const has = (id: PartId) => placed.includes(id)
  if (!has('membrane')) return { duration: 'Nulle', why: "Sans enceinte, il n'y a pas de cellule." }
  if (!has('nucleus')) {
    return {
      duration: '1 à 3 jours',
      why: "Les cellules énucléées tiennent sur leurs ARN en stock, puis la synthèse s'arrête.",
    }
  }
  if (!has('ribosomes')) return { duration: 'Quelques heures', why: 'Plus aucun renouvellement de protéines.' }
  if (!has('mitochondria')) {
    return {
      duration: 'Dépend du milieu',
      why: "Sans ADN mitochondrial, les cellules ne poussent qu'avec pyruvate et uridine ajoutés.",
    }
  }
  if (!has('golgi')) return { duration: 'Jours, en souffrance', why: 'Le réticulum se dilate sous le cargo accumulé.' }
  if (!has('lysosomes')) return { duration: 'Semaines, en surcharge', why: "L'autophagie est bloquée, les déchets s'accumulent." }
  if (!has('cytoskeleton')) return { duration: 'Réduite', why: 'La cellule perd sa forme et son transport interne.' }
  if (!has('er')) return { duration: 'Longue, mais muette', why: 'La cellule vit sans rien sécréter.' }
  return { duration: 'Indéfinie en culture', why: 'Tous les compartiments sont là : la cellule se renouvelle.' }
}

export interface Phenomenon {
  id: string
  title: string
  text: string
}

/** Phénomènes réels qu'une configuration reproduit, à découvrir en explorant. */
export const PHENOMENA: Record<PartId, Phenomenon | undefined> = {
  membrane: undefined,
  ribosomes: undefined,
  er: undefined,
  nucleus: {
    id: 'cytoplaste', title: 'Un cytoplaste',
    text: "Une cellule dont on a retiré le noyau. On en fabrique à la centrifugeuse : elles restent vivantes 1 à 3 jours et continuent de traduire leurs ARN en stock, puis s'éteignent.",
  },
  golgi: {
    id: 'brefeldine', title: 'L’effet de la bréfeldine A',
    text: "Cette molécule fongique désassemble le Golgi. Les protéines de sécrétion s'accumulent alors dans le réticulum, qui se dilate — exactement ce que tu viens de provoquer.",
  },
  mitochondria: {
    id: 'rho0', title: 'Des cellules rho-zéro',
    text: "Des cellules privées de leur ADN mitochondrial. Elles ne vivent que de glycolyse et ne poussent qu'avec du pyruvate et de l'uridine dans le milieu.",
  },
  cytoskeleton: {
    id: 'nocodazole', title: 'L’effet du nocodazole',
    text: "Ce poison dépolymérise les microtubules. Le transport du réticulum vers le Golgi s'effondre et le Golgi se fragmente en îlots dispersés.",
  },
  lysosomes: {
    id: 'surcharge', title: 'Une surcharge lysosomale',
    text: "Le principe des maladies de surcharge : les substrats non dégradés s'accumulent, la fusion avec les autophagosomes échoue et le flux autophagique se bloque.",
  },
}

export const PHENOMENON_ORDER = ['cytoplaste', 'brefeldine', 'rho0', 'nocodazole', 'surcharge']

/** Résumé d'un essai, tel qu'il s'inscrit au carnet. */
export function describeRun(placed: PartId[], track: Track) {
  const removed = ALL_PARTS.filter((p) => !placed.includes(p))
  const config = removed.length
    ? 'sans ' + removed.map((p) => PARTS[p].label.toLowerCase()).join(', ')
    : 'cellule complète'
  const { kind, phase } = track.outcome
  const outcome =
    kind === 'stop' ? 'arrêt en ' + PHASES[phase].label.toLowerCase()
      : kind === 'detour' ? 'détour par la voie cytosolique, aucune sécrétion'
        : removed.length ? 'cycle complet, mais ralenti ou dégradé'
          : 'cycle complet jusqu’à la sécrétion'
  return { config, outcome, kind }
}


export interface EnergyPoint {
  phase: Phase
  status: EntryStatus
  /** Cout retenu : zero pour une phase sautee ou bloquee. */
  atp: number
  /** Cumul a la fin de cette phase. */
  cumulative: number
}

export interface EnergyProfile {
  points: EnergyPoint[]
  /** Facture du cycle complet, toutes pieces en place. */
  total: number
  /** Ce que coute la jambe de retour. */
  back: number
  backShare: number
  /** Ce que le retour rend, dans l'ordre des phases. */
  recovered: { text: string; reached: boolean }[]
  /** Cumul atteint a l'instant courant, interpolation comprise. */
  spent: number
}

/**
 * Profil energetique d'un essai.
 * `at` est la position dans le deroule : partie entiere = phase, decimale = avancement.
 * Passer null fige le profil a la fin (rien en cours).
 */
export function energyProfile(track: Track, at: number | null): EnergyProfile {
  const total = PHASES.reduce((a, p) => a + p.energy.atp, 0)
  const back = PHASES.filter((p) => p.energy.rec).reduce((a, p) => a + p.energy.atp, 0)
  const idx = at === null ? track.entries.length - 1 : Math.min(Math.floor(at), track.entries.length - 1)
  const local = at === null ? 1 : Math.min(1, Math.max(0, at - idx))

  let run = 0
  let spent = 0
  const points = track.entries.map((e, i) => {
    const atp = e.status === 'skip' || e.status === 'stop' ? 0 : e.phase.energy.atp
    run += atp
    if (i < idx) spent += atp
    else if (i === idx) spent += atp * local
    return { phase: e.phase, status: e.status, atp, cumulative: run }
  })

  return {
    points, total, back,
    backShare: Math.round((back / total) * 100),
    recovered: track.entries
      .filter((e) => e.phase.energy.rec)
      .map((e) => ({ text: e.phase.energy.rec as string, reached: track.entries.indexOf(e) <= idx && e.status === 'ok' })),
    spent: Math.round(spent),
  }
}
