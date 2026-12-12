import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, DoubleSide, Vector2, Vector3, type Group, type Mesh } from 'three'
import type { SceneKey } from '@/lib/methods'
import {
  SceneBains, SceneColorationLame, SceneCycleur, SceneEtuve, SceneExtraction,
  SceneFrottis, SceneGel, ScenePipette, ScenePipetteGeste, SceneRasoir, SceneStries,
  type GesteEtat,
} from './lab/Scenes'

/**
 * La paillasse en 3D : un objet par étape de méthode.
 *
 * Tout est construit par le code, en volumes simples mais aux bonnes
 * proportions — une lame fait 76 × 26 mm, un microtube 1,5 mL, une plaque
 * 96 puits 8 × 12. Les matériaux font le reste : verre, inox brossé, plastique
 * translucide, liquides colorés.
 */

const VERRE = { color: '#DCE6E4', transparent: true, opacity: 0.34, roughness: 0.06, metalness: 0 }
const INOX = { color: '#B9BEBE', roughness: 0.34, metalness: 0.92 }
const PLASTIQUE = { color: '#E8E6DF', roughness: 0.42, metalness: 0.04 }
const NOIR = { color: '#2A2E2E', roughness: 0.5, metalness: 0.18 }

/** Le tapis de paillasse : il reçoit l'ombre et donne l'échelle, sans manger
 *  le cadrage — il reste juste un peu plus large que l'objet posé dessus. */
function Paillasse({ r = 2.9 }: { r?: number }) {
  return (
    <mesh position={[0, -0.05, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[r, 56]} />
      <meshStandardMaterial color="#3C4442" roughness={0.82} metalness={0.04} />
    </mesh>
  )
}

/** Une lame de verre, avec sa lamelle et, si on veut, sa goutte. */
function Lame({
  position = [0, 0, 0], rotation = [0, 0, 0], goutte, lamelle = true, label,
}: {
  position?: [number, number, number]; rotation?: [number, number, number]
  goutte?: string; lamelle?: boolean; label?: string
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow>
        <boxGeometry args={[3.04, 0.05, 1.04]} />
        <meshPhysicalMaterial {...VERRE} />
      </mesh>
      {/* le dépoli d'étiquetage, à une extrémité */}
      <mesh position={[-1.18, 0.028, 0]}>
        <boxGeometry args={[0.66, 0.006, 1.04]} />
        <meshStandardMaterial color={label ? '#F0ECE0' : '#E4E6E1'} roughness={0.9} />
      </mesh>
      {goutte && (
        <mesh position={[0.2, 0.05, 0]} scale={[1, 0.32, 1]}>
          <sphereGeometry args={[0.42, 28, 18]} />
          <meshPhysicalMaterial color={goutte} transparent opacity={0.72} roughness={0.1} />
        </mesh>
      )}
      {lamelle && (
        <mesh position={[0.2, 0.082, 0]}>
          <boxGeometry args={[0.92, 0.012, 0.92]} />
          <meshPhysicalMaterial {...VERRE} opacity={0.26} />
        </mesh>
      )}
    </group>
  )
}

/** Un flacon compte-gouttes : les colorants d'une coloration. */
function Flacon({ position, color, h = 0.9 }: { position: [number, number, number]; color: string; h?: number }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.3, 0.32, h, 24]} />
        <meshPhysicalMaterial color="#D8DEDC" transparent opacity={0.4} roughness={0.12} />
      </mesh>
      {/* le colorant dedans */}
      <mesh position={[0, h * 0.38, 0]}>
        <cylinderGeometry args={[0.25, 0.27, h * 0.68, 24]} />
        <meshStandardMaterial color={color} roughness={0.3} />
      </mesh>
      <mesh position={[0, h + 0.12, 0]}>
        <cylinderGeometry args={[0.14, 0.18, 0.26, 20]} />
        <meshStandardMaterial color={color} roughness={0.55} metalness={0.05} />
      </mesh>
    </group>
  )
}

/** Un microtube conique de 1,5 mL, bouchon relevé. */
function Microtube({
  position, color, rempli = 0.45,
}: { position: [number, number, number]; color?: string; rempli?: number }) {
  const profil = useMemo(() => {
    const pts: Vector2[] = []
    pts.push(new Vector2(0.001, 0))
    pts.push(new Vector2(0.1, 0.16))
    pts.push(new Vector2(0.17, 0.4))
    pts.push(new Vector2(0.185, 0.86))
    pts.push(new Vector2(0.2, 0.9))
    return pts
  }, [])
  return (
    <group position={position}>
      <mesh castShadow>
        <latheGeometry args={[profil, 24]} />
        <meshPhysicalMaterial color="#D4D8D2" transparent opacity={0.62} roughness={0.2} side={DoubleSide} />
      </mesh>
      {color && (
        <mesh position={[0, 0.1 + rempli * 0.2, 0]}>
          <coneGeometry args={[0.15, 0.3 + rempli * 0.3, 20]} />
          <meshStandardMaterial color={color} roughness={0.28} />
        </mesh>
      )}
      {/* le bouchon, ouvert sur le côté */}
      <mesh position={[0.21, 0.88, 0]} rotation={[0, 0, -1.25]}>
        <cylinderGeometry args={[0.15, 0.15, 0.07, 20]} />
        <meshStandardMaterial {...PLASTIQUE} />
      </mesh>
    </group>
  )
}

