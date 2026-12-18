import { Suspense, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Pancreas3D } from '@/components/organes/Organes3D'
import { Titres } from '@/components/Parcours3D'
import {
  BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, InstancedMesh, RepeatWrapping, MeshStandardMaterial, Object3D, Euler, Vector3,
  type Group, type Mesh,
} from 'three'
import { Organ3D } from '@/components/Organ3D'
import { isolated, type Organ } from '@/lib/descent'
import { NeuroneRealiste } from '@/components/NeuroneRealiste'
import { AppareilFeminin, TissuFeminin, TISSU_FEMININ, type VarianteFeminin } from './Feminin3D'

/**
 * Les pathologies des autres organes, sur un même canevas :
 * - à gauche, l'organe réel (modèle anatomique) et ses lésions, posées sur sa
 *   surface par lancer de rayons ; il grossit ou s'atrophie selon la maladie ;
 * - à droite, le tissu vivant, animé en permanence, dont le comportement suit
 *   le mécanisme (prolifération, inflammation, dépôts, canaux, fibres, kystes,
 *   alvéoles, sang, tissu végétal infecté).
 * Le stade (0 à 4) vient du curseur de la page. Schémas : les cellules sont
 * grossies et peu nombreuses, les proportions compressées.
 */
export interface Pilote { current: number }
export type ModePatho = 'tumeur' | 'inflammation' | 'neuro' | 'canal' | 'muscle' | 'kystes' | 'alveoles' | 'sang' | 'vegetal' | 'feminin'

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
/** Des stries transversales (bandes A sombres, I claires) : l'aspect d'une fibre musculaire au microscope. */
let stries: CanvasTexture | null = null
function texStries() {
  if (stries) return stries
  const c = document.createElement('canvas'); c.width = 64; c.height = 8
  const g = c.getContext('2d')!
  for (let x = 0; x < 64; x++) { const b = (x % 16) < 9 ? 150 : 232; g.fillStyle = `rgb(${b},${b},${b})`; g.fillRect(x, 0, 1, 8) }
  stries = new CanvasTexture(c); stries.wrapS = stries.wrapT = RepeatWrapping; stries.repeat.set(1, 14)
  return stries
}
const cache = (o: Object3D) => { o.scale.setScalar(0.0001); o.updateMatrix() }

/* ================================================================ organe */

/**
 * Ce que la maladie fait à l'organe entier, en phase avec le tissu :
 * - lésions de surface (nombre, couleur), posées par lancer de rayons ;
 * - teinte : l'organe vire (cirrhose, graisse, pâleur, nécrose) ;
 * - rythme : l'organe vit (cœur qui bat, poumon qui respire, muscle qui se
 *   contracte, cerveau qui décharge, tremblement) et la maladie l'altère ;
 * - zone : une structure profonde vue par transparence (substance noire,
 *   moelle osseuse) dont la couleur suit le stade ;
 * - flétrissement pour les plantes.
 */
export interface Macro {
  lesions?: number
  teinte?: string
  force?: number
  rythme?: 'coeur' | 'respire' | 'contraction' | 'decharge'
  altere?: 'faible' | 'irregulier' | 'crise' | 'fatigue'
  tremble?: boolean
  fletrit?: boolean
  /** taille des lésions (1 : nodules ; moins : taches sur une feuille, un pétale) */
  tailleLesion?: number
  zone?: { pos: [number, number, number][]; taille: number; sain: string; malade: string }
}

export function OrganeLese({ organe, v, couleur, taille, macro = {} }: { organe: Organ; v: Pilote; couleur?: string; taille: (s: number) => number; macro?: Macro }) {
  const tout = useRef<Group>(null)
  const modele = useRef<Group>(null)
  const lesions = useRef<Group>(null)
  const zone = useRef<Group>(null)
  const posees = useRef(false)
  const mats = useRef<MeshStandardMaterial[]>([])
  const teinte = useMemo(() => new Color(macro.teinte ?? '#ffffff'), [macro.teinte])
  const nb = macro.lesions ?? (couleur ? 4 : 0)
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    // le rythme de l'organe, et ce que la maladie en fait
    let sx = 1, sy = 1, sz = 1
    const gr = lisse(0.5, 3.5, s)
    if (macro.rythme === 'coeur') {
      let ph = (t * 1.2) % 1
      if (macro.altere === 'irregulier' && s > 2) ph = (t * 1.2 + (Math.sin(t * 0.7) > 0.6 ? 0.5 * Math.sin(t * 9) : 0)) % 1 // battements en salves
      const amp = macro.altere === 'faible' ? 1 - 0.6 * gr : 1
      const b = 0.06 * amp * (Math.exp(-((ph - 0.08) ** 2) / 0.002) + 0.6 * Math.exp(-((ph - 0.3) ** 2) / 0.004))
      sx = sy = sz = 1 - b
    } else if (macro.rythme === 'respire') {
      const amp = macro.altere === 'faible' ? 1 - 0.7 * gr : 1
      const r = 0.045 * amp * Math.sin(t * 1.6)
      sx = sz = 1 + r; sy = 1 + r * 0.6
    } else if (macro.rythme === 'contraction') {
      // la force baisse avec le stade ; en myasthénie, elle s'épuise au fil des contractions répétées
      const cyc = (t * 1.3) % 4
      const fat = macro.altere === 'fatigue' ? 1 - gr * Math.min(1, cyc / 3.5) : 1 - 0.75 * gr
      const c = 0.07 * fat * Math.max(0, Math.sin(t * 1.3 * Math.PI))
      sy = 1 - c; sx = sz = 1 + c * 0.5
    }
    if (tout.current) {
      const k = taille(s)
      tout.current.scale.set(k * sx, k * sy, k * sz)
      tout.current.rotation.y = t * 0.15
      tout.current.rotation.x = macro.tremble ? Math.sin(t * 28) * 0.012 * gr : 0
      tout.current.rotation.z = macro.fletrit ? -0.55 * lisse(2, 4, s) : 0
    }
    if (!posees.current && modele.current && lesions.current) {
      const cibles: Mesh[] = []
      modele.current.traverse((o) => { if ((o as Mesh).isMesh) cibles.push(o as Mesh) })
      if (cibles.length) {
        modele.current.updateWorldMatrix(true, true) // les parents aussi : au premier rendu leurs matrices ne sont pas encore à jour
        // on prend la main sur les matériaux de l'organe pour pouvoir le teinter
        cibles.forEach((m) => {
          const base = Array.isArray(m.material) ? m.material[0] : m.material
          const clone = (base as MeshStandardMaterial).clone()
          clone.userData.base = clone.color.clone()
          if (macro.zone) { clone.transparent = true; clone.opacity = 0.55 }
          m.material = clone
          mats.current.push(clone)
        })
        // les lésions se posent sur la surface même de l'organe : on tire des sommets de ses plus grosses pièces
        // (le parenchyme, pas un vaisseau), du côté tourné vers nous
        const tailleMax = Math.max(...cibles.map((m) => m.geometry.getAttribute('position').count))
        const points: Vector3[] = []
        const inv = modele.current.matrixWorld.clone().invert()
        cibles.filter((m) => m.geometry.getAttribute('position').count >= tailleMax * 0.15).forEach((m) => {
          const pos = m.geometry.getAttribute('position')
          const pas = Math.max(1, Math.floor(pos.count / 600))
          for (let k = 0; k < pos.count; k += pas) points.push(new Vector3().fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld).applyMatrix4(inv))
        })
        const zMed = points.length ? [...points].sort((a, b) => a.z - b.z)[Math.floor(points.length * 0.45)].z : 0
        const devant = points.filter((q) => q.z >= zMed)
        const pente = new Euler(0.35, 0.3, 0) // celle du bloc de peau
        lesions.current.children.forEach((l, i) => {
          if (i >= nb) { l.visible = false; return }
          if (organe.body) l.position.set((hasard(i, 1) - 0.5) * 1.8, 0.61, (hasard(i, 2) - 0.5) * 1.2).applyEuler(pente) // à la surface de l'épiderme
          else if (devant.length) l.position.copy(devant[Math.floor(hasard(i, 7) * devant.length)])
          else l.visible = false
        })
        posees.current = true
      }
    }
    // la teinte de l'organe suit le stade ; une décharge l'illumine
    const flash = macro.rythme === 'decharge'
      ? (macro.altere === 'crise' && s > 2.5 ? Math.max(0, Math.sin(t * 9)) ** 2 : Math.max(0, Math.sin(t * 2.3)) ** 30 * 0.4)
      : 0
    mats.current.forEach((m) => {
      if (macro.teinte && m.userData.base) m.color.copy(m.userData.base as Color).lerp(teinte, (macro.force ?? 0.5) * gr)
      if (macro.rythme === 'decharge' && m.emissive) { m.emissive.setRGB(1, 0.8, 0.35); m.emissiveIntensity = flash * 0.8 }
    })
    lesions.current?.children.forEach((l, i) => {
      if (i >= nb) return
      const u = lisse(0.3 + (i / Math.max(1, nb)) * 2.2, 1.6 + (i / Math.max(1, nb)) * 2.2, s)
      l.scale.setScalar(Math.max(0.0001, u * (0.13 + 0.14 * hasard(i, 3))) * (macro.tailleLesion ?? 1) * (1 + 0.05 * Math.sin(t * 2 + i)))
    })
    zone.current?.children.forEach((z) => {
      const m = (z as Mesh).material as MeshStandardMaterial
      m.color.set(macro.zone!.sain).lerp(new Color(macro.zone!.malade), gr)
      m.emissive.copy(m.color)
    })
  })
  return (
    <group ref={tout}>
      <group ref={modele}>
        <Suspense fallback={null}>
          {organe.body ? <PeauBloc /> : organe.key === 'pancreas' ? <group scale={0.62} position={[0, -0.2, 0]}><Pancreas3D noms={false} /></group> : organe.kind === 'bacterie' ? <group rotation={[0.8, 0, 0]}><Organ3D {...isolated(organe)} size={3.0} spin={0} /></group> : <Organ3D {...isolated(organe)} size={2.6} spin={0} />}
        </Suspense>
      </group>
      <group ref={lesions} visible={!!couleur && nb > 0}>
        {Array.from({ length: 12 }).map((_, i) => (
          <mesh key={i}><icosahedronGeometry args={[1, 2]} /><meshPhysicalMaterial color={couleur ?? '#ffffff'} roughness={0.55} transparent opacity={0.92} /></mesh>
        ))}
      </group>
      {macro.zone && (
        <group ref={zone}>
          {macro.zone.pos.map((p, i) => <mesh key={i} renderOrder={20} position={p} scale={[macro.zone!.taille, macro.zone!.taille * 0.5, macro.zone!.taille * 0.6]}><sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color={macro.zone!.sain} transparent depthTest={false} emissive={macro.zone!.sain} emissiveIntensity={0.25} /></mesh>)}
        </group>
      )}
    </group>
  )
}

