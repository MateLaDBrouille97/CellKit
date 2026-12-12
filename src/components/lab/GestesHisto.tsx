import { useMemo, useRef, useState } from 'react'
import { useEpaule } from './Bras'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { Euler, Matrix4, Quaternion, Vector3, type Group, type Mesh } from 'three'
import { suite, tremble, useChronologie, useHorloge, type Cle } from './Banc'
import { MainPrise } from './Prises'
import { MainQuiTient } from './RiggedHand'
import { Lame, MicroTube, Portoir } from './Materiel'
import {
  AiguilleBiopsie, BlocChauffant, Bocal, BulbeRacines, Compresse, Coupe, Dewar, LiegeEchantillon,
  Microscope, Moelle, PinceFine, Pinceau, RasoirReel, Trancheuse, VerreMontreReel,
} from './Materiel2'
import { MainRepos, PipetteTenue, gestePipette, usePlace, useVoie, useTransfert } from './GesteKit'
import { liquide } from './kit'

type V3 = [number, number, number]
const Y = new Vector3(0, 1, 0)

/** Une direction du monde, dans le repère d'un objet tourné par ces angles. */
function dirLocale(v: V3, rx = 0, ry = 0, rz = 0): V3 {
  const q = new Quaternion().setFromEuler(new Euler(rx, ry, rz)).invert()
  const w = new Vector3(...v).applyQuaternion(q)
  return [w.x, w.y, w.z]
}

/** Une direction du monde, dans le repère d'un outil dont l'axe +Y vise `axe`. */
function dansOutil(v: V3, axe: V3): V3 {
  const q = new Quaternion().setFromUnitVectors(Y, new Vector3(...axe).normalize()).invert()
  const w = new Vector3(...v).applyQuaternion(q)
  return [w.x, w.y, w.z]
}

/**
 * Un outil tenu en crayon : la pointe suit `p.x…`. Son axe n'est pas imposé :
 * comme un stylo, il pointe vers l'épaule du même côté, incliné d'au plus 55°
 * sur la paillasse (moins si le geste le demande). C'est ce qui laisse le
 * poignet près du neutre.
 */
/**
 * L'inclinaison confortable d'un outil tenu en crayon : parmi un éventail de
 * directions (vers l'épaule ± 90°, 30 à 70° sur la paillasse), celle où la
 * main qui le tient a le meilleur coût anatomique (avant-bras, poignet,
 * épaule). Recherche large au début, puis locale toutes les 8 images ;
 * l'outil y tourne en douceur. S'applique après le geste, à sa position.
 */
export function useInclinaisonConfortable(g: React.RefObject<Group | null>, cote: 'droite' | 'gauche' = 'droite', elevMax = 1.22, actif: () => boolean = () => true) {
  const epaule = useEpaule(cote)
  const q = useMemo(() => new Quaternion(), [])
  const lisse = useRef<Vector3 | null>(null)
  const cible = useRef<{ lacet: number; elev: number } | null>(null)
  const n = useRef(0)
  useFrame(() => {
    if (!g.current) return
    // le geste reprend la main (passage à la flamme…) : on part de l'orientation qu'il impose
    if (!actif()) { lisse.current = Y.clone().applyQuaternion(g.current.quaternion); return }
    const pos = g.current.getWorldPosition(new Vector3())
    const h = epaule.clone().sub(pos)
    const lacet0 = Math.atan2(h.x, h.z)
    const dir = (l: number, el: number) => new Vector3(Math.sin(l) * Math.cos(el), Math.sin(el), Math.cos(l) * Math.cos(el))
    const evalue = g.current.userData.evalue as ((m: Matrix4) => number) | undefined
    if (evalue && n.current++ % 8 === 0) {
      const essais: { lacet: number; elev: number }[] = []
      if (!cible.current) {
        // l'éventail respecte l'inclinaison maximale que permet le geste (sous un bulbe, l'outil arrive à plat)
        const haut = Math.min(72, elevMax * 57.3), bas = Math.min(30, haut - 14)
        for (let dl = -90; dl <= 90; dl += 15) for (let el = bas; el <= haut + 0.1; el += (haut - bas) / 6) essais.push({ lacet: lacet0 + dl / 57.3, elev: el / 57.3 })
      } else {
        for (const dl of [-10, 0, 10]) for (const de of [-6, 0, 6]) essais.push({ lacet: cible.current.lacet + dl / 57.3, elev: Math.max(Math.min(0.5, elevMax - 0.25), Math.min(elevMax, cible.current.elev + de / 57.3)) })
      }
      let best = { s: -Infinity, c: essais[0] }
      for (const c of essais) {
        const m = new Matrix4().compose(pos, new Quaternion().setFromUnitVectors(Y, dir(c.lacet, c.elev)), new Vector3(1, 1, 1))
        // préférence douce : outil vers l'épaule, incliné vers 50°, et pas de changement sans raison
        let sc = evalue(m) - 0.6 * Math.abs(c.lacet - lacet0) - 0.8 * Math.abs(c.elev - Math.min(0.87, elevMax))
        if (cible.current) sc -= 0.5 * (Math.abs(c.lacet - cible.current.lacet) + Math.abs(c.elev - cible.current.elev))
        if (sc > best.s) best = { s: sc, c }
      }
      cible.current = best.c
    }
    const voulu = cible.current ? dir(cible.current.lacet, cible.current.elev) : dir(lacet0, Math.min(elevMax, 0.87))
    lisse.current = lisse.current ? lisse.current.lerp(voulu, 0.1).normalize() : voulu
    g.current.quaternion.copy(q.setFromUnitVectors(Y, lisse.current))
  })
}

