import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Titres } from '@/components/Parcours3D'
import { CatmullRomCurve3, Color, DoubleSide, LatheGeometry, Vector2, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three'
import type { Pilote } from './Scenes'

/**
 * Suite des scènes des planches reproduction : ovocytes (H1), implantation
 * (H5), pollen (V1), sac embryonnaire (V2), double fécondation (V3), du
 * pistil au fruit (V4), clone ou brassage (S1). Schémas, pas atlas.
 */

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const fib = (n: number, R: number) => Array.from({ length: n }).map((_, i) => {
  const a = i * 2.39996, y = 1 - (i / Math.max(1, n - 1)) * 2, r = Math.sqrt(Math.max(0, 1 - y * y))
  return new Vector3(Math.cos(a) * r * R, y * R, Math.sin(a) * r * R)
})

/* ================================================== H1 la réserve d'ovocytes */

/**
 * Part de la réserve maximale (prénatale) encore présente à un âge donné.
 * Allure du modèle de Wallace et Kelsey (2010) ; seuls les points 30 ans
 * (≈ 12 %) et 40 ans (≈ 3 %) sont repris de l'article, le reste est interpolé.
 */
export function reserve(age: number) {
  // Wallace et Kelsey 2010 : maximum ≈ 300 000 follicules par ovaire vers 18-22 semaines après la conception,
  // ≈ 295 000 à la naissance, 12 % à 30 ans, 3 % à 40 ans, moins de 1 000 (0,33 %) vers 49-50 ans
  const pts: [number, number][] = [[-0.6, 0.15], [-0.35, 1], [0, 0.98], [30, 0.12], [40, 0.03], [49.6, 0.0033], [51, 0.002]]
  if (age <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) {
    const [a0, v0] = pts[i - 1], [a1, v1] = pts[i]
    if (age <= a1) { const u = (age - a0) / (a1 - a0); return Math.exp(Math.log(v0) * (1 - u) + Math.log(v1) * u) }
  }
  return 0.001
}

/** Le nombre de follicules au repos dans un ovaire, à l'âge a (modèle de Wallace et Kelsey 2010, maximum 300 000). */
export function follicules(a: number) {
  const n = reserve(a) * 300000
  return n >= 10000 ? Math.round(n / 1000) * 1000 : n >= 1000 ? Math.round(n / 100) * 100 : Math.round(n / 10) * 10
}

export function SceneOvocytes({ v }: { v: Pilote }) {
  const petits = useRef<Group>(null)
  const dominant = useRef<Mesh>(null)
  const pos = useMemo(() => fib(160, 1).map((p) => p.multiply(new Vector3(1.45, 0.95, 0.9)).multiplyScalar(0.86)), [])
  useFrame(({ clock }) => {
    const age = v.current
    const n = Math.round(160 * reserve(age))
    if (petits.current) petits.current.children.forEach((c, i) => { c.visible = i < n })
    // à partir de la puberté et jusqu'à la ménopause, un follicule par cycle va au bout
    if (dominant.current) {
      const actif = age >= 12 && age < 50
      dominant.current.visible = actif
      const phase = (clock.elapsedTime % 4) / 4
      dominant.current.scale.setScalar(0.12 + 0.3 * phase)
    }
  })
  return (
    <group position={[0, 0.5, 0]}>
      <mesh scale={[1.5, 1.0, 0.95]} castShadow>
        <sphereGeometry args={[1, 48, 32]} />
        <meshPhysicalMaterial color="#EFD2C2" roughness={0.7} transparent opacity={0.45} depthWrite={false} />
      </mesh>
      <group ref={petits}>
        {pos.map((p, i) => (
          <mesh key={i} position={p}><sphereGeometry args={[0.05, 10, 8]} /><meshStandardMaterial color="#FFF1DE" roughness={0.4} /></mesh>
        ))}
      </group>
      <mesh ref={dominant} position={[0.7, 0.25, 0.55]}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshPhysicalMaterial color="#FFF6EC" roughness={0.3} transparent opacity={0.85} />
      </mesh>
      <Titres items={[
        { pos: [-1.55, 1.05, 0], titre: 'Un ovaire', sous: `≈ ${follicules(v.current).toLocaleString('fr-FR')} follicules au repos` },
        { pos: [-0.6, -1.15, 0.6], titre: 'Follicules primordiaux', sous: '1 point ≈ 1 900 follicules' },
        ...(v.current >= 12 && v.current < 50 ? [{ pos: [1.35, 0.25, 0.55] as [number, number, number], titre: 'Le follicule du mois', sous: 'un par cycle va jusqu’à l’ovulation' }] : []),
      ]} />
    </group>
  )
}

/* ============================================= H5 le trajet et l'implantation */

const PROFIL_UT: [number, number][] = [[0.001, -2.0], [0.3, -1.9], [0.4, -1.1], [0.95, -0.2], [1.2, 0.6], [1.15, 1.3], [0.7, 1.75], [0.001, 1.85]]

/** 16 directions régulières, pour poser les cellules de l'embryon. */
const DIRS16 = Array.from({ length: 16 }).map((_, i) => { const y = 1 - (i + 0.5) / 8, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r) })

