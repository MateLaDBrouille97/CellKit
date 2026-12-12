import { forwardRef, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { CatmullRomCurve3, DoubleSide, Vector2, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { ABS, CAOUTCHOUC, INOX, LAME_ACIER, PP, VERRE, liquide } from './kit'

/**
 * Le reste du matériel, aux cotes réelles (1 unité = 10 cm). Origines : là où
 * la main ou le geste s'en sert (pointe des outils, fond des récipients).
 */

const lathe = (pts: [number, number][]) => pts.map(([x, y]) => new Vector2(x, y))
type R = MutableRefObject<number>

/* --------------------------------------------------------------- flacons */

/** Flacon compte-gouttes de 30 mL : 7 cm, bouchon à pipette. Origine au fond. */
export function FlaconGouttes({ couleur, etiquette = '#F1EEE4' }: { couleur: string; etiquette?: string }) {
  const corps = useMemo(() => lathe([
    [0.0001, 0], [0.14, 0], [0.155, 0.012], [0.16, 0.05], [0.16, 0.5], [0.15, 0.56],
    [0.09, 0.62], [0.065, 0.64], [0.065, 0.69], [0.0001, 0.69],
  ]), [])
  return (
    <group>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[corps, 36]} />
        <meshPhysicalMaterial {...VERRE} color="#B9A27C" transmission={0.62} thickness={0.08} roughness={0.1} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.145, 0.145, 0.46, 32]} />
        <meshPhysicalMaterial {...liquide(couleur, 0.15)} />
      </mesh>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.162, 0.162, 0.2, 36, 1, true]} />
        <meshStandardMaterial color={etiquette} roughness={0.9} side={DoubleSide} />
      </mesh>
      {/* le bouchon-pipette : bague à vis et tétine souple */}
      <mesh position={[0, 0.72, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.075, 0.07, 24]} />
        <meshStandardMaterial color="#1D2122" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.82, 0]} castShadow>
        <capsuleGeometry args={[0.045, 0.1, 6, 16]} />
        <meshStandardMaterial {...CAOUTCHOUC} color="#2A2D2E" />
      </mesh>
    </group>
  )
}

/** Pissette de lavage (eau distillée) : 250 mL, bec recourbé. */
export function Pissette() {
  const corps = useMemo(() => lathe([[0.0001, 0], [0.3, 0], [0.31, 0.03], [0.31, 1.0], [0.2, 1.12], [0.1, 1.18], [0.0001, 1.18]]), [])
  return (
    <group>
      <mesh castShadow><latheGeometry args={[corps, 32]} /><meshPhysicalMaterial {...PP} transmission={0.6} /></mesh>
      <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.29, 0.29, 0.85, 30]} /><meshPhysicalMaterial {...liquide('#DCEAF0', 0)} /></mesh>
      <mesh position={[0, 1.22, 0]}><cylinderGeometry args={[0.1, 0.1, 0.08, 20]} /><meshStandardMaterial color="#E0E0D8" roughness={0.5} /></mesh>
      <mesh position={[0.14, 1.32, 0]} rotation={[0, 0, -0.9]}><cylinderGeometry args={[0.012, 0.012, 0.4, 10]} /><meshPhysicalMaterial {...PP} /></mesh>
    </group>
  )
}

/* ------------------------------------------------------------ coloration */

/** Le pont de coloration : deux baguettes de verre au-dessus d'un bac. */
export function PontColoration() {
  return (
    <group>
      <RoundedBox args={[1.6, 0.16, 0.9]} radius={0.04} smoothness={3} position={[0, 0.08, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...ABS} color="#E8E6E0" />
      </RoundedBox>
      <mesh position={[0, 0.155, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.48, 0.78]} />
        <meshPhysicalMaterial color="#C9C3D8" roughness={0.3} clearcoat={0.6} />
      </mesh>
      {[-0.08, 0.08].map((z) => (
        <mesh key={z} position={[0, 0.2, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 1.5, 12]} />
          <meshPhysicalMaterial {...VERRE} />
        </mesh>
      ))}
    </group>
  )
}

/** Bocal de coloration (Coplin), 9 cm, avec son bain. Origine au fond. */
export function Bocal({ couleur }: { couleur: string }) {
  const corps = useMemo(() => lathe([[0.0001, 0], [0.3, 0], [0.33, 0.02], [0.33, 0.85], [0.35, 0.88], [0.35, 0.92], [0.31, 0.92], [0.31, 0.05], [0.0001, 0.05]]), [])
  return (
    <group>
      <mesh castShadow receiveShadow><latheGeometry args={[corps, 40]} />
        <meshPhysicalMaterial {...VERRE} thickness={0.04} side={DoubleSide} /></mesh>
      <mesh position={[0, 0.38, 0]}><cylinderGeometry args={[0.305, 0.305, 0.66, 36]} />
        <meshPhysicalMaterial {...liquide(couleur, 0.12)} /></mesh>
    </group>
  )
}

/** Verre de montre, 6 cm. Origine au fond. */
export function VerreMontreReel({ couleur }: { couleur?: string }) {
  const coque = useMemo(() => {
    const pts: [number, number][] = []
    for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push([t * 0.3, 0.07 * (1 - Math.cos(t * Math.PI * 0.6)) * 1.6]) }
    return lathe(pts)
  }, [])
  const bain = useMemo(() => {
    const pts: [number, number][] = []
    for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([t * 0.24, 0.006 + 0.07 * (1 - Math.cos(t * 0.8 * Math.PI * 0.6)) * 1.6 * 0.75]) }
    pts.push([0.0001, pts[pts.length - 1][1]])
    return lathe(pts)
  }, [])
  return (
    <group>
      <mesh castShadow receiveShadow><latheGeometry args={[coque, 36]} />
        <meshPhysicalMaterial {...VERRE} thickness={0.02} side={DoubleSide} /></mesh>
      {couleur && <mesh><latheGeometry args={[bain, 32]} />
        <meshPhysicalMaterial {...liquide(couleur, 0.1)} side={DoubleSide} /></mesh>}
    </group>
  )
}

