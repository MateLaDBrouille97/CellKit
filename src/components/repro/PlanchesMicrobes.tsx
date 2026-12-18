import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  CatmullRomCurve3, DoubleSide, LatheGeometry, Object3D, TubeGeometry, Vector2, Vector3,
  type BufferGeometry, type Group, type InstancedMesh, type Mesh, type MeshPhysicalMaterial,
} from 'three'
import { Titres } from '@/components/Parcours3D'
import { hasard, lisse, tubeR } from './Lis3D'

/**
 * Les planches des bactéries et des champignons : division d'E. coli,
 * conjugaison, biofilm ; bourgeonnement de la levure, spores du champignon,
 * croissance du mycélium. Même niveau de détail que les autres planches ;
 * curseur d'étape de 0 à 4 (Planche.tsx).
 */
export interface Pilote { current: number }
const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
/** La scène tournée face à la caméra de la planche (placée en biais, en hauteur). */
const FACE: [number, number, number] = [0.3, 0.55, 0]

/* ================================================================ une bactérie en bâtonnet */

/** Profil d'un bâtonnet de demi-longueur a, rayon R, étranglé au milieu (c de 0 à 1) ; demi-profil y ≥ 0. */
function demiBatonnet(a: number, R: number, c: number, n = 40) {
  const pts: Vector2[] = []
  for (let i = 0; i <= n; i++) {
    const y = (i / n) * a
    const bout = y > a - R ? Math.sqrt(Math.max(0, 1 - ((y - (a - R)) / R) ** 2)) : 1
    const pince = 1 - c * Math.exp(-((y / 0.22) ** 2))
    pts.push(new Vector2(Math.max(0.0005, R * bout * pince), y))
  }
  return new LatheGeometry(pts, 32)
}

/** Une boucle de chromosome (ADN circulaire replié), le long de l'axe y. */
function boucleChromosome(L = 0.38, graine = 0) {
  return new CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => {
    const t = (i / 48) * Math.PI * 2
    return V(0.17 * Math.sin(t) + 0.05 * Math.sin(5 * t + graine), L * Math.cos(t) + 0.04 * Math.sin(7 * t), 0.09 * Math.sin(3 * t + graine))
  }), true)
}

/** Une bactérie simple (pour la conjugaison et les décors) : deux membranes, un chromosome. */
function Batonnet({ a = 0.9, R = 0.42, teinte = '#9EC3D6', chromo = '#3E6FA8' }: { a?: number; R?: number; teinte?: string; chromo?: string }) {
  const geo = useMemo(() => demiBatonnet(a, R, 0), [a, R])
  const geoInt = useMemo(() => demiBatonnet(a - 0.05, R - 0.05, 0), [a, R])
  const boucle = useMemo(() => new TubeGeometry(boucleChromosome(0.4), 160, 0.018, 6, true), [])
  return (
    <group>
      {[1, -1].map((s) => (
        <group key={s} scale={[1, s, 1]}>
          <mesh geometry={geo}><meshPhysicalMaterial color={teinte} roughness={0.25} transparent opacity={0.28} depthWrite={false} side={DoubleSide} /></mesh>
          <mesh geometry={geoInt}><meshPhysicalMaterial color={teinte} roughness={0.35} transparent opacity={0.35} depthWrite={false} /></mesh>
        </group>
      ))}
      <mesh geometry={boucle}><meshStandardMaterial color={chromo} /></mesh>
    </group>
  )
}

/* ================================================================ B1 la division d'E. coli */