/** La peau n'a pas de modèle isolé : un bloc en coupe (épiderme, derme, hypoderme). */
function PeauBloc() {
  return (
    <group rotation={[0.35, 0.3, 0]}>
      <mesh position={[0, 0.55, 0]}><boxGeometry args={[2.2, 0.12, 1.6]} /><meshStandardMaterial color="#E9C2A6" roughness={0.6} /></mesh>
      <mesh position={[0, 0.1, 0]}><boxGeometry args={[2.2, 0.78, 1.6]} /><meshStandardMaterial color="#E7A99A" roughness={0.7} /></mesh>
      <mesh position={[0, -0.55, 0]}><boxGeometry args={[2.2, 0.55, 1.6]} /><meshStandardMaterial color="#F2DDA8" roughness={0.8} /></mesh>
    </group>
  )
}

/* ============================================================ tissus */

/** Un épithélium posé sur sa membrane basale, avec un capillaire dessous : le décor commun. */
function Epithelium({ refInst, cols = 12, rangs = 4, couleur = '#EBC9B4' }: { refInst: RefObject<InstancedMesh | null>; cols?: number; rangs?: number; couleur?: string }) {
  // les cellules sont des prismes jointifs (vus en coupe, des colonnes), chacune avec son noyau
  const noyaux = useRef<InstancedMesh>(null)
  useFrame(() => { if (refInst.current && noyaux.current) refInst.current.userData.noyaux = noyaux.current })
  return (
    <group>
      <instancedMesh ref={refInst} args={[undefined, undefined, cols * rangs * 6]}>
        <cylinderGeometry args={[1, 1, 1, 6]} /><meshPhysicalMaterial color={couleur} roughness={0.5} sheen={0.4} sheenColor="#FFF3EA" />
      </instancedMesh>
      <instancedMesh ref={noyaux} args={[undefined, undefined, cols * rangs * 6]}>
        <sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#6E4F8A" roughness={0.5} />
      </instancedMesh>
      <mesh position={[0, 0.06, 0]}><boxGeometry args={[2.9, 0.03, 1.1]} /><meshStandardMaterial color="#C98E9A" roughness={0.6} /></mesh>
      <mesh position={[0, -0.75, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.12, 0.12, 1.3, 16, 1, true]} /><meshStandardMaterial color="#B9473B" roughness={0.4} transparent opacity={0.6} /></mesh>
      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={i} position={[-1.3 + i * 0.28, -0.35 - hasard(i) * 0.5, (hasard(i, 1) - 0.5) * 0.8]} rotation={[0, 0, hasard(i, 2) * 3]} scale={[0.14, 0.03, 0.03]}>
          <sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#D9B3A2" />
        </mesh>
      ))}
    </group>
  )
}

/** Place les cellules de l'épithélium ; `couches` empile, `hauteur` étire, `manque(i)` retire. */
function poseEpithelium(m: InstancedMesh, o: Object3D, t: number, cols: number, rangs: number, couches: number, hauteur: number, manque: (i: number, x: number) => boolean) {
  const noy = m.userData.noyaux as InstancedMesh | undefined
  let k = 0
  for (let c = 0; c < 6; c++) for (let r = 0; r < rangs; r++) for (let x = 0; x < cols; x++) {
    const px = -1.3 + (x / (cols - 1)) * 2.6, pz = -0.4 + (r / (rangs - 1)) * 0.8
    if (c < couches && !manque(k, px)) {
      const y = 0.2 + c * 0.22 * hauteur + 0.12 * (hauteur - 1)
      const h = 0.22 * hauteur * (c ? 0.75 : 1)
      o.position.set(px + Math.sin(t * 1.3 + k) * 0.004, y, pz)
      o.scale.set(0.125, h, 0.125)
      o.rotation.set(0, 0, 0)
      o.updateMatrix()
      m.setMatrixAt(k, o.matrix)
      // le noyau, vers la base de la cellule (épithélium polarisé)
      if (noy) { o.position.y = y - h * 0.18; o.scale.set(0.05, 0.05 * Math.min(1.6, hauteur), 0.05); o.updateMatrix(); noy.setMatrixAt(k, o.matrix) }
    } else { cache(o); m.setMatrixAt(k, o.matrix); noy?.setMatrixAt(k, o.matrix) }
    k++
  }
  m.instanceMatrix.needsUpdate = true
  if (noy) noy.instanceMatrix.needsUpdate = true
}

/* ------------------------------------------------------------ tumeur */