/** Un outil tenu en crayon : la pointe suit `p.x…`, son inclinaison est celle où la main est à l'aise. */
function useOutilCrayon(etat: React.MutableRefObject<Record<string, number>>, p: string, axe: V3, graine = 0, cote: 'droite' | 'gauche' = 'droite') {
  const g = useRef<Group>(null)
  const elevMax = useMemo(() => Math.min(1.22, Math.asin(new Vector3(...axe).normalize().y)), [axe[0], axe[1], axe[2]])
  useFrame(() => {
    const e = etat.current
    if (!g.current) return
    const [tx, ty, tz] = tremble(e.temps ?? 0, graine, e[p + 'y'] < 0.5 ? 0.4 : 1)
    g.current.position.set(e[p + 'x'] + tx, e[p + 'y'] + ty, e[p + 'z'] + tz)
  })
  useInclinaisonConfortable(g, cote, elevMax)
  return g
}

/** La main droite en prise crayon sur un outil d'axe `axe`, tenu à `hauteur` de la pointe. */
function CrayonDroit({ axe, hauteur, cote = 'droite', bras, ecart = 0.008 }: {
  axe: V3; hauteur: number; cote?: 'droite' | 'gauche'; bras?: V3; ecart?: number
}) {
  const b = bras ?? (cote === 'droite' ? [0.55, -0.45, 0.7] : [-0.55, -0.45, 0.7])
  const p: V3 = cote === 'droite' ? [-0.6, -0.4, 0] : [0.6, -0.4, 0]
  return (
    <MainPrise cote={cote} type="crayon" point={[0, hauteur, 0]} axe={[0, 1, 0]} ecart={ecart}
      bras={dansOutil(b, axe)} paume={dansOutil(p, axe)} />
  )
}

/* ============================================================== rasoir */

const MOELLE: V3 = [-0.12, 0.82, 0.12]
const VERRE_EAU: V3 = [0.55, 0, 0.6]

/**
 * La coupe à main levée : la main gauche tient la moelle debout, la droite
 * tire la lame d'un seul trait, à plat, en la faisant glisser vers soi ; la
 * coupe reste sur la lame mouillée et part dans l'eau du verre de montre.
 */
export function GesteRasoir() {
  const cles = useMemo<Cle[]>(() => {
    const R = (x: number, y: number, z: number) => ({ 'r.x': x, 'r.y': y, 'r.z': z })
    const haut = MOELLE[1] + 0.0015
    return suite({ ...R(0.6, 0.95, 0.45), c: 0, 'c.vis': 0 }, [
      [0.8, {}],
      [1.8, R(MOELLE[0] + 0.32, haut + 0.01, MOELLE[2] - 0.05)],
      [2.2, R(MOELLE[0] + 0.3, haut, MOELLE[2] - 0.05)],
      // un seul trait, long et tiré : la lame avance et glisse vers l'opérateur
      [3.1, { ...R(MOELLE[0] - 0.16, haut, MOELLE[2] + 0.07), 'c.vis': 1 }],
      [3.5, R(MOELLE[0] - 0.2, haut + 0.04, MOELLE[2] + 0.12)],
      [4.6, R(VERRE_EAU[0] + 0.0, 0.12, VERRE_EAU[2])],
      [5.0, R(VERRE_EAU[0], 0.045, VERRE_EAU[2])],
      [5.4, { c: 1 }],
      [6.0, R(VERRE_EAU[0] + 0.05, 0.25, VERRE_EAU[2])],
      [7.2, R(0.6, 0.95, 0.45)],
      [8.0, { 'c.vis': 0 }],
    ])
  }, [])
  const etat = useChronologie(cles)
  const rasoir = usePlace(etat, 'r.', { graine: 0.9 })
  const coupe = useRef<Mesh>(null)
  useFrame(() => {
    const e = etat.current
    if (!coupe.current) return
    coupe.current.visible = e['c.vis'] > 0.5
    if (e.c < 0.5) coupe.current.position.set(e['r.x'] + 0.035, e['r.y'] + 0.0025, e['r.z'])
    else coupe.current.position.set(VERRE_EAU[0] - 0.02, 0.045, VERRE_EAU[2] + 0.02)
  })
  const ry = -Math.PI / 2
  return (
    <>
      <group position={MOELLE}>
        <Moelle />
        {/* la main gauche tient la moelle à 2 cm sous son sommet : le rasoir passe au-dessus de ses doigts */}
        <MainPrise cote="gauche" type="pince" point={[0, -0.2, 0]} axe={[0, 0, 1]} ecart={0.013}
          autres={[2.4, 2.9, 3.3]} bras={[-0.72, -0.42, 0.55]} paume={[1, 0, 0]} />
      </group>
      <group position={VERRE_EAU}><VerreMontreReel couleur="#D8E8EC" /></group>
      <Coupe ref={coupe} />
      <group ref={rasoir} rotation={[0, ry, 0]}>
        <RasoirReel />
        {/* le rasoir pincé par son dos, à plat ; les doigts libres repliés dans la paume, au-dessus du plan de coupe */}
        {/* le dos de la lame entre la pulpe du pouce et l'index ; l'axe de pince penche vers le milieu
            du corps : l'avant-bras reste en demi-pronation au lieu de tourner au-delà de sa butée */}
        <MainPrise type="pince" point={[0, 0.004, -0.19]} axe={dirLocale([-0.5, 0.75, 0.43], 0, ry)} ecart={0.004} incline={0.5}
          autres={[3.6, 3.6, 3.6]} bras={dirLocale([0.6, -0.45, 0.65], 0, ry)} />
      </group>
    </>
  )
}

/* ======================================================= bains au pinceau */

const BAINS_PINCEAU: Record<string, string[]> = {
  vider: ['#EEF2E6', '#DCEAF0'],
  acide: ['#EEF0E6', '#DCEAF0'],
  carmin: ['#2F7A52', '#DCEAF0', '#C2316B'],
}

/**
 * Le passage d'un bain à l'autre : la pointe du pinceau glisse sous la coupe,
 * la soulève, la porte, la dépose. La coupe prend la couleur du bain.
 */
