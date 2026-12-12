import { useMemo } from 'react'
import { CatmullRomCurve3, Quaternion, Vector3 } from 'three'
import { AA_COLORS, SS_COLORS, aaClass, type FoldResult } from '@/lib/genetics'

interface ProteinMeshProps {
  protein: string[]
  fold: FoldResult
  /** Nombre de résidus affichés, pour suivre la traduction en direct. */
  visible?: number
  showSidechains?: boolean
}

const UP = new Vector3(0, 1, 0)
/** Les coordonnées du repliement sont en ångströms ; on passe en nanomètres pour la scène. */
const SCALE = 0.1

function Link({ a, b, color, radius }: { a: Vector3; b: Vector3; color: string; radius: number }) {
  const mid = a.clone().add(b).multiplyScalar(0.5)
  const dir = b.clone().sub(a)
  const length = dir.length()
  if (length < 1e-5) return null
  const quaternion = new Quaternion().setFromUnitVectors(UP, dir.clone().normalize())
  return (
    <mesh position={mid} quaternion={quaternion} castShadow>
      <cylinderGeometry args={[radius, radius, length, 8]} />
      <meshStandardMaterial color={color} roughness={0.4} />
    </mesh>
  )
}

/** Trace du squelette colorée par structure secondaire, plus les chaînes latérales. */
export function ProteinMesh({ protein, fold, visible, showSidechains = true }: ProteinMeshProps) {
  const count = visible ?? fold.coords.length
  const points = useMemo(
    () => fold.coords.slice(0, count).map((p) => p.clone().multiplyScalar(SCALE)),
    [fold.coords, count],
  )

  const tubes = useMemo(() => {
    if (points.length < 2) return []
    const runs: { curve: CatmullRomCurve3; color: string }[] = []
    let i = 0
    while (i < points.length) {
      let j = i
      while (j < points.length && fold.ss[j] === fold.ss[i]) j++
      const slice = points.slice(Math.max(0, i - 1), Math.min(points.length, j + 1))
      if (slice.length >= 2) {
        runs.push({ curve: new CatmullRomCurve3(slice), color: SS_COLORS[fold.ss[i]] })
      }
      i = j
    }
    return runs
  }, [points, fold.ss])

  const sidechains = useMemo(() => {
    if (!showSidechains) return []
    return points.map((p, i) => {
      const prev = points[i - 1] ?? p.clone().add(new Vector3(0.1, 0, 0))
      const next = points[i + 1] ?? p.clone().sub(new Vector3(0.1, 0, 0))
      const outward = p.clone().sub(prev.clone().add(next).multiplyScalar(0.5))
      const dir = outward.length() > 1e-5 ? outward.normalize() : new Vector3(0, 0, 1)
      const tip = p.clone().addScaledVector(dir, 0.24)
      const cls = aaClass(protein[i])
      return { base: p, tip, color: AA_COLORS[cls], radius: protein[i] === 'G' ? 0.05 : 0.085 }
    })
  }, [points, protein, showSidechains])

  return (
    <group>
      {tubes.map((run, i) => (
        <mesh key={`t${i}`} castShadow receiveShadow>
          <tubeGeometry args={[run.curve, Math.max(12, run.curve.points.length * 8), 0.06, 10, false]} />
          <meshStandardMaterial color={run.color} roughness={0.42} />
        </mesh>
      ))}

      {sidechains.map((sc, i) => (
        <group key={`s${i}`}>
          <Link a={sc.base} b={sc.tip} color="#2e3b3a" radius={0.022} />
          <mesh position={sc.tip} castShadow>
            <sphereGeometry args={[sc.radius, 18, 14]} />
            <meshStandardMaterial color={sc.color} roughness={0.32} metalness={0.05} />
          </mesh>
        </group>
      ))}

      {fold.bridges
        .filter(([a, b]) => a < count && b < count)
        .map(([a, b], i) => (
          <Link
            key={`d${i}`}
            a={fold.coords[a].clone().multiplyScalar(SCALE)}
            b={fold.coords[b].clone().multiplyScalar(SCALE)}
            color="#e0b23c"
            radius={0.035}
          />
        ))}

      {points.length > 0 && (
        <>
          <mesh position={points[0]}>
            <sphereGeometry args={[0.075, 16, 12]} />
            <meshStandardMaterial color="#5f86d1" emissive="#5f86d1" emissiveIntensity={0.4} />
          </mesh>
          <mesh position={points[points.length - 1]}>
            <sphereGeometry args={[0.075, 16, 12]} />
            <meshStandardMaterial color="#b79be8" emissive="#b79be8" emissiveIntensity={0.4} />
          </mesh>
        </>
      )}
    </group>
  )
}