function Tumeur({ v, variante, couleur }: { v: Pilote; variante: string; couleur: string }) {
  const epi = useRef<InstancedMesh>(null)
  const clone = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const N = 90
  const sansEpithelium = variante === 'fibrome'
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    if (epi.current && !sansEpithelium) poseEpithelium(epi.current, o, t, 12, 4, variante === 'melanome' || variante === 'basal' ? 3 : 1, 1, () => false)
    const n = Math.round(N * lisse(0.3, 3.2, s))
    const invasion = lisse(2.4, 3.4, s)
    for (let i = 0; i < N; i++) {
      if (i >= n) { cache(o); clone.current?.setMatrixAt(i, o.matrix); continue }
      const a = hasard(i) * Math.PI * 2, rr = Math.sqrt(i / N)
      let x: number, y: number, z: number
      if (variante === 'diffus') {
        // sans E-cadhérine, les cellules ne collent plus : elles s'égaillent une à une dans le stroma
        x = (hasard(i, 1) - 0.5) * 2.4; y = 0.15 - hasard(i, 2) * 0.9 * lisse(1, 3.5, s); z = (hasard(i, 3) - 0.5) * 0.8
      } else if (variante === 'fibrome') {
        // un nodule bien limité de fibres musculaires lisses en tourbillon
        const r = 0.15 + 0.55 * lisse(0.3, 3.5, s) * rr
        x = Math.cos(a) * r; y = -0.2 + Math.sin(a) * r * 0.8; z = (hasard(i, 3) - 0.5) * r
      } else if (variante === 'melanome' && s < 1.8) {
        // phase de croissance horizontale : les mélanocytes s'étalent le long de la couche basale
        x = (hasard(i, 1) - 0.5) * 2 * lisse(0.3, 1.8, s); y = 0.18; z = (hasard(i, 3) - 0.5) * 0.8
      } else {
        const r = 0.1 + 0.5 * rr * lisse(0.3, 3, s)
        const plonge = i % 3 === 0 && invasion > 0 && variante !== 'basal' ? invasion : 0
        x = Math.cos(a) * r; y = 0.35 + Math.abs(Math.sin(a)) * r * 0.6 - plonge * (0.4 + hasard(i, 4) * 0.5); z = (hasard(i, 3) - 0.5) * 0.7
        if (variante === 'basal') y = 0.1 - rr * 0.6 * lisse(0.5, 3, s) // des nids qui bourgeonnent vers le derme
        // métastase : quelques cellules gagnent le capillaire et filent dedans
        if (i % 11 === 0 && s > 3.4 && variante !== 'basal') { x = (hasard(i, 6) - 0.5) * 0.1; y = -0.75; z = -0.6 + ((t * 0.25 + hasard(i, 5)) % 1) * 1.2 }
      }
      const div = (Math.sin(t * 2 + i * 3.1) > 0.97 ? 1.25 : 1) // une cellule de temps en temps se divise
      o.position.set(x + Math.sin(t + i) * 0.01, y, z)
      o.rotation.set(0, 0, variante === 'fibrome' ? a : 0)
      o.scale.set(variante === 'fibrome' ? 0.12 : 0.075 * div, variante === 'fibrome' ? 0.035 : 0.075 * div, 0.075)
      o.updateMatrix()
      clone.current?.setMatrixAt(i, o.matrix)
    }
    if (clone.current) clone.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      {!sansEpithelium && <Epithelium refInst={epi} cols={12} rangs={4} couleur={variante === 'rein' ? '#E9D9C8' : '#EBC9B4'} />}
      {sansEpithelium && (
        <group>
          {Array.from({ length: 16 }).map((_, i) => (
            <mesh key={i} position={[-1.3 + (i % 8) * 0.37, i < 8 ? 0.4 : -0.8, 0]} rotation={[0, 0, 0.2]} scale={[0.18, 0.04, 0.04]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#D79A8C" /></mesh>
          ))}
        </group>
      )}
      <instancedMesh ref={clone} args={[undefined, undefined, N]}>
        <sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={couleur} roughness={0.45} transparent={variante === 'rein'} opacity={variante === 'rein' ? 0.7 : 1} />
      </instancedMesh>
    </group>
  )
}

/* ------------------------------------------------------ inflammation */

function Inflammation({ v, variante, on }: { v: Pilote; variante: string; on: Record<string, boolean> }) {
  const epi = useRef<InstancedMesh>(null)
  const imm = useRef<InstancedMesh>(null)
  const microbes = useRef<InstancedMesh>(null)
  const mucus = useRef<Mesh>(null)
  const squames = useRef<Group>(null)
  const o = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    if (epi.current) {
      const couches = variante === 'psoriasis' ? 1 + Math.round(4 * lisse(0.5, 3.5, s)) : variante === 'peau' ? 3 : 1
      // maladie cœliaque : les villosités s'aplatissent (cellules plus basses) ; Crohn : la barrière se troue ; ulcère : un cratère
      const hauteur = variante === 'coeliaque' ? 1 + 1.6 * (1 - lisse(0.5, 3.5, s)) : 1
      poseEpithelium(epi.current, o, t, 12, 4, couches, hauteur, (i, x) =>
        variante === 'crohn' ? hasard(i, 9) < 0.25 * lisse(1, 3.5, s)
        : variante === 'ulcere' ? Math.abs(x) < 0.9 * lisse(1.5, 3.8, s)
        : false)
    }
    // les cellules immunitaires sortent du capillaire et gagnent le tissu, de plus en plus nombreuses
    const nI = Math.round(70 * lisse(0.3, 3.5, s))
    for (let i = 0; i < 70; i++) {
      if (!imm.current) break
      if (i >= nI) { cache(o); imm.current.setMatrixAt(i, o.matrix); continue }
      const u = (t * 0.12 + hasard(i)) % 1
      const granulome = variante === 'crohn' && s > 3 && i % 3 === 0
      const cible = granulome ? new Vector3(0.6 + Math.cos(i) * 0.15, -0.35 + Math.sin(i) * 0.12, 0.1) : new Vector3((hasard(i, 1) - 0.5) * 2.6, -0.1 - hasard(i, 2) * 0.4, (hasard(i, 3) - 0.5) * 0.8)
      const depart = new Vector3(cible.x * 0.3, -0.75, (hasard(i, 4) - 0.5) * 1.2)
      o.position.copy(depart).lerp(cible, Math.min(1, u * 2))
      o.scale.setScalar(0.05)
      o.updateMatrix(); imm.current.setMatrixAt(i, o.matrix)
    }
    if (imm.current) imm.current.instanceMatrix.needsUpdate = true
    // les microbes : bactéries qui franchissent la barrière (Crohn) ou H. pylori sous le mucus (ulcère)
    for (let i = 0; i < 24; i++) {
      if (!microbes.current) break
      const visible = (variante === 'crohn' && s > 1.2) || (variante === 'ulcere' && !on.eradication)
      if (!visible) { cache(o); microbes.current.setMatrixAt(i, o.matrix); continue }
      const x = (hasard(i) - 0.5) * 2.6 + Math.sin(t * 0.8 + i) * 0.05
      const y = variante === 'crohn' ? 0.55 - ((t * 0.08 + hasard(i, 1)) % 1) * 0.8 * lisse(1.2, 3, s) : 0.42 + hasard(i, 1) * 0.08
      o.position.set(x, y, (hasard(i, 2) - 0.5) * 0.8)
      o.rotation.set(0, 0, t * 2 + i)
      o.scale.set(0.06, 0.018, 0.018)
      o.updateMatrix(); microbes.current.setMatrixAt(i, o.matrix)
    }
    if (microbes.current) microbes.current.instanceMatrix.needsUpdate = true
    if (mucus.current) { mucus.current.visible = variante === 'ulcere'; mucus.current.scale.y = 1 - 0.8 * lisse(0.5, 3, s) }
    if (squames.current) squames.current.children.forEach((q, i) => {
      q.visible = variante === 'psoriasis' && s > 1.5
      q.position.y = 0.3 + (1 + Math.round(4 * lisse(0.5, 3.5, s))) * 0.22 + 0.02 * Math.sin(t + i)
    })
  })
  return (
    <group>
      <Epithelium refInst={epi} couleur={variante === 'psoriasis' ? '#EDC3AF' : '#EBC9B4'} />
      <instancedMesh ref={imm} args={[undefined, undefined, 70]}>
        <sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#6C4FA0" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={microbes} args={[undefined, undefined, 24]}>
        <capsuleGeometry args={[1, 1.5, 4, 8]} /><meshStandardMaterial color="#5E8A3A" />
      </instancedMesh>
      <mesh ref={mucus} position={[0, 0.42, 0]}><boxGeometry args={[2.9, 0.12, 1.1]} /><meshPhysicalMaterial color="#EEF1D8" transparent opacity={0.55} depthWrite={false} /></mesh>
      <group ref={squames}>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} position={[-1.1 + i * 0.32, 1, (hasard(i) - 0.5) * 0.6]} rotation={[0.2, i, 0.1]}><boxGeometry args={[0.28, 0.02, 0.22]} /><meshStandardMaterial color="#F4F1EA" /></mesh>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------ neurones */

