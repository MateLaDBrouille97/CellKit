import type { Vector3 } from 'three'
import type { MolKind, Track } from '@/lib/cellCycle'
import { buildCyclePath, type CyclePath } from '@/lib/cyclePath'

/**
 * L'état du cargo à un instant du cycle.
 *
 * Le modèle disait que le cargo se transforme, et c'est faux deux fois. La
 * transcription ne change pas l'ADN en ARN : la polymérase lit l'ADN, qui reste
 * dans le noyau, et émet un second brin. La traduction ne consomme pas l'ARN
 * messager : le ribosome le lit, et un messager est relu des dizaines de fois
 * avant d'être dégradé.
 *
 * Dessiner une métamorphose là où il y a une copie, c'est ce qui rendait le
 * passage incompréhensible : rien à l'écran ne justifiait le changement.
 */
export interface CargoState {
  kind: MolKind
  position: Vector3
  /** Longueur déjà synthétisée, de 0 à 1. Vaut 1 pour ce qui ne se fabrique pas. */
  grow: number
  /** La matrice lue : elle reste sur place pendant toute la phase, elle ne suit pas. */
  template: { kind: MolKind; at: Vector3; fade: number } | null
}

/** Les phases qui copient au lieu de transformer, et la matrice qu'elles lisent. */
const TEMPLATE: Record<string, MolKind> = {
  '02': 'dna', // l'ADN reste dans le noyau
  '04': 'rna', // le messager reste au ribosome
}

/** La matrice lue par cette phase, s'il y en a une. Sert au montage React. */
export function templateKindFor(phaseN: string): MolKind | undefined {
  return TEMPLATE[phaseN]
}

/** Part de la phase pendant laquelle le nouveau brin s'allonge. */
const SYNTHESIS = 0.3
/** Part finale pendant laquelle la matrice s'efface, pour ne pas disparaître d'un coup. */
const FADE = 0.12

export function cargoStateAt(track: Track, u: number, path?: CyclePath): CargoState {
  const p = path ?? buildCyclePath(track)
  const n = track.entries.length
  const i = Math.min(Math.max(0, Math.floor(u)), n - 1)
  const local = Math.min(1, Math.max(0, u - i))
  const entry = track.entries[i]
  const kind = entry.phase.energy.mol

  const templateKind = TEMPLATE[entry.phase.n]

  return {
    kind,
    position: p.at(u),
    grow: templateKind === undefined ? 1 : Math.min(1, local / SYNTHESIS),
    // La matrice se tient au point de départ de la phase : le nouveau brin en
    // sort, puis s'éloigne pendant qu'elle reste. Elle s'efface en fin de phase.
    template: templateKind === undefined
      ? null
      : { kind: templateKind, at: p.at(i), fade: Math.min(1, (1 - local) / FADE) },
  }
}
