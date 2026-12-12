import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { DoubleSide, Vector2 } from 'three'
import {
  ABS, CAOUTCHOUC, INOX, LAME_ACIER, PP, VERRE,
  desordre, etiquetteLame, etiquettePipette, fenetreVolume, geloseTexture,
  graduationsTube, liquide, meniscus, paillasseTexture, profilCone, profilTube,
} from './kit'

/**
 * Le matériel, pièce par pièce.
 *
 * Chaque objet est paramétré par ce que le geste lui fait subir : le niveau
 * dans le tube, l'enfoncement du piston, le nombre de stries déjà tracées, la
 * couleur dont la coupe s'est chargée. Les scènes n'ont plus qu'à faire varier
 * ces nombres dans le temps.
 */

/* ------------------------------------------------------------------ paillasse */

export function Paillasse({ r = 3.2 }: { r?: number }) {
  const tex = useMemo(() => paillasseTexture(), [])
  return (
    <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[r, 64]} />
      <meshStandardMaterial map={tex} roughness={0.86} metalness={0.03} />
    </mesh>
  )
}

/* ----------------------------------------------------------------- verrerie */

/**
 * Une lame porte-objet. `charge` est la couleur dont la préparation s'est
 * chargée ; `etale` dit si la goutte a été étalée sous la lamelle.
 */
export function LameVerre({
  texte, charge, etale = 0, lamelle = false, opacite = 0.85,
}: { texte?: string; charge?: string; etale?: number; lamelle?: boolean; opacite?: number }) {
  const dep = useMemo(() => (texte ? etiquetteLame(texte) : null), [texte])
  return (
    <group>
      <RoundedBox args={[3.04, 0.055, 1.04]} radius={0.022} smoothness={3} castShadow>
        <meshPhysicalMaterial {...VERRE} />
      </RoundedBox>
      {dep && (
        <mesh position={[-1.12, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.78, 1]} />
          <meshStandardMaterial map={dep} roughness={0.92} />
        </mesh>
      )}
      {charge && (
        // la préparation : une goutte bombée, qui s'aplatit en s'étalant
        <mesh position={[0.25, 0.034, 0]} scale={[1 + etale * 0.55, 0.3 - etale * 0.22, 1 + etale * 0.4]}>
          <sphereGeometry args={[0.4, 30, 20]} />
          <meshPhysicalMaterial {...liquide(charge, 0.35)} opacity={opacite} transparent />
        </mesh>
      )}
      {lamelle && (
        <RoundedBox args={[0.92, 0.014, 0.92]} radius={0.005} smoothness={2}
          position={[0.25, 0.062 - etale * 0.018, 0]}>
          <meshPhysicalMaterial {...VERRE} thickness={0.04} />
        </RoundedBox>
      )}
    </group>
  )
}

/** Un verre de montre et son bain : les bacs de coloration d'un TP. */
export function VerreMontre({
  couleur, niveau = 0.6, piece,
}: { couleur?: string; niveau?: number; piece?: React.ReactNode }) {
  const profil = useMemo(() => {
    const pts: Vector2[] = []
    for (let i = 0; i <= 16; i++) {
      const t = i / 16
      pts.push(new Vector2(t * 1.5, 0.34 * (1 - Math.cos(t * Math.PI * 0.62)) * 1.5))
    }
    return pts
  }, [])
  return (
    <group>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[profil, 40]} />
        <meshPhysicalMaterial {...VERRE} thickness={0.06} side={DoubleSide} />
      </mesh>
      {couleur && (
        <mesh position={[0, 0.02, 0]}>
          <latheGeometry args={[profil.map((p) => new Vector2(p.x * niveau, p.y * niveau * 0.9)), 40]} />
          <meshPhysicalMaterial {...liquide(couleur, 0.2)} side={DoubleSide} />
        </mesh>
      )}
      {piece}
    </group>
  )
}