export function GesteBains({ seq = 'carmin' }: { seq?: string }) {
  const bains = BAINS_PINCEAU[seq] ?? BAINS_PINCEAU.carmin
  // des verres de montre de 6 cm, à 7,8 cm d'axe en axe : 1,8 cm de jour, ils ne se touchent pas
  const X = (i: number) => (i - (bains.length - 1) / 2) * 0.78
  const axe: V3 = [0.45, 0.8, 0.45]
  const cles = useMemo<Cle[]>(() => {
    const P = (x: number, y: number, z: number) => ({ 'p.x': x, 'p.y': y, 'p.z': z })
    const etapes: [number, Record<string, number>][] = []
    let t = 0.5
    for (let i = 0; i < bains.length - 1; i++) {
      etapes.push([t + 1.0, { ...P(X(i) + 0.02, 0.12, 0), dans: i }])
      etapes.push([t + 1.5, P(X(i), 0.042, 0)])
      etapes.push([t + 2.0, { ...P(X(i) - 0.02, 0.043, 0), porte: 1 }])
      etapes.push([t + 2.4, P(X(i), 0.14, 0)])
      etapes.push([t + 3.4, P(X(i + 1), 0.14, 0)])
      etapes.push([t + 3.9, P(X(i + 1), 0.043, 0)])
      etapes.push([t + 4.3, { ...P(X(i + 1) + 0.03, 0.042, 0), porte: 0, dans: i + 1 }])
      etapes.push([t + 4.8, P(X(i + 1) + 0.05, 0.16, 0.05)])
      t += 5.2
    }
    etapes.push([t + 1.0, P(0.6, 0.5, 0.35)])
    etapes.push([t + 2.0, { dans: 0 }])
    return suite({ ...P(0.6, 0.5, 0.35), porte: 0, dans: 0 }, etapes)
  }, [bains.length])
  const etat = useChronologie(cles)
  const pinceau = useOutilCrayon(etat, 'p.', axe, 0.2)
  const coupe = useRef<Mesh>(null)
  const [teinte, setTeinte] = useState(0)
  useFrame(() => {
    const e = etat.current
    const d = Math.round(e.dans)
    if (d !== teinte) setTeinte(d)
    if (!coupe.current) return
    if (e.porte > 0.5) coupe.current.position.set(e['p.x'], e['p.y'] + 0.004, e['p.z'])
    else coupe.current.position.set(X(d) + 0.0, 0.041, 0.01)
  })
  // la coupe se charge du colorant du bain où elle a séjourné
  const couleurCoupe = teinte === 0 ? '#E6EED8' : bains[teinte] === '#DCEAF0' ? '#7FA28A' : bains[teinte]
  return (
    <>
      {bains.map((c, i) => <group key={i} position={[X(i), 0, 0]}><VerreMontreReel couleur={c} /></group>)}
      <Coupe ref={coupe} couleur={couleurCoupe} rayon={0.045} />
      <group ref={pinceau}>
        <Pinceau />
        <CrayonDroit axe={axe} hauteur={0.62} ecart={0.007} />
      </group>
      <MainRepos position={[-1.45, 0, 0.85]} cap={-0.2} />
    </>
  )
}

/* ============================================================ bocaux HE */

const BOCAUX = [
  { couleur: '#3F2A6B', prend: '#6A4E96' },
  { couleur: '#DCEAF0', prend: '#7C64A2' },
  { couleur: '#D8566E', prend: '#B46A92' },
  { couleur: '#EEF0EC', prend: '#B06A90' },
]

/**
 * La coloration en bocaux : la lame, tenue par son bout dépoli, plonge dans
 * chaque bain, ressort, s'égoutte contre le bord, passe au suivant.
 */
export function GesteBocaux() {
  // des bocaux de Coplin de 7 cm, espacés de 9,5 cm entre axes : 2,5 cm de jour entre eux
  const X = (i: number) => -1.425 + i * 0.95
  const cles = useMemo<Cle[]>(() => {
    const L = (x: number, y: number) => ({ 'l.x': x, 'l.y': y, 'l.z': 0 })
    const etapes: [number, Record<string, number>][] = []
    let t = 0.5
    BOCAUX.forEach((_, i) => {
      etapes.push([t + 1.0, L(X(i), 1.55)])
      etapes.push([t + 1.6, L(X(i), 0.68)])
      etapes.push([t + 2.8, { ...L(X(i), 0.7), bain: i + 1 }])
      etapes.push([t + 3.4, { ...L(X(i), 1.5), 'l.rx': 0 }])
      // on égoutte : le bas de la lame touche le bord du bocal
      etapes.push([t + 3.8, { ...L(X(i) + 0.27, 1.32), 'l.rx': 0.25 }])
      etapes.push([t + 4.2, { ...L(X(i) + 0.27, 1.5), 'l.rx': 0 }])
      t += 4.4
    })
    etapes.push([t + 1.2, L(2.0, 1.5)])
    etapes.push([t + 2.2, { bain: 0 }])
    return suite({ ...L(2.0, 1.5), 'l.rx': 0, 'l.rz': -Math.PI / 2, bain: 0 }, etapes)
  }, [])
  const etat = useChronologie(cles)
  const lame = usePlace(etat, 'l.', { graine: 0.6 })
  const [bain, setBain] = useState(0)
  useFrame(() => { const b = Math.floor(etat.current.bain); if (b !== bain) setBain(b) })
  const rz = -Math.PI / 2
  return (
    <>
      {BOCAUX.map((b, i) => <group key={i} position={[X(i), 0, 0]}><Bocal couleur={b.couleur} /></group>)}
      <group ref={lame}>
        <Lame texte="HE" couleur={bain === 0 ? '#E8D8D4' : BOCAUX[bain - 1].prend} etale={0.8} />
        <MainPrise type="pince" point={[-0.33, 0.005, 0]} axe={[0, 1, 0]} ecart={0.0012}
          autres={[2.2, 2.8, 3.2]} bras={dirLocale([0.5, -0.5, 0.7], 0, 0, rz)} paume={dirLocale([0, 0, -1], 0, 0, rz)} />
      </group>
      <MainRepos position={[-1.65, 0, 0.9]} cap={-0.2} />
    </>
  )
}

