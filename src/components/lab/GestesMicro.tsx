import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Quaternion, Vector3, type Group, type Mesh, type MeshPhysicalMaterial } from 'three'
import { suite, tremble, useChronologie, type Cle } from './Banc'
import { MainPrise } from './Prises'
import { MainQuiTient } from './RiggedHand'
import { Anse, Bec, Lame, PetriCouvercle, PetriFond } from './Materiel'
import { Etuve, FlaconGouttes, PontColoration, Pissette } from './Materiel2'
import { MainRepos, usePlace, useVoie, type Etat } from './GesteKit'
import { useInclinaisonConfortable } from './GestesHisto'

/** Une boîte de Petri retournée : couvercle en bas, fond et gélose au-dessus. */
function PetriRetournee() {
  return (
    <group rotation={[Math.PI, 0, 0]} position={[0, 0.146, 0]}>
      <PetriFond />
      <group position={[0, 0.032, 0]} rotation={[Math.PI, 0, 0]}><PetriCouvercle /></group>
    </group>
  )
}

/* ================================================================ étuve */

/**
 * Mettre la boîte à l'étuve : la main la saisit par les bords, pouce d'un côté,
 * doigts de l'autre, la porte à l'étagère, la pose, la lâche et se retire.
 */
export function GesteEtuve() {
  const cles = useMemo<Cle[]>(() => {
    const surBanc = { x: 0.9, y: 0, z: 2.2 }
    const etagere = { x: -0.5, y: 1.03, z: -0.75 }
    const B = (p: { x: number; y: number; z: number }, dy = 0) => ({ 'b.x': p.x, 'b.y': p.y + dy, 'b.z': p.z })
    const M = (p: { x: number; y: number; z: number }, dy = 0) => ({ 'm.x': p.x, 'm.y': p.y + dy, 'm.z': p.z })
    return suite({ ...B(surBanc), ...M(surBanc, 0.5), 'm.ry': 0.2, ouvert: 1 }, [
      [1.0, {}],
      [2.0, M(surBanc)],
      [2.5, { ouvert: 0 }],
      [3.3, { ...B(surBanc, 0.35), ...M(surBanc, 0.35) }],
      [5.0, { ...B({ x: etagere.x, y: etagere.y + 0.25, z: 1.0 }), ...M({ x: etagere.x, y: etagere.y + 0.25, z: 1.0 }) }],
      [6.2, { ...B(etagere, 0.02), ...M(etagere, 0.02) }],
      [6.6, { ...B(etagere), ...M(etagere) }],
      [7.1, { ouvert: 1 }],
      [8.0, M({ x: etagere.x, y: etagere.y + 0.12, z: 0.6 })],
      [9.4, M(surBanc, 0.7)],
      [10.6, {}],
    ])
  }, [])
  const etat = useChronologie(cles)
  const boite = usePlace(etat, 'b.', { fixe: true })
  const main = usePlace(etat, 'm.', { graine: 1.1 })
  const ouvert = useVoie(etat, 'ouvert', 1)

  return (
    <>
      <group position={[0, 0, -1.5]}><Etuve porte={1} /></group>
      {/* les boîtes déjà incubées, empilées à l'envers */}
      {[0, 1].map((i) => (
        <group key={i} position={[0.55, 1.03 + i * 0.15, -0.8]}><PetriRetournee /></group>
      ))}
      <group ref={boite}><PetriRetournee /></group>
      <group ref={main}>
        <MainPrise type="pince" point={[0, 0.075, 0]} axe={[0, 0, 1]} ecart={0.088}
          ouvert={() => ouvert.current} autres={[1.9, 2.1, 2.5]}
          bras={[0.45, -0.55, 0.7]} paume={[0, -1, 0]} />
      </group>
      <MainRepos position={[-1.9, 0, 2.6]} cap={-0.25} />
    </>
  )
}

/* ============================================================== frottis */

/**
 * Le frottis : une goutte d'eau sur la lame, un peu de colonie à l'anse, puis
 * de petits cercles qui étalent la goutte en couche mince.
 */
