import { facteurVitesse } from '@/lib/vitesse'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3, type Group,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Kingdom, SceneState } from '@/lib/division'

/**
 * La cellule qui se divise, en 3D, d'après ce que montre la microscopie.
 *
 * Ce qui est représenté, et d'où ça vient :
 *  - CHROMOSOMES : chaque chromatide est une chaîne de « perles » de
 *    chromatine. Décondensée en interphase, rangée dans son territoire ; la
 *    condensation (condensines) la raccourcit et l'épaissit. Deux chromatides
 *    sœurs restent soudées au centromère (cohésine). Tailles et position du
 *    centromère varient (métacentrique, submétacentrique, acrocentrique).
 *    Rose et bleu : l'exemplaire venu de chaque parent (2n = 8 ici).
 *  - KINÉTOCHORES : une plaque par chromatide au centromère. Rouge tant
 *    qu'elle n'est pas attachée (elle émet le signal d'attente du point de
 *    contrôle), verte une fois capturée par des microtubules.
 *  - FUSEAU : chez l'animal, deux centrosomes (deux centrioles + matériel
 *    péricentriolaire) migrent autour du noyau ; microtubules astraux,
 *    kinétochoriens et interpolaires. En prométaphase, les microtubules
 *    poussent et rétrécissent au hasard (instabilité dynamique) jusqu'à
 *    capturer un kinétochore. Chez la plante, pas de centrosome : un fuseau
 *    en tonneau à pôles larges, une bande préprophasique qui marque le futur
 *    plan de division, puis le phragmoplaste qui bâtit la plaque cellulaire
 *    du centre vers la paroi.
 *  - ENVELOPPE NUCLÉAIRE : un pavage qui se fragmente à la prométaphase et se
 *    reforme autour de chaque lot en télophase.
 *  - CYTODIÉRÈSE animale : un anneau d'actine-myosine étrangle la cellule
 *    jusqu'au corps intermédiaire (midbody).
 *  - MÉIOSE I : leptotène, zygotène (appariement), pachytène (complexe
 *    synaptonémal en échelle), diplotène (chiasmas), diacinèse ; bivalents
 *    orientés d'un seul bloc vers chaque pôle ; à l'anaphase I les homologues
 *    partent, les sœurs restent liées. Méiose II : comme une mitose, dans deux
 *    cellules haploïdes, sur des chromosomes déjà recombinés.
 *
 * Références : Walczak, Cai & Khodjakov 2010 (comportement des chromosomes) ;
 * Meraldi et al. 2004 (durées, cellules HeLa) ; Lipka et al. 2015 (division
 * végétale) ; Page & Hawley 2004 (complexe synaptonémal).
 */

const MAT = new Color('#E0558C'), PAT = new Color('#2F7FD6')
const BEADS = 22
const CHROMS = [
  { len: 1.75, cf: 0.46 }, { len: 1.45, cf: 0.32 }, { len: 1.15, cf: 0.5 }, { len: 0.85, cf: 0.14 },
]
const D0 = 12        // durée d'une boucle de phase, en secondes (vitesse normale ; 9 s avant : trop vite pour lire les temps forts)
const UP = new Vector3(0, 1, 0)

const rnd = (i: number, k = 0) => {
  const x = Math.sin(i * 91.73 + k * 17.31) * 43758.5453
  return x - Math.floor(x)
}
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)

interface Chromatid {
  cen: Vector3; a: Vector3; s: Vector3; side: number
  len: number; cf: number; c: number
  color: Color; tip?: { color: Color; from: number }
  /** Le pôle vers lequel on tire (pour la traîne des bras en anaphase). */
  pull?: Vector3; trail?: number
  kin: boolean; attached: boolean; kinDir: Vector3
  coil: number
}
interface Frame {
  chromatids: Chromatid[]
  poles: { p: Vector3; centro: boolean }[]
  mts: [Vector3, Vector3][]
  envelopes: { c: Vector3; r: number; broken: number }[]
  nucleoli: { c: Vector3; r: number }[]
  cells: { c: Vector3; r: number }[]
  ring?: { c: Vector3; r: number; axis?: 'x' | 'y' }
  /** En méiose II, deux cellules s'étranglent en même temps : deux anneaux. */
  ring2?: { c: Vector3; r: number; axis?: 'x' | 'y' }
  plates: { c: Vector3; r: number; axis: 'x' | 'y' }[]
  ppb: boolean
  phragmo?: { r: number; axis: 'x' | 'y'; c: Vector3 }[]
  sc: [Vector3, Vector3][]
  label: string
}

/** Les 8 chromosomes : 4 paires, un exemplaire de chaque parent. */
function base() {
  const out: { pair: number; org: number; len: number; cf: number; terr: Vector3; ax: Vector3 }[] = []
  for (let p = 0; p < 4; p++) for (let o = 0; o < 2; o++) {
    const i = p * 2 + o
    const th = rnd(i, 1) * Math.PI * 2, ph = Math.acos(2 * rnd(i, 2) - 1), r = 0.6 + rnd(i, 3) * 0.9
    out.push({
      pair: p, org: o, len: CHROMS[p].len, cf: CHROMS[p].cf,
      terr: V(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.8, r * Math.sin(ph) * Math.sin(th)),
      ax: V(rnd(i, 4) - 0.5, rnd(i, 5) - 0.5, rnd(i, 6) - 0.5).normalize(),
    })
  }
  return out
}
const CH = base()
const orgColor = (o: number) => (o ? PAT : MAT)
/** Orientation aléatoire mais fixe des bivalents en métaphase I (assortiment indépendant). */
const FLIP = [0, 1, 1, 0]
/** Position (fraction de bras) du chiasma de chaque paire. */
const CHIASMA = [0.72, 0.65, 0.8, 0.7]