/** Un microtube de 1,5 mL : cotes réelles, graduations, bouchon qui s'ouvre. */
export function Tube({
  remplissage = 0, couleur = '#DDE8EE', marque, ouvert = 1, graine = 1,
}: { remplissage?: number; couleur?: string; marque?: string; ouvert?: number; graine?: number }) {
  const profil = useMemo(() => profilTube(1), [])
  const grad = useMemo(() => graduationsTube(marque), [marque])
  const d = useMemo(() => desordre(graine), [graine])
  const h = 0.12 + remplissage * 0.5
  return (
    <group rotation={d.inclinaison} position={d.decalage}>
      <mesh castShadow>
        <latheGeometry args={[profil, 28]} />
        <meshPhysicalMaterial {...PP} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.95, 28, 1, true]} />
        <meshBasicMaterial map={grad} transparent side={DoubleSide} depthWrite={false} />
      </mesh>
      {remplissage > 0.01 && (
        <mesh position={[0, 0.01, 0]}>
          <latheGeometry args={[meniscus(0.095, h, 0.3), 24]} />
          <meshPhysicalMaterial {...liquide(couleur, 0.1)} side={DoubleSide} />
        </mesh>
      )}
      {/* le bouchon : charnière à l'arrière, il bascule en arrière quand on l'ouvre */}
      {/* le bouchon bascule en arrière sur sa charnière */}
      <group position={[0, 0.99, -0.12]} rotation={[-ouvert * 2.2, 0, 0]}>
        <mesh castShadow position={[0, 0.02, 0.12]}>
          <cylinderGeometry args={[0.122, 0.112, 0.08, 24]} />
          <meshPhysicalMaterial {...PP} transmission={0.5} />
        </mesh>
        <mesh position={[0, -0.03, 0.12]}>
          <cylinderGeometry args={[0.095, 0.095, 0.07, 20]} />
          <meshPhysicalMaterial {...PP} transmission={0.35} />
        </mesh>
      </group>
    </group>
  )
}