/** Le portoir et ses tubes : les échantillons et leurs témoins. */
function Portoir({ tubes }: { tubes: (string | undefined)[] }) {
  return (
    <group position={[0, 0, 0]}>
      <mesh castShadow position={[0, 0.12, 0]}>
        <boxGeometry args={[tubes.length * 0.52 + 0.3, 0.24, 0.9]} />
        <meshStandardMaterial color="#8E5C3C" roughness={0.6} />
      </mesh>
      {tubes.map((c, i) => (
        <Microtube key={i} color={c} position={[(i - (tubes.length - 1) / 2) * 0.52, 0.24, 0]} />
      ))}
    </group>
  )
}

/** Une micropipette, cône monté, inclinée comme on la tient. */
function Pipette({
  position = [0, 0, 0], rotation = [0, 0, 0.32], piston = 0,
}: { position?: [number, number, number]; rotation?: [number, number, number]; piston?: number }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.17, 0.2, 1.5, 20]} />
        <meshStandardMaterial color="#39474B" roughness={0.42} />
      </mesh>
      {/* la molette de volume */}
      <mesh position={[0, 1.95, 0]}>
        <cylinderGeometry args={[0.21, 0.21, 0.4, 24]} />
        <meshStandardMaterial color="#C8CCCB" roughness={0.3} metalness={0.3} />
      </mesh>
      {/* le piston : il s'enfonce quand on aspire */}
      <mesh position={[0, 2.42 - piston * 0.2, 0]}>
        <cylinderGeometry args={[0.13, 0.13, 0.46, 20]} />
        <meshStandardMaterial color="#B7472F" roughness={0.38} />
      </mesh>
      {/* l'éjecteur, à côté */}
      <mesh position={[0.2, 2.2, 0]} rotation={[0, 0, 0.1]}>
        <cylinderGeometry args={[0.07, 0.07, 0.8, 14]} />
        <meshStandardMaterial color="#9DA3A2" roughness={0.35} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.66, 0]}>
        <cylinderGeometry args={[0.1, 0.14, 0.2, 18]} />
        <meshStandardMaterial color="#8E9594" roughness={0.4} metalness={0.3} />
      </mesh>
      {/* le cône jetable */}
      <mesh position={[0, 0.3, 0]}>
        <coneGeometry args={[0.115, 0.76, 22, 1, true]} />
        <meshPhysicalMaterial color="#DCDFDA" transparent opacity={0.6} roughness={0.25} side={DoubleSide} />
      </mesh>
    </group>
  )
}

/** Une boîte de Petri, gélose coulée, avec ou sans stries. */
function Boite({ stries = 0, position = [0, 0, 0] }: { stries?: number; position?: [number, number, number] }) {
  const traces = useMemo(() => {
    const secteurs: Vector3[][] = []
    for (let s = 0; s < 4; s++) {
      const a0 = (s * Math.PI) / 2 + 0.3
      const pts: Vector3[] = []
      for (let i = 0; i <= 26; i++) {
        const t = i / 26
        const a = a0 + t * 1.15
        const r = 0.5 + t * 0.9 + Math.sin(t * 22) * 0.05
        pts.push(new Vector3(Math.cos(a) * r, 0.17, Math.sin(a) * r))
      }
      secteurs.push(pts)
    }
    return secteurs
  }, [])
  return (
    <group position={position}>
      <mesh castShadow position={[0, 0.07, 0]}>
        <cylinderGeometry args={[1.7, 1.7, 0.14, 48]} />
        <meshPhysicalMaterial color="#DDE2E0" transparent opacity={0.34} roughness={0.14} />
      </mesh>
      {/* la gélose : légèrement ambrée, mate */}
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[1.62, 1.62, 0.1, 48]} />
        <meshStandardMaterial color="#E4D9A8" roughness={0.68} />
      </mesh>
      {traces.slice(0, stries).map((pts, s) => (
        <group key={s}>
          {pts.map((p, i) => (
            i % 2 === 0 && (
              <mesh key={i} position={[p.x, p.y + 0.01, p.z]}>
                <sphereGeometry args={[s === 3 ? 0.075 : 0.045, 10, 8]} />
                <meshStandardMaterial color="#F5F1E2" roughness={0.75} />
              </mesh>
            )
          ))}
        </group>
      ))}
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[1.76, 1.76, 0.1, 48, 1, true]} />
        <meshPhysicalMaterial color="#DDE2E0" transparent opacity={0.22} roughness={0.1} side={DoubleSide} />
      </mesh>
    </group>
  )
}

/** L'anse et le bec, pour l'isolement : la flamme vacille. */
function Anse({ flamme = true }: { flamme?: boolean }) {
  const feu = useRef<Mesh>(null)
  useFrame((s) => {
    if (!feu.current) return
    const t = s.clock.elapsedTime
    feu.current.scale.set(1 + Math.sin(t * 9) * 0.07, 1 + Math.sin(t * 13) * 0.14, 1)
  })
  return (
    <group position={[2.3, 0, -0.4]}>
      <mesh castShadow position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.16, 0.42, 1, 22]} />
        <meshStandardMaterial {...INOX} />
      </mesh>
      {flamme && (
        <mesh ref={feu} position={[0, 1.3, 0]}>
          <coneGeometry args={[0.16, 0.74, 18]} />
          <meshStandardMaterial color="#5FA8E8" emissive="#3A86D8" emissiveIntensity={1.5} transparent opacity={0.6} />
        </mesh>
      )}
      <mesh position={[-1, 1.1, 0]} rotation={[0, 0, 0.5]}>
        <cylinderGeometry args={[0.05, 0.05, 1.5, 12]} />
        <meshStandardMaterial color="#5A6160" roughness={0.4} metalness={0.5} />
      </mesh>
      <mesh position={[-1.42, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.12, 0.022, 10, 24]} />
        <meshStandardMaterial {...INOX} />
      </mesh>
    </group>
  )
}

