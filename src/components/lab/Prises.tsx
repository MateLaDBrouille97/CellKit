import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Box3, Matrix4, Quaternion, Vector3, type Object3D } from 'three'
import { BrasDeMain } from './Bras'
import { useEpaule } from './Bras'
import {
  DOIGTS, PEAU_PAUME, applique, choisitPlacement, dernierScore, copie, ecartementNaturel, fermeSur, plieDoigt, pouceVers,
  pulpe, useMain, usePlacement, type Anatomie, type Contact, type Cote, type Repos,
} from './RiggedHand'

/**
 * Les prises de précision.
 *
 *  - la pince : la pulpe du pouce contre la pulpe de l'index, écartées de
 *    l'épaisseur exacte de l'objet (lame, couvercle, bord de boîte, molette) ;
 *  - le crayon : l'outil passe entre pouce et index, repose sur le majeur qui
 *    vient au contact, et file dans le creux de la main ;
 *  - l'appui du pouce : le poing fermé, le pouce tendu qui presse ;
 *  - l'appui de l'index : la main détendue, la pulpe de l'index qui maintient
 *    une lame ou une plaque contre la paillasse.
 *
 * Les doigts qui ne tiennent rien se ferment jusqu'à leur paume, sans la
 * traverser. La main est ensuite placée sur l'objet dans l'orientation que le
 * bras de l'opérateur permet (voir RiggedHand.choisitPlacement).
 */

export type TypePrise = 'pince' | 'crayon' | 'appui' | 'index' | 'plat'

interface PoseCalculee {
  pose: Record<string, Repos>
  point: Vector3
  axe: Vector3
}

/** Ferme un doigt libre contre sa paume (ou à une fraction de ce contact). */
function ferme(anat: Anatomie, pose: Record<string, Repos>, i: number, fraction = 1, contacts: Contact[] = []) {
  const t = fermeSur(anat, copie(anat.repos), i, [{ type: 'paume' }, ...contacts])
  plieDoigt(anat, pose, DOIGTS[i], t * fraction, ecartementNaturel(anat, i, 0.6))
}

/** Pouce contre index. `ecart` : épaisseur de l'objet entre les deux pulpes (m). */
function posePince(anat: Anatomie, ecart: number, ouvert: number, autres: [number, number, number]): PoseCalculee {
  const pose = copie(anat.repos)
  plieDoigt(anat, pose, DOIGTS[0], 1.55 - ouvert * 0.6, ecartementNaturel(anat, 0))
  // les autres doigts suivent l'index, de plus en plus repliés, jamais dans la paume
  autres.forEach((f, k) => ferme(anat, pose, k + 1, Math.min(1, f / 3.6) * (1 - ouvert * 0.25)))
  const pi = pulpe(pose, 'index-finger')
  const versPouce = pulpe(pose, 'thumb').sub(pi).normalize()
  pouceVers(anat, pose, pi.clone().add(versPouce.multiplyScalar(ecart + ouvert * 0.03)))
  const pp = pulpe(pose, 'thumb')
  return { pose, point: pi.clone().add(pp).multiplyScalar(0.5), axe: pp.clone().sub(pi).normalize() }
}

/** L'outil entre pouce et index, posé sur le majeur, filant vers le creux de la main. */
function poseCrayon(anat: Anatomie, diametre: number, ouvert: number): PoseCalculee {
  const pose = copie(anat.repos)
  plieDoigt(anat, pose, 'index-finger', 1.45 - ouvert * 0.35, ecartementNaturel(anat, 0))
  const pi = pulpe(pose, 'index-finger')
  const versPouce = pulpe(pose, 'thumb').sub(pi).normalize()
  pouceVers(anat, pose, pi.clone().add(versPouce.multiplyScalar(diametre + ouvert * 0.01)))
  const pp = pulpe(pose, 'thumb')
  const point = pi.clone().add(pp).multiplyScalar(0.5)
  const n = pp.clone().sub(pi).normalize()
  // prise tripode : l'outil repose dans la première commissure et file vers l'épaule —
  // environ 40° de l'axe de l'avant-bras, un peu vers le dos de la main et vers le pouce
  const manche = anat.bras.clone().multiplyScalar(0.74)
    .add(anat.normale.clone().multiplyScalar(-0.5))
    .add(anat.travers.clone().multiplyScalar(0.3))
  // il passe entre les deux pulpes : perpendiculaire à l'axe de pince
  manche.sub(n.clone().multiplyScalar(manche.dot(n))).normalize()
  // le majeur vient sous le manche, au contact ; annulaire et auriculaire se replient
  // l'outil : 2 cm en avant de la prise (vers la pointe), 9 cm en arrière (vers le creux)
  const tige: Contact = { type: 'cylindre', point, axe: manche, rayon: diametre / 2, de: -0.02, a: 0.09 }
  const t = fermeSur(anat, copie(anat.repos), 1, [tige, { type: 'paume' }])
  // le majeur est toujours replié sous l'outil, jamais tendu
  plieDoigt(anat, pose, 'middle-finger', Math.max(1.8, Math.min(3.2, t)), ecartementNaturel(anat, 1))
  ferme(anat, pose, 2, 0.92)
  ferme(anat, pose, 3, 0.92)
  return { pose, point, axe: manche }
}