export function SceneImplantation({ v, egaree }: { v: Pilote; egaree: boolean }) {
  const uterus = useMemo(() => new LatheGeometry(PROFIL_UT.map(([r, y]) => new Vector2(r, y)), 48, Math.PI * 0.5, Math.PI), [])
  const endo = useMemo(() => new LatheGeometry(PROFIL_UT.map(([r, y]) => new Vector2(Math.max(0.001, r * 0.72), y * 0.88)), 48, Math.PI * 0.5, Math.PI), [])
  const trompe = useMemo(() => new CatmullRomCurve3([
    new Vector3(3.4, 0.4, 0.3), new Vector3(3.3, 1.2, 0.25), new Vector3(2.5, 1.7, 0.15), new Vector3(1.6, 1.6, 0.05), new Vector3(0.9, 1.2, 0),
  ]), [])
  // le trajet complet : de l'ampoule (près de l'ovaire) par la trompe, puis dans la cavité jusqu'à la paroi postérieure
  const chemin = useMemo(() => new CatmullRomCurve3([
    ...[0, 0.25, 0.5, 0.75, 1].map((u) => trompe.getPoint(u)),
    new Vector3(0.45, 1.0, -0.28), new Vector3(0, 0.8, -0.62),
  ], false, 'centripetal'), [trompe])
  const chevrons = useRef<Group>(null)
  const cellules = useRef<Group>(null)
  const coque = useRef<Mesh>(null)
  const embryon = useRef<Group>(null)
  const zone = useRef<Mesh>(null)
  const hcg = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    chevrons.current?.children.forEach((m, k, all) => {
      const f = (t * 0.07 + k / all.length) % 1
      m.position.copy(chemin.getPointAt(f))
      m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), chemin.getTangentAt(f))
      m.scale.setScalar(Math.min(1, f * 10, (1 - f) * 10))
    })
    const j = v.current // jours après l'ovulation
    // l'embryon change de forme en chemin : 1, 2, 4, 8 cellules, morula, puis blastocyste (cavité et masse interne)
    const n = j < 1.2 ? 1 : j < 2 ? 2 : j < 2.8 ? 4 : j < 3.5 ? 8 : 16
    const blasto = j >= 4.5
    cellules.current?.children.forEach((m, i) => {
      if (blasto) {
        m.visible = i < 6
        m.position.copy(DIRS16[i]).multiplyScalar(0.25).add(new Vector3(0, 0.5, 0))
        m.scale.setScalar(0.28)
      } else {
        m.visible = i < n
        const r = n === 1 ? 0.95 : 0.95 / Math.cbrt(n) * 0.9
        m.position.copy(n === 1 ? new Vector3() : DIRS16[Math.round((i * 15) / Math.max(1, n - 1))]).multiplyScalar(n === 1 ? 0 : 0.95 - r)
        m.scale.setScalar(r)
      }
    })
    if (coque.current) coque.current.visible = blasto
    if (!embryon.current) return
    const u = lisse(0.5, 4.5, j)
    const arret = egaree ? 0.55 : 1
    let p: Vector3
    if (u < arret || egaree) p = trompe.getPoint(Math.min(u, arret))
    else {
      // dans la cavité, il descend vers la paroi postérieure, puis s'enfonce dans l'endomètre (J8-J10)
      const w = lisse(4.5, 7.5, j)
      p = new Vector3(0.9 - 0.9 * w, 1.2 - 0.4 * w, 0 - 0.55 * w)
      p.z -= 0.25 * lisse(8, 10, j)
    }
    embryon.current.position.copy(p)
    embryon.current.scale.setScalar(0.11 + 0.07 * lisse(3, 6, j))
    if (zone.current) zone.current.visible = j < 6
    if (hcg.current) {
      // l'hCG apparaît quand le trophoblaste a commencé à s'implanter (6 à 12 jours après l'ovulation)
      const on = !egaree && j >= 8
      hcg.current.visible = on
      hcg.current.scale.setScalar(0.6 + 0.4 * lisse(8, 12, j))
    }
  })
  return (
    <group position={[-0.5, 0.2, 0]}>
      <mesh geometry={uterus}><meshPhysicalMaterial color="#D78C82" roughness={0.6} side={DoubleSide} /></mesh>
      <mesh geometry={endo} position={[0, 0.1, 0]}><meshPhysicalMaterial color="#EBB1A4" roughness={0.6} side={DoubleSide} /></mesh>
      <mesh><tubeGeometry args={[trompe, 60, 0.14, 12, false]} /><meshPhysicalMaterial color="#D99A8F" roughness={0.55} transparent opacity={0.55} depthWrite={false} /></mesh>
      <mesh position={[3.45, 0.1, 0.3]} scale={[0.6, 0.42, 0.42]}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color="#EFD2C2" roughness={0.75} /></mesh>
      {/* le chemin de l'embryon */}
      <mesh raycast={() => null}><tubeGeometry args={[chemin, 120, 0.02, 8, false]} /><meshStandardMaterial color="#B4472F" transparent opacity={0.4} depthWrite={false} /></mesh>
      <group ref={chevrons}>
        {Array.from({ length: 10 }).map((_, k) => <mesh key={k} raycast={() => null}><coneGeometry args={[0.05, 0.11, 12]} /><meshStandardMaterial color="#B4472F" emissive="#B4472F" emissiveIntensity={0.4} /></mesh>)}
      </group>
      <Titres items={[
        { pos: [4.05, 0.1, 0.3], titre: 'Ovaire' },
        { pos: [3.1, 2.25, 0.25], titre: 'Trompe', sous: 'l’ampoule, où a lieu la fécondation' },
        { pos: [-0.6, -0.9, 0.2], titre: 'Cavité de l’utérus', sous: 'tapissée par l’endomètre' },
        { pos: chemin.getPointAt(0.05).add(new Vector3(-0.55, 0.1, 0)).toArray() as [number, number, number], titre: 'J0–1', sous: 'fécondation, zygote' },
        { pos: chemin.getPointAt(0.3).toArray() as [number, number, number], titre: 'J2–3', sous: '4 puis 8 cellules' },
        { pos: chemin.getPointAt(0.62).add(new Vector3(-0.45, 0.5, 0)).toArray() as [number, number, number], titre: 'J4', sous: 'morula, entre dans l’utérus' },
        { pos: chemin.getPointAt(0.82).add(new Vector3(0.2, -0.45, 0.3)).toArray() as [number, number, number], titre: 'J5–6', sous: 'blastocyste, éclosion' },
        { pos: chemin.getPointAt(1).add(new Vector3(-0.35, -0.8, 0.6)).toArray() as [number, number, number], titre: 'J7–10', sous: 'il s’enfonce dans l’endomètre' },
      ]} />
      <group ref={embryon}>
        <group ref={cellules}>
          {DIRS16.map((_, i) => <mesh key={i}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color={i < 6 ? '#E9A58E' : '#F7E2CF'} roughness={0.4} /></mesh>)}
        </group>
        {/* le blastocyste : une coque de trophectoderme autour d'une cavité */}
        <mesh ref={coque} visible={false}><sphereGeometry args={[1, 20, 14]} /><meshPhysicalMaterial color="#F7E2CF" roughness={0.4} transparent opacity={0.45} depthWrite={false} /></mesh>
        <mesh ref={zone} scale={1.25}><sphereGeometry args={[1, 20, 14]} /><meshPhysicalMaterial color="#E6E0F2" transparent opacity={0.35} depthWrite={false} /></mesh>
        {/* son « fantôme » : visible à travers la paroi, pour qu'on ne le perde jamais de vue
            (dans la partie de la trompe qui traverse le muscle, puis quand il s'enfonce dans l'endomètre) */}
        <mesh renderOrder={20} scale={1.05} raycast={() => null}><sphereGeometry args={[1, 20, 14]} /><meshBasicMaterial color="#B4472F" transparent opacity={0.32} depthTest={false} depthWrite={false} /></mesh>
        <mesh ref={hcg} scale={1.6}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#E0A030" transparent opacity={0.25} emissive="#E0A030" emissiveIntensity={0.5} depthWrite={false} /></mesh>
      </group>
    </group>
  )
}