function Neuro({ v, variante }: { v: Pilote; variante: string }) {
  const neurones = useRef<Group>(null)
  const depots = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const N = 6
  const places = useMemo(() => Array.from({ length: N }).map((_, i) => new Vector3(-1.3 + (i % 3) * 1.3 + (hasard(i) - 0.5) * 0.3, i < 3 ? 0.55 : -0.35, (hasard(i, 1) - 0.5) * 0.5)), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    neurones.current?.children.forEach((g, i) => {
      // les neurones vulnérables meurent un à un ; l'épilepsie, elle, ne tue pas : elle synchronise
      // tous ne meurent pas : aux premiers symptômes du Parkinson, environ la moitié des neurones pigmentés de la substance noire caudale sont perdus (Fearnley & Lees 1991)
      const rang = [0, -1, 1, 2, -1, 3][i]
      const mort = variante === 'epilepsie' || rang < 0 ? 0 : lisse(1.4 + rang * 0.6, 1.9 + rang * 0.6, s)
      g.scale.setScalar(Math.max(0.0001, 1 - 0.9 * mort))
      const nr = g.children[0] // le groupe du NeuroneRealiste : corps, myéline, boutons, inclusion
      const corps = (nr.children[0] as Mesh).material as MeshStandardMaterial
      // une décharge : en temps normal chacun à son rythme ; en crise, tous ensemble et vite
      const phase = variante === 'epilepsie' ? i * (1 - lisse(1, 3, s)) * 0.7 : i * 0.9
      const vitesse = variante === 'epilepsie' ? 2 + 5 * lisse(1, 3.5, s) : 2
      const flash = Math.max(0, Math.sin(t * vitesse + phase * 3)) ** 8
      corps.emissiveIntensity = flash * (1 - mort) * 0.8
      if (variante === 'parkinson') corps.color.setStyle(mort > 0.3 ? '#A89A90' : '#7E5E50') // neuromélanine, qui disparaît avec le neurone
      const incl = nr.children[3]
      if (incl) { incl.visible = (variante === 'parkinson' && s > 1) || (variante === 'alzheimer' && s > 1.5); incl.scale.setScalar(0.5 + 0.5 * lisse(1, 3, s)) }
    })
    // les plaques amyloïdes, entre les neurones : des amas fibreux qui grossissent
    for (let i = 0; i < 60; i++) {
      if (!depots.current) break
      const p = Math.floor(i / 12)
      const u = variante === 'alzheimer' ? lisse(0.3 + p * 0.4, 2 + p * 0.4, s) : 0
      if (u < 0.01) { cache(o); depots.current.setMatrixAt(i, o.matrix); continue }
      const c = new Vector3(-1.0 + p * 0.5, (hasard(p, 2) - 0.5) * 1.0 + 0.1, 0.25)
      o.position.copy(c).add(new Vector3((hasard(i) - 0.5) * 0.25 * u, (hasard(i, 1) - 0.5) * 0.25 * u, (hasard(i, 3) - 0.5) * 0.2 * u))
      o.rotation.set(i, i * 2, i * 3)
      o.scale.set(0.07 * u, 0.012, 0.012)
      o.updateMatrix(); depots.current.setMatrixAt(i, o.matrix)
    }
    if (depots.current) depots.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <group ref={neurones}>
        {places.map((p, i) => (
          <group key={i} position={p} rotation={[0, i * 0.9, (hasard(i, 4) - 0.5) * 0.3]} scale={0.95}>
            <NeuroneRealiste graine={i + 1} couleur={variante === 'parkinson' ? '#7E5E50' : '#D9C7E0'}>
              {/* corps de Lewy (Parkinson) ou dégénérescence neurofibrillaire (Alzheimer), dans le soma */}
              <mesh position={[0.03, 0.02, 0.06]}><sphereGeometry args={[0.045, 14, 10]} /><meshStandardMaterial color={variante === 'parkinson' ? '#D46A8C' : '#3F3355'} /></mesh>
            </NeuroneRealiste>
          </group>
        ))}
      </group>
      <instancedMesh ref={depots} args={[undefined, undefined, 60]}>
        <cylinderGeometry args={[1, 1, 1, 5]} /><meshStandardMaterial color="#D9B75A" roughness={0.6} />
      </instancedMesh>
    </group>
  )
}

/* ---------------------------------------------------------- canaux */

