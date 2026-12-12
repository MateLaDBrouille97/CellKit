import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import {
  CanvasTexture, Color, DoubleSide, Matrix4, MeshPhysicalMaterial, Object3D, Quaternion, Raycaster,
  RepeatWrapping, Vector2, Vector3, Box3, type Bone, type Material, type Mesh, type SkinnedMesh,
} from 'three'
import { BrasDeMain, resoutBras, useEpaule } from './Bras'

/**
 * Une vraie main, gantée.
 *
 * Le modèle est la main générique des profils WebXR (licence MIT, © 2019
 * Amazon) : un seul maillage à peau continue, vingt-cinq articulations. Ses
 * articulations sont « à plat » — toutes filles de l'armature — : on écrit la
 * cinématique soi-même. Fléchir une phalange, c'est faire tourner tout le
 * reste du doigt autour de son articulation.
 *
 * Trois règles, qui sont celles d'une main réelle :
 *  - chaque articulation a ses butées (MCP 90°, IPP 110°, IPD 80°, écartement
 *    limité, pouce borné) ;
 *  - un doigt s'arrête au contact : de l'objet tenu, ou de sa propre paume —
 *    il ne la traverse jamais ;
 *  - ce qui touche, c'est la pulpe, pas le bout de l'os.
 *
 * La main ne flotte plus : elle est au bout d'un bras (voir Bras.tsx), dont
 * l'épaule est celle de l'opérateur. Son orientation sur l'objet est choisie
 * pour que poignet et coude restent dans leurs amplitudes.
 *
 * Unités : le modèle est en mètres ; la paillasse compte 1 unité pour 10 cm.
 */

export const DOIGTS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'] as const
export const PHALANGES = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'] as const
export const POUCE = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'] as const
export type Doigt = (typeof DOIGTS)[number]

/** Rayon de chaque doigt ganté : c'est lui qui fixe où le contact a lieu. */
export const RAYON_DOIGT = [0.0097, 0.0098, 0.0096, 0.0079]
/** Peau palmaire mesurée sur le modèle (1,86 cm de l'os à la peau) + le nitrile. */
export const PEAU_PAUME = 0.0195
/** Comment une flexion se répartit entre les trois articulations d'un doigt. */
const REPARTITION = [0.85, 1.15, 0.7]
/** Butées de flexion : MCP, IPP, IPD (rad). */
const BUTEES = [1.57, 1.92, 1.4]
/** Hyperextension tolérée. */
const EXTENSION = -0.25
/** Écartement naturel de chaque doigt, vers le côté de l'index (+) ou de l'auriculaire (−). */
export const ECARTEMENT = [0.05, 0.0, -0.045, -0.095]
/** Butées du pouce, articulation par articulation (rotation par rapport au repos). */
const BUTEES_POUCE = [0.95, 1.05, 1.35]

export type Cote = 'droite' | 'gauche'

/** Une surface que les doigts viennent toucher, exprimée dans l'espace de la main (m). */
export type Contact =
  | { type: 'cylindre'; point: Vector3; axe: Vector3; rayon: number; de?: number; a?: number }
  | { type: 'plan'; point: Vector3; normale: Vector3 }
  | { type: 'paume' }

export interface Repos {
  p: Vector3
  q: Quaternion
}

/** Ce qu'on sait de la main au repos, une fois pour toutes. */
export interface Anatomie {
  repos: Record<string, Repos>
  poignet: Vector3
  /** Centre de la paume, à mi-chemin entre poignet et articulations. */
  paume: Vector3
  /** La ligne des articulations métacarpo-phalangiennes. */
  mcp: Vector3
  /** De l'auriculaire vers l'index, à travers la paume. */
  travers: Vector3
  /** Normale de la paume, côté intérieur (là où se replient les doigts). */
  normale: Vector3
  /** Direction des doigts tendus. */
  doigts: Vector3
  /** Vers l'avant-bras, depuis le poignet. */
  bras: Vector3
  /** +1 ou −1 : le sens de rotation qui écarte un doigt vers l'index. */
  chiralite: number
  /** La section réelle du poignet ganté (ellipse) : demi-largeur, demi-épaisseur, centre. */
  section?: { large: number; epais: number; centre: Vector3 }
}

function calculeAnatomie(os: Record<string, Bone>): Anatomie {
  const repos: Record<string, Repos> = {}
  for (const [nom, b] of Object.entries(os)) repos[nom] = { p: b.position.clone(), q: b.quaternion.clone() }
  const P = (n: string) => repos[n].p
  const poignet = P('wrist').clone()
  const bases = DOIGTS.map((d) => P(`${d}-phalanx-proximal`))
  const mcp = bases.reduce((a, b) => a.add(b), new Vector3()).multiplyScalar(1 / bases.length)
  const paume = poignet.clone().add(mcp).multiplyScalar(0.5)
  const travers = P('index-finger-phalanx-proximal').clone().sub(P('pinky-finger-phalanx-proximal')).normalize()
  const versIndex = P('index-finger-phalanx-proximal').clone().sub(poignet)
  const versAuri = P('pinky-finger-phalanx-proximal').clone().sub(poignet)
  const normale = new Vector3().crossVectors(versIndex, versAuri).normalize()
  // le pouce, au repos, se tient du côté de la paume : c'est lui qui donne le sens
  // (c'est aussi la convention WebXR : l'axe +Y des articulations sort par le dos)
  if (P('thumb-tip').clone().sub(poignet).dot(normale) < 0) normale.negate()
  normale.sub(travers.clone().multiplyScalar(normale.dot(travers))).normalize()
  const doigts = mcp.clone().sub(poignet)
  doigts.sub(travers.clone().multiplyScalar(doigts.dot(travers)))
  doigts.sub(normale.clone().multiplyScalar(doigts.dot(normale))).normalize()
  const bras = doigts.clone().negate()
  // dans quel sens une rotation autour de la normale écarte-t-elle vers l'index ?
  const essai = doigts.clone().applyAxisAngle(normale, 0.1)
  const chiralite = essai.sub(doigts).dot(travers) > 0 ? 1 : -1
  return { repos, poignet, paume, mcp, travers, normale, doigts, bras, chiralite }
}

