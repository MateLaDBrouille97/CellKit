import { useMemo } from 'react'
import type { SimView } from '@/components/CellSim'

/**
 * Ce qui entoure les cellules et ne se divise pas à l'écran : lame basale,
 * derme et ses fibres, chorion de la villosité, capillaires, chylifère,
 * musculaire muqueuse. C'est ce qui rend la coupe lisible.
 */

function Fiber({ pts, r, color }: { pts: [number, number, number][]; r: number; color: string }) {
  return (
    <group>
      {pts.slice(1).map((p, i) => {
        const a = pts[i]
        const dx = p[0] - a[0], dy = p[1] - a[1]
        const len = Math.hypot(dx, dy)
        return (
          <mesh key={i} position={[(a[0] + p[0]) / 2, (a[1] + p[1]) / 2, (a[2] + p[2]) / 2]}
            rotation={[0, 0, Math.atan2(dy, dx) - Math.PI / 2]}>
            <cylinderGeometry args={[r, r, len + r, 8]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
        )
      })}
    </group>
  )
}

function wave(x0: number, x1: number, y: number, amp: number, n: number, z: number, ph: number): [number, number, number][] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + (x1 - x0) * i / n
    return [x, y + Math.sin(i * 1.3 + ph) * amp, z] as [number, number, number]
  })
}

export function SkinDecor() {
  const fibro = useMemo(() => Array.from({ length: 9 }, (_, i) => ({
    x: -40 + i * 10 + Math.sin(i * 3.1) * 3, y: -8 - (i % 3) * 6, a: Math.sin(i * 1.7) * 0.4,
  })), [])
  return (
    <group>
      {/* lame basale */}
      <mesh position={[0, -0.6, 0]}>
        <boxGeometry args={[98, 0.9, 10]} />
        <meshStandardMaterial color="#A8761F" roughness={0.6} />
      </mesh>
      {/* derme : matrice, fibres de collagène, fibroblastes */}
      <mesh position={[0, -15, -1]}>
        <boxGeometry args={[98, 27, 8]} />
        <meshStandardMaterial color="#F3E6DC" transparent opacity={0.55} roughness={0.8} depthWrite={false} />
      </mesh>
      {[0, 1, 2, 3, 4].map((k) => (
        <Fiber key={k} pts={wave(-48, 48, -4 - k * 5, 1.4, 24, (k % 2 ? 2 : -2), k)} r={0.55} color="#E7B3A0" />
      ))}
      {fibro.map((f, i) => (
        <group key={i} position={[f.x, f.y, 3]} rotation={[0, 0, f.a]}>
          <mesh scale={[4.2, 0.9, 0.9]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#D9A27C" /></mesh>
          <mesh scale={[1.3, 0.55, 0.6]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#7C68B8" /></mesh>
        </group>
      ))}
      {/* anse capillaire : l'épiderme n'a pas de vaisseaux, il est nourri d'en dessous */}
      <Fiber pts={[[-14, -26, 1], [-14, -6, 1], [-12, -3.2, 1], [-9, -3.2, 1], [-7, -6, 1], [-7, -26, 1]]} r={1.2} color="#C0392B" />
      {/* fibre nerveuse jusqu'au disque de Merkel */}
      <Fiber pts={[[36, -26, 2], [34, -12, 3], [32, -3, 3], [30.5, 1.2, 3]]} r={0.45} color="#E2C25A" />
    </group>
  )
}

export function GutDecor() {
  return (
    <group>
      {/* chorion (lamina propria) : axe de la villosité et tissu entre les cryptes */}
      <mesh position={[0, 24, -1.5]}>
        <boxGeometry args={[9, 46, 4]} />
        <meshStandardMaterial color="#F2E2D8" transparent opacity={0.7} roughness={0.8} depthWrite={false} />
      </mesh>
      <mesh position={[0, -21, -2]}>
        <boxGeometry args={[96, 42, 3]} />
        <meshStandardMaterial color="#F2E2D8" transparent opacity={0.45} roughness={0.8} depthWrite={false} />
      </mesh>
      {/* anse capillaire et chylifère central */}
      <Fiber pts={[[-3, 0, 0.5], [-3, 44, 0.5], [0, 48, 0.5], [3, 44, 0.5], [3, 0, 0.5]]} r={0.7} color="#C0392B" />
      <Fiber pts={[[0, -2, 1.5], [0, 40, 1.5]]} r={1.1} color="#F4F0E2" />
      {/* musculaire muqueuse sous les cryptes */}
      <mesh position={[0, -42, 0]}>
        <boxGeometry args={[96, 3, 8]} />
        <meshStandardMaterial color="#D9908A" roughness={0.6} />
      </mesh>
    </group>
  )
}

export const SIM_VIEWS: Record<string, SimView> = {
  peau: { cx: 0, cy: 16, w: 100, h: 118 },
  intestin: { cx: 0, cy: 2, w: 96, h: 118 },
  meristeme: { cx: 0, cy: 48, w: 50, h: 178 },
}