/** Le microscope : statif, platine, tourelle d'objectifs, oculaire incliné. */
function Microscope() {
  return (
    <group position={[0, 0, 0]} scale={0.9}>
      <mesh castShadow position={[0, 0.18, -0.3]}>
        <boxGeometry args={[1.8, 0.36, 2.2]} />
        <meshStandardMaterial color="#44494A" roughness={0.45} metalness={0.3} />
      </mesh>
      {/* le bras */}
      <mesh castShadow position={[0, 1.9, -1]} rotation={[0.18, 0, 0]}>
        <boxGeometry args={[0.7, 3, 0.6]} />
        <meshStandardMaterial color="#4E5354" roughness={0.42} metalness={0.32} />
      </mesh>
      {/* la platine et la lame dessus */}
      <mesh position={[0, 1.5, 0.1]}>
        <boxGeometry args={[2.4, 0.12, 1.7]} />
        <meshStandardMaterial {...NOIR} />
      </mesh>
      <Lame position={[0, 1.6, 0.1]} goutte="#C86A96" lamelle />
      {/* la tourelle et trois objectifs */}
      <mesh position={[0, 2.1, 0.1]}>
        <cylinderGeometry args={[0.5, 0.5, 0.22, 24]} />
        <meshStandardMaterial color="#35393A" roughness={0.4} metalness={0.4} />
      </mesh>
      {[0, 2.1, 4.2].map((a, i) => (
        <mesh key={a} position={[Math.sin(a) * 0.3, 1.83, 0.1 + Math.cos(a) * 0.3]}>
          <cylinderGeometry args={[0.11, 0.09, i === 0 ? 0.5 : 0.34, 18]} />
          <meshStandardMaterial color={i === 0 ? '#C8A24A' : '#9BA1A0'} roughness={0.3} metalness={0.6} />
        </mesh>
      ))}
      {/* l'oculaire */}
      <mesh castShadow position={[0, 3.4, -0.2]} rotation={[0.9, 0, 0]}>
        <cylinderGeometry args={[0.26, 0.3, 1.2, 22]} />
        <meshStandardMaterial color="#3B4041" roughness={0.38} metalness={0.4} />
      </mesh>
      {/* le condenseur, sous la platine */}
      <mesh position={[0, 1.18, 0.1]}>
        <cylinderGeometry args={[0.22, 0.3, 0.4, 20]} />
        <meshStandardMaterial {...INOX} />
      </mesh>
      <pointLight position={[0, 1.2, 0.1]} intensity={1.2} distance={2} color="#FFF4D8" />
    </group>
  )
}

/** Cryostat ou microtome : le volant, le couteau, le ruban de coupe. */
function Trancheuse({ froid = true }: { froid?: boolean }) {
  const volant = useRef<Group>(null)
  useFrame((s) => { if (volant.current) volant.current.rotation.z = s.clock.elapsedTime * 1.1 })
  return (
    <group>
      <mesh castShadow position={[0, 0.8, 0]}>
        <boxGeometry args={[3.2, 1.6, 2.2]} />
        <meshStandardMaterial color={froid ? '#CFD6D6' : '#5A6061'} roughness={0.45} metalness={0.35} />
      </mesh>
      {/* la chambre froide, givrée */}
      {froid && (
        <mesh position={[0, 1.64, 0.2]}>
          <boxGeometry args={[2.2, 0.12, 1.4]} />
          <meshPhysicalMaterial color="#E8F2F4" roughness={0.85} />
        </mesh>
      )}
      {/* le bloc sur son porte-objet */}
      <mesh castShadow position={[-0.5, 1.9, 0.2]}>
        <boxGeometry args={[0.5, 0.42, 0.5]} />
        <meshStandardMaterial color={froid ? '#EDEAE0' : '#F0E6C8'} roughness={0.6} />
      </mesh>
      {/* le couteau */}
      <mesh castShadow position={[0.5, 1.84, 0.2]} rotation={[0, 0, -0.14]}>
        <boxGeometry args={[1.1, 0.06, 1]} />
        <meshStandardMaterial color="#D8DCDC" roughness={0.12} metalness={0.95} />
      </mesh>
      {/* le ruban de coupes qui sort */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[1.1 + i * 0.3, 1.78 - i * 0.04, 0.2]} rotation={[0, 0, -0.2 - i * 0.1]}>
          <boxGeometry args={[0.3, 0.012, 0.46]} />
          <meshPhysicalMaterial color="#F6F3EA" transparent opacity={0.72} roughness={0.5} />
        </mesh>
      ))}
      <group ref={volant} position={[-1.75, 1, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.6, 0.06, 10, 32]} />
          <meshStandardMaterial {...INOX} />
        </mesh>
        <mesh position={[0.45, 0, 0.14]}>
          <cylinderGeometry args={[0.08, 0.08, 0.28, 14]} />
          <meshStandardMaterial color="#2E3233" roughness={0.5} />
        </mesh>
      </group>
    </group>
  )
}