/* ------------------------------------------------------------- cinématique */

const _q = new Quaternion()
const _v = new Vector3()

/** Fait tourner une suite d'articulations autour d'un pivot. */
function tourne(noms: readonly string[], pose: Record<string, Repos>, pivot: Vector3, rot: Quaternion) {
  for (const n of noms) {
    const j = pose[n]
    j.p.sub(pivot).applyQuaternion(rot).add(pivot)
    j.q.premultiply(rot)
  }
}

/** Distance signée d'un point à une surface de contact (négative : dedans). */
export function ecart(anat: Anatomie, c: Contact, p: Vector3, marge: number) {
  if (c.type === 'plan') return _v.copy(p).sub(c.point).dot(c.normale) - marge
  if (c.type === 'paume') {
    // la paume n'existe qu'en deçà des articulations et sur sa largeur : au-delà,
    // un doigt est libre ; au-dessus d'elle, il bute sur la peau (1,6 cm de l'os)
    _v.copy(p).sub(anat.mcp)
    const s = _v.dot(anat.doigts)
    const l = Math.abs(p.clone().sub(anat.paume).dot(anat.travers))
    if (s > -0.004 || s < -0.085 || l > 0.05) return 1
    return p.clone().sub(anat.paume).dot(anat.normale) - PEAU_PAUME - marge
  }
  _v.copy(p).sub(c.point)
  const t = _v.dot(c.axe)
  // un outil a une longueur : au-delà de ses bouts, il n'y a rien à toucher
  if ((c.de !== undefined && t < c.de) || (c.a !== undefined && t > c.a)) return 1
  _v.sub(c.axe.clone().multiplyScalar(t))
  return _v.length() - c.rayon - marge
}

/**
 * Plie un doigt d'un angle total, réparti sur ses trois articulations, chacune
 * arrêtée à sa butée. `ecartement` le tourne d'abord autour de la normale.
 */
export function plieDoigt(
  anat: Anatomie, pose: Record<string, Repos>, d: Doigt, total: number, ecartement = 0,
) {
  const noms = PHALANGES.map((p) => `${d}-${p}`)
  const dir = pose[noms[4]].p.clone().sub(pose[noms[1]].p).normalize()
  let axe = new Vector3().crossVectors(dir, anat.normale).normalize()
  const e = Math.max(-0.3, Math.min(0.3, ecartement))
  if (e) {
    _q.setFromAxisAngle(anat.normale, e)
    tourne(noms.slice(1), pose, pose[noms[1]].p.clone(), _q)
    axe = axe.applyQuaternion(_q)
  }
  for (let k = 0; k < 3; k++) {
    const a = Math.max(EXTENSION, Math.min(BUTEES[k], (total * REPARTITION[k]) / 2.7))
    const pivot = pose[noms[k + 1]].p.clone()
    _q.setFromAxisAngle(axe, a)
    tourne(noms.slice(k + 1), pose, pivot, _q)
  }
}

/** L'écartement naturel du doigt i pour cette main. */
export const ecartementNaturel = (anat: Anatomie, i: number, facteur = 1) => ECARTEMENT[i] * facteur * anat.chiralite

export function copie(src: Record<string, Repos>) {
  const out: Record<string, Repos> = {}
  for (const [n, r] of Object.entries(src)) out[n] = { p: r.p.clone(), q: r.q.clone() }
  return out
}

/**
 * Referme un doigt jusqu'au premier contact, parmi plusieurs surfaces (l'objet,
 * la paume) : on augmente la flexion tant qu'aucune phalange ne touche, puis on
 * affine. Le doigt s'arrête sur la surface, il ne la traverse pas.
 */
export function fermeSur(anat: Anatomie, pose: Record<string, Repos>, i: number, contacts: Contact | Contact[], maxi = 4.8) {
  const liste = Array.isArray(contacts) ? contacts : [contacts]
  const d = DOIGTS[i]
  const noms = ['phalanx-intermediate', 'phalanx-distal', 'tip'].map((p) => `${d}-${p}`)
  const ec = ecartementNaturel(anat, i)
  const touche = (theta: number) => {
    const essai = copie(pose)
    plieDoigt(anat, essai, d, theta, ec)
    let m = Infinity
    for (const c of liste) for (const n of noms) m = Math.min(m, ecart(anat, c, essai[n].p, RAYON_DOIGT[i]))
    return m
  }
  let bas = 0
  let haut = maxi
  if (touche(0) <= 0) {
    for (let t = -0.04; t >= EXTENSION * 2.7; t -= 0.04) if (touche(t) > 0) return t
    return EXTENSION * 2.7
  }
  let trouve = false
  for (let t = 0.05; t <= maxi; t += 0.05) {
    if (touche(t) <= 0) { haut = t; bas = t - 0.05; trouve = true; break }
  }
  if (!trouve) return maxi
  for (let k = 0; k < 10; k++) {
    const m = (bas + haut) / 2
    if (touche(m) > 0) bas = m; else haut = m
  }
  return bas
}

/** La pulpe d'un doigt : en retrait du bout, côté paume — c'est elle qui touche. */
export function pulpe(pose: Record<string, Repos>, doigt: Doigt | 'thumb') {
  const tip = pose[`${doigt}-tip`]
  const distale = pose[`${doigt}-phalanx-distal`].p
  // convention WebXR : l'axe +Y d'une articulation sort par l'ongle ; la pulpe est à l'opposé
  const palmaire = new Vector3(0, -1, 0).applyQuaternion(tip.q)
  // à la surface de la peau gantée (≈ 8,5 mm de l'os), pas dedans : c'est là que le contact a lieu
  return tip.p.clone().lerp(distale, 0.32).add(palmaire.multiplyScalar(0.0085))
}

