import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { NITRILE } from './kit'

/**
 * Une main gantée.
 *
 * Elle n'est pas là pour être belle : elle est là pour donner l'échelle et le
 * point de vue. Un cône de pipette seul flotte ; tenu entre des doigts, il a
 * une taille et un poids. Les doigts sont des chaînes de trois phalanges dont
 * on pilote la flexion ; les prises usuelles sont des jeux de flexions.
 */

export type Prise = 'pince' | 'poing' | 'plat' | 'crayon'

/** Flexion de chaque doigt (index → auriculaire), puis du pouce. */
const PRISES: Record<Prise, { doigts: [number, number, number, number]; pouce: number; ecart: number }> = {
  // deux doigts qui pincent une lame, les autres repliés en retrait
  pince: { doigts: [0.3, 0.45, 1.05, 1.15], pouce: 0.34, ecart: 0.1 },
  // la main enveloppe un corps cylindrique : pipette, anse
  poing: { doigts: [1.15, 1.2, 1.25, 1.3], pouce: 0.6, ecart: 0.04 },
  // la paume à plat, pour pousser ou tenir une boîte
  plat: { doigts: [0.08, 0.05, 0.06, 0.1], pouce: 0.15, ecart: 0.14 },
  // la prise du scalpel ou de la lame de rasoir, appuyée sur le majeur
  crayon: { doigts: [0.55, 0.9, 1.15, 1.2], pouce: 0.5, ecart: 0.06 },
}

function Phalange({
  longueur, rayon, flexion, enfant,
}: { longueur: number; rayon: number; flexion: number; enfant?: React.ReactNode }) {
  // la capsule déborde de sa phalange : les segments se recouvrent, et le
  // doigt n'a plus l'air monté sur rotules
  return (
    <group rotation={[flexion, 0, 0]}>
      <mesh castShadow position={[0, 0, longueur / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[rayon, longueur * 1.05, 5, 10]} />
        <meshPhysicalMaterial {...NITRILE} />
      </mesh>
      <group position={[0, 0, longueur]}>{enfant}</group>
    </group>
  )
}

function Doigt({ taille, flexion, rayon }: { taille: number; flexion: number; rayon: number }) {
  // la flexion se répartit sur les trois phalanges, la dernière pliant le plus,
  // et le doigt s'affine à peine vers l'ongle
  return (
    <Phalange longueur={taille * 0.44} rayon={rayon} flexion={flexion * 0.5}
      enfant={
        <Phalange longueur={taille * 0.33} rayon={rayon * 0.93} flexion={flexion * 0.8}
          enfant={<Phalange longueur={taille * 0.23} rayon={rayon * 0.86} flexion={flexion * 0.95} />}
        />
      }
    />
  )
}

export function Hand({
  prise = 'poing', serre = 0, taille = 1, gauche = false,
  position = [0, 0, 0], rotation = [0, 0, 0], manche = true,
}: {
  prise?: Prise
  /** Resserre la prise de 0 à 1 : utile pour animer une saisie. */
  serre?: number
  taille?: number
  gauche?: boolean
  position?: [number, number, number]
  rotation?: [number, number, number]
  /** La manchette du gant et le début de l'avant-bras. */
  manche?: boolean
}) {
  const p = PRISES[prise]
  const flex = useMemo(() => p.doigts.map((f) => f + serre * 0.35), [p, serre])
  const k = taille
  // les quatre doigts : l'index est le plus long, l'auriculaire le plus court
  const longueurs = [1, 1.06, 0.98, 0.8]
  const rayons = [0.115, 0.115, 0.108, 0.095]

  return (
    <group position={position} rotation={rotation} scale={[gauche ? -k : k, k, k]}>
      {/* la paume : un volume arrondi, plus large aux articulations, plus
          étroit au poignet, et bombé côté dos */}
      <RoundedBox args={[0.8, 0.3, 0.94]} radius={0.14} smoothness={4}
        position={[0, 0, 0.44]} castShadow>
        <meshPhysicalMaterial {...NITRILE} />
      </RoundedBox>
      <RoundedBox args={[0.64, 0.26, 0.5]} radius={0.12} smoothness={4}
        position={[-0.02, 0.01, 0.08]} castShadow>
        <meshPhysicalMaterial {...NITRILE} />
      </RoundedBox>
      {/* l'éminence du pouce, qui épaissit la paume de ce côté */}
      <mesh castShadow position={[0.27, -0.02, 0.3]} rotation={[0.1, 0, 0.18]}>
        <capsuleGeometry args={[0.16, 0.42, 5, 12]} />
        <meshPhysicalMaterial {...NITRILE} />
      </mesh>

      {/* les quatre doigts, en éventail léger */}
      {longueurs.map((l, i) => (
        <group key={i}
          position={[0.29 - i * 0.195, 0.015, 0.84 + (i === 0 ? 0.02 : i === 3 ? -0.06 : 0)]}
          rotation={[0, (i - 1.5) * p.ecart, 0]}>
          <Doigt taille={l} flexion={flex[i]} rayon={rayons[i]} />
        </group>
      ))}

      {/* le pouce, opposé, qui part plus bas et vers l'avant */}
      <group position={[0.4, -0.02, 0.26]} rotation={[0.35, -0.75, -0.5]}>
        <Phalange longueur={0.42} rayon={0.135} flexion={(p.pouce + serre * 0.3) * 0.5}
          enfant={<Phalange longueur={0.3} rayon={0.115} flexion={(p.pouce + serre * 0.3) * 0.9} />} />
      </group>

      {manche && (
        <>
          {/* la manchette du gant, légèrement retroussée sur le poignet */}
          <mesh castShadow position={[0, 0, -0.22]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.36, 0.33, 0.5, 20]} />
            <meshPhysicalMaterial {...NITRILE} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0, -0.9]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.44, 0.47, 1.2, 20]} />
            <meshStandardMaterial color="#EDEDE6" roughness={0.92} />
          </mesh>
        </>
      )}
    </group>
  )
}
