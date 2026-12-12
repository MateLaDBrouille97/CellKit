import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Titres } from '@/components/Parcours3D'
import { CatmullRomCurve3, Color, DoubleSide, LatheGeometry, Vector2, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three'

/**
 * La reproduction sexuée du lis, la plante modèle de l'application, avec ce
 * qui la distingue de la plupart des plantes à fleurs :
 * - son sac embryonnaire est de type Fritillaria (tétrasporique) : les quatre
 *   noyaux issus de la méiose restent dans la même cellule, trois fusionnent
 *   en un noyau 3n ; le type Polygonum (une seule mégaspore survit) est celui
 *   d'Arabidopsis et de la majorité des espèces ;
 * - son style est creux : les tubes polliniques glissent le long du canal ;
 * - son ovaire supère a trois loges, avec deux rangées d'ovules chacune ;
 * - son fruit est une capsule sèche qui s'ouvre en trois valves sur des
 *   graines plates empilées.
 * Tout bouge en permanence : grains qui frémissent, tubes qui pulsent.
 */
export interface Pilote { current: number }
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

/* ================================================ le sac embryonnaire du lis */

const N1 = '#B56FD1' // noyau haploïde
const N3 = '#5B3A7A' // noyau triploïde (issu de la fusion de trois noyaux)

export function SceneSacLis({ v }: { v: Pilote }) {
  const noyaux = useRef<Group>(null)
  const cellule = useRef<Mesh>(null)
  // position finale de chaque noyau (micropyle en bas) : 4 haploïdes en bas, 4 triploïdes en haut
  const fin = useMemo<[number, number, string, boolean][]>(() => [
    [0, -0.75, '#C0392B', false], [-0.2, -0.62, '#6C8EBF', false], [0.2, -0.62, '#6C8EBF', false], // oosphère, synergides (n)
    [-0.08, 0.0, '#E39C2E', false], // noyau polaire du bas (n)
    [0.1, 0.08, '#C77A1E', true], // noyau polaire du haut (3n)
    [0, 0.8, '#7A6F86', true], [-0.18, 0.68, '#7A6F86', true], [0.18, 0.68, '#7A6F86', true], // antipodes (3n)
  ], [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    if (cellule.current) cellule.current.scale.set(0.42 + 0.02 * Math.sin(t), 1.0 + 0.01 * Math.sin(t * 1.3), 0.4)
    noyaux.current?.children.forEach((n, i) => {
      const mat = (n as Mesh).material as MeshStandardMaterial
      let x = 0, y = 0, r = 0.07, col = N1, vis = true
      if (s < 1) {
        // la cellule mère et son gros noyau
        vis = i === 0; r = 0.12; y = 0
      } else if (s < 2) {
        // méiose : 4 noyaux dans la même cellule, aucun mur ; 1 descend au micropyle, 3 montent
        vis = i < 4
        const u = lisse(1, 1.8, s)
        y = i === 0 ? -0.6 * u : 0.15 + (i - 1) * 0.18 * u + 0.4 * u; x = i === 0 ? 0 : (i - 2) * 0.12 * u
      } else if (s < 2.6) {
        // les trois noyaux du haut fusionnent en un seul, triploïde
        vis = i < 4
        const u = lisse(2, 2.5, s)
        y = i === 0 ? -0.6 : 0.6 + (1 - u) * ((i - 2) * 0.18)
        x = i === 0 ? 0 : (i - 2) * 0.12 * (1 - u)
        if (i > 0) { r = 0.07 + 0.04 * u; col = u > 0.6 ? N3 : N1 }
        if (i > 1 && u > 0.95) vis = false
      } else if (s < 3.3) {
        // première mitose : 2 noyaux n en bas, 2 noyaux 3n en haut
        vis = i < 4
        const bas = i < 2
        y = bas ? -0.6 : 0.62; x = (i % 2 ? 1 : -1) * 0.12 * lisse(2.6, 3, s)
        r = bas ? 0.07 : 0.1; col = bas ? N1 : N3
      } else {
        // seconde mitose puis cellularisation : 7 cellules, 8 noyaux, dont 4 triploïdes
        const place = lisse(3.5, 4, s)
        const f = fin[i]
        const depart = f[3] ? 0.62 : -0.6
        x = f[0] * place; y = depart + (f[1] - depart) * place
        r = f[3] ? 0.095 : 0.07
        col = place > 0.5 ? f[2] : (f[3] ? N3 : N1)
      }
      n.visible = vis
      n.position.set(x + Math.sin(t * 2 + i) * 0.005, y, 0.05)
      n.scale.setScalar(r)
      mat.color.set(col)
    })
  })
  return (
    <group position={[0, 0.5, 0]} scale={1.5}>
      <mesh scale={[0.75, 1.15, 0.7]}><sphereGeometry args={[1, 32, 24]} /><meshPhysicalMaterial color="#B9D08E" roughness={0.6} transparent opacity={0.25} depthWrite={false} /></mesh>
      <mesh ref={cellule}><sphereGeometry args={[1, 32, 24]} /><meshPhysicalMaterial color="#F3E6CC" roughness={0.5} transparent opacity={0.35} depthWrite={false} /></mesh>
      <group ref={noyaux}>
        {fin.map((_, i) => <mesh key={i}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color={N1} roughness={0.4} /></mesh>)}
      </group>
      <Titres items={[
        { pos: [0.95, 0.85, 0], titre: 'L’ovule', sous: 'son tissu nourricier, le nucelle' },
        { pos: [0, -1.3, 0.3], titre: 'La cellule qui devient le sac embryonnaire', sous: 'suis ses noyaux' },
      ]} />
    </group>
  )
}

/* ================================================== le pistil du lis */

/** Le pistil du lis : stigmate trilobé, style creux, ovaire supère à trois loges. */
function PistilLis({ ouvert = true }: { ouvert?: boolean }) {
  const style = useMemo(() => new LatheGeometry([[0.14, -0.6], [0.11, 0.4], [0.1, 1.6], [0.14, 2.05]].map(([r, y]) => new Vector2(r, y)), 32, ouvert ? Math.PI * 0.5 : 0, ouvert ? Math.PI : Math.PI * 2), [ouvert])
  return (
    <group>
      {/* l'ovaire : trois loges en relief, ouvertes sur l'avant */}
      {[0, 1, 2].map((k) => {
        const a = (k / 3) * Math.PI * 2
        return (
          <mesh key={k} position={[Math.sin(a) * 0.22, -1.25, Math.cos(a) * 0.22]} scale={[0.33, 0.85, 0.33]}>
            <sphereGeometry args={[1, 28, 20, 0, Math.PI * 2, 0, Math.PI]} />
            <meshPhysicalMaterial color="#A9C97A" roughness={0.5} transparent opacity={0.42} depthWrite={false} side={DoubleSide} />
          </mesh>
        )
      })}
      {/* deux rangées d'ovules par loge, sur l'axe (placentation axile) */}
      {[0, 1, 2].flatMap((k) => [0, 1].flatMap((r) => Array.from({ length: 6 }).map((_, i) => {
        const a = (k / 3) * Math.PI * 2 + (r ? 0.35 : -0.35)
        return (
          <mesh key={`${k}${r}${i}`} position={[Math.sin(a) * 0.17, -1.85 + i * 0.22, Math.cos(a) * 0.17]} rotation={[0, a, 0.4]} scale={[0.05, 0.075, 0.04]}>
            <sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#F1E6C8" />
          </mesh>
        )
      })))}
      {/* le style, ouvert pour montrer son canal */}
      <mesh geometry={style}><meshPhysicalMaterial color="#C9DE9C" roughness={0.45} transparent opacity={0.55} side={DoubleSide} depthWrite={false} /></mesh>
      {/* le stigmate : trois lobes couverts de papilles */}
      {[0, 1, 2].map((k) => {
        const a = (k / 3) * Math.PI * 2
        return (
          <mesh key={k} position={[Math.sin(a) * 0.14, 2.12, Math.cos(a) * 0.14]} scale={[0.17, 0.12, 0.17]}>
            <sphereGeometry args={[1, 20, 14]} /><meshPhysicalMaterial color="#D6E3A6" roughness={0.8} sheen={1} sheenColor="#F4F7D8" />
          </mesh>
        )
      })}
    </group>
  )
}

/* ============================================== la double fécondation, chez le lis */

export function SceneDoubleFecondationLis({ v }: { v: Pilote }) {
  const tubes = useRef<Group>(null)
  const grains = useRef<Group>(null)
  const g1 = useRef<Mesh>(null)
  const g2 = useRef<Mesh>(null)
  const embryon = useRef<Mesh>(null)
  const albumen = useRef<Mesh>(null)
  // plusieurs tubes font la course dans le canal du style ; le premier atteint un ovule
  const chemins = useMemo(() => [0, 1, 2, 3].map((i) => new CatmullRomCurve3([
    new Vector3((i - 1.5) * 0.06, 2.2, 0.06), new Vector3((i - 1.5) * 0.03, 1.5, -0.02), new Vector3(0, 0.5, -0.03),
    new Vector3(0.02, -0.5, -0.02), new Vector3(0.1, -1.0, 0.05), new Vector3(0.15, -1.35 + i * 0.12, 0.12),
  ])), [])
  const vitesse = [1, 0.85, 0.72, 0.6]
  const cible = new Vector3(0.15, -1.35, 0.12)
  useFrame(({ clock }) => {
    const p = v.current, t = clock.elapsedTime
    tubes.current?.children.forEach((m, i) => {
      const u = Math.min(1, lisse(0.08, 0.7, p) * (1 / vitesse[0]) * vitesse[i])
      const geo = (m as Mesh).geometry
      geo.setDrawRange(0, Math.floor(Math.max(0.02, u) * 80 * 8 * 6))
    })
    grains.current?.children.forEach((g, i) => { g.position.y = 2.28 + Math.sin(t * 3 + i) * 0.006 })
    const bout = chemins[0].getPoint(lisse(0.08, 0.7, p))
    const fus = lisse(0.75, 0.9, p)
    const pulse = 1 + 0.15 * Math.sin(t * 6)
    if (g1.current) { g1.current.visible = p > 0.08 && p < 0.92; g1.current.position.copy(bout).lerp(cible.clone().add(new Vector3(-0.03, -0.04, 0)), fus); g1.current.scale.setScalar(pulse) }
    if (g2.current) { g2.current.visible = p > 0.08 && p < 0.92; g2.current.position.copy(bout).add(new Vector3(0, 0.05, 0)).lerp(cible.clone().add(new Vector3(0.03, 0.05, 0)), fus); g2.current.scale.setScalar(pulse) }
    if (embryon.current) { embryon.current.visible = p > 0.88; embryon.current.scale.setScalar(0.04 * (1 + lisse(0.9, 1, p))) }
    if (albumen.current) { albumen.current.visible = p > 0.88; albumen.current.scale.setScalar(0.05 * (1 + 0.8 * lisse(0.9, 1, p))) }
  })
  return (
    <group position={[0, 0.4, 0]}>
      <PistilLis />
      <group ref={grains}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[(i - 2) * 0.1, 2.28, 0.08 + (i % 2) * 0.04]} scale={[0.07, 0.05, 0.05]}>
            <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#E8A33C" roughness={0.6} />
          </mesh>
        ))}
      </group>
      <group ref={tubes}>
        {chemins.map((c, i) => <mesh key={i}><tubeGeometry args={[c, 80, 0.018, 8, false]} /><meshStandardMaterial color={i ? '#F0E3B0' : '#F2D77C'} /></mesh>)}
      </group>
      <mesh ref={g1}><sphereGeometry args={[0.03, 10, 8]} /><meshStandardMaterial color="#3A6FB0" /></mesh>
      <mesh ref={g2}><sphereGeometry args={[0.03, 10, 8]} /><meshStandardMaterial color="#3A6FB0" /></mesh>
      <mesh ref={embryon} position={[0.12, -1.39, 0.12]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#C0392B" /></mesh>
      <mesh ref={albumen} position={[0.18, -1.3, 0.12]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#E39C2E" /></mesh>
      <Titres items={[
        { pos: [0.75, 2.3, 0], titre: 'Stigmate', sous: 'le grain de pollen y germe' },
        { pos: [0.7, 0.8, 0], titre: 'Style', sous: 'le tube pollinique y pousse' },
        { pos: [0.95, -1.35, 0], titre: 'Ovule, dans l’ovaire', sous: 'embryon (rouge) et albumen (orange)' },
      ]} />
    </group>
  )
}