/** Rotation propre d'une articulation du pouce : par rapport à la précédente, depuis le repos. */
function angleLocal(pose: Record<string, Repos>, repos: Record<string, Repos>, k: number) {
  const d = (j: number) => pose[POUCE[j]].q.clone().multiply(repos[POUCE[j]].q.clone().invert())
  const local = k === 0 ? d(0) : d(k - 1).invert().multiply(d(k))
  return 2 * Math.acos(Math.min(1, Math.abs(local.w)))
}

/**
 * Flexion signée d'une articulation du pouce (1 = MCP, 2 = IP), en radians :
 * > 0 vers la paume, < 0 en hyperextension. Même mesure que l'audit (?cinematique).
 */
export function flexPouce(pose: Record<string, Repos>, k: 1 | 2) {
  const a = pose[POUCE[k - 1]].p, b = pose[POUCE[k]].p, c = pose[POUCE[k + 1]].p
  const s1 = b.clone().sub(a).normalize(), s2 = c.clone().sub(b).normalize()
  const dos = new Vector3(0, 1, 0).applyQuaternion(pose[POUCE[k - 1]].q)
  return Math.atan2(-s2.dot(dos), s2.dot(s1))
}

/**
 * Amplitudes du pouce retenues (rad). MCP et IP sont des charnières : jamais
 * d'hyperextension (un pouce qui travaille ne se cambre pas), et une flexion
 * bornée bien en deçà du maximum (Hume et al. 1990 : 21° et 18° en moyenne
 * dans les gestes quotidiens, 32 % de la flexion disponible).
 */
export const FLEX_POUCE: Record<1 | 2, [number, number]> = { 1: [0, 0.87], 2: [0, 1.05] }

/** Fait tourner l'articulation k du pouce autour de sa charnière, de phi (rad), en restant dans ses bornes. */
function charnierePouce(pose: Record<string, Repos>, k: 1 | 2, phi: number) {
  const n = POUCE[k]
  const axe = new Vector3(1, 0, 0).applyQuaternion(pose[n].q).normalize()
  const pivot = pose[n].p.clone()
  const f0 = flexPouce(pose, k)
  const [lo, hi] = FLEX_POUCE[k]
  const essai = copie(pose)
  _q.setFromAxisAngle(axe, phi)
  tourne(POUCE.slice(k + 1), essai, pivot, _q)
  essai[n].q.premultiply(_q)
  const f1 = flexPouce(essai, k)
  const vise = Math.max(lo, Math.min(hi, f1))
  if (Math.abs(f1 - f0) > 1e-6) phi *= (vise - f0) / (f1 - f0)
  else if (f0 < lo || f0 > hi) return
  _q.setFromAxisAngle(axe, phi)
  tourne(POUCE.slice(k + 1), pose, pivot, _q)
  pose[n].q.premultiply(_q)
}

/** Ramène MCP et IP dans leurs bornes, sans rien changer d'autre. */
export function redressePouce(pose: Record<string, Repos>) {
  for (const k of [1, 2] as const) {
    const f = flexPouce(pose, k)
    const [lo, hi] = FLEX_POUCE[k]
    if (f >= lo && f <= hi) continue
    // le sens de la charnière : on le mesure plutôt que de le supposer
    const d = 0.02
    const essai = copie(pose)
    const axe = new Vector3(1, 0, 0).applyQuaternion(essai[POUCE[k]].q).normalize()
    _q.setFromAxisAngle(axe, d)
    tourne(POUCE.slice(k + 1), essai, essai[POUCE[k]].p.clone(), _q)
    const pente = (flexPouce(essai, k) - f) / d
    if (Math.abs(pente) < 1e-3) continue
    const cible = Math.max(lo, Math.min(hi, f))
    charnierePouce(pose, k, (cible - f) / pente)
  }
}

/**
 * Le pouce vise un point avec sa pulpe. La base (trapézo-métacarpienne) tourne
 * librement dans sa butée ; la MCP et l'IP sont des charnières bornées
 * (FLEX_POUCE) : le pouce ne peut plus se cambrer ni se tordre pour atteindre
 * sa cible.
 */
export function pouceVers(anat: Anatomie, pose: Record<string, Repos>, cible: Vector3, iterations = 12, butees: number[] = BUTEES_POUCE) {
  const chaine = POUCE
  redressePouce(pose)
  for (let it = 0; it < iterations; it++) {
    // on vise avec la pulpe : on corrige la cible du décalage pulpe → bout
    const decal = pose['thumb-tip'].p.clone().sub(pulpe(pose, 'thumb'))
    const visee = cible.clone().add(decal)
    for (let k = chaine.length - 2; k >= 0; k--) {
      const pivot = pose[chaine[k]].p.clone()
      const bout = pose[chaine[chaine.length - 1]].p.clone().sub(pivot)
      const vise = visee.clone().sub(pivot)
      if (bout.lengthSq() < 1e-10 || vise.lengthSq() < 1e-10) continue
      if (k > 0) {
        // charnière : seule la rotation autour de l'axe de flexion compte
        const axe = new Vector3(1, 0, 0).applyQuaternion(pose[chaine[k]].q).normalize()
        const b1 = bout.sub(axe.clone().multiplyScalar(bout.dot(axe)))
        const v1 = vise.sub(axe.clone().multiplyScalar(vise.dot(axe)))
        if (b1.lengthSq() < 1e-10 || v1.lengthSq() < 1e-10) continue
        b1.normalize(); v1.normalize()
        let phi = Math.atan2(axe.dot(new Vector3().crossVectors(b1, v1)), b1.dot(v1))
        phi = Math.max(-0.18, Math.min(0.18, phi))
        charnierePouce(pose, k as 1 | 2, phi)
        continue
      }
      _q.setFromUnitVectors(bout.normalize(), vise.normalize())
      const angle = 2 * Math.acos(Math.min(1, Math.abs(_q.w)))
      if (angle > 0.18) _q.slerp(new Quaternion(), 1 - 0.18 / angle)
      // on essaie le pas ; s'il dépasse la butée, on le réduit
      const essai = copie(pose)
      tourne(chaine.slice(k + 1), essai, pivot, _q)
      essai[chaine[k]].q.premultiply(_q)
      const exces = angleLocal(essai, anat.repos, k) - butees[k]
      if (exces > 0) {
        const pas = 2 * Math.acos(Math.min(1, Math.abs(_q.w)))
        if (pas < 1e-4) continue
        _q.slerp(new Quaternion(), Math.min(1, exces / pas))
      }
      tourne(chaine.slice(k + 1), pose, pivot, _q)
      pose[chaine[k]].q.premultiply(_q)
    }
  }
  redressePouce(pose)
}