/* ======================================================= V1 le pollen */

export function ScenePollen({ v }: { v: Pilote }) {
  const cellules = useRef<Group>(null)
  // quatre loges de l'anthère ; dans chacune, des cellules mères qui deviennent des grains
  const loges = useMemo(() => [[-0.55, 0.45], [0.55, 0.45], [-0.55, -0.45], [0.55, -0.45]] as [number, number][], [])
  const mere = useMemo(() => loges.flatMap(([x, y]) => [0, 1, 2].map((k) => new Vector3(x + (k - 1) * 0.18, y + (k % 2) * 0.12 - 0.06, 0.1))), [loges])
  useFrame(() => {
    const s = v.current // 0 cellule mère, 1 méiose (tétrade), 2 microspores, 3 grain bicellulaire, 4 libéré
    if (!cellules.current) return
    cellules.current.children.forEach((g, i) => {
      const c = mere[i]
      const lib = lisse(3.4, 4, s)
      g.position.set(c.x * (1 + 1.2 * lib), c.y * (1 + 1.2 * lib) + lib * 0.6, c.z + lib * 0.8)
      const parts = g.children as Mesh[]
      // 0 : la cellule mère ; 1-4 : les quatre microspores ; 5 : noyau végétatif ; 6 : cellule générative
      parts[0].visible = s < 1
      for (let k = 1; k <= 4; k++) {
        const m = parts[k]
        m.visible = s >= 1
        const ecart = s < 2 ? 0.035 : 0.035 + 0.05 * lisse(2, 2.6, s)
        const a = (k - 1) * Math.PI / 2 + 0.6
        m.position.set(Math.cos(a) * ecart, Math.sin(a) * ecart, k % 2 ? 0.02 : -0.02)
        ;(m.material as MeshStandardMaterial).color.set(s >= 3 ? '#F2C94C' : '#E8DCC0')
      }
      parts[5].visible = parts[6].visible = s >= 3
    })
  })
  return (
    <group position={[0, 0.5, 0]} scale={1.6}>
      {/* l'anthère : quatre sacs polliniques */}
      {loges.map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0]} scale={[0.42, 0.36, 0.3]}>
          <sphereGeometry args={[1, 28, 20]} />
          <meshPhysicalMaterial color="#E7D59A" roughness={0.6} transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ))}
      <mesh position={[0, -1.1, 0]}><cylinderGeometry args={[0.06, 0.08, 1.2, 12]} /><meshStandardMaterial color="#9DBB6E" /></mesh>
      <group ref={cellules}>
        {mere.map((_, i) => (
          <group key={i}>
            <mesh><sphereGeometry args={[0.075, 14, 10]} /><meshStandardMaterial color="#D9C7A0" /></mesh>
            {[0, 1, 2, 3].map((k) => <mesh key={k}><sphereGeometry args={[0.04, 12, 8]} /><meshStandardMaterial color="#E8DCC0" /></mesh>)}
            <mesh position={[0.012, 0.008, 0.03]}><sphereGeometry args={[0.012, 8, 6]} /><meshStandardMaterial color="#8E5BB0" /></mesh>
            <mesh position={[-0.012, -0.006, 0.03]}><sphereGeometry args={[0.009, 8, 6]} /><meshStandardMaterial color="#C0392B" /></mesh>
          </group>
        ))}
      </group>
      <Titres items={[
        { pos: [-1.15, -0.45, 0], titre: 'Un sac pollinique', sous: 'l’anthère en a quatre' },
      ]} />
    </group>
  )
}