/* ------------------------------------------------------------ outils fins */

/** Pinceau fin : origine à la pointe des poils, le manche file vers +Y. */
export function Pinceau() {
  return (
    <group>
      <mesh position={[0, 0.05, 0]}>
        <coneGeometry args={[0.014, 0.1, 14]} />
        <meshStandardMaterial color="#5A3E28" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.13, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.015, 0.07, 16]} />
        <meshStandardMaterial {...INOX} />
      </mesh>
      <mesh position={[0, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.03, 1.4, 16]} />
        <meshPhysicalMaterial color="#8C2F25" roughness={0.35} clearcoat={0.7} />
      </mesh>
    </group>
  )
}

/** Pince fine de 11 cm : origine entre les deux pointes, vers +Y. `ouvert` en référence. */
export function PinceFine({ ouvert }: { ouvert?: R }) {
  const a = useRef<Group>(null)
  const b = useRef<Group>(null)
  useFrame(() => {
    const o = ouvert?.current ?? 0.2
    if (a.current) a.current.rotation.z = 0.012 + o * 0.05
    if (b.current) b.current.rotation.z = -0.012 - o * 0.05
  })
  const branche = (
    <mesh position={[0, -0.55, 0]} castShadow>
      <boxGeometry args={[0.012, 1.1, 0.03]} />
      <meshStandardMaterial {...INOX} />
    </mesh>
  )
  return (
    <group>
      {/* les deux branches, articulées à l'arrière (y = 1.1) */}
      <group position={[0, 1.1, 0]}>
        <group ref={a}><group position={[0.008, 0, 0]}>{branche}</group></group>
        <group ref={b}><group position={[-0.008, 0, 0]}>{branche}</group></group>
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[0.04, 0.05, 0.032]} />
          <meshStandardMaterial {...INOX} />
        </mesh>
      </group>
    </group>
  )
}

/** Lame de rasoir à un tranchant, 43 × 22 mm. Origine au milieu du tranchant. */
export function RasoirReel() {
  return (
    <group>
      <mesh position={[0, 0, -0.11]} castShadow>
        <boxGeometry args={[0.43, 0.002, 0.2]} />
        <meshStandardMaterial {...LAME_ACIER} />
      </mesh>
      <mesh position={[0, 0, -0.005]} rotation={[0.25, 0, 0]}>
        <boxGeometry args={[0.43, 0.0012, 0.018]} />
        <meshStandardMaterial {...LAME_ACIER} roughness={0.02} />
      </mesh>
      <mesh position={[0, 0.003, -0.205]} castShadow>
        <boxGeometry args={[0.44, 0.012, 0.03]} />
        <meshStandardMaterial color="#8A908E" roughness={0.4} metalness={0.8} />
      </mesh>
    </group>
  )
}

/** Moelle de sureau, 4 cm, fendue, la tige au centre. Origine au milieu de la face du haut. */
export function Moelle() {
  return (
    <group>
      <mesh position={[0, -0.2, 0]} castShadow>
        <cylinderGeometry args={[0.065, 0.065, 0.4, 28]} />
        <meshStandardMaterial color="#E4DEC4" roughness={0.95} />
      </mesh>
      <mesh position={[0, -0.198, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.404, 18]} />
        <meshStandardMaterial color="#86A24A" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.0015, 0]}>
        <cylinderGeometry args={[0.064, 0.064, 0.002, 28]} />
        <meshPhysicalMaterial color="#EFEADA" roughness={0.3} clearcoat={0.6} />
      </mesh>
    </group>
  )
}

/** Une coupe fine : un disque presque transparent, la tige verte au centre. */
export const Coupe = forwardRef<Mesh, { couleur?: string; rayon?: number }>(function Coupe({ couleur = '#E6EED8', rayon = 0.06 }, ref) {
  return (
    <mesh ref={ref} castShadow>
      <cylinderGeometry args={[rayon, rayon, 0.002, 28]} />
      <meshPhysicalMaterial color={couleur} transmission={0.45} thickness={0.004} roughness={0.35} />
    </mesh>
  )
})