/* ------------------------------------------------------------------ matière */

let grain: CanvasTexture | null = null
/** Le grain du nitrile : une carte de normales très fine, faite au canvas. */
function grainNitrile() {
  if (grain) return grain
  const n = 256
  const cv = document.createElement('canvas')
  cv.width = n; cv.height = n
  const c = cv.getContext('2d')!
  const img = c.createImageData(n, n)
  const h = new Float32Array(n * n)
  for (let i = 0; i < n * n; i++) h[i] = Math.random()
  const lisse = new Float32Array(n * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let s = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += h[((y + dy + n) % n) * n + ((x + dx + n) % n)]
    lisse[y * n + x] = s / 9
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = lisse[y * n + ((x + 1) % n)] - lisse[y * n + ((x - 1 + n) % n)]
    const dy = lisse[((y + 1) % n) * n + x] - lisse[((y - 1 + n) % n) * n + x]
    const k = (y * n + x) * 4
    img.data[k] = 128 + dx * 160
    img.data[k + 1] = 128 + dy * 160
    img.data[k + 2] = 255
    img.data[k + 3] = 255
  }
  c.putImageData(img, 0, 0)
  grain = new CanvasTexture(cv)
  grain.wrapS = grain.wrapT = RepeatWrapping
  grain.repeat.set(6, 6)
  return grain
}

export function materiauGant(teinte = '#5F86CF') {
  return new MeshPhysicalMaterial({
    color: new Color(teinte),
    roughness: 0.52,
    metalness: 0,
    sheen: 0.55, sheenColor: new Color('#C9D8F4'), sheenRoughness: 0.55,
    clearcoat: 0.12, clearcoatRoughness: 0.55,
    normalMap: grainNitrile(), normalScale: new Vector2(0.18, 0.18),
  })
}

/* ---------------------------------------------------------------- le modèle */

const URL = { droite: '/models/lab/main-droite.glb', gauche: '/models/lab/main-gauche.glb' }
useGLTF.preload(URL.droite)
useGLTF.preload(URL.gauche)

/** Une main clonée, prête à être posée, avec son anatomie de repos. */
export function useMain(cote: Cote, teinte?: string) {
  const { scene } = useGLTF(URL[cote])
  return useMemo(() => {
    const racine = cloneSkinned(scene)
    const os: Record<string, Bone> = {}
    const mat = materiauGant(teinte)
    let peau: SkinnedMesh | null = null
    racine.traverse((o) => {
      if ((o as Bone).isBone) os[o.name] = o as Bone
      if ((o as SkinnedMesh).isSkinnedMesh) {
        const m = o as SkinnedMesh
        m.material = mat
        m.castShadow = true
        m.receiveShadow = true
        m.frustumCulled = false
        peau = m
      }
    })
    for (const n of ['wrist', ...POUCE, ...DOIGTS.flatMap((d) => PHALANGES.map((p) => `${d}-${p}`))]) {
      if (!os[n]) {
        const o = racine.getObjectByName(n)
        if (o) os[n] = o as Bone
      }
    }
    const anat = calculeAnatomie(os)
    // l'épaisseur réelle de la paume et des doigts, mesurée sur les sommets que porte chaque os
    const sk = peau as SkinnedMesh | null
    if (sk) {
      const pos = sk.geometry.attributes.position
      const idx = sk.geometry.attributes.skinIndex
      const w = sk.geometry.attributes.skinWeight
      const nomOs = sk.skeleton.bones.map((b) => b.name)
      const v = new Vector3()
      const paumes: number[] = []
      const doigts: number[][] = DOIGTS.map(() => [])
      for (let i = 0; i < pos.count; i++) {
        let best = 0, bw = -1
        for (let c = 0; c < 4; c++) { const ww = w.getComponent(i, c); if (ww > bw) { bw = ww; best = idx.getComponent(i, c) } }
        const n = nomOs[best]
        v.fromBufferAttribute(pos, i)
        if (n === 'middle-finger-metacarpal' || n === 'ring-finger-metacarpal') paumes.push(v.clone().sub(anat.paume).dot(anat.normale))
        DOIGTS.forEach((d, k) => {
          if (n !== `${d}-phalanx-intermediate`) return
          const a = anat.repos[`${d}-phalanx-intermediate`].p, b = anat.repos[`${d}-phalanx-distal`].p
          const ab = b.clone().sub(a); const t = Math.max(0, Math.min(1, v.clone().sub(a).dot(ab) / ab.lengthSq()))
          doigts[k].push(v.clone().sub(a.clone().add(ab.multiplyScalar(t))).length())
        })
      }
      const q = (a: number[], f: number) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(f * (b.length - 1))] ?? 0 }
      void q
      // la section du poignet : les sommets dans la tranche juste avant l'articulation
      const tl: number[] = [], tn: number[] = []
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i)
        const d = v.clone().sub(anat.poignet)
        const s0 = d.dot(anat.doigts)
        if (s0 > -0.004 && s0 < 0.006) { tl.push(d.dot(anat.travers)); tn.push(d.dot(anat.normale)) }
      }
      if (tl.length > 8) {
        const [l0, l1, n0, n1] = [q(tl, 0.02), q(tl, 0.98), q(tn, 0.02), q(tn, 0.98)]
        anat.section = {
          large: (l1 - l0) / 2, epais: (n1 - n0) / 2,
          centre: anat.poignet.clone().add(anat.travers.clone().multiplyScalar((l0 + l1) / 2)).add(anat.normale.clone().multiplyScalar((n0 + n1) / 2)),
        }
      }
    }
    return { racine, os, anat, peau: sk }
  }, [scene, teinte])
}