function Canal({ v, variante, on }: { v: Pilote; variante: string; on: Record<string, boolean> }) {
  const epi = useRef<InstancedMesh>(null)
  const ions = useRef<InstancedMesh>(null)
  const cils = useRef<Group>(null)
  const mucus = useRef<Mesh>(null)
  const cellule = useRef<Mesh>(null)
  const recepteurs = useRef<Group>(null)
  const ach = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const s0 = v.current, t = clock.elapsedTime
    const s = variante === 'mucoviscidose' && on.modulateur ? Math.max(0, s0 - 2.5) : s0
    if (epi.current) poseEpithelium(epi.current, o, t, 12, 4, variante === 'mucoviscidose' ? 1 : 0, 1.6, () => false)
    // le flux d'ions par les canaux diminue avec le stade
    const flux = 1 - 0.85 * lisse(0.5, 3, s)
    for (let i = 0; i < 40; i++) {
      if (!ions.current) break
      const actif = hasard(i) < flux && variante !== 'myasthenie'
      if (!actif) { cache(o); ions.current.setMatrixAt(i, o.matrix); continue }
      const u = (t * 0.5 + hasard(i, 1)) % 1
      const x = -1.2 + (i % 8) * 0.34
      o.position.set(x, variante === 'qt' ? 0.1 + u * 0.6 : 0.3 + u * 0.4, (hasard(i, 2) - 0.5) * 0.6)
      o.scale.setScalar(0.03)
      o.updateMatrix(); ions.current.setMatrixAt(i, o.matrix)
    }
    if (ions.current) ions.current.instanceMatrix.needsUpdate = true
    // les cils battent moins vite quand le mucus s'épaissit
    cils.current?.children.forEach((c, i) => {
      c.visible = variante === 'mucoviscidose'
      c.rotation.z = Math.sin(t * (12 * flux + 1) + i * 0.5) * 0.5 * (0.3 + 0.7 * flux)
    })
    if (mucus.current) { mucus.current.visible = variante === 'mucoviscidose'; mucus.current.scale.y = 0.2 + 2.5 * lisse(0.3, 3.5, s) }
    // syndrome du QT long : la cellule reste dépolarisée plus longtemps à chaque battement
    if (cellule.current) {
      cellule.current.visible = variante === 'qt'
      const periode = 1.2, plateau = 0.3 + 0.45 * lisse(0.5, 3.5, s)
      const phase = (t % periode) / periode
      ;(cellule.current.material as MeshStandardMaterial).emissiveIntensity = phase < plateau ? 0.6 : 0.02
    }
    // myasthénie : des auto-anticorps couvrent les récepteurs de l'acétylcholine
    recepteurs.current?.children.forEach((r, i) => {
      r.visible = variante === 'myasthenie'
      const bloque = hasard(i) < lisse(0.5, 3.5, s)
      ;((r.children[0] as Mesh).material as MeshStandardMaterial).color.set(bloque ? '#8A8F8C' : '#3E8E5A')
      r.children[1].visible = bloque
    })
    for (let i = 0; i < 30; i++) {
      if (!ach.current) break
      if (variante !== 'myasthenie') { cache(o); ach.current.setMatrixAt(i, o.matrix); continue }
      const u = (t * 0.6 + hasard(i)) % 1
      o.position.set((hasard(i, 1) - 0.5) * 1.6, 0.8 - u * 0.6, (hasard(i, 2) - 0.5) * 0.5)
      o.scale.setScalar(0.025)
      o.updateMatrix(); ach.current.setMatrixAt(i, o.matrix)
    }
    if (ach.current) ach.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      {variante === 'mucoviscidose' && <Epithelium refInst={epi} />}
      <group ref={cils}>
        {Array.from({ length: 22 }).map((_, i) => (
          <group key={i} position={[-1.25 + (i % 11) * 0.25, 0.42, i < 11 ? -0.2 : 0.2]}>
            <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.006, 0.008, 0.2, 5]} /><meshStandardMaterial color="#8FB7A0" /></mesh>
          </group>
        ))}
      </group>
      <mesh ref={mucus} position={[0, 0.55, 0]}><boxGeometry args={[2.9, 0.1, 1.1]} /><meshPhysicalMaterial color="#E6E3B5" transparent opacity={0.6} depthWrite={false} /></mesh>
      <mesh ref={cellule} position={[0, -0.2, 0]} scale={[1.4, 0.3, 0.45]}><capsuleGeometry args={[1, 0.6, 8, 20]} /><meshStandardMaterial color="#C96A5A" emissive="#F2C14E" emissiveIntensity={0} roughness={0.5} /></mesh>
      {variante === 'myasthenie' && (
        <group>
          <mesh position={[0, 1.0, 0]} scale={[0.8, 0.3, 0.4]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#D9C7E0" /></mesh>
          <mesh position={[0, -0.25, 0]} scale={[1.6, 0.3, 0.5]}><capsuleGeometry args={[1, 0.5, 8, 16]} /><meshStandardMaterial color="#C96A5A" roughness={0.5} /></mesh>
        </group>
      )}
      <group ref={recepteurs}>
        {Array.from({ length: 12 }).map((_, i) => (
          <group key={i} position={[-0.9 + (i % 6) * 0.36, 0.08, i < 6 ? -0.15 : 0.15]}>
            <mesh><cylinderGeometry args={[0.04, 0.04, 0.12, 10]} /><meshStandardMaterial color="#3E8E5A" /></mesh>
            <mesh position={[0, 0.12, 0]} scale={0.5}><torusGeometry args={[0.1, 0.03, 6, 12]} /><meshStandardMaterial color="#2F6FB5" /></mesh>
          </group>
        ))}
      </group>
      <instancedMesh ref={ions} args={[undefined, undefined, 40]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#4BA36B" /></instancedMesh>
      <instancedMesh ref={ach} args={[undefined, undefined, 30]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#E39C2E" /></instancedMesh>
    </group>
  )
}

/* ------------------------------------------------------------ muscle */

function Muscle({ v, variante }: { v: Pilote; variante: string }) {
  const fibres = useRef<Group>(null)
  const caillot = useRef<Mesh>(null)
  const N = 10
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    fibres.current?.children.forEach((f, i) => {
      const mat = (f as Mesh).material as MeshStandardMaterial
      const contraction = 1 - 0.06 * Math.max(0, Math.sin(t * 2.2))
      let r = 1, rot = 0, couleur = '#C96A5A'
      if (variante === 'duchenne') {
        // sans dystrophine, la fibre se déchire à chaque contraction ; elle est remplacée par de la graisse et de la fibrose
        const mort = lisse(0.5 + (hasard(i) * 3), 1.2 + hasard(i) * 3, s)
        couleur = mort > 0.5 ? (i % 2 ? '#F2DDA8' : '#E9E4DA') : '#C96A5A'
        r = mort > 0.5 ? 0.7 : 1
      } else if (variante === 'hcm') {
        // les cardiomyocytes grossissent et se désorganisent
        r = 1 + 0.5 * lisse(0.5, 3.5, s)
        rot = (hasard(i) - 0.5) * 1.2 * lisse(1, 3.5, s)
      } else if (variante === 'infarctus') {
        const zone = i >= N / 2
        const mort = zone ? lisse(1.2, 2.4, s) : 0
        const cicatrice = zone ? lisse(3, 4, s) : 0
        couleur = cicatrice > 0.5 ? '#ECE6DC' : mort > 0.5 ? '#9C8E88' : '#C96A5A'
      }
      mat.color.set(couleur)
      f.scale.set(contraction, r, r)
      f.rotation.set(0, rot, Math.PI / 2)
    })
    if (caillot.current) { caillot.current.visible = variante === 'infarctus'; caillot.current.scale.setScalar(Math.max(0.0001, lisse(0.3, 1.2, s))) }
  })
  return (
    <group>
      <group ref={fibres}>
        {Array.from({ length: N }).map((_, i) => (
          <mesh key={i} position={[0, -0.8 + (i % 5) * 0.34, i < 5 ? -0.18 : 0.18]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.12, 2.3, 6, 24]} /><meshStandardMaterial color="#C96A5A" roughness={0.5} map={texStries()} />
          </mesh>
        ))}
      </group>
      {/* les noyaux, plaqués sous la membrane de chaque fibre (fibre multinucléée) */}
      <group>
        {Array.from({ length: N * 4 }).map((_, i) => {
          const f = i % N
          return (
            <mesh key={i} position={[-1 + Math.floor(i / N) * 0.66 + hasard(i) * 0.2, -0.8 + (f % 5) * 0.34 + 0.1, (f < 5 ? -0.18 : 0.18) + 0.04]} scale={[0.07, 0.022, 0.03]}>
              <sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#5B3F7A" />
            </mesh>
          )
        })}
      </group>
      {variante === 'infarctus' && (
        <group position={[0, 1.0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.13, 0.13, 2.8, 20, 1, true]} /><meshStandardMaterial color="#B9473B" transparent opacity={0.55} /></mesh>
          <mesh ref={caillot} position={[-0.3, 0, 0]}><sphereGeometry args={[0.12, 16, 12]} /><meshStandardMaterial color="#6E1F1A" /></mesh>
        </group>
      )}
    </group>
  )
}

/* ------------------------------------------------------------ kystes */

function Kystes({ v, variante }: { v: Pilote; variante: string }) {
  const bulles = useRef<Group>(null)
  const fuites = useRef<InstancedMesh>(null)
  const matrice = useRef<Mesh>(null)
  const o = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    bulles.current?.children.forEach((b, i) => {
      if (variante === 'pkd') {
        const u = lisse(0.3 + hasard(i) * 2, 2 + hasard(i) * 2, s)
        b.scale.set(0.12 + 0.35 * u, 0.12 + 0.35 * u, 0.12 + 0.35 * u)
      } else if (variante === 'sopk') {
        // beaucoup de petits follicules arrêtés en couronne, aucun ne domine
        const n = 6 + Math.round(10 * lisse(0.3, 3, s))
        b.visible = i < n
        b.scale.setScalar(0.16 + 0.02 * Math.sin(t + i))
      } else {
        // néphropathie diabétique : le glomérule grossit d'abord (hyperfiltration)
        b.scale.setScalar((0.14 + 0.06 * lisse(0.3, 1.5, s)) * (1 + 0.04 * Math.sin(t * 2 + i)))
      }
    })
    if (matrice.current) { matrice.current.visible = variante === 'diabete'; matrice.current.scale.setScalar(Math.max(0.0001, lisse(1.5, 3.5, s)) * 0.5) }
    for (let i = 0; i < 40; i++) {
      if (!fuites.current) break
      const actif = variante === 'diabete' && hasard(i) < lisse(1.5, 3.5, s)
      if (!actif) { cache(o); fuites.current.setMatrixAt(i, o.matrix); continue }
      const u = (t * 0.3 + hasard(i, 1)) % 1
      o.position.set(0.8 + u * 0.8, -0.2 - u * 0.5 + (hasard(i, 2) - 0.5) * 0.3, (hasard(i, 3) - 0.5) * 0.4)
      o.scale.setScalar(0.025)
      o.updateMatrix(); fuites.current.setMatrixAt(i, o.matrix)
    }
    if (fuites.current) fuites.current.instanceMatrix.needsUpdate = true
  })
  const positions = useMemo(() => Array.from({ length: 16 }).map((_, i) => {
    if (variante === 'sopk') { const a = (i / 16) * Math.PI * 2; return new Vector3(Math.cos(a) * 1.0, Math.sin(a) * 0.75, 0) }
    if (variante === 'diabete') { const a = i * 2.39996, y = 1 - (i / 15) * 2, r = Math.sqrt(1 - y * y); return new Vector3(Math.cos(a) * r * 0.45, y * 0.45, Math.sin(a) * r * 0.45) }
    return new Vector3(-1.2 + (i % 8) * 0.34, i < 8 ? 0.35 : -0.45, (hasard(i) - 0.5) * 0.4)
  }), [variante])
  return (
    <group>
      {variante === 'pkd' && [0.35, -0.45].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 2.8, 12]} /><meshStandardMaterial color="#E7C3A8" /></mesh>
      ))}
      {variante === 'sopk' && <mesh scale={[1.4, 1.05, 0.5]}><sphereGeometry args={[1, 32, 20]} /><meshPhysicalMaterial color="#EFD6CA" transparent opacity={0.35} depthWrite={false} /></mesh>}
      {variante === 'diabete' && <mesh scale={0.85}><sphereGeometry args={[1, 32, 20]} /><meshPhysicalMaterial color="#F1E3D7" transparent opacity={0.25} depthWrite={false} /></mesh>}
      <group ref={bulles}>
        {positions.map((p, i) => (
          <mesh key={i} position={p}>
            {variante === 'diabete' ? <torusGeometry args={[0.6, 0.18, 10, 24]} /> : <sphereGeometry args={[1, 24, 16]} />}
            <meshPhysicalMaterial color={variante === 'diabete' ? '#C0392B' : '#F5EBC8'} roughness={0.25} transparent opacity={variante === 'diabete' ? 0.85 : 0.6} />
          </mesh>
        ))}
      </group>
      <mesh ref={matrice}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#D79AB0" roughness={0.7} transparent opacity={0.6} /></mesh>
      <instancedMesh ref={fuites} args={[undefined, undefined, 40]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#E6C85A" /></instancedMesh>
    </group>
  )
}

