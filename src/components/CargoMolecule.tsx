import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { BackSide, CatmullRomCurve3, Quaternion, Vector3, type BufferGeometry, type Group } from 'three'
import type { MolKind } from '@/lib/cellCycle'

/**
 * Le cargo, dans l'état où il se trouve à cette phase. Ce n'est pas une bille
 * qui change de couleur : l'ADN est une double hélice qui tourne, l'ARN un seul
 * brin, la chaîne un chapelet de résidus, et à la fin les acides aminés se
 * détachent. La forme dit ce que la molécule est devenue.
 *
 * Les tailles sont lisibles, pas à l'échelle : un ribosome mesure 25 nm dans une
 * cellule de 20 µm, soit un millième de ce qui est dessiné ici.
 */

const BASE = ['#3FA27A', '#E9905B', '#8C6FD6', '#4F82D6']
const RESIDUE = ['#F0A06A', '#A8DCC4', '#5F86D1', '#B79BE8', '#CFC9BD']

function helixPoints(turns: number, radius: number, length: number, phase: number, n = 44) {
  return Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1)
    const a = u * turns * Math.PI * 2 + phase
    return new Vector3(u * length - length / 2, Math.cos(a) * radius, Math.sin(a) * radius)
  })
}

function Strand({ points, color, radius, growRef }: {
  points: Vector3[]
  color: string
  radius: number
  /** Fraction du brin déjà synthétisée. Absent : le brin est entier. */
  growRef?: MutableRefObject<number>
}) {
  const curve = useMemo(() => new CatmullRomCurve3(points), [points])
  const geo = useRef<BufferGeometry>(null)

  // On révèle le tube par sa plage de dessin plutôt qu'en le reconstruisant :
  // reconstruire une géométrie par image est ce qui faisait saccader la cage
  // de clathrine.
  useFrame(() => {
    const g = geo.current
    if (!g || !growRef || !g.index) return
    const total = g.index.count
    g.setDrawRange(0, Math.max(0, Math.ceil(total * growRef.current / 6) * 6))
  })

  return (
    <mesh>
      <tubeGeometry ref={geo} args={[curve, 56, radius, 7, false]} />
      <meshStandardMaterial color={color} roughness={0.42} />
    </mesh>
  )
}

/** Masque les perles au-delà du front de synthèse. */
function useBeadGrowth(growRef: MutableRefObject<number> | undefined, count: number) {
  const ref = useRef<Group>(null)
  useFrame(() => {
    if (!ref.current || !growRef) return
    const front = growRef.current * count
    ref.current.children.forEach((child, i) => { child.visible = i <= front })
  })
  return ref
}

/** Double hélice : deux squelettes opposés et les paires de bases entre eux. */
const UP = new Vector3(0, 1, 0)

function Dna() {
  const { a, b, rungs } = useMemo(() => {
    const a = helixPoints(2.4, 0.3, 1.9, 0)
    const b = helixPoints(2.4, 0.3, 1.9, Math.PI)
    const rungs = a.flatMap((p, i) => {
      if (i % 4) return []
      const q = b[i]
      return [{
        mid: p.clone().lerp(q, 0.5),
        len: p.distanceTo(q),
        quat: new Quaternion().setFromUnitVectors(UP, q.clone().sub(p).normalize()),
        color: BASE[(i / 4) % BASE.length],
      }]
    })
    return { a, b, rungs }
  }, [])

  return (
    <group>
      <Strand points={a} color="#2E3B3A" radius={0.055} />
      <Strand points={b} color="#2E3B3A" radius={0.055} />
      {rungs.map((r, i) => (
        <mesh key={i} position={r.mid} quaternion={r.quat}>
          <cylinderGeometry args={[0.038, 0.038, r.len, 6]} />
          <meshStandardMaterial color={r.color} roughness={0.5} />
        </mesh>
      ))}
    </group>
  )
}

/** Un seul brin : l'ARN messager n'a pas de partenaire. */
function Rna({ growRef }: { growRef?: MutableRefObject<number> }) {
  const pts = useMemo(() => helixPoints(2.1, 0.26, 1.8, 0), [])
  const beads = useBeadGrowth(growRef, 9)
  return (
    <group>
      <Strand points={pts} color="#C9764A" radius={0.055} growRef={growRef} />
      <group ref={beads}>
        {pts.map((p, i) =>
          i % 5 ? null : (
            <mesh key={i} position={p}>
              <sphereGeometry args={[0.072, 10, 8]} />
              <meshStandardMaterial color={BASE[(i / 5) % BASE.length]} roughness={0.5} />
            </mesh>
          ),
        )}
      </group>
    </group>
  )
}

