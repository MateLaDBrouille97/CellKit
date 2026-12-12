import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { DoubleSide, Vector2, type Group, type Mesh } from 'three'
import { Banc } from './Banc'
import { MainPosee, MainQuiTient } from './RiggedHand'
import { Tube } from './Props'
import { PP, fenetreVolume, etiquettePipette, liquide } from './kit'

/**
 * Le pipetage, à l'échelle réelle.
 *
 * Une unité de scène vaut 10 cm. La micropipette a les cotes d'une P20
 * (26 cm cône compris, poignée de 3 cm de diamètre), le cône 5 cm, le tube
 * 4 cm. La main est une vraie main de 18 cm : elle empoigne le corps, ses
 * doigts se ferment au contact, son pouce suit le bouton-poussoir.
 *
 * Le geste est réglé sur les durées d'un vrai prélèvement : on enfonce au
 * premier cran hors du liquide, on plonge de 2 à 3 mm, on relâche en une à
 * deux secondes, on attend une seconde, on sort à la verticale, on distribue
 * contre la paroi, on chasse au second cran, on ressort avant de relâcher.
 */

/* --------------------------------------------------------- la micropipette */

/** Cotes, en unités de scène (1 = 10 cm), mesurées depuis la pointe du cône. */
export const COTES = {
  cone: 0.5,
  porteCone: [0.48, 1.25] as [number, number],
  poignee: [1.25, 2.3] as [number, number],
  bouton: 2.5,
  /** Course du piston : premier cran, puis second. */
  course: [0.12, 0.17] as [number, number],
}

function profilCone(): Vector2[] {
  const pts: Vector2[] = []
  for (let i = 0; i <= 14; i++) {
    const t = i / 14
    pts.push(new Vector2(0.0045 + Math.pow(t, 1.3) * 0.029, t * COTES.cone))
  }
  // le col, plus épais, qui s'emboîte sur le porte-cône
  pts.push(new Vector2(0.036, COTES.cone + 0.005))
  pts.push(new Vector2(0.036, COTES.cone + 0.04))
  return pts
}

function profilPorteCone(): Vector2[] {
  const [a, b] = COTES.porteCone
  const pts: Vector2[] = []
  for (let i = 0; i <= 16; i++) {
    const t = i / 16
    // fin et droit en bas, il s'évase vers la poignée
    pts.push(new Vector2(0.026 + Math.pow(t, 2.2) * 0.075, a + t * (b - a)))
  }
  return pts
}

function profilPoignee(): Vector2[] {
  const [a, b] = COTES.poignee
  const pts: Vector2[] = [new Vector2(0.1, a)]
  for (let i = 0; i <= 20; i++) {
    const t = i / 20
    // un galbe ergonomique : plus plein au milieu, sous les doigts
    const r = 0.142 + Math.sin(t * Math.PI) * 0.012 + t * 0.012
    pts.push(new Vector2(r, a + 0.03 + t * (b - a - 0.06)))
  }
  pts.push(new Vector2(0.125, b))
  pts.push(new Vector2(0.0001, b + 0.001))
  return pts
}

/** La colonne de liquide dans le cône : elle épouse sa conicité, du bout vers le haut. */
function profilColonne(haut: number): Vector2[] {
  const pts: Vector2[] = [new Vector2(0.0001, 0.004)]
  for (let i = 0; i <= 10; i++) {
    const y = 0.004 + (i / 10) * haut
    const t = y / COTES.cone
    pts.push(new Vector2((0.0045 + Math.pow(t, 1.3) * 0.029) * 0.78, y))
  }
  pts.push(new Vector2(0.0001, haut + 0.01))
  return pts
}