/* ================================================ cryostat et microtome */

const VOLANT: V3 = [2.26, 1.15, -1.1]

/**
 * La coupe au cryostat ou au microtome : la main droite tourne le volant d'un
 * mouvement régulier, la gauche guide la coupe au pinceau (cryostat) ou lève
 * le ruban à la pince (microtome).
 */
export function GesteTrancheuse({ froid }: { froid: boolean }) {
  const horloge = useHorloge()
  const angle = useRef(0)
  const main = useRef<Group>(null)
  const [nb, setNb] = useState(0)
  useFrame(() => {
    // un tour en 1,6 s : la cadence d'une coupe à la main
    const a = horloge.current * ((Math.PI * 2) / 1.6)
    angle.current = a
    if (main.current) {
      main.current.position.set(VOLANT[0] + 0.55, VOLANT[1] + 0.88 * Math.cos(a), VOLANT[2] + 0.88 * Math.sin(a))
    }
    const n = Math.floor(a / (Math.PI * 2)) % 7
    if (n !== nb) setNb(n)
  })
  const outil = useRef<Group>(null)
  const axeG: V3 = [-0.5, 0.62, 0.6]
  useFrame(() => {
    if (!outil.current) return
    const t = horloge.current
    // l'autre main suit la coupe qui se forme, sans à-coup
    const u = ((angle.current / (Math.PI * 2)) % 1)
    outil.current.position.set(-0.12 + Math.sin(t * 0.8) * 0.02, 2.26 + (froid ? 0 : 0.01), -0.55 + u * (froid ? 0.05 : 0.02))
    outil.current.quaternion.setFromUnitVectors(Y, new Vector3(...axeG).normalize())
  })
  return (
    <>
      <group position={[0, 0, -1.2]}><Trancheuse froid={froid} volant={angle} /></group>
      {/* les coupes : sur la plaque anti-roulis au cryostat, en ruban au microtome */}
      {Array.from({ length: nb + 1 }).map((_, j) => (
        froid
          ? <mesh key={j} position={[0.18 - j * 0.07, 2.218, -0.62]} rotation={[0.3 - Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.12, 0.1]} />
              <meshStandardMaterial color="#EDE6DE" roughness={0.6} transparent opacity={0.85} />
            </mesh>
          : <mesh key={j} position={[0, 2.19 - j * 0.035, -0.55 + j * 0.13]} rotation={[0.35 + j * 0.06 - Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.18, 0.13]} />
              <meshStandardMaterial color="#F2E8CC" roughness={0.5} transparent opacity={0.88} />
            </mesh>
      ))}
      <group ref={main} rotation={[0, 0, -Math.PI / 2]}>
        {/* la poignée de la manivelle tourne librement dans la main : la main roule autour d'elle
            pour suivre l'avant-bras, coude bas, épaule jamais levée au-dessus de l'horizontale */}
        <MainQuiTient cote="droite" hauteur={0} rayon={0.058} bras={dirLocale([0.3, -0.6, 0.8], 0, 0, -Math.PI / 2)} suivre />
      </group>
      <group ref={outil}>
        {froid ? <Pinceau /> : <PinceFine />}
        <CrayonDroit cote="gauche" axe={axeG} hauteur={froid ? 0.42 : 0.45} ecart={0.008} />
      </group>
    </>
  )
}

/* ============================================================ inclusion */