/* ---------------------------------------------------------- alvéoles */

function Alveoles({ v, on }: { v: Pilote; on: Record<string, boolean> }) {
  const sacs = useRef<Group>(null)
  const neutro = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const pos = useMemo(() => Array.from({ length: 30 }).map((_, i) => {
    const a = i * 2.39996, y = 1 - (i / 29) * 2, r = Math.sqrt(1 - y * y)
    return new Vector3(Math.cos(a) * r * 1.0, y * 0.9, Math.sin(a) * r * 0.6)
  }), [])
  useFrame(({ clock }) => {
    const s0 = v.current, t = clock.elapsedTime
    const s = on.tabac ? Math.min(4, s0 + 1) : s0
    const respire = 1 + 0.05 * Math.sin(t * 1.2)
    sacs.current?.children.forEach((m, i) => {
      // les cloisons cèdent : une alvéole sur deux disparaît et sa voisine s'agrandit
      const detruite = i % 2 === 1 && hasard(i) < lisse(0.5, 3.5, s)
      m.visible = !detruite
      const gros = i % 2 === 0 && hasard(i + 1) < lisse(0.5, 3.5, s) ? 1.6 : 1
      m.scale.setScalar(0.24 * gros * respire)
    })
    for (let i = 0; i < 30; i++) {
      if (!neutro.current) break
      if (i >= Math.round(30 * lisse(0.3, 3, s))) { cache(o); neutro.current.setMatrixAt(i, o.matrix); continue }
      const p = pos[i % 30]
      o.position.set(p.x * 1.15 + Math.sin(t + i) * 0.05, p.y * 1.15, p.z * 1.15)
      o.scale.setScalar(0.05)
      o.updateMatrix(); neutro.current.setMatrixAt(i, o.matrix)
    }
    if (neutro.current) neutro.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <group ref={sacs}>
        {pos.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[1, 20, 14]} /><meshPhysicalMaterial color="#F1C9C0" roughness={0.3} transparent opacity={0.55} depthWrite={false} />
            {/* les capillaires qui enlacent l'alvéole : c'est là que l'oxygène passe ; ils disparaissent avec la cloison */}
            {[0, 1].map((k) => (
              <mesh key={k} rotation={[k * 1.3 + i, i * 0.7, k]} scale={1.02}><torusGeometry args={[1, 0.04, 6, 28]} /><meshStandardMaterial color="#B23A33" roughness={0.4} /></mesh>
            ))}
          </mesh>
        ))}
      </group>
      <instancedMesh ref={neutro} args={[undefined, undefined, 30]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#6C4FA0" /></instancedMesh>

    </group>
  )
}

/* --------------------------------------------------------------- sang */