/* -------------------------------------------------------- biologie mol. */

/** Barrette de 8 tubes PCR de 0,2 mL, pas de 9 mm. Origine au fond du premier tube. */
export function BarrettePCR({ niveau = 0.3, couleur = '#E4EDF2', ouvert = 0 }: { niveau?: number; couleur?: string; ouvert?: number }) {
  const corps = useMemo(() => lathe([[0.001, 0], [0.008, 0.01], [0.022, 0.06], [0.03, 0.15], [0.031, 0.2], [0.036, 0.205], [0.036, 0.215]]), [])
  return (
    <group>
      {Array.from({ length: 8 }).map((_, i) => (
        <group key={i} position={[i * 0.09, 0, 0]}>
          <mesh castShadow><latheGeometry args={[corps, 20]} /><meshPhysicalMaterial {...PP} side={DoubleSide} /></mesh>
          {niveau > 0 && <mesh position={[0, 0.02 + niveau * 0.03, 0]}>
            <coneGeometry args={[0.012 + niveau * 0.01, 0.03 + niveau * 0.04, 14]} />
            <meshPhysicalMaterial {...liquide(couleur, 0.05)} /></mesh>}
          <group position={[0, 0.215, -0.036]} rotation={[-ouvert * 2.2, 0, 0]}>
            <mesh position={[0, 0.006, 0.036]}><cylinderGeometry args={[0.034, 0.034, 0.012, 18]} />
              <meshPhysicalMaterial {...PP} transmission={0.5} /></mesh>
          </group>
        </group>
      ))}
      <mesh position={[0.315, 0.217, -0.04]}><boxGeometry args={[0.7, 0.006, 0.012]} /><meshPhysicalMaterial {...PP} /></mesh>
    </group>
  )
}

/** Thermocycleur de paillasse : 25 × 36 × 18 cm, bloc 96 puits, couvercle à charnière. */
export const Thermocycleur = forwardRef<Group, { couvercle?: R; ecran?: R }>(function Thermocycleur({ couvercle, ecran }, ref) {
  const cap = useRef<Group>(null)
  const scr = useRef<MeshStandardMaterial>(null)
  useFrame(() => {
    if (cap.current) cap.current.rotation.x = -(1 - (couvercle?.current ?? 0)) * 0.8
    if (scr.current) {
      const p = ecran?.current ?? 0
      scr.current.emissive.setStyle(p < 0.33 ? '#2BA88A' : p < 0.66 ? '#E8543A' : '#3A8AD8')
    }
  })
  return (
    <group ref={ref}>
      <RoundedBox args={[2.5, 1.5, 3.6]} radius={0.12} smoothness={4} position={[0, 0.75, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...ABS} color="#E4E2DA" />
      </RoundedBox>
      {/* le bloc d'aluminium et ses puits */}
      <mesh position={[0, 1.505, 0.25]}>
        <boxGeometry args={[1.1, 0.02, 0.76]} />
        <meshStandardMaterial {...INOX} color="#A4AAA9" roughness={0.45} />
      </mesh>
      {Array.from({ length: 12 * 8 }).map((_, k) => (
        <mesh key={k} position={[-0.495 + (k % 12) * 0.09, 1.512, -0.065 + Math.floor(k / 12) * 0.09]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.031, 14]} />
          <meshStandardMaterial color="#4E5555" roughness={0.6} metalness={0.4} />
        </mesh>
      ))}
      {/* le couvercle chauffant, charnière à l'arrière */}
      <group ref={cap} position={[0, 1.5, -1.1]}>
        <RoundedBox args={[2.4, 0.28, 2.9]} radius={0.08} smoothness={3} position={[0, 0.14, 1.45]} castShadow>
          <meshPhysicalMaterial {...ABS} color="#D9D6CD" />
        </RoundedBox>
        {/* la lèvre de préhension : elle déborde de 2 cm, on glisse les doigts dessous */}
        <RoundedBox args={[1.0, 0.06, 0.24]} radius={0.02} smoothness={2} position={[0, 0.17, 2.98]} castShadow>
          <meshStandardMaterial color="#9AA09F" roughness={0.4} />
        </RoundedBox>
      </group>
      <mesh position={[0, 0.85, 1.805]}>
        <planeGeometry args={[0.9, 0.4]} />
        <meshStandardMaterial ref={scr} color="#132224" emissive="#2BA88A" emissiveIntensity={0.6} />
      </mesh>
    </group>
  )
})

