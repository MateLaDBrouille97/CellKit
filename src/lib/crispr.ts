/** Archétype D — écriture.
 *
 *  L'utilisateur tape les vingt lettres du guide. On les compare base à base
 *  au site visé et à un site qui lui ressemble ailleurs dans le génome.
 *
 *  Les douze bases voisines du PAM forment la région germe : c'est là que
 *  l'appariement est vérifié le plus strictement. Plus loin, les erreurs sont
 *  souvent tolérées — d'où les coupures hors cible, qui émergent du modèle au
 *  lieu d'y être codées.
 */

export const TARGET = 'GACGCATAAAGATGAGACGC'

/** Site ressemblant ailleurs dans le génome : quatre différences, toutes loin
 *  du PAM. Un guide exact ne l'atteint pas ; un guide approximatif, si. */
export const OFFSITE = 'GTCTCGTCAAGATGAGACGC'

/** La région germe commence à cet index et court jusqu'au PAM. */
export const SEED_START = 8

const SEED_PENALTY = 26
const DISTAL_PENALTY = 11
export const CUT_THRESHOLD = 60

export interface Pairing {
  bases: { guide: string; target: string; ok: boolean; seed: boolean }[]
  seedMiss: number
  distalMiss: number
  score: number
}

export function pair(guide: string, site: string): Pairing {
  const bases: Pairing['bases'] = []
  let seedMiss = 0
  let distalMiss = 0
  for (let i = 0; i < 20; i++) {
    const g = guide[i] ?? '·'
    const t = site[i]
    const ok = g === t
    const seed = i >= SEED_START
    if (!ok) {
      if (seed) seedMiss++
      else distalMiss++
    }
    bases.push({ guide: g, target: t, ok, seed })
  }
  const score = Math.max(0, Math.round(100 - seedMiss * SEED_PENALTY - distalMiss * DISTAL_PENALTY))
  return { bases, seedMiss, distalMiss, score }
}

export interface CrisprState {
  guide: string
  pam: boolean
  template: boolean
}

export interface CrisprView {
  guide: string
  length: number
  on: Pairing
  off: Pairing
  /** Score sur le site visé, pondéré si le guide est incomplet. */
  score: number
  offScore: number
  cuts: boolean
  offCuts: boolean
  pam: boolean
  template: boolean
}

/** Nettoie la saisie : seules les quatre lettres comptent, vingt au plus. */
export function cleanGuide(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^ACGTU]/g, '')
    .replace(/U/g, 'T')
    .slice(0, 20)
}

export function view(s: CrisprState): CrisprView {
  const guide = cleanGuide(s.guide)
  const on = pair(guide, TARGET)
  const off = pair(guide, OFFSITE)
  const complete = guide.length === 20
  const score = complete ? on.score : Math.round(on.score * (guide.length / 20))
  const offScore = complete ? off.score : 0
  const cuts = s.pam && score >= CUT_THRESHOLD
  return {
    guide,
    length: guide.length,
    on,
    off,
    score,
    offScore,
    cuts,
    offCuts: s.pam && complete && offScore >= CUT_THRESHOLD,
    pam: s.pam,
    template: s.template,
  }
}

export const PRESETS: { label: string; guide: string }[] = [
  { label: 'Guide exact', guide: TARGET },
  { label: '2 erreurs loin du PAM', guide: 'GTCTCATAAAGATGAGACGC' },
  { label: '2 erreurs dans le germe', guide: 'GACGCATAAAGATGAGTTGC' },
  { label: 'Sans rapport', guide: 'TTTTCCCCAAAAGGGGTTTT' },
]

export function reading(v: CrisprView): string {
  if (!v.pam)
    return "Le guide a beau être parfait, il n'y a pas de motif PAM à côté de la cible. La Cas9 ne peut pas ouvrir la double hélice : rien ne se passe. C'est la première chose à vérifier quand un guide ne marche pas."
  if (v.length < 20)
    return `Guide incomplet : ${v.length} bases sur 20. La Cas9 a besoin des vingt pour s'armer.`
  if (v.on.seedMiss > 0)
    return "Des erreurs tombent dans la région germe, juste à côté du PAM. C'est là que l'appariement est vérifié le plus strictement : l'enzyme se décroche avant de couper."
  if (v.on.distalMiss > 0 && v.offScore >= CUT_THRESHOLD)
    return 'Les erreurs sont loin du PAM, donc tolérées sur la cible — mais elles le sont aussi ailleurs. Regarde la seconde barre : un autre site du génome est coupé en même temps.'
  if (v.offScore >= CUT_THRESHOLD)
    return 'Attention à la seconde barre : un site ressemblant ailleurs dans le génome atteint lui aussi le seuil de coupure.'
  if (v.template)
    return 'Appariement complet dans le germe, PAM présent : la Cas9 coupe les deux brins. Avec un modèle fourni, la cellule répare proprement en recopiant dessus.'
  return 'La coupure a lieu, mais sans modèle la cellule recolle les extrémités au jugé et perd souvent quelques bases. Pratique pour éteindre un gène, pas pour le corriger.'
}

export function outcome(v: CrisprView): { tag: string; text: string } {
  if (!v.pam) return { tag: 'Aucune coupure', text: 'Pas de PAM, pas de coupure' }
  if (!v.cuts) return { tag: 'Aucune coupure', text: 'La Cas9 se décroche' }
  if (v.offCuts) return { tag: 'Édition imprécise', text: 'Coupe la cible et un autre site' }
  return {
    tag: 'Édition réussie',
    text: v.template ? 'Gène corrigé sur le modèle' : 'Gène éteint par recollage',
  }
}
