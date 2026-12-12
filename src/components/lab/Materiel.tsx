import { forwardRef, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { DoubleSide, Vector2, type Group, type MeshStandardMaterial } from 'three'
import { INOX, PP, VERRE, etiquetteLame, geloseTexture, liquide } from './kit'

/**
 * Le matériel, aux cotes réelles (1 unité = 10 cm).
 *
 * Chaque objet a son origine là où la main ou le geste en a besoin : la
 * pointe d'un outil, le fond d'un récipient. Les cotes sont celles du
 * matériel courant d'un laboratoire d'enseignement.
 */

const lathe = (pts: [number, number][]) => pts.map(([x, y]) => new Vector2(x, y))

/* ---------------------------------------------------------- microbiologie */

/** Boîte de Petri de 90 mm : fond, gélose. Le couvercle est un objet à part. */
export function PetriFond({ gelose = '#E3D7A2' }: { gelose?: string }) {
  const tex = useMemo(() => geloseTexture(), [])
  const paroi = useMemo(() => lathe([[0.44, 0], [0.45, 0.003], [0.45, 0.14], [0.442, 0.142], [0.44, 0.012]]), [])
  return (
    <group>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[paroi, 64]} />
        <meshPhysicalMaterial {...VERRE} color="#EEF2F0" transmission={0.92} thickness={0.01} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0.003, 0]}>
        <cylinderGeometry args={[0.44, 0.44, 0.006, 64]} />
        <meshPhysicalMaterial {...VERRE} transmission={0.94} thickness={0.01} />
      </mesh>
      {/* 20 mL de gélose : 4 à 5 mm d'épaisseur, ménisque contre la paroi */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <cylinderGeometry args={[0.438, 0.438, 0.048, 64]} />
        <meshPhysicalMaterial map={tex} color={gelose} roughness={0.28} transmission={0.42}
          thickness={0.05} ior={1.34} clearcoat={0.6} clearcoatRoughness={0.15} />
      </mesh>
    </group>
  )
}

/** Le couvercle : un peu plus large que le fond, origine au centre de sa face. */
export const PetriCouvercle = forwardRef<Group, { position?: [number, number, number]; rotation?: [number, number, number] }>(
  function PetriCouvercle(props, ref) {
    const paroi = useMemo(() => lathe([[0.462, -0.11], [0.472, -0.11], [0.472, 0.004], [0.0001, 0.004]]), [])
    return (
      <group ref={ref} {...props}>
        <mesh castShadow>
          <latheGeometry args={[paroi, 64]} />
          <meshPhysicalMaterial {...VERRE} color="#EEF2F0" transmission={0.93} thickness={0.01} side={DoubleSide} />
        </mesh>
      </group>
    )
  },
)

/** Anse de culture : manche de Kolle, fil de 7 cm, boucle de 4 mm. Origine à la boucle, l'outil file vers +Y. */
export function Anse({ rouge }: { rouge?: MutableRefObject<number> }) {
  const boucle = useRef<MeshStandardMaterial>(null)
  const fil = useRef<MeshStandardMaterial>(null)
  useFrame(() => {
    const r = rouge?.current ?? 0
    for (const [m, k] of [[boucle.current, 3], [fil.current, 2.4]] as const) {
      if (!m) continue
      m.emissive.setHex(r > 0.01 ? 0xff5a10 : 0)
      m.emissiveIntensity = r * k
    }
  })
  return (
    <group>
      {/* la boucle, dans le plan de l'outil */}
      <mesh position={[0, -0.018, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.02, 0.0022, 8, 28]} />
        <meshStandardMaterial ref={boucle} {...INOX} color="#C8CDCC" />
      </mesh>
      {/* le fil, qui rougeoie sur toute sa longueur dans la flamme */}
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.0022, 0.0022, 0.7, 8]} />
        <meshStandardMaterial ref={fil} {...INOX} color="#C3C8C7" />
      </mesh>
      {/* le mandrin métallique, puis le manche isolant */}
      <mesh position={[0, 0.76, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.012, 0.12, 16]} />
        <meshStandardMaterial {...INOX} />
      </mesh>
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.04, 1.36, 20]} />
        <meshPhysicalMaterial color="#2E3436" roughness={0.5} clearcoat={0.3} />
      </mesh>
    </group>
  )
}

/** Bec Bunsen : 15 cm, flamme bleue à dard. Origine au pied. */
export function Bec({ vif = 1 }: { vif?: number }) {
  const flamme = useRef<Group>(null)
  const t = useRef(0)
  useFrame((_, dt) => {
    t.current += dt
    const s = t.current
    flamme.current?.scale.set(
      (1 + Math.sin(s * 9.3) * 0.06) * vif,
      (1 + Math.sin(s * 13.7) * 0.1 + Math.sin(s * 5.1) * 0.05) * vif,
      (1 + Math.sin(s * 9.3 + 1) * 0.06) * vif)
  })
  return (
    <group>
      <mesh castShadow receiveShadow position={[0, 0.018, 0]}>
        <cylinderGeometry args={[0.4, 0.44, 0.036, 36]} />
        <meshStandardMaterial {...INOX} color="#7E8685" roughness={0.45} />
      </mesh>
      <mesh castShadow position={[0, 0.75, 0]}>
        <cylinderGeometry args={[0.055, 0.06, 1.42, 24]} />
        <meshStandardMaterial {...INOX} color="#A9AFAE" />
      </mesh>
      {/* la bague d'air et son arrivée de gaz */}
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.075, 0.075, 0.1, 22]} />
        <meshStandardMaterial {...INOX} color="#6B7372" roughness={0.5} />
      </mesh>
      <mesh position={[0.18, 0.08, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, 0.3, 12]} />
        <meshStandardMaterial color="#C8572B" roughness={0.6} />
      </mesh>
      <group ref={flamme} position={[0, 1.46, 0]}>
        {/* la flamme : un manteau pâle, presque invisible, et le dard bleu */}
        <mesh position={[0, 0.42, 0]}>
          <coneGeometry args={[0.07, 0.84, 24, 1, true]} />
          <meshBasicMaterial color="#86BCF2" transparent opacity={0.22} depthWrite={false} side={DoubleSide} />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <coneGeometry args={[0.045, 0.32, 20, 1, true]} />
          <meshBasicMaterial color="#2F6FD8" transparent opacity={0.6} depthWrite={false} side={DoubleSide} />
        </mesh>
        <pointLight position={[0, 0.3, 0]} intensity={0.6 * vif} distance={2.2} color="#8DBEF2" />
      </group>
    </group>
  )
}

