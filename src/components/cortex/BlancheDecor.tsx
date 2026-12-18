import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Edges, Html } from '@react-three/drei'
import { CatmullRomCurve3, DoubleSide, Vector3, type Group } from 'three'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { BLANCHE } from '@/sim/blanche'
import type { SimModel } from '@/sim/engine'

/**
 * Le décor de la substance blanche : un bloc de verre, un capillaire, et une
 * étiquette qui suit la gaine perdue (là où la microglie travaille).
 * Rien n'intercepte le pointeur.
 */
export function BlancheDecor({ model }: { model: SimModel }) {
  const racine = useRef<Group>(null)
  const etiquette = useRef<Group>(null)
  const { W, D, H } = BLANCHE
  const micro = useMemo(() => model.cells.find((c) => c.type === 'microglie'), [model])
  const capillaire = useMemo(() => new CatmullRomCurve3([[-50, 6, -16], [-20, 9, -15], [10, 5, -17], [50, 8, -15]].map(([x, y, z]) => new Vector3(x, y, z))), [])
  useFrame(() => {
    const r = racine.current
    if (r && !r.userData.muet) { r.traverse((o) => { o.raycast = () => {} }); r.userData.muet = true }
    if (micro && etiquette.current) etiquette.current.position.set(micro.x, micro.y + 6, micro.z)
  })
  return (
    <group ref={racine}>
      <Amorce />
      <mesh position={[0, H / 2 - 1, 0]} renderOrder={-1}>
        <boxGeometry args={[W + 4, H, D]} />
        <meshPhysicalMaterial color="#F3EBDA" transparent opacity={0.22} roughness={0.6} depthWrite={false} side={DoubleSide} />
        <Edges color="#C2AE8A" />
      </mesh>
      <mesh><tubeGeometry args={[capillaire, 40, 1, 10, false]} /><meshStandardMaterial color="#C0574B" transparent opacity={0.6} depthWrite={false} /></mesh>
      <group ref={etiquette}>
        <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <span style={{ whiteSpace: 'nowrap', fontFamily: 'Archivo, system-ui, sans-serif', fontSize: 12.5, fontWeight: 600, color: '#B8431F', background: 'rgba(251,250,247,0.86)', padding: '1px 6px', borderRadius: 2 }}>gaine perdue : la microglie nettoie</span>
        </Html>
      </group>
      <Etiquette position={[-W / 2 + 10, H + 2, D / 2]}>faisceau d’axones gainés</Etiquette>
      <Etiquette position={[W / 2 - 6, 7, -14]} couleur="#B8431F">capillaire</Etiquette>
      <Etiquette position={[-W / 2 + 8, -4, D / 2]}>sens de l’influx →</Etiquette>
    </group>
  )
}
