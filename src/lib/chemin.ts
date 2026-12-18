import { useEffect, useSyncExternalStore } from 'react'
import { DEFAULT, KINDS, cellOfKind, organOf, tissueOf, tissuesOf, type CellType, type Kind } from '@/lib/descent'

/**
 * Le chemin de descente en cours : quel organe, quel tissu, quelle cellule.
 * L'en-tête s'en sert pour que « Organe », « Tissu » et « Cellule » ramènent
 * là où l'on était (gonades → cortex ovarien → cellule), et non à une page
 * par défaut (l'intestin). Gardé pour la session de l'onglet.
 */
export interface Chemin { organe?: string; appareil?: string; tissu?: string; cellule?: CellType }
const CLE = 'cellkit-chemin'
let chemin: Chemin = (() => { try { return JSON.parse(sessionStorage.getItem(CLE) ?? '{}') } catch { return {} } })()

/*
 * Les pages retiennent leur place dans un effet, donc après le rendu de
 * l'en-tête. Sans abonnement, l'en-tête gardait l'adresse d'avant (et
 * renvoyait au corps humain depuis un tissu végétal). On prévient donc les
 * abonnés à chaque changement ; la notification est différée pour ne jamais
 * mettre à jour un composant pendant le rendu d'un autre.
 */
let version = 0
const abonnes = new Set<() => void>()
let prevu = false
function previens() {
  version++
  if (prevu) return
  prevu = true
  queueMicrotask(() => { prevu = false; abonnes.forEach((f) => f()) })
}
function abonne(f: () => void) { abonnes.add(f); return () => { abonnes.delete(f) } }

export function retiens(partiel: Chemin) {
  const avant = JSON.stringify(chemin)
  // changer d'organe oublie le tissu et la cellule d'un autre organe
  if (partiel.organe && partiel.organe !== chemin.organe) chemin = { organe: partiel.organe }
  chemin = { ...chemin, ...partiel }
  try { sessionStorage.setItem(CLE, JSON.stringify(chemin)) } catch { /* stockage indisponible : on garde en mémoire */ }
  if (JSON.stringify(chemin) !== avant) previens()
}

/** À appeler par chaque page de la descente avec ce qu'elle montre. */
export function useRetiens(partiel: Chemin) {
  const dep = JSON.stringify(partiel)
  useEffect(() => { retiens(JSON.parse(dep)) }, [dep])
}

/** Les adresses des niveaux, à partir du chemin retenu (l'intestin seulement si l'on n'a encore rien visité). */
/** L'organisme ouvert en dernier (le livre, l'écran Organisme, un organe) : le menu « Organisme » y ramène. */
const CLE_REGNE = 'ck-regne'
let regneMemoire: string | null = null
export function retiensRegne(kind: string) {
  if (regneRetenu() === kind) return
  regneMemoire = kind
  try { sessionStorage.setItem(CLE_REGNE, kind) } catch { /* navigation privée : on garde en mémoire */ }
  previens()
}
export function regneRetenu(): string | null { try { return sessionStorage.getItem(CLE_REGNE) ?? regneMemoire } catch { return regneMemoire } }

const kindDeCellule = (c: CellType): Kind | undefined => (Object.keys(KINDS) as Kind[]).find((k) => KINDS[k].cell === c)

export function adresses() {
  const memoire = organOf(chemin.organe)
  const r = regneRetenu() as Kind | null
  const regne: Kind = r && r in KINDS ? r : memoire?.kind ?? 'humain'
  // l'organe retenu doit appartenir à l'organisme en cours : sinon, celui par défaut de cet organisme
  const memeRegne = memoire?.kind === regne
  const o = memeRegne ? memoire! : organOf(DEFAULT[regne].organ)!
  const tissus = tissuesOf(o)
  const t = memeRegne && tissueOf(chemin.tissu) && tissus.some((x) => x.key === chemin.tissu) ? tissueOf(chemin.tissu)!
    : (memeRegne && o.key === 'gonades' && chemin.appareil === 'feminin' ? tissus.find((x) => x.key === 'ovaire') : undefined) ?? tissus[0]
  const cellule = chemin.cellule && kindDeCellule(chemin.cellule) === regne ? chemin.cellule : cellOfKind(regne)
  return {
    organisme: `/organisme?regne=${regne}`,
    organe: `/organe/${o.key}${memeRegne && o.key === 'gonades' && chemin.appareil ? `?appareil=${chemin.appareil}` : ''}`,
    tissu: t ? `/tissu/${t.key}` : `/organe/${o.key}`,
    cellule: `/cellule?type=${cellule}`,
  }
}

/** Les adresses, tenues à jour : l'en-tête se redessine dès qu'une page retient sa place. */
export function useAdresses() {
  useSyncExternalStore(abonne, () => version, () => version)
  return adresses()
}
