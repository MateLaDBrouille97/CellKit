import { Vector3 } from 'three'

/** Code génétique standard, indexé par T,C,A,G sur chaque position. */
const CODE = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'
const IX: Record<string, number> = { T: 0, C: 1, A: 2, G: 3 }

export const COMPLEMENT: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' }
export const RNA_COMPLEMENT: Record<string, string> = { A: 'U', U: 'A', G: 'C', C: 'G' }

export type AaClass = 'hyd' | 'pol' | 'pos' | 'neg' | 'spe'
export type SsType = 'H' | 'E' | 'L'

export const AA_COLORS: Record<AaClass, string> = {
  hyd: '#F0A06A',
  pol: '#A8DCC4',
  pos: '#5F86D1',
  neg: '#B79BE8',
  spe: '#CFC9BD',
}

export const AA_CLASS_LABELS: Record<AaClass, string> = {
  hyd: 'hydrophobe',
  pol: 'polaire',
  pos: 'chargé +',
  neg: 'chargé −',
  spe: 'Gly / Pro (flexible)',
}

export const SS_COLORS: Record<SsType, string> = {
  H: '#8C6FD6',
  E: '#E9905B',
  L: '#9AA39F',
}

export const BASE_COLORS: Record<string, string> = {
  A: '#3FA27A',
  T: '#E9905B',
  U: '#E9905B',
  G: '#8C6FD6',
  C: '#4F82D6',
}

export const AA_NAMES: Record<string, string> = {
  A: 'Alanine', R: 'Arginine', N: 'Asparagine', D: 'Aspartate', C: 'Cystéine',
  Q: 'Glutamine', E: 'Glutamate', G: 'Glycine', H: 'Histidine', I: 'Isoleucine',
  L: 'Leucine', K: 'Lysine', M: 'Méthionine', F: 'Phénylalanine', P: 'Proline',
  S: 'Sérine', T: 'Thréonine', W: 'Tryptophane', Y: 'Tyrosine', V: 'Valine',
  '*': 'Codon stop',
}

export const AA_SHORT: Record<string, string> = {
  A: 'Ala', R: 'Arg', N: 'Asn', D: 'Asp', C: 'Cys', Q: 'Gln', E: 'Glu', G: 'Gly',
  H: 'His', I: 'Ile', L: 'Leu', K: 'Lys', M: 'Met', F: 'Phe', P: 'Pro', S: 'Ser',
  T: 'Thr', W: 'Trp', Y: 'Tyr', V: 'Val', '*': 'Stop',
}

export function translateCodon(codon: string): string {
  const [a, b, c] = codon
  if (!(a in IX) || !(b in IX) || !(c in IX)) return '?'
  return CODE[IX[a] * 16 + IX[b] * 4 + IX[c]]
}

export function aaClass(a: string): AaClass {
  if ('KRH'.includes(a)) return 'pos'
  if ('DE'.includes(a)) return 'neg'
  if ('AVLIMFWC'.includes(a)) return 'hyd'
  if ('GP'.includes(a)) return 'spe'
  return 'pol'
}

export function sanitizeDna(input: string, max = 120): string {
  return input.toUpperCase().replace(/[^ACGT]/g, '').slice(0, max)
}

export interface Translation {
  protein: string[]
  stopped: boolean
  /** Codons lus, du codon d'initiation au codon stop inclus. */
  codons: string[]
  warning: string | null
}

export function translate(seq: string): Translation {
  const protein: string[] = []
  const codons: string[] = []
  let stopped = false
  if (seq.startsWith('ATG')) {
    for (let i = 0; i + 3 <= seq.length; i += 3) {
      const codon = seq.slice(i, i + 3)
      codons.push(codon)
      const aa = translateCodon(codon)
      if (aa === '*') {
        stopped = true
        break
      }
      protein.push(aa)
    }
  }
  let warning: string | null = null
  if (!seq.startsWith('ATG')) {
    warning = "Pas de codon d'initiation ATG en tête : le ribosome ne démarrera pas."
  } else if (!stopped) {
    warning = 'Aucun codon stop (TAA, TAG, TGA) : la lecture ira jusqu’au bout du message.'
  }
  return { protein, stopped, codons, warning }
}

export function toMrna(seq: string): string {
  return seq.replace(/T/g, 'U')
}

export function templateStrand(seq: string): string {
  return seq.split('').map((b) => COMPLEMENT[b] ?? b).join('')
}

export function gcContent(seq: string): number {
  if (!seq.length) return 0
  const gc = seq.split('').filter((b) => b === 'G' || b === 'C').length
  return Math.round((gc / seq.length) * 100)
}

