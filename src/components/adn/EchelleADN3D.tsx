import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { CatmullRomCurve3, Color, Object3D, TubeGeometry, Vector3, type Group, type InstancedMesh } from 'three'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { hasard, lisse, tubeR } from '@/components/repro/Lis3D'

/**
 * L'ADN à cinq niveaux de repliement : la double hélice (2 nm), le collier de
 * nucléosomes (11 nm), la chromatine compacte d'une cellule qui ne se divise
 * pas, les boucles d'un chromosome qui se forme, le chromosome métaphasique.
 * Chaque niveau est ramené à la même taille à l'écran ; la page dit l'échelle.
 * Sur la double hélice, trois machines se posent : on les clique.
 */

export type Machine = 'replication' | 'transcription' | 'crispr'
const o = new Object3D()
const BASES = ['#E2B93B', '#5FA77A', '#D9784F', '#4F7FC0']

/* ----------------------------------------------------- niveau 0 : la double hélice */

function DoubleHelice({ onMachine, survol, setSurvol }: { onMachine?: (m: Machine) => void; survol: Machine | null; setSurvol: (m: Machine | null) => void }) {
  // 1 unité = 1 nm : 2 nm de large, un tour tous les 3,4 nm, 10 paires par tour
  const L = 34, R = 1, PAS = 3.4
  const { g1, g2, n } = useMemo(() => {
    const p1: Vector3[] = [], p2: Vector3[] = []
    for (let i = 0; i <= 400; i++) {
      const x = -L / 2 + (i / 400) * L, a = (x / PAS) * Math.PI * 2
      p1.push(new Vector3(x, R * Math.cos(a), R * Math.sin(a)))
      p2.push(new Vector3(x, R * Math.cos(a + 2.2), R * Math.sin(a + 2.2)))
    }
    return { g1: new TubeGeometry(new CatmullRomCurve3(p1), 400, 0.16, 8), g2: new TubeGeometry(new CatmullRomCurve3(p2), 400, 0.16, 8), n: Math.round(L / 0.34) }
  }, [])
  const barreaux = useRef<InstancedMesh>(null)
  const tout = useRef<Group>(null)
  const arn = useMemo(() => {
    const pts: Vector3[] = []
    for (let i = 0; i <= 30; i++) pts.push(new Vector3(0.6 + i * 0.12 + Math.sin(i * 0.6) * 0.3, 1.8 + i * 0.16, 0.4 * Math.cos(i * 0.5)))
    return new TubeGeometry(new CatmullRomCurve3(pts), 60, 0.12, 6)
  }, [])
  const col = useMemo(() => new Color(), [])
  useFrame(({ clock }) => {
    if (tout.current) tout.current.rotation.x = clock.elapsedTime * 0.25
    if (barreaux.current && !barreaux.current.userData.ok) {
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + (i + 0.5) * 0.34, a = (x / PAS) * Math.PI * 2 + 1.1
        o.position.set(x, R * 0.55 * Math.cos(a), R * 0.55 * Math.sin(a)); o.rotation.set(a, 0, 0); o.scale.set(0.09, 1.7, 0.09); o.updateMatrix()
        barreaux.current.setMatrixAt(i, o.matrix); barreaux.current.setColorAt(i, col.set(BASES[Math.floor(hasard(i) * 4)]))
      }
      barreaux.current.instanceMatrix.needsUpdate = true
      if (barreaux.current.instanceColor) barreaux.current.instanceColor.needsUpdate = true
      barreaux.current.userData.ok = true
    }
  })
  const machine = (m: Machine, x: number, couleur: string, forme: 'boule' | 'ovale' | 'pince', titre: string) => {
    const actif = survol === m
    const evts = {
      onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setSurvol(m); document.body.style.cursor = 'pointer' },
      onPointerOut: () => { setSurvol(null); document.body.style.cursor = '' },
      onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta <= 4) onMachine?.(m) },
    }
    return (
      <group position={[x, 0, 0]}>
        <mesh {...evts} scale={forme === 'ovale' ? [1.9, 1.5, 1.5] : forme === 'pince' ? [1.5, 1.7, 1.2] : [1.45, 1.45, 1.45]}>
          <sphereGeometry args={[1, 32, 24]} />
          <meshPhysicalMaterial color={couleur} roughness={0.35} clearcoat={0.4} transparent opacity={actif ? 0.95 : 0.78} emissive={couleur} emissiveIntensity={actif ? 0.35 : 0.05} />
        </mesh>
        <Etiquette position={[0, -2.8, 0]} couleur={couleur} fort={actif}>{titre}</Etiquette>
      </group>
    )
  }
  return (
    <group scale={0.24}>
      <group ref={tout}>
        <mesh geometry={g1}><meshPhysicalMaterial color="#3E5C9A" roughness={0.4} clearcoat={0.5} /></mesh>
        <mesh geometry={g2}><meshPhysicalMaterial color="#B8431F" roughness={0.4} clearcoat={0.5} /></mesh>
        <instancedMesh ref={barreaux} args={[undefined, undefined, n]}><cylinderGeometry args={[1, 1, 1, 6]} /><meshStandardMaterial color="#ffffff" roughness={0.5} /></instancedMesh>
      </group>
      {machine('replication', -11, '#C99A1E', 'boule', '① Réplication')}
      {machine('transcription', 0, '#7A5FA8', 'ovale', '② Transcription')}
      <mesh geometry={arn}><meshPhysicalMaterial color="#2F7B49" roughness={0.4} /></mesh>
      {machine('crispr', 11, '#C9472B', 'pince', '③ CRISPR-Cas9')}
    </group>
  )
}

