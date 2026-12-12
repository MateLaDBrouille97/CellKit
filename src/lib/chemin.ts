import { useEffect } from 'react'
import { cellOfKind, organOf, tissueOf, tissuesOf, type CellType } from '@/lib/descent'

/**
 * Le chemin de descente en cours : quel organe, quel tissu, quelle cellule.
 * L'en-tête s'en sert pour que « Organe », « Tissu » et « Cellule » ramènent
 * là où l'on était (gonades → cortex ovarien → cellule), et non à une page
 * par défaut (l'intestin). Gardé pour la session de l'onglet.
 */
export interface Chemin { organe?: string; appareil?: string; tissu?: string; cellule?: CellType }
const CLE = 'cellkit-chemin'
let chemin: Chemin = (() => { try { return JSON.parse(sessionStorage.getItem(CLE) ?? '{}') } catch { return {} } })()

export function retiens(partiel: Chemin) {
  // changer d'organe oublie le tissu et la cellule d'un autre organe
  if (partiel.organe && partiel.organe !== chemin.organe) chemin = { organe: partiel.organe }
  chemin = { ...chemin, ...partiel }
  try { sessionStorage.setItem(CLE, JSON.stringify(chemin)) } catch { /* stockage indisponible : on garde en mémoire */ }
}

/** À appeler par chaque page de la descente avec ce qu'elle montre. */
export function useRetiens(partiel: Chemin) {
  const dep = JSON.stringify(partiel)
  useEffect(() => { retiens(JSON.parse(dep)) }, [dep])
}

/** Les adresses des niveaux, à partir du chemin retenu (l'intestin seulement si l'on n'a encore rien visité). */
/** L'organisme ouvert en dernier (le livre, l'écran Organisme, un organe) : le menu « Organisme » y ramène. */
const CLE_REGNE = 'ck-regne'
export function retiensRegne(kind: string) { try { sessionStorage.setItem(CLE_REGNE, kind) } catch { /* navigation privée */ } }
export function regneRetenu(): string | null { try { return sessionStorage.getItem(CLE_REGNE) } catch { return null } }

export function adresses() {
  const o = organOf(chemin.organe) ?? organOf('intestin')!
  const tissus = tissuesOf(o)
  const t = tissueOf(chemin.tissu) && tissus.some((x) => x.key === chemin.tissu) ? tissueOf(chemin.tissu)!
    : (o.key === 'gonades' && chemin.appareil === 'feminin' ? tissus.find((x) => x.key === 'ovaire') : undefined) ?? tissus[0]
  const cellule = chemin.cellule ?? cellOfKind(o.kind)
  const regne = regneRetenu() ?? o.kind
  return {
    organisme: `/organisme?regne=${regne}`,
    organe: `/organe/${o.key}${o.key === 'gonades' && chemin.appareil ? `?appareil=${chemin.appareil}` : ''}`,
    tissu: t ? `/tissu/${t.key}` : `/organe/${o.key}`,
    cellule: `/cellule?type=${cellule}`,
  }
}