export function SceneDivisionBacterie({ v }: { v: Pilote }) {
  const droite = useRef<Mesh>(null), gauche = useRef<Mesh>(null)
  const droiteI = useRef<Mesh>(null), gaucheI = useRef<Mesh>(null)
  const anneau = useRef<Mesh>(null)
  const min = useRef<Mesh>(null)
  const chA = useRef<Group>(null), chB = useRef<Group>(null)
  const copie = useRef<Mesh>(null)
  const ribo = useRef<InstancedMesh>(null)
  const cle = useRef(-1)
  const geoBoucle = useMemo(() => new TubeGeometry(boucleChromosome(0.36), 200, 0.02, 6, true), [])
  const geoCopie = useMemo(() => new TubeGeometry(boucleChromosome(0.36, 1.3), 200, 0.02, 6, true), [])
  const o = useMemo(() => new Object3D(), [])
  const R = 0.42
  useEffect(() => () => { [droite, gauche, droiteI, gaucheI].forEach((m) => m.current?.geometry.dispose()) }, [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const a = 0.95 + 0.9 * lisse(0.3, 3.2, s)
    const c = lisse(2.9, 3.85, s)
    const gap = 0.35 * lisse(3.85, 4, s)
    const k = Math.round(s * 40)
    if (k !== cle.current) {
      cle.current = k
      const g = demiBatonnet(a, R, c), gi = demiBatonnet(a - 0.05, R - 0.05, c)
      ;[droite, gauche].forEach((m) => { if (m.current) { const old = m.current.geometry; m.current.geometry = g; if (old !== g && m === gauche) old.dispose() } })
      ;[droiteI, gaucheI].forEach((m) => { if (m.current) { const old = m.current.geometry; m.current.geometry = gi; if (old !== gi && m === gaucheI) old.dispose() } })
    }
    droite.current?.parent?.position.set(0, gap, 0)
    gauche.current?.parent?.position.set(0, -gap, 0)
    if (anneau.current) {
      anneau.current.visible = s > 2.5 && s < 3.86
      const r = R * (1 - c) * 0.97 + 0.02
      anneau.current.scale.set(r, r, 1)
      ;(anneau.current.material as MeshPhysicalMaterial).opacity = lisse(2.5, 2.8, s)
    }
    // les protéines Min vont et viennent d'un pôle à l'autre : leur moyenne est minimale au milieu
    if (min.current) {
      min.current.visible = s > 1.8 && s < 3.85
      min.current.position.y = Math.sign(Math.sin(t * 1.6)) * (a - 0.35) * (0.8 + 0.2 * Math.abs(Math.sin(t * 1.6)))
      min.current.scale.set(0.34, 0.3, 0.34)
    }
    // le chromosome : une copie se fait depuis oriC, puis les deux s'écartent
    const sep = lisse(1.9, 3, s) * (a * 0.5) + gap
    if (chA.current) chA.current.position.y = -sep
    if (chB.current) { chB.current.position.y = sep; chB.current.visible = s > 0.7 }
    if (copie.current) copie.current.geometry.setDrawRange(0, Math.floor(lisse(0.7, 2, s) * 200 * 6 * 6))
    const m = ribo.current
    if (m) {
      for (let i = 0; i < 120; i++) {
        const y = (hasard(i) - 0.5) * 2 * (a - 0.25), th = hasard(i, 1) * Math.PI * 2, r = 0.32 * Math.sqrt(hasard(i, 2))
        const decal = y > 0 ? gap : -gap
        o.position.set(Math.cos(th) * r, y + decal, Math.sin(th) * r)
        o.scale.setScalar(0.022)
        o.updateMatrix(); m.setMatrixAt(i, o.matrix)
      }
      m.instanceMatrix.needsUpdate = true
    }
  })
  return (
    <group rotation={FACE} position={[0, 0.35, 0]} scale={1.15}>
      <group rotation={[0, 0, Math.PI / 2]}>
        {/* l'enveloppe : membrane externe, paroi, membrane interne (bactérie Gram négatif) */}
        <group><mesh ref={droite}><meshPhysicalMaterial color="#9EC3D6" roughness={0.2} transparent opacity={0.26} depthWrite={false} side={DoubleSide} /></mesh><mesh ref={droiteI}><meshPhysicalMaterial color="#BFD8C9" roughness={0.35} transparent opacity={0.32} depthWrite={false} /></mesh></group>
        <group scale={[1, -1, 1]}><mesh ref={gauche}><meshPhysicalMaterial color="#9EC3D6" roughness={0.2} transparent opacity={0.26} depthWrite={false} side={DoubleSide} /></mesh><mesh ref={gaucheI}><meshPhysicalMaterial color="#BFD8C9" roughness={0.35} transparent opacity={0.32} depthWrite={false} /></mesh></group>
        <instancedMesh ref={ribo} args={[undefined, undefined, 120]}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color="#B7A6C9" /></instancedMesh>
        <group ref={chA}>
          <mesh geometry={geoBoucle}><meshStandardMaterial color="#3E6FA8" /></mesh>
          <mesh position={[0, 0.37, 0]} scale={0.05}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#2F9E5A" emissive="#2F9E5A" emissiveIntensity={0.4} /></mesh>
        </group>
        <group ref={chB}>
          <mesh ref={copie} geometry={geoCopie}><meshStandardMaterial color="#5B8FCF" /></mesh>
          <mesh position={[0, 0.37, 0]} scale={0.05}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#2F9E5A" emissive="#2F9E5A" emissiveIntensity={0.4} /></mesh>
        </group>
        {/* l'anneau FtsZ au milieu, qui se resserre */}
        <mesh ref={anneau} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1, 0.06, 10, 48]} /><meshPhysicalMaterial color="#E39C2E" emissive="#E39C2E" emissiveIntensity={0.35} transparent /></mesh>
        {/* les protéines Min (MinD), en nuage à un pôle */}
        <mesh ref={min}><sphereGeometry args={[1, 20, 14]} /><meshPhysicalMaterial color="#C0392B" transparent opacity={0.22} depthWrite={false} /></mesh>
      </group>
      <Titres items={[
        { pos: [0, 1.0, 0], titre: 'Chromosome circulaire', sous: 'en vert : son origine de réplication, oriC' },
        { pos: [1.6, -0.75, 0], titre: 'Anneau FtsZ (orange)', sous: 'il se resserre au milieu' },
        { pos: [-1.7, -0.75, 0], titre: 'Protéines Min (rouge)', sous: 'elles empêchent l’anneau aux pôles' },
      ]} />
    </group>
  )
}