export function GesteFrottis() {
  const cles = useMemo<Cle[]>(() => {
    const travail = { 'a.ax': 0.48, 'a.ay': 0.78, 'a.az': 0.5 }
    const etapes: [number, Record<string, number>][] = [
      [1.2, { 'a.x': 0.06, 'a.y': 0.08, 'a.z': 0 }],
      [1.6, { 'a.y': 0.016 }],
    ]
    // des cercles qui s'élargissent : c'est ainsi qu'on étale sans déchirer
    let t = 1.6
    for (let i = 1; i <= 24; i++) {
      const a = i * 0.9
      const r = Math.min(0.07, 0.008 + i * 0.0028)
      etapes.push([t + i * 0.16, { 'a.x': 0.06 + Math.cos(a) * r * 1.4, 'a.z': Math.sin(a) * r * 0.7, etale: Math.min(1, i / 22) }])
    }
    t += 24 * 0.16
    etapes.push([t + 0.5, { 'a.y': 0.1 }])
    etapes.push([t + 1.6, { 'a.x': 0.5, 'a.y': 0.5, 'a.z': 0.3 }])
    etapes.push([t + 3.4, { seche: 1 }])
    etapes.push([t + 4.2, {}])
    return suite({ 'a.x': 0.5, 'a.y': 0.5, 'a.z': 0.3, ...travail, etale: 0, seche: 0 }, etapes)
  }, [])
  const etat = useChronologie(cles)
  const anse = useRef<Group>(null)
  const goutte = useRef<Mesh>(null)
  useFrame(() => {
    const e = etat.current
    if (anse.current) {
      const [tx, ty, tz] = tremble(e.temps, 0.5, e['a.y'] < 0.1 ? 0.35 : 1)
      anse.current.position.set(e['a.x'] + tx, e['a.y'] + ty, e['a.z'] + tz)
      anse.current.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(e['a.ax'], e['a.ay'], e['a.az']).normalize())
    }
    if (goutte.current) {
      const s = e.etale
      goutte.current.scale.set(1 + s * 1.7, Math.max(0.04, 0.2 - s * 0.17), 1 + s * 0.6)
      const m = goutte.current.material as MeshPhysicalMaterial
      m.opacity = 0.75 - e.seche * 0.35
      m.transmission = 0.7 - e.seche * 0.5
    }
  })
  const qRef = useMemo(() => new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0.48, 0.78, 0.5).normalize()), [])
  // l'anse se tient comme un crayon : son inclinaison est celle où la main est à l'aise
  useInclinaisonConfortable(anse, 'droite', 1.1)
  const brasLocal = useMemo(() => { const v = new Vector3(0.55, -0.45, 0.7).applyQuaternion(qRef.clone().invert()); return [v.x, v.y, v.z] as [number, number, number] }, [qRef])
  const paumeLocal = useMemo(() => { const v = new Vector3(-0.6, -0.4, 0).applyQuaternion(qRef.clone().invert()); return [v.x, v.y, v.z] as [number, number, number] }, [qRef])

  return (
    <>
      <Lame texte="B. sub." />
      <mesh ref={goutte} position={[0.06, 0.011, 0]}>
        <sphereGeometry args={[0.045, 24, 16]} />
        <meshPhysicalMaterial color="#E8E4D6" roughness={0.1} transmission={0.7} thickness={0.01} transparent opacity={0.75} />
      </mesh>
      <group position={[-0.95, 0, -0.55]}>
        <PetriFond />
        {/* les colonies où l'on a prélevé */}
        {Array.from({ length: 14 }).map((_, i) => (
          <mesh key={i} position={[Math.cos(i * 1.9) * (0.1 + (i % 4) * 0.07), 0.056, Math.sin(i * 1.9) * (0.1 + (i % 4) * 0.07)]} scale={[1, 0.4, 1]}>
            <sphereGeometry args={[0.018 + (i % 3) * 0.006, 14, 10]} /><meshPhysicalMaterial color="#F3EEDC" roughness={0.5} clearcoat={0.4} />
          </mesh>
        ))}
      </group>
      <group position={[1.1, 0, -0.85]}><Bec /></group>
      <group ref={anse}>
        <Anse />
        <MainPrise type="crayon" point={[0, 0.95, 0]} axe={[0, 1, 0]} ecart={0.008} bras={brasLocal} paume={paumeLocal} />
      </group>
      {/* la main gauche maintient la lame par son bout dépoli */}
      <MainRepos position={[-1.35, 0, 0.45]} cap={0.2} />
    </>
  )
}

/* ========================================================= Gram au flacon */

const REACTIFS = [
  { nom: 'violet', couleur: '#4B3C9E', frottis: '#5A479E' },
  { nom: 'lugol', couleur: '#8A6B18', frottis: '#43357E' },
  { nom: 'décoloration', couleur: '#ECEDE8', frottis: '#4E3F8C' },
  { nom: 'safranine', couleur: '#C8324E', frottis: '#5B3F8C' },
]