/* ============================================== du pistil à la capsule */

export function SceneFruitLis({ v, graines }: { v: Pilote; graines: boolean }) {
  const tepales = useRef<Group>(null)
  const etamines = useRef<Group>(null)
  const capsule = useRef<Group>(null)
  const valves = useRef<Group>(null)
  const semences = useRef<Group>(null)
  const vert = useMemo(() => new Color('#7FAE55'), [])
  const brun = useMemo(() => new Color('#B39469'), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    // les tépales fanent puis tombent ; les étamines aussi
    const fane = lisse(1, 1.8, s), chute = lisse(1.8, 2.4, s)
    tepales.current?.children.forEach((p, i) => {
      p.visible = chute < 0.98
      p.rotation.set(0.9 + fane * 0.6, (i / 6) * Math.PI * 2, 0)
      p.position.y = 0.2 - chute * 1.5
      ;((p.children[0] as Mesh).material as MeshStandardMaterial).color.set(fane > 0.5 ? '#E6D7C9' : '#FBF6F1')
    })
    etamines.current?.children.forEach((e) => { e.visible = chute < 0.9; e.position.y = -chute })
    // l'ovaire grossit en capsule, vert puis brun ; sans graines, il reste petit et tombe
    const croit = graines ? lisse(2, 3.4, s) : 0.2 * lisse(2, 3, s)
    if (capsule.current) {
      capsule.current.scale.set(1 + 1.2 * croit, 1 + 1.6 * croit, 1 + 1.2 * croit)
      capsule.current.position.y = !graines ? -2.5 * lisse(3, 3.6, s) : 0
      capsule.current.visible = graines || s < 3.6
      const c = vert.clone().lerp(brun, lisse(3.3, 3.8, s))
      capsule.current.traverse((o) => { const m = (o as Mesh).material as MeshStandardMaterial | undefined; if (m && (o as Mesh).userData.peau) m.color.copy(c) })
    }
    // la déhiscence : les trois valves s'écartent depuis le sommet
    const ouvre = graines ? lisse(3.6, 4, s) : 0
    valves.current?.children.forEach((vv, k) => { vv.rotation.set(0, (k / 3) * Math.PI * 2, 0); (vv.children[0] as Mesh).rotation.x = -0.55 * ouvre })
    // les graines plates s'envolent une à une
    semences.current?.children.forEach((g, i) => {
      g.visible = graines && s > 2.4
      const vol = Math.max(0, ouvre - hasard(i) * 0.5) * 2
      g.position.y = -1.0 + (i % 8) * 0.12 + vol * (0.8 + hasard(i, 1))
      g.position.x = (g.userData.x as number) * (1 + vol * 2) + Math.sin(t + i) * 0.02 * vol
      g.rotation.z = vol * (t + i)
    })
  })
  return (
    <group position={[0, 0.6, 0]}>
      <mesh position={[0, -2.2, 0]}><cylinderGeometry args={[0.05, 0.07, 2, 10]} /><meshStandardMaterial color="#5E8A3A" /></mesh>
      <group ref={tepales}>
        {Array.from({ length: 6 }).map((_, i) => (
          <group key={i}><mesh position={[0, 0.7, 0.35]} rotation={[0.3, 0, 0]} scale={[0.32, 0.9, 0.06]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#FBF6F1" side={DoubleSide} /></mesh></group>
        ))}
      </group>
      <group ref={etamines}>
        {Array.from({ length: 6 }).map((_, i) => {
          const a = (i / 6) * Math.PI * 2
          return (
            <group key={i}>
              <mesh position={[Math.sin(a) * 0.28, 0.1, Math.cos(a) * 0.28]} rotation={[Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3]}><cylinderGeometry args={[0.015, 0.02, 1.2, 6]} /><meshStandardMaterial color="#D7E3B5" /></mesh>
              <mesh position={[Math.sin(a) * 0.45, 0.72, Math.cos(a) * 0.45]} scale={[0.04, 0.12, 0.04]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#B5532A" /></mesh>
            </group>
          )
        })}
      </group>
      <group ref={capsule} position={[0, -0.4, 0]}>
        <group ref={valves}>
          {[0, 1, 2].map((k) => (
            <group key={k}>
              <mesh position={[0, 0, 0.17]} scale={[0.17, 0.45, 0.12]} userData={{ peau: true }}>
                <sphereGeometry args={[1, 20, 16]} /><meshStandardMaterial color="#7FAE55" roughness={0.6} />
              </mesh>
            </group>
          ))}
        </group>
        <group ref={semences}>
          {Array.from({ length: 24 }).map((_, i) => {
            const k = i % 3, a = (k / 3) * Math.PI * 2
            return (
              <mesh key={i} userData={{ x: Math.sin(a) * 0.08 }} position={[Math.sin(a) * 0.08, 0, Math.cos(a) * 0.08]} scale={[0.07, 0.008, 0.06]}>
                <cylinderGeometry args={[1, 1, 1, 14]} /><meshStandardMaterial color="#8A6A45" />
              </mesh>
            )
          })}
        </group>
      </group>
      <Titres items={[
        { pos: [1.0, 1.4, 0], titre: 'Tépales', sous: 'tombent après la fécondation' },
        { pos: [-1.0, 0.75, 0], titre: 'Étamines' },
        { pos: [0.75, -0.4, 0], titre: 'Ovaire → fruit', sous: 'une capsule à trois loges' },
      ]} />
    </group>
  )
}
