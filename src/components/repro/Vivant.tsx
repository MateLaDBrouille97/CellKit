import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Titres } from '@/components/Parcours3D'
import {
  BufferAttribute, Color, CylinderGeometry, DoubleSide, InstancedMesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Vector3,
  type Group, type Mesh,
} from 'three'

/**
 * Les scènes « vivantes » de la reproduction : tout bouge en permanence, même
 * curseur arrêté. Le curseur fait avancer l'histoire ; l'horloge fait vivre
 * les cellules (flagelles qui battent, cytoplasme qui circule, cellules qui
 * respirent, embryon qui pulse). Schémas : proportions compressées.
 */
export interface Pilote { current: number }
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const fibo = (i: number, n: number) => { const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r) }

/* ================================================================ flagelle */

/**
 * Un flagelle qui ondule : un cylindre fin, courbé à chaque image par une onde
 * qui part de la base et grandit vers la pointe. `ampli` (0 à 1) dit s'il bat.
 */
function Flagelle({ longueur = 0.75, rayon = 0.012, phase = 0, ampli, couleur = '#8C9AAE' }:
  { longueur?: number; rayon?: number; phase?: number; ampli: { current: number }; couleur?: string }) {
  const geo = useMemo(() => {
    const g = new CylinderGeometry(rayon * 0.35, rayon, longueur, 6, 28, false)
    g.rotateX(Math.PI / 2)
    g.translate(0, 0, -longueur / 2)
    return g
  }, [longueur, rayon])
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const pos = geo.attributes.position as BufferAttribute
    const A = 0.11 * ampli.current
    for (let i = 0; i < pos.count; i++) {
      const z = base[i * 3 + 2]
      const s = -z / longueur
      const onde = Math.sin(Math.PI * 2 * 1.4 * s - t * 16 + phase)
      pos.setXYZ(i, base[i * 3] + A * Math.pow(s, 1.1) * onde, base[i * 3 + 1] + A * 0.35 * Math.pow(s, 1.1) * Math.cos(Math.PI * 2 * 1.4 * s - t * 16 + phase), z)
    }
    pos.needsUpdate = true
  })
  return <mesh geometry={geo}><meshStandardMaterial color={couleur} roughness={0.5} /></mesh>
}

/**
 * Un spermatozoïde à l'échelle de l'ovocyte (Ø ≈ 120 µm ↔ 1,9 unité) : tête ovale aplatie
 * (≈ 5 × 3 µm, manuel OMS 2021), acrosome sur sa moitié avant, pièce intermédiaire gainée de
 * mitochondries (≈ 4 µm), flagelle d'environ 45 µm. La tête regarde vers +Z.
 */