/** Applique une pose calculée aux os du modèle. */
export function applique(os: Record<string, Bone>, pose: Record<string, Repos>) {
  // dernier garde-fou : quel que soit le chemin qui a produit la pose, le pouce ne se cambre pas
  if (pose['thumb-tip']) redressePouce(pose)
  for (const [n, r] of Object.entries(pose)) {
    const b = os[n]
    if (!b) continue
    b.position.copy(r.p)
    b.quaternion.copy(r.q)
  }
}

/* --------------------------------------------------------- placement */

/**
 * Choisit, parmi les orientations que la prise laisse libres, celle où le bras
 * de l'opérateur peut réellement amener la main : l'avant-bras naturel de la
 * main doit pointer vers le coude que l'épaule permet. On écarte aussi toute
 * orientation qui ferait passer une articulation sous la paillasse.
 *
 * `candidats` : les matrices main → objet possibles ; `monde` : objet → monde.
 */
/** Le score du dernier placement choisi (pour qu'un outil puisse comparer ses orientations). */
export let dernierScore = 0

const DEBOG = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debogPlacement') === '1'

export function choisitPlacement(anat: Anatomie, pose: Record<string, Repos>, candidats: Matrix4[], opts: {
  monde: Matrix4; epaule: Vector3; cote: Cote; paume?: Vector3; indice?: Vector3
  /** Le placement retenu à l'image précédente : on en change le moins possible. */
  garde?: Matrix4 | null
  /** Volumes de l'objet où la main ne doit pas entrer, dans le repère de l'objet (unités de scène). */
  obstacles?: Box3[]
}) {
  const gardeB = opts.garde ? anat.bras.clone().transformDirection(opts.monde.clone().multiply(opts.garde)) : null
  const noms = Object.keys(pose)
  let meilleur = { score: -Infinity, m: candidats[0] }
  const journal: { cout: number; bas: number; score: number; W: number[]; angles: unknown }[] = []
  for (const m of candidats) {
    const total = opts.monde.clone().multiply(m)
    const b = anat.bras.clone().transformDirection(total)
    // l'avant-bras naturel depuis CE poignet (il se déplace de 10 à 15 cm d'une orientation à l'autre)
    const W = anat.poignet.clone().applyMatrix4(total)
    // le bras complet que l'opérateur aurait pour cette orientation : son coût anatomique
    // (prono-supination, extension et déviation du poignet hors amplitudes) décide
    const axes = {
      d: anat.doigts.clone().transformDirection(total),
      n: anat.normale.clone().transformDirection(total),
      tr: anat.travers.clone().transformDirection(total),
    }
    const bras = resoutBras(opts.epaule, W, axes, opts.cote, 24)
    let score = -bras.cout / 6
    if (opts.paume) score += 0.6 * anat.normale.clone().transformDirection(total).dot(opts.paume)
    if (opts.indice) score += 0.25 * b.dot(opts.indice)
    // une main ne tourne pas autour de l'outil sans raison : forte préférence pour l'orientation d'avant
    if (gardeB) {
      score += 3.0 * b.dot(gardeB)
      // un retournement de main (> 50°) n'est jamais une correction de détail
      if (b.dot(gardeB) < 0.64) score -= 3
    }
    // rien sous la paillasse
    let bas = Infinity, manque = 0
    for (const n of noms) {
      const y = pose[n].p.clone().applyMatrix4(total).y
      bas = Math.min(bas, y)
      // la main peut reposer sur la paillasse (le bord de l'auriculaire, comme pour écrire), pas la
      // traverser : chaque os reste à l'épaisseur de chair qui le couvre au-dessus du plan, ≈ 0,9 cm
      // pour les phalanges, ≈ 1,7 cm pour le poignet et les métacarpiens (la paume)
      const chair = n === 'wrist' ? 0.26 : n.endsWith('metacarpal') ? 0.17 : 0.09
      manque = Math.max(manque, chair - y)
    }
    // les volumes interdits (le corps d'un couvercle sous sa lèvre…) : comme la paillasse, à l'épaisseur de chair près
    if (opts.obstacles?.length) for (const n of noms) {
      const q = pose[n].p.clone().applyMatrix4(m)
      const chair = n === 'wrist' ? 0.24 : n.endsWith('metacarpal') ? 0.17 : 0.09
      for (const b of opts.obstacles) {
        const e = b.clone().expandByScalar(chair)
        if (!e.containsPoint(q)) continue
        manque = Math.max(manque, Math.min(q.x - e.min.x, e.max.x - q.x, q.y - e.min.y, e.max.y - q.y, q.z - e.min.z, e.max.z - q.z))
      }
    }
    // le bout de manchette du modèle (≈ 3 cm derrière le poignet, rigide avec la main) ne plonge pas non plus
    const talon = anat.poignet.clone().sub(anat.doigts.clone().multiplyScalar(0.03)).applyMatrix4(total)
    manque = Math.max(manque, 0.24 - talon.y)
    // (pénalité à l'échelle du coût anatomique : un poignet un peu moins à l'aise vaut mieux qu'une main dans le bois)
    if (manque > 0) score -= 4 + manque * 600
    if (DEBOG) journal.push({ cout: Math.round(bras.cout), bas: +bas.toFixed(3), score: +score.toFixed(2), W: W.toArray().map((x) => +x.toFixed(2)), angles: bras.angles && Object.fromEntries(Object.entries(bras.angles).map(([k, v]) => [k, Math.round(v)])) })
    if (score > meilleur.score) meilleur = { score, m }
  }
  if (DEBOG && journal.length) {
    journal.sort((a, b) => a.cout - b.cout)
    console.info('[place] ' + JSON.stringify({ meilleurCout: journal[0], retenu: journal.find((j) => j.score === +meilleur.score.toFixed(2)) }))
  }
  dernierScore = meilleur.score
  return meilleur.m
}