/* ================================================ V2 le sac embryonnaire */

export function SceneSac({ v }: { v: Pilote }) {
  const noyaux = useRef<Group>(null)
  const meg = useRef<Group>(null)
  // positions finales des 8 noyaux dans le sac (axe vertical : micropyle en bas)
  const fin = useMemo<[number, number, number, string][]>(() => [
    [0, -0.75, 0, '#C0392B'], [-0.2, -0.62, 0, '#6C8EBF'], [0.2, -0.62, 0, '#6C8EBF'], // oosphère, deux synergides
    [-0.08, 0.02, 0, '#E39C2E'], [0.08, 0.06, 0, '#E39C2E'], // deux noyaux polaires (cellule centrale)
    [0, 0.78, 0, '#8E8E8E'], [-0.18, 0.66, 0, '#8E8E8E'], [0.18, 0.66, 0, '#8E8E8E'], // trois antipodes
  ], [])
  useFrame(() => {
    const s = v.current // 0 cellule mère, 1 quatre mégaspores, 2 une survit, 3 mitoses, 4 sac à 7 cellules
    if (meg.current) meg.current.children.forEach((m, i) => {
      m.visible = s >= 1 && s < 3
      const meurt = i < 3 ? lisse(1.6, 2.4, s) : 0
      m.scale.setScalar(0.14 * (1 - 0.8 * meurt))
      ;((m as Mesh).material as MeshStandardMaterial).color.set(i < 3 && meurt > 0.3 ? '#9A8F86' : '#E9D9C2')
    })
    if (noyaux.current) noyaux.current.children.forEach((n, i) => {
      // 2, puis 4, puis 8 noyaux selon les trois mitoses
      const nb = s < 3 ? (s >= 2.4 ? 1 : 0) : s < 3.33 ? 2 : s < 3.66 ? 4 : 8
      n.visible = i < nb
      const f = fin[i]
      const place = lisse(3.6, 4, s)
      const pole = i < 4 ? -0.6 : 0.6
      n.position.set(f[0] * place, f[1] * place + pole * (1 - place) * (nb > 1 ? 1 : 0), 0.05)
      ;((n as Mesh).material as MeshStandardMaterial).color.set(place > 0.5 ? f[3] : '#B56FD1')
    })
  })
  return (
    <group position={[0, 0.5, 0]} scale={1.5}>
      {/* l'ovule et ses téguments */}
      <mesh scale={[0.75, 1.15, 0.7]}><sphereGeometry args={[1, 32, 24]} /><meshPhysicalMaterial color="#B9D08E" roughness={0.6} transparent opacity={0.25} depthWrite={false} /></mesh>
      <mesh scale={[0.42, 1.0, 0.4]}><sphereGeometry args={[1, 32, 24]} /><meshPhysicalMaterial color="#F3E6CC" roughness={0.5} transparent opacity={0.35} depthWrite={false} /></mesh>
      <group ref={meg}>
        {[0, 1, 2, 3].map((i) => <mesh key={i} position={[0, -0.6 + i * 0.32, 0]}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#E9D9C2" /></mesh>)}
      </group>
      <group ref={noyaux}>
        {fin.map((_, i) => <mesh key={i}><sphereGeometry args={[0.07, 14, 10]} /><meshStandardMaterial color="#B56FD1" /></mesh>)}
      </group>
    </group>
  )
}

/* ============================================== V3 la double fécondation */

export function SceneDoubleFecondation({ v }: { v: Pilote }) {
  const tube = useRef<Mesh>(null)
  const g1 = useRef<Mesh>(null)
  const g2 = useRef<Mesh>(null)
  const embryon = useRef<Mesh>(null)
  const albumen = useRef<Mesh>(null)
  const chemin = useMemo(() => new CatmullRomCurve3([
    new Vector3(0, 2.25, 0.05), new Vector3(0.05, 1.4, 0), new Vector3(-0.05, 0.4, 0), new Vector3(0.0, -0.4, 0), new Vector3(0.25, -0.9, 0.05), new Vector3(0.3, -1.25, 0.1),
  ]), [])
  const pistil = useMemo(() => new LatheGeometry([
    [0.001, -1.9], [0.7, -1.6], [0.85, -1.0], [0.7, -0.4], [0.18, 0.0], [0.13, 1.6], [0.3, 2.05], [0.32, 2.2], [0.001, 2.25],
  ].map(([r, y]) => new Vector2(r, y)), 40, Math.PI * 0.5, Math.PI), [])
  useFrame(() => {
    const p = v.current
    if (tube.current) {
      const n = Math.max(0.02, lisse(0.1, 0.7, p))
      tube.current.geometry.setDrawRange(0, Math.floor(n * 60 * 8 * 6))
    }
    const bout = chemin.getPoint(lisse(0.1, 0.7, p))
    const fus = lisse(0.75, 0.9, p)
    if (g1.current) { g1.current.visible = p > 0.1 && p < 0.92; g1.current.position.copy(bout).lerp(new Vector3(0.22, -1.42, 0.12), fus) }
    if (g2.current) { g2.current.visible = p > 0.1 && p < 0.92; g2.current.position.copy(bout).add(new Vector3(0, 0.06, 0)).lerp(new Vector3(0.32, -1.18, 0.12), fus) }
    if (embryon.current) embryon.current.scale.setScalar(p > 0.88 ? 1.4 : 1)
    if (albumen.current) albumen.current.scale.setScalar(p > 0.88 ? 1.6 : 1)
  })
  return (
    <group position={[0, 0.5, 0]}>
      <mesh geometry={pistil}><meshPhysicalMaterial color="#B9D08E" roughness={0.55} side={DoubleSide} transparent opacity={0.6} depthWrite={false} /></mesh>
      {/* l'ovule, avec son sac embryonnaire */}
      <mesh position={[0.28, -1.25, 0.1]} scale={[0.32, 0.42, 0.3]}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color="#F3E6CC" transparent opacity={0.6} depthWrite={false} /></mesh>
      <mesh ref={embryon} position={[0.22, -1.42, 0.12]}><sphereGeometry args={[0.05, 14, 10]} /><meshStandardMaterial color="#C0392B" /></mesh>
      <mesh ref={albumen} position={[0.32, -1.18, 0.12]}><sphereGeometry args={[0.06, 14, 10]} /><meshStandardMaterial color="#E39C2E" /></mesh>
      {/* le grain de pollen sur le stigmate et son tube */}
      <mesh position={[0, 2.3, 0.05]}><sphereGeometry args={[0.1, 18, 12]} /><meshStandardMaterial color="#F2C94C" /></mesh>
      <mesh ref={tube}><tubeGeometry args={[chemin, 60, 0.025, 8, false]} /><meshStandardMaterial color="#F2D77C" /></mesh>
      <mesh ref={g1}><sphereGeometry args={[0.035, 10, 8]} /><meshStandardMaterial color="#3A6FB0" /></mesh>
      <mesh ref={g2}><sphereGeometry args={[0.035, 10, 8]} /><meshStandardMaterial color="#3A6FB0" /></mesh>
    </group>
  )
}

/* ================================================ V4 du pistil au fruit */

export function SceneFruit({ v, graines }: { v: Pilote; graines: boolean }) {
  const petales = useRef<Group>(null)
  const fruit = useRef<Mesh>(null)
  const mat = useRef<MeshStandardMaterial>(null)
  const vert = useMemo(() => new Color('#6FA34A'), [])
  const rouge = useMemo(() => new Color('#D8432F'), [])
  useFrame(() => {
    const s = v.current // 0 fleur, 1 fécondée, 2 pétales tombés, 3 grossissement, 4 mûr
    if (petales.current) petales.current.children.forEach((p, i) => {
      const chute = lisse(1, 2, s)
      p.position.y = -1.2 * chute * (0.6 + (i % 3) * 0.2)
      p.rotation.z = (i / 5) * Math.PI * 2 + chute * 1.2
      p.visible = s < 2.2
    })
    if (fruit.current) {
      // sans graines, peu d'auxine : le fruit grossit beaucoup moins
      const g = lisse(1.5, 3.6, s) * (graines ? 1 : 0.35)
      fruit.current.scale.setScalar(0.18 + 1.0 * g)
    }
    if (mat.current) mat.current.color.copy(vert).lerp(rouge, lisse(3.4, 4, s))
  })
  return (
    <group position={[0, 0.4, 0]}>
      <mesh position={[0, -1.3, 0]}><cylinderGeometry args={[0.06, 0.08, 1.6, 10]} /><meshStandardMaterial color="#5E8A3A" /></mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={`s${i}`} position={[Math.cos(i * 1.256) * 0.25, -0.45, Math.sin(i * 1.256) * 0.25]} rotation={[0, -i * 1.256, 0.9]}>
          <coneGeometry args={[0.07, 0.4, 6]} /><meshStandardMaterial color="#4F7F31" />
        </mesh>
      ))}
      <group ref={petales}>
        {[0, 1, 2, 3, 4].map((i) => (
          <group key={i} rotation={[0, (i / 5) * Math.PI * 2, 0]}>
            <mesh position={[0.45, 0, 0]} rotation={[0, 0, -0.5]} scale={[0.5, 0.06, 0.25]}>
              <sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial color="#F4D03F" side={DoubleSide} />
            </mesh>
          </group>
        ))}
      </group>
      <mesh ref={fruit} position={[0, 0.05, 0]} scale={0.18}>
        <sphereGeometry args={[1, 36, 24]} />
        <meshStandardMaterial ref={mat} color="#6FA34A" roughness={0.35} />
      </mesh>
    </group>
  )
}

