/** Archétype B — réglages, tracé dans le temps, injections en cours de lecture.
 *
 *  Modèle commun : la grandeur mesurée tend vers un niveau cible. Les deux
 *  curseurs fixent ce niveau de départ ; chaque injection le déplace d'un cran,
 *  et la courbe rejoint le nouveau palier en douceur. C'est la forme d'un tracé
 *  de respirométrie, d'une courbe de réponse à la lumière ou d'une courbe de
 *  croissance.
 *
 *  La maquette portait ces règles comme des chaînes passées à eval ; ici ce
 *  sont des fonctions, donc le compilateur les vérifie.
 */

/** Largeur de la fenêtre de tracé, en pas de temps. */
export const SPAN = 220
/** La courbe rejoint sa cible de 12 % par pas. */
const EASE = 0.12

export interface Knob {
  label: string
  max: number
  step: number
  unit: string
  /** Note sous le curseur, choisie selon sa valeur. */
  note: (v: number) => string
  /** Repère marqué sur l'échelle (le seuil d'un neurone, par exemple). */
  mark?: { at: number; label: string }
}

export interface Shot {
  id: string
  label: string
  /** Couleur du repère sur le tracé. */
  color: string
  /** Déplacement du niveau cible, en points. */
  delta: number
}

export interface BState {
  a: number
  b: number
  t: number
  playing: boolean
  events: { id: string; t: number }[]
}

/** Ce que voient les fonctions de rendu d'une page. */
export interface BView {
  a: number
  b: number
  t: number
  /** Niveau courant, en pourcentage. */
  now: number
  /** Niveau cible courant, en pourcentage. */
  target: number
  has: (id: string) => boolean
  level: (k: number) => number
}

export interface Stat {
  label: string
  value: (v: BView) => string
}

export interface ProbeDef {
  text: string
  done: (v: BView) => boolean
}

export interface BPage {
  /** Identifiant au catalogue : donne le numéro, la catégorie et le rendu. */
  id: string
  lede: string
  /** Intitulé du relevé en haut à droite de la scène. */
  unitLabel: string
  traceLabel: string
  /** Graduations de l'axe, du bas vers le haut. */
  axis: [string, string, string]
  /** Durée d'un pas, dans l'unité ci-dessous. */
  tick: number
  timeUnit: string
  a0: number
  b0: number
  /** Niveau cible avant les primes d'injection, en pourcentage. `has` permet
   *  à une variante de changer la FORME de la courbe et pas seulement sa
   *  hauteur : c'est ce qu'il faut pour déplacer un optimum. */
  base: (a: number, b: number, has: (id: string) => boolean) => number
  knobs: [Knob, Knob]
  shots: Shot[]
  sceneTag: (v: BView) => string
  reading: (v: BView) => string
  stats: Stat[]
  probes: ProbeDef[]
  caveat: string
}

export function initialState(page: BPage): BState {
  return { a: page.a0, b: page.b0, t: 0, playing: true, events: [] }
}

/** Construit la vue d'un état : niveau courant, cible, accès aux injections. */
export function view(page: BPage, s: BState): BView {
  const has = (id: string) => s.events.some((e) => e.id === id)
  const hasAt = (id: string, k: number) => s.events.some((e) => e.id === id && e.t <= k)

  const target = (k: number) => {
    let v = page.base(s.a, s.b, (id) => hasAt(id, k))
    for (const sh of page.shots) if (hasAt(sh.id, k)) v += sh.delta
    return Math.max(0, Math.min(100, v))
  }

  const level = (k: number) => {
    let v = target(0)
    for (let i = 1; i <= k; i++) v += (target(i) - v) * EASE
    return v
  }

  return { a: s.a, b: s.b, t: s.t, now: level(s.t), target: target(s.t), has, level }
}

/** Points du tracé dans le repère de l'SVG, et repères des injections. */
export function plot(
  page: BPage,
  s: BState,
  v: BView,
  box: { w: number; low: number; high: number },
) {
  const t0 = Math.max(0, s.t - SPAN)
  const y = (val: number) => box.low - (val / 100) * (box.low - box.high)
  const x = (k: number) => ((k - t0) / SPAN) * box.w

  const pts: string[] = []
  for (let k = t0; k <= s.t; k++) pts.push(`${x(k).toFixed(1)},${y(v.level(k)).toFixed(1)}`)
  const points = pts.join(' ')

  const marks = s.events
    .filter((e) => e.t >= t0)
    .map((e) => {
      const sh = page.shots.find((x2) => x2.id === e.id)!
      const px = x(e.t)
      return {
        id: e.id,
        x: px,
        tx: Math.min(box.w - 170, px + 6),
        color: sh.color,
        label: sh.label,
      }
    })

  return { points, marks }
}
