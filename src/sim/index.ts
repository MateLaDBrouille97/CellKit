import { airwayModel } from '@/sim/airway'
import { arbusculeModel } from '@/sim/arbuscule'
import { biofilmModel } from '@/sim/biofilm'
import { coliModel } from '@/sim/coli'
import { hymeniumModel } from '@/sim/hymenium'
import { hyphaeModel } from '@/sim/hyphae'
import { yeastModel } from '@/sim/yeast'
import { antherModel } from '@/sim/anther'
import { bundleModel } from '@/sim/bundle'
import { cortexModel } from '@/sim/cortex'
import { gutModel } from '@/sim/gut'
import { heartModel } from '@/sim/heart'
import { marrowModel } from '@/sim/marrow'
import { boneModel } from '@/sim/bone'
import { muscleModel } from '@/sim/muscle'
import { nephronModel } from '@/sim/nephron'
import { rootModel } from '@/sim/root'
import { skinModel } from '@/sim/skin'
import { stomataModel } from '@/sim/stomata'
import { testisModel } from '@/sim/testis'
import type { SimModel } from '@/sim/engine'

/** Fait tourner le modèle avant de l'afficher : on arrive sur un tissu
 *  déjà peuplé, pas sur sa première minute. */
const warm = (f: () => SimModel, seconds: number) => () => {
  const m = f()
  for (let i = 0; i < seconds * 20; i++) m.step(0.05)
  return m
}

export const SIMS: Record<string, () => SimModel> = {
  peau: skinModel,
  intestin: gutModel,
  meristeme: rootModel,
  myocarde: heartModel,
  cortex: warm(cortexModel, 60),
  germinal: warm(testisModel, 75),
  bronche: warm(airwayModel, 45),
  tubulaire: warm(nephronModel, 25),
  moelle: warm(marrowModel, 8),
  os: warm(boneModel, 45),
  stomates: warm(stomataModel, 45),
  sporogene: antherModel,
  xyleme: bundleModel,
  muscle: muscleModel,
  biofilm: warm(biofilmModel, 20),
  coli: warm(coliModel, 22),
  hymenium: warm(hymeniumModel, 10),
  hyphe: warm(hyphaeModel, 26),
  levure: warm(yeastModel, 20),
  arbuscule: warm(arbusculeModel, 8),
}

export type SimKey = keyof typeof SIMS