/** Plaque 96 puits : 128 × 86 × 14 mm. Origine au centre du dessous. */
export function Plaque96({ teinte }: { teinte?: (col: number, lig: number) => string | null }) {
  const puits = useMemo(() => {
    const out: { x: number; z: number; t: string | null }[] = []
    for (let c = 0; c < 12; c++) for (let r = 0; r < 8; r++) out.push({ x: -0.495 + c * 0.09, z: -0.315 + r * 0.09, t: teinte?.(c, r) ?? null })
    return out
  }, [teinte])
  return (
    <group>
      <RoundedBox args={[1.28, 0.14, 0.86]} radius={0.015} smoothness={2} position={[0, 0.07, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...PP} color="#F2F2EE" transmission={0.4} roughness={0.25} />
      </RoundedBox>
      {puits.map((p, i) => (
        <group key={i} position={[p.x, 0.141, p.z]}>
          {/* l'ouverture du puits : on voit dedans, l'ombre en dit la profondeur */}
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.032, 20]} />
            <meshStandardMaterial color={p.t ?? '#C9CCC6'} roughness={p.t ? 0.12 : 0.6} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0005, 0]}>
            <ringGeometry args={[0.032, 0.037, 20]} />
            <meshStandardMaterial color="#E9EAE5" roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------- appareils */

/** Microscope droit : statif, platine, tourelle, tête binoculaire, molettes de mise au point. */
export const Microscope = forwardRef<Group, { molette?: R }>(function Microscope({ molette }, ref) {
  const m1 = useRef<Group>(null)
  const m2 = useRef<Group>(null)
  const platine = useRef<Group>(null)
  useFrame(() => {
    const a = molette?.current ?? 0
    if (m1.current) m1.current.rotation.x = a * 2
    if (m2.current) m2.current.rotation.x = a * 2
    if (platine.current) platine.current.position.y = 1.22 + a * 0.02
  })
  const noir = { color: '#2B2F31', roughness: 0.45, metalness: 0.2 }
  const blanc = { ...ABS, color: '#E6E4DD' }
  const bouton = (
    <group>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.18, 0.18, 0.1, 32]} /><meshStandardMaterial {...noir} /></mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[0.08, 0, 0]}><cylinderGeometry args={[0.11, 0.11, 0.08, 28]} /><meshStandardMaterial {...noir} color="#3A3F42" /></mesh>
      {Array.from({ length: 24 }).map((_, i) => (
        <mesh key={i} rotation={[(i / 24) * Math.PI * 2, 0, 0]}>
          <boxGeometry args={[0.1, 0.362, 0.012]} /><meshStandardMaterial {...noir} color="#232729" />
        </mesh>
      ))}
    </group>
  )
  return (
    <group ref={ref}>
      <RoundedBox args={[1.9, 0.32, 2.3]} radius={0.08} smoothness={3} position={[0, 0.16, -0.1]} castShadow receiveShadow>
        <meshPhysicalMaterial {...blanc} />
      </RoundedBox>
      {/* la colonne et le bras */}
      <RoundedBox args={[0.7, 2.6, 0.62]} radius={0.12} smoothness={3} position={[0, 1.55, -0.95]} castShadow>
        <meshPhysicalMaterial {...blanc} />
      </RoundedBox>
      <RoundedBox args={[0.6, 0.5, 1.4]} radius={0.12} smoothness={3} position={[0, 2.75, -0.45]} castShadow>
        <meshPhysicalMaterial {...blanc} />
      </RoundedBox>
      {/* la source, le condenseur */}
      <mesh position={[0, 0.34, 0.05]}><cylinderGeometry args={[0.16, 0.16, 0.04, 24]} /><meshStandardMaterial color="#FFF6DE" emissive="#FFF1CC" emissiveIntensity={1.3} /></mesh>
      <mesh position={[0, 1.0, 0.05]}><cylinderGeometry args={[0.15, 0.18, 0.28, 24]} /><meshStandardMaterial {...noir} /></mesh>
      {/* la platine mobile, qui monte avec la mise au point */}
      <group ref={platine} position={[0, 1.22, 0.05]}>
        <RoundedBox args={[1.5, 0.08, 1.4]} radius={0.02} smoothness={2} castShadow receiveShadow>
          <meshStandardMaterial {...noir} />
        </RoundedBox>
        <mesh position={[0, 0.041, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.1, 24]} /><meshBasicMaterial color="#FFF3D6" /></mesh>
        <group position={[0, 0.045, 0]}>
          <mesh position={[0, 0.005, 0]}><boxGeometry args={[0.76, 0.01, 0.26]} /><meshPhysicalMaterial {...VERRE} /></mesh>
        </group>
      </group>
      {/* la tourelle et ses objectifs */}
      <mesh position={[0, 2.25, 0.05]}><cylinderGeometry args={[0.3, 0.34, 0.14, 32]} /><meshStandardMaterial {...INOX} color="#B8BCBB" /></mesh>
      {[0, 2.1, 4.2].map((a, i) => (
        <mesh key={a} position={[Math.sin(a) * 0.17, 2.03 - i * 0.02, 0.05 + Math.cos(a) * 0.17]} castShadow>
          <cylinderGeometry args={[0.07, 0.055, i === 0 ? 0.34 : 0.26, 20]} />
          <meshStandardMaterial {...INOX} color={i === 0 ? '#D8D4C8' : '#C4C8C7'} />
        </mesh>
      ))}
      {/* la tête binoculaire et les oculaires, inclinés vers l'opérateur */}
      <group position={[0, 3.05, 0.1]} rotation={[0.6, 0, 0]}>
        {[-0.14, 0.14].map((x) => (
          <mesh key={x} position={[x, 0.18, 0]} castShadow><cylinderGeometry args={[0.07, 0.08, 0.42, 22]} /><meshStandardMaterial {...noir} /></mesh>
        ))}
      </group>
      {/* les molettes de mise au point, de part et d'autre */}
      <group ref={m1} position={[0.48, 0.75, -0.82]}>{bouton}</group>
      <group ref={m2} position={[-0.48, 0.75, -0.82]} scale={[-1, 1, 1]}>{bouton}</group>
    </group>
  )
})