/* ---------------------------------------------------- niveau 1 : les nucléosomes */

/** Un nucléosome : un octamère d'histones (disque de 11 nm × 6 nm), l'ADN en un peu moins de deux tours. */
function Nucleosome({ p, rot = 0 }: { p: [number, number, number]; rot?: number }) {
  const geo = useMemo(() => {
    const pts: Vector3[] = []
    for (let i = 0; i <= 80; i++) { const a = (i / 80) * Math.PI * 2 * 1.65 - Math.PI * 0.8; pts.push(new Vector3(5.2 * Math.cos(a), -2 + (i / 80) * 4, 5.2 * Math.sin(a))) }
    return new TubeGeometry(new CatmullRomCurve3(pts), 120, 1, 8)
  }, [])
  return (
    <group position={p} rotation={[Math.PI / 2, rot, 0]}>
      <mesh scale={[4.2, 2.9, 4.2]}><cylinderGeometry args={[1, 1, 1, 32]} /><meshPhysicalMaterial color="#E8C5A0" roughness={0.5} clearcoat={0.3} /></mesh>
      <mesh geometry={geo}><meshPhysicalMaterial color="#3E5C9A" roughness={0.4} clearcoat={0.4} /></mesh>
    </group>
  )
}
function Collier() {
  const tout = useRef<Group>(null)
  const N = 5, ESP = 22
  const lien = useMemo(() => {
    const pts: Vector3[] = []
    for (let k = 0; k < N - 1; k++) { const x0 = -((N - 1) * ESP) / 2 + k * ESP; pts.push(new Vector3(x0 + 3, 2, 5), new Vector3(x0 + ESP / 2, 3 * Math.sin(k), 7), new Vector3(x0 + ESP - 3, -2, 5)) }
    return new TubeGeometry(new CatmullRomCurve3(pts), 200, 1, 8)
  }, [])
  useFrame(({ clock }) => { if (tout.current) tout.current.rotation.x = Math.sin(clock.elapsedTime * 0.3) * 0.3 })
  return (
    <group scale={0.042}>
      <group ref={tout}>
        {Array.from({ length: N }).map((_, k) => <Nucleosome key={k} p={[-((N - 1) * ESP) / 2 + k * ESP, 0, 0]} rot={k * 0.7} />)}
        <mesh geometry={lien}><meshPhysicalMaterial color="#3E5C9A" roughness={0.4} /></mesh>
      </group>
      <Etiquette position={[-((N - 1) * ESP) / 2, -11, 0]} couleur="#8A5A3A">Histones (octamère)</Etiquette>
      <Etiquette position={[((N - 1) * ESP) / 2, 12, 0]} couleur="#3E5C9A">ADN de liaison</Etiquette>
    </group>
  )
}

