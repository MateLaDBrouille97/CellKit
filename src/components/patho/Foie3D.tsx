import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, IcosahedronGeometry, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three'

/**
 * Le foie, sain à gauche et malade à droite (le « miroir »), et en dessous
 * la même chose à l'échelle de la cellule : un hépatocyte sain, un
 * hépatocyte malade. Trois modes :
 *  - steatose : s = 0 sain → 1 stéatose (MASLD) → 2 inflammation (MASH) → 3 fibrose → 4 cirrhose ;
 *  - fer : s = 0 → 4, le fer s'accumule (hémochromatose) ;
 *  - paracetamol : s = 0 → 4, le glutathion s'épuise puis la nécrose s'étend.
 */
export type ModeFoie = 'steatose' | 'fer' | 'paracetamol'
export interface Pilote { current: number }

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Une forme de foie : une sphère écrasée en coin, lobe droit plus gros. */
function geometrieFoie() {
  const g = new IcosahedronGeometry(1, 5)
  const p = g.attributes.position
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const x = v.x, y = v.y, z = v.z
    // en coin : épais à droite (x > 0), fin à gauche ; face inférieure plus plate
    const ep = 0.55 + 0.35 * (x + 1) / 2
    v.set(x * 1.7, (y > 0 ? y * ep : y * ep * 0.6), z * 1.0 * (0.8 + 0.2 * (x + 1) / 2))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

const SAIN = new Color('#9A3B2C')

function teinte(mode: ModeFoie, s: number) {
  if (mode === 'steatose') return SAIN.clone().lerp(new Color('#D9B46A'), lisse(0, 1.2, s)).lerp(new Color('#B89A5A'), lisse(2.5, 4, s))
  if (mode === 'fer') return SAIN.clone().lerp(new Color('#5A3A2A'), lisse(0.5, 4, s))
  return SAIN.clone().lerp(new Color('#7E3A30'), lisse(1, 3, s))
}

export function Foie3D({ v, mode }: { v: Pilote; mode: ModeFoie }) {
  const geo = useMemo(() => geometrieFoie(), [])
  const malade = useRef<MeshStandardMaterial>(null)
  const nodules = useRef<Group>(null)
  const necrose = useRef<Group>(null)
  // les nodules de régénération et les plages de nécrose, posés à la surface
  const surface = useMemo(() => {
    const p = geo.attributes.position, out: Vector3[] = []
    for (let i = 0; i < p.count; i += 37) { const q = new Vector3().fromBufferAttribute(p, i); if (q.y > -0.1) out.push(q) }
    return out
  }, [geo])
  // la cellule malade : gouttelettes, fer, collagène, nécrose
  const gouttes = useRef<Group>(null)
  const fer = useRef<Group>(null)
  const collagene = useRef<Group>(null)
  const noyau = useRef<Mesh>(null)
  const cellMat = useRef<MeshStandardMaterial>(null)
  const etoilee = useRef<MeshStandardMaterial>(null)

  useFrame(() => {
    const s = v.current
    if (malade.current) {
      malade.current.color.copy(teinte(mode, s))
      malade.current.roughness = mode === 'steatose' ? 0.45 + 0.3 * lisse(2.5, 4, s) : 0.5
    }
    if (nodules.current) nodules.current.children.forEach((n) => {
      n.visible = mode === 'steatose' && s > 3
      n.scale.setScalar(0.05 + 0.1 * lisse(3, 4, s))
    })
    if (necrose.current) necrose.current.children.forEach((n, i) => {
      n.visible = mode === 'paracetamol' && s > 2 + (i % 4) * 0.4
    })
    // dans la cellule
    if (gouttes.current) gouttes.current.children.forEach((g, i) => {
      const on = mode === 'steatose'
      g.visible = on && s > 0.2
      // de petites gouttelettes qui confluent en une grosse vacuole qui repousse le noyau
      const r = i === 0 ? 0.08 + 0.5 * lisse(0.2, 1.8, s) : 0.06 + 0.08 * lisse(0.2, 1, s)
      g.scale.setScalar(on ? r : 0.001)
    })
    if (noyau.current) {
      const pousse = mode === 'steatose' ? lisse(0.5, 1.8, s) : 0
      noyau.current.position.set(0.0 + 0.55 * pousse, 0.05 + 0.25 * pousse, 0.25)
      noyau.current.visible = !(mode === 'paracetamol' && s > 3.2)
    }
    if (fer.current) fer.current.children.forEach((f, i) => { f.visible = mode === 'fer' && i < Math.round(60 * lisse(0.3, 4, s)) })
    if (collagene.current) collagene.current.children.forEach((c) => {
      c.visible = mode === 'steatose' && s > 2.6
      c.scale.set(1, Math.max(0.01, lisse(2.6, 4, s)), 1)
    })
    if (etoilee.current) etoilee.current.color.set(mode === 'steatose' && s > 2.3 ? '#C0392B' : '#E2B04A')
    if (cellMat.current) {
      // paracétamol : le glutathion s'épuise (teinte), puis la cellule meurt (gris, transparence)
      if (mode === 'paracetamol') {
        cellMat.current.color.set('#E8B9A0').lerp(new Color('#9A8F86'), lisse(2.6, 3.6, s))
        cellMat.current.opacity = 0.85 - 0.45 * lisse(3, 4, s)
      } else { cellMat.current.color.set('#E8B9A0'); cellMat.current.opacity = 0.85 }
    }
  })

  return (
    <group position={[0, 0.2, 0]}>
      {/* ---- échelle de l'organe : sain | malade */}
      <group position={[-2.3, 1.4, 0]} scale={0.95}>
        <mesh geometry={geo} castShadow><meshStandardMaterial color={SAIN} roughness={0.45} /></mesh>
      </group>
      <group position={[2.3, 1.4, 0]} scale={0.95}>
        <mesh geometry={geo} castShadow><meshStandardMaterial ref={malade} color={SAIN} roughness={0.45} /></mesh>
        <group ref={nodules}>
          {surface.map((p, i) => (
            <mesh key={i} position={p.clone().multiplyScalar(1.01)}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#C7A15C" roughness={0.6} /></mesh>
          ))}
        </group>
        <group ref={necrose}>
          {surface.slice(0, 12).map((p, i) => (
            <mesh key={i} position={p.clone().multiplyScalar(1.005)} scale={[0.22, 0.04, 0.22]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#5E4A40" roughness={0.8} /></mesh>
          ))}
        </group>
      </group>
      {/* ---- échelle de la cellule : hépatocyte sain | malade (et une cellule étoilée) */}
      <group position={[-2.3, -1.4, 0]} scale={0.8}>
        <mesh><boxGeometry args={[1.6, 1.3, 1.1]} /><meshStandardMaterial color="#E8B9A0" roughness={0.5} transparent opacity={0.85} /></mesh>
        <mesh position={[0, 0.05, 0.25]}><sphereGeometry args={[0.26, 20, 14]} /><meshStandardMaterial color="#8E5BB0" /></mesh>
      </group>
      <group position={[2.3, -1.4, 0]} scale={0.8}>
        <mesh><boxGeometry args={[1.6, 1.3, 1.1]} /><meshStandardMaterial ref={cellMat} color="#E8B9A0" roughness={0.5} transparent opacity={0.85} depthWrite={false} /></mesh>
        <mesh ref={noyau} position={[0, 0.05, 0.25]}><sphereGeometry args={[0.26, 20, 14]} /><meshStandardMaterial color="#8E5BB0" /></mesh>
        <group ref={gouttes}>
          {[[-0.2, -0.1, 0.1], [0.4, -0.35, 0.2], [-0.5, 0.35, 0.15], [0.45, 0.4, -0.1], [-0.45, -0.4, -0.2]].map((p, i) => (
            <mesh key={i} position={p as [number, number, number]}><sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color="#FFF4C8" roughness={0.2} /></mesh>
          ))}
        </group>
        <group ref={fer}>
          {Array.from({ length: 60 }).map((_, i) => (
            <mesh key={i} position={[((i * 37) % 100) / 100 * 1.3 - 0.65, ((i * 53) % 100) / 100 * 1.0 - 0.5, ((i * 71) % 100) / 100 * 0.8 - 0.4]}>
              <sphereGeometry args={[0.04, 8, 6]} /><meshStandardMaterial color="#6B3E1F" roughness={0.6} />
            </mesh>
          ))}
        </group>
        <group ref={collagene}>
          {[-0.9, 0.9].map((x) => (
            <mesh key={x} position={[x, 0, 0]}><boxGeometry args={[0.12, 1.4, 1.2]} /><meshStandardMaterial color="#D8D2C2" roughness={0.9} /></mesh>
          ))}
        </group>
        {/* la cellule étoilée, contre l'hépatocyte : au repos elle stocke la vitamine A, activée elle produit le collagène */}
        <mesh position={[1.05, 0.55, 0.3]} scale={[0.35, 0.14, 0.2]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial ref={etoilee} color="#E2B04A" /></mesh>
      </group>
    </group>
  )
}