/** Candidats de prise sur un cylindre : on tourne autour de son axe. */
function candidatsCylindre(anat: Anatomie, centre: Vector3, axeMain: Vector3, hauteur: number, s: number) {
  const out: Matrix4[] = []
  const n0 = anat.normale.clone().sub(axeMain.clone().multiplyScalar(anat.normale.dot(axeMain))).normalize()
  const b0 = new Vector3().crossVectors(axeMain, n0)
  const Bm = new Matrix4().makeBasis(axeMain, n0, b0)
  for (let k = 0; k < 72; k++) {
    const phi = (k / 72) * Math.PI * 2
    const h = new Vector3(Math.cos(phi), 0, Math.sin(phi))
    const y = new Vector3(0, 1, 0)
    const nt = h.clone().negate()
    const bt = new Vector3().crossVectors(y, nt)
    const Bt = new Matrix4().makeBasis(y, nt, bt)
    const R = Bt.clone().multiply(Bm.clone().transpose())
    const m = new Matrix4().copy(R).scale(new Vector3(s, s, s))
    m.setPosition(new Vector3(0, hauteur, 0).sub(centre.clone().applyMatrix4(m)))
    out.push(m)
  }
  return out
}

/**
 * Le placement se décide à la première image, quand on connaît la position de
 * l'objet dans le monde et l'épaule de l'opérateur ; jusque-là la main est
 * cachée, pour ne pas apparaître ailleurs un instant.
 */
export function usePlacement(
  groupe: React.RefObject<Object3D | null>,
  calcule: (monde: Matrix4, epaule: Vector3, garde: Matrix4 | null) => Matrix4,
  deps: unknown[],
  cote: Cote,
  /** L'objet tenu bouge en tournant (un couvercle) : la main se réoriente à chaque image. */
  suivre = false,
) {
  const epaule = useEpaule(cote)
  const [m, setM] = useState<Matrix4 | null>(null)
  const fait = useRef<string>('')
  const dernier = useRef<Matrix4 | null>(null)
  const compte = useRef(0)
  const cle = JSON.stringify(deps)
  useFrame(() => {
    if (!groupe.current?.parent) return
    if (suivre && dernier.current) {
      // réorientation 15 fois par seconde : entre deux, la main suit l'outil telle quelle
      if ((compte.current = (compte.current + 1) % 4) !== 0) return
      const parent = groupe.current.parent
      parent.updateWorldMatrix(true, false)
      const cible = calcule(parent.matrixWorld.clone(), epaule, dernier.current)
      // la main tourne vers sa nouvelle orientation progressivement (≈ 0,2 s), jamais d'un coup
      const p0 = new Vector3(), q0 = new Quaternion(), s0 = new Vector3()
      const p1 = new Vector3(), q1 = new Quaternion(), s1 = new Vector3()
      dernier.current.decompose(p0, q0, s0)
      cible.decompose(p1, q1, s1)
      const n = new Matrix4().compose(p0.lerp(p1, 0.35), q0.slerp(q1, 0.35), s1)
      dernier.current = n
      groupe.current.matrix.copy(n)
      groupe.current.matrixWorldNeedsUpdate = true
      return
    }
    if (fait.current === cle) return
    const parent = groupe.current.parent
    parent.updateWorldMatrix(true, false)
    fait.current = cle
    const n = calcule(parent.matrixWorld.clone(), epaule, null)
    dernier.current = n
    setM(n)
  })
  useLayoutEffect(() => {
    if (!groupe.current) return
    groupe.current.visible = !!m
    if (!m) return
    groupe.current.matrixAutoUpdate = false
    groupe.current.matrix.copy(m)
    groupe.current.matrixWorldNeedsUpdate = true
  }, [m])
  return m
}

/**
 * Le rayon d'un outil autour de son axe Y, à une hauteur donnée : des rayons
 * partent de l'axe dans douze directions, et rencontrent sa surface. On ne
 * regarde que les maillages de l'outil (le parent de la main), pas la main.
 */
export function mesureRayon(main: Object3D, hauteur: number): number | null {
  const outil = main.parent
  if (!outil) return null
  outil.updateWorldMatrix(true, true)
  const maillages: Mesh[] = []
  outil.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh || (o as SkinnedMesh).isSkinnedMesh) return
    for (let p: Object3D | null = o; p && p !== outil; p = p.parent) if (p === main || p.userData?.bras) return
    maillages.push(m)
  })
  if (!maillages.length) return null
  const cotes = new Map<Material, number>()
  for (const m of maillages) for (const x of ([] as Material[]).concat(m.material)) { cotes.set(x, x.side); x.side = DoubleSide }
  const origine = outil.localToWorld(new Vector3(0, hauteur, 0))
  const echelleMonde = outil.getWorldScale(new Vector3()).x || 1
  const rc = new Raycaster()
  let maxi = 0
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2
    const d = new Vector3(Math.cos(a), 0, Math.sin(a)).transformDirection(outil.matrixWorld)
    rc.set(origine, d)
    rc.far = 1.2
    const h = rc.intersectObjects(maillages, false)
    if (h.length) maxi = Math.max(maxi, h[0].distance)
  }
  for (const [x, c] of cotes) x.side = c as typeof x.side
  return maxi > 0 ? maxi / echelleMonde : null
}

/* ------------------------------------------------------------- la prise */

/**
 * Une main qui empoigne un outil cylindrique (l'axe Y de l'outil) : pipette,
 * flacon, pot, manche. Les quatre doigts se ferment jusqu'au contact du corps
 * ou de la paume ; le pouce pose sa pulpe sur le point donné — qui peut bouger
 * à chaque image : c'est le pouce qui suit le piston.
 */