/* ================================================================ B2 la conjugaison */

export function SceneConjugaison({ v }: { v: Pilote }) {
  const receveuse = useRef<Group>(null)
  const pilus = useRef<Mesh>(null)
  const brin = useRef<Mesh>(null)
  const relaxase = useRef<Mesh>(null)
  const plasmideR = useRef<Mesh>(null)
  const pore = useRef<Mesh>(null)
  const teinte = useRef<Mesh>(null)
  const geoPlasmide = useMemo(() => new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * Math.PI * 2; return V(0.16 * Math.cos(t), 0.16 * Math.sin(t), 0.03 * Math.sin(3 * t)) }), true), 60, 0.022, 6, true), [])
  const chemin = useMemo(() => new CatmullRomCurve3([V(-0.95, 0.15, 0.05), V(-0.55, 0.05, 0.05), V(-0.08, 0, 0.02), V(0.3, 0.02, 0.04), V(0.75, 0.12, 0.06)]), [])
  const geoBrin = useMemo(() => new TubeGeometry(chemin, 60, 0.012, 6, false), [chemin])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    // la receveuse : d'abord à distance, tirée par le pilus qui se rétracte, puis elles se séparent
    const tire = lisse(1.5, 2.3, s), part = lisse(3.8, 4, s)
    const xR = 1.95 - 0.92 * tire + 0.5 * part
    if (receveuse.current) receveuse.current.position.x = xR
    if (pilus.current) {
      const sort = lisse(0.7, 1.4, s)
      const L = Math.max(0.01, (xR - 0.9 - 0.95) * sort + 0.02)
      pilus.current.visible = s > 0.7 && s < 2.35
      pilus.current.scale.set(1, L, 1)
      pilus.current.position.x = -0.05 + L / 2
      pilus.current.rotation.z = Math.PI / 2 + 0.04 * Math.sin(t * 3)
    }
    if (pore.current) pore.current.visible = s > 2.2 && s < 3.8
    const tr = lisse(2.5, 3.5, s)
    if (brin.current) { brin.current.visible = s > 2.5 && s < 3.95; brin.current.geometry.setDrawRange(0, Math.floor(tr * 60 * 6 * 6)) }
    if (relaxase.current) { relaxase.current.visible = s > 2.5 && s < 3.6; relaxase.current.position.copy(chemin.getPoint(Math.max(0.001, tr))) }
    if (plasmideR.current) { plasmideR.current.visible = s > 3.3; plasmideR.current.scale.setScalar(Math.max(0.01, lisse(3.3, 3.8, s))) }
    if (teinte.current) (teinte.current.material as MeshPhysicalMaterial).opacity = 0.35 * lisse(3.5, 4, s)
  })
  return (
    <group rotation={FACE} position={[-0.55, 0.35, 0]} scale={1.0}>
      {/* la donneuse : chromosome et plasmide F (orange) */}
      <group position={[-1.0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <Batonnet />
      </group>
      <mesh geometry={geoPlasmide} position={[-0.95, 0.15, 0.05]}><meshStandardMaterial color="#E08A1E" emissive="#E08A1E" emissiveIntensity={0.25} /></mesh>
      {/* le pilus sexuel */}
      <mesh ref={pilus}><cylinderGeometry args={[0.02, 0.02, 1, 8]} /><meshPhysicalMaterial color="#D9B36A" roughness={0.4} /></mesh>
      {/* le pore d'accouplement, au contact */}
      <mesh ref={pore} position={[-0.06, 0, 0.02]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.07, 0.025, 8, 24]} /><meshStandardMaterial color="#B8431F" /></mesh>
      <mesh ref={brin} geometry={geoBrin}><meshStandardMaterial color="#F2A93B" emissive="#F2A93B" emissiveIntensity={0.4} /></mesh>
      <mesh ref={relaxase} scale={0.045}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#C0392B" /></mesh>
      {/* la receveuse */}
      <group ref={receveuse}>
        <group rotation={[0, 0, Math.PI / 2]}><Batonnet teinte="#B9CFA0" chromo="#4E7F3A" /></group>
        <mesh ref={teinte} scale={[0.95, 0.42, 0.42]}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color="#F2A93B" transparent opacity={0} depthWrite={false} /></mesh>
        <mesh ref={plasmideR} geometry={geoPlasmide} position={[-0.25, 0.12, 0.05]}><meshStandardMaterial color="#E08A1E" emissive="#E08A1E" emissiveIntensity={0.25} /></mesh>
      </group>
      <Titres items={[
        { pos: [-1.0, 0.85, 0], titre: 'Donneuse', sous: 'plasmide F en orange' },
        { pos: [1.4, 0.85, 0], titre: 'Receveuse', sous: 'sans plasmide au départ' },
        { pos: [0.1, -0.8, 0], titre: 'Un seul brin passe', sous: 'guidé par la relaxase (rouge)' },
      ]} />
    </group>
  )
}

/* ================================================================ B3 le biofilm */