/**
 * Structure secondaire par propension simplifiée.
 * Modèle pédagogique : les vraies prédictions utilisent des méthodes bien plus riches.
 */
export function secondaryStructure(protein: string[], hot = false, chaperone = true): SsType[] {
  let ss: SsType[] = protein.map((a) =>
    'AELKMQR'.includes(a) ? 'H' : 'VIYFTWC'.includes(a) ? 'E' : 'L',
  )
  // un segment trop court ne tient pas : il redevient boucle
  let i = 0
  while (i < ss.length) {
    let j = i
    while (j < ss.length && ss[j] === ss[i]) j++
    if ((ss[i] === 'H' && j - i < 4) || (ss[i] === 'E' && j - i < 2)) {
      for (let k = i; k < j; k++) ss[k] = 'L'
    }
    i = j
  }
  if (hot && !chaperone) ss = ss.map((x, k) => (k % 3 === 0 ? 'L' : x))
  return ss
}

export interface FoldConditions {
  hydrophobic: boolean
  disulfide: boolean
  chaperone: boolean
  ph: number
  temperature: number
}

export const DEFAULT_CONDITIONS: FoldConditions = {
  hydrophobic: true,
  disulfide: true,
  chaperone: true,
  ph: 7,
  temperature: 37,
}

export interface FoldResult {
  /** Positions des carbones alpha, centrées, en ångströms. */
  coords: Vector3[]
  ss: SsType[]
  /** Paires d'indices reliées par un pont disulfure. */
  bridges: [number, number][]
  deltaG: number
  verdict: string
  verdictLevel: 'stable' | 'fragile' | 'unfolded'
  helixRatio: number
  strandRatio: number
  hydrophobicCount: number
}

function rotateAround(v: Vector3, axis: Vector3, angle: number): Vector3 {
  return v.clone().applyAxisAngle(axis, angle)
}

/**
 * Repliement fictif à visée pédagogique.
 * Les hélices sont tracées en spirale, les brins en zigzag, les boucles tournent ;
 * puis les résidus hydrophobes sont ramenés vers le centre et les cystéines appariées.
 * Ce n'est en aucun cas une prédiction de structure réelle.
 */