function Spermatozoide({ ampli, acrosome, phase, gagnant }: { ampli: { current: number }; acrosome: { current: number }; phase: number; gagnant: boolean }) {
  const cap = useRef<Mesh>(null)
  useFrame(() => { if (cap.current) cap.current.visible = acrosome.current > 0.5 })
  return (
    <group>
      {/* tête : un ovale plat, comme une palette */}
      <mesh scale={[0.026, 0.011, 0.04]}><sphereGeometry args={[1, 18, 12]} /><meshPhysicalMaterial color={gagnant ? '#3A6FB0' : '#7B8CA6'} roughness={0.35} clearcoat={0.4} /></mesh>
      {/* acrosome : coiffe sur la moitié avant de la tête */}
      <mesh ref={cap} position={[0, 0, 0.008]} rotation={[Math.PI / 2, 0, 0]} scale={[0.028, 0.036, 0.013]}><sphereGeometry args={[1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#E6C85A" transparent opacity={0.85} /></mesh>
      {/* pièce intermédiaire : la gaine de mitochondries, un peu plus épaisse que la queue */}
      <mesh position={[0, 0, -0.072]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.0075, 0.0065, 0.064, 8]} /><meshStandardMaterial color="#5F6F86" /></mesh>
      <group position={[0, 0, -0.104]}><Flagelle longueur={0.7} rayon={0.0055} ampli={ampli} phase={phase} couleur={gagnant ? '#6C8DBE' : '#9AA6B8'} /></group>
    </group>
  )
}

/* ============================================================ fécondation */

// des spermatozoïdes arrivent de partout autour de l'ovocyte : tourner la maquette le montre
const NS = 40

export function SceneFecondationVivante({ v }: { v: Pilote }) {
  const spermes = useRef<Group>(null)
  const zone = useRef<Mesh>(null)
  const corona = useRef<InstancedMesh>(null)
  const granules = useRef<InstancedMesh>(null)
  const cyto = useRef<InstancedMesh>(null)
  const pb2 = useRef<Mesh>(null)
  const pro = useRef<Group>(null)
  const dirs = useMemo(() => {
    // le gagnant arrive face à nous ; les autres sont répartis sur toute la sphère (spirale de Fibonacci)
    const gagnant = new Vector3(0.35, 0.3, 0.89).normalize()
    const autres = Array.from({ length: NS + 4 }).map((_, i) => fibo(i, NS + 4).clone().normalize())
      .filter((d) => d.angleTo(gagnant) > 0.35).slice(0, NS - 1)
    return [gagnant, ...autres]
  }, [])
  const lateraux = useMemo(() => dirs.map((d) => new Vector3().crossVectors(d, new Vector3(0, 1, 0.2)).normalize()), [dirs])
  const ampli = useMemo(() => dirs.map(() => ({ current: 1 })), [dirs])
  const acro = useMemo(() => dirs.map(() => ({ current: 1 })), [dirs])
  const o = useMemo(() => new Object3D(), [])
  const coronaDirs = useMemo(() => Array.from({ length: 90 }).map((_, i) => fibo(i, 90)), [])
  const granDirs = useMemo(() => Array.from({ length: 70 }).map((_, i) => fibo(i, 70)), [])
  const entree = dirs[0]

  useFrame(({ clock }) => {
    const p = v.current
    const t = clock.elapsedTime
    const arrivee = lisse(0, 0.35, p)
    const blocage = lisse(0.8, 1, p)
    spermes.current?.children.forEach((s, i) => {
      const d = dirs[i]
      let dist: number
      if (i === 0) {
        // le gagnant : corona, réaction acrosomique, zone, membrane, puis il entre
        dist = 1.62 + (1 - arrivee) * 1.5 - 0.67 * lisse(0.35, 0.65, p) - 0.25 * lisse(0.66, 0.74, p)
        acro[i].current = p < 0.42 ? 1 : 0
        ampli[i].current = 1 - lisse(0.64, 0.72, p)
        s.scale.setScalar(1 - lisse(0.7, 0.78, p))
        s.visible = p < 0.78
      } else {
        // les autres poussent contre la zone, puis s'épuisent et dérivent quand elle durcit
        dist = 1.62 + (1 - arrivee) * (1.6 + (i % 3) * 0.35) + 0.04 * Math.sin(t * 7 + i) * arrivee + blocage * (0.25 + 0.4 * hasard(i))
        ampli[i].current = 1 - 0.75 * blocage
        acro[i].current = 1
      }
      const tisse = 0.18 * Math.sin(t * 2.6 + i * 1.7) * (1 - 0.7 * arrivee)
      s.position.copy(d).multiplyScalar(dist).addScaledVector(lateraux[i], tisse)
      s.lookAt(0, 0, 0)
      s.rotateZ(t * 5 + i) // le spermatozoïde tourne sur lui-même en nageant
    })
    // la zone durcit après la fusion (réaction de zone)
    if (zone.current) {
      const dur = lisse(0.68, 0.8, p)
      ;(zone.current.material as MeshPhysicalMaterial).color.setRGB(0.9 - 0.12 * dur, 0.88 - 0.1 * dur, 0.95 - 0.3 * dur)
      ;(zone.current.material as MeshPhysicalMaterial).opacity = 0.3 + 0.15 * dur
    }
    // la corona : ses cellules respirent et se dispersent pendant la traversée
    const c = corona.current
    if (c) {
      coronaDirs.forEach((dd, i) => {
        const r = 1.45 + 0.3 * lisse(0.2, 0.7, p) * hasard(i, 2) + 0.025 * Math.sin(t * 1.3 + i)
        o.position.copy(dd).multiplyScalar(r)
        o.scale.setScalar(0.1 * (0.85 + 0.3 * hasard(i)) * (1 + 0.05 * Math.sin(t * 2 + i)))
        o.updateMatrix(); c.setMatrixAt(i, o.matrix)
      })
      c.instanceMatrix.needsUpdate = true
    }
    // les granules corticaux : une vague qui part du point d'entrée
    const g = granules.current
    if (g) {
      granDirs.forEach((dd, i) => {
        const angle = Math.acos(Math.min(1, Math.max(-1, dd.dot(entree))))
        const depart = 0.67 + 0.1 * (angle / Math.PI)
        const u = lisse(depart, depart + 0.06, p)
        o.position.copy(dd).multiplyScalar(0.88 + 0.22 * u)
        o.scale.setScalar(0.035 * (1 - u))
        o.updateMatrix(); g.setMatrixAt(i, o.matrix)
      })
      g.instanceMatrix.needsUpdate = true
    }
    // le cytoplasme circule lentement
    const cy = cyto.current
    if (cy) {
      for (let i = 0; i < 120; i++) {
        const a = hasard(i) * Math.PI * 2 + t * (0.08 + 0.1 * hasard(i, 1))
        const r = 0.15 + 0.65 * hasard(i, 2)
        o.position.set(Math.cos(a) * r, (hasard(i, 3) - 0.5) * 1.3 * Math.sqrt(1 - r * r * 0.9), Math.sin(a) * r)
        o.scale.setScalar(0.018 + 0.015 * hasard(i, 4))
        o.updateMatrix(); cy.setMatrixAt(i, o.matrix)
      }
      cy.instanceMatrix.needsUpdate = true
    }
    // second globule polaire : la méiose II s'achève
    if (pb2.current) {
      const u = lisse(0.74, 0.86, p)
      pb2.current.visible = u > 0.01
      pb2.current.position.set(0.25, 0.95 + 0.1 * u, 0.2).normalize().multiplyScalar(0.92 + 0.15 * u)
      pb2.current.scale.setScalar(u)
    }
    // les pronucléi apparaissent, se rapprochent, et tournent l'un autour de l'autre
    if (pro.current) {
      const u = lisse(0.8, 0.98, p)
      pro.current.visible = p > 0.78
      const f = pro.current.children[0], m = pro.current.children[1]
      f.position.set(0.15, 0.55, 0.2).multiplyScalar(1 - u).add(new Vector3(-0.17 * u, 0, 0))
      m.position.copy(entree).multiplyScalar(0.6 * (1 - u)).add(new Vector3(0.17 * u, 0, 0))
      pro.current.rotation.y = u * t * 0.3
      const s = lisse(0.78, 0.84, p) * (1 + 0.03 * Math.sin(t * 2))
      f.scale.setScalar(s); m.scale.setScalar(s)
    }
  })

  return (
    <group position={[0, 0.5, 0]}>
      {/* l'ovocyte : membrane, cytoplasme qui circule */}
      <mesh><sphereGeometry args={[0.95, 56, 40]} /><meshPhysicalMaterial color="#F6E8D8" roughness={0.45} transparent opacity={0.45} depthWrite={false} /></mesh>
      <instancedMesh ref={cyto} args={[undefined, undefined, 120]}>
        <sphereGeometry args={[1, 6, 4]} /><meshStandardMaterial color="#D9B98F" />
      </instancedMesh>
      <instancedMesh ref={granules} args={[undefined, undefined, 70]}>
        <sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#B98AD6" emissive="#B98AD6" emissiveIntensity={0.25} />
      </instancedMesh>
      {/* la zone pellucide et le premier globule polaire, dans l'espace entre les deux */}
      <mesh ref={zone}><sphereGeometry args={[1.18, 56, 40]} /><meshPhysicalMaterial color="#E6E0F2" roughness={0.2} transparent opacity={0.3} depthWrite={false} side={DoubleSide} /></mesh>
      <mesh position={new Vector3(-0.5, 0.85, 0.3).normalize().multiplyScalar(1.06)}><sphereGeometry args={[0.1, 16, 12]} /><meshPhysicalMaterial color="#F1DCC8" roughness={0.4} /></mesh>
      <mesh ref={pb2} visible={false}><sphereGeometry args={[0.1, 16, 12]} /><meshPhysicalMaterial color="#F1DCC8" roughness={0.4} /></mesh>
      {/* la corona radiata */}
      <instancedMesh ref={corona} args={[undefined, undefined, 90]}>
        <sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#E8C9A8" roughness={0.7} transparent opacity={0.7} />
      </instancedMesh>
      <group ref={spermes}>
        {dirs.map((_, i) => <group key={i}><Spermatozoide ampli={ampli[i]} acrosome={acro[i]} phase={i * 1.3} gagnant={i === 0} /></group>)}
      </group>
      {/* les pronucléi : maternel (rose) et paternel (bleu) */}
      <group ref={pro} visible={false}>
        <group><mesh><sphereGeometry args={[0.17, 28, 18]} /><meshPhysicalMaterial color="#D46A8C" roughness={0.35} transparent opacity={0.85} /></mesh><mesh position={[0.04, 0.03, 0.08]}><sphereGeometry args={[0.04, 10, 8]} /><meshStandardMaterial color="#8E2E52" /></mesh></group>
        <group><mesh><sphereGeometry args={[0.17, 28, 18]} /><meshPhysicalMaterial color="#3A6FB0" roughness={0.35} transparent opacity={0.85} /></mesh><mesh position={[-0.04, 0.02, 0.08]}><sphereGeometry args={[0.04, 10, 8]} /><meshStandardMaterial color="#1E3F6E" /></mesh></group>
      </group>
    </group>
  )
}

/* ================================================== premières divisions */

type Cel = { p: Vector3; r: number; masse?: boolean }
function config(etape: number): Cel[] {
  const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
  if (etape === 0) return [{ p: V(0, 0, 0), r: 0.9 }]
  if (etape === 1) return [{ p: V(-0.45, 0, 0), r: 0.62 }, { p: V(0.45, 0, 0), r: 0.62 }]
  if (etape === 2) return [V(-0.42, 0.36, 0), V(-0.42, -0.36, 0), V(0.42, 0, 0.38), V(0.42, 0, -0.38)].map((p) => ({ p, r: 0.5 }))
  if (etape === 3) {
    const out: Cel[] = []
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) out.push({ p: V(x * 0.36, y * 0.36, z * 0.36), r: 0.4 })
    return out
  }
  if (etape === 4) return Array.from({ length: 20 }).map((_, i) => ({ p: fibo(i, 20).multiplyScalar(0.6), r: 0.27 }))
  const out: Cel[] = Array.from({ length: 46 }).map((_, i) => ({ p: fibo(i, 46).multiplyScalar(0.9), r: 0.2 }))
  for (let i = 0; i < 9; i++) out.push({ p: fibo(i, 30).multiplyScalar(0.32).add(V(0, 0.45, 0)), r: 0.19, masse: true })
  return out
}
const BORNES = [1, 1.5, 2.5, 3.5, 4.5] // début de chaque étape suivante
const CONFIGS = [0, 1, 2, 3, 4, 5].map(config)
/** Pour chaque cellule de l'étape k+1, sa mère dans l'étape k (la plus proche, deux filles au plus avant la morula). */
const MERES = CONFIGS.slice(1).map((filles, k) => {
  const meres = CONFIGS[k]
  const prises = meres.map(() => 0)
  return filles.map((f) => {
    let best = 0, bd = Infinity
    meres.forEach((m, mi) => {
      const d = m.p.distanceTo(f.p)
      if (d < bd && (k >= 3 || prises[mi] < 2)) { bd = d; best = mi }
    })
    prises[best]++
    return best
  })
})