/** Le portoir et ses tubes, chacun un peu de travers. */
export function Portoir({
  tubes, marques, ouverts,
}: { tubes: (number | null)[]; marques?: (string | undefined)[]; ouverts?: number[] }) {
  const n = tubes.length
  return (
    <group>
      <RoundedBox args={[n * 0.56 + 0.34, 0.26, 0.96]} radius={0.05} smoothness={3}
        position={[0, 0.13, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#7E8C93" roughness={0.6} metalness={0.03} />
      </RoundedBox>
      {/* les alvéoles creusées dans le portoir */}
      {tubes.map((_, i) => (
        <mesh key={'a' + i} position={[(i - (n - 1) / 2) * 0.56, 0.255, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 0.02, 20]} />
          <meshStandardMaterial color="#56646B" roughness={0.72} />
        </mesh>
      ))}
      {tubes.map((r, i) => (
        r === null ? null : (
          <group key={i} position={[(i - (n - 1) / 2) * 0.56, 0.22, 0]}>
            <Tube remplissage={r} marque={marques?.[i]} ouvert={ouverts?.[i] ?? 0} graine={i + 3} />
          </group>
        )
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ pipette */

/**
 * Une micropipette à piston.
 *
 * `piston` : 0 au repos, 1 au premier cran, 1.4 au second — celui qui chasse
 * le volume mort. `colonne` : la hauteur de liquide dans le cône. `bulle` :
 * une bulle d'air aspirée, qui se voit et qui fausse le volume.
 */
export function PipetteOutil({
  calibre = 'P20', volume = 18, piston = 0, colonne = 0, couleur = '#DDE8EE',
  bulle = 0, cone = true,
}: {
  calibre?: string; volume?: number; piston?: number; colonne?: number
  couleur?: string; bulle?: number; cone?: boolean
}) {
  const corps = useMemo(() => etiquettePipette(calibre), [calibre])
  const fen = useMemo(() => fenetreVolume(volume), [volume])
  const profil = useMemo(() => profilCone(1), [])
  const teinte = calibre === 'P20' ? '#E8B54A' : calibre === 'P200' ? '#E8E2D4' : '#4D7FC4'
  return (
    <group>
      {/* le corps, légèrement conique : gris clair, bande de calibre en bas */}
      <mesh castShadow position={[0, 1.55, 0]}>
        <cylinderGeometry args={[0.165, 0.205, 1.5, 24]} />
        <meshPhysicalMaterial color="#D7DBDA" roughness={0.4} clearcoat={0.3} clearcoatRoughness={0.4} />
      </mesh>
      <mesh position={[0, 0.92, 0]}>
        <cylinderGeometry args={[0.206, 0.207, 0.16, 24]} />
        <meshStandardMaterial color={teinte} roughness={0.45} />
      </mesh>
      {/* la plaque sérigraphiée, en façade */}
      <mesh position={[0, 1.42, 0.17]}>
        <planeGeometry args={[0.2, 0.3]} />
        <meshBasicMaterial map={corps} transparent color="#3B4A4E" />
      </mesh>
      {/* la fenêtre du volume */}
      <mesh position={[0, 1.62, 0.168]}>
        <planeGeometry args={[0.17, 0.26]} />
        <meshStandardMaterial map={fen} roughness={0.3} />
      </mesh>
      {/* la molette de réglage */}
      <mesh castShadow position={[0, 2.08, 0]}>
        <cylinderGeometry args={[0.215, 0.215, 0.44, 28]} />
        <meshStandardMaterial {...INOX} roughness={0.42} metalness={0.5} color="#C9CDCC" />
      </mesh>
      {Array.from({ length: 22 }).map((_, i) => (
        <mesh key={i} rotation={[0, (i / 22) * Math.PI * 2, 0]} position={[0, 2.08, 0]}>
          <boxGeometry args={[0.012, 0.4, 0.44]} />
          <meshStandardMaterial color="#A8ADAC" roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      {/* le bouton-poussoir : il descend quand on appuie */}
      <mesh castShadow position={[0, 2.58 - piston * 0.17, 0]}>
        <cylinderGeometry args={[0.135, 0.145, 0.44, 22]} />
        <meshStandardMaterial color={teinte} roughness={0.42} />
      </mesh>
      {/* l'éjecteur de cône, sur le côté */}
      <mesh position={[0.215, 2.2, 0]} rotation={[0, 0, 0.06]}>
        <capsuleGeometry args={[0.062, 0.76, 6, 12]} />
        <meshStandardMaterial {...INOX} />
      </mesh>
      {/* le porte-cône */}
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.095, 0.135, 0.3, 20]} />
        <meshStandardMaterial color="#8E9594" roughness={0.38} metalness={0.45} />
      </mesh>

      {cone && (
        <group position={[0, -0.06, 0]}>
          <mesh castShadow>
            <latheGeometry args={[profil, 26]} />
            <meshPhysicalMaterial {...PP} transmission={0.82} side={DoubleSide} />
          </mesh>
          {colonne > 0.001 && (
            // la colonne monte dans le cône par le bas, en épousant sa conicité
            <mesh position={[0, 0.012, 0]}>
              <latheGeometry args={[colonneDansCone(colonne), 24]} />
              <meshPhysicalMaterial {...liquide(couleur, 0.05)} side={DoubleSide} />
            </mesh>
          )}
          {bulle > 0.01 && (
            <mesh position={[0, 0.1 + colonne * 0.4, 0]}>
              <sphereGeometry args={[0.035 + bulle * 0.03, 14, 12]} />
              <meshPhysicalMaterial color="#FFFFFF" transmission={0.98} thickness={0.02} roughness={0} ior={1.1} />
            </mesh>
          )}
        </group>
      )}
    </group>
  )
}

/** Le profil du liquide contenu dans un cône, selon sa hauteur de remplissage. */
function colonneDansCone(part: number): Vector2[] {
  const haut = 0.04 + Math.max(0.02, Math.min(1, part)) * 0.58
  const pts: Vector2[] = [new Vector2(0.0001, 0)]
  for (let i = 0; i <= 10; i++) {
    const y = (i / 10) * haut
    pts.push(new Vector2((0.011 + Math.pow(y / 0.78, 1.25) * 0.1) * 0.9, y))
  }
  // le ménisque, en haut de la colonne
  pts.push(new Vector2(pts[pts.length - 1].x * 0.55, haut + 0.006))
  pts.push(new Vector2(0.0001, haut + 0.012))
  return pts
}

/* -------------------------------------------------------------- microbiologie */

/** Une boîte de Petri : gélose coulée, stries tracées au fur et à mesure. */
export function BoiteGelose({
  stries = 0, colonies = 0, couvercle = 0,
}: { stries?: number; colonies?: number; couvercle?: number }) {
  const tex = useMemo(() => geloseTexture(), [])
  // les quatre secteurs de l'isolement, chacun tiré du précédent
  const secteurs = useMemo(() => (
    Array.from({ length: 4 }).map((_, s) => {
      const a0 = (s * Math.PI) / 2 + 0.35
      return Array.from({ length: 30 }).map((__, i) => {
        const t = i / 29
        const a = a0 + t * 1.2 + Math.sin(t * 19) * 0.06
        const r = 0.45 + t * 0.95
        return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]
      })
    })
  ), [])
  return (
    <group>
      <mesh castShadow receiveShadow position={[0, 0.075, 0]}>
        <cylinderGeometry args={[1.72, 1.7, 0.15, 56, 1, true]} />
        <meshPhysicalMaterial {...VERRE} color="#E4E8E6" transmission={0.86} thickness={0.05} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0.005, 0]}>
        <cylinderGeometry args={[1.7, 1.7, 0.01, 56]} />
        <meshPhysicalMaterial {...VERRE} transmission={0.9} thickness={0.03} />
      </mesh>
      {/* la gélose : surface légèrement bombée et irrégulière */}
      <mesh position={[0, 0.095, 0]} receiveShadow>
        <cylinderGeometry args={[1.63, 1.63, 0.17, 56]} />
        <meshPhysicalMaterial map={tex} color="#EEE4B4" roughness={0.42}
          transmission={0.3} thickness={0.5} ior={1.34} />
      </mesh>
      {secteurs.map((pts, s) => {
        const avance = Math.max(0, Math.min(1, stries - s))
        if (avance <= 0) return null
        const vus = Math.floor(pts.length * avance)
        return pts.slice(0, vus).map(([x, z], i) => {
          // le dernier secteur donne des colonies isolées, les premiers un voile
          const isole = s === 3 && i % 5 === 0
          const serre = s === 0 ? 1 : s === 1 ? 0.7 : 0.45
          if (s === 3 && !isole) return null
          return (
            <mesh key={`${s}-${i}`} position={[x, 0.182, z]}
              scale={[1, colonies * (isole ? 1 : 0.5) + 0.45, 1]}>
              <sphereGeometry args={[isole ? 0.1 : 0.072 * serre, 12, 9]} />
              <meshPhysicalMaterial color="#F7F3E2" roughness={0.62}
                transmission={0.18} thickness={0.1} />
            </mesh>
          )
        })
      })}
      {/* le couvercle : soulevé pendant qu'on travaille, reposé ensuite */}
      <group position={[(1 - couvercle) * -3.5, 0.34 - (1 - couvercle) * 0.26, (1 - couvercle) * -0.7]}
        rotation={[0, 0, Math.PI * (1 - couvercle)]}>
        <mesh castShadow>
          <cylinderGeometry args={[1.78, 1.78, 0.14, 56, 1, true]} />
          <meshPhysicalMaterial {...VERRE} transmission={0.9} thickness={0.04} side={DoubleSide} />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <cylinderGeometry args={[1.78, 1.78, 0.012, 56]} />
          <meshPhysicalMaterial {...VERRE} transmission={0.92} thickness={0.03} />
        </mesh>
      </group>
    </group>
  )
}

/** L'anse de platine : la boucle, la tige, le manche. */
export function AnseOutil({ rougie = 0 }: { rougie?: number }) {
  return (
    <group>
      <mesh castShadow position={[0, 0, -0.9]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.1, 0.085, 1.5, 18]} />
        <meshStandardMaterial color="#3A3F40" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.028, 0.028, 1.5, 12]} />
        <meshStandardMaterial {...INOX}
          emissive={rougie > 0 ? '#FF6A1E' : '#000000'} emissiveIntensity={rougie * 2.2} />
      </mesh>
      <mesh position={[0, 0, 0.92]}>
        <torusGeometry args={[0.13, 0.022, 10, 26]} />
        <meshStandardMaterial {...INOX}
          emissive={rougie > 0 ? '#FF8A2E' : '#000000'} emissiveIntensity={rougie * 2.6} />
      </mesh>
    </group>
  )
}

/** Le bec et sa flamme : elle vacille, et c'est elle qui éclaire la scène. */
export function BecFlamme({ vigueur = 1, t = 0 }: { vigueur?: number; t?: number }) {
  const sx = 1 + Math.sin(t * 9.3) * 0.08
  const sy = 1 + Math.sin(t * 13.7) * 0.16
  return (
    <group>
      {/* le socle, large et lourd */}
      <mesh castShadow position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.42, 0.46, 0.12, 30]} />
        <meshStandardMaterial {...INOX} color="#8E9594" roughness={0.42} />
      </mesh>
      {/* la cheminée, mince */}
      <mesh castShadow position={[0, 0.62, 0]}>
        <cylinderGeometry args={[0.115, 0.13, 1.1, 24]} />
        <meshStandardMaterial {...INOX} color="#9BA2A1" />
      </mesh>
      <mesh position={[0, 1.18, 0]}>
        <cylinderGeometry args={[0.12, 0.115, 0.08, 20]} />
        <meshStandardMaterial {...INOX} />
      </mesh>
      {/* la bague de réglage d'air */}
      <mesh position={[0, 0.26, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.16, 20]} />
        <meshStandardMaterial {...INOX} color="#6E7675" roughness={0.5} />
      </mesh>
      {vigueur > 0 && (
        <group position={[0, 1.24, 0]} scale={[sx, sy * vigueur, sx]}>
          <mesh>
            <coneGeometry args={[0.17, 0.9, 20]} />
            <meshBasicMaterial color="#6FB4EE" transparent opacity={0.4} />
          </mesh>
          {/* le dard, le cône bleu intérieur */}
          <mesh position={[0, -0.18, 0]}>
            <coneGeometry args={[0.08, 0.36, 16]} />
            <meshBasicMaterial color="#2E6FD0" transparent opacity={0.72} />
          </mesh>
          <pointLight position={[0, 0.1, 0]} intensity={2.2} distance={4} color="#8FC2F4" />
        </group>
      )}
    </group>
  )
}