/* ------------------------------------------------------------- verrerie */

/** Lame porte-objet 76 × 26 × 1 mm, origine au centre de sa face inférieure. */
export function Lame({ texte, couleur, etale = 0, lamelle = false }: {
  texte?: string; couleur?: string; etale?: number; lamelle?: boolean
}) {
  const dep = useMemo(() => (texte ? etiquetteLame(texte) : null), [texte])
  return (
    <group>
      <RoundedBox args={[0.76, 0.01, 0.26]} radius={0.003} smoothness={2} position={[0, 0.005, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...VERRE} thickness={0.01} />
      </RoundedBox>
      {dep && (
        <mesh position={[-0.28, 0.0105, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.2, 0.26]} />
          <meshStandardMaterial map={dep} roughness={0.9} />
        </mesh>
      )}
      {couleur && (
        <mesh position={[0.06, 0.011, 0]} scale={[1 + etale * 1.6, 0.18 - etale * 0.14, 1 + etale * 0.5]}>
          <sphereGeometry args={[0.05, 24, 16]} />
          <meshPhysicalMaterial {...liquide(couleur, 0.35)} />
        </mesh>
      )}
      {lamelle && (
        <RoundedBox args={[0.22, 0.0015, 0.22]} radius={0.0007} smoothness={1} position={[0.06, 0.0125, 0]}>
          <meshPhysicalMaterial {...VERRE} thickness={0.002} />
        </RoundedBox>
      )}
    </group>
  )
}

/** Microtube de 1,5 mL aux cotes réelles (hauteur 4 cm). Origine au fond. */
export function MicroTube({ niveau = 0, couleur = '#E2ECF0', ouvert = 1, marque }: {
  niveau?: number; couleur?: string; ouvert?: number; marque?: string
}) {
  const corps = useMemo(() => lathe([
    [0.001, 0], [0.012, 0.006], [0.022, 0.02], [0.032, 0.06], [0.039, 0.12],
    [0.045, 0.23], [0.047, 0.34], [0.051, 0.37], [0.05, 0.395],
  ]), [])
  const h = 0.015 + niveau * 0.3
  return (
    <group>
      <mesh castShadow>
        <latheGeometry args={[corps, 28]} />
        <meshPhysicalMaterial {...PP} side={DoubleSide} />
      </mesh>
      {niveau > 0.01 && (
        <mesh>
          <latheGeometry args={[lathe([
            [0.0005, 0.002], [0.011, 0.008], [0.02, 0.022], [0.03, 0.062],
            [0.036, Math.min(h, 0.12)], [0.042, Math.max(h, 0.121)], [0.001, Math.max(h, 0.121) - 0.004],
          ]), 22]} />
          <meshPhysicalMaterial {...liquide(couleur, 0.08)} side={DoubleSide} />
        </mesh>
      )}
      {marque && (
        <mesh position={[0, 0.28, 0.047]}>
          <planeGeometry args={[0.06, 0.03]} />
          <meshBasicMaterial color="#1E2E6A" transparent opacity={0.0} />
        </mesh>
      )}
      <group position={[0, 0.395, -0.05]} rotation={[-ouvert * 2.3, 0, 0]}>
        <mesh position={[0, 0.008, 0.05]} castShadow>
          <cylinderGeometry args={[0.052, 0.05, 0.018, 24]} />
          <meshPhysicalMaterial {...PP} transmission={0.55} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * Portoir pour microtubes : un plateau percé où chaque tube s'engage, un socle,
 * deux joues. Les tubes reposent par le fond sur le socle et sont tenus droits
 * par le plateau. `n` emplacements espacés de 1,6 cm, centrés sur x.
 */
export function Portoir({ x, n = 4, z = 0 }: { x: number; n?: number; z?: number }) {
  const l = n * 0.16 + 0.12
  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[l, 0.03, 0.26]} radius={0.01} smoothness={2} position={[0, 0.25, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#5C88B8" roughness={0.5} clearcoat={0.2} />
      </RoundedBox>
      {Array.from({ length: n }).map((_, i) => (
        <mesh key={i} position={[(i - (n - 1) / 2) * 0.16, 0.2662, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.044, 0.058, 28]} />
          <meshStandardMaterial color="#2E4D6E" roughness={0.6} />
        </mesh>
      ))}
      <RoundedBox args={[l, 0.02, 0.26]} radius={0.008} smoothness={2} position={[0, 0.01, 0]} receiveShadow>
        <meshPhysicalMaterial color="#5C88B8" roughness={0.55} />
      </RoundedBox>
      {[-1, 1].map((c) => (
        <RoundedBox key={c} args={[0.03, 0.25, 0.26]} radius={0.008} smoothness={2} position={[c * (l / 2 - 0.015), 0.13, 0]} castShadow>
          <meshPhysicalMaterial color="#4F7BAB" roughness={0.55} />
        </RoundedBox>
      ))}
    </group>
  )
}