function perp(a: Vector3) {
  const t = Math.abs(a.y) < 0.9 ? UP : V(1, 0, 0)
  return t.clone().cross(a).normalize()
}

/** Plaque métaphasique dans le plan x = cx (axe du fuseau selon `ax`). */
function plateSpot(k: number, n: number, c: Vector3, axis: 'x' | 'y') {
  const ang = (k / n) * Math.PI * 2 + 0.3
  const r = n > 4 ? 0.75 + (k % 2) * 0.55 : 0.55
  const radial = axis === 'x' ? V(0, Math.cos(ang), Math.sin(ang)) : V(Math.cos(ang), 0, Math.sin(ang))
  return { pos: c.clone().addScaledVector(radial, r), radial }
}

/** Garde chaque microtubule dans sa cellule : un astral s'arrête au cortex, il ne traverse pas la membrane. */
function dansLaCellule(f: Frame): Frame {
  if (!f.cells.length) return f
  for (const m of f.mts) {
    let best = f.cells[0], bd = Infinity
    for (const c of f.cells) { const d = m[0].distanceTo(c.c) - c.r; if (d < bd) { bd = d; best = c } }
    const lim = best.r * 0.94
    for (const k of [0, 1] as const) {
      const v = m[k].clone().sub(best.c)
      if (v.length() > lim) m[k] = best.c.clone().addScaledVector(v.normalize(), lim)
    }
  }
  return f
}

function frameFor(name: string, plant: boolean, t: number, T: number): Frame {
  return dansLaCellule(frameBrut(name, plant, t, T))
}

/** Le chromosome qu'on a décroché du fuseau (−1 : aucun). Posé par la scène avant chaque image. */
let DECROCHE = -1

