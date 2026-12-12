import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, InstancedMesh, Object3D, Vector3, type Group, type Mesh, type MeshPhysicalMaterial } from 'three'
import { CortexOvarien } from '@/components/repro/Ovaire3D'

/**
 * L'endomètre en coupe au fil du cycle :
 * - J1-J5, règles : la couche fonctionnelle se détache par morceaux et saigne ;
 * - phase proliférative : elle repousse depuis la couche basale, glandes droites ;
 * - phase sécrétoire : elle s'épaissit encore, les glandes se tortillent et se
 *   gorgent de sécrétions, les artères spiralées s'enroulent.
 * La couche basale, elle, reste : c'est d'elle que tout repart.
 */
export interface Pilote { current: number }
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

/** Épaisseur relative de la couche fonctionnelle au jour j (0,15 après les règles → 1 en phase sécrétoire). */
export function fonctionnelle(j: number) {
  if (j <= 5) return 1 - 0.85 * lisse(1, 4.5, j)
  if (j <= 14) return 0.15 + 0.5 * lisse(5, 14, j)
  if (j <= 27) return 0.65 + 0.35 * lisse(14, 21, j)
  return 1
}

export function Endometre3D({ jour }: { jour: Pilote }) {
  const fonc = useRef<Mesh>(null)
  const glandes = useRef<Group>(null)
  const arteres = useRef<Group>(null)
  const morceaux = useRef<InstancedMesh>(null)
  const sang = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  // une glande : un tube qui descend de la surface ; droit en phase proliférative, en tire-bouchon en phase sécrétoire
  const formes = useMemo(() => {
    const out: { droit: CatmullRomCurve3; tordu: CatmullRomCurve3; x: number; z: number }[] = []
    for (let i = 0; i < 9; i++) {
      const x = -1.6 + i * 0.4, z = (hasard(i) - 0.5) * 0.6
      const droit = new CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((u) => new Vector3(0, -u, 0)))
      const tordu = new CatmullRomCurve3(Array.from({ length: 13 }).map((_, k) => { const u = k / 12; return new Vector3(Math.sin(u * 14 + i) * 0.07, -u, Math.cos(u * 14 + i) * 0.07) }))
      out.push({ droit, tordu, x, z })
    }
    return out
  }, [])
  const spirales = useMemo(() => [-1.2, 0.1, 1.3].map((x, i) => ({ x, courbe: new CatmullRomCurve3(Array.from({ length: 25 }).map((_, k) => { const u = k / 24; return new Vector3(Math.cos(u * 22 + i) * 0.06, -u, Math.sin(u * 22 + i) * 0.06) })) })), [])
  const couleurs = useMemo(() => ({ regles: new Color('#9E2E2A'), prolif: new Color('#E59A8F'), secret: new Color('#D77F74') }), [])

  useFrame(({ clock }) => {
    const j = jour.current, t = clock.elapsedTime
    const e = fonctionnelle(j)
    const H = 0.25 + 1.1 * e // hauteur de la couche fonctionnelle
    if (fonc.current) {
      fonc.current.scale.set(1, H, 1)
      fonc.current.position.y = H / 2
      const m = fonc.current.material as MeshPhysicalMaterial
      m.color.copy(j <= 5 ? couleurs.regles : j <= 14 ? couleurs.prolif : couleurs.secret)
    }
    const secr = lisse(15, 20, j)
    glandes.current?.children.forEach((g, i) => {
      g.position.set(formes[i].x, H + 0.02, formes[i].z)
      g.scale.set(1, H * 0.9, 1)
      g.children[0].visible = secr < 0.5
      g.children[1].visible = secr >= 0.5
      g.children[1].scale.set(0.6 + 0.6 * secr, 1, 0.6 + 0.6 * secr)
    })
    arteres.current?.children.forEach((a, i) => {
      a.position.set(spirales[i].x, H + 0.02, 0.25)
      a.scale.set(1, H * 0.95, 1)
      a.visible = j > 6
    })
    // les règles : des fragments de la couche fonctionnelle se détachent et tombent, avec du sang
    for (let i = 0; i < 30; i++) {
      if (!morceaux.current || !sang.current) break
      const actif = j <= 5
      const u = (t * 0.25 + hasard(i)) % 1
      o.position.set(-1.7 + hasard(i, 1) * 3.4, H + 0.1 + u * 1.4, (hasard(i, 2) - 0.5) * 0.7)
      o.rotation.set(t + i, i, t * 0.5)
      o.scale.setScalar(actif ? 0.08 * (1 - u) + 0.01 : 0.0001)
      o.updateMatrix(); morceaux.current.setMatrixAt(i, o.matrix)
      o.position.x += 0.08; o.scale.setScalar(actif ? 0.04 : 0.0001); o.updateMatrix(); sang.current.setMatrixAt(i, o.matrix)
    }
    if (morceaux.current) morceaux.current.instanceMatrix.needsUpdate = true
    if (sang.current) sang.current.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      {/* le myomètre, puis la couche basale, qui ne part jamais */}
      <mesh position={[0, -0.55, 0]}><boxGeometry args={[3.8, 1, 1]} /><meshPhysicalMaterial color="#C26A5F" roughness={0.6} /></mesh>
      <mesh position={[0, -0.03, 0]}><boxGeometry args={[3.8, 0.06, 1]} /><meshPhysicalMaterial color="#B0544C" roughness={0.6} /></mesh>
      {/* la couche fonctionnelle, dont la hauteur suit le cycle */}
      <mesh ref={fonc}><boxGeometry args={[3.8, 1, 1]} /><meshPhysicalMaterial color="#E59A8F" roughness={0.5} transparent opacity={0.78} sheen={1} sheenColor="#F6C9C0" depthWrite={false} /></mesh>
      <group ref={glandes}>
        {formes.map((f, i) => (
          <group key={i}>
            <mesh><tubeGeometry args={[f.droit, 20, 0.045, 8, false]} /><meshStandardMaterial color="#F5E3D5" /></mesh>
            <mesh><tubeGeometry args={[f.tordu, 80, 0.05, 8, false]} /><meshStandardMaterial color="#F7EBC9" /></mesh>
          </group>
        ))}
      </group>
      <group ref={arteres}>
        {spirales.map((s, i) => <mesh key={i}><tubeGeometry args={[s.courbe, 120, 0.02, 6, false]} /><meshStandardMaterial color="#B12E2A" /></mesh>)}
      </group>
      <instancedMesh ref={morceaux} args={[undefined, undefined, 30]}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#B5463E" /></instancedMesh>
      <instancedMesh ref={sang} args={[undefined, undefined, 30]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#8E1F1C" /></instancedMesh>
    </group>
  )
}

/** Le cycle en deux étages, pour la loupe : l'ovaire (cortex) en haut, l'endomètre en bas, pilotés par le même jour. */
export function CycleLoupe({ jour }: { jour: Pilote }) {
  return (
    <group>
      <group position={[0, 1.15, 0]} scale={0.36}><CortexOvarien jour={jour} /></group>
      <group position={[0, -1.0, 0]} scale={0.5}><Endometre3D jour={jour} /></group>
    </group>
  )
}

/** Un jour qui avance tout seul (≈ 1 jour par seconde), pour les loupes et les vignettes. */
export function useJourAuto(depart = 1) {
  const ref = useRef({ current: depart })
  useFrame((_, dt) => { ref.current.current = ref.current.current >= 28 ? 1 : ref.current.current + dt })
  return ref.current
}

/** La loupe du cycle qui défile toute seule (pour le survol de l'utérus). */
export function CycleLoupeAuto() {
  const jour = useJourAuto(1)
  return <CycleLoupe jour={jour} />
}

/** La loupe de l'ovaire seul, qui défile toute seule. */
export function OvaireLoupeAuto() {
  const jour = useJourAuto(5)
  return <group scale={0.55}><CortexOvarien jour={jour} /></group>
}