/** L'inclusion : à la pince, on oriente le fragment dans la paraffine encore liquide. */
export function GesteInclusion() {
  const axe: V3 = [0.42, 0.82, 0.4]
  const cles = useMemo<Cle[]>(() => {
    const P = (x: number, y: number, z: number) => ({ 'p.x': x, 'p.y': y, 'p.z': z })
    return suite({ ...P(0.5, 0.45, 0.3), ouvert: 0.3, rot: 0.7 }, [
      [1.0, P(0.03, 0.08, 0)],
      [1.4, { ...P(0.03, 0.035, 0), ouvert: 0.05 }],
      [2.6, { ...P(-0.01, 0.035, 0.01), rot: 0 }],
      [3.0, { ouvert: 0.35 }],
      [3.5, P(0.05, 0.12, 0.05)],
      [4.4, P(0.5, 0.45, 0.3)],
      [5.4, { rot: 0.7 }],
    ])
  }, [])
  const etat = useChronologie(cles)
  const pince = useOutilCrayon(etat, 'p.', axe, 0.8)
  const ouvert = useVoie(etat, 'ouvert', 0.3)
  const frag = useRef<Mesh>(null)
  useFrame(() => { if (frag.current) frag.current.rotation.y = etat.current.rot })
  return (
    <>
      {/* le moule d'inox, la paraffine fondue, la cassette posée à côté */}
      <RoundedBox args={[0.32, 0.07, 0.32]} radius={0.01} smoothness={2} position={[0, 0.035, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#B9BEBD" roughness={0.35} metalness={0.85} />
      </RoundedBox>
      <mesh position={[0, 0.056, 0]}><boxGeometry args={[0.28, 0.03, 0.28]} />
        <meshPhysicalMaterial color="#F1E6BE" roughness={0.15} transmission={0.6} thickness={0.03} /></mesh>
      <mesh ref={frag} position={[0, 0.045, 0]}><boxGeometry args={[0.1, 0.02, 0.05]} /><meshStandardMaterial color="#C88A86" roughness={0.6} /></mesh>
      <RoundedBox args={[0.3, 0.06, 0.38]} radius={0.01} smoothness={2} position={[-0.55, 0.03, 0.1]} castShadow>
        <meshStandardMaterial color="#E9A23B" roughness={0.6} />
      </RoundedBox>
      <mesh position={[0, 0.95, -0.35]} rotation={[0.5, 0, 0]}><cylinderGeometry args={[0.03, 0.02, 0.4, 14]} /><meshStandardMaterial color="#9EA4A3" metalness={0.7} roughness={0.3} /></mesh>
      <group ref={pince}>
        <PinceFine ouvert={ouvert} />
        <CrayonDroit axe={axe} hauteur={0.6} />
      </group>
      <MainRepos position={[-1.4, 0, 0.85]} cap={-0.2} />
    </>
  )
}

/* ========================================================== prélèvement */

/**
 * Après la biopsie : la main gauche tient l'aiguille, la pince retire le
 * fragment de la fenêtre, le pose sur la compresse et l'oriente dans le sens
 * des fibres.
 */
export function GestePrelevement() {
  const axe: V3 = [0.42, 0.82, 0.4]
  const rzA = 0.95
  const fenetre = useMemo(() => new Vector3(0.02, 0.12, 0).applyEuler(new Euler(0, 0, rzA)).add(new Vector3(-0.45, 0.34, 0.05)), [])
  const cles = useMemo<Cle[]>(() => {
    const P = (x: number, y: number, z: number) => ({ 'p.x': x, 'p.y': y, 'p.z': z })
    const F = (x: number, y: number, z: number) => ({ 'f.x': x, 'f.y': y, 'f.z': z })
    const fx = fenetre.x, fy = fenetre.y, fz = fenetre.z
    return suite({ ...P(0.55, 0.5, 0.35), ...F(fx, fy, fz), ouvert: 0.4, 'f.ry': 0.9 }, [
      [1.2, P(fx + 0.02, fy + 0.01, fz)],
      [1.6, { ouvert: 0.05 }],
      [2.6, { ...P(0.22, 0.12, 0.1), ...F(0.2, 0.11, 0.1) }],
      [3.1, { ...P(0.22, 0.035, 0.1), ...F(0.2, 0.025, 0.1) }],
      [3.5, { ouvert: 0.35 }],
      // on le tourne pour aligner les fibres sur l'axe de la compresse
      [4.0, P(0.25, 0.03, 0.12)],
      [4.8, { 'f.ry': 0 }],
      [5.3, P(0.4, 0.3, 0.3)],
      [6.4, P(0.55, 0.5, 0.35)],
      [7.4, { ...F(fx, fy, fz), 'f.ry': 0.9, ouvert: 0.4 }],
    ])
  }, [fenetre])
  const etat = useChronologie(cles)
  const pince = useOutilCrayon(etat, 'p.', axe, 0.3)
  const frag = usePlace(etat, 'f.', { fixe: true })
  const ouvert = useVoie(etat, 'ouvert', 0.4)
  return (
    <>
      <group position={[0.2, 0, 0.1]}><Compresse /></group>
      <group ref={frag}>
        <mesh rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.018, 0.07, 6, 12]} />
          <meshStandardMaterial color="#A8423C" roughness={0.55} /></mesh>
      </group>
      <group position={[-0.45, 0.34, 0.05]} rotation={[0, 0, rzA]}>
        <AiguilleBiopsie />
        <MainQuiTient cote="gauche" hauteur={1.15} rayon={0.03} bras={dirLocale([-0.7, -0.35, 0.6], 0, 0, rzA)} />
      </group>
      <group ref={pince}>
        <PinceFine ouvert={ouvert} />
        <CrayonDroit axe={axe} hauteur={0.6} />
      </group>
    </>
  )
}

/* ========================================================= congélation */

/**
 * La congélation : la pince longue plonge le liège dans l'isopentane refroidi
 * par l'azote, l'agite doucement, le ressort givré.
 */
export function GesteFroid() {
  const axe: V3 = [0.3, 0.88, 0.38]
  const cles = useMemo<Cle[]>(() => {
    const P = (x: number, y: number, z: number) => ({ 'p.x': x, 'p.y': y, 'p.z': z })
    const etapes: [number, Record<string, number>][] = [
      [1.0, P(0.0, 1.55, -0.25)],
      [1.8, { ...P(0.0, 1.02, -0.25), vapeur: 1 }],
    ]
    // dix à vingt secondes en vrai : on agite doucement, ici en raccourci
    for (let i = 1; i <= 8; i++) etapes.push([1.8 + i * 0.4, P(Math.cos(i * 1.6) * 0.06, 1.0, -0.25 + Math.sin(i * 1.6) * 0.06)])
    etapes.push([5.6, { ...P(0.0, 1.6, -0.25), givre: 1, vapeur: 0.3 }])
    etapes.push([7.0, P(0.65, 0.9, 0.35)])
    etapes.push([8.4, {}])
    etapes.push([8.6, { givre: 0 }])
    return suite({ ...P(0.65, 0.9, 0.35), givre: 0, vapeur: 0.3 }, etapes)
  }, [])
  const etat = useChronologie(cles)
  const pince = useOutilCrayon(etat, 'p.', axe, 0.5)
  const vapeur = useVoie(etat, 'vapeur', 0.3)
  const [givre, setGivre] = useState(0)
  useFrame(() => { const g = etat.current.givre > 0.5 ? 1 : 0; if (g !== givre) setGivre(g) })
  return (
    <>
      <group position={[0, 0, -0.25]}><Dewar vapeur={vapeur} /></group>
      <group ref={pince}>
        <group scale={[1, 1.45, 1]}><PinceFine /></group>
        {/* le liège, serré par la pointe de la pince, l'échantillon dessous */}
        <group position={[0, -0.01, 0]} rotation={[Math.PI, 0, 0]}><LiegeEchantillon givre={givre} /></group>
        <CrayonDroit axe={axe} hauteur={0.75} />
      </group>
      <MainRepos position={[-1.2, 0, 0.75]} cap={-0.2} />
    </>
  )
}

/* ========================================================= dépôt sur lame */

