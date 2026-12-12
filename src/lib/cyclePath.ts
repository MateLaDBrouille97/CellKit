import { CatmullRomCurve3, Vector3 } from 'three'
import type { Track } from '@/lib/cellCycle'

export interface CyclePath {
  /** Position à l'instant u du déroulé : partie entière = phase, décimale = avancement. */
  at(u: number): Vector3
  /** Direction du mouvement en u, pour orienter le cargo. */
  tangentAt(u: number): Vector3
}

/**
 * Le trajet du cargo, d'un bout à l'autre du cycle.
 *
 * Une seule courbe passant par les stations, pas un segment droit par phase :
 * les segments droits se raccordaient à angle vif — jusqu'à 126° — et la phase
 * 02 repartait du centre du noyau alors que la 01 finissait au bord, ce qui
 * téléportait le cargo de 2,1 µm.
 *
 * On ne garde que le point d'arrivée de chaque phase : la continuité devient
 * structurelle, il n'y a plus de raccord à faire coïncider.
 *
 * La paramétrisation centripète est choisie pour ça : elle ne forme ni boucle
 * ni rebroussement là où le trajet se retourne, ce qu'une Catmull-Rom uniforme
 * ferait aux trois virages à plus de 110° de la jambe de retour.
 */
export function buildCyclePath(track: Track): CyclePath {
  const n = track.entries.length
  const points = [
    new Vector3(...track.entries[0].phase.from),
    ...track.entries.map((e) => new Vector3(...e.phase.to)),
  ]
  const curve = new CatmullRomCurve3(points, false, 'centripetal')

  // Le cargo ralentit en arrivant dans un compartiment et repart doucement :
  // le transport intracellulaire est saltatoire, il s'arrête à chaque station.
  const ease = (x: number) => x * x * (3 - 2 * x)

  const param = (u: number) => {
    const i = Math.min(Math.max(0, Math.floor(u)), n - 1)
    const local = Math.min(1, Math.max(0, u - i))
    return (i + ease(local)) / n
  }

  return {
    at: (u) => curve.getPoint(param(u)),
    tangentAt: (u) => curve.getTangent(param(u)),
  }
}