export function MainQuiTient({
  cote = 'droite', hauteur, rayon, bras, pouce, serre = 1, echelle = 10, indexEnHaut = true, paume, suivre = true,
}: {
  cote?: Cote
  hauteur: number
  rayon: number
  /** Indice facultatif sur la direction de l'avant-bras (espace de l'outil). */
  bras?: [number, number, number]
  pouce?: () => [number, number, number] | null
  /** De 0 (main ouverte) à 1 (doigts au contact) ; une fonction pour lâcher, saisir. */
  serre?: number | (() => number)
  echelle?: number
  indexEnHaut?: boolean
  paume?: [number, number, number]
  /** Conservé pour compatibilité : la manche est désormais le bras complet. */
  manche?: boolean
  /** false : l'orientation de la main reste celle choisie au départ (une poignée de manivelle tourne dans la main). */
  suivre?: boolean
}) {
  const { racine, os, anat } = useMain(cote)
  const groupe = useRef<Object3D>(null)
  const s = echelle
  // le rayon réel de l'objet à la hauteur de la prise, mesuré sur sa géométrie
  const [mesure, setMesure] = useState<number | null>(null)
  useFrame(() => {
    if (mesure !== null || !groupe.current?.parent) return
    const r0 = mesureRayon(groupe.current, hauteur)
    setMesure(r0 ?? rayon)
  })
  const r = Math.max(rayon, mesure ?? rayon) / s

  // le canal de la prise : l'objet passe sous les articulations, contre la paume
  const contact = useMemo<Contact>(() => {
    // le canal de la prise passe sous les articulations, au-delà de l'éminence du pouce qui fait saillie près du poignet
    const centre = anat.paume.clone()
      .add(anat.doigts.clone().multiplyScalar(0.039))
      .add(anat.normale.clone().multiplyScalar(PEAU_PAUME + 0.003 + r))
    return { type: 'cylindre', point: centre, axe: anat.travers.clone().multiplyScalar(indexEnHaut ? 1 : -1), rayon: r }
  }, [anat, r, indexEnHaut])

  // chaque doigt plie jusqu'au corps de l'outil — ou jusqu'à sa paume
  const flexions = useMemo(() => {
    const base = copie(anat.repos)
    return DOIGTS.map((_, i) => fermeSur(anat, base, i, [contact, { type: 'paume' }]))
  }, [anat, contact])

  const matrice = usePlacement(groupe, (monde, epaule, garde) => {
    if (contact.type !== 'cylindre') return new Matrix4()
    const p = copie(anat.repos)
    DOIGTS.forEach((d, i) => plieDoigt(anat, p, d, flexions[i], ecartementNaturel(anat, i, 0.4)))
    return choisitPlacement(anat, p, candidatsCylindre(anat, contact.point, contact.axe, hauteur, s), {
      monde, epaule, cote, garde,
      paume: paume ? new Vector3(...paume).transformDirection(monde) : undefined,
      indice: bras ? new Vector3(...bras).transformDirection(monde) : undefined,
    })
  }, [hauteur, r, indexEnHaut, cote], cote, suivre)

  const inverse = useMemo(() => (matrice ? matrice.clone().invert() : null), [matrice])

  const pose = () => {
    const p = copie(anat.repos)
    const sv = typeof serre === 'function' ? serre() : serre
    DOIGTS.forEach((d, i) => plieDoigt(anat, p, d, flexions[i] * sv, ecartementNaturel(anat, i, 0.4 + (1 - sv))))
    const cible = pouce?.()
    if (cible && inverse) {
      // sur un piston, le pouce presse tendu : c'est sa base qui travaille, pas son bout
      pouceVers(anat, p, new Vector3(...cible).applyMatrix4(inverse), 14, [1.1, 0.95, 0.42])
    } else {
      // pas de cible : le pouce se referme sur l'objet, sa pulpe posée sur la surface, du côté opposé aux doigts
      if (contact.type === 'cylindre') {
        const bout = pulpe(p, 'thumb')
        const d = bout.clone().sub(contact.point)
        d.sub(contact.axe.clone().multiplyScalar(d.dot(contact.axe)))
        const radial = d.lengthSq() > 1e-8 ? d.normalize() : anat.normale.clone().negate()
        // le pouce s'oppose aux doigts à la hauteur de la prise (1 cm du côté de l'index au plus),
        // jamais au-dessus ou au-dessous de l'objet
        const axial = Math.max(-0.004, Math.min(0.012, bout.clone().sub(contact.point).dot(contact.axe)))
        const le_long = contact.axe.clone().multiplyScalar(axial)
        // la pulpe (à la surface de la peau) à 1 cm de la surface : la chaîne du pouce, bornée, ne s'enroule
        // pas plus serré sans que ses phalanges traversent l'objet
        // sur un gros objet (un bulbe, une pissette), le pouce ne s'enroule pas : il se pose plus en dehors
        const t = contact.point.clone().add(le_long).add(radial.multiplyScalar(contact.rayon + 0.0107 + Math.max(0, contact.rayon - 0.02) * 0.7))
        pouceVers(anat, p, t, 10)
      }
    }
    applique(os, p)
  }

  useLayoutEffect(pose)
  useFrame(() => { if (pouce || typeof serre === 'function') pose() })

  return (
    <group ref={groupe as never} visible={false}>
      <primitive object={racine} />
      <BrasDeMain cote={cote} anat={anat} groupe={groupe} />
    </group>
  )
}

/**
 * Une main au repos, posée à plat sur la paillasse : la paume à un peu plus
 * d'un centimètre du plan, les doigts détendus dont les pulpes touchent le
 * plan, le bras qui remonte vers l'épaule.
 */
function racineScene(o: Object3D) { let r = o; while (r.parent) r = r.parent; return r }

