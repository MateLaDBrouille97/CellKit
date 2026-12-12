import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Group, Quaternion, Vector3 } from 'three'

/**
 * Une flèche de flux : un fût, une pointe, et des chevrons qui avancent
 * dans le sens du courant. Le libellé dit ce qui circule et d'où vers où.
 */
export function FlowArrow({
  from, to, color, label, sub, radius = 0.6, playing = true, side = 1,
}: {
  from: [number, number, number]; to: [number, number, number]; color: string
  label: string; sub?: string; radius?: number; playing?: boolean
  /** Côté du libellé : 1 à droite, -1 à gauche. */
  side?: 1 | -1
}) {
  const a = useMemo(() => new Vector3(...from), [from])
  const b = useMemo(() => new Vector3(...to), [to])
  const dir = useMemo(() => b.clone().sub(a), [a, b])
  const len = dir.length()
  const q = useMemo(() => new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize()), [dir])
  const mid = useMemo(() => a.clone().add(b).multiplyScalar(0.5), [a, b])
  const head = radius * 3.2
  const chev = useRef<Group>(null)
  const t = useRef(0)
  const N = 5
  useFrame((_, dt) => {
    if (playing) t.current += dt
    const g = chev.current
    if (!g) return
    g.children.forEach((c, i) => {
      const f = ((t.current * 0.35 + i / N) % 1)
      c.position.set(0, -len / 2 + f * (len - head), 0)
      c.scale.setScalar(Math.min(1, f * 6, (1 - f) * 6))
    })
  })
  return (
    <group position={mid} quaternion={q}>
      <mesh>
        <cylinderGeometry args={[radius * 0.55, radius * 0.55, len - head, 16]} />
        <meshStandardMaterial color={color} transparent opacity={0.55} roughness={0.4} depthWrite={false} />
      </mesh>
      <mesh position={[0, len / 2 - head / 2, 0]}>
        <coneGeometry args={[radius * 1.7, head, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.35} />
      </mesh>
      <group ref={chev}>
        {Array.from({ length: N }, (_, i) => (
          <mesh key={i}>
            <coneGeometry args={[radius * 1.05, radius * 1.4, 16]} />
            <meshStandardMaterial color="#FFFFFF" emissive={color} emissiveIntensity={0.6} />
          </mesh>
        ))}
      </group>
      <Html position={[side * radius * 3.2, 0, 0]} center={false} style={{ pointerEvents: 'none' }}
        zIndexRange={[20, 0]}>
        <div style={{
          transform: side < 0 ? 'translateX(-100%)' : undefined,
          whiteSpace: 'nowrap', background: 'rgba(251,250,247,0.95)', border: `1.5px solid ${color}`,
          borderRadius: 2, padding: '5px 9px', boxShadow: '0 2px 8px rgba(21,26,26,0.08)',
          font: '500 12.5px/1.3 Archivo, system-ui, sans-serif', color: '#151A1A',
        }}>
          <span style={{ color, fontWeight: 700 }}>{label}</span>
          {sub && <div style={{ font: '400 11px/1.3 "Spline Sans Mono", monospace', color: '#6B716E' }}>{sub}</div>}
        </div>
      </Html>
    </group>
  )
}