/* ------------------------------------------- niveau 2 : la chromatine, en interphase */

/** Une chaîne de nucléosomes repliée sans ordre régulier : pas de fibre de 30 nm bien rangée (Ou et al. 2017). */
function Chromatine() {
  const m = useRef<InstancedMesh>(null)
  const N = 260
  const pos = useMemo(() => {
    const a: Vector3[] = []; const p = new Vector3(), d = new Vector3(1, 0, 0)
    for (let i = 0; i < N; i++) {
      d.x += (hasard(i, 1) - 0.5) * 1.4; d.y += (hasard(i, 2) - 0.5) * 1.4; d.z += (hasard(i, 3) - 0.5) * 1.4; d.normalize()
      p.addScaledVector(d, 0.42)
      if (p.length() > 3) p.multiplyScalar(0.9) // la chaîne reste dans son domaine
      a.push(p.clone())
    }
    return a
  }, [])
  const chaine = useMemo(() => new TubeGeometry(new CatmullRomCurve3(pos), N * 2, 0.05, 6), [pos])
  useFrame(({ clock }) => {
    if (!m.current) return
    const t = clock.elapsedTime
    pos.forEach((p, i) => { o.position.copy(p).addScalar(0.02 * Math.sin(t * 1.5 + i)); o.rotation.set(hasard(i, 4) * 3, hasard(i, 5) * 3, 0); o.scale.set(0.2, 0.11, 0.2); o.updateMatrix(); m.current!.setMatrixAt(i, o.matrix) })
    m.current.instanceMatrix.needsUpdate = true
    m.current.rotation.y = t * 0.1
  })
  return (
    <group scale={0.62}>
      <instancedMesh ref={m} args={[undefined, undefined, N]}><cylinderGeometry args={[1, 1, 1, 14]} /><meshPhysicalMaterial color="#C9A78A" roughness={0.5} /></instancedMesh>
      <mesh geometry={chaine}><meshStandardMaterial color="#3E5C9A" /></mesh>
    </group>
  )
}

/* ---------------------------------------------- niveau 3 : les boucles, en prophase */

/** Des boucles qui partent d'un axe de condensines enroulé en escalier (Gibcus et al. 2018). */
function Boucles() {
  const tout = useRef<Group>(null)
  const geos = useMemo(() => Array.from({ length: 34 }, (_, k) => {
    const y = -3.2 + k * 0.2, a = k * 0.75
    const axe = new Vector3(0.35 * Math.cos(a), y, 0.35 * Math.sin(a))
    const dir = new Vector3(Math.cos(a), 0, Math.sin(a))
    const lon = 1.2 + 0.5 * hasard(k, 2)
    const pts = [axe, axe.clone().addScaledVector(dir, lon * 0.6).add(new Vector3(0, 0.18, 0)), axe.clone().addScaledVector(dir, lon).add(new Vector3(0, 0.05, 0)),
      axe.clone().addScaledVector(dir, lon * 0.6).add(new Vector3(0, -0.12, 0)), axe.clone().add(new Vector3(0, 0.03, 0))]
    return new TubeGeometry(new CatmullRomCurve3(pts, true), 40, 0.045, 6, true)
  }), [])
  const axe = useMemo(() => {
    const pts: Vector3[] = []
    for (let k = 0; k <= 34; k++) { const a = k * 0.75; pts.push(new Vector3(0.35 * Math.cos(a), -3.2 + k * 0.2, 0.35 * Math.sin(a))) }
    return new TubeGeometry(new CatmullRomCurve3(pts), 120, 0.09, 8)
  }, [])
  useFrame(({ clock }) => { if (tout.current) tout.current.rotation.y = clock.elapsedTime * 0.2 })
  return (
    <group ref={tout} scale={0.62}>
      <mesh geometry={axe}><meshPhysicalMaterial color="#D98B3A" roughness={0.4} emissive="#D98B3A" emissiveIntensity={0.2} /></mesh>
      {geos.map((g, k) => <mesh key={k} geometry={g}><meshPhysicalMaterial color={k % 2 ? '#6E58A0' : '#8C76B8'} roughness={0.45} /></mesh>)}
      <Etiquette position={[0, 3.8, 0]} couleur="#B26A1E">Axe de condensines</Etiquette>
    </group>
  )
}