/** Une goutte de fixateur ou de sérum déposée à la pipette sur la coupe entourée. */
export function GesteDepot({ couleur = '#F2EFE6' }: { couleur?: string }) {
  const SOURCE = { x: -0.55, z: 0 }
  const CIBLE = { x: 0.36, z: 0.05 }
  const cles = useMemo(() => gestePipette({
    source: SOURCE, surface: 0.03 + 0.17, bordSource: 0.03 + 0.42,
    cible: CIBLE, depot: 0.05, bordCible: 0.02,
  }), [])
  const etat = useChronologie(cles)
  // conservation du volume : le tube d'anticorps baisse quand la pointe aspire
  const tDep = useTransfert(etat)
  const goutte = useRef<Mesh>(null)
  useFrame(() => {
    const g = etat.current.goutte
    if (goutte.current) { goutte.current.visible = g > 0.02; goutte.current.scale.set(1, 0.45, 1).multiplyScalar(Math.max(0.01, Math.cbrt(g))) }
  })
  return (
    <>
      <group position={[0.3, 0, 0.05]}>
        <Lame texte="M1" />
        {/* la coupe, et le cercle hydrophobe tracé autour */}
        <mesh position={[0.06, 0.0106, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.04, 24]} /><meshStandardMaterial color="#E2C8C6" roughness={0.6} /></mesh>
        <mesh position={[0.06, 0.0108, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.07, 0.078, 36]} /><meshStandardMaterial color="#2C3E5C" roughness={0.5} /></mesh>
        <mesh ref={goutte} position={[0.06, 0.012, 0]}><sphereGeometry args={[0.06, 24, 16]} />
          <meshPhysicalMaterial {...liquide(couleur, 0.15)} /></mesh>
      </group>
      <group position={[SOURCE.x, 0.03, SOURCE.z]}><MicroTube niveau={tDep.pris ? 0.52 : 0.6} couleur={couleur} ouvert={1} /></group>
      {/* le tube d'anticorps tient dans un vrai portoir, pas debout sur sa pointe */}
      <Portoir x={SOURCE.x} n={3} z={SOURCE.z} />
      <PipetteTenue etat={etat} volume={50} />
      <MainRepos position={[-1.75, 0, 0.95]} cap={-0.35} />
    </>
  )
}

/* =========================================================== microscope */

/** La mise au point : les deux mains sur les molettes, l'œil aux oculaires. */
export function GesteMicroscope() {
  const horloge = useHorloge()
  const molette = useRef(0)
  const d = useRef<Group>(null)
  const g = useRef<Group>(null)
  useFrame(() => {
    const t = horloge.current
    // on cherche le plan net : un va-et-vient lent, de plus en plus fin
    molette.current = Math.sin(t * 0.7) * 0.35 * (0.6 + 0.4 * Math.cos(t * 0.23))
    // la molette tourne sous les pulpes qui roulent : la main elle-même ne bouge presque pas,
    // un léger roulis du poignet, et les doigts qui accompagnent (pouce vers le bas, index vers le haut)
    if (d.current) d.current.rotation.x = molette.current * 0.3
    if (g.current) g.current.rotation.x = molette.current * 0.3
  })
  const Z = -0.6
  return (
    <>
      <group position={[0, 0, Z]}><Microscope molette={molette} /></group>
      <group position={[0.48 + 0.07, 0.75, -0.82 + Z]}>
        <group ref={d}>
          <MainPrise cote="droite" type="pince" point={[0, 0, 0]} axe={[0, 0, 1]} ecart={0.034}
            autres={[2.0, 2.6, 3.0]} bras={[0.5, -0.55, 0.65]} paume={[-1, 0, 0]} />
        </group>
      </group>
      <group position={[-0.48 - 0.07, 0.75, -0.82 + Z]}>
        <group ref={g}>
          <MainPrise cote="gauche" type="pince" point={[0, 0, 0]} axe={[0, 0, 1]} ecart={0.034}
            autres={[2.0, 2.6, 3.0]} bras={[-0.5, -0.55, 0.65]} paume={[1, 0, 0]} />
        </group>
      </group>
    </>
  )
}

/* ============================================================== racines */

/**
 * Prélever les pointes : la main gauche tient le bulbe sorti de l'eau, la
 * pince fine pince le dernier centimètre d'une racine, l'arrache d'un petit
 * coup, et le dépose dans le verre de montre.
 */
