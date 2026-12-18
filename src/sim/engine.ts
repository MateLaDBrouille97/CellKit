/**
 * Le moteur des tissus vivants : des cellules une à une.
 *
 * Chaque cellule a un type, une position, une taille, des gènes allumés à
 * un certain niveau, et peut se diviser. Le modèle d'un tissu (peau,
 * intestin, racine) décide de qui se divise, où vont les filles, et comment
 * l'expression des gènes change quand la cellule avance ; le rendu ne fait
 * que suivre.
 *
 * Unités : µm environ. Le temps est compressé, et chaque modèle dit de
 * combien (« 1 s ≈ 12 h »).
 */

export interface Mitosis {
  /** Avancement de 0 à 1 : prophase, métaphase, anaphase, cytodiérèse. */
  t: number
  /** Durée en secondes simulées. */
  dur: number
  /** Axe de séparation des chromosomes, en radians dans le plan (0 = x). */
  axis: number
  /** Ce que deviennent les filles, décidé par le modèle à la fin. */
  onDone: (a: SimCell, b: SimCell) => void
  /** Mitose, ou première / seconde division de méiose (chromosomes colorés
   *  par origine : maternelle, paternelle). */
  kind?: 'mitose' | 'meiose1' | 'meiose2' | 'scission'
  /** Le noyau se divise mais pas la cellule (cardiomyocyte binucléé). */
  noCyto?: boolean
}

export interface Particle { x: number; y: number; z: number; r: number; color: string; vx?: number; vy?: number; vz?: number; life?: number; kind?: string }

/** Un segment : axone, gaine de myéline, prolongement, vaisseau. */
/** `z` : profondeur du début ; `bz` : celle de la fin, si le segment traverse l'épaisseur (sinon `z`). */
export interface Link { ax: number; ay: number; bx: number; by: number; z?: number; bz?: number; r: number; color: string }

/** Un fond fixe : lame basale, lumière, capillaire, sinusoïde. */
export interface Rect { x: number; y: number; w: number; h: number; z?: number; d?: number; color: string; opacity?: number; label?: string }

export interface SimCell {
  id: number
  type: string
  /** Position et taille cibles (le rendu les rejoint en douceur). */
  x: number; y: number; z: number
  w: number; h: number; d: number
  /** Orientation dans le plan, en radians. */
  rot: number
  /** Niveau d'expression de chaque gène, 0 à 1. */
  expr: Record<string, number>
  /** Taille du noyau (0 : pas de noyau). */
  nucleus: number
  /** Disparition en cours (desquamation, chute au sommet, mort). */
  dying: number
  mitosis: Mitosis | null
  /** Détails propres au type : mucus, granules, mélanine, poil, lignine… */
  extra: Record<string, number>
  /** Données du modèle (position dans une file, âge…). */
  data: Record<string, number>
}

export interface CellTypeDef {
  label: string
  color: string
  desc: string
  /** Couleur des grains, si ce type en porte. */
  granule?: string
  /** Silhouette : boîte (épithélium, paroi végétale), sphère/ellipsoïde,
   *  bâtonnet (bactérie, fibre musculaire), fuseau (fibroblaste, myoblaste),
   *  disque biconcave (globule rouge), cône (soma pyramidal). */
  shape?: 'box' | 'sphere' | 'capsule' | 'spindle' | 'disc' | 'cone'
}

export interface GeneDef {
  key: string
  protein: string
  color: string
  /** Où on l'attend, en une phrase. */
  where: string
}

export interface SimModel {
  key: string
  title: string
  /** Comment lire le temps : « 1 s ≈ 12 h ». */
  clock: string
  plant?: boolean
  types: Record<string, CellTypeDef>
  genes: GeneDef[]
  cells: SimCell[]
  step: (dt: number) => void
  /** Phrase qui dit ce que fait cette cellule, pour la fiche. */
  describe: (c: SimCell) => string
  /** Molécules ou corpuscules qui circulent (urée, mucus, plaquettes…). */
  particles?: Particle[]
  /** Légende des particules. */
  particleLegend?: { color: string; label: string }[]
  /** Une phrase pour le panneau : le point à retenir. */
  note?: string
  /** Segments dessinés (le modèle peut les modifier à chaque pas). */
  links?: Link[]
  /** Fonds fixes. */
  rects?: Rect[]
  /** Détails 3D dont ce tissu se sert (cils, flagelle, lobes…). */
  extras?: string[]
  /** Cadrage : centre et taille de la coupe. */
  view?: { cx: number; cy: number; w: number; h: number }
}

/** Fait avancer et vieillir des particules ; retire celles qui ont fini. */
export function moveParticles(ps: Particle[], dt: number) {
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i]
    p.x += (p.vx ?? 0) * dt; p.y += (p.vy ?? 0) * dt; p.z += (p.vz ?? 0) * dt
    if (p.life !== undefined) { p.life -= dt; if (p.life <= 0) ps.splice(i, 1) }
  }
}

let nextId = 1
export const newId = () => nextId++

export function makeCell(p: Partial<SimCell> & { type: string }): SimCell {
  return {
    id: newId(), x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, rot: 0,
    expr: {}, nucleus: 1, dying: 0, mitosis: null, extra: {}, data: {},
    ...p,
  }
}

/** Générateur pseudo-aléatoire reproductible. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** Une fenêtre : monte entre a et b, redescend entre c et d. */
export const window4 = (a: number, b: number, c: number, d: number, x: number) =>
  smooth(a, b, x) * (1 - smooth(c, d, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Démarre une mitose : la cellule s'arrondit, l'enveloppe du noyau tombe. */
export function startMitosis(c: SimCell, axis: number, dur: number, onDone: Mitosis['onDone'], kind: Mitosis['kind'] = 'mitose') {
  c.mitosis = { t: 0, dur, axis, onDone, kind }
}

/**
 * Fait avancer les mitoses ; à la fin, la cellule devient deux filles posées
 * de part et d'autre du plan de division. Renvoie les filles nées.
 */
export function advanceMitoses(cells: SimCell[], dt: number): SimCell[] {
  const born: SimCell[] = []
  for (const c of cells) {
    const m = c.mitosis
    if (!m) continue
    m.t += dt / m.dur
    if (m.t < 1) continue
    c.mitosis = null
    if (m.noCyto) { m.onDone(c, c); continue }
    const ax = Math.cos(m.axis), ay = Math.sin(m.axis)
    // la taille le long de l'axe est partagée en deux — l'axe lu dans le
    // repère de la cellule, qui peut être tournée (bâtonnet, hyphe)
    const la = m.axis - c.rot
    const along = Math.abs(Math.cos(la)) >= Math.abs(Math.sin(la)) ? 'w' : 'h'
    const half = (along === 'w' ? c.w : c.h) / 2
    const b: SimCell = {
      ...c, id: newId(), expr: { ...c.expr }, extra: { ...c.extra }, data: { ...c.data }, mitosis: null,
    }
    if (along === 'w') { c.w = half; b.w = half } else { c.h = half; b.h = half }
    c.x -= ax * half / 2; c.y -= ay * half / 2
    b.x += ax * half / 2; b.y += ay * half / 2
    m.onDone(c, b)
    born.push(b)
  }
  return born
}