/**
 * La coloration de Gram sur le pont : la main prend chaque flacon, le
 * renverse au-dessus de la lame, presse pour faire tomber trois gouttes, et
 * le repose. Le frottis prend la couleur de chaque réactif.
 */
/** Où chaque flacon attend, au fond à droite de la paillasse. */
// en rang, à 9 cm d'axe en axe : la main droite saisit un flacon paume vers la gauche, son dos (≈ 5 cm
// depuis l'axe du flacon) ne doit pas toucher le suivant
const PLACE_FLACON = (i: number): [number, number, number] => [0.8 + i * 0.9, 0, -0.55]
const PISSETTE: [number, number, number] = [-1.15, 0, -0.5]
// 100° de bascule, en pronation (comme on verse une bouilloire) : un compte-gouttes n'a pas besoin
// d'être vertical pour goutter. La bascule tourne autour de l'axe de l'avant-bras (cap LACET) :
// c'est la prono-supination qui la fait, pas le poignet.
const BASCULE = 1.75
const LACET = 0.42

/**
 * La coloration de Gram, comme à la paillasse : chaque flacon compte-gouttes a
 * sa place. La main droite va le chercher, le retourne au-dessus de la lame,
 * presse trois gouttes, le repose à sa place, et va chercher le suivant. Entre
 * deux réactifs, la main gauche rince la lame à la pissette.
 */