function frameBrut(name: string, plant: boolean, t: number, T: number): Frame {
  const f: Frame = { chromatids: [], poles: [], mts: [], envelopes: [], nucleoli: [], cells: [], plates: [], ppb: false, sc: [], label: name }
  const meiosisI = name.endsWith(' I')
  const meiosisII = name.endsWith(' II')
  const C0 = V()
  const CELLR = plant ? 4.4 : 4.6
  const addPoleMTs = (pole: Vector3, other: Vector3, astral: boolean, n = 14) => {
    const axis = other.clone().sub(pole).normalize()
    // interpolaires : se chevauchent au milieu du fuseau
    for (let k = 0; k < n; k++) {
      const off = perp(axis).applyAxisAngle(axis, (k / n) * Math.PI * 2).multiplyScalar(0.15 + rnd(k, 9) * 0.6)
      const mid = pole.clone().lerp(other, 0.55 + rnd(k, 3) * 0.1).add(off)
      f.mts.push([plant ? pole.clone().add(off.clone().multiplyScalar(0.9)) : pole.clone(), mid])
    }
    if (astral && !plant) {
      for (let k = 0; k < 14; k++) {
        const d = axis.clone().multiplyScalar(-1).add(V(rnd(k, 1) - 0.5, rnd(k, 2) - 0.5, rnd(k, 4) - 0.5).multiplyScalar(1.8)).normalize()
        f.mts.push([pole.clone(), pole.clone().addScaledVector(d, 1.2 + rnd(k, 7) * 1.1)])
      }
    }
  }
  const kfiber = (pole: Vector3, kin: Vector3, plantWide: boolean) => {
    for (let j = 0; j < 3; j++) {
      const o = V(rnd(j, kin.x * 9) - 0.5, rnd(j, kin.y * 9) - 0.5, rnd(j, kin.z * 9) - 0.5).multiplyScalar(plantWide ? 0.9 : 0.12)
      f.mts.push([pole.clone().add(o), kin.clone().add(o.multiplyScalar(0.1))])
    }
  }
  const nuc = (c: Vector3, r: number, broken: number) => f.envelopes.push({ c, r, broken })

  // ------------------------------------------------------------ interphase S
  if (name === 'Réplication') {
    f.cells.push({ c: C0, r: CELLR })
    nuc(C0, 2.3, 0)
    f.nucleoli.push({ c: V(0.5, 0.3, -0.2), r: 0.55 })
    CH.forEach((ch, i) => {
      // la chromatine reste dans son territoire ; la réplication double la fibre
      const rep = sm(0.1, 0.9, t)
      for (const side of rep > 0.05 ? [-1, 1] : [1]) {
        f.chromatids.push({ cen: ch.terr.clone(), a: ch.ax, s: perp(ch.ax), side: side * rep, len: ch.len, cf: ch.cf, c: 0.04,
          color: orgColor(ch.org), kin: false, attached: false, kinDir: V(), coil: i })
      }
    })
    if (!plant) f.poles.push({ p: V(0.4, 2.8, 0.6), centro: true }, { p: V(0.9, 2.7, 0.4), centro: true })
    f.label = 'Interphase S : l’ADN se copie, la chromatine reste diffuse dans ses territoires'
    return f
  }

  // ------------------------------------------------------------ mitose / méiose I
  const isProphase = name.startsWith('Prophase')
  const isPrometa = name === 'Prométaphase'
  const isMeta = name === 'Métaphase' || name === 'Métaphase I'
  const isAna = name === 'Anaphase' || name === 'Anaphase I'
  const isTelo = name === 'Télophase'
  const isCyto = name === 'Cytodiérèse' || name === 'Cytodiérèse I'

  if (!meiosisII && (isProphase || isPrometa || isMeta || isAna || isTelo || isCyto)) {
    // pôles du fuseau
    const sep = isProphase ? sm(0.2, 1, t) : 1
    const anaB = isAna ? sm(0.45, 1, t) : isTelo || isCyto ? 1 : 0
    const px = lerp(3.3, 3.9, anaB)
    let P1: Vector3, P2: Vector3
    if (plant) { P1 = V(-px, 0, 0); P2 = V(px, 0, 0) } else {
      // les deux centrosomes partent ensemble du haut du noyau et glissent
      // de part et d'autre jusqu'aux pôles
      const th = lerp(Math.PI / 2 - 0.15, 0, sep)
      P2 = V(Math.cos(th) * px, Math.sin(th) * px * 0.85, 0)
      P1 = V(-Math.cos(th) * px, Math.sin(th) * px * 0.85, 0)
    }
    const showPoles = !plant || !isProphase
    if (showPoles && !(isCyto && plant)) f.poles.push({ p: P1, centro: !plant }, { p: P2, centro: !plant })
    // où finissent les cellules filles : plus petites en méiose I (elles vont se rediviser)
    const kCyto = isCyto ? sm(0.05, 0.95, t) : 0
    const dFin = meiosisI ? 2.95 : 3.45, rFin = meiosisI ? 2.75 : 3.25
    const xNoyau = plant ? 3.05 : lerp(3.05, dFin, kCyto)

    // cellule(s), enveloppe, nucléole
    if (isCyto) {
      const k = sm(0.05, 0.95, t)
      if (plant) {
        f.cells.push({ c: C0, r: CELLR })
        f.plates.push({ c: C0, r: k * 4.3, axis: 'x' })
        f.phragmo = [{ r: k * 4.3, axis: 'x', c: C0 }]
      } else {
        // l'anneau étrangle, puis l'abscission coupe le pont : deux cellules distinctes, arrondies
        const d = lerp(0, dFin, k)
        const r = lerp(CELLR, rFin, k)
        f.cells.push({ c: V(-d, 0, 0), r }, { c: V(d, 0, 0), r })
        const neck = Math.sqrt(Math.max(0, r * r - d * d))
        if (neck > 0.08) f.ring = { c: C0, r: neck }
      }
      nuc(V(-xNoyau, 0, 0), 1.35, meiosisI ? 0.5 : 0); nuc(V(xNoyau, 0, 0), 1.35, meiosisI ? 0.5 : 0)
      if (!meiosisI) f.nucleoli.push({ c: V(-xNoyau, 0.2, 0), r: 0.35 * k }, { c: V(xNoyau, 0.2, 0), r: 0.35 * k })
    } else {
      f.cells.push({ c: C0, r: CELLR })
      if (isProphase) {
        nuc(C0, 2.3, meiosisI ? sm(0.9, 1, t) * 0.4 : sm(0.75, 1, t) * 0.35)
        f.nucleoli.push({ c: V(0.5, 0.3, -0.2), r: 0.55 * (1 - sm(0.3, 0.9, t)) })
        f.ppb = plant && t < 0.95
      } else if (isPrometa) nuc(C0, 2.3, lerp(0.35, 1, sm(0, 0.35, t)))
      else if (isTelo) {
        const k = sm(0.1, 0.8, t)
        nuc(V(-3.05, 0, 0), 1.35, 1 - k); nuc(V(3.05, 0, 0), 1.35, 1 - k)
        f.nucleoli.push({ c: V(-3.05, 0.2, 0), r: 0.32 * sm(0.5, 1, t) }, { c: V(3.05, 0.2, 0), r: 0.32 * sm(0.5, 1, t) })
        if (plant) { f.plates.push({ c: C0, r: sm(0.6, 1, t) * 1.1, axis: 'x' }); f.phragmo = [{ r: 0.6 + sm(0.3, 1, t) * 0.8, axis: 'x', c: C0 }] }
      }
      if (showPoles && (isPrometa || isMeta || isAna || isProphase)) {
        if (!isProphase || !plant) addPoleMTs(P1, P2, true, isProphase ? 6 : 14); if (!isProphase || !plant) addPoleMTs(P2, P1, true, isProphase ? 6 : 14)
      }
      if (isTelo) { addPoleMTs(P1, P2, false, 8); addPoleMTs(P2, P1, false, 8) }
    }

    // chromosomes
    CH.forEach((ch, i) => {
      const k = i
      if (!meiosisI) {
        // ---- MITOSE : chaque chromosome pour lui-même
        const spot = plateSpot(k, 8, C0, 'x')
        let cen = ch.terr.clone(), a = ch.ax.clone(), c = 0.3, sAxis = perp(ch.ax)
        let att = 0
        let split = 0
        const tCap = 0.15 + rnd(i, 8) * 0.6
        if (isProphase) { c = lerp(0.15, 0.7, sm(0, 1, t)) }
        else if (isPrometa) {
          c = 0.85
          att = t > tCap ? 1 : 0
          const g = sm(tCap, Math.min(1, tCap + 0.35), t)
          const osc = Math.sin(T * 2.2 + i) * 0.5 * (1 - g)
          cen = ch.terr.clone().lerp(spot.pos, g); cen.x += osc * (att ? 1 : 0.3)
          a = ch.ax.clone().lerp(spot.radial, g).normalize()
          sAxis = perp(a).lerp(V(1, 0, 0), g).normalize()
        } else if (isMeta && i === DECROCHE) {
          // décroché : il reste à l'écart de la plaque, son kinétochore rouge retient l'anaphase
          c = 1; att = 0
          cen = spot.pos.clone().lerp(ch.terr, 0.55); cen.x = 1.6 + Math.sin(T * 2.2) * 0.25
          a = spot.radial; sAxis = V(1, 0, 0)
        } else if (isMeta) {
          c = 1; att = 1
          cen = spot.pos.clone(); cen.x += Math.sin(T * 1.6 + i * 1.3) * 0.08   // oscillations autour de la plaque
          a = spot.radial; sAxis = V(1, 0, 0)
        } else if (isAna) {
          c = 1; att = 1; split = sm(0.0, 0.5, t)
          cen = spot.pos.clone().multiplyScalar(lerp(1, 0.55, split)); a = spot.radial; sAxis = V(1, 0, 0)
        } else if (isTelo || isCyto) {
          c = isTelo ? lerp(1, 0.35, sm(0.2, 1, t)) : 0.25; split = 1; att = isTelo ? 1 - sm(0, 0.6, t) : 0
          cen = spot.pos.clone().multiplyScalar(0.5); a = spot.radial; sAxis = V(1, 0, 0)
        }
        for (const side of [-1, 1]) {
          const pole = side < 0 ? P1 : P2
          const cc = cen.clone()
          if (split > 0) {
            // anaphase A : la chromatide remonte vers son pôle, centromère en tête
            cc.x = side * (isCyto ? xNoyau : isTelo ? 3.05 : lerp(0.25, px - 0.9, split))
          }
          f.chromatids.push({
            cen: cc, a, s: sAxis, side: split > 0 ? 0.2 * side : side, len: ch.len, cf: ch.cf, c,
            color: orgColor(ch.org), pull: split > 0 ? pole.clone().sub(cc).normalize() : undefined, trail: isAna ? 0.9 * split : 0,
            kin: c > 0.5 && !(isTelo && t > 0.6) && !isCyto, attached: att > 0, kinDir: V(side, 0, 0), coil: i,
          })
          if (att > 0 && (isPrometa || isMeta || isAna)) {
            kfiber(pole, cc.clone().addScaledVector(V(side, 0, 0), 0.25), plant)
          } else if (isPrometa) {
            // microtubule qui cherche : pousse, rétrécit (instabilité dynamique)
            const g = (Math.sin(T * 1.7 + i * 2 + side) * 0.5 + 0.5)
            f.mts.push([pole.clone(), pole.clone().lerp(cc, 0.3 + 0.6 * g).add(V(0, (rnd(i, side) - 0.5) * 1.2, (rnd(i, side + 5) - 0.5) * 1.2))])
          }
        }
      } else {
        // ---- MÉIOSE I : les homologues font paire
        const pair = ch.pair, o = ch.org
        const flip = FLIP[pair] ? -1 : 1
        const homoSide = (o ? 1 : -1) * flip       // côté (pôle) de cet homologue en métaphase I
        const spot = plateSpot(pair, 4, C0, 'x')
        const partner = CH[pair * 2 + (1 - o)]
        let cen = ch.terr.clone(), a = ch.ax.clone(), c = 0.25, gap = 1
        let sub = ''
        let attached = false
        let split = 0
        if (isProphase) {
          // leptotène → zygotène → pachytène → diplotène → diacinèse
          sub = t < 0.18 ? 'Leptotène : les chromosomes s’individualisent'
            : t < 0.38 ? 'Zygotène : les homologues se cherchent et s’apparient'
            : t < 0.62 ? 'Pachytène : complexe synaptonémal, crossing-over'
            : t < 0.82 ? 'Diplotène : les homologues s’écartent, sauf aux chiasmas'
            : 'Diacinèse : condensation maximale, l’enveloppe va se rompre'
          f.label = 'Prophase I — ' + sub
          const pairing = sm(0.18, 0.4, t)
          const mid = ch.terr.clone().lerp(partner.terr, 0.5)
          cen = ch.terr.clone().lerp(mid, pairing)
          a = ch.ax.clone().lerp(CH[pair * 2].ax, pairing).normalize()
          c = lerp(0.12, 0.9, sm(0, 1, t))
          gap = lerp(1.3, 0.38, pairing) * (t > 0.62 ? lerp(1, 1.7, sm(0.62, 0.8, t)) : 1)
          const sAx = perp(a)
          cen.addScaledVector(sAx, (o ? 1 : -1) * gap * 0.5)
          if (t > 0.38 && t < 0.66) {
            // échelle du complexe synaptonémal entre les deux axes
            const z = sm(0.38, 0.5, t) * (1 - sm(0.6, 0.66, t))
            const n = Math.floor(12 * z)
            const L = ch.len * lerp(2.6, 1, c)
            if (o === 0) for (let r = 0; r < n; r++) {
              const u = ((r + 0.5) / 12 - ch.cf) * L
              const p0 = mid.clone().addScaledVector(a, u)
              f.sc.push([p0.clone().addScaledVector(sAx, -gap * 0.5 + 0.12), p0.clone().addScaledVector(sAx, gap * 0.5 - 0.12)])
            }
          }
        } else if (isMeta || isAna || isCyto) {
          c = 1; attached = true
          a = spot.radial
          split = isAna ? sm(0.05, 0.75, t) : isCyto ? 1 : 0
          // le bivalent : un homologue de chaque côté de la plaque
          const off = lerp(0.42, isCyto ? xNoyau : 2.9, split)
          cen = spot.pos.clone().multiplyScalar(lerp(1, 0.55, split))
          cen.x = homoSide * off
        }
        const sAxis = isProphase ? perp(a) : V(0, 0, 1).cross(a).normalize()
        const pole = homoSide < 0 ? P1 : P2
        const recomb = isProphase ? sm(0.62, 0.7, t) : 1
        for (const side of [-1, 1]) {
          // une chromatide de chaque homologue est recombinante après le crossing-over
          const tip = side > 0 && recomb > 0.5 ? { color: orgColor(1 - o), from: CHIASMA[pair] } : undefined
          f.chromatids.push({
            cen: cen.clone(), a, s: sAxis, side, len: ch.len, cf: ch.cf, c,
            color: orgColor(o), tip, pull: split > 0 ? pole.clone().sub(cen).normalize() : undefined, trail: isAna ? 0.35 * split : 0,
            // en méiose I, les deux kinétochores sœurs regardent le même pôle
            kin: c > 0.6 && !isCyto, attached, kinDir: V(homoSide, 0, 0), coil: i,
          })
        }
        if (attached && !isCyto) kfiber(pole, cen.clone().addScaledVector(V(homoSide, 0, 0), 0.3), plant)
      }
    })
    if (!meiosisI && !f.label.includes('—')) {
      f.label = isProphase ? (plant ? 'Prophase : condensation ; la bande préprophasique marque le futur plan de division' : 'Prophase : condensation, les centrosomes migrent autour du noyau')
        : isPrometa ? 'Prométaphase : l’enveloppe se fragmente, les microtubules capturent les kinétochores (rouge : pas encore attaché)'
        : isMeta ? (DECROCHE >= 0 ? 'Métaphase bloquée : un kinétochore n’est pas accroché ; il émet le signal d’attente, l’anaphase ne part pas' : 'Métaphase : tous les chromosomes sur la plaque, chaque kinétochore attaché à un pôle')
        : isAna ? 'Anaphase : la séparase coupe la cohésine ; A : les chromatides montent, B : les pôles s’écartent'
        : isTelo ? 'Télophase : les enveloppes se reforment, la chromatine se décondense'
        : plant ? 'Cytodiérèse : le phragmoplaste bâtit la plaque cellulaire du centre vers la paroi ; deux cellules filles séparées par une nouvelle paroi' : 'Cytodiérèse : l’anneau d’actine-myosine étrangle la cellule, puis l’abscission sépare deux cellules filles identiques'
    } else if (meiosisI && !isProphase) {
      f.label = isMeta ? 'Métaphase I : les bivalents s’alignent ; chaque homologue regarde un seul pôle, tenu par les chiasmas'
        : isAna ? 'Anaphase I : les homologues se séparent, les chromatides sœurs restent liées'
        : 'Cytodiérèse I : deux cellules séparées, haploïdes, chromosomes encore doubles'
    }
    return f
  }

  // ------------------------------------------------------------ méiose II
  const isMeta2 = name === 'Métaphase II', isAna2 = name === 'Anaphase II', isCyto2 = name === 'Cytodiérèse II'
  const cells2 = [V(-2.95, 0, 0), V(2.95, 0, 0)]
  // chez la plante, la cloison de la première division reste en place
  if (plant) f.plates.push({ c: C0, r: 4.3, axis: 'x' })
  const k2 = isCyto2 ? sm(0.05, 0.95, t) : 0
  cells2.forEach((cc, ci) => {
    if (isCyto2) {
      if (plant) {
        f.plates.push({ c: cc, r: k2 * 2.6, axis: 'y' })
        f.phragmo = [...(f.phragmo ?? []), { r: k2 * 2.6, axis: 'y', c: cc }]
      } else {
        const d = lerp(0, 2.25, k2), r = lerp(2.75, 2.05, k2)
        f.cells.push({ c: cc.clone().add(V(0, -d, 0)), r }, { c: cc.clone().add(V(0, d, 0)), r })
        const neck = Math.sqrt(Math.max(0, r * r - d * d))
        if (neck > 0.08) { if (ci === 0) f.ring = { c: cc.clone(), r: neck, axis: 'y' }; else f.ring2 = { c: cc.clone(), r: neck, axis: 'y' } }
      }
      for (const sy of [-1, 1]) nuc(cc.clone().add(V(0, sy * (plant ? 1.7 : lerp(1.7, 2.25, k2)), 0)), 0.85, 1 - sm(0.3, 1, t))
    } else if (!plant) f.cells.push({ c: cc, r: 2.75 })
    const Q1 = cc.clone().add(V(0, -2.3, 0)), Q2 = cc.clone().add(V(0, 2.3, 0))
    if (!isCyto2) {
      f.poles.push({ p: Q1, centro: !plant }, { p: Q2, centro: !plant })
      addPoleMTs(Q1, Q2, true, 8); addPoleMTs(Q2, Q1, true, 8)
    }
    // les 4 chromosomes de cette cellule : un de chaque paire, recombinés
    for (let pair = 0; pair < 4; pair++) {
      const o = (FLIP[pair] ? 1 : 0) ^ ci
      const ch = CH[pair * 2 + o]
      const spot = plateSpot(pair, 4, cc, 'y')
      const split = isAna2 ? sm(0.05, 0.7, t) : isCyto2 ? 1 : 0
      for (const side of [-1, 1]) {
        const pole = side < 0 ? Q1 : Q2
        const cen = spot.pos.clone()
        cen.y = cc.y + side * (isCyto2 && !plant ? lerp(1.7, 2.25, k2) : lerp(0.15, 1.7, split))
        const tip = side > 0 ? { color: orgColor(1 - o), from: CHIASMA[pair] } : undefined
        f.chromatids.push({
          cen, a: spot.radial, s: V(0, 1, 0), side: split > 0 ? 0.2 * side : side, len: ch.len, cf: ch.cf, c: isCyto2 ? lerp(1, 0.4, k2) : 1,
          color: orgColor(o), tip, pull: split > 0 ? pole.clone().sub(cen).normalize() : undefined, trail: isAna2 ? 0.4 * split : 0,
          kin: !isCyto2, attached: !isCyto2, kinDir: V(0, side, 0), coil: pair * 2 + o,
        })
        if (!isCyto2) kfiber(pole, cen.clone().addScaledVector(V(0, side, 0), 0.25), plant)
      }
    }
  })
  if (plant) f.cells.push({ c: C0, r: CELLR })
  f.label = isMeta2 ? 'Métaphase II : dans chaque cellule haploïde, les chromosomes s’alignent un par un'
    : isAna2 ? 'Anaphase II : les chromatides sœurs — dont une recombinante — se séparent'
    : plant ? 'Cytodiérèse II : une tétrade, quatre cellules haploïdes séparées par des parois, toutes différentes' : 'Cytodiérèse II : quatre cellules haploïdes séparées, toutes différentes'
  return f
}

