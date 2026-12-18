import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Edges } from '@react-three/drei'
import { DoubleSide, type Group } from 'three'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { AQUEDUC, PEDONCULES, TRONC } from '@/sim/tronc'

/**
 * Le décor du mésencéphale : l'aqueduc et la substance grise qui l'entoure,
 * les deux pédoncules (le faisceau corticospinal), la bande sombre de la
 * substance noire, et le nerf III qui sort entre les pédoncules. L'axe z du
 * bloc est l'axe du tronc. Rien n'intercepte le pointeur.
 */
export function TroncDecor() {
  const racine = useRef<Group>(null)
  const { W, D, H } = TRONC
  useFrame(() => {
    const r = racine.current
    if (r && !r.userData.muet) { r.traverse((o) => { o.raycast = () => {} }); r.userData.muet = true }
  })
  return (
    <group ref={racine}>
      <Amorce />
      <mesh position={[0, H / 2 - 2, 0]} renderOrder={-1}>
        <boxGeometry args={[W, H, D]} />
        <meshPhysicalMaterial color="#F4E9E1" transparent opacity={0.2} roughness={0.6} depthWrite={false} side={DoubleSide} />
        <Edges color="#B99C8C" />
      </mesh>
      {/* l'aqueduc, rempli de liquide cérébrospinal, et la substance grise qui l'entoure */}
      <mesh position={[AQUEDUC[0], AQUEDUC[1], 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[2.2, 2.2, D, 20, 1, true]} />
        <meshPhysicalMaterial color="#9DC3E6" transparent opacity={0.55} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[AQUEDUC[0], AQUEDUC[1], 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[9, 9, D - 0.5, 28, 1, true]} />
        <meshPhysicalMaterial color="#E3D3CB" transparent opacity={0.22} side={DoubleSide} depthWrite={false} />
      </mesh>
      {/* les pédoncules : le faisceau corticospinal, blanc, de bout en bout */}
      {PEDONCULES.map(([x, y, ax, ay], i) => (
        <mesh key={'p' + i} position={[x, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[ax, 1, ay]}>
          <cylinderGeometry args={[1, 1, D - 0.4, 32, 1, false]} />
          <meshPhysicalMaterial color="#F3EBD8" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      ))}
      {/* la substance noire : une bande sombre (neuromélanine) au-dessus de chaque pédoncule */}
      {[-1, 1].map((cote) => (
        <mesh key={'sn' + cote} position={[cote * 24, 19.5, 0]} rotation={[Math.PI / 2, 0, cote * -0.12]} scale={[14, 1, 3.4]}>
          <cylinderGeometry args={[1, 1, D - 0.6, 32, 1, false]} />
          <meshPhysicalMaterial color="#4E3A30" transparent opacity={0.28} depthWrite={false} />
        </mesh>
      ))}
      <Etiquette position={[AQUEDUC[0], AQUEDUC[1] + 12, D / 2]}>aqueduc</Etiquette>
      <Etiquette position={[16, 44, D / 2 + 1]} fort>noyau oculomoteur (III)</Etiquette>
      <Etiquette position={[-34, 32, D / 2 + 1]}>formation réticulée</Etiquette>
      <Etiquette position={[-30, 24, D / 2 + 1]} couleur="#5A3B2A" fort>substance noire</Etiquette>
      <Etiquette position={[34, 1, D / 2 + 1]}>pédoncule : faisceau corticospinal</Etiquette>
      <Etiquette position={[0, -4, D / 2]} couleur="#9A6A2A">nerf III ↓</Etiquette>
      <Etiquette position={[-22, 30, D / 2 + 6]} couleur="#6B4A36">→ striatum (vers le cerveau)</Etiquette>
      <Etiquette position={[30, 14, -D / 2 - 6]} couleur="#B8431F">↓ vers la moelle</Etiquette>
    </group>
  )
}