/* ============================================ S1 clone ou brassage */

export function SceneSexualite({ v, sexuee }: { v: Pilote; sexuee: boolean }) {
  const enfants = useRef<Group>(null)
  const teintes = useMemo(() => ['#C0392B', '#3A6FB0', '#E39C2E', '#5E8A3A', '#8E5BB0', '#D46A8C'], [])
  useFrame(() => {
    const g = Math.round(v.current) // générations affichées
    if (!enfants.current) return
    enfants.current.children.forEach((c, i) => {
      const rang = Math.floor(i / 6)
      c.visible = rang < g
      const m = (c as Mesh).material as MeshStandardMaterial
      if (sexuee) {
        // chaque descendant reçoit un mélange des allèles : une teinte différente
        const a = new Color(teintes[i % 6]), b = new Color(teintes[(i * 7 + rang) % 6])
        m.color.copy(a).lerp(b, 0.5)
      } else m.color.set('#5E8A3A')
    })
  })
  return (
    <group position={[0, 0.3, 0]}>
      <mesh position={[0, 2.0, 0]}><sphereGeometry args={[0.35, 24, 16]} /><meshStandardMaterial color={sexuee ? '#C0392B' : '#5E8A3A'} /></mesh>
      {sexuee && <mesh position={[0.9, 2.0, 0]}><sphereGeometry args={[0.35, 24, 16]} /><meshStandardMaterial color="#3A6FB0" /></mesh>}
      <group ref={enfants}>
        {Array.from({ length: 18 }).map((_, i) => {
          const rang = Math.floor(i / 6), k = i % 6
          return <mesh key={i} position={[(k - 2.5) * 0.75, 0.9 - rang * 1.0, 0]}><sphereGeometry args={[0.26, 20, 14]} /><meshStandardMaterial color="#5E8A3A" /></mesh>
        })}
      </group>
    </group>
  )
}