// ------------------------------------------------------------------ rendu ---

function matOf(color: string, o: Partial<MeshStandardMaterial> = {}) {
  return new MeshStandardMaterial({ color, roughness: 0.45, ...o })
}

export function DivisionScene({ scene, kingdom, onLabel, temps = 0, onTemps, decroche = -1, onAccroches, onFin }: {
  scene: SceneState; kingdom: Kingdom; onLabel?: (s: string) => void
  /** Un chromosome décroché du fuseau en métaphase (−1 : aucun). */
  decroche?: number
  /** Combien de chromosomes ont leurs deux kinétochores accrochés, et sur combien. */
  onAccroches?: (n: number, total: number) => void
  /** Appelé une fois quand la phase a fini de se jouer. */
  onFin?: () => void
  /** Le nombre de temps forts de la phase (la liste du panneau) : la scène dit lequel elle montre. */
  temps?: number; onTemps?: (i: number) => void
}) {
  const plant = kingdom === 'vegetal'
  const geo = useMemo(() => ({
    bead: new SphereGeometry(1, 10, 8),
    mt: new CylinderGeometry(1, 1, 1, 5, 1),
    hex: new CircleGeometry(1, 6),
    kin: new CylinderGeometry(1, 1, 1, 12),
    cent: new CylinderGeometry(1, 1, 1, 9),
  }), [])
  const beads = useMemo(() => { const m = new InstancedMesh(geo.bead, matOf('#ffffff', { roughness: 0.55 }), 16 * 2 * BEADS); m.frustumCulled = false; return m }, [geo])
  const mts = useMemo(() => { const m = new InstancedMesh(geo.mt, matOf('#6E8FA0', { roughness: 0.6, transparent: true, opacity: 0.7 }), 700); m.frustumCulled = false; return m }, [geo])
  const env = useMemo(() => { const m = new InstancedMesh(geo.hex, matOf('#A897D8', { side: DoubleSide, transparent: true, opacity: 0.45, depthWrite: false }), 4 * 110); m.frustumCulled = false; return m }, [geo])
  const kins = useMemo(() => { const m = new InstancedMesh(geo.kin, matOf('#ffffff', { roughness: 0.4 }), 40); m.frustumCulled = false; return m }, [geo])
  const scs = useMemo(() => { const m = new InstancedMesh(geo.mt, matOf('#E1B43C', { emissive: new Color('#E1B43C'), emissiveIntensity: 0.25 }), 120); m.frustumCulled = false; return m }, [geo])
  const cents = useMemo(() => { const m = new InstancedMesh(geo.cent, matOf('#D9A441', { roughness: 0.35 }), 24); m.frustumCulled = false; return m }, [geo])
  const group = useRef<Group>(null)
  const cellMeshes = useRef<Mesh[]>([])
  const pcm = useRef<Mesh[]>([])
  const nucleoli = useRef<Mesh[]>([])
  const plates = useRef<Mesh[]>([])
  const ring = useRef<Mesh>(null)
  const ring2 = useRef<Mesh>(null)
  const debogT = useMemo(() => { const v = new URLSearchParams(window.location.search).get('debogT'); return v == null ? null : Number(v) }, [])
  const ppb = useRef<Mesh>(null)
  const lastLabel = useRef('')
  const dernierTemps = useRef(-1)
  const clock = useRef(0)
  const dernierAcc = useRef(-1)
  const finie = useRef(false)
  useEffect(() => { clock.current = 0; dernierTemps.current = -1; dernierAcc.current = -1; finie.current = false }, [scene.name, kingdom])

  const M = useMemo(() => new Matrix4(), [])
  const Q = useMemo(() => new Quaternion(), [])
  const S = useMemo(() => new Vector3(), [])
  const P = useMemo(() => new Vector3(), [])
  const C = useMemo(() => new Color(), [])

  const seg = (im: InstancedMesh, i: number, a: Vector3, b: Vector3, r: number) => {
    const d = b.clone().sub(a)
    const len = Math.max(0.001, d.length())
    Q.setFromUnitVectors(UP, d.normalize())
    P.copy(a).add(b).multiplyScalar(0.5)
    S.set(r, len, r)
    im.setMatrixAt(i, M.compose(P, Q, S))
  }

  useFrame((_, dt) => {
    clock.current += Math.min(dt, 0.05)
    const T = clock.current
    // la phase se joue sur D secondes, tient un instant, et recommence
    const D = D0 * facteurVitesse()
    const cyc = T % (D + 2.5)
    // ?debogT=0.98 fige l'instant (vérification des états de fin)
    const t = debogT != null ? debogT : clamp(cyc / D)
    DECROCHE = decroche
    const fr = frameFor(scene.name, plant, t, T)
    if (onAccroches) {
      // un chromosome compte quand ses deux chromatides sont accrochées
      const att = fr.chromatids.filter((c) => c.kin && c.attached).length
      const n = Math.floor(att / 2), total = Math.max(1, Math.floor(fr.chromatids.length / 2))
      if (n * 1000 + total !== dernierAcc.current) { dernierAcc.current = n * 1000 + total; onAccroches(n, total) }
    }
    if (t >= 1 && !finie.current) { finie.current = true; onFin?.() }
    if (fr.label !== lastLabel.current) { lastLabel.current = fr.label; onLabel?.(fr.label) }
    if (temps > 0) {
      const k = Math.min(temps - 1, Math.floor(t * temps))
      if (k !== dernierTemps.current) { dernierTemps.current = k; onTemps?.(k) }
    }

    // chromatides en perles
    let b = 0
    for (const ch of fr.chromatids) {
      const L = ch.len * lerp(2.6, 1, ch.c)
      const r = lerp(0.06, 0.16, ch.c)
      const amp = lerp(0.55, 0.03, ch.c)
      const n1 = ch.s, n2 = ch.a.clone().cross(ch.s).normalize()
      for (let k = 0; k < BEADS; k++) {
        const fpos = k / (BEADS - 1)
        const u = (fpos - ch.cf) * L
        const p = ch.cen.clone().addScaledVector(ch.a, u)
        // sœurs soudées au centromère, un peu écartées sur les bras
        const spl = (r * 0.95 + lerp(0, 0.16, ch.c) * (1 - Math.exp(-Math.abs(u) * 2.2))) * ch.side
        p.addScaledVector(ch.s, spl)
        // chromatine qui serpente (moins une fois condensée)
        const w = ch.coil * 1.7 + ch.side
        p.addScaledVector(n1, amp * Math.sin(u * 3.1 + w)).addScaledVector(n2, amp * Math.cos(u * 2.6 + w * 1.3))
        // décondensée, la fibre se pelotonne dans son territoire au lieu de s'étirer
        const fold = 1 - sm(0.35, 0.75, ch.c)
        if (fold > 0) {
          const rT = lerp(0.3, 0.85, fold) * Math.sqrt(ch.len / 2)
          const q = fpos * 9 + ch.coil
          const ball = ch.cen.clone().add(V(Math.sin(q * 1.3 + w), Math.sin(q * 1.7 + 1.1 * w), Math.sin(q * 2.1 + 0.7 * w)).multiplyScalar(rT))
            .addScaledVector(ch.s, ch.side * r)
          p.lerp(ball, fold)
        }
        // en anaphase, les bras traînent derrière le centromère
        if (ch.pull && ch.trail) p.addScaledVector(ch.pull, -ch.trail * Math.abs(u))
        S.setScalar(r)
        beads.setMatrixAt(b, M.compose(p, Q.identity(), S))
        const armFrac = u >= 0 ? u / ((1 - ch.cf) * L || 1) : 0
        const useTip = ch.tip && u > 0 && armFrac > ch.tip.from
        C.copy(useTip ? ch.tip!.color : ch.color)
        // constriction primaire : le centromère est plus sombre
        if (Math.abs(u) < r * 1.4) C.multiplyScalar(0.6)
        beads.setColorAt(b, C)
        b++
      }
    }
    beads.count = b
    beads.instanceMatrix.needsUpdate = true
    if (beads.instanceColor) beads.instanceColor.needsUpdate = true

    // kinétochores
    let k = 0
    for (const ch of fr.chromatids) {
      if (!ch.kin || k >= 40) continue
      const r = lerp(0.06, 0.16, ch.c)
      const p = ch.cen.clone().addScaledVector(ch.s, (r * 0.95 + 0.04) * Math.sign(ch.side || 1)).addScaledVector(ch.kinDir, r * 0.9)
      Q.setFromUnitVectors(UP, ch.kinDir.clone().normalize())
      S.set(0.17, 0.05, 0.17)
      kins.setMatrixAt(k, M.compose(p, Q, S))
      kins.setColorAt(k, C.set(ch.attached ? '#3FA27A' : '#D4542A'))
      k++
    }
    kins.count = k
    kins.instanceMatrix.needsUpdate = true
    if (kins.instanceColor) kins.instanceColor.needsUpdate = true

    // microtubules
    const nm = Math.min(700, fr.mts.length)
    for (let i = 0; i < nm; i++) seg(mts, i, fr.mts[i][0], fr.mts[i][1], 0.022)
    mts.count = nm
    mts.instanceMatrix.needsUpdate = true

    // complexe synaptonémal
    const ns = Math.min(120, fr.sc.length)
    for (let i = 0; i < ns; i++) seg(scs, i, fr.sc[i][0], fr.sc[i][1], 0.03)
    scs.count = ns
    scs.instanceMatrix.needsUpdate = true

    // enveloppes nucléaires : un pavage qui se défait et se refait
    let e = 0
    for (const en of fr.envelopes) {
      // la cellule qui contient ce noyau : les fragments de l'enveloppe restent dans son cytoplasme
      let hote = fr.cells[0], hd = Infinity
      for (const c of fr.cells) { const d = en.c.distanceTo(c.c) - c.r; if (d < hd) { hd = d; hote = c } }
      for (let i = 0; i < 110 && e < 440; i++) {
        const y = 1 - (2 * (i + 0.5)) / 110, rr = Math.sqrt(1 - y * y), th = i * 2.39996
        const n = V(Math.cos(th) * rr, y, Math.sin(th) * rr)
        // la moitié avant est ouverte : on regarde à l'intérieur
        if (n.z > 0.35) continue
        const drift = en.broken * (0.3 + rnd(i, 3) * 1.0)
        const p = en.c.clone().addScaledVector(n, en.r + drift)
        if (hote) {
          const v = p.clone().sub(hote.c), lim = hote.r * 0.86
          if (v.length() > lim) p.copy(hote.c).addScaledVector(v.normalize(), lim)
        }
        Q.setFromUnitVectors(V(0, 0, 1), n)
        const sz = en.r * 0.2 * (1 - 0.45 * en.broken)
        S.set(sz, sz, sz)
        if (e < 440) env.setMatrixAt(e++, M.compose(p, Q, S))
      }
    }
    env.count = e
    env.instanceMatrix.needsUpdate = true
    ;(env.material as MeshStandardMaterial).opacity = 0.42

    // centrosomes : deux centrioles orthogonaux et leur nuage
    let cn = 0
    fr.poles.forEach((pl, i) => {
      const pm = pcm.current[i]
      if (pm) { pm.visible = true; pm.position.copy(pl.p); pm.scale.setScalar(pl.centro ? 0.42 : 0.7) }
      if (!pl.centro) { if (pm) { pm.scale.set(0.25, 0.9, 0.9) } return }
      for (let j = 0; j < 2; j++) {
        Q.setFromUnitVectors(UP, j ? V(1, 0, 0) : V(0, 1, 0))
        S.set(0.07, 0.26, 0.07)
        cents.setMatrixAt(cn++, M.compose(pl.p.clone().add(V(j * 0.12, 0, 0)), Q, S))
      }
    })
    for (let i = fr.poles.length; i < pcm.current.length; i++) pcm.current[i].visible = false
    cents.count = cn
    cents.instanceMatrix.needsUpdate = true

    // membranes / paroi
    cellMeshes.current.forEach((m, i) => {
      const c = fr.cells[i]
      m.visible = !!c && (!plant || i === 0)
      if (!c) return
      m.position.copy(c.c)
      if (plant) m.scale.set(1, 1, 1)
      else m.scale.setScalar(c.r)
    })
    nucleoli.current.forEach((m, i) => {
      const n = fr.nucleoli[i]
      m.visible = !!n && n.r > 0.02
      if (n) { m.position.copy(n.c); m.scale.setScalar(Math.max(0.001, n.r)) }
    })
    plates.current.forEach((m, i) => {
      const p = fr.plates[i]
      m.visible = !!p && p.r > 0.05
      if (!p) return
      m.position.copy(p.c)
      m.rotation.set(0, 0, p.axis === 'x' ? Math.PI / 2 : 0)
      m.scale.set(p.r, 0.08, p.r)
    })
    // phragmoplaste : des microtubules courts, perpendiculaires à la plaque, à son bord
    if (fr.phragmo) {
      let i = nm
      for (const ph of fr.phragmo) for (let j = 0; j < 36 && i < 700; j++) {
        const th = (j / 36) * Math.PI * 2
        const rr = Math.max(0.3, ph.r)
        const edge = ph.axis === 'x' ? V(0, Math.cos(th) * rr, Math.sin(th) * rr) : V(Math.cos(th) * rr, 0, Math.sin(th) * rr)
        const ax = ph.axis === 'x' ? V(1, 0, 0) : V(0, 1, 0)
        const p0 = ph.c.clone().add(edge)
        seg(mts, i++, p0.clone().addScaledVector(ax, -0.7), p0.clone().addScaledVector(ax, -0.08), 0.022)
        seg(mts, i++, p0.clone().addScaledVector(ax, 0.08), p0.clone().addScaledVector(ax, 0.7), 0.022)
      }
      mts.count = i
    }
    ;[[ring.current, fr.ring], [ring2.current, fr.ring2]].forEach(([m, rg]) => {
      const mesh = m as Mesh | null, an = rg as Frame['ring']
      if (!mesh) return
      mesh.visible = !!an
      if (!an) return
      // l'anneau se resserre sans s'épaissir : on refait sa géométrie
      const rr = Math.round(an.r * 20) / 20
      if (mesh.userData.r !== rr) {
        mesh.geometry.dispose()
        mesh.geometry = new TorusGeometry(Math.max(0.12, rr), 0.11, 10, 48)
        mesh.userData.r = rr
      }
      mesh.position.copy(an.c)
      if (an.axis === 'y') mesh.rotation.set(Math.PI / 2, 0, 0); else mesh.rotation.set(0, Math.PI / 2, 0)
    })
    if (ppb.current) ppb.current.visible = fr.ppb
  })

  const wall = useMemo(() => new RoundedBoxGeometry(9.2, 8.6, 8.6, 4, 0.8), [])
  const outer = useMemo(() => new BoxGeometry(9.6, 9.0, 9.0), [])
  const ppbGeo = useMemo(() => new TorusGeometry(4.25, 0.16, 8, 64), [])
  const cellMat = useMemo(() => matOf(plant ? '#C9D6A8' : '#E7B9A2', { transparent: true, opacity: plant ? 0.16 : 0.13, depthWrite: false, side: DoubleSide }), [plant])

  return (
    <group ref={group} scale={0.62}>
      <primitive object={beads} />
      <primitive object={mts} />
      <primitive object={env} />
      <primitive object={kins} />
      <primitive object={scs} />
      <primitive object={cents} />
      {[0, 1, 2, 3].map((i) => (
        <mesh key={'c' + i} ref={(m) => { if (m) cellMeshes.current[i] = m }} material={cellMat}
          geometry={plant ? wall : (geo.bead as unknown as SphereGeometry)} />
      ))}
      {plant && (
        <mesh geometry={outer}>
          <meshStandardMaterial color="#B9A87A" transparent opacity={0.08} depthWrite={false} side={DoubleSide} />
        </mesh>
      )}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={'p' + i} ref={(m) => { if (m) pcm.current[i] = m }} geometry={geo.bead}>
          <meshStandardMaterial color="#F2C98A" transparent opacity={0.35} depthWrite={false} emissive="#F2C98A" emissiveIntensity={0.25} />
        </mesh>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={'n' + i} ref={(m) => { if (m) nucleoli.current[i] = m }} geometry={geo.bead}>
          <meshStandardMaterial color="#5E4A9A" roughness={0.5} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={'pl' + i} ref={(m) => { if (m) plates.current[i] = m }}>
          <cylinderGeometry args={[1, 1, 1, 40]} />
          <meshStandardMaterial color="#E8DFA0" emissive="#E8DFA0" emissiveIntensity={0.2} transparent opacity={0.85} />
        </mesh>
      ))}
      {[ring, ring2].map((r, i) => (
        <mesh key={i} ref={r} rotation={[0, Math.PI / 2, 0]} visible={false}>
          <torusGeometry args={[1, 0.11, 10, 48]} />
          <meshStandardMaterial color="#D4542A" emissive="#D4542A" emissiveIntensity={0.3} />
        </mesh>
      ))}
      <mesh ref={ppb} rotation={[0, Math.PI / 2, 0]} geometry={ppbGeo}>
        <meshStandardMaterial color="#6E8FA0" emissive="#6E8FA0" emissiveIntensity={0.25} />
      </mesh>
    </group>
  )
}
