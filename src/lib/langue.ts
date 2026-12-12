import { useSyncExternalStore } from 'react'

/**
 * La langue de l'interface : français (la langue d'écriture de l'application) ou anglais.
 * Retenue d'une visite à l'autre ; la traduction elle-même est faite par <Traducteur/>.
 */
export type Langue = 'fr' | 'en'
const CLE = 'ck-langue'
let actuelle: Langue = (() => {
  try {
    const v = localStorage.getItem(CLE)
    return v === 'en' ? 'en' : 'fr'
  } catch { return 'fr' }
})()
const abonnes = new Set<() => void>()
if (typeof document !== 'undefined') document.documentElement.lang = actuelle

export function choisirLangue(l: Langue) {
  actuelle = l
  try { localStorage.setItem(CLE, l) } catch { /* navigation privée */ }
  document.documentElement.lang = l
  abonnes.forEach((f) => f())
}
export const langue = () => actuelle
export function useLangue(): Langue {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, () => actuelle, () => actuelle)
}