function Sang({ v, variante, on }: { v: Pilote; variante: string; on: Record<string, boolean> }) {
  const rouges = useRef<InstancedMesh>(null)
  const blancs = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const NR = 60, NB = 50
  useFrame(({ clock }) => {
    const s0 = v.current, t = clock.elapsedTime
    const s = variante === 'lmc' && on.imatinib ? Math.max(0, s0 - 3) : s0
    const falciformes = variante === 'drepano' ? lisse(0.3, 3.5, s) * (on.hypoxie ? 1 : 0.5) : 0
    for (let i = 0; i < NR; i++) {
      if (!rouges.current) break
      const faucille = hasard(i, 7) < falciformes
      const vitesse = faucille ? 0.03 : 0.12
      const u = (t * vitesse + hasard(i)) % 1
      o.position.set(-1.4 + u * 2.8, (hasard(i, 1) - 0.5) * 0.45, (hasard(i, 2) - 0.5) * 0.45)
      o.rotation.set(t + i, i, faucille ? 0.6 : t * 0.5 + i)
      if (faucille) o.scale.set(0.14, 0.03, 0.05)
      else o.scale.set(0.07, 0.07, 0.025)
      o.updateMatrix(); rouges.current.setMatrixAt(i, o.matrix)
    }
    if (rouges.current) rouges.current.instanceMatrix.needsUpdate = true
    const nB = variante === 'lmc' ? Math.round(4 + (NB - 4) * lisse(0.3, 3.5, s)) : 3
    for (let i = 0; i < NB; i++) {
      if (!blancs.current) break
      if (i >= nB) { cache(o); blancs.current.setMatrixAt(i, o.matrix); continue }
      const u = (t * 0.07 + hasard(i, 3)) % 1
      o.position.set(-1.4 + u * 2.8, (hasard(i, 4) - 0.5) * 0.45, (hasard(i, 5) - 0.5) * 0.45)
      o.scale.setScalar(0.085)
      o.updateMatrix(); blancs.current.setMatrixAt(i, o.matrix)
    }
    if (blancs.current) blancs.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.4, 0.4, 3, 28, 1, true]} /><meshPhysicalMaterial color="#E9B3A8" transparent opacity={0.25} depthWrite={false} side={2} /></mesh>
      <instancedMesh ref={rouges} args={[undefined, undefined, NR]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#C0392B" roughness={0.4} /></instancedMesh>
      <instancedMesh ref={blancs} args={[undefined, undefined, NB]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#8F7FC0" roughness={0.6} /></instancedMesh>
    </group>
  )
}

/* ------------------------------------------------------------ végétal */

function Vegetal({ v, variante, on }: { v: Pilote; variante: string; on: Record<string, boolean> }) {
  const cellules = useRef<Group>(null)
  const pathogene = useRef<InstancedMesh>(null)
  const hyphes = useRef<Group>(null)
  const ver = useRef<Mesh>(null)
  const fructif = useRef<Group>(null)
  const sucoirs = useRef<InstancedMesh>(null)
  const eps = useRef<Mesh>(null)
  const eau = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const COLS = 8, RANGS = 5
  const chemins = useMemo(() => Array.from({ length: 5 }).map((_, k) => new CatmullRomCurve3(
    Array.from({ length: 6 }).map((__, j) => new Vector3(-1.4 + j * 0.56, 0.75 - k * 0.38 + Math.sin(j * 1.7 + k) * 0.12, 0.18)))), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const centre = new Vector3(0, -0.05, 0)
    cellules.current?.children.forEach((c, i) => {
      const mat = (c as Mesh).material as MeshStandardMaterial
      const p = c.userData.base as Vector3
      const d = p.distanceTo(centre)
      let couleur = '#A9CF8E', taille = 1
      if (variante === 'tmv') {
        // le virus gagne de proche en proche ; avec le gène N, les cellules autour du foyer se sacrifient et l'arrêtent
        const front = 0.3 + 2.0 * lisse(0.3, 3.5, s)
        if (on.geneN) { if (d < 0.35) couleur = '#8A6A3A'; else if (d < 0.75 && s > 1) couleur = '#7A5B33' }
        else if (d < front) couleur = hasard(i) < 0.5 ? '#C9DE8F' : '#6E9A4E'
      } else if (variante === 'ralstonia') {
        taille = 1 - 0.3 * lisse(1.5, 3.5, s) // les cellules se flétrissent faute d'eau
        couleur = s > 2.5 ? '#B7BD7A' : '#A9CF8E'
      } else if (variante === 'galle') {
        taille = d < 0.9 ? 1 + 0.6 * lisse(0.5, 3.5, s) : 1
        couleur = d < 0.9 && s > 1 ? '#D7C98E' : '#A9CF8E'
      } else if (variante === 'nematode') {
        // cellules géantes nourricières autour de la tête du ver
        const geante = i % COLS >= 3 && i % COLS <= 4 && Math.floor(i / COLS) >= 1 && Math.floor(i / COLS) <= 3
        taille = geante ? 1 + 0.8 * lisse(0.5, 3, s) : 1
        couleur = geante && s > 0.8 ? '#E7D8A6' : '#C9B98A'
      } else {
        // mildiou, pourriture grise : les cellules envahies brunissent puis meurent
        couleur = d < 2.2 * lisse(0.5, 3.5, s) ? (variante === 'botrytis' ? '#9A8E7E' : '#7E7A4A') : '#A9CF8E'
      }
      mat.color.set(couleur)
      // les cellules géantes du nématode : plusieurs noyaux (mitoses sans division de la cellule)
      const noyaux = c.children.find((x) => x.name === 'noyaux')
      if (noyaux) noyaux.visible = variante === 'nematode' && taille > 1.25
      c.scale.setScalar(taille * (1 + 0.015 * Math.sin(t * 1.5 + i)))
      c.position.copy(p).multiplyScalar(variante === 'galle' ? 1 + 0.25 * lisse(0.5, 3.5, s) * Math.max(0, 1 - d / 1.2) : 1)
    })
    // le pathogène : virions en bâtonnet, ou bactéries qui remplissent le vaisseau
    for (let i = 0; i < 80; i++) {
      if (!pathogene.current) break
      let actif = false
      if (variante === 'tmv') {
        const r = (0.3 + 2.0 * lisse(0.3, 3.5, s)) * (on.geneN ? 0.25 : 1) * Math.sqrt(hasard(i))
        const a = hasard(i, 1) * Math.PI * 2
        // les virions restent dans les cellules : le front gagne la feuille, il n'en sort pas
        o.position.set(Math.max(-1.5, Math.min(1.5, Math.cos(a) * r)), Math.max(-0.85, Math.min(0.95, Math.sin(a) * r * 0.55)), 0.12)
        o.rotation.set(0, 0, a + t)
        o.scale.set(0.05, 0.008, 0.008); actif = true
      } else if (variante === 'ralstonia') {
        actif = hasard(i) < lisse(0.3, 3.5, s)
        o.position.set(-1.4 + ((t * 0.05 + hasard(i, 2)) % 1) * 2.8 * (1 - 0.8 * lisse(2, 3.5, s)), -0.05 + (hasard(i, 3) - 0.5) * 0.16, (hasard(i, 4) - 0.5) * 0.16)
        o.rotation.set(0, 0, t * 2 + i)
        o.scale.set(0.035, 0.012, 0.012)
      } else if (variante === 'galle') {
        actif = i < 20 && s > 0.3
        o.position.set((hasard(i) - 0.5) * 0.8, (hasard(i, 1) - 0.5) * 0.6, 0.3)
        o.rotation.set(0, 0, i)
        o.scale.set(0.025, 0.012, 0.012)
      }
      if (!actif) cache(o); else o.updateMatrix()
      pathogene.current.setMatrixAt(i, o.matrix)
    }
    if (pathogene.current) pathogene.current.instanceMatrix.needsUpdate = true
    // mildiou : des suçoirs (haustoria) poussent depuis les filaments dans les cellules
    for (let i = 0; i < 24; i++) {
      if (!sucoirs.current) break
      const k = i % 5, u = lisse(0.3 + k * 0.4, 2.4 + k * 0.4, s)
      const f = (Math.floor(i / 5) + 0.5) / 5
      if (variante !== 'mildiou' || f > u) { cache(o); sucoirs.current.setMatrixAt(i, o.matrix); continue }
      const pt = chemins[k].getPointAt(f)
      o.position.set(pt.x, pt.y - 0.07, pt.z - 0.08); o.rotation.set(0, 0, 0); o.scale.setScalar(0.035)
      o.updateMatrix(); sucoirs.current.setMatrixAt(i, o.matrix)
    }
    if (sucoirs.current) sucoirs.current.instanceMatrix.needsUpdate = true
    // à la fin, le pathogène ressort et porte ses spores (sporangiophores du mildiou, conidiophores en grappe de Botrytis)
    if (fructif.current) {
      const u = lisse(2.5, 3.6, s)
      fructif.current.visible = (variante === 'mildiou' || variante === 'botrytis') && u > 0.02
      fructif.current.children.forEach((g, k) => { g.scale.setScalar(u); g.rotation.z = Math.sin(t * 0.8 + k) * 0.06 })
    }
    // flétrissement : le polysaccharide bouche le vaisseau, l'eau ralentit puis s'arrête
    if (eps.current) {
      const u = lisse(1.6, 3.4, s)
      eps.current.visible = variante === 'ralstonia' && u > 0.02
      eps.current.scale.set(1, Math.max(0.001, u), 1)
      eps.current.position.x = -1.5 + 1.5 * u
    }
    for (let i = 0; i < 26; i++) {
      if (!eau.current) break
      if (variante !== 'ralstonia') { cache(o); eau.current.setMatrixAt(i, o.matrix); continue }
      const vit = 1 - lisse(2, 3.4, s)
      eau.current.userData.x ??= Array.from({ length: 26 }, (_, k) => k / 26)
      const xs = eau.current.userData.x as number[]
      xs[i] = (xs[i] + 0.004 * vit) % 1
      o.position.set(-1.45 + xs[i] * 2.9, -0.05 + (hasard(i, 5) - 0.5) * 0.12, 0.05 + (hasard(i, 6) - 0.5) * 0.1)
      o.rotation.set(0, 0, 0); o.scale.setScalar(0.022 * (0.4 + 0.6 * vit))
      o.updateMatrix(); eau.current.setMatrixAt(i, o.matrix)
    }
    if (eau.current) eau.current.instanceMatrix.needsUpdate = true
    // les hyphes s'insinuent entre les cellules, puis sortent porter leurs spores
    hyphes.current?.children.forEach((h, k) => {
      const u = lisse(0.3 + k * 0.4, 2.4 + k * 0.4, s)
      h.visible = (variante === 'mildiou' || variante === 'botrytis') && u > 0.02
      h.scale.set(u, 1, 1)
    })
    if (ver.current) { ver.current.visible = variante === 'nematode'; ver.current.rotation.z = Math.sin(t * 1.5) * 0.05 }
  })
  const cases = useMemo(() => {
    const out: Vector3[] = []
    for (let r = 0; r < RANGS; r++) for (let c = 0; c < COLS; c++) out.push(new Vector3(-1.4 + c * 0.4, 0.8 - r * 0.4, 0))
    return out
  }, [])
  return (
    <group>
      <group ref={cellules}>
        {cases.map((p, i) => (
          <mesh key={i} position={p} userData={{ base: p.clone() }}>
            <boxGeometry args={[0.37, 0.37, 0.3]} /><meshPhysicalMaterial color="#A9CF8E" roughness={0.4} transparent opacity={0.55} depthWrite={false} />
            {/* la paroi pecto-cellulosique, la grande vacuole, les chloroplastes plaqués contre les bords */}
            <lineSegments><edgesGeometry args={[new BoxGeometry(0.38, 0.38, 0.31)]} /><lineBasicMaterial color="#5E7F3A" /></lineSegments>
            <mesh scale={[0.13, 0.13, 0.1]}><sphereGeometry args={[1, 14, 10]} /><meshPhysicalMaterial color="#EEF3E2" transparent opacity={0.35} depthWrite={false} /></mesh>
            {[0, 1, 2, 3, 4].map((k) => {
              const a = (k / 5) * Math.PI * 2 + i
              return <mesh key={k} position={[Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.08]} rotation={[0, 0, a]} scale={[0.035, 0.018, 0.018]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#3E7D32" /></mesh>
            })}
            <group name="noyaux" visible={false}>
              {[0, 1, 2, 3, 4, 5].map((k) => <mesh key={k} position={[Math.cos(k * 1.05) * 0.07, Math.sin(k * 1.05) * 0.07, 0.1]}><sphereGeometry args={[0.028, 10, 8]} /><meshStandardMaterial color="#6E4F9A" /></mesh>)}
            </group>
          </mesh>
        ))}
      </group>
      {variante === 'ralstonia' && <mesh position={[0, -0.05, 0.05]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.1, 0.1, 3, 16, 1, true]} /><meshStandardMaterial color="#C9B98A" transparent opacity={0.6} /></mesh>}
      <instancedMesh ref={pathogene} args={[undefined, undefined, 80]}><capsuleGeometry args={[1, 2, 4, 8]} /><meshStandardMaterial color={variante === 'tmv' ? '#3F7A3A' : '#B98A4A'} /></instancedMesh>
      <group ref={hyphes}>
        {chemins.map((c, k) => (
          <group key={k} position={[-1.4, 0, 0]}>
            <mesh position={[1.4, 0, 0]}><tubeGeometry args={[c, 60, 0.02, 6, false]} /><meshStandardMaterial color={variante === 'botrytis' ? '#8E8A84' : '#E9E4D6'} /></mesh>
          </group>
        ))}
      </group>
      {/* virus de la mosaïque : il passe par les plasmodesmes, ces canaux qui traversent les parois voisines */}
      {variante === 'tmv' && cases.map((p, i) => (i % COLS < COLS - 1 ? (
        <mesh key={'pd' + i} position={[p.x + 0.2, p.y, 0.02]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, 0.08, 8]} /><meshStandardMaterial color="#2F5E2A" /></mesh>
      ) : null))}
      <instancedMesh ref={sucoirs} args={[undefined, undefined, 24]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#D9D1BC" /></instancedMesh>
      <mesh ref={eps} position={[-1.5, -0.05, 0.05]} rotation={[0, 0, Math.PI / 2]} visible={false}><cylinderGeometry args={[0.085, 0.085, 3, 14]} /><meshStandardMaterial color="#E3C96A" transparent opacity={0.9} /></mesh>
      <instancedMesh ref={eau} args={[undefined, undefined, 26]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#5FA8E0" /></instancedMesh>
      <group ref={fructif} visible={false}>
        {[-1.0, -0.3, 0.4, 1.0].map((x, k) => (
          <group key={k} position={[x, 1.02, 0.1]}>
            <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.012, 0.015, 0.44, 6]} /><meshStandardMaterial color={variante === 'botrytis' ? '#8E8A84' : '#E9E4D6'} /></mesh>
            {variante === 'botrytis'
              ? [0, 1, 2, 3, 4, 5, 6, 7, 8].map((j) => <mesh key={j} position={[Math.cos(j * 2.4) * 0.07 * (j % 3 + 1) / 2, 0.46 + (j % 3) * 0.04, Math.sin(j * 2.4) * 0.05]}><sphereGeometry args={[0.03, 8, 6]} /><meshStandardMaterial color="#6F6A63" /></mesh>)
              : [-1, 1].map((sg) => (
                <group key={sg} position={[0, 0.3, 0]} rotation={[0, 0, sg * 0.7]}>
                  <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.009, 0.009, 0.2, 6]} /><meshStandardMaterial color="#E9E4D6" /></mesh>
                  <mesh position={[0, 0.23, 0]} scale={[0.035, 0.055, 0.035]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#CFC3A0" /></mesh>
                </group>
              ))}
          </group>
        ))}
      </group>
      <mesh ref={ver} position={[-0.2, -0.05, 0.25]} rotation={[0, 0, 0]} scale={[1.6, 0.08, 0.08]}><capsuleGeometry args={[0.5, 1, 6, 16]} /><meshStandardMaterial color="#F3EAD7" /></mesh>
    </group>
  )
}