/** Le thermocycleur : couvercle, bloc chauffant, tubes dedans, écran. */
function Cycleur() {
  const ecran = useRef<Mesh>(null)
  useFrame((s) => {
    if (!ecran.current) return
    const m = ecran.current.material as unknown as { emissiveIntensity: number }
    // les trois températures du cycle : l'écran change avec elles
    m.emissiveIntensity = 0.5 + 0.4 * Math.sin(s.clock.elapsedTime * 1.6)
  })
  return (
    <group>
      <mesh castShadow position={[0, 0.7, 0]}>
        <boxGeometry args={[3.4, 1.4, 2.6]} />
        <meshStandardMaterial color="#E6E4DC" roughness={0.5} />
      </mesh>
      {/* le bloc et ses puits */}
      <mesh position={[0, 1.42, 0.1]}>
        <boxGeometry args={[2, 0.2, 1.4]} />
        <meshStandardMaterial color="#8E9494" roughness={0.3} metalness={0.8} />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <Microtube key={i} color={i < 6 ? '#D8E2EC' : undefined}
          position={[(i - 3.5) * 0.24, 1.5, 0.1]} rempli={0.3} />
      ))}
      {/* le couvercle chauffant, relevé */}
      <mesh castShadow position={[0, 2.1, -1.1]} rotation={[-0.7, 0, 0]}>
        <boxGeometry args={[3.4, 0.3, 2.4]} />
        <meshStandardMaterial color="#D8D6CE" roughness={0.5} />
      </mesh>
      <mesh ref={ecran} position={[0, 0.8, 1.31]}>
        <boxGeometry args={[1.3, 0.6, 0.04]} />
        <meshStandardMaterial color="#1A2B2A" emissive="#2BA88A" emissiveIntensity={0.7} />
      </mesh>
    </group>
  )
}