export function MicroPipette({
  piston, colonne, volume = 18, couleur = '#E4EDF2',
}: {
  /** Références mises à jour à chaque image par la scène. */
  piston: React.MutableRefObject<number>
  colonne: React.MutableRefObject<number>
  volume?: number
  couleur?: string
}) {
  const bouton = useRef<Group>(null)
  const liq = useRef<Mesh>(null)
  const fen = useMemo(() => fenetreVolume(volume), [volume])
  const sigle = useMemo(() => etiquettePipette('P20'), [])
  const cone = useMemo(profilCone, [])
  const porte = useMemo(profilPorteCone, [])
  const poignee = useMemo(profilPoignee, [])
  const col = useMemo(() => profilColonne(0.22), [])

  useFrame(() => {
    if (bouton.current) bouton.current.position.y = -piston.current * 1
    if (liq.current) {
      const c = Math.max(0.001, colonne.current)
      liq.current.scale.set(1, c, 1)
      liq.current.visible = colonne.current > 0.01
    }
  })

  return (
    <group>
      {/* le cône jetable : polypropylène translucide, la pointe à l'origine */}
      <mesh castShadow>
        <latheGeometry args={[cone, 28]} />
        <meshPhysicalMaterial {...PP} transmission={0.9} roughness={0.22} side={DoubleSide} />
      </mesh>
      <mesh ref={liq}>
        <latheGeometry args={[col, 24]} />
        <meshPhysicalMaterial {...liquide(couleur, 0.04)} side={DoubleSide} />
      </mesh>

      {/* le porte-cône, et le manchon de l'éjecteur qui l'entoure */}
      <mesh castShadow>
        <latheGeometry args={[porte, 30]} />
        <meshPhysicalMaterial color="#C9CDCC" roughness={0.36} clearcoat={0.3} />
      </mesh>
      <mesh position={[0, 0.86, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.04, 0.42, 26, 1, true]} />
        <meshPhysicalMaterial color="#8E9696" roughness={0.42} side={DoubleSide} />
      </mesh>

      {/* la poignée */}
      <mesh castShadow receiveShadow>
        <latheGeometry args={[poignee, 40]} />
        <meshPhysicalMaterial color="#DCDFDE" roughness={0.42} clearcoat={0.35} clearcoatRoughness={0.4} />
      </mesh>
      {/* la bande de couleur du calibre, en bas de la poignée */}
      <mesh position={[0, 1.33, 0]}>
        <cylinderGeometry args={[0.146, 0.144, 0.05, 40]} />
        <meshStandardMaterial color="#E8B54A" roughness={0.45} />
      </mesh>
      {/* la fenêtre du volume, en façade, sous une lentille */}
      <group position={[0, 1.98, 0]}>
        <mesh position={[0, 0, 0.158]}>
          <planeGeometry args={[0.07, 0.15]} />
          <meshStandardMaterial map={fen} roughness={0.25} />
        </mesh>
        <mesh position={[0, -0.2, 0.157]}>
          <planeGeometry args={[0.1, 0.14]} />
          <meshBasicMaterial map={sigle} transparent color="#2F3A3D" />
        </mesh>
      </group>
      {/* le repose-doigt, en crochet au sommet de la poignée */}
      <mesh position={[-0.13, 2.2, 0]} rotation={[0, 0, -0.5]} castShadow>
        <capsuleGeometry args={[0.035, 0.16, 6, 14]} />
        <meshPhysicalMaterial color="#D2D6D5" roughness={0.4} clearcoat={0.3} />
      </mesh>

      {/* le bouton-poussoir : tige et capuchon, ils descendent avec le piston */}
      <group ref={bouton}>
        <mesh position={[0, 2.38, 0]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, 0.18, 18]} />
          <meshStandardMaterial color="#B9BEBD" roughness={0.3} metalness={0.6} />
        </mesh>
        <RoundedBox args={[0.17, 0.05, 0.17]} radius={0.024} smoothness={4} position={[0, 2.48, 0]} castShadow>
          <meshPhysicalMaterial color="#E8B54A" roughness={0.38} clearcoat={0.4} />
        </RoundedBox>
      </group>
      {/* le bouton d'éjection, à côté, fixe */}
      <mesh position={[0.075, 2.36, -0.03]} castShadow>
        <cylinderGeometry args={[0.022, 0.024, 0.14, 14]} />
        <meshStandardMaterial color="#7E8786" roughness={0.4} metalness={0.3} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------- la paillasse */

/** Un portoir de microtubes aux cotes réelles : pas de 16 mm. */
function PortoirReel({ n = 5 }: { n?: number }) {
  const largeur = n * 0.16 + 0.12
  return (
    <group>
      {/* plateau supérieur, percé ; montants ; socle */}
      <RoundedBox args={[largeur, 0.03, 0.26]} radius={0.01} smoothness={3} position={[0, 0.25, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#5C88B8" roughness={0.5} clearcoat={0.2} />
      </RoundedBox>
      <RoundedBox args={[largeur, 0.02, 0.26]} radius={0.008} smoothness={3} position={[0, 0.01, 0]} receiveShadow>
        <meshPhysicalMaterial color="#5C88B8" roughness={0.55} />
      </RoundedBox>
      {[-1, 1].map((c) => (
        <RoundedBox key={c} args={[0.03, 0.25, 0.26]} radius={0.008} smoothness={2}
          position={[c * (largeur / 2 - 0.015), 0.13, 0]} castShadow>
          <meshPhysicalMaterial color="#4F7BAB" roughness={0.55} />
        </RoundedBox>
      ))}
      {Array.from({ length: n }).map((_, i) => (
        <mesh key={i} position={[(i - (n - 1) / 2) * 0.16, 0.266, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.052, 0.06, 28]} />
          <meshStandardMaterial color="#3C6290" roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------ la cinétique */

type Cle = { t: number; x: number; y: number; z: number; incl: number; piston: number; colonne: number; goutte: number }

/** Interpolation à secousse minimale : le profil des gestes humains. */
const minJerk = (u: number) => u * u * u * (10 - 15 * u + 6 * u * u)

function interpole(cles: Cle[], t: number): Cle {
  if (t <= cles[0].t) return cles[0]
  for (let i = 0; i < cles.length - 1; i++) {
    const a = cles[i], b = cles[i + 1]
    if (t <= b.t) {
      const u = minJerk((t - a.t) / (b.t - a.t))
      const m = (k: keyof Cle) => (a[k] as number) + ((b[k] as number) - (a[k] as number)) * u
      return { t, x: m('x'), y: m('y'), z: m('z'), incl: m('incl'), piston: m('piston'), colonne: m('colonne'), goutte: m('goutte') }
    }
  }
  return cles[cles.length - 1]
}

/** Les positions des deux tubes dans le portoir. */
const SOURCE = { x: -0.24, z: 0 }
const CIBLE = { x: 0.08, z: 0 }
/** Hauteur du fond des tubes, de la surface du liquide, des bords. */
const FOND = 0.03
const SURFACE = FOND + 0.17
const BORD = FOND + 0.42

/** Le geste complet, tel qu'un opérateur le fait. Temps en secondes. */
function geste(): Cle[] {
  const [c1, c2] = COTES.course
  const repos = { x: 0.62, y: 0.95, z: 0.18, incl: 0.06 }
  const auDessus = (p: { x: number; z: number }) => ({ x: p.x, y: BORD + 0.3, z: p.z })
  const k = (t: number, pos: { x: number; y: number; z: number; incl?: number }, piston: number, colonne: number, goutte: number): Cle =>
    ({ t, x: pos.x, y: pos.y, z: pos.z, incl: pos.incl ?? 0, piston, colonne, goutte })
  return [
    k(0.0, repos, 0, 0, 0),
    k(0.8, repos, 0, 0, 0),
    // on enfonce au premier cran AVANT d'entrer dans le liquide
    k(1.45, repos, c1, 0, 0),
    k(2.5, { ...auDessus(SOURCE), incl: 0 }, c1, 0, 0),
    // on plonge de 2 à 3 mm sous la surface, à la verticale
    k(3.2, { x: SOURCE.x, y: SURFACE - 0.028, z: SOURCE.z }, c1, 0, 0),
    // on relâche lentement : une seconde et demie
    k(4.7, { x: SOURCE.x, y: SURFACE - 0.03, z: SOURCE.z }, 0, 1, 0),
    // on attend une seconde, le cône encore immergé
    k(5.7, { x: SOURCE.x, y: SURFACE - 0.03, z: SOURCE.z }, 0, 1, 0),
    k(6.4, auDessus(SOURCE), 0, 1, 0),
    k(7.6, { ...auDessus(CIBLE), incl: -0.22 }, 0, 1, 0),
    // la pointe vient contre la paroi, près du fond
    k(8.3, { x: CIBLE.x + 0.028, y: FOND + 0.07, z: CIBLE.z, incl: -0.22 }, 0, 1, 0),
    k(9.1, { x: CIBLE.x + 0.028, y: FOND + 0.07, z: CIBLE.z, incl: -0.22 }, c1, 0.08, 0.92),
    // le second cran chasse le volume mort
    k(9.6, { x: CIBLE.x + 0.028, y: FOND + 0.07, z: CIBLE.z, incl: -0.22 }, c2, 0, 1),
    // on ressort en glissant le long de la paroi, piston toujours enfoncé
    k(10.4, { ...auDessus(CIBLE), x: CIBLE.x + 0.02, incl: -0.12 }, c2, 0, 1),
    k(11.0, { ...auDessus(CIBLE), x: CIBLE.x + 0.04, incl: -0.05 }, 0, 0, 1),
    k(12.2, repos, 0, 0, 1),
    k(13.2, repos, 0, 0, 1),
  ]
}

/* ------------------------------------------------------------------ la scène */

/** Ce que la personne règle elle-même, quand c'est elle qui pipette. */
export interface GesteManuel {
  manche: string
  reglage?: number
  profondeur?: number
  bulle?: boolean
}

function Contenu({ manuel }: { manuel?: GesteManuel | null }) {
  const outil = useRef<Group>(null)
  const piston = useRef(0)
  const colonne = useRef(0)
  const goutte = useRef<Mesh>(null)
  const [pris, setPris] = useState(false)
  const temps = useRef(Number(new URLSearchParams(window.location.search).get('t') ?? 0) || 0)
  const cles = useMemo(geste, [])
  const duree = cles[cles.length - 1].t

  useFrame((_, dt) => {
    temps.current += Math.min(dt, 0.1)
    let s: Cle
    if (manuel) {
      s = poseManuelle(manuel, temps.current)
    } else {
      s = interpole(cles, temps.current % duree)
    }
    // le tremblement physiologique : quelques dixièmes de millimètre, amorti
    // quand la pointe est dans un tube (on appuie le poignet)
    const t = temps.current
    const dedans = s.y < BORD ? 0.35 : 1
    const tx = (Math.sin(t * 57.2) * 0.0016 + Math.sin(t * 73.5 + 1.3) * 0.001) * dedans + Math.sin(t * 2.1) * 0.004 * dedans
    const tz = (Math.sin(t * 61.7 + 0.4) * 0.0014 + Math.sin(t * 69.1 + 2.1) * 0.001) * dedans + Math.sin(t * 1.7 + 1) * 0.003 * dedans
    if (outil.current) {
      outil.current.position.set(s.x + tx, s.y, s.z + tz)
      outil.current.rotation.set(0.04, 0, s.incl)
    }
    piston.current = s.piston
    colonne.current = s.colonne
    const p = s.colonne > 0.5 || s.goutte > 0.5
    if (p !== pris) setPris(p)
    if (goutte.current) {
      const g = Math.cbrt(Math.max(0, s.goutte))
      goutte.current.scale.setScalar(Math.max(0.001, g))
      goutte.current.visible = s.goutte > 0.02
    }
  })

  return (
    <>
      <group position={[0, 0, 0]}>
        <PortoirReel n={4} />
        <group position={[SOURCE.x, FOND, SOURCE.z]} scale={0.4}>
          {/* conservation du volume : l'échantillon baisse quand la pointe a aspiré */}
          <Tube remplissage={pris ? 0.53 : 0.58} couleur="#E2D6BC" marque="éch." ouvert={1} graine={2} />
        </group>
        <group position={[CIBLE.x, FOND, CIBLE.z]} scale={0.4}>
          <Tube remplissage={0} marque="mix" ouvert={1} graine={5} />
        </group>
        {/* les 18 µL déposés : une goutte au fond, accrochée à la paroi */}
        <mesh ref={goutte} position={[CIBLE.x + 0.018, FOND + 0.032, CIBLE.z]} scale={0.001}>
          <sphereGeometry args={[0.016, 18, 14]} />
          <meshPhysicalMaterial {...liquide('#E2D6BC', 0.1)} />
        </mesh>
        {/* le témoin, dans le dernier emplacement du portoir (pas posé au bord, dans le vide) */}
        <group position={[0.24, FOND, 0]} scale={0.4}>
          <Tube remplissage={0} marque="T−" ouvert={0} graine={8} />
        </group>
      </group>

      {/* la pipette et la main qui la tient forment un seul corps */}
      <group ref={outil}>
        <MicroPipette piston={piston} colonne={colonne} volume={manuel?.reglage ?? 18} />
        <MainQuiTient cote="droite" hauteur={1.86} rayon={0.156} bras={[0.75, -0.25, 0.9]}
          pouce={() => [0, 2.52 - piston.current + 0.005, 0.006]} />
      </group>

      {/* l'autre main, au repos sur la paillasse, près du portoir */}
      <MainPosee cote="gauche" position={[-1.75, 0, 0.95]} cap={-0.35} />
    </>
  )
}

/** La pose quand la personne pipette elle-même : un état par manche. */
function poseManuelle(m: GesteManuel, t: number): Cle {
  const [c1, c2] = COTES.course
  const prof = Math.min(0.12, (m.profondeur ?? 3) * 0.01)
  const base = { t, incl: 0, goutte: 0 }
  switch (m.manche) {
    case 'calibre':
    case 'reglage':
      return { ...base, x: 0.62, y: 0.95, z: 0.18, incl: 0.06, piston: 0, colonne: 0 }
    case 'cone':
    case 'prehumide':
      return { ...base, x: 0.62, y: 0.95, z: 0.18, incl: 0.06, piston: c1, colonne: 0 }
    case 'plonge':
      return { ...base, x: SOURCE.x, y: SURFACE - prof, z: SOURCE.z, piston: c1, colonne: 0 }
    case 'piston': {
      // on relâche en continu : la colonne monte avec le temps de l'étape
      const u = (Math.sin(t * 0.9) + 1) / 2
      return { ...base, x: SOURCE.x, y: SURFACE - prof, z: SOURCE.z, piston: c1 * (1 - u), colonne: u }
    }
    case 'distribue':
      return { ...base, x: CIBLE.x + 0.028, y: FOND + 0.07, z: CIBLE.z, incl: -0.22, piston: c2, colonne: 0, goutte: 1 }
    default:
      return { ...base, x: 0.62, y: 0.95, z: 0.18, piston: 0, colonne: 0 }
  }
}

/**
 * La scène, sur le banc commun : caméra d'opérateur, lumière de laboratoire,
 * ombres douces, et les épaules de l'opérateur pour porter les bras.
 */
export function PaillassePipette({ manuel }: { manuel?: GesteManuel | null }) {
  return (
    <Banc vue={{ oeil: [1.5, 5.3, 5.6], cible: [0.05, 1.2, 0], fov: 32 }}>
      <Contenu manuel={manuel} />
    </Banc>
  )
}
