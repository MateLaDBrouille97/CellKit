import { useSyncExternalStore } from 'react'

/**
 * La vitesse des animations, réglable par l'utilisateur et retenue d'une visite à l'autre.
 * « normale » laisse le temps de lire la légende de chaque étape ; « lente » pour suivre
 * le détail, « rapide » pour revoir.
 */
export type Vitesse = 'lente' | 'normale' | 'rapide'
const CLE = 'ck-vitesse'
const FACTEUR: Record<Vitesse, number> = { lente: 1.6, normale: 1, rapide: 0.55 }
export const LIBELLE_VITESSE: Record<Vitesse, string> = { lente: 'Lente', normale: 'Normale', rapide: 'Rapide' }
const ORDRE: Vitesse[] = ['lente', 'normale', 'rapide']

let actuelle: Vitesse = (() => {
  try { const v = localStorage.getItem(CLE) as Vitesse | null; return v && ORDRE.includes(v) ? v : 'normale' } catch { return 'normale' }
})()
const abonnes = new Set<() => void>()

export function choisirVitesse(v: Vitesse) {
  actuelle = v
  try { localStorage.setItem(CLE, v) } catch { /* navigation privée */ }
  abonnes.forEach((f) => f())
}
export const vitesseSuivante = (v: Vitesse) => ORDRE[(ORDRE.indexOf(v) + 1) % ORDRE.length]
/** Multiplie une durée : 1 en vitesse normale, plus en lente, moins en rapide. */
export const facteurVitesse = (v: Vitesse = actuelle) => FACTEUR[v]

export function useVitesse(): Vitesse {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, () => actuelle, () => actuelle)
}

/** Durées de référence, en vitesse normale (secondes). */
export const DUREES = {
  /** une planche entière, du premier au dernier repère, hors pauses */
  planche: 28,
  /** une pathologie, du sain au stade avancé, hors pauses */
  pathologie: 22,
  /** pause sur chaque étape franchie, pour lire la légende */
  pause: 3,
  /** un cycle menstruel de 28 jours */
  cycle: 28,
  /** une étape d'un récit raconté */
  recit: 11,
}