export function GesteGram() {
  const cles = useMemo<Cle[]>(() => {
    const etapes: [number, Record<string, number>][] = []
    const f = (p: [number, number, number], rz = 0) => ({ 'f.x': p[0], 'f.y': p[1], 'f.z': p[2], 'f.ry': LACET, 'f.rz': rz })
    const m = (p: [number, number, number], rz = 0, dy = 0) => ({ 'm.x': p[0], 'm.y': p[1] + dy, 'm.z': p[2], 'm.ry': LACET, 'm.rz': rz })
    // flacon retourné à 1-2 cm au-dessus de la lame : la goutte tombe, la main reste au-dessus du pont
    // le sens de bascule : en supination (paume qui monte), l'avant-bras a ~120° de réserve ; en pronation, ~45°
    const B = BASCULE
    // l'embout (à 6,9 cm sur l'axe du flacon) doit tomber au-dessus de la lame, en (0,18 ; 1,07 ; 0)
    const dessus: [number, number, number] = [
      0.18 + 0.69 * Math.sin(B) * Math.cos(LACET), 1.07 - 0.69 * Math.cos(B), -0.69 * Math.sin(B) * Math.sin(LACET)]
    let t = 0.4
    REACTIFS.forEach((_, k) => {
      const ici = PLACE_FLACON(k)
      // le flacon actif change de place d'un coup, quand la main est encore loin : rien ne glisse
      if (k > 0) etapes.push([t + 0.01, { ...f(ici), reactif: k }])
      etapes.push([t + 0.8, { ...m(ici, 0, 0.32), serre: 0 }])
      etapes.push([t + 1.4, { ...m(ici), serre: 0 }])
      etapes.push([t + 1.8, { serre: 1 }])
      etapes.push([t + 2.1, { ...f(ici, 0), ...m(ici, 0), }])
      etapes.push([t + 2.4, { ...f([ici[0], 0.35, ici[2]], -0.2), ...m([ici[0], 0.35, ici[2]], -0.2) }])
      etapes.push([t + 3.3, { ...f(dessus, B), ...m(dessus, B) }])
      for (let g = 0; g < 3; g++) {
        etapes.push([t + 3.6 + g * 0.6, { presse: 1 }])
        etapes.push([t + 3.85 + g * 0.6, { presse: 0, goutte: g + 1 }])
      }
      etapes.push([t + 5.5, { goutte: 4, frottis: k + 1 }])
      etapes.push([t + 6.3, { ...f([ici[0], 0.35, ici[2]], -0.2), ...m([ici[0], 0.35, ici[2]], -0.2), goutte: 0 }])
      etapes.push([t + 6.9, { ...f(ici), ...m(ici) }])
      etapes.push([t + 7.2, { serre: 0 }])
      etapes.push([t + 7.7, { ...m(ici, 0, 0.32) }])
      // pendant ce temps la main gauche rince la lame
      etapes.push([t + 5.7, { 'p.x': PISSETTE[0], 'p.y': 0, 'p.z': PISSETTE[2], 'p.rz': 0, rince: 0 }])
      etapes.push([t + 6.5, { 'p.x': -0.85, 'p.y': 0.75, 'p.z': 0.05, 'p.rz': -0.75 }])
      etapes.push([t + 6.8, { rince: 1 }])
      etapes.push([t + 7.8, { rince: 1 }])
      etapes.push([t + 8.0, { rince: 0 }])
      etapes.push([t + 8.8, { 'p.x': PISSETTE[0], 'p.y': 0, 'p.z': PISSETTE[2], 'p.rz': 0 }])
      t += 8.0
    })
    etapes.push([t + 1.5, {}])
    const a = PLACE_FLACON(0)
    return suite({
      ...f(a), ...m(a, 0, 0.32), 'p.x': PISSETTE[0], 'p.y': 0, 'p.z': PISSETTE[2], 'p.rz': 0,
      reactif: 0, goutte: 0, presse: 0, frottis: 0, serre: 0, rince: 0,
    }, etapes)
  }, [])
  const etat = useChronologie(cles)
  const flacon = usePlace(etat, 'f.', { graine: 0.4 })
  const main = usePlace(etat, 'm.', { graine: 0.4 })
  const pissette = usePlace(etat, 'p.', { graine: 1.3 })
  const [k, setK] = useState(0)
  const [frottis, setFrottis] = useState(0)
  const chute = useRef<Mesh>(null)
  const corps = useRef<Group>(null)
  const bec = useRef<Group>(null)
  const jet = useRef<Mesh>(null)
  const serre = () => etat.current.serre ?? 0
  useFrame(() => {
    const e = etat.current
    const r = Math.round(e.reactif)
    if (r !== k) setK(r)
    const fr = Math.floor(e.frottis)
    if (fr !== frottis) setFrottis(fr)
    // le flacon est en plastique souple : la main le presse, il se creuse
    if (corps.current) corps.current.scale.set(1 - e.presse * 0.07, 1, 1 - e.presse * 0.07)
    if (chute.current) {
      const u = e.goutte % 1
      chute.current.visible = e.goutte > 0.05 && e.goutte < 3.95
      // la goutte part de l'embout du flacon retourné (0,18 ; 0,85) et tombe sur la lame
      chute.current.position.set(0.18, 0.82 - u * 0.6, 0)
    }
    // le jet de la pissette : du bec jusqu'à la lame
    if (jet.current && bec.current) {
      jet.current.visible = e.rince > 0.5
      if (jet.current.visible) {
        const a = new Vector3(); bec.current.getWorldPosition(a)
        const b = new Vector3(0.05, 0.215, 0)
        const d = b.clone().sub(a)
        jet.current.position.copy(a).add(b).multiplyScalar(0.5)
        jet.current.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize())
        jet.current.scale.set(1, d.length(), 1)
      }
    }
  })

  const teinte = frottis === 0 ? '#E6E1D2' : REACTIFS[Math.min(3, frottis - 1)].frottis
  return (
    <>
      <PontColoration />
      <group position={[0, 0.212, 0]}><Lame texte="Gram" couleur={teinte} etale={0.9} /></group>
      {REACTIFS.map((r, i) => (i === k ? null : (
        <group key={r.nom} position={PLACE_FLACON(i)}><FlaconGouttes couleur={r.couleur} /></group>
      )))}
      <group ref={flacon}>
        <group ref={corps}><FlaconGouttes couleur={REACTIFS[k].couleur} /></group>
      </group>
      <group ref={main}>
        {/* la main prend le flacon par l'avant (paume vers le fond) : elle ne passe jamais entre deux flacons */}
        <MainQuiTient cote="droite" hauteur={0.32} rayon={0.16} serre={serre} paume={[-1, 0, 0]} />
      </group>
      <mesh ref={chute}>
        <sphereGeometry args={[0.014, 12, 10]} />
        <meshStandardMaterial color={REACTIFS[k].couleur} roughness={0.1} />
      </mesh>
      <group ref={pissette}>
        <Pissette />
        <group ref={bec} position={[0.31, 1.45, 0]} />
        <MainQuiTient cote="gauche" hauteur={0.62} rayon={0.31} />
      </group>
      <mesh ref={jet}>
        <cylinderGeometry args={[0.008, 0.012, 1, 8, 1, true]} />
        <meshStandardMaterial color="#D8ECF4" transparent opacity={0.75} roughness={0.05} />
      </mesh>
    </>
  )
}

export type { Etat }