/** La cuve d'électrophorèse et son gel : les bandes migrent vers le bas. */
function Gel({ variante = 'ok' }: { variante?: string }) {
  // chaque piste : la position des bandes, en fraction de la hauteur
  const pistes: { nom: string; bandes: number[]; tons?: string[] }[] = useMemo(() => {
    const echelle = [0.1, 0.2, 0.3, 0.42, 0.56, 0.72]
    if (variante === 'contamination') return [
      { nom: 'M', bandes: echelle }, { nom: 'éch', bandes: [0.38] },
      { nom: 'T−', bandes: [0.38], tons: ['#E86A4A'] }, { nom: 'T+', bandes: [0.38] },
    ]
    if (variante === 'inhibition') return [
      { nom: 'M', bandes: echelle }, { nom: 'éch', bandes: [] },
      { nom: 'T−', bandes: [] }, { nom: 'T+', bandes: [], tons: ['#E86A4A'] },
    ]
    if (variante === 'dimeres') return [
      { nom: 'M', bandes: echelle }, { nom: 'éch', bandes: [0.38, 0.82, 0.52] },
      { nom: 'T−', bandes: [0.82] }, { nom: 'T+', bandes: [0.38, 0.82] },
    ]
    return [
      { nom: 'M', bandes: echelle }, { nom: 'éch', bandes: [0.38] },
      { nom: 'T−', bandes: [] }, { nom: 'T+', bandes: [0.38] },
    ]
  }, [variante])

  return (
    <group>
      {/* la cuve */}
      <mesh castShadow position={[0, 0.5, 0]}>
        <boxGeometry args={[4, 1, 3]} />
        <meshPhysicalMaterial color="#2E3A44" transparent opacity={0.45} roughness={0.15} />
      </mesh>
      {/* le tampon */}
      <mesh position={[0, 0.62, 0]}>
        <boxGeometry args={[3.84, 0.7, 2.84]} />
        <meshPhysicalMaterial color="#9FC4D4" transparent opacity={0.3} roughness={0.08} />
      </mesh>
      {/* le gel, sombre, avec ses bandes fluorescentes */}
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[3.2, 0.12, 2.4]} />
        <meshStandardMaterial color="#141A1C" roughness={0.6} />
      </mesh>
      {pistes.map((p, i) => (
        <group key={p.nom} position={[(i - (pistes.length - 1) / 2) * 0.76, 0.5, 0]}>
          {/* le puits de dépôt */}
          <mesh position={[0, 0, -1.04]}>
            <boxGeometry args={[0.4, 0.06, 0.12]} />
            <meshStandardMaterial color="#0B0E0F" roughness={0.8} />
          </mesh>
          {p.bandes.map((b, k) => (
            <mesh key={k} position={[0, 0.02, -1 + b * 2]}>
              <boxGeometry args={[0.52, 0.05, 0.13]} />
              <meshStandardMaterial
                color={p.tons?.[k] ?? '#F2A93B'}
                emissive={p.tons?.[k] ?? '#F2A93B'}
                emissiveIntensity={1.8}
              />
            </mesh>
          ))}
        </group>
      ))}
      {/* les électrodes */}
      {[-1.4, 1.4].map((z) => (
        <mesh key={z} position={[0, 0.95, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 3.6, 10]} />
          <meshStandardMaterial color={z < 0 ? '#C8272D' : '#1F1F22'} roughness={0.4} metalness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/** La plaque 96 puits : la gamme descend, les témoins restent clairs. */
function Plaque({ etat = 'capture' }: { etat?: string }) {
  const puits = useMemo(() => {
    const out: { x: number; z: number; ton: string | null }[] = []
    for (let c = 0; c < 12; c++) {
      for (let r = 0; r < 8; r++) {
        let ton: string | null = null
        if (etat === 'depots' && c < 7) ton = `rgb(190,205,225)`
        if (etat === 'revelation') {
          if (c < 7) {
            // la gamme : du jaune soutenu au presque incolore
            const f = 1 - c / 7
            ton = `rgb(${236}, ${Math.round(180 + 60 * (1 - f))}, ${Math.round(40 + 170 * (1 - f))})`
          } else if (c < 9) ton = 'rgb(240,214,120)'
          else ton = 'rgb(246,244,232)'
        }
        out.push({ x: (c - 5.5) * 0.3, z: (r - 3.5) * 0.3, ton })
      }
    }
    return out
  }, [etat])
  return (
    <group>
      <mesh castShadow position={[0, 0.2, 0]}>
        <boxGeometry args={[4.1, 0.4, 2.8]} />
        <meshStandardMaterial color="#F0EEE6" roughness={0.45} />
      </mesh>
      {puits.map((p, i) => (
        <group key={i} position={[p.x, 0.4, p.z]}>
          <mesh>
            <cylinderGeometry args={[0.12, 0.11, 0.3, 16, 1, true]} />
            <meshPhysicalMaterial color="#E4E2DA" transparent opacity={0.6} roughness={0.3} side={DoubleSide} />
          </mesh>
          {p.ton && (
            <mesh position={[0, -0.04, 0]}>
              <cylinderGeometry args={[0.105, 0.1, 0.2, 16]} />
              <meshStandardMaterial color={p.ton} roughness={0.25} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  )
}

/** Le lecteur de plaque : la plaque entre, l'optique lit chaque puits. */
function Lecteur() {
  const tete = useRef<Group>(null)
  useFrame((s) => {
    if (tete.current) tete.current.position.x = Math.sin(s.clock.elapsedTime * 0.9) * 1.6
  })
  return (
    <group>
      <mesh castShadow position={[0, 1, 0]}>
        <boxGeometry args={[4.6, 2, 3.4]} />
        <meshStandardMaterial color="#DEDCD4" roughness={0.5} />
      </mesh>
      {/* le tiroir ouvert, plaque dedans */}
      <mesh position={[0, 0.6, 1.9]}>
        <boxGeometry args={[4.4, 0.12, 1.2]} />
        <meshStandardMaterial {...NOIR} />
      </mesh>
      <group position={[0, 0.72, 1.9]} scale={0.9}>
        <Plaque etat="revelation" />
      </group>
      <group ref={tete} position={[0, 2.1, 0.4]}>
        <mesh>
          <boxGeometry args={[0.5, 0.3, 0.5]} />
          <meshStandardMaterial color="#3A4042" roughness={0.4} metalness={0.4} />
        </mesh>
        <pointLight position={[0, -0.3, 0]} intensity={0.8} distance={1.2} color="#9ADBFF" />
      </group>
    </group>
  )
}

/** L'étuve : porte vitrée, boîtes empilées à l'envers. */
function Etuve() {
  return (
    <group>
      <mesh castShadow position={[0, 1.4, 0]}>
        <boxGeometry args={[3, 2.8, 2.4]} />
        <meshStandardMaterial color="#C6CCCB" roughness={0.4} metalness={0.5} />
      </mesh>
      <mesh position={[0, 1.5, 1.22]}>
        <boxGeometry args={[2.2, 2, 0.06]} />
        <meshPhysicalMaterial color="#B8CAC8" transparent opacity={0.3} roughness={0.08} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[0, 0.6 + i * 0.42, 0]} rotation={[Math.PI, 0, 0]} scale={0.55}>
          <Boite />
        </group>
      ))}
      <mesh position={[1.2, 2.5, 1.24]}>
        <boxGeometry args={[0.5, 0.26, 0.04]} />
        <meshStandardMaterial color="#1A2B2A" emissive="#D4542A" emissiveIntensity={0.8} />
      </mesh>
    </group>
  )
}

/** Un bain de coloration : les cuves alignées, dans l'ordre de passage. */
function Bains({ seq = 'he' }: { seq?: string }) {
  const tons: Record<string, string[]> = {
    he: ['#6B4C9A', '#DCE6E4', '#E4647A', '#DCE6E4'],
    gram: ['#4B3C9E', '#8A6B18', '#E6E9E6', '#D24A62'],
    carmin: ['#2F7A52', '#DCE6E4', '#D2497A', '#DCE6E4'],
    vider: ['#E8EFE6', '#DCE6E4', '#F0EBD8'],
    acide: ['#EDEFE6', '#DCE6E4'],
  }
  const liste = tons[seq] ?? tons.he
  return (
    <group>
      {liste.map((c, i) => (
        <group key={i} position={[(i - (liste.length - 1) / 2) * 1.2, 0, 0]}>
          {/* le flacon du réactif, posé derrière sa cuve */}
          <Flacon position={[0, 0, -1.3]} color={c} />
          <mesh castShadow position={[0, 0.5, 0]}>
            <boxGeometry args={[1, 1, 1.2]} />
            <meshPhysicalMaterial color="#D6DEDC" transparent opacity={0.34} roughness={0.12} />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.9, 0.8, 1.1]} />
            <meshStandardMaterial color={c} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.05, 1.3, 1]} />
            <meshPhysicalMaterial {...VERRE} opacity={0.5} />
          </mesh>
          <mesh position={[0, 1.3, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.6, 10]} />
            <meshStandardMaterial {...INOX} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Un bulbe sur l'eau : les racines plongent, la pointe est en croissance. */
function Racine({ bain = 0 }: { bain?: number }) {
  const courbes = useMemo(() => (
    Array.from({ length: 6 }).map((_, i) => {
      const a = (i / 6) * Math.PI * 2
      return new CatmullRomCurve3([
        new Vector3(Math.cos(a) * 0.2, 1, Math.sin(a) * 0.2),
        new Vector3(Math.cos(a) * 0.5, 0.5, Math.sin(a) * 0.5),
        new Vector3(Math.cos(a) * 0.75, 0.05, Math.sin(a) * 0.8),
        new Vector3(Math.cos(a) * 0.9, -0.5, Math.sin(a) * 1),
      ])
    })
  ), [])
  return (
    <group>
      {/* le verre et l'eau */}
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[1.5, 1.2, 1.6, 36, 1, true]} />
        <meshPhysicalMaterial {...VERRE} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[1.45, 1.18, 1.3, 36]} />
        <meshPhysicalMaterial color={bain ? '#E8D7C8' : '#CFE2E6'} transparent opacity={0.46} roughness={0.08} />
      </mesh>
      {/* le bulbe */}
      <mesh castShadow position={[0, 1.3, 0]} scale={[1, 0.85, 1]}>
        <sphereGeometry args={[0.8, 32, 24]} />
        <meshStandardMaterial color="#D8C7A4" roughness={0.72} />
      </mesh>
      {courbes.map((c, i) => (
        <group key={i}>
          <mesh>
            <tubeGeometry args={[c, 28, 0.055, 10, false]} />
            <meshStandardMaterial color="#F2EEE0" roughness={0.6} />
          </mesh>
          {/* la pointe : la zone qui se divise */}
          <mesh position={c.getPoint(1)}>
            <sphereGeometry args={[0.08, 14, 12]} />
            <meshStandardMaterial color="#E8C86A" emissive="#C8A03A" emissiveIntensity={0.3} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** L'écrasement : le pouce, le papier filtre, la lamelle qui s'aplatit. */
function Ecrasement() {
  const main = useRef<Group>(null)
  useFrame((s) => {
    if (main.current) main.current.position.y = 1.1 + Math.abs(Math.sin(s.clock.elapsedTime * 0.8)) * 0.35
  })
  return (
    <group>
      <Lame goutte="#8E3A6B" lamelle />
      <group ref={main} position={[0.2, 1.1, 0]}>
        {/* le papier filtre */}
        <mesh position={[0, -0.26, 0]}>
          <boxGeometry args={[1.4, 0.03, 1.4]} />
          <meshStandardMaterial color="#F4F1E8" roughness={0.95} />
        </mesh>
        {/* le pouce, simplifié */}
        <mesh castShadow scale={[0.9, 1.5, 0.9]}>
          <sphereGeometry args={[0.36, 24, 18]} />
          <meshStandardMaterial color="#D9A98C" roughness={0.7} />
        </mesh>
      </group>
    </group>
  )
}

/** Le frottis : la goutte étalée en couche mince, puis fixée. */
function Frottis() {
  return (
    <group>
      <Lame lamelle={false} label="éch." />
      {/* la couche étalée, en coin */}
      <mesh position={[0.3, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.6, 0.8]} />
        <meshStandardMaterial color="#E2DCC8" roughness={0.85} transparent opacity={0.8} />
      </mesh>
      <group position={[-1.6, 0, -1.4]} scale={0.6}>
        <Boite stries={4} />
      </group>
      <Anse />
    </group>
  )
}

/** Le guide : un court segment d'ARN appairé à l'ADN, l'enzyme autour. */
function Guide({ coupe = false }: { coupe?: boolean }) {
  const brins = useMemo(() => {
    const a: Vector3[] = [], b: Vector3[] = []
    for (let i = 0; i <= 90; i++) {
      const t = (i / 90) * Math.PI * 6
      const x = (i / 90 - 0.5) * 7
      a.push(new Vector3(x, Math.sin(t) * 0.34, Math.cos(t) * 0.34))
      b.push(new Vector3(x, Math.sin(t + Math.PI) * 0.34, Math.cos(t + Math.PI) * 0.34))
    }
    return [new CatmullRomCurve3(a), new CatmullRomCurve3(b)]
  }, [])
  return (
    <group position={[0, 1.4, 0]}>
      {brins.map((c, i) => (
        <mesh key={i}>
          <tubeGeometry args={[c, 160, 0.1, 10, false]} />
          <meshStandardMaterial color={i ? '#2F7FD6' : '#4A5BA8'} roughness={0.42} />
        </mesh>
      ))}
      {/* la région visée, et le motif juste à côté */}
      <mesh position={[-0.3, 0, 0]}>
        <boxGeometry args={[2, 0.9, 0.9]} />
        <meshStandardMaterial color="#E0558C" transparent opacity={0.18} />
      </mesh>
      <mesh position={[0.9, 0, 0]}>
        <boxGeometry args={[0.4, 0.9, 0.9]} />
        <meshStandardMaterial color="#E8A33B" transparent opacity={0.3} />
      </mesh>
      {/* l'enzyme, en volume, posée sur la région */}
      <mesh castShadow position={[-0.3, 0.1, 0]} scale={[1.3, 1.1, 1.1]}>
        <icosahedronGeometry args={[0.85, 2]} />
        <meshStandardMaterial color="#C9CEC6" roughness={0.6} transparent opacity={0.82} />
      </mesh>
      {/* le brin guide, court, qui entre dedans */}
      <mesh position={[-0.3, 0.6, 0.4]} rotation={[0, 0, Math.PI / 2 + 0.2]}>
        <capsuleGeometry args={[0.07, 1.4, 6, 12]} />
        <meshStandardMaterial color="#D4542A" emissive="#D4542A" emissiveIntensity={0.25} roughness={0.4} />
      </mesh>
      {coupe && (
        <mesh position={[-1.3, 0, 0]}>
          <boxGeometry args={[0.08, 1.4, 1.4]} />
          <meshStandardMaterial color="#F4F2EC" emissive="#FFFFFF" emissiveIntensity={0.6} />
        </mesh>
      )}
    </group>
  )
}

/** Une cellule qu'on traite : membrane, noyau, et l'impulsion qui l'ouvre. */
function CellulePlat({ etape = 'entree' }: { etape?: string }) {
  const halo = useRef<Mesh>(null)
  useFrame((s) => {
    if (!halo.current) return
    const k = 1 + Math.sin(s.clock.elapsedTime * 2.4) * 0.06
    halo.current.scale.setScalar(k)
  })
  return (
    <group position={[0, 1.6, 0]}>
      <mesh ref={halo}>
        <sphereGeometry args={[1.5, 40, 28]} />
        <meshPhysicalMaterial color="#9ED6C8" transparent opacity={0.22} roughness={0.2} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.62, 32, 24]} />
        <meshStandardMaterial color="#6B5B9A" roughness={0.5} transparent opacity={0.8} />
      </mesh>
      {etape === 'reparation' && (
        <mesh position={[0.3, 0.3, 0.4]}>
          <torusGeometry args={[0.3, 0.07, 10, 26]} />
          <meshStandardMaterial color="#2BA88A" emissive="#2BA88A" emissiveIntensity={0.5} />
        </mesh>
      )}
      {/* les complexes qui entrent */}
      {etape === 'entree' && [0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[Math.cos(i * 1.6) * 1.2, Math.sin(i * 1.6) * 0.9, 0.4]} scale={0.22}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#C9CEC6" roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/** Un prélèvement : le fragment de muscle et son orientation notée. */
function Prelevement() {
  return (
    <group>
      {/* le fragment, fibres parallèles visibles */}
      <group position={[0, 0.5, 0]}>
        {Array.from({ length: 9 }).map((_, i) => (
          <mesh key={i} castShadow rotation={[0, 0, Math.PI / 2]}
            position={[0, 0.1 * Math.floor(i / 3), (i % 3 - 1) * 0.16]}>
            <capsuleGeometry args={[0.07, 1.6, 8, 14]} />
            <meshStandardMaterial color="#B4473C" roughness={0.56} />
          </mesh>
        ))}
      </group>
      {/* l'aiguille creuse */}
      <mesh castShadow position={[-1.9, 0.6, 0]} rotation={[0, 0, Math.PI / 2 - 0.12]}>
        <cylinderGeometry args={[0.13, 0.13, 2.4, 20, 1, true]} />
        <meshStandardMaterial {...INOX} side={DoubleSide} />
      </mesh>
      {/* la compresse */}
      <mesh position={[1.6, 0.03, 0.8]} rotation={[-Math.PI / 2, 0, 0.3]}>
        <planeGeometry args={[1.2, 1.2]} />
        <meshStandardMaterial color="#F2F0E8" roughness={0.95} />
      </mesh>
    </group>
  )
}

/** La congélation : le fragment plonge dans un liquide très froid, vapeur au-dessus. */
function Froid() {
  const vap = useRef<Group>(null)
  useFrame((s) => {
    if (!vap.current) return
    vap.current.children.forEach((c, i) => {
      c.position.y = 1.4 + ((s.clock.elapsedTime * 0.3 + i * 0.37) % 1.2)
      const m = (c as Mesh).material as { opacity: number }
      m.opacity = 0.2 * (1 - ((s.clock.elapsedTime * 0.3 + i * 0.37) % 1.2) / 1.2)
    })
  })
  return (
    <group>
      {/* le récipient extérieur, givré */}
      <mesh castShadow position={[0, 0.9, 0]}>
        <cylinderGeometry args={[1.5, 1.4, 1.8, 36, 1, true]} />
        <meshStandardMaterial color="#D8E4E6" roughness={0.75} metalness={0.2} side={DoubleSide} />
      </mesh>
      {/* le petit bécher intérieur, et son liquide */}
      <mesh position={[0, 0.9, 0]}>
        <cylinderGeometry args={[0.7, 0.66, 1.5, 28, 1, true]} />
        <meshPhysicalMaterial {...VERRE} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.66, 0.63, 1.1, 28]} />
        <meshPhysicalMaterial color="#DFEAEE" transparent opacity={0.5} roughness={0.05} />
      </mesh>
      {/* le fragment sur son support, en train de descendre */}
      <mesh castShadow position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.2, 20]} />
        <meshStandardMaterial color="#9A7446" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.3, 0]}>
        <boxGeometry args={[0.34, 0.26, 0.34]} />
        <meshStandardMaterial color="#C4B9A2" roughness={0.5} />
      </mesh>
      <group ref={vap}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.cos(i * 1.3) * 0.9, 1.6, Math.sin(i * 1.3) * 0.9]}>
            <sphereGeometry args={[0.3, 12, 10]} />
            <meshStandardMaterial color="#FFFFFF" transparent opacity={0.15} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Le marquage : les deux anticorps et leurs fluorophores, sur une fibre. */
function Marquage() {
  return (
    <group position={[0, 1, 0]}>
      {/* la coupe, vue de près : deux fibres voisines */}
      {[-0.9, 0.9].map((z, i) => (
        <mesh key={z} castShadow position={[0, 0, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.7, 0.7, 3.4, 28]} />
          <meshStandardMaterial color={i ? '#8E2F3C' : '#B4544C'} roughness={0.55} />
        </mesh>
      ))}
      {/* les anticorps : Y schématiques, deux couleurs */}
      {[-0.9, 0.9].map((z, i) => (
        Array.from({ length: 5 }).map((_, k) => (
          <group key={`${z}-${k}`} position={[(k - 2) * 0.6, 0.72, z]} rotation={[0, 0, 0]}>
            <mesh>
              <capsuleGeometry args={[0.05, 0.22, 5, 10]} />
              <meshStandardMaterial color={i ? '#D4542A' : '#2BA88A'}
                emissive={i ? '#D4542A' : '#2BA88A'} emissiveIntensity={0.7} />
            </mesh>
            {[-0.4, 0.4].map((a) => (
              <mesh key={a} position={[Math.sin(a) * 0.14, 0.24, 0]} rotation={[0, 0, a]}>
                <capsuleGeometry args={[0.04, 0.18, 5, 10]} />
                <meshStandardMaterial color={i ? '#D4542A' : '#2BA88A'}
                  emissive={i ? '#D4542A' : '#2BA88A'} emissiveIntensity={0.7} />
              </mesh>
            ))}
          </group>
        ))
      ))}
      {/* les noyaux, en bordure */}
      {[-1.2, 0.4, 1.4].map((x, i) => (
        <mesh key={x} position={[x, 0.5, i % 2 ? 1.5 : -1.5]} scale={[1.5, 0.7, 1]}>
          <sphereGeometry args={[0.16, 16, 12]} />
          <meshStandardMaterial color="#5A7BD4" emissive="#4A6BD4" emissiveIntensity={0.8} />
        </mesh>
      ))}
    </group>
  )
}

/** Un tube de contrôle : vérifier avant de conclure. */
function Controle() {
  return (
    <group>
      <Portoir tubes={['#D8E2EC', '#D8E2EC', undefined, '#E8D2A8']} />
      <group position={[2.6, 0, 0.6]} scale={0.8}>
        <Pipette />
      </group>
    </group>
  )
}

/** Un simple tube au centre : extraction, élution. */
function TubeSeul() {
  return (
    <group>
      <group scale={2.4} position={[0, 0.1, 0]}>
        <Microtube position={[0, 0, 0]} color="#DCE6EC" rempli={0.5} />
      </group>
      <group position={[2.2, 0, 0.4]} scale={0.8}><Pipette /></group>
    </group>
  )
}

const CAMERA: Partial<Record<SceneKey, number>> = {
  microscope: 1, coupe: 1, cycleur: 1, gel: 1, lecteur: 1, etuve: 1,
}

/**
 * La scène d'une étape. Chaque clé de `SceneKey` donne un montage ; les clés
 * qu'on n'a pas encore illustrées retombent sur la lame, qui ne ment pas :
 * à peu près toute méthode finit là.
 */
export function LabScene({ scene, params, geste }: {
  scene: SceneKey
  params?: Record<string, string | number>
  /** Quand la personne fait le geste elle-même, la scène le suit. */
  geste?: GesteEtat | null
}) {
  const seq = String(params?.seq ?? 'he')
  const machine = String(params?.machine ?? 'cryostat')
  const etat = String(params?.etat ?? 'capture')
  const etape = String(params?.etape ?? 'entree')
  const variante = String(params?.variante ?? 'ok')

  // les gestes rejoués : ces scènes portent leur propre paillasse et leur
  // propre animation, on les rend telles quelles
  const rejoue = () => {
    switch (scene) {
      case 'coupe': return machine === 'rasoir' ? <SceneRasoir /> : null
      case 'coloration': return seq === 'gram' ? <SceneColorationLame seq={seq} /> : <SceneBains seq={seq} />
      case 'boite': return <SceneStries />
      case 'frottis': return <SceneFrottis />
      case 'etuve': return <SceneEtuve />
      case 'pipette': return geste ? <ScenePipetteGeste etat={geste} /> : <ScenePipette />
      case 'tube': return <SceneExtraction />
      case 'cycleur': return <SceneCycleur />
      case 'gel': return <SceneGel variante={variante} />
      default: return null
    }
  }

  const contenu = () => {
    switch (scene) {
      case 'prelevement': return <Prelevement />
      case 'froid': return <Froid />
      case 'coupe':
        return machine === 'rasoir'
          ? (
            <group>
              <mesh castShadow position={[0, 0.3, 0]} rotation={[0, 0, Math.PI / 2 + 0.1]}>
                <cylinderGeometry args={[0.34, 0.34, 1.6, 24]} />
                <meshStandardMaterial color="#B9C79A" roughness={0.6} />
              </mesh>
              <mesh castShadow position={[0.4, 0.62, 0]} rotation={[0, 0, -0.08]}>
                <boxGeometry args={[1.8, 0.02, 0.7]} />
                <meshStandardMaterial color="#D8DCDC" roughness={0.1} metalness={0.95} />
              </mesh>
              <Lame position={[-2.2, 0, 1.2]} goutte="#CFE2E6" lamelle={false} />
            </group>
          )
          : <Trancheuse froid={machine === 'cryostat'} />
      case 'lame': return <Lame position={[0, 0.1, 0]} goutte="#EDE6D4" label="éch." />
      case 'marquage': return <Marquage />
      case 'microscope': return <Microscope />
      case 'coloration': return <Bains seq={seq} />
      case 'racine': return <Racine bain={Number(params?.bain ?? 0)} />
      case 'ecrasement': return <Ecrasement />
      case 'boite': return (
        <group><Boite stries={4} /><Anse /></group>
      )
      case 'etuve': return <Etuve />
      case 'frottis': return <Frottis />
      case 'tube': return <TubeSeul />
      case 'pipette': return (
        <group>
          <Portoir tubes={['#D8E2EC', '#D8E2EC', '#D8E2EC', undefined, '#E8D2A8']} />
          <group position={[2.4, 0, 0.8]}><Pipette /></group>
        </group>
      )
      case 'cycleur': return <Cycleur />
      case 'gel':
        // le gel se regarde de face, comme sur l'écran du transilluminateur :
        // à plat, les bandes se verraient en raccourci
        return (
          <group rotation={[0.95, 0, 0]} position={[0, 1.4, -0.5]}>
            <Gel variante={variante} />
          </group>
        )
      case 'plaque': return <Plaque etat={etat} />
      case 'lecteur': return <Lecteur />
      case 'guide': return <Guide coupe={etape === 'coupure'} />
      case 'cellule': return <CellulePlat etape={etape} />
      case 'controle': return <Controle />
      default: return <Lame position={[0, 0.1, 0]} goutte="#C86A96" />
    }
  }

  const anime = rejoue()
  if (anime) return <group scale={CAMERA[scene] ? 0.78 : 1}>{anime}</group>

  return (
    <group scale={CAMERA[scene] ? 0.78 : 1}>
      <Paillasse r={CAMERA[scene] ? 3.6 : scene === 'coloration' ? 4 : 2.9} />
      {contenu()}
    </group>
  )
}