export function GesteRacine() {
  // la pince arrive presque à plat (≤ 28°) par le côté : debout, son corps traverserait le bulbe
  const axe: V3 = [0.6, 0.4, 0.6]
  const BULBE: V3 = [-0.25, 0, 0.1]
  const VERRE: V3 = [0.45, 0, 0.35]
  // l'extrémité de la racine visée, dans le repère du monde
  const BOUT: V3 = [BULBE[0] + 0.08, 0.36, BULBE[2]]
  const cles = useMemo<Cle[]>(() => {
    const P = (x: number, y: number, z: number) => ({ 'p.x': x, 'p.y': y, 'p.z': z })
    return suite({ ...P(0.55, 0.55, 0.45), ouvert: 0.4, porte: 0, coupee: 0, depose: 0 }, [
      [1.0, P(BOUT[0] + 0.02, BOUT[1] + 0.02, BOUT[2] + 0.02)],
      [1.4, { ...P(BOUT[0], BOUT[1] + 0.005, BOUT[2]), ouvert: 0.35 }],
      [1.7, { ouvert: 0.03 }],
      // un petit coup sec vers le bas : le dernier centimètre se détache
      [1.95, { ...P(BOUT[0] + 0.004, BOUT[1] - 0.02, BOUT[2] + 0.01), porte: 1, coupee: 1 }],
      [2.7, P(BOUT[0] + 0.15, 0.25, BOUT[2] + 0.15)],
      [3.6, P(VERRE[0], 0.1, VERRE[2])],
      [3.9, P(VERRE[0], 0.05, VERRE[2])],
      [4.2, { ouvert: 0.4, porte: 0, depose: 1 }],
      [4.7, P(VERRE[0] + 0.05, 0.2, VERRE[2] + 0.05)],
      [5.8, P(0.55, 0.55, 0.45)],
      [6.8, {}],
      [6.9, { coupee: 0, depose: 0 }],
    ])
  }, [])
  const etat = useChronologie(cles)
  const pince = useOutilCrayon(etat, 'p.', axe, 0.6)
  const ouvert = useVoie(etat, 'ouvert', 0.4)
  const pointe = useRef<Mesh>(null)
  const [coupee, setCoupee] = useState(0)
  useFrame(() => {
    const e = etat.current
    const c = e.coupee > 0.5 ? 1 : 0
    if (c !== coupee) setCoupee(c)
    if (!pointe.current) return
    pointe.current.visible = e.coupee > 0.5
    if (e.porte > 0.5) pointe.current.position.set(e['p.x'], e['p.y'] - 0.008, e['p.z'])
    else if (e.depose > 0.5) pointe.current.position.set(VERRE[0] - 0.02, 0.042, VERRE[2])
  })
  return (
    <>
      <group position={BULBE}>
        <BulbeRacines coupees={coupee} verre={false} />
        <MainQuiTient cote="gauche" hauteur={1.0} rayon={0.27} bras={[-0.7, -0.3, 0.6]} />
      </group>
      <group position={[-0.7, 0, -0.75]}><BulbeRacines coupees={0} /></group>
      <group position={VERRE}><VerreMontreReel couleur="#DCEAF0" /></group>
      <mesh ref={pointe} rotation={[Math.PI / 2, 0, 0.3]}>
        <capsuleGeometry args={[0.007, 0.08, 4, 10]} /><meshStandardMaterial color="#F1EAD2" roughness={0.6} />
      </mesh>
      <group ref={pince}>
        <PinceFine ouvert={ouvert} />
        <CrayonDroit axe={axe} hauteur={0.6} />
      </group>
    </>
  )
}

/**
 * Fixer : par immersion. Les pointes de racines passent à la pince dans le
 * tube de Carnoy ; le fragment de tissu, dans le pot de formol (dix fois son
 * volume).
 */
export function GesteFixation({ objet = 'racine' }: { objet?: 'racine' | 'tissu' }) {
  const axe: V3 = [0.42, 0.82, 0.4]
  const DEPART: V3 = [0.15, 0, 0.25]
  const tissu = objet === 'tissu'
  const POT: V3 = tissu ? [-0.5, 0.0, 0.1] : [-0.45, 0.28, 0.25]
  const fond = tissu ? 0.12 : POT[1] + 0.06
  const n = tissu ? 1 : 3
  const cles = useMemo<Cle[]>(() => {
    const P = (x: number, y: number, z: number) => ({ 'p.x': x, 'p.y': y, 'p.z': z })
    const etapes: [number, Record<string, number>][] = []
    let t = 0.5
    for (let k = 0; k < n; k++) {
      const px = DEPART[0] - 0.05 + k * 0.05
      etapes.push([t + 1.0, { ...P(px, 0.1, DEPART[2]), porte: 0, k }])
      etapes.push([t + 1.4, { ...P(px, tissu ? 0.035 : 0.045, DEPART[2]), ouvert: 0.4 }])
      etapes.push([t + 1.7, { ouvert: tissu ? 0.12 : 0.03, porte: 1 }])
      etapes.push([t + 2.2, P(px, 0.25, DEPART[2])])
      etapes.push([t + 3.2, P(POT[0], (tissu ? 0.55 : POT[1] + 0.32), POT[2])])
      etapes.push([t + 3.6, P(POT[0], (tissu ? 0.3 : POT[1] + 0.2), POT[2])])
      etapes.push([t + 3.9, { ouvert: 0.4, porte: 0, faits: k + 1 }])
      etapes.push([t + 4.3, P(POT[0] + 0.1, (tissu ? 0.6 : POT[1] + 0.4), POT[2])])
      t += 4.5
    }
    etapes.push([t + 1.0, P(0.5, 0.5, 0.4)])
    etapes.push([t + 2.0, { faits: 0 }])
    return suite({ ...P(0.5, 0.5, 0.4), ouvert: 0.4, porte: 0, k: 0, faits: 0 }, etapes)
  }, [tissu, n])
  const etat = useChronologie(cles)
  const pince = useOutilCrayon(etat, 'p.', axe, 0.6)
  const ouvert = useVoie(etat, 'ouvert', 0.4)
  const morceaux = useRef<(Mesh | null)[]>([])
  useFrame(() => {
    const e = etat.current
    morceaux.current.forEach((m, k) => {
      if (!m) return
      if (e.porte > 0.5 && Math.round(e.k) === k) m.position.set(e['p.x'], e['p.y'] - 0.008, e['p.z'])
      // dans le fixateur, ils coulent lentement au fond
      else if (k < e.faits) m.position.set(POT[0] + (k - 1) * 0.01, fond + k * 0.006, POT[2])
      else m.position.set(DEPART[0] - 0.05 + k * 0.05, tissu ? 0.03 : 0.04, DEPART[2])
    })
  })
  return (
    <>
      {tissu
        ? <group position={DEPART}><mesh position={[0, 0.005, 0]}><cylinderGeometry args={[0.3, 0.3, 0.01, 32]} /><meshPhysicalMaterial color="#F0EEE8" roughness={0.4} /></mesh></group>
        : <group position={DEPART}><VerreMontreReel couleur="#DCEAF0" /></group>}
      {Array.from({ length: n }).map((_, k) => (
        <mesh key={k} ref={(m) => { morceaux.current[k] = m }} rotation={[0, k * 0.7, Math.PI / 2]}>
          {tissu
            ? <boxGeometry args={[0.04, 0.12, 0.08]} />
            : <capsuleGeometry args={[0.006, 0.08, 4, 10]} />}
          <meshStandardMaterial color={tissu ? '#C47C78' : '#F1EAD2'} roughness={0.6} />
        </mesh>
      ))}
      {tissu
        // le pot de formol : 60 mL, dix fois le volume du fragment
        ? <group position={POT}>
            <mesh position={[0, 0.3, 0]} castShadow><cylinderGeometry args={[0.24, 0.24, 0.6, 32, 1, true]} /><meshPhysicalMaterial {...liquide('#EEF0EA', 0)} transparent opacity={0.6} side={2} /></mesh>
            <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.23, 0.23, 0.48, 32]} /><meshPhysicalMaterial {...liquide('#EEF1E8', 0.05)} /></mesh>
            <mesh position={[0.42, 0.04, 0]}><cylinderGeometry args={[0.26, 0.26, 0.08, 32]} /><meshStandardMaterial color="#D24A3A" roughness={0.5} /></mesh>
            {/* tenu à mi-hauteur : les doigts repliés restent au-dessus de la paillasse */}
            <MainQuiTient cote="gauche" hauteur={0.42} rayon={0.24} bras={[-0.7, -0.35, 0.6]} />
          </group>
        : <group position={POT}>
            <MicroTube niveau={0.7} couleur="#EFEDE0" ouvert={1} />
            <MainQuiTient cote="gauche" hauteur={0.18} rayon={0.047} bras={[-0.7, -0.35, 0.6]} />
          </group>}
      <group ref={pince}>
        <PinceFine ouvert={ouvert} />
        <CrayonDroit axe={axe} hauteur={0.6} />
      </group>
    </>
  )
}

