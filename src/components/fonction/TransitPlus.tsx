import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, CatmullRomCurve3, Color, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3, type Group } from 'three'
import { tissueMaterial } from '@/components/Organ3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'

/**
 * Le transit, en trois niveaux :
 *  - l'intestin entier, parcouru par une onde dans le sens du trajet
 *    (duodénum → grêle → côlon) ;
 *  - au centre, un champ de villosités sur lequel glisse le contenu, et le
 *    segment ouvert en coupe, où le muscle pousse le bol (péristaltisme) ;
 *  - les cellules qui font avancer : muscle lisse, cellules de Cajal, neurones
 *    (voir Paroi). Les villosités absorbent ; ce n'est pas elles qui font
 *    avancer le contenu, c'est le muscle de la paroi.
 * Costa et al. 2021 (doi:10.1016/j.autneu.2021.102854) : les neurones
 * inhibiteurs relâchent le muscle devant le bol, les voies excitatrices le
 * contractent derrière. Huizinga & Lammers 2009 : le rythme des cellules de Cajal.
 */

const URL = '/models/organes/intestin.glb'
const ORDRE = ['O_grele_Duodenum', 'O_grele_Jejunum', 'O_colon_Ascending', 'O_colon_Transverse', 'O_colon_Descending', 'O_colon_Sigmoid']

export function IntestinFlux({ t }: { t: number }) {
  const { scene } = useGLTF(URL)
  const g = useRef<Group>(null)
  const c = useMemo(() => {
    scene.updateMatrixWorld(true)
    const modele = scene.clone(true)
    modele.updateMatrixWorld(true)
    const parts: { mat: MeshStandardMaterial; k: number; centre: Vector3 }[] = []
    modele.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      const m = o as Mesh
      const mat = (tissueMaterial(m, m.material as MeshStandardMaterial) as MeshStandardMaterial).clone()
      mat.emissive = new Color('#D4542A')
      m.material = mat
      const k = ORDRE.findIndex((p) => o.name.startsWith(p))
      if (k >= 0) parts.push({ mat, k, centre: new Box3().setFromObject(m).getCenter(new Vector3()) })
    })
    const b = new Box3().setFromObject(modele)
    return { modele, parts, centre: b.getCenter(new Vector3()), taille: b.getSize(new Vector3()).length() }
  }, [scene])
  useFrame(({ clock }) => {
    // l'onde suit l'ordre du trajet, du duodénum au sigmoïde
    const u = ((t * 0.22) % 1) * ORDRE.length
    for (const p of c.parts) p.mat.emissiveIntensity = 0.75 * Math.exp(-((u - p.k - 0.5) ** 2) / 0.45)
    if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 0.2) * 0.2
  })
  const lab = (k: number) => c.parts.find((p) => p.k === k)?.centre
  const d = lab(0), j = lab(1), s = lab(5)
  return (
    <group scale={5 / c.taille}>
      <group ref={g} position={c.centre}>
        <group position={[-c.centre.x, -c.centre.y, -c.centre.z]}>
          <Amorce />
          <primitive object={c.modele} />
          {d && <Etiquette position={[d.x, d.y + c.taille * 0.05, d.z + c.taille * 0.1]}>1 · duodénum</Etiquette>}
          {j && <Etiquette position={[j.x, j.y, j.z + c.taille * 0.12]} couleur="#B8431F" fort>2 · intestin grêle</Etiquette>}
          {s && <Etiquette position={[s.x, s.y - c.taille * 0.05, s.z + c.taille * 0.1]}>3 · côlon</Etiquette>}
        </group>
      </group>
    </group>
  )
}

const hasard = (i: number, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }

/** Un champ de villosités vu de près : le contenu glisse dessus, quelques nutriments sont absorbés. */
export function Villosites3D({ t }: { t: number }) {
  const villi = useMemo(() => {
    const out: { x: number; z: number; h: number; k: number }[] = []
    let k = 0
    for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) {
      out.push({ x: -4.6 + i * 1.02 + (j % 2) * 0.5 + (hasard(k) - 0.5) * 0.22, z: -1.6 + j * 1.05 + (hasard(k, 1) - 0.5) * 0.2, h: 1.55 + hasard(k, 2) * 0.45, k })
      k++
    }
    return out
  }, [])
  const refs = useRef<(Group | null)[]>([])
  const grains = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  const N = 56
  useFrame(() => {
    villi.forEach((v, i) => {
      const g = refs.current[i]
      if (!g) return
      // la villosité ondule doucement dans le courant, et se raccourcit par moments
      g.rotation.z = -0.09 * Math.sin(t * 1.4 - v.x * 0.6) - 0.05
      g.rotation.x = 0.05 * Math.sin(t * 1.1 + v.z + v.k)
      g.scale.y = 1 - 0.07 * Math.max(0, Math.sin(t * 0.7 + v.k * 0.9))
    })
    const m = grains.current
    if (!m) return
    for (let i = 0; i < N; i++) {
      // le contenu avance dans le sens du transit ; une partie descend vers une villosité et y entre
      const vit = 0.55 + hasard(i, 4) * 0.35
      const f = ((t * vit * 0.18 + hasard(i, 5)) % 1)
      const absorbe = i % 4 === 0
      const x = -5.6 + f * 11.2
      let y = 2.45 + Math.sin(t * 1.3 + i) * 0.18 + hasard(i, 6) * 0.5
      const z = -1.9 + hasard(i, 7) * 3.8
      let s = 0.11 + hasard(i, 8) * 0.07
      if (absorbe && f > 0.45) { const q = Math.min(1, (f - 0.45) / 0.3); y -= q * 1.05; s *= 1 - q * 0.8 }
      dummy.position.set(x, y, z); dummy.scale.setScalar(s); dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <Amorce />
      {/* la muqueuse et les cryptes, à la base */}
      <mesh position={[0, -0.12, 0]}><boxGeometry args={[11.4, 0.24, 4.6]} /><meshPhysicalMaterial color="#E9B3A3" roughness={0.55} sheen={0.4} sheenColor="#FFE5DA" /></mesh>
      {villi.map((v, i) => [0.5, -0.5].map((d) => <mesh key={`c${i}${d}`} position={[v.x + d * 0.5, 0.005, v.z + 0.45]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.09, 14]} /><meshBasicMaterial color="#9C5A4C" /></mesh>))}
      {villi.map((v, i) => (
        <group key={i} position={[v.x, 0, v.z]} ref={(g) => { refs.current[i] = g }}>
          <mesh position={[0, v.h / 2, 0]}><cylinderGeometry args={[0.26, 0.3, v.h, 20, 1, true]} /><meshPhysicalMaterial color="#F2BFAE" roughness={0.42} sheen={0.7} sheenColor="#FFF0E8" transparent opacity={0.62} depthWrite={false} /></mesh>
          <mesh position={[0, v.h, 0]}><sphereGeometry args={[0.26, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#F2BFAE" roughness={0.42} sheen={0.7} sheenColor="#FFF0E8" transparent opacity={0.62} depthWrite={false} /></mesh>
          {/* au cœur : le chylifère (jaune) et une anse de capillaire (rouge) */}
          <mesh position={[0, v.h / 2 - 0.05, 0]}><cylinderGeometry args={[0.045, 0.045, v.h - 0.25, 8]} /><meshStandardMaterial color="#E3C25A" emissive="#E3C25A" emissiveIntensity={0.15} /></mesh>
          {[-1, 1].map((s) => <mesh key={s} position={[s * 0.15, v.h / 2 - 0.05, 0]}><cylinderGeometry args={[0.03, 0.03, v.h - 0.3, 6]} /><meshStandardMaterial color="#C0392B" /></mesh>)}
          <mesh position={[0, v.h - 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.15, 0.03, 6, 16, Math.PI]} /><meshStandardMaterial color="#C0392B" /></mesh>
        </group>
      ))}
      <instancedMesh ref={grains} args={[undefined, undefined, N]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#D9B14A" roughness={0.6} />
      </instancedMesh>
      <Etiquette position={[0, 3.55, 0]} couleur="#B8431F" fort>le contenu glisse vers le côlon →</Etiquette>
      <Etiquette position={[-2.9, 2.3, 2.2]}>villosités · ≈ 1 mm</Etiquette>
      <Etiquette position={[3.6, 0.9, 2.3]} couleur="#8A6A10">nutriments absorbés</Etiquette>
    </group>
  )
}

/* ------------------------------------------------------------------ le segment, ouvert en coupe */

const NA = 46, XA = -6, XB = 6, RA = 0.95
const ANN = Array.from({ length: NA }, (_, i) => XA + (i + 0.5) * (XB - XA) / NA)
function rayonA(x: number, etape: number, t: number) {
  if (etape === 2) {
    const phase = Math.floor(t / 1.1) % 2
    const k = ((x - XA) / 1.5 + phase * 0.5) % 1
    return RA * (1 - 0.4 * Math.exp(-((k - 0.5) ** 2) / 0.008))
  }
  const w = vagueA(t)
  const contraction = 0.46 * Math.exp(-((x - w) ** 2) / 0.12)
  const relache = x > w + 0.3 && x < w + 1.9 ? 0.1 : 0
  return RA * (1 - contraction + relache)
}
export function vagueA(t: number) { return XA - 1 + ((t * 0.32) % 1) * (XB - XA + 2) }

export function SegmentOuvert({ etape, t }: { etape: number; t: number }) {
  const anneaux = useRef<(Mesh | null)[]>([])
  const villi = useRef<InstancedMesh>(null)
  const bol = useRef<InstancedMesh>(null)
  const pas = (XB - XA) / NA
  const NV = 7
  const M = useMemo(() => new Matrix4(), [])
  const Q = useMemo(() => new Quaternion(), [])
  const P = useMemo(() => new Vector3(), [])
  const S = useMemo(() => new Vector3(), [])
  const Y = useMemo(() => new Vector3(0, 1, 0), [])
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(() => {
    anneaux.current.forEach((m, i) => {
      if (!m) return
      const r = rayonA(ANN[i], etape, t) / RA
      m.scale.set(r, 1, r)
      ;(m.material as MeshStandardMaterial).emissiveIntensity = Math.max(0, (1 - r) * 1.6)
    })
    // de petites villosités sur la face interne, qui suivent la paroi
    const v = villi.current
    if (v) {
      let k = 0
      ANN.forEach((x, i) => {
        const r = rayonA(x, etape, t)
        for (let j = 0; j < NV; j++) {
          const a = Math.PI * (0.62 + j * 0.13) + (i % 2) * 0.06 // le fond et les côtés, face à nous
          const dir = new Vector3(0, Math.cos(a), -Math.abs(Math.sin(a)))
          P.set(x, 0, 0).addScaledVector(dir, r * 0.93)
          Q.setFromUnitVectors(Y, dir.clone().negate())
          S.set(0.05, 0.22, 0.05)
          M.compose(P.clone().addScaledVector(dir, -0.1), Q, S)
          v.setMatrixAt(k++, M)
        }
      })
      v.instanceMatrix.needsUpdate = true
    }
    const b = bol.current
    if (b) {
      const w = vagueA(t)
      for (let i = 0; i < 26; i++) {
        if (etape === 2) {
          const x = -4.8 + (i % 13) * 0.8 + 0.18 * Math.sin(t * 3 + i)
          dummy.position.set(x, -0.25 + 0.15 * Math.sin(t * 4 + i * 2), (i < 13 ? -0.15 : 0.15) + 0.1 * Math.cos(t * 3 + i))
          dummy.scale.setScalar(0.16)
        } else {
          // le bol : un amas qui avance devant la vague, avec quelques grains qui traînent
          const cx = Math.min(XB - 0.3, w + 0.8) - (i > 18 ? (i - 18) * 0.22 : 0)
          dummy.position.set(cx + (hasard(i) - 0.5) * 0.9, -0.2 + (hasard(i, 1) - 0.5) * 0.5, (hasard(i, 2) - 0.5) * 0.6)
          dummy.scale.setScalar(i > 18 ? 0.1 : 0.2 + hasard(i, 3) * 0.08)
        }
        dummy.updateMatrix(); b.setMatrixAt(i, dummy.matrix)
      }
      b.instanceMatrix.needsUpdate = true
    }
  })
  const fleche = useMemo(() => new CatmullRomCurve3([new Vector3(-5, 1.55, 0), new Vector3(5, 1.55, 0)]), [])
  return (
    <group>
      <Amorce />
      {ANN.map((x, i) => (
        <mesh key={i} ref={(m) => { anneaux.current[i] = m }} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          {/* la moitié avant est ôtée : on voit dedans */}
          <cylinderGeometry args={[RA, RA, pas * 1.02, 40, 1, true, Math.PI * 0.5, Math.PI]} />
          <meshPhysicalMaterial color="#EBAE9E" emissive="#C0392B" emissiveIntensity={0} roughness={0.45} sheen={0.6} sheenColor="#FFE1D6" side={2} />
        </mesh>
      ))}
      <instancedMesh ref={villi} args={[undefined, undefined, NA * NV]} frustumCulled={false}>
        <cylinderGeometry args={[0.6, 1, 1, 8]} /><meshStandardMaterial color="#F6C9BA" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={bol} args={[undefined, undefined, 26]} frustumCulled={false}>
        <sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#D2A93E" roughness={0.6} />
      </instancedMesh>
      <mesh><tubeGeometry args={[fleche, 10, 0.03, 6, false]} /><meshBasicMaterial color="#B8431F" /></mesh>
      <mesh position={[5.05, 1.55, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.11, 0.3, 12]} /><meshBasicMaterial color="#B8431F" /></mesh>
      <Etiquette position={[0, 1.85, 0]} couleur="#B8431F">sens du transit</Etiquette>
      {etape !== 2 && vagueA(t) > XA + 0.5 && vagueA(t) < XB - 0.5 && <Etiquette position={[Math.max(-3.4, Math.min(3.4, vagueA(t) - 0.2)), -1.4, 0.5]} couleur="#B8431F" fort>contracté derrière</Etiquette>}
      {etape !== 2 && vagueA(t) > XA + 0.5 && vagueA(t) < XB - 0.5 && <Etiquette position={[Math.max(-3.0, Math.min(3.4, vagueA(t) + 1.7)), 1.25, 0.4]}>relâché devant</Etiquette>}
      {etape === 2 && <Etiquette position={[0, -1.45, 0.5]} couleur="#B8431F" fort>des anneaux se serrent tour à tour : on brasse</Etiquette>}
    </group>
  )
}

useGLTF.preload(URL)