/** Bloc chauffant à sec : 8 puits pour microtubes, affichage de la température. */
export function BlocChauffant() {
  return (
    <group>
      <RoundedBox args={[1.5, 0.6, 1.0]} radius={0.06} smoothness={3} position={[0, 0.3, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...ABS} color="#E2E0D8" />
      </RoundedBox>
      <mesh position={[0, 0.605, -0.05]}><boxGeometry args={[1.2, 0.012, 0.6]} /><meshStandardMaterial {...INOX} color="#A3A9A8" roughness={0.45} /></mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[-0.42 + (i % 4) * 0.28, 0.612, -0.2 + Math.floor(i / 4) * 0.3]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.055, 18]} /><meshStandardMaterial color="#3E4545" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0.3, 0.32, 0.505]}><planeGeometry args={[0.5, 0.2]} /><meshStandardMaterial color="#1A1D1E" emissive="#E8543A" emissiveIntensity={0.7} /></mesh>
    </group>
  )
}

/** Vase Dewar d'azote liquide et, dedans, le bécher d'isopentane. Origine au pied. */
export function Dewar({ vapeur }: { vapeur?: R }) {
  const brume = useRef<Group>(null)
  useFrame((s) => {
    const t = s.clock.elapsedTime
    brume.current?.children.forEach((c, i) => {
      const u = ((t * 0.25 + i * 0.19) % 1)
      c.position.y = 1.35 + u * 0.7
      c.scale.setScalar(0.6 + u * 1.2)
      const m = (c as Mesh).material as unknown as { opacity: number }
      m.opacity = (0.16 + (vapeur?.current ?? 0) * 0.2) * (1 - u)
    })
  })
  const corps = useMemo(() => lathe([[0.0001, 0], [0.62, 0], [0.66, 0.05], [0.66, 1.35], [0.6, 1.38], [0.55, 1.38], [0.55, 0.1], [0.0001, 0.1]]), [])
  return (
    <group>
      <mesh castShadow receiveShadow><latheGeometry args={[corps, 44]} />
        <meshStandardMaterial {...INOX} color="#C4C9C8" roughness={0.38} side={DoubleSide} /></mesh>
      <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.54, 0.54, 0.02, 40]} /><meshPhysicalMaterial {...liquide('#E8F0F4', 0)} /></mesh>
      {/* le bécher d'isopentane, refroidi par l'azote */}
      <mesh position={[0, 0.98, 0]}><cylinderGeometry args={[0.28, 0.27, 0.55, 30, 1, true]} /><meshPhysicalMaterial {...VERRE} side={DoubleSide} /></mesh>
      <mesh position={[0, 0.94, 0]}><cylinderGeometry args={[0.265, 0.26, 0.42, 30]} /><meshPhysicalMaterial {...liquide('#EEF3F5', 0)} /></mesh>
      <group ref={brume}>
        {Array.from({ length: 7 }).map((_, i) => (
          <mesh key={i} position={[Math.cos(i * 2.3) * 0.35, 1.4, Math.sin(i * 2.3) * 0.35]}>
            <sphereGeometry args={[0.18, 14, 10]} />
            <meshStandardMaterial color="#FFFFFF" transparent opacity={0.15} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Disque de liège, gel d'enrobage et fragment de muscle orienté. Origine au-dessous du liège. */
export function LiegeEchantillon({ givre = 0 }: { givre?: number }) {
  return (
    <group>
      <mesh position={[0, 0.02, 0]} castShadow><cylinderGeometry args={[0.1, 0.1, 0.04, 28]} /><meshStandardMaterial color="#B08A5A" roughness={0.95} /></mesh>
      <mesh position={[0, 0.06, 0]} scale={[1, 0.55, 1]} castShadow>
        <sphereGeometry args={[0.075, 24, 16]} />
        <meshPhysicalMaterial color={givre > 0.5 ? '#F4F4F2' : '#E8ECEE'} roughness={givre > 0.5 ? 0.9 : 0.15} transmission={givre > 0.5 ? 0 : 0.5} thickness={0.05} />
      </mesh>
      <mesh position={[0, 0.07, 0]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.022, 0.08, 6, 14]} />
        <meshStandardMaterial color={givre > 0.5 ? '#D8C4C2' : '#A8423C'} roughness={0.6} />
      </mesh>
    </group>
  )
}

/** Aiguille de biopsie de Bergström : canule de 5 mm à fenêtre latérale. Origine à la pointe. */
export function AiguilleBiopsie() {
  return (
    <group>
      <mesh position={[0, 0.6, 0]} castShadow><cylinderGeometry args={[0.025, 0.025, 1.2, 18]} /><meshStandardMaterial {...INOX} /></mesh>
      <mesh position={[0, 0.02, 0]}><coneGeometry args={[0.025, 0.04, 18]} /><meshStandardMaterial {...INOX} /></mesh>
      <mesh position={[0.02, 0.12, 0]}><boxGeometry args={[0.012, 0.08, 0.03]} /><meshStandardMaterial color="#3A1A18" roughness={0.6} /></mesh>
      <mesh position={[0, 1.3, 0]} castShadow><cylinderGeometry args={[0.06, 0.05, 0.2, 18]} /><meshStandardMaterial {...INOX} color="#A9AEAD" /></mesh>
    </group>
  )
}

/** Compresse de gaze pliée, 5 × 5 cm. */
export function Compresse() {
  return (
    <RoundedBox args={[0.5, 0.02, 0.5]} radius={0.008} smoothness={2} position={[0, 0.01, 0]} receiveShadow castShadow>
      <meshStandardMaterial color="#F5F4EF" roughness={1} />
    </RoundedBox>
  )
}

/** Une racine : elle part du plateau du bulbe, s'écarte un peu, ondule en descendant. */
function courbeRacine(a: number, r: number, l: number, i: number) {
  const pts: Vector3[] = []
  for (let k = 0; k <= 6; k++) {
    const u = k / 6
    const rr = r + u * 0.06 + Math.sin(u * 5 + i) * 0.012
    pts.push(new Vector3(Math.cos(a + u * 0.3 * Math.sin(i)) * rr, 0.82 - u * l, Math.sin(a + u * 0.3 * Math.sin(i)) * rr))
  }
  return new CatmullRomCurve3(pts)
}

/** Bulbe sur un verre d'eau, racines plongées. Origine au pied du verre. */
export function BulbeRacines({ coupees = 0, verre = true }: { coupees?: number; verre?: boolean }) {
  const racines = useMemo(() => Array.from({ length: 9 }).map((_, i) => {
    const a = (i / 9) * Math.PI * 2
    return { a, r: 0.08 + (i % 3) * 0.03, l: 0.45 + (i % 4) * 0.08 }
  }), [])
  return (
    <group>
      {verre && <>
        <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.36, 0.32, 0.9, 40, 1, true]} /><meshPhysicalMaterial {...VERRE} side={DoubleSide} /></mesh>
        <mesh position={[0, 0.01, 0]}><cylinderGeometry args={[0.32, 0.32, 0.02, 40]} /><meshPhysicalMaterial {...VERRE} /></mesh>
        <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[0.345, 0.315, 0.78, 40]} /><meshPhysicalMaterial {...liquide('#DDEBEE', 0)} /></mesh>
      </>}
      <mesh position={[0, 1.02, 0]} scale={[1, 0.85, 1]} castShadow><sphereGeometry args={[0.3, 32, 24]} /><meshPhysicalMaterial color="#D9C49A" roughness={0.6} clearcoat={0.3} /></mesh>
      {racines.map((r, i) => (
        <mesh key={i}>
          <tubeGeometry args={[courbeRacine(r.a, r.r, i < coupees ? r.l - 0.1 : r.l, i), 16, 0.0065, 6, false]} />
          <meshStandardMaterial color="#F3EFDF" roughness={0.55} />
        </mesh>
      ))}
    </group>
  )
}