/** Le tube de pointes de racines descend dans le bloc chauffant à 60 °C. */
export function GesteBain() {
  const PUITS: V3 = [-0.14, 0.36, -0.2 - 0.2]
  const cles = useMemo<Cle[]>(() => {
    const T = (x: number, y: number, z: number) => ({ 't.x': x, 't.y': y, 't.z': z })
    const M = (x: number, y: number, z: number) => ({ 'm.x': x, 'm.y': y, 'm.z': z })
    const depart: V3 = [0.75, 0.03, 0.5]
    return suite({ ...T(...depart), ...M(depart[0], depart[1] + 0.25, depart[2]), ouvert: 1 }, [
      [0.9, {}],
      [1.6, M(...depart)],
      [2.0, { ouvert: 0 }],
      [2.6, { ...T(depart[0], 0.45, depart[2]), ...M(depart[0], 0.45, depart[2]) }],
      [3.8, { ...T(PUITS[0], 0.75, PUITS[2]), ...M(PUITS[0], 0.75, PUITS[2]) }],
      [4.6, { ...T(...PUITS), ...M(...PUITS) }],
      [5.0, { ouvert: 1 }],
      [5.8, M(PUITS[0] + 0.05, 0.95, PUITS[2] + 0.2)],
      [7.0, M(depart[0], depart[1] + 0.4, depart[2])],
      [8.0, {}],
    ])
  }, [])
  const etat = useChronologie(cles)
  const tube = usePlace(etat, 't.', { fixe: true })
  const main = usePlace(etat, 'm.', { graine: 0.2 })
  const ouvert = useVoie(etat, 'ouvert', 1)
  return (
    <>
      <group position={[0, 0, -0.2]}><BlocChauffant /></group>
      <group ref={tube}><MicroTube niveau={0.5} couleur="#EFE3E0" ouvert={0} /></group>
      <group ref={main}>
        <MainPrise type="pince" point={[0, 0.3, 0]} axe={[0, 0, 1]} ecart={0.01}
          ouvert={() => ouvert.current} autres={[2.4, 3.0, 3.4]} bras={[0.5, -0.5, 0.7]} paume={[-0.6, -0.5, 0]} />
      </group>
      <MainRepos position={[-1.3, 0, 0.85]} cap={-0.2} />
    </>
  )
}

/* ============================================================ écrasement */

/** L'écrasement : le pouce presse à la verticale, à travers le papier filtre. */
export function GesteEcrasement() {
  const cles = useMemo<Cle[]>(() => {
    const M = (y: number) => ({ 'm.x': 0.06, 'm.y': y, 'm.z': 0 })
    return suite({ ...M(0.3), etale: 0 }, [
      [0.9, {}],
      [1.8, M(0.03)],
      [2.2, M(0.019)],
      // on appuie fort, sans faire glisser : la pression monte, la pointe s'étale
      [3.6, { ...M(0.0175), etale: 1 }],
      [4.2, M(0.03)],
      [5.2, M(0.3)],
      [6.6, {}],
      [6.8, { etale: 0 }],
    ])
  }, [])
  const etat = useChronologie(cles)
  const main = usePlace(etat, 'm.', { graine: 0.1 })
  const tache = useRef<Mesh>(null)
  useFrame(() => {
    const s = etat.current.etale
    if (tache.current) tache.current.scale.set(0.3 + s * 0.9, 1, 0.3 + s * 0.9)
  })
  return (
    <>
      <Lame texte="racine" lamelle />
      <mesh ref={tache} position={[0.06, 0.0115, 0]}><cylinderGeometry args={[0.06, 0.06, 0.001, 24]} />
        <meshPhysicalMaterial color="#9C3F76" roughness={0.3} transparent opacity={0.75} /></mesh>
      {/* le papier filtre plié, sur la lamelle */}
      <mesh position={[0.06, 0.016, 0]} castShadow><boxGeometry args={[0.36, 0.004, 0.3]} /><meshStandardMaterial color="#F6F5F0" roughness={1} /></mesh>
      <group ref={main}>
        <MainPrise type="appui" point={[0, 0.006, 0]} axe={[0, -1, 0]} bras={[0.45, -0.55, 0.7]} />
      </group>
      <MainRepos position={[-1.2, 0, 0.45]} cap={0.2} />
    </>
  )
}