/** La chaîne qui sort du ribosome : des résidus enfilés, pas encore repliés. */
function Chain({ growRef }: { growRef?: MutableRefObject<number> }) {
  const pts = useMemo(
    () => Array.from({ length: 16 }, (_, i) => {
      const u = i / 15
      return new Vector3(u * 1.9 - 0.95, Math.sin(u * 7) * 0.2, Math.cos(u * 5.5) * 0.17)
    }),
    [],
  )
  const beads = useBeadGrowth(growRef, 16)
  return (
    <group>
      <Strand points={pts} color="#4F3F7A" radius={0.04} growRef={growRef} />
      <group ref={beads}>
        {pts.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[0.1, 10, 8]} />
            <meshStandardMaterial color={RESIDUE[i % RESIDUE.length]} roughness={0.45} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Protéine repliée : compacte, c'est tout l'intérêt du repliement. */
function Folded() {
  const blobs = useMemo(
    () => [
      [0, 0, 0, 0.3], [0.26, 0.1, 0.06, 0.24], [-0.22, 0.14, -0.1, 0.23],
      [0.06, -0.26, 0.14, 0.22], [-0.1, -0.12, 0.26, 0.2], [0.16, 0.22, -0.2, 0.19],
    ] as const,
    [],
  )
  return (
    <group>
      {blobs.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[r, 16, 12]} />
          <meshStandardMaterial color={i % 2 ? '#3FA27A' : '#1F5C4A'} roughness={0.4} />
        </mesh>
      ))}
    </group>
  )
}

/** Vésicule : une bicouche, donc une paroi visible et un intérieur translucide. */
function Vesicle({ color, caged, inner }: { color: string; caged?: boolean; inner?: boolean }) {
  const struts = useMemo(() => {
    if (!caged) return []
    // Le manteau de clathrine : un treillis, pas une coquille lisse.
    const v: Vector3[][] = []
    const n = 10
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      for (const lat of [-0.45, 0, 0.45]) {
        const p = new Vector3(Math.cos(a) * Math.cos(lat), Math.sin(lat), Math.sin(a) * Math.cos(lat)).multiplyScalar(0.46)
        const q = new Vector3(Math.cos(a + 0.63) * Math.cos(lat), Math.sin(lat), Math.sin(a + 0.63) * Math.cos(lat)).multiplyScalar(0.46)
        v.push([p, p.clone().lerp(q, 0.5).setLength(0.5), q])
      }
    }
    return v
  }, [caged])

  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.34, 22, 16]} />
        <meshStandardMaterial color={color} roughness={0.45} transparent opacity={0.55} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.37, 22, 16]} />
        <meshStandardMaterial color={color} roughness={0.5} transparent opacity={0.3} side={BackSide} />
      </mesh>
      {inner &&
        [[0.12, 0.08, -0.05], [-0.1, -0.06, 0.1], [0.02, -0.14, -0.09]].map((p, i) => (
          <mesh key={i} position={p as [number, number, number]}>
            <sphereGeometry args={[0.085, 10, 8]} />
            <meshStandardMaterial color="#F4C46A" roughness={0.5} />
          </mesh>
        ))}
      {struts.map((pts, i) => (
        <Strand key={i} points={pts} color="#4F3F7A" radius={0.022} />
      ))}
    </group>
  )
}

/** Les acides aminés rendus au pool : le chapelet s'est défait. */
function Bricks() {
  const grp = useRef<Group>(null)
  const age = useRef(0)
  const seeds = useMemo(
    () => Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + i * 0.7
      return new Vector3(Math.cos(a), Math.sin(a * 1.7) * 0.6, Math.sin(a))
    }),
    [],
  )
  // Le chapelet se défait progressivement, sur deux secondes.
  useFrame((_, dt) => {
    age.current = Math.min(1, age.current + dt / 2)
    const k = 0.18 + age.current * 0.5
    grp.current?.children.forEach((child, i) => child.position.copy(seeds[i]).multiplyScalar(k))
  })

  return (
    <group ref={grp}>
      {seeds.map((d, i) => (
        <mesh key={i} position={d.clone().multiplyScalar(0.18)}>
          <sphereGeometry args={[0.1, 10, 8]} />
          <meshStandardMaterial color={RESIDUE[i % RESIDUE.length]} roughness={0.45} />
        </mesh>
      ))}
    </group>
  )
}

export function CargoMolecule({ kind, growRef }: {
  kind: MolKind
  growRef?: MutableRefObject<number>
}) {
  const ref = useRef<Group>(null)
  useFrame((state, dt) => {
    if (!ref.current) return
    // Les acides polymères tournent sur leur axe ; les vésicules dérivent.
    const spin = kind === 'dna' || kind === 'rna' ? 1.1 : kind === 'chain' ? 0.5 : 0.25
    ref.current.rotation.x += dt * spin
    ref.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.6) * 0.3
  })

  return (
    <group ref={ref}>
      {kind === 'dna' && <Dna />}
      {kind === 'rna' && <Rna growRef={growRef} />}
      {kind === 'chain' && <Chain growRef={growRef} />}
      {kind === 'vesicle' && <Vesicle color="#F4C46A" />}
      {kind === 'delivered' && <Folded />}
      {kind === 'uptake' && <Vesicle color="#EBD9C0" caged />}
      {kind === 'sorted' && <Vesicle color="#D9CCEA" inner />}
      {kind === 'bricks' && <Bricks />}
    </group>
  )
}