/** Cuve d'électrophorèse horizontale : gel, tampon, peigne retiré, puits. Origine au fond. */
export function CuveGel({ lueur, bandes }: { lueur?: R; bandes?: { piste: number; y: number; ton?: string }[] }) {
  const mat = useRef<MeshStandardMaterial[]>([])
  const bandesRef = useRef<Group>(null)
  useFrame(() => {
    const l = lueur?.current ?? 0
    mat.current.forEach((m) => { if (m) m.emissiveIntensity = 0.2 + l * 2.2 })
    if (bandesRef.current) bandesRef.current.visible = l > 0.05
  })
  return (
    <group>
      <RoundedBox args={[1.3, 0.55, 2.0]} radius={0.04} smoothness={3} position={[0, 0.275, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...PP} color="#E8EEF2" transmission={0.78} thickness={0.06} roughness={0.12} />
      </RoundedBox>
      <mesh position={[0, 0.36, 0]}><boxGeometry args={[1.22, 0.3, 1.92]} /><meshPhysicalMaterial {...liquide('#CFE2EA', 0)} /></mesh>
      {/* le gel d'agarose, légèrement opalin */}
      <mesh position={[0, 0.28, 0.05]}><boxGeometry args={[0.7, 0.06, 1.0]} />
        <meshPhysicalMaterial color="#E6EEF0" roughness={0.3} transmission={0.5} thickness={0.06} /></mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[-0.28 + i * 0.08, 0.311, -0.38]}>
          <boxGeometry args={[0.05, 0.004, 0.012]} /><meshStandardMaterial color="#9CB4BE" roughness={0.6} />
        </mesh>
      ))}
      <group ref={bandesRef} visible={false}>
        {(bandes ?? []).map((b, k) => (
          <mesh key={k} position={[-0.28 + b.piste * 0.08, 0.312, -0.38 + b.y * 0.8]}>
            <boxGeometry args={[0.05, 0.004, 0.014]} />
            <meshStandardMaterial ref={(m) => { if (m) mat.current[k] = m }} color={b.ton ?? '#F2A93B'}
              emissive={b.ton ?? '#F2A93B'} emissiveIntensity={0.2} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {/* les électrodes et leurs fiches */}
      {[-0.95, 0.95].map((z, i) => (
        <mesh key={z} position={[0.55, 0.62, z]}><cylinderGeometry args={[0.04, 0.04, 0.12, 14]} />
          <meshStandardMaterial color={i ? '#1F1F22' : '#C8272D'} roughness={0.4} /></mesh>
      ))}
    </group>
  )
}

/** Pipette multicanal 8 voies : poignée comme une monocanal, rampe de 8 embouts au pas de 9 mm. Origine au bout du 1er cône. */
export function MultiPipette({ piston, colonne }: { piston: R; colonne: R }) {
  const bouton = useRef<Group>(null)
  const liq = useRef<Group>(null)
  useFrame(() => {
    if (bouton.current) bouton.current.position.y = -piston.current
    if (liq.current) liq.current.children.forEach((c) => { c.scale.y = Math.max(0.01, colonne.current); c.visible = colonne.current > 0.01 })
  })
  const cone = useMemo(() => lathe(Array.from({ length: 12 }).map((_, i) => { const t = i / 11; return [0.004 + Math.pow(t, 1.3) * 0.028, t * 0.5] as [number, number] })), [])
  return (
    <group>
      {Array.from({ length: 8 }).map((_, i) => (
        <group key={i} position={[i * 0.09, 0, 0]}>
          <mesh castShadow><latheGeometry args={[cone, 20]} /><meshPhysicalMaterial {...PP} transmission={0.9} side={DoubleSide} /></mesh>
          <mesh position={[0, 0.62, 0]}><cylinderGeometry args={[0.02, 0.026, 0.25, 14]} /><meshStandardMaterial color="#B5BAB9" roughness={0.4} /></mesh>
        </group>
      ))}
      <group ref={liq}>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} position={[i * 0.09, 0.005, 0]}><cylinderGeometry args={[0.014, 0.004, 0.16, 12]} />
            <meshPhysicalMaterial {...liquide('#DCE8EE', 0.04)} /></mesh>
        ))}
      </group>
      {/* la rampe */}
      <RoundedBox args={[0.82, 0.22, 0.24]} radius={0.04} smoothness={3} position={[0.315, 0.86, 0]} castShadow>
        <meshPhysicalMaterial {...ABS} color="#D8DCDB" />
      </RoundedBox>
      {/* la poignée, au centre de la rampe */}
      <group position={[0.315, 0, 0]}>
        <mesh position={[0, 1.4, 0]} castShadow><cylinderGeometry args={[0.15, 0.14, 1.05, 32]} /><meshPhysicalMaterial {...ABS} color="#DCDFDE" /></mesh>
        <group ref={bouton}>
          <mesh position={[0, 2.05, 0]}><cylinderGeometry args={[0.032, 0.032, 0.2, 16]} /><meshStandardMaterial {...INOX} /></mesh>
          <RoundedBox args={[0.17, 0.05, 0.17]} radius={0.024} smoothness={3} position={[0, 2.16, 0]} castShadow>
            <meshPhysicalMaterial color="#C8572B" roughness={0.4} clearcoat={0.4} />
          </RoundedBox>
        </group>
      </group>
    </group>
  )
}