/* --------------------------------------------- niveau 4 : le chromosome métaphasique */

function Chromosome() {
  const tout = useRef<Group>(null)
  const g = useMemo(() => [-1, 1].map((sg) => {
    const c = new CatmullRomCurve3([new Vector3(sg * 0.5, -2.9, 0), new Vector3(sg * 0.62, -1.5, 0), new Vector3(sg * 0.3, 0.1, 0), new Vector3(sg * 0.55, 1.2, 0), new Vector3(sg * 0.45, 2.2, 0)])
    // épaisse, bosselée par ses boucles, étranglée au centromère, arrondie aux bouts
    const r = (u: number) => {
      const bout = Math.min(1, Math.sin(Math.PI * u) * 3)
      const taille = 1 - 0.45 * Math.exp(-((u - 0.55) ** 2) / 0.004)
      return 0.42 * bout * taille * (1 + 0.06 * Math.sin(u * 90 + sg))
    }
    return tubeR(c, r, 160, 24)
  }), [])
  useFrame(({ clock }) => { if (tout.current) tout.current.rotation.y = Math.sin(clock.elapsedTime * 0.4) * 0.5 })
  return (
    <group ref={tout} scale={0.75}>
      {g.map((x, i) => <mesh key={i} geometry={x}><meshPhysicalMaterial color={i ? '#8C76B8' : '#7A5FA8'} roughness={0.6} sheen={0.6} sheenColor="#E9DDF7" /></mesh>)}
      {[-1, 1].map((sg) => <mesh key={sg} position={[sg * 0.52, 0.1, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.2, 0.07, 0.2]}><cylinderGeometry args={[1, 1, 1, 18]} /><meshStandardMaterial color="#D4542A" /></mesh>)}
      <Etiquette position={[1.6, 1.8, 0]} couleur="#5F4B8B">Chromatide sœur</Etiquette>
      <Etiquette position={[1.6, 0.1, 0]} couleur="#B8431F">Centromère, kinétochores</Etiquette>
    </group>
  )
}

/* ---------------------------------------------------------------- la scène */

export const NIVEAUX_ADN = [
  { nom: 'Double hélice', taille: '2 nm' },
  { nom: 'Nucléosomes', taille: '11 nm' },
  { nom: 'Chromatine', taille: '5 à 24 nm, repliée' },
  { nom: 'Boucles', taille: '≈ 60 à 400 kb par boucle' },
  { nom: 'Chromosome', taille: '≈ 700 nm de large' },
] as const

/** Un niveau qui arrive : il grandit en un instant, pour qu'on sente le changement d'échelle. */
function Arrivee({ children, sens }: { children: ReactNode; sens: number }) {
  const g = useRef<Group>(null)
  const t = useRef(0)
  useFrame((_, dt) => {
    t.current = Math.min(1, t.current + dt * 2.2)
    const k = lisse(0, 1, t.current)
    // en montant (repliement), le niveau précédent devient un détail : on arrive de plus grand ; en descendant, de plus petit
    if (g.current) g.current.scale.setScalar(sens >= 0 ? 1.8 - 0.8 * k : 0.45 + 0.55 * k)
  })
  return <group ref={g}>{children}</group>
}

export function EchelleADN3D({ niveau, onMachine }: { niveau: number; onMachine?: (m: Machine) => void }) {
  const [survol, setSurvol] = useState<Machine | null>(null)
  const avant = useRef(niveau)
  const sens = niveau - avant.current
  avant.current = niveau
  const enfants = [
    <DoubleHelice key={0} onMachine={onMachine} survol={survol} setSurvol={setSurvol} />,
    <Collier key={1} />, <Chromatine key={2} />, <Boucles key={3} />, <Chromosome key={4} />,
  ]
  // un seul niveau monté à la fois : les étiquettes des autres ne traînent pas à l'écran
  return (
    <group>
      <Amorce />
      <Arrivee key={niveau} sens={sens}>{enfants[Math.max(0, Math.min(4, niveau))]}</Arrivee>
    </group>
  )
}
