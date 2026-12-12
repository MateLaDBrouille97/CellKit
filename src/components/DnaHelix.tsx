import { useMemo } from 'react'
import { CatmullRomCurve3, Quaternion, Vector3 } from 'three'
import { BASE_COLORS, helixCoordinates } from '@/lib/genetics'

interface DnaHelixProps {
  sequence: string
  /** Index de la paire de bases en cours de lecture, mise en avant. */
  highlight?: number
}

const UP = new Vector3(0, 1, 0)

function Rung({ a, b, base, complement, dim }: {
  a: Vector3
  b: Vector3
  base: string
  complement: string
  dim: boolean
}) {
  const mid = a.clone().add(b).multiplyScalar(0.5)
  const dir = b.clone().sub(a)
  const length = dir.length()
  const quaternion = new Quaternion().setFromUnitVectors(UP, dir.clone().normalize())
  const half = length / 2
  const opacity = dim ? 0.35 : 1

  return (
    <group position={mid} quaternion={quaternion}>
      <mesh position={[0, -half / 2, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, half, 12]} />
        <meshStandardMaterial color={BASE_COLORS[base]} roughness={0.35} transparent={dim} opacity={opacity} />
      </mesh>
      <mesh position={[0, half / 2, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, half, 12]} />
        <meshStandardMaterial color={BASE_COLORS[complement]} roughness={0.35} transparent={dim} opacity={opacity} />
      </mesh>
    </group>
  )
}

/** Double hélice B construite à partir de la séquence : 10 paires de bases par tour. */
export function DnaHelix({ sequence, highlight }: DnaHelixProps) {
  const rungs = useMemo(() => helixCoordinates(sequence), [sequence])

  const strands = useMemo(() => {
    if (rungs.length < 2) return null
    const a = new CatmullRomCurve3(rungs.map((r) => r.a))
    const b = new CatmullRomCurve3(rungs.map((r) => r.b))
    const segments = Math.max(24, rungs.length * 6)
    return { a, b, segments }
  }, [rungs])

  const highlightRange = highlight === undefined ? null : [highlight * 3, highlight * 3 + 3]

  return (
    <group rotation={[0, 0, Math.PI / 2]}>
      {strands && (
        <>
          <mesh castShadow>
            <tubeGeometry args={[strands.a, strands.segments, 0.085, 10, false]} />
            <meshStandardMaterial color="#2e3b3a" roughness={0.45} />
          </mesh>
          <mesh castShadow>
            <tubeGeometry args={[strands.b, strands.segments, 0.085, 10, false]} />
            <meshStandardMaterial color="#6e7c79" roughness={0.45} />
          </mesh>
        </>
      )}
      {rungs.map((rung, i) => {
        const dim = highlightRange ? i < highlightRange[0] || i >= highlightRange[1] : false
        return (
          <group key={i}>
            <Rung a={rung.a} b={rung.b} base={rung.base} complement={rung.complement} dim={dim} />
            <mesh position={rung.a} castShadow>
              <sphereGeometry args={[0.15, 12, 10]} />
              <meshStandardMaterial color="#2e3b3a" roughness={0.5} />
            </mesh>
            <mesh position={rung.b} castShadow>
              <sphereGeometry args={[0.15, 12, 10]} />
              <meshStandardMaterial color="#6e7c79" roughness={0.5} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}