/** Lecteur de plaques : boîtier, tiroir qui sort et rentre. */
export function Lecteur({ tiroir }: { tiroir?: R }) {
  const t = useRef<Group>(null)
  useFrame(() => { if (t.current) t.current.position.z = 1.55 + (tiroir?.current ?? 1) * 1.6 })
  return (
    <group>
      <RoundedBox args={[3.2, 1.5, 3.0]} radius={0.12} smoothness={4} position={[0, 0.75, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...ABS} color="#E3E1D9" />
      </RoundedBox>
      <mesh position={[0.9, 1.0, 1.505]}><planeGeometry args={[0.9, 0.35]} /><meshStandardMaterial color="#14211F" emissive="#2BA88A" emissiveIntensity={0.55} /></mesh>
      <mesh position={[-0.45, 0.42, 1.502]}><planeGeometry args={[1.7, 0.2]} /><meshStandardMaterial color="#1E2224" /></mesh>
      <group ref={t} position={[-0.45, 0.35, 1.55]}>
        <mesh position={[0, 0, -0.5]}><boxGeometry args={[1.55, 0.06, 1.1]} /><meshStandardMaterial color="#2B2F31" roughness={0.5} /></mesh>
      </group>
    </group>
  )
}

/** Étuve de paillasse, porte vitrée ouverte, étagères. */
export function Etuve({ porte = 1 }: { porte?: number }) {
  return (
    <group>
      <RoundedBox args={[4.2, 3.6, 3.6]} radius={0.1} smoothness={3} position={[0, 1.8, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...ABS} color="#D2D7D6" />
      </RoundedBox>
      {/* l'intérieur, en inox, vu par l'ouverture */}
      <mesh position={[0, 1.8, 1.79]}><planeGeometry args={[3.6, 3.0]} /><meshStandardMaterial {...INOX} color="#A9AFAE" roughness={0.45} /></mesh>
      {[1.0, 2.0].map((y) => (
        <mesh key={y} position={[0, y, 1.3]}><boxGeometry args={[3.5, 0.03, 1.0]} /><meshStandardMaterial {...INOX} color="#B8BDBC" /></mesh>
      ))}
      <group position={[-1.8, 1.8, 1.82]} rotation={[0, -porte * 1.7, 0]}>
        <mesh position={[1.8, 0, 0]}><boxGeometry args={[3.6, 3.1, 0.05]} /><meshPhysicalMaterial {...VERRE} color="#C8D6D4" /></mesh>
      </group>
      <mesh position={[1.4, 3.35, 1.805]}><planeGeometry args={[0.6, 0.22]} /><meshStandardMaterial color="#14211F" emissive="#E8543A" emissiveIntensity={0.7} /></mesh>
    </group>
  )
}

/** Cryostat ou microtome : volant, porte-bloc, couteau. Origine au pied, couteau vers +Z. */
export function Trancheuse({ froid = true, volant }: { froid?: boolean; volant?: R }) {
  const v = useRef<Group>(null)
  const tete = useRef<Group>(null)
  useFrame(() => {
    const a = volant?.current ?? 0
    if (v.current) v.current.rotation.x = a
    // le porte-bloc monte et descend à chaque tour, et avance d'une coupe
    if (tete.current) tete.current.position.y = 2.25 + Math.cos(a) * 0.18
  })
  return (
    <group>
      <RoundedBox args={[4.4, 2.0, 3.0]} radius={0.12} smoothness={3} position={[0, 1.0, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...ABS} color={froid ? '#DCE1E1' : '#E2E0D8'} />
      </RoundedBox>
      {froid && (
        // la chambre, givrée, derrière sa vitre relevée
        <mesh position={[0, 2.02, 0.3]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.0, 2.0]} /><meshStandardMaterial color="#EAF2F4" roughness={0.9} />
        </mesh>
      )}
      {/* le couteau et sa plaque anti-roulis */}
      <mesh position={[0, 2.18, 0.55]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.9, 0.012, 0.2]} /><meshStandardMaterial {...LAME_ACIER} />
      </mesh>
      <mesh position={[0, 2.21, 0.62]} rotation={[0.3, 0, 0]}>
        <boxGeometry args={[0.7, 0.004, 0.16]} /><meshPhysicalMaterial {...VERRE} />
      </mesh>
      {/* le porte-bloc et le bloc */}
      <group ref={tete} position={[0, 2.25, 0.3]}>
        <mesh castShadow><boxGeometry args={[0.3, 0.12, 0.3]} /><meshStandardMaterial {...INOX} /></mesh>
        <mesh position={[0, -0.08, 0.04]}><boxGeometry args={[0.18, 0.06, 0.16]} />
          <meshStandardMaterial color={froid ? '#F1EFE8' : '#EFE3C0'} roughness={0.5} /></mesh>
      </group>
      {/* le volant, sur le flanc droit, et sa poignée */}
      <group ref={v} position={[2.26, 1.15, 0.1]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.9, 0.05, 12, 48]} /><meshStandardMaterial {...INOX} color="#B6BBBA" /></mesh>
        {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((a) => (
          <mesh key={a} rotation={[a, 0, 0]}><boxGeometry args={[0.04, 1.8, 0.05]} /><meshStandardMaterial {...INOX} color="#A9AEAD" /></mesh>
        ))}
        {/* la poignée : 9,5 cm, assez pour toute la largeur de la main, loin de la jante */}
        <mesh position={[0.5, 0.88, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.058, 0.058, 0.95, 20]} /><meshStandardMaterial color="#2B2F31" roughness={0.5} />
        </mesh>
      </group>
    </group>
  )
}