/* ================================================================ scène */

/** Ce que montre la vue « tissu », quand ce n'est pas évident (plantes surtout). */
const TISSU_VU: Record<string, string> = {
  mildiou: 'Le mésophylle de la feuille',
  tmv: 'Cellules de la feuille et plasmodesmes',
  ralstonia: 'Un vaisseau du xylème dans la tige',
  galle: 'Cellules du collet',
  nematode: 'Le cylindre central de la racine',
  botrytis: 'Les cellules d’un pétale',
}

/** Le tissu seul, pour les gabarits en bandes. */
export function TissuPatho({ v, mode, variante, on, lesion }: { v: Pilote; mode: ModePatho; variante: string; on: Record<string, boolean>; lesion?: string }) {
  const couleurClone = useMemo(() => new Color(lesion ?? '#B4472F').getStyle(), [lesion])
  return (
    <>
      {mode === 'tumeur' && <Tumeur v={v} variante={variante} couleur={couleurClone} />}
      {mode === 'inflammation' && <Inflammation v={v} variante={variante} on={on} />}
      {mode === 'neuro' && <Neuro v={v} variante={variante} />}
      {mode === 'canal' && <Canal v={v} variante={variante} on={on} />}
      {mode === 'muscle' && <Muscle v={v} variante={variante} />}
      {mode === 'kystes' && <Kystes v={v} variante={variante} />}
      {mode === 'alveoles' && <Alveoles v={v} on={on} />}
      {mode === 'sang' && <Sang v={v} variante={variante} on={on} />}
    </>
  )
}

export function PathoScene({ organe, v, mode, variante, on, lesion, taille, macro }:
  { organe: Organ; v: Pilote; mode: ModePatho; variante: string; on: Record<string, boolean>; lesion?: string; taille?: (s: number) => number; macro?: Macro }) {
  const couleurClone = useMemo(() => new Color(lesion ?? '#B4472F').getStyle(), [lesion])
  return (
    <group position={[0.1, 0.1, 0]}>
      <group position={[-2.3, 0.1, 0]}>
        {mode === 'feminin'
          ? <group scale={0.95}><AppareilFeminin v={v} variante={variante as VarianteFeminin} /></group>
          : <OrganeLese organe={organe} v={v} couleur={lesion} taille={taille ?? (() => 1)} macro={macro} />}
      </group>
      <group position={[1.9, 0, 0]} rotation={[0.25, -0.35, 0]}>
        {mode === 'tumeur' && <Tumeur v={v} variante={variante} couleur={couleurClone} />}
        {mode === 'inflammation' && <Inflammation v={v} variante={variante} on={on} />}
        {mode === 'neuro' && <Neuro v={v} variante={variante} />}
        {mode === 'canal' && <Canal v={v} variante={variante} on={on} />}
        {mode === 'muscle' && <Muscle v={v} variante={variante} />}
        {mode === 'kystes' && <Kystes v={v} variante={variante} />}
        {mode === 'alveoles' && <Alveoles v={v} on={on} />}
        {mode === 'sang' && <Sang v={v} variante={variante} on={on} />}
        {mode === 'vegetal' && <Vegetal v={v} variante={variante} on={on} />}
        {mode === 'feminin' && <TissuFeminin v={v} variante={variante as VarianteFeminin} />}
      </group>
      {/* deux échelles côte à côte : on dit laquelle est laquelle */}
      <Titres items={[
        { pos: [-2.3, -1.75, 0], titre: mode === 'feminin' ? 'Utérus, trompes, ovaires' : organe.name, sous: mode === 'feminin' ? 'utérus ouvert en coupe frontale' : 'l’organe entier' },
        { pos: [1.9, -1.75, 0], titre: (mode === 'feminin' ? TISSU_FEMININ[variante as VarianteFeminin] : TISSU_VU[variante]) ?? 'Le tissu', sous: 'cellules grossies, même moment' },
      ]} />
    </group>
  )
}