/* ---------------------------------------------------------------- découpe */

/** Une lame de rasoir : le tranchant est un biseau, c'est ce qui la rend vraie. */
export function Rasoir() {
  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[1.05, 0.012, 0.34]} />
        <meshStandardMaterial {...LAME_ACIER} />
      </mesh>
      {/* le biseau du tranchant */}
      <mesh position={[0, -0.003, 0.185]} rotation={[0.28, 0, 0]}>
        <boxGeometry args={[1.05, 0.005, 0.07]} />
        <meshStandardMaterial {...LAME_ACIER} roughness={0.02} />
      </mesh>
      {/* le dos replié, plus épais et mat */}
      <mesh position={[0, 0.009, -0.15]}>
        <boxGeometry args={[1.05, 0.038, 0.06]} />
        <meshStandardMaterial color="#8E9492" roughness={0.42} metalness={0.8} />
      </mesh>
    </group>
  )
}

/** Un fragment de tige dans sa moelle de sureau, déjà entamé par la coupe. */
export function TigeDansMoelle({ entaille = 0 }: { entaille?: number }) {
  return (
    <group>
      <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.2, 0.2, 1.1, 28]} />
        <meshStandardMaterial color="#D8D2B4" roughness={0.88} />
      </mesh>
      {/* la tige, au cœur de la moelle fendue */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.085, 0.085, 1.14, 24]} />
        <meshStandardMaterial color="#8FA84E" roughness={0.72} />
      </mesh>
      {/* la face fraîchement coupée, nette et humide */}
      <mesh position={[0.55 - entaille * 0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.202, 0.202, 0.008, 28]} />
        <meshPhysicalMaterial color="#E6E0C2" roughness={0.3} clearcoat={0.5} />
      </mesh>
    </group>
  )
}

/** Le boîtier d'un appareil de paillasse : coins arrondis, écran, pieds. */
export function Boitier({
  w, h, d, ecran, couleur = '#E8E5DC',
}: { w: number; h: number; d: number; ecran?: string; couleur?: string }) {
  return (
    <group>
      <RoundedBox args={[w, h, d]} radius={Math.min(0.12, h / 3)} smoothness={4}
        position={[0, h / 2, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...ABS} color={couleur} />
      </RoundedBox>
      {ecran && (
        <mesh position={[0, h * 0.58, d / 2 + 0.005]}>
          <planeGeometry args={[w * 0.38, h * 0.3]} />
          <meshStandardMaterial color="#17282A" emissive={ecran} emissiveIntensity={0.55} />
        </mesh>
      )}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => (
        <mesh key={i} position={[x * (w / 2 - 0.18), 0.03, z * (d / 2 - 0.18)]}>
          <cylinderGeometry args={[0.09, 0.1, 0.06, 14]} />
          <meshStandardMaterial {...CAOUTCHOUC} />
        </mesh>
      ))}
    </group>
  )
}