export function SceneBiofilm({ v }: { v: Pilote }) {
  const cells = useRef<InstancedMesh>(null)
  const domes = useRef<Group>(null)
  const o = useMemo(() => new Object3D(), [])
  const N = 150
  const AMAS = useMemo(() => [[-1.1, -0.3], [0.4, 0.4], [1.3, -0.5]] as [number, number][], [])
  const C = useMemo(() => Array.from({ length: N }, (_, i) => {
    const libre = i < 14
    const k = i % 3, [cx, cz] = AMAS[k]
    // dans un amas : des cellules en dôme, de plus en plus haut
    const r = 0.55 * Math.sqrt(hasard(i, 1)), a = hasard(i, 2) * Math.PI * 2
    const h = 0.05 + 0.9 * (1 - r / 0.55) * hasard(i, 3)
    return {
      libre, k, depart: [(hasard(i, 4) - 0.5) * 4, 0.9 + hasard(i, 5) * 1.2, (hasard(i, 6) - 0.5) * 2] as [number, number, number],
      pose: [cx + Math.cos(a) * r, 0.08 + h, cz + Math.sin(a) * r] as [number, number, number],
      naissance: libre ? 0 : 1.9 + 1.6 * (h / 0.95) * 0.7 + hasard(i, 7) * 0.6,
      part: !libre && h > 0.6 && hasard(i, 8) < 0.5,
      ry: hasard(i, 9) * Math.PI, rz: hasard(i, 10) * 1.2,
    }
  }), [AMAS])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const m = cells.current
    if (m) {
      C.forEach((c, i) => {
        let x: number, y: number, z: number, vis = true
        if (c.libre) {
          const nage = 1 - lisse(1, 1.9, s)
          const swim = V(c.depart[0] + Math.sin(t * 0.7 + i) * 0.4, c.depart[1] + Math.sin(t * 1.1 + i * 2) * 0.15, c.depart[2] + Math.cos(t * 0.6 + i) * 0.3)
          const posee = V(AMAS[c.k][0] + (hasard(i, 11) - 0.5) * 0.3, 0.08, AMAS[c.k][1] + (hasard(i, 12) - 0.5) * 0.3)
          swim.lerp(posee, 1 - nage)
          x = swim.x; y = swim.y; z = swim.z
        } else {
          vis = s > c.naissance
          x = c.pose[0]; y = c.pose[1]; z = c.pose[2]
          if (c.part) { const d = lisse(3.55, 4, s); y += d * (1.2 + hasard(i, 13)); x += d * (hasard(i, 14) - 0.5) * 1.5 + Math.sin(t + i) * 0.05 * d }
        }
        o.position.set(x, y, z)
        o.rotation.set(0, c.ry + (c.libre ? t * 0.5 : 0), Math.PI / 2 + c.rz)
        o.scale.setScalar(vis ? 1 : 0.0001)
        o.updateMatrix(); m.setMatrixAt(i, o.matrix)
      })
      m.instanceMatrix.needsUpdate = true
    }
    domes.current?.children.forEach((d) => { const g = lisse(2.8, 3.6, s); d.scale.set(g, g, g); d.visible = g > 0.01 })
  })
  return (
    <group rotation={FACE} position={[0, -0.2, 0]} scale={1.05}>
      {/* la surface (une pierre, une dent, un cathéter) */}
      <mesh position={[0, -0.05, 0]}><boxGeometry args={[4.6, 0.1, 2.4]} /><meshPhysicalMaterial color="#B9C2C6" roughness={0.7} /></mesh>
      <instancedMesh ref={cells} args={[undefined, undefined, N]}><capsuleGeometry args={[0.045, 0.13, 4, 10]} /><meshPhysicalMaterial color="#6E9DBB" roughness={0.35} /></instancedMesh>
      {/* la matrice : polysaccharides, protéines, ADN */}
      <group ref={domes}>
        {AMAS.map(([x, z], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh scale={[0.7, 1.1, 0.7]}><sphereGeometry args={[1, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#C9DDB0" roughness={0.15} transparent opacity={0.35} depthWrite={false} clearcoat={0.8} /></mesh>
          </group>
        ))}
      </group>
      <Titres items={[
        { pos: [-1.6, 1.9, 0], titre: 'Bactéries libres', sous: 'elles nagent' },
        { pos: [1.7, 1.25, 0], titre: 'Matrice', sous: 'polysaccharides, protéines, ADN' },
        { pos: [0, -0.45, 1.2], titre: 'Une surface', sous: 'pierre, dent, cathéter…' },
      ]} />
    </group>
  )
}

/* ================================================================ F1 le bourgeonnement de la levure */

export function SceneBourgeonnement({ v }: { v: Pilote }) {
  const bourgeon = useRef<Group>(null)
  const noyauM = useRef<Mesh>(null), noyauB = useRef<Mesh>(null), pont = useRef<Mesh>(null)
  const septines = useRef<Mesh>(null), cloison = useRef<Mesh>(null)
  const cicatrices = useRef<Group>(null)
  const vesicules = useRef<Group>(null)
  const D = useMemo(() => V(0.55, 0.8, 0.15).normalize(), [])
  const RM = 0.85
  const cou = useMemo(() => D.clone().multiplyScalar(RM * 0.98), [D])
  const qD = useMemo(() => new Object3D().quaternion.setFromUnitVectors(V(0, 0, 1), D), [D])
  const qCic = useMemo(() => [D.clone(), V(-0.6, 0.6, 0.5).normalize(), V(0.2, -0.3, 0.93).normalize(), V(-0.7, -0.4, 0.6).normalize()].map((p) => new Object3D().quaternion.setFromUnitVectors(V(0, 0, 1), p)), [D])
  // les cicatrices : une à l'endroit du bourgeon, les autres d'anciennes divisions
  const POS_CIC = useMemo(() => [D.clone(), V(-0.6, 0.6, 0.5).normalize(), V(0.2, -0.3, 0.93).normalize(), V(-0.7, -0.4, 0.6).normalize()], [D])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const rb = 0.62 * lisse(0.6, 2.4, s) + 0.02
    const detache = lisse(3.35, 3.85, s)
    const centreB = D.clone().multiplyScalar(RM + rb * 0.82 + detache * 0.6)
    if (bourgeon.current) { bourgeon.current.position.copy(centreB); bourgeon.current.scale.setScalar(rb); bourgeon.current.visible = s > 0.6 }
    // le noyau : au centre, gagne le col, s'étire à travers (l'enveloppe ne disparaît pas), puis se partage
    const va = lisse(1.5, 2.1, s), etire = lisse(2.1, 2.9, s)
    const pM = D.clone().multiplyScalar(0.55 * va * (1 - 0.6 * etire))
    const pB = cou.clone().lerp(centreB, etire)
    if (noyauM.current) noyauM.current.position.copy(pM)
    if (noyauB.current) { noyauB.current.visible = etire > 0.02; noyauB.current.position.copy(pB); noyauB.current.scale.setScalar(0.22 * Math.min(1, 0.4 + etire)) }
    if (pont.current) {
      pont.current.visible = etire > 0.02 && s < 2.95
      const mid = pM.clone().add(pB).multiplyScalar(0.5)
      pont.current.position.copy(mid)
      pont.current.scale.set(1, pM.distanceTo(pB), 1)
      pont.current.quaternion.setFromUnitVectors(V(0, 1, 0), pB.clone().sub(pM).normalize())
    }
    if (septines.current) { septines.current.visible = s > 0.7 && s < 3.4; septines.current.position.copy(cou) }
    if (cloison.current) { cloison.current.visible = s > 2.95 && s < 3.5; cloison.current.position.copy(cou); cloison.current.scale.setScalar(lisse(2.95, 3.3, s)) }
    cicatrices.current?.children.forEach((c, i) => {
      c.visible = i === 0 ? s > 3.5 : s > 3.7 + i * 0.08
    })
    // l'actine envoie des vésicules vers la pointe du bourgeon : la paroi s'y construit
    vesicules.current?.children.forEach((m, i) => {
      m.visible = s > 0.6 && s < 2.4
      const u = (t * 0.5 + i / 10) % 1
      m.position.copy(V(0, 0, 0).lerp(centreB.clone().add(D.clone().multiplyScalar(rb * 0.8)), u))
    })
  })
  return (
    <group rotation={FACE} position={[-0.45, -0.25, 0]} scale={0.95}>
      {/* la mère : paroi, membrane, vacuole, mitochondries */}
      <mesh scale={RM}><sphereGeometry args={[1, 40, 28]} /><meshPhysicalMaterial color="#E7D7B0" roughness={0.3} transparent opacity={0.3} depthWrite={false} /></mesh>
      <mesh scale={RM - 0.06}><sphereGeometry args={[1, 40, 28]} /><meshPhysicalMaterial color="#F4E9CF" roughness={0.4} transparent opacity={0.25} depthWrite={false} /></mesh>
      <mesh position={[-0.25, -0.2, -0.1]} scale={[0.36, 0.32, 0.3]}><sphereGeometry args={[1, 28, 18]} /><meshPhysicalMaterial color="#9CC3E0" roughness={0.1} transparent opacity={0.55} depthWrite={false} /></mesh>
      {Array.from({ length: 5 }, (_, i) => <mesh key={i} position={[(hasard(i) - 0.5) * 0.9, (hasard(i, 1) - 0.5) * 0.9, (hasard(i, 2) - 0.5) * 0.6]} rotation={[hasard(i, 3) * 3, hasard(i, 4) * 3, 0]} scale={[0.04, 0.12, 0.04]}><capsuleGeometry args={[1, 1, 4, 8]} /><meshStandardMaterial color="#D9774A" /></mesh>)}
      <mesh ref={noyauM} scale={0.24}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color="#8E6AB8" roughness={0.35} /></mesh>
      <mesh ref={noyauB}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color="#8E6AB8" roughness={0.35} /></mesh>
      <mesh ref={pont}><cylinderGeometry args={[0.07, 0.07, 1, 12]} /><meshPhysicalMaterial color="#9C7DC4" roughness={0.35} /></mesh>
      <group ref={bourgeon}>
        <mesh><sphereGeometry args={[1, 32, 22]} /><meshPhysicalMaterial color="#E7D7B0" roughness={0.3} transparent opacity={0.32} depthWrite={false} /></mesh>
      </group>
      <mesh ref={septines} quaternion={qD}><torusGeometry args={[0.22, 0.03, 8, 32]} /><meshStandardMaterial color="#2F9E5A" emissive="#2F9E5A" emissiveIntensity={0.3} /></mesh>
      <mesh ref={cloison} quaternion={qD}><circleGeometry args={[0.24, 32]} /><meshStandardMaterial color="#C9B27A" side={DoubleSide} /></mesh>
      <group ref={cicatrices}>
        {POS_CIC.map((p, i) => (
          <mesh key={i} position={p.clone().multiplyScalar(RM)} quaternion={qCic[i]}><torusGeometry args={[0.16, 0.035, 8, 28]} /><meshPhysicalMaterial color="#B89A5E" roughness={0.6} /></mesh>
        ))}
      </group>
      <group ref={vesicules}>
        {Array.from({ length: 10 }, (_, i) => <mesh key={i} scale={0.03}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#E3B53E" emissive="#E3B53E" emissiveIntensity={0.4} /></mesh>)}
      </group>
      <Titres items={[
        { pos: [-1.3, 0.9, 0], titre: 'Cellule mère', sous: 'paroi, noyau (violet), vacuole (bleu)' },
        { pos: [1.85, 1.5, 0], titre: 'Bourgeon', sous: 'la future fille' },
        { pos: [1.4, 0.35, 0], titre: 'Anneau de septines (vert)', sous: 'il marque le col' },
        { pos: [-0.6, -1.15, 0], titre: 'Cicatrices de bourgeonnement', sous: 'une par fille' },
      ]} />
    </group>
  )
}

/* ================================================================ F2 les spores du champignon */

export function SceneSporesChampignon({ v }: { v: Pilote }) {
  const basides = useRef<Group>(null)
  const geoChapeau = useMemo(() => new LatheGeometry([[0.001, 0.5], [0.5, 0.45], [0.9, 0.25], [1.05, 0.02], [0.98, -0.02], [0.2, 0.0], [0.001, 0.0]].map(([r, y]) => new Vector2(r, y)), 48, Math.PI / 2, Math.PI), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    basides.current?.children.forEach((b, bi) => {
      const centrale = bi === 2
      const decal = centrale ? 0 : (bi - 2) * 0.15
      const e = Math.max(0, s - Math.abs(decal))
      const g = b.children as Group[]
      // 0,1 : les deux noyaux du dicaryon ; 2 : le noyau fusionné ; 3..6 : les quatre noyaux de la méiose ; 7..10 : stérigmates + spores
      const fus = lisse(1, 1.6, e), meiose = lisse(2, 2.6, e), sterig = lisse(3, 3.4, e), migre = lisse(3.3, 3.6, e)
      ;[0, 1].forEach((k) => { const n = g[k]; n.visible = fus < 0.95; n.position.set((k ? 0.06 : -0.06) * (1 - fus), 0.42, 0.05) })
      g[2].visible = fus >= 0.95 && meiose < 0.05
      for (let k = 0; k < 4; k++) {
        const n = g[3 + k]
        n.visible = meiose >= 0.05 && migre < 0.98
        const a = (k / 4) * Math.PI * 2
        const p0 = V(Math.cos(a) * 0.07 * meiose, 0.42 + Math.sin(a) * 0.05 * meiose, 0.05)
        const p1 = V((k - 1.5) * 0.11, 0.86, 0.05)
        n.position.copy(p0.lerp(p1, migre))
      }
      for (let k = 0; k < 4; k++) {
        const sp = g[7 + k]
        const envol = centrale ? lisse(3.6 + k * 0.08, 3.75 + k * 0.08, e) : 0
        sp.visible = sterig > 0.02
        const base = V((k - 1.5) * 0.11, 0.86, 0.05)
        sp.position.copy(base).add(V(envol * (0.6 + k * 0.25), envol * (0.5 + 0.2 * k), envol * 0.3))
        sp.scale.setScalar(Math.max(0.01, sterig))
        const goutte = sp.children[1] as Mesh
        goutte.visible = centrale && e > 3.45 && envol < 0.05
        goutte.scale.setScalar(0.03 * lisse(3.45, 3.6, e) * (1 + 0.1 * Math.sin(t * 8)))
        const tige = sp.children[2] as Mesh
        tige.visible = envol < 0.05
      }
    })
  })
  return (
    <group rotation={FACE} position={[0.35, 0.0, 0]}>
      {/* le chapeau coupé, ses lames dessous, et le pied */}
      <group position={[-2.0, 0.9, 0]} scale={0.8}>
        <mesh geometry={geoChapeau}><meshPhysicalMaterial color="#B98A5E" roughness={0.7} side={DoubleSide} /></mesh>
        {Array.from({ length: 18 }, (_, i) => {
          const a = Math.PI / 2 + (i / 17) * Math.PI
          return <mesh key={i} position={[Math.sin(a) * 0.6, -0.06, Math.cos(a) * 0.6]} rotation={[0, a, 0]}><boxGeometry args={[0.01, 0.12, 0.8]} /><meshStandardMaterial color="#E8D8C0" /></mesh>
        })}
        <mesh position={[0, -0.75, -0.05]}><cylinderGeometry args={[0.14, 0.18, 1.5, 20]} /><meshPhysicalMaterial color="#EFE4D2" roughness={0.6} /></mesh>
        <mesh position={[0.62, -0.1, 0.1]}><torusGeometry args={[0.16, 0.012, 6, 32]} /><meshStandardMaterial color="#B8431F" /></mesh>
      </group>
      {/* une lame grossie : l'hyménium et ses basides */}
      <group position={[0.4, -0.4, 0]} scale={2.1}>
        <mesh position={[0, 0.05, -0.05]}><boxGeometry args={[1.5, 0.12, 0.3]} /><meshPhysicalMaterial color="#E8D8C0" roughness={0.7} /></mesh>
        <group ref={basides}>
          {Array.from({ length: 5 }, (_, b) => (
            <group key={b} position={[(b - 2) * 0.3, 0, 0]}>
              {/* 0,1 dicaryon ; 2 noyau 2n ; 3-6 quatre noyaux ; 7-10 spores */}
              {[0, 1].map((k) => <mesh key={k} scale={0.035}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={k ? '#3A6FB0' : '#C0392B'} /></mesh>)}
              <mesh position={[0, 0.42, 0.05]} scale={0.05}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#7B4E9A" /></mesh>
              {[0, 1, 2, 3].map((k) => <mesh key={`n${k}`} scale={0.028}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={k % 2 ? '#3A6FB0' : '#C0392B'} /></mesh>)}
              {[0, 1, 2, 3].map((k) => (
                <group key={`s${k}`}>
                  <mesh scale={[0.045, 0.065, 0.045]}><sphereGeometry args={[1, 12, 10]} /><meshPhysicalMaterial color="#8A5A3C" roughness={0.4} /></mesh>
                  <mesh position={[-0.03, -0.04, 0.02]}><sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#BFE0F0" roughness={0.05} transparent opacity={0.8} /></mesh>
                  <mesh position={[0, -0.07, 0]}><cylinderGeometry args={[0.006, 0.012, 0.06, 6]} /><meshStandardMaterial color="#E9DDC8" /></mesh>
                </group>
              ))}
              {/* la baside elle-même, en massue */}
              <mesh position={[0, 0.42, 0]} scale={[0.1, 0.42, 0.1]}><sphereGeometry args={[1, 18, 14]} /><meshPhysicalMaterial color="#F2E8D8" roughness={0.4} transparent opacity={0.55} depthWrite={false} /></mesh>
            </group>
          ))}
        </group>
      </group>
      <Titres items={[
        { pos: [-2.0, 1.7, 0], titre: 'Le chapeau', sous: 'ses lames, dessous' },
        { pos: [-0.9, 1.4, 0], titre: 'Une baside', sous: 'deux noyaux (rouge, bleu) qui fusionnent' },
        { pos: [1.9, 1.6, 0], titre: 'Goutte de Buller', sous: 'elle catapulte la spore' },
      ]} />
    </group>
  )
}