export function foldProtein(protein: string[], conditions: FoldConditions): FoldResult {
  const { hydrophobic, disulfide, chaperone, ph, temperature } = conditions
  const hot = temperature > 50
  const phExtreme = ph !== 7
  const ss = secondaryStructure(protein, hot, chaperone)

  const segments: [SsType, number][] = []
  let i = 0
  while (i < ss.length) {
    let j = i
    while (j < ss.length && ss[j] === ss[i]) j++
    segments.push([ss[i], j - i])
    i = j
  }

  let pos = new Vector3(0, 0, 0)
  let dir = new Vector3(1, 0, 0)
  let loopIndex = 0
  const points: Vector3[] = []

  for (const [type, len] of segments) {
    const up = Math.abs(dir.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
    const u = dir.clone().cross(up).normalize()
    const w = dir.clone().cross(u)
    if (type === 'H') {
      for (let k = 0; k < len; k++) {
        const center = pos.clone().addScaledVector(dir, 1.5 * k)
        const angle = (k * 100 * Math.PI) / 180
        points.push(
          center
            .clone()
            .addScaledVector(u, 2.3 * Math.cos(angle))
            .addScaledVector(w, 2.3 * Math.sin(angle)),
        )
      }
      pos = pos.clone().addScaledVector(dir, 1.5 * len)
    } else if (type === 'E') {
      for (let k = 0; k < len; k++) {
        points.push(
          pos.clone().addScaledVector(dir, 3.3 * k).addScaledVector(w, k % 2 ? 0.8 : -0.8),
        )
      }
      pos = pos.clone().addScaledVector(dir, 3.3 * len)
    } else {
      const axis = loopIndex % 2 === 0 ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1)
      const total = (hydrophobic ? 0.95 : 0.25) * Math.PI
      for (let k = 0; k < len; k++) {
        dir = rotateAround(dir, axis, total / len).normalize()
        pos = pos.clone().addScaledVector(dir, 3.0)
        points.push(pos.clone())
      }
      loopIndex++
    }
  }

  if (!points.length) {
    return {
      coords: [], ss, bridges: [], deltaG: 0, verdict: 'aucune protéine',
      verdictLevel: 'unfolded', helixRatio: 0, strandRatio: 0, hydrophobicCount: 0,
    }
  }

  const center = points
    .reduce((acc, p) => acc.add(p), new Vector3())
    .multiplyScalar(1 / points.length)
  const collapse = hydrophobic ? (hot && !chaperone ? 0.15 : 0.35) : 0

  const coords = points.map((p, index) => {
    const cls = aaClass(protein[index])
    let q = p.clone()
    if (cls === 'hyd') {
      q = p.clone().addScaledVector(center.clone().sub(p), collapse)
    } else if (hydrophobic) {
      q = p.clone().addScaledVector(p.clone().sub(center), 0.08)
    }
    if (phExtreme && (cls === 'pos' || cls === 'neg')) {
      q = center.clone().addScaledVector(q.clone().sub(center), 1.15)
    }
    if (hot) {
      const a = chaperone ? 1.0 : 3.2
      q.add(
        new Vector3(
          Math.sin(index * 12.9) * a,
          Math.cos(index * 7.3) * a,
          Math.sin(index * 3.1 + 1) * a,
        ),
      )
    }
    return q
  })

  const cysteines = protein.map((a, k) => (a === 'C' ? k : -1)).filter((k) => k >= 0)
  const bridges: [number, number][] = []
  if (disulfide) {
    let a = 0
    let b = cysteines.length - 1
    while (a < b) {
      bridges.push([cysteines[a], cysteines[b]])
      a++
      b--
    }
  }
  for (const [a, b] of bridges) {
    const mid = coords[a].clone().add(coords[b]).multiplyScalar(0.5)
    const d = coords[a].clone().sub(coords[b]).normalize()
    coords[a] = mid.clone().addScaledVector(d, 2.4)
    coords[b] = mid.clone().addScaledVector(d, -2.4)
  }

  const center2 = coords
    .reduce((acc, p) => acc.add(p.clone()), new Vector3())
    .multiplyScalar(1 / coords.length)
  const centered = coords.map((p) => p.clone().sub(center2))

  const helix = ss.filter((x) => x === 'H').length
  const strand = ss.filter((x) => x === 'E').length
  const hydroCount = protein.filter((a) => aaClass(a) === 'hyd').length
  const charged = protein.filter((a) => ['pos', 'neg'].includes(aaClass(a))).length

  let deltaG = -(
    (hydrophobic ? hydroCount * 1.2 : 0) +
    helix * 0.4 +
    strand * 0.5 +
    bridges.length * 2.5
  )
  if (!hydrophobic) deltaG += 6
  if (hot) deltaG += chaperone ? 4 : 9
  if (phExtreme) deltaG += charged * 0.8

  const verdictLevel: FoldResult['verdictLevel'] =
    deltaG < -8 ? 'stable' : deltaG < -3 ? 'fragile' : 'unfolded'
  const verdict =
    verdictLevel === 'stable'
      ? 'repliement stable'
      : verdictLevel === 'fragile'
        ? 'repliement fragile'
        : 'dépliée / risque d’agrégation'

  return {
    coords: centered,
    ss,
    bridges,
    deltaG: Math.round(deltaG * 10) / 10,
    verdict,
    verdictLevel,
    helixRatio: protein.length ? Math.round((helix / protein.length) * 100) : 0,
    strandRatio: protein.length ? Math.round((strand / protein.length) * 100) : 0,
    hydrophobicCount: hydroCount,
  }
}

/** Coordonnées d'une double hélice B : rayon 1 nm, 0,34 nm et 36° par paire de bases. */
export function helixCoordinates(seq: string) {
  const minorGroove = (155 * Math.PI) / 180
  return seq.split('').map((base, k) => {
    const t = (36 * k * Math.PI) / 180
    const z = 0.34 * k - (0.34 * (seq.length - 1)) / 2
    return {
      base,
      complement: COMPLEMENT[base] ?? base,
      a: new Vector3(Math.cos(t), Math.sin(t), z),
      b: new Vector3(Math.cos(t + minorGroove), Math.sin(t + minorGroove), z),
    }
  })
}

export const PRESET_SEQUENCES = [
  { label: 'Hélice amphipathique', seq: 'ATGGCTGAACTGAAAGCTCTGGAAAAACTGGCTGAACTGAAATAA' },
  { label: 'Épingle β', seq: 'ATGAAAGTTACCGTTTATGTTGGTAATGGTAAAACCTATGTTACCGTTTAA' },
  { label: 'Domaine mixte + Cys', seq: 'ATGTGCGCTGAACTGCTGAAAGCTCCGGGTGTTATCGTTTTCACCTGCTAA' },
]