export function MainPosee({
  cote = 'gauche', position, cap = 0, echelle = 10,
}: { cote?: Cote; position: [number, number, number]; cap?: number; echelle?: number }) {
  const epauleRepos = useEpaule(cote)
  const { racine, os, anat } = useMain(cote)
  const groupe = useRef<Object3D>(null)

  // la place réellement libre : si un appareil occupe l'endroit prévu, la main se pose à côté
  const [decal, setDecal] = useState<[number, number] | null>(null)
  const posee = useRef<Record<string, Repos> | null>(null)
  useFrame(() => {
    if (decal || !posee.current || !groupe.current) return
    const scene = groupe.current.parent ? racineScene(groupe.current) : null
    if (!scene) return
    scene.updateMatrixWorld(true)
    const boite = new Box3()
    for (const r of Object.values(posee.current)) boite.expandByPoint(r.p.clone().applyMatrix4(matrice))
    boite.expandByScalar(0.1)
    boite.min.y = Math.max(boite.min.y, 0.03)
    const obstacles: Box3[] = []
    scene.traverse((o) => {
      const m = o as Mesh
      if (!m.isMesh || (o as SkinnedMesh).isSkinnedMesh || m.renderOrder >= 999) return
      for (let q: Object3D | null = o; q; q = q.parent) { if (q.userData?.bras || q === groupe.current) return; if (!q.visible) return }
      const b = new Box3().setFromObject(m)
      const t = b.getSize(new Vector3())
      if (b.isEmpty() || t.x > 4 || t.z > 4 || b.max.y < 0.03) return
      obstacles.push(b)
    })
    const libre = (dx: number, dz: number) => {
      const b = boite.clone().translate(new Vector3(dx, 0, dz))
      return !obstacles.some((o) => o.intersectsBox(b))
    }
    let choix: [number, number] = [0, 0]
    trouve: for (let r = 0; r <= 2.4; r += 0.2) {
      for (let k = 0; k < (r === 0 ? 1 : 16); k++) {
        const a = (k / 16) * Math.PI * 2
        const dx = Math.cos(a) * r, dz = Math.sin(a) * r
        if (libre(dx, dz)) { choix = [dx, dz]; break trouve }
      }
    }
    setDecal(choix)
  })

  const matrice = useMemo(() => {
    const n0 = anat.normale.clone()
    const f0 = anat.doigts.clone()
    const b0 = new Vector3().crossVectors(f0, n0)
    const Bm = new Matrix4().makeBasis(f0, n0, b0)
    // une main au repos prolonge l'avant-bras : les doigts partent dans la direction épaule → main
    // (vue de dessus), légèrement rentrés vers le milieu ; `cap` n'ajoute qu'une petite correction
    const versMain = new Vector3(position[0] - epauleRepos.x, 0, position[2] - epauleRepos.z).normalize()
    const f = versMain.applyAxisAngle(new Vector3(0, 1, 0), (cote === 'gauche' ? -1 : 1) * 0.15 + cap * 0.25)
    // la main se pose légèrement inclinée : le bord de l'auriculaire plus bas
    // une main au repos est un peu couchée sur son bord ulnaire (~20°) : l'avant-bras n'est pas en pronation complète
    const n = new Vector3(0.36 * (cote === 'gauche' ? 1 : -1), -1, 0).normalize()
    const b = new Vector3().crossVectors(f, n).normalize()
    const nn = new Vector3().crossVectors(b, f).normalize()
    const Bt = new Matrix4().makeBasis(f, nn, b)
    const R = Bt.multiply(Bm.transpose())
    const m = R.clone().scale(new Vector3(echelle, echelle, echelle))
    const p = anat.paume.clone().applyMatrix4(m)
    const [dx, dz] = decal ?? [0, 0]
    m.setPosition(new Vector3(position[0] + dx - p.x, position[1] + 0.4 - p.y, position[2] + dz - p.z))
    return m
  }, [anat, position[0], position[1], position[2], cap, echelle, cote, decal, epauleRepos])

  useLayoutEffect(() => {
    const inv = matrice.clone().invert()
    const plan: Contact = {
      type: 'plan',
      point: new Vector3(0, 0, 0).applyMatrix4(inv),
      normale: new Vector3(0, 1, 0).transformDirection(inv),
    }
    const p = copie(anat.repos)
    DOIGTS.forEach((d, i) => {
      const t = fermeSur(anat, copie(anat.repos), i, [plan, { type: 'paume' }], 1.8)
      plieDoigt(anat, p, d, t, ecartementNaturel(anat, i, 0.5))
    })
    // le pouce aussi repose sur la paillasse, à côté de l'index, au lieu de pointer dessous
    if (plan.type === 'plan') {
      const cible = p['index-finger-phalanx-intermediate'].p.clone()
        .add(anat.travers.clone().multiplyScalar(0.03))
        .add(anat.bras.clone().multiplyScalar(0.025))
      cible.sub(plan.normale.clone().multiplyScalar(cible.clone().sub(plan.point).dot(plan.normale) - 0.0095))
      pouceVers(anat, p, cible)
      // le pouce, borné, n'atteint pas toujours sa cible : il ne doit jamais passer sous le plan
      const haut = (q: Record<string, Repos>) => Math.min(...POUCE.slice(1).map((n) => q[n].p.clone().sub(plan.point).dot(plan.normale))) - 0.0115
      const piv = p[POUCE[0]].p.clone()
      for (let it = 0; it < 24 && haut(p) < 0; it++) {
        const dir = p[POUCE[1]].p.clone().sub(piv).normalize()
        const axe = new Vector3().crossVectors(dir, plan.normale).normalize()
        let meilleur: Record<string, Repos> | null = null
        for (const sg of [1, -1]) {
          const e = copie(p)
          const q = new Quaternion().setFromAxisAngle(axe, 0.06 * sg)
          tourne(POUCE.slice(1), e, piv, q); e[POUCE[0]].q.premultiply(q)
          if (!meilleur || haut(e) > haut(meilleur)) meilleur = e
        }
        if (meilleur) Object.assign(p, meilleur)
      }
    }
    applique(os, p)
    posee.current = p
    if (groupe.current) {
      groupe.current.visible = !!decal
      groupe.current.matrixAutoUpdate = false
      groupe.current.matrix.copy(matrice)
      groupe.current.matrixWorldNeedsUpdate = true
    }
  }, [anat, os, matrice])

  return (
    <group ref={groupe as never}>
      <primitive object={racine} />
      <BrasDeMain cote={cote} anat={anat} groupe={groupe} />
    </group>
  )
}