/** Le poing fermé, le pouce tendu : c'est la pulpe du pouce qui presse. */
function poseAppui(anat: Anatomie): PoseCalculee {
  const pose = copie(anat.repos)
  DOIGTS.forEach((_, i) => ferme(anat, pose, i, 1))
  const prox = pose['thumb-phalanx-proximal'].p
  const bout = pose['thumb-tip'].p
  const dir = bout.clone().sub(prox).normalize()
  pouceVers(anat, pose, pulpe(pose, 'thumb').add(dir.multiplyScalar(0.008)).add(anat.normale.clone().multiplyScalar(-0.006)), 8)
  const pp = pulpe(pose, 'thumb')
  // on presse du bout du pouce, pouce incliné vers le bas : la poussée suit à la fois
  // la face palmaire de la pulpe et l'axe du pouce — c'est ce qui garde le poing au-dessus
  const palmaire = new Vector3(0, -1, 0).applyQuaternion(pose['thumb-tip'].q).normalize()
  const long = pose['thumb-tip'].p.clone().sub(pose['thumb-phalanx-distal'].p).normalize()
  const axe = palmaire.multiplyScalar(0.5).add(long.multiplyScalar(0.87)).normalize()
  return { pose, point: pp, axe }
}

/** La main détendue, l'index légèrement fléchi dont la pulpe maintient l'objet. */
function poseIndex(anat: Anatomie): PoseCalculee {
  const pose = copie(anat.repos)
  plieDoigt(anat, pose, 'index-finger', 0.9, ecartementNaturel(anat, 0))
  ferme(anat, pose, 1, 0.55)
  ferme(anat, pose, 2, 0.65)
  ferme(anat, pose, 3, 0.7)
  pouceVers(anat, pose, pose['index-finger-phalanx-proximal'].p.clone().add(anat.normale.clone().multiplyScalar(0.025)), 6)
  const pi = pulpe(pose, 'index-finger')
  const axe = new Vector3(0, -1, 0).applyQuaternion(pose['index-finger-tip'].q).normalize()
  return { pose, point: pi, axe }
}

/** La main presque à plat, doigts serrés et à peine fléchis : on pousse un couvercle, on maintient une plaque. */
function posePlat(anat: Anatomie): PoseCalculee {
  const pose = copie(anat.repos)
  DOIGTS.forEach((d, i) => plieDoigt(anat, pose, d, 0.32, ecartementNaturel(anat, i, 0.3)))
  // le pouce le long de l'index, un peu écarté
  pouceVers(anat, pose, pose['index-finger-phalanx-proximal'].p.clone()
    .add(anat.travers.clone().multiplyScalar(0.02)).add(anat.normale.clone().multiplyScalar(0.012)), 8)
  // la paume reste parallèle à la surface : on presse selon la normale palmaire, et le point de
  // contact est ce qui dépasse le plus de ce côté (une pulpe, ou la peau de la paume)
  const axe = anat.normale.clone().normalize()
  const essais = DOIGTS.map((d) => pulpe(pose, d))
  essais.push(anat.paume.clone().add(axe.clone().multiplyScalar(PEAU_PAUME)))
  // le talon de la main et l'éminence hypothénar sont plus épais que le milieu de la paume
  essais.push(anat.poignet.clone().add(axe.clone().multiplyScalar(0.027)))
  for (const n of ['pinky-finger-metacarpal', 'thumb-metacarpal']) essais.push(pose[n].p.clone().add(axe.clone().multiplyScalar(0.022)))
  let point = essais[0]
  for (const e of essais) if (e.dot(axe) > point.dot(axe)) point = e
  return { pose, point: point.clone(), axe }
}

function calcule(anat: Anatomie, type: TypePrise, ecart: number, ouvert: number, autres: [number, number, number]) {
  if (type === 'plat') return posePlat(anat)
  if (type === 'crayon') return poseCrayon(anat, ecart, ouvert)
  if (type === 'appui') return poseAppui(anat)
  if (type === 'index') return poseIndex(anat)
  return posePince(anat, ecart, ouvert, autres)
}