/* ================================================================ F3 le mycélium */

interface Branche { geo: BufferGeometry; t0: number; t1: number; septes: Vector3[] }

export function SceneMycelium({ v }: { v: Pilote }) {
  const reseau = useRef<Group>(null)
  const septes = useRef<Group>(null)
  const pointe = useRef<Group>(null)
  const ves = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  // un réseau déterministe : deux hyphes primaires, des ramifications, des fusions (anastomoses)
  const branches = useMemo<Branche[]>(() => {
    const B: Branche[] = []
    const ajoute = (pts: Vector3[], t0: number, t1: number) => {
      const c = new CatmullRomCurve3(pts)
      B.push({ geo: tubeR(c, (u) => 0.03 - 0.008 * u, 80, 6), t0, t1, septes: [0.3, 0.55].map((u) => c.getPointAt(u)) })
      return c
    }
    const p1 = ajoute([V(0, 0.04, 0), V(0.6, 0.04, 0.15), V(1.3, 0.04, 0.05), V(2.0, 0.04, 0.3)], 1, 3.2)
    const p2 = ajoute([V(0, 0.04, 0), V(-0.6, 0.04, -0.1), V(-1.3, 0.04, 0.1), V(-2.0, 0.04, -0.15)], 1.1, 3.3)
    for (let k = 0; k < 4; k++) {
      const src = k % 2 ? p2 : p1, u = 0.35 + 0.15 * Math.floor(k / 2)
      const a = src.getPointAt(u), sgn = k < 2 ? 1 : -1
      ajoute([a, a.clone().add(V(0.15, 0, 0.35 * sgn)), a.clone().add(V(0.3 * (k % 2 ? -1 : 1), 0, 0.8 * sgn))], 2.4 + k * 0.1, 3.6)
    }
    // deux fusions : des pointes qui se rejoignent
    ajoute([p1.getPointAt(0.8), V(1.4, 0.04, 0.7), V(0.9, 0.04, 0.95)], 3.4, 4)
    ajoute([p2.getPointAt(0.75), V(-1.3, 0.04, -0.7), V(-0.8, 0.04, -0.85)], 3.45, 4)
    return B
  }, [])
  const particules = useMemo(() => Array.from({ length: 70 }, (_, i) => [(hasard(i) - 0.5) * 4.6, -0.02, (hasard(i, 1) - 0.5) * 2.6, 0.04 + 0.08 * hasard(i, 2)] as [number, number, number, number]), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    reseau.current?.children.forEach((m, i) => {
      const b = branches[i]
      const u = lisse(b.t0, b.t1, s)
      ;(m as Mesh).visible = u > 0.01
      ;(m as Mesh).geometry.setDrawRange(0, Math.floor(u * 80 * 6 * 6))
    })
    septes.current?.children.forEach((c, i) => { c.visible = s > 2.6 + (i % 4) * 0.15 })
    if (pointe.current) { pointe.current.visible = s > 1.8; pointe.current.scale.setScalar(lisse(1.8, 2.3, s)) }
    const m = ves.current
    if (m) {
      for (let i = 0; i < 60; i++) {
        const u = (t * 0.35 + hasard(i)) % 1
        o.position.set(-0.9 + u * 0.95 + (hasard(i, 1) - 0.5) * 0.05, (hasard(i, 2) - 0.5) * 0.22 * (1 - u * 0.7), (hasard(i, 3) - 0.5) * 0.1)
        o.scale.setScalar(0.022)
        o.updateMatrix(); m.setMatrixAt(i, o.matrix)
      }
      m.instanceMatrix.needsUpdate = true
    }
  })
  return (
    <group rotation={FACE} position={[0, -0.3, 0]}>
      {/* le sol et ses grains */}
      <mesh position={[0, -0.06, 0]}><boxGeometry args={[4.8, 0.08, 2.8]} /><meshPhysicalMaterial color="#8B6B47" roughness={1} /></mesh>
      {particules.map(([x, y, z, r], i) => <mesh key={i} position={[x, y + r * 0.5, z]} scale={r}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color={i % 3 ? '#A8865C' : '#7A5C3C'} flatShading /></mesh>)}
      {/* la spore de départ */}
      <mesh position={[0, 0.07, 0]} scale={[0.09, 0.07, 0.07]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#5E4630" roughness={0.5} /></mesh>
      <group ref={reseau}>
        {branches.map((b, i) => <mesh key={i} geometry={b.geo}><meshPhysicalMaterial color="#F3EEE2" roughness={0.35} sheen={0.5} sheenColor="#FFFFFF" /></mesh>)}
      </group>
      <group ref={septes}>
        {branches.flatMap((b, i) => b.septes.map((p, k) => <mesh key={`${i}${k}`} position={p} scale={[0.04, 0.04, 0.04]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#C9B48A" /></mesh>))}
      </group>
      {/* zoom sur une pointe : les vésicules convergent vers le Spitzenkörper */}
      <group ref={pointe} position={[0.9, 1.35, 0.3]}>
        <mesh rotation={[0, 0, -Math.PI / 2]} position={[-0.3, 0, 0]}><capsuleGeometry args={[0.18, 1.3, 8, 24]} /><meshPhysicalMaterial color="#F3EEE2" roughness={0.2} transparent opacity={0.4} depthWrite={false} /></mesh>
        <mesh position={[0.2, 0, 0]} scale={[0.07, 0.07, 0.07]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#E3B53E" emissive="#E3B53E" emissiveIntensity={0.6} /></mesh>
        <instancedMesh ref={ves} args={[undefined, undefined, 60]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#E9C15A" /></instancedMesh>
        {/* un septum percé, derrière la pointe */}
        <mesh position={[-0.75, 0, 0]} rotation={[0, Math.PI / 2, 0]}><ringGeometry args={[0.04, 0.18, 24]} /><meshStandardMaterial color="#C9B48A" side={DoubleSide} /></mesh>
        <mesh position={[-1.6, -0.55, -0.3]}><torusGeometry args={[0.05, 0.008, 6, 16]} /><meshStandardMaterial color="#B8431F" /></mesh>
      </group>
      <Titres items={[
        { pos: [0, -0.5, 1.4], titre: 'La spore germe', sous: 'puis les hyphes se ramifient' },
        { pos: [1.35, 2.0, 0.3], titre: 'La pointe, grossie', sous: 'Spitzenkörper (jaune) et vésicules' },
        { pos: [-0.2, 1.75, 0.3], titre: 'Septum percé', sous: 'le cytoplasme circule' },
      ]} />
    </group>
  )
}

