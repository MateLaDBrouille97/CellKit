import { useEffect } from 'react'
import { ORGANE_DE_FONCTION } from '@/lib/fonctionsOrganes'
import { useLocation } from 'react-router-dom'
import { organOf, tissueOf, type CellType, type Kind } from '@/lib/descent'
import { plancheOf } from '@/lib/planches'
import { regneRetenu, retiensRegne } from '@/lib/chemin'

/**
 * La couleur de chaque organisme, celle de sa page dans le livre. Toutes les
 * pages qui appartiennent à un organisme la reprennent, pour qu'on sache sans
 * lire dans quel organisme on se trouve.
 */
export const TEINTES: Record<Kind, string> = {
  humain: '#EFDDD3',
  vegetal: '#DFE8D2',
  bacterie: '#F1E6C6',
  champignon: '#EADFD0',
}

/** Le fond neutre d'origine, au centre des scènes et sur les pages sans organisme. */
export const CREME = '#FBFAF7'

const CELLULE: Record<CellType, Kind> = { animale: 'humain', vegetale: 'vegetal', bacterienne: 'bacterie', fongique: 'champignon' }
const KINDS = Object.keys(TEINTES) as Kind[]

/** Les pages qui n'appartiennent à aucun organisme : elles prennent celui visité en dernier. */
const PARTAGEES = /^\/(division|methodes|methode\/|molecule|demonter|neurone|mitochondrie|chloroplaste|membrane|insuline|anticorps|petase|crispr|chromosome|virus|bacterie$|proteines|etabli)/

/**
 * À quel organisme appartient la page affichée.
 * `null` : le livre, les mentions légales, ou une page partagée avant toute visite.
 */
export function organismeDe(chemin: string, recherche: string): { kind: Kind | null; propre: boolean } {
  const q = new URLSearchParams(recherche)
  const seg = chemin.split('/').filter(Boolean)
  let k: Kind | undefined
  if (seg[0] === 'organisme') k = q.get('regne') as Kind
  else if (seg[0] === 'organe') k = organOf(seg[1])?.kind
  else if (seg[0] === 'tissu') k = organOf(tissueOf(seg[1])?.organ)?.kind
  else if (seg[0] === 'cellule') k = CELLULE[(q.get('type') as CellType) ?? 'animale'] ?? 'humain'
  else if (seg[0] === 'pathologie') k = organOf(seg[1])?.kind
  else if (seg[0] === 'cortex') k = 'humain'
  else if (seg[0] === 'fonction') k = organOf(ORGANE_DE_FONCTION[seg[1]] ?? '')?.kind ?? 'humain'
  else if (seg[0] === 'planche') k = organOf(plancheOf(seg[1])?.organe)?.kind
  if (k && KINDS.includes(k)) return { kind: k, propre: true }
  if (PARTAGEES.test(chemin)) {
    const r = regneRetenu() as Kind | null
    return { kind: r && KINDS.includes(r) ? r : null, propre: false }
  }
  return { kind: null, propre: false }
}

/**
 * Pose la teinte de la page en variables CSS sur la racine :
 * --ck-page (le fond du cadre) et --ck-scene (le fond des scènes 3D : la
 * couleur sur les bords, un centre éclairci derrière l'objet pour qu'il garde
 * son contraste, même quand il a presque la couleur de l'organisme).
 */
export function FondOrganisme() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    const { kind, propre } = organismeDe(pathname, search)
    if (kind && propre) retiensRegne(kind)
    const r = document.documentElement
    if (!kind) {
      r.style.removeProperty('--ck-page')
      r.style.removeProperty('--ck-scene')
      delete r.dataset.organisme
      return
    }
    const c = TEINTES[kind]
    r.style.setProperty('--ck-page', c)
    r.style.setProperty('--ck-scene', `radial-gradient(ellipse 64% 62% at 50% 47%, ${CREME} 0%, ${CREME} 30%, ${c} 100%)`)
    r.dataset.organisme = kind
  }, [pathname, search])
  return null
}