/** Les orientations possibles : le point de prise sur l'objet, l'axe aligné, on tourne autour. */
function candidats(prise: PoseCalculee, point: Vector3, axe: Vector3, s: number, n = 96, incline = 0) {
  if (incline > 0) {
    // l'axe de prise peut s'incliner : les doigts saisissent un bord en biais, comme une vraie main
    const a0 = axe.clone().normalize()
    const p1 = new Vector3(1, 0, 0).sub(a0.clone().multiplyScalar(a0.x))
    if (p1.lengthSq() < 0.05) p1.set(0, 0, 1).sub(a0.clone().multiplyScalar(a0.z))
    p1.normalize()
    const p2 = new Vector3().crossVectors(a0, p1)
    const out: Matrix4[] = []
    for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, 0, 1]) {
      const q = new Quaternion().setFromAxisAngle(p1, u * incline).multiply(new Quaternion().setFromAxisAngle(p2, v * incline * 0.6))
      out.push(...candidats(prise, point, a0.clone().applyQuaternion(q), s, Math.max(24, Math.round(n / 3))))
    }
    return out
  }
  const out: Matrix4[] = []
  const a = axe.clone().normalize()
  const R0 = new Quaternion().setFromUnitVectors(prise.axe, a)
  for (let k = 0; k < n; k++) {
    const q = new Quaternion().setFromAxisAngle(a, (k / n) * Math.PI * 2).multiply(R0)
    const m = new Matrix4().compose(new Vector3(), q, new Vector3(s, s, s))
    m.setPosition(point.clone().sub(prise.point.clone().applyMatrix4(m)))
    out.push(m)
  }
  return out
}

type V3 = [number, number, number]

/**
 * Une main en prise de précision, dans l'espace de l'objet tenu.
 *
 * `ouvert` peut être une fonction lue à chaque image : la main lâche, saisit,
 * fait jouer une pince fine. Le placement est calculé sur la prise fermée ;
 * en s'ouvrant, seuls les doigts bougent.
 */
export function MainPrise({
  cote = 'droite', type, point, axe, bras, paume, ecart = 0.008, ouvert = 0,
  autres = [3.0, 3.4, 3.6], echelle = 10, suivre = true, incline = 0, obstacles,
}: {
  cote?: Cote
  type: TypePrise
  /** Point de prise sur l'objet (unités de scène, repère de l'objet). */
  point: V3
  /** Pince : côté index → côté pouce. Crayon : de la pointe vers l'arrière de l'outil. Appuis : sens de la pression. */
  axe: V3
  /** Indice facultatif : d'où devrait venir l'avant-bras (repère de l'objet). */
  bras?: V3
  /** Préférence pour l'orientation de la paume (repère de l'objet). */
  paume?: V3
  /** Épaisseur de l'objet pincé, ou diamètre du manche, en mètres. */
  ecart?: number
  ouvert?: number | (() => number)
  autres?: [number, number, number]
  echelle?: number
  /** Conservé pour compatibilité : la manche est désormais le bras complet. */
  manche?: boolean
  /** L'objet tourne pendant la prise : la main se réoriente à chaque image. */
  suivre?: boolean
  /** Inclinaison permise de l'axe de prise (rad) : la main peut saisir en biais. */
  incline?: number
  /** Volumes de l'objet où la main n'entre pas : [min, max] dans le repère de l'objet. */
  obstacles?: [V3, V3][]
}) {
  const { racine, os, anat } = useMain(cote)
  const groupe = useRef<Object3D>(null)

  const fermee = useMemo(() => calcule(anat, type, ecart, 0, autres), [anat, type, ecart, autres[0], autres[1], autres[2]])

  usePlacement(groupe, (monde, epaule, garde) => {
    return choisitPlacement(anat, fermee.pose, candidats(fermee, new Vector3(...point), new Vector3(...axe), echelle, 96, incline), {
      monde, epaule, cote, garde,
      obstacles: obstacles?.map(([a, b]) => new Box3(new Vector3(...a), new Vector3(...b))),
      paume: paume ? new Vector3(...paume).transformDirection(monde) : undefined,
      indice: bras ? new Vector3(...bras).transformDirection(monde) : undefined,
    })
  }, [type, ...point, ...axe, ecart, cote, incline, JSON.stringify(obstacles ?? null)], cote, suivre)

  // l'outil (le parent) peut demander : « si j'étais orienté ainsi, la main serait-elle à l'aise ? »
  const epauleOp = useEpaule(cote)
  useLayoutEffect(() => {
    const parent = groupe.current?.parent
    if (!parent || type !== 'crayon') return
    parent.userData.evalue = (monde: Matrix4) => {
      choisitPlacement(anat, fermee.pose, candidats(fermee, new Vector3(...point), new Vector3(...axe), echelle, 24), { monde, epaule: epauleOp, cote })
      return dernierScore
    }
    return () => { delete parent.userData.evalue }
  })

  const dernier = useRef(-1)
  const pose = (force = false) => {
    const o = typeof ouvert === 'function' ? ouvert() : ouvert
    if (!force && Math.abs(o - dernier.current) < 0.004) return
    dernier.current = o
    applique(os, o === 0 ? fermee.pose : calcule(anat, type, ecart, o, autres).pose)
  }

  useLayoutEffect(() => { pose(true) })
  useFrame(() => { if (typeof ouvert === 'function') pose() })

  return (
    <group ref={groupe as never} visible={false}>
      <primitive object={racine} />
      <BrasDeMain cote={cote} anat={anat} groupe={groupe} />
    </group>
  )
}