export function SceneDivisionsVivante({ v }: { v: Pilote }) {
  const embryon = useRef<Group>(null)
  const groupe = useRef<Group>(null)
  const zone = useRef<Mesh>(null)
  const cavite = useRef<Mesh>(null)
  const globules = useRef<Group>(null)
  const tmp = useMemo(() => new Vector3(), [])
  useFrame(({ clock }) => {
    const j = v.current
    const t = clock.elapsedTime
    // étape courante, et avancement de la division qui y mène (sur 0,3 jour avant la borne)
    let k = 0
    while (k < BORNES.length && j >= BORNES[k]) k++
    const prochaine = k < BORNES.length ? BORNES[k] : Infinity
    const u = lisse(prochaine - 0.3, prochaine, j) // 0 : étape k ; 1 : étape k+1
    const cible = u > 0 && k < 5 ? CONFIGS[k + 1] : CONFIGS[k]
    const meres = u > 0 && k < 5 ? MERES[k] : null
    const allume = lisse(2.2, 3.2, j)
    const pulse = j > 4.5 ? 1 + 0.05 * Math.sin(t * 0.9) : 1 // le blastocyste se gonfle et se relâche
    groupe.current?.children.forEach((m, i) => {
      const c = cible[i]
      m.visible = !!c
      if (!c) return
      const mere = meres ? CONFIGS[k][meres[i]] : null
      if (mere) {
        // la division : les deux filles partent du centre de la mère et s'écartent, puis s'arrondissent
        tmp.copy(mere.p).lerp(c.p, u)
        m.position.copy(tmp)
        const r = mere.r * (0.79 + (c.r / mere.r - 0.79) * u)
        const etire = 1 + 0.25 * Math.sin(u * Math.PI)
        m.scale.set(r / Math.sqrt(etire), r / Math.sqrt(etire), r * etire)
        m.lookAt(mere.p.clone().add(c.p.clone().sub(mere.p).multiplyScalar(2)))
      } else {
        m.position.copy(c.p).multiplyScalar(c.masse ? 1 : pulse)
        m.scale.setScalar(c.r * (1 + 0.03 * Math.sin(t * 1.6 + i)))
      }
      const mat = (m as Mesh).material as MeshPhysicalMaterial
      if (c.masse) mat.color.setStyle('#D88F78')
      else mat.color.setRGB(0.95, 0.9 - 0.12 * allume, 0.84 - 0.2 * allume)
    })
    if (cavite.current) {
      const a = lisse(4.4, 5, j)
      cavite.current.visible = a > 0.02
      cavite.current.scale.setScalar(0.8 * a * pulse)
    }
    // l'éclosion : la zone s'amincit, l'embryon sort par une brèche
    const ecl = lisse(5.3, 6, j)
    if (zone.current) {
      zone.current.visible = j < 6
      ;(zone.current.material as MeshPhysicalMaterial).opacity = 0.3 * (1 - 0.6 * ecl)
    }
    // les deux globules polaires restent dans l'espace sous la zone pendant les premières divisions, puis dégénèrent
    if (globules.current) {
      const g = 1 - lisse(3.6, 4.4, j)
      globules.current.visible = g > 0.02
      globules.current.children.forEach((m) => m.scale.setScalar(0.085 * g))
    }
    if (embryon.current) {
      embryon.current.position.x = ecl * 1.4
      embryon.current.rotation.y = t * 0.12
      embryon.current.rotation.x = Math.sin(t * 0.2) * 0.15
    }
  })
  // ce que montre la scène au jour j : on nomme ce qui est là (le composant se redessine quand le jour change)
  const j = v.current
  const ecl = lisse(5.3, 6, j) * 1.4
  const titres: { pos: [number, number, number]; titre: string; sous?: string }[] = []
  if (j < 6) titres.push({ pos: [-1.45, -0.45, 0], titre: 'Zone pellucide', sous: 'la coque de l’ovocyte, encore là' })
  if (j < 1) titres.push({ pos: [0, -1.05, 0.4], titre: 'Zygote : une seule cellule', sous: 'génome de la mère et du père réunis' })
  else if (j < 3.5) titres.push({ pos: [0, -1.05, 0.4], titre: 'Blastomères', sous: 'les cellules se divisent sans grandir : chacune rapetisse' })
  else if (j < 4.5) titres.push({ pos: [0, -1.05, 0.4], titre: 'Morula', sous: 'les cellules se serrent (compaction)' })
  else {
    titres.push({ pos: [ecl, 0.95, 0.2], titre: 'Masse cellulaire interne', sous: 'deviendra l’embryon' })
    titres.push({ pos: [ecl + 1.05, -0.45, 0.2], titre: 'Trophectoderme', sous: 'deviendra le placenta' })
    titres.push({ pos: [ecl - 0.1, -0.25, 0.7], titre: 'Blastocœle', sous: 'la cavité remplie de liquide' })
  }
  if (j < 3.6) titres.push({ pos: [0.8, 1.25, 0.35], titre: 'Globules polaires', sous: 'restes des deux divisions de la méiose' })
  if (j >= 5.3 && j < 6) titres.push({ pos: [0.9, -1.35, 0], titre: 'Éclosion', sous: 'il sort par une brèche de la zone' })
  return (
    <group position={[-0.3, 0.5, 0]}>
      <group ref={globules}>
        <mesh position={new Vector3(0.45, 0.85, 0.3).normalize().multiplyScalar(1.1)}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#F1DCC8" roughness={0.4} /></mesh>
        <mesh position={new Vector3(0.62, 0.72, 0.2).normalize().multiplyScalar(1.1)}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#F1DCC8" roughness={0.4} /></mesh>
      </group>
      <Titres items={titres} />
      <mesh ref={zone}><sphereGeometry args={[1.22, 48, 32]} /><meshPhysicalMaterial color="#E6E0F2" roughness={0.2} transparent opacity={0.3} depthWrite={false} side={DoubleSide} /></mesh>
      <group ref={embryon}>
        <mesh ref={cavite} position={[0, -0.1, 0]}><sphereGeometry args={[1, 32, 20]} /><meshPhysicalMaterial color="#F6F1DA" transmission={0.5} transparent opacity={0.45} depthWrite={false} /></mesh>
        <group ref={groupe}>
          {Array.from({ length: 56 }).map((_, i) => (
            <mesh key={i} castShadow>
              <sphereGeometry args={[1, 28, 18]} />
              <meshPhysicalMaterial color="#F2E5D5" roughness={0.45} transmission={0.1} thickness={0.4} clearcoat={0.3} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  )
}

/* ================================================ sexuée ou asexuée */

const PARENT_A = new Vector3(-0.55, 2.0, 0)
const PARENT_B = new Vector3(0.55, 2.0, 0)
const SEUL = new Vector3(0, 2.0, 0)
const teintes = ['#C0392B', '#3A6FB0', '#E39C2E', '#5E8A3A', '#8E5BB0', '#D46A8C']

function place(rang: number, k: number) { return new Vector3((k - 2.5) * 0.75, 0.9 - rang * 1.0, 0) }

/** Asexuée : le parent bourgeonne, le bourgeon grandit puis se détache. Sexuée : deux gamètes se rejoignent, le zygote grandit. */
export function SceneSexualiteVivante({ v, sexuee }: { v: Pilote; sexuee: boolean }) {
  const enfants = useRef<Group>(null)
  const gametes = useRef<Group>(null)
  const parents = useRef<Group>(null)
  const couleurs = useMemo(() => {
    // en sexué, chaque descendant mélange les teintes de ses deux parents, avec une part de hasard
    const c: Color[] = []
    for (let rang = 0; rang < 3; rang++) for (let k = 0; k < 6; k++) {
      const a = rang === 0 ? new Color(teintes[0]) : c[(rang - 1) * 6 + k]
      const b = rang === 0 ? new Color(teintes[1]) : c[(rang - 1) * 6 + ((k + 1) % 6)]
      c.push(a.clone().lerp(b, 0.3 + 0.4 * hasard(rang * 6 + k)).lerp(new Color(teintes[(k * 5 + rang * 2) % 6]), 0.45))
    }
    return c
  }, [])
  const tmp = useMemo(() => ({ a: new Vector3(), b: new Vector3() }), [])
  useFrame(({ clock }) => {
    const g = v.current
    const t = clock.elapsedTime
    const vit = (i: number) => new Vector3(Math.sin(t * 0.7 + i) * 0.04, Math.cos(t * 0.9 + i * 1.3) * 0.04, 0)
    const pos = (rang: number, k: number) => place(rang, k).add(vit(rang * 6 + k))
    parents.current?.children.forEach((p, i) => {
      p.scale.setScalar(1 + 0.05 * Math.sin(t * 1.4 + i))
      p.position.copy(sexuee ? (i === 0 ? PARENT_A : PARENT_B) : SEUL).add(vit(40 + i))
      p.visible = sexuee || i === 0
      ;((p as Mesh).material as MeshStandardMaterial).color.set(sexuee ? teintes[i] : '#5E8A3A')
    })
    enfants.current?.children.forEach((c, i) => {
      const rang = Math.floor(i / 6), k = i % 6
      const naissance = Math.min(1, Math.max(0, (g - rang) * 1.6)) // 0 → 1 pendant la génération
      c.visible = naissance > 0.01
      const ici = pos(rang, k)
      const mat = (c as Mesh).material as MeshStandardMaterial
      if (sexuee) {
        // le zygote naît au point de rencontre puis grandit et va prendre sa place
        const grandit = lisse(0.45, 1, naissance)
        const a = rang === 0 ? PARENT_A : pos(rang - 1, k), b = rang === 0 ? PARENT_B : pos(rang - 1, (k + 1) % 6)
        const rencontre = tmp.a.copy(a).add(b).multiplyScalar(0.5).lerp(ici, 0.5)
        c.position.copy(rencontre).lerp(ici, grandit)
        c.scale.setScalar(Math.max(0.01, 0.25 + 0.75 * grandit) * (1 + 0.04 * Math.sin(t * 1.5 + i)))
        mat.color.copy(couleurs[i])
      } else {
        // le bourgeon pousse collé au parent, s'étrangle, puis se détache
        const parent = rang === 0 ? SEUL : pos(rang - 1, k)
        const pousse = lisse(0, 0.5, naissance)
        const detache = lisse(0.5, 1, naissance)
        const surface = tmp.b.copy(ici).sub(parent).normalize().multiplyScalar(0.3 + 0.1 * pousse).add(parent)
        c.position.copy(surface).lerp(ici, detache)
        c.scale.setScalar(Math.max(0.01, 0.2 + 0.8 * pousse) * (1 + 0.04 * Math.sin(t * 1.5 + i)))
        mat.color.set('#5E8A3A')
      }
    })
    // les gamètes : deux petites cellules qui partent des parents et se rejoignent
    gametes.current?.children.forEach((m, i) => {
      const n = Math.floor(i / 2), rang = Math.floor(n / 6), k = n % 6, cote = i % 2
      const naissance = Math.min(1, Math.max(0, (g - rang) * 1.6))
      const voyage = lisse(0, 0.45, naissance)
      m.visible = sexuee && naissance > 0.01 && naissance < 0.5
      const depart = rang === 0 ? (cote ? PARENT_B : PARENT_A) : pos(rang - 1, cote ? (k + 1) % 6 : k)
      const a = rang === 0 ? PARENT_A : pos(rang - 1, k), b = rang === 0 ? PARENT_B : pos(rang - 1, (k + 1) % 6)
      const rencontre = tmp.a.copy(a).add(b).multiplyScalar(0.5).lerp(pos(rang, k), 0.5)
      m.position.copy(depart).lerp(rencontre, voyage).add(new Vector3(0, Math.sin(voyage * Math.PI) * 0.15, Math.sin(t * 6 + i) * 0.03))
      ;((m as Mesh).material as MeshStandardMaterial).color.set(cote ? '#3A6FB0' : '#C0392B')
    })
  })
  return (
    <group position={[0, -0.25, 0]}>
      <group ref={parents}>
        {[0, 1].map((i) => <mesh key={i}><sphereGeometry args={[0.35, 28, 18]} /><meshStandardMaterial color={teintes[i]} roughness={0.5} /></mesh>)}
      </group>
      <group ref={enfants}>
        {Array.from({ length: 18 }).map((_, i) => <mesh key={i}><sphereGeometry args={[0.26, 24, 16]} /><meshStandardMaterial color="#5E8A3A" roughness={0.5} /></mesh>)}
      </group>
      <group ref={gametes}>
        {Array.from({ length: 36 }).map((_, i) => <mesh key={i}><sphereGeometry args={[0.07, 12, 8]} /><meshStandardMaterial color="#C0392B" /></mesh>)}
      </group>
      <Titres items={[
        { pos: [0, 2.55, 0], titre: sexuee ? 'Deux parents' : 'Un parent', sous: sexuee ? 'chacun donne un gamète' : 'il bourgeonne' },
        { pos: [-3.35, 0.9, 0], titre: 'Génération 1', sous: sexuee ? 'couleurs mêlées : allèles des deux parents' : 'même couleur : des clones' },
        { pos: [-3.0, -0.1, 0], titre: 'Génération 2' },
        { pos: [-3.0, -1.1, 0], titre: 'Génération 3' },
      ]} />
    </group>
  )
}
