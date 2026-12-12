import { useMemo, useRef, useState } from 'react'
import { Portoir } from './Materiel'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { DoubleSide, type Group, type Mesh } from 'three'
import { suite, useChronologie, type Cle } from './Banc'
import { MainPrise } from './Prises'
import { MicroTube } from './Materiel'
import { BarrettePCR, CuveGel, Lecteur, Plaque96, Thermocycleur } from './Materiel2'
import { MainRepos, PipetteTenue, gestePipette, usePlace, useVoie, useTransfert } from './GesteKit'
import { COTES } from './PipetteReelle'
import { PP, liquide } from './kit'

/** Un petit portoir de paillasse, aux cotes réelles. */
/* =========================================================== extraction */

/** Le lysat passe du tube sur la colonne de silice, au centre de la membrane. */
export function GesteExtraction() {
  const SOURCE = { x: -0.32, z: 0 }
  const COLONNE = { x: 0.0, z: 0 }
  const cles = useMemo(() => gestePipette({
    source: SOURCE, surface: 0.03 + 0.15, bordSource: 0.03 + 0.42,
    cible: COLONNE, depot: 0.03 + 0.42 + 0.06, bordCible: 0.03 + 0.62, paroi: 0,
  }), [])
  const etat = useChronologie(cles)
  // conservation du volume : la source baisse quand la pointe aspire, la cible reçoit au dépôt
  const tExt = useTransfert(etat)
  const lysat = useRef<Mesh>(null)
  useFrame(() => {
    const g = etat.current.goutte
    if (lysat.current) { lysat.current.visible = g > 0.02; lysat.current.scale.set(1, Math.max(0.01, g), 1) }
  })
  return (
    <>
      {/* cinq emplacements à 1,6 cm : le lysat (−3,2), la colonne (0), le tube d'élution (+3,2) */}
      <Portoir x={0} n={5} />
      <group position={[SOURCE.x, 0.03, SOURCE.z]}><MicroTube niveau={tExt.pris ? 0.36 : 0.5} couleur="#E2D3B4" ouvert={1} /></group>
      {/* la colonne de silice, emboîtée dans son tube collecteur */}
      <group position={[COLONNE.x, 0.03, COLONNE.z]}>
        <MicroTube niveau={tExt.depose ? 0.14 : 0} ouvert={1} />
        <mesh position={[0, 0.45, 0]} castShadow><cylinderGeometry args={[0.04, 0.032, 0.4, 24, 1, true]} />
          <meshPhysicalMaterial {...PP} side={DoubleSide} /></mesh>
        <mesh position={[0, 0.27, 0]}><cylinderGeometry args={[0.031, 0.031, 0.012, 20]} /><meshStandardMaterial color="#F4F2EA" roughness={0.9} /></mesh>
        <mesh ref={lysat} position={[0, 0.3, 0]}><cylinderGeometry args={[0.03, 0.03, 0.05, 20]} />
          <meshPhysicalMaterial {...liquide('#E2D3B4', 0.2)} /></mesh>
      </group>
      <group position={[0.32, 0.03, 0]}><MicroTube niveau={0} ouvert={0} /></group>
      <PipetteTenue etat={etat} volume={200} />
      <MainRepos position={[-1.75, 0, 0.95]} cap={-0.35} />
    </>
  )
}

/* ============================================================ contrôle */

/** Le mélange réparti dans la barrette : un tube par échantillon, et ses témoins. */
export function GesteControle() {
  const SOURCE = { x: -0.42, z: 0 }
  const cles = useMemo(() => gestePipette({
    source: SOURCE, surface: 0.03 + 0.17, bordSource: 0.03 + 0.42,
    cible: { x: 0.12, z: 0.02 }, depot: 0.04, bordCible: 0.23, paroi: 0.012, incl: -0.12,
  }), [])
  const etat = useChronologie(cles)
  // conservation du volume : la source baisse quand la pointe aspire, la cible reçoit au dépôt
  const tCtl = useTransfert(etat)
  return (
    <>
      <Portoir x={-0.42} n={3} />
      <group position={[SOURCE.x, 0.03, SOURCE.z]}><MicroTube niveau={tCtl.pris ? 0.55 : 0.6} ouvert={1} /></group>
      {/* le bloc froid et la barrette, bouchons ouverts */}
      <RoundedBox args={[0.9, 0.12, 0.3]} radius={0.02} smoothness={2} position={[0.4, 0.06, 0.02]} castShadow receiveShadow>
        <meshStandardMaterial color="#B9BEBD" metalness={0.7} roughness={0.35} />
      </RoundedBox>
      <group position={[0.085, 0.03, 0.02]}><BarrettePCR niveau={0.25} ouvert={1} /></group>
      <PipetteTenue etat={etat} volume={18} />
      <MainRepos position={[-1.75, 0, 0.95]} cap={-0.35} />
    </>
  )
}

/* ========================================================= thermocycleur */

/**
 * Charger le thermocycleur : la main pince la barrette par ses bords, la
 * descend dans les puits, la lâche, puis rabat le couvercle chauffant.
 */
export function GesteCycleur() {
  const BLOC = { x: -0.315, y: 1.512, z: 0.25 + 0.0 }
  const cles = useMemo<Cle[]>(() => {
    const B = (x: number, y: number, z: number) => ({ 'b.x': x, 'b.y': y, 'b.z': z })
    const M = (x: number, y: number, z: number, rx = 0) => ({ 'm.x': x, 'm.y': y, 'm.z': z, 'm.rx': rx })
    const depart = { x: 1.3, y: 0.1, z: 1.4 }
    // la poignée du couvercle : au bord avant quand il est rabattu
    const lev = (c: number) => {
      // la poignée avant du couvercle, qui tourne autour de sa charnière arrière
      const a = -(1 - c) * 0.8
      return { y: 1.5 + 0.17 * Math.cos(a) - 3.04 * Math.sin(a), z: -0.2 - 1.1 + 0.17 * Math.sin(a) + 3.04 * Math.cos(a) }
    }
    const p0 = lev(0), p1 = lev(1)
    void p1
    return suite({ ...B(depart.x, depart.y, depart.z), ...M(depart.x + 0.315, depart.y + 0.4, depart.z), ouvert: 1, couvercle: 0, programme: 0, tient: 0, ouvertC: 1 }, [
      [0.8, {}],
      [1.6, M(depart.x + 0.315, depart.y + 0.215, depart.z)],
      [2.0, { ouvert: 0 }],
      [2.6, { ...B(depart.x, 0.7, depart.z), ...M(depart.x + 0.315, 0.915, depart.z) }],
      [4.0, { ...B(BLOC.x, BLOC.y + 0.35, BLOC.z), ...M(BLOC.x + 0.315, BLOC.y + 0.565, BLOC.z) }],
      [4.8, { ...B(BLOC.x, BLOC.y - 0.1, BLOC.z), ...M(BLOC.x + 0.315, BLOC.y + 0.115, BLOC.z) }],
      [5.2, { ouvert: 1 }],
      // la main monte vers la poignée du couvercle relevé ; là, c'est la prise sur la poignée qui prend le relais
      [6.6, M(0.25, p0.y - 0.1, p0.z + 0.25)],
      [6.61, { tient: 1, ouvertC: 1 }],
      [7.0, { ouvertC: 0 }],
      [8.6, { couvercle: 1 }],
      [9.0, { ouvertC: 1, programme: 0.1 }],
      [9.01, { tient: 0, ...M(0.25, p1.y + 0.2, p1.z + 0.25) }],
      [10.4, { ...M(1.4, 2.4, 2.0, 0), programme: 0.5 }],
      [12.2, { programme: 0.9 }],
      [12.6, { couvercle: 0, programme: 0, ...B(depart.x, depart.y, depart.z) }],
    ])
  }, [])
  const etat = useChronologie(cles)
  const barrette = usePlace(etat, 'b.', { fixe: true })
  const main = usePlace(etat, 'm.', { graine: 0.8 })
  const ouvert = useVoie(etat, 'ouvert', 1)
  const couvercle = useVoie(etat, 'couvercle', 0)
  const programme = useVoie(etat, 'programme', 0)
  const ouvertC = useVoie(etat, 'ouvertC', 1)
  const levier = useRef<Group>(null)
  const libre = useRef<Group>(null)
  const surPoignee = useRef<Group>(null)
  useFrame(() => {
    const e = etat.current
    if (levier.current) levier.current.rotation.x = -(1 - e.couvercle) * 0.8
    const t = e.tient > 0.5
    if (libre.current) libre.current.visible = !t
    if (surPoignee.current) surPoignee.current.visible = t
  })
  return (
    <>
      <group position={[0, 0, -0.2]}><Thermocycleur couvercle={couvercle} ecran={programme} /></group>
      <group ref={barrette}><BarrettePCR niveau={0.25} /></group>
      {/* la prise sur la poignée : elle suit l'arc du couvercle, pouce dessus, index dessous */}
      <group position={[0, 1.5, -1.3]}>
        <group ref={levier}>
          {/* couvercle ouvert, son dessus regarde vers le fond : on le tire par sa lèvre, pouce dessus,
              index dessous ; l'orientation de la main suit l'arc, choisie par le solveur du bras */}
          <group position={[0, 0.17, 3.04]} ref={surPoignee}>
            <MainPrise type="pince" point={[0, 0, 0]} axe={[0, 1, 0]} ecart={0.007} suivre incline={1.2}
              ouvert={() => ouvertC.current} autres={[2.6, 3.0, 3.3]} bras={[0.3, -0.3, 1]}
              obstacles={[[[-1.2, -0.17, -3.04], [1.2, 0.11, -0.14]]]} />
          </group>
        </group>
      </group>
      <group ref={libre}><group ref={main}>
        <MainPrise type="pince" point={[0, 0.0, 0]} axe={[0, 0, 1]} ecart={0.075}
          ouvert={() => ouvert.current} autres={[2.0, 2.4, 2.9]} bras={[0.5, -0.45, 0.75]} paume={[0, -1, 0]} />
      </group></group>
      <MainRepos position={[-1.9, 0, 1.4]} cap={-0.3} />
    </>
  )
}

/* ================================================================ gel */

type Bande = { piste: number; y: number; ton?: string }
/** Le marqueur de taille, dans la première piste. */
export const MARQUEUR: Bande[] = [0.1, 0.2, 0.3, 0.42, 0.56, 0.72].map((y) => ({ piste: 0, y }))
export const BANDES: Record<string, Bande[]> = {
  ok: MARQUEUR.concat([{ piste: 2, y: 0.38 }, { piste: 4, y: 0.38 }]),
  contamination: MARQUEUR.concat([{ piste: 2, y: 0.38 }, { piste: 3, y: 0.38, ton: '#E8603A' }, { piste: 4, y: 0.38 }]),
  inhibition: MARQUEUR,
  dimeres: MARQUEUR.concat([{ piste: 2, y: 0.38 }, { piste: 2, y: 0.88 }, { piste: 3, y: 0.88 }, { piste: 4, y: 0.38 }, { piste: 4, y: 0.88 }]),
}

/**
 * Le gel : on charge un puits sous le tampon — la pointe juste dans le puits,
 * sans percer le fond —, le bleu de charge coule au fond. Puis la lumière
 * baisse et le gel se révèle : marqueur, échantillon, témoins.
 */
export function GesteGel({ variante = 'ok' }: { variante?: string }) {
  const PUITS = { x: -0.28 + 2 * 0.08, z: -0.2 - 0.38 }
  // le tube d'échantillon, dans son portoir : la pointe aspire exactement là où il est
  const SOURCE = { x: 0.85, z: 0 }
  const cles = useMemo(() => {
    const base = gestePipette({
      source: SOURCE, surface: 0.03 + 0.12, bordSource: 0.03 + 0.42,
      cible: PUITS, depot: 0.3, bordCible: 0.55, paroi: 0, incl: 0,
      repos: { x: 1.1, y: 0.95, z: 0.6 },
    })
    // après le chargement : le courant passe, puis on révèle sous UV
    const fin = base[base.length - 1].t
    return [...base.map((c) => ({ ...c, lueur: 0 })), { ...base[base.length - 1], t: fin + 1.5, lueur: 1 }, { ...base[base.length - 1], t: fin + 5.5, lueur: 1 }] as Cle[]
  }, [])
  const etat = useChronologie(cles)
  // conservation du volume : la source baisse quand la pointe aspire, la cible reçoit au dépôt
  const tGel = useTransfert(etat)
  const lueur = useVoie(etat, 'lueur', 0)
  const bleu = useRef<Mesh>(null)
  useFrame(() => {
    const g = etat.current.goutte
    if (bleu.current) { bleu.current.visible = g > 0.02; bleu.current.scale.set(1, Math.max(0.05, g), 1) }
  })
  return (
    <>
      <group position={[0, 0, -0.2]}><CuveGel lueur={lueur} bandes={BANDES[variante] ?? BANDES.ok} /></group>
      <mesh ref={bleu} position={[PUITS.x, 0.302, PUITS.z]}><boxGeometry args={[0.046, 0.01, 0.01]} />
        <meshStandardMaterial color="#3A4FB0" roughness={0.4} /></mesh>
      <Portoir x={0.85} n={3} />
      <group position={[SOURCE.x, 0.03, SOURCE.z]}><MicroTube niveau={tGel.pris ? 0.22 : 0.3} couleur="#5B6FC8" ouvert={1} /></group>
      <PipetteTenue etat={etat} volume={10} />
      <MainRepos position={[-1.5, 0, 1.0]} cap={-0.3} />
    </>
  )
}

/* ========================================================== plaque ELISA */

const TEINTES_ELISA: Record<string, (c: number) => string> = {
  capture: () => '#CFE0EA',
  depots: () => '#D9E2EA',
  revelation: (c) => {
    // la gamme : jaune soutenu dans les premières colonnes, presque incolore à la fin
    const f = Math.max(0, 1 - c / 7)
    return `rgb(238, ${Math.round(198 + 50 * (1 - f))}, ${Math.round(60 + 170 * (1 - f))})`
  },
}

/** La multicanal remplit la plaque colonne par colonne, huit puits d'un coup. */
export function GestePlaque({ etape = 'capture' }: { etape?: string }) {
  const PLAQUE = { x: -0.15, z: 0.05 }
  const BAC = { x: 1.15, z: 0.05 }
  const cles = useMemo<Cle[]>(() => {
    const [c1, c2] = COTES.course
    const P = (x: number, y: number, z: number) => ({ 'pip.x': x, 'pip.y': y, 'pip.z': z })
    const x0 = (c: number) => PLAQUE.x - 0.495 + c * 0.09
    const etapes: [number, Record<string, number>][] = []
    let t = 0.5
    for (let c = 0; c < 4; c++) {
      // les huit cônes s'alignent sur les huit rangées (pas de 9 mm)
      const zb = BAC.z + 0.315, zp = PLAQUE.z + 0.315
      etapes.push([t + 1.0, { ...P(BAC.x, 0.45, zb), piston: c1 }])
      etapes.push([t + 1.5, P(BAC.x, 0.06, zb)])
      etapes.push([t + 2.8, { piston: 0, colonne: 1 }])
      etapes.push([t + 3.3, P(BAC.x, 0.45, zb)])
      etapes.push([t + 4.3, P(x0(c), 0.4, zp)])
      etapes.push([t + 4.8, P(x0(c), 0.15, zp)])
      etapes.push([t + 5.4, { piston: c1, colonne: 0.05, remplies: c + 0.6 }])
      etapes.push([t + 5.8, { piston: c2, colonne: 0, remplies: c + 1 }])
      etapes.push([t + 6.3, P(x0(c), 0.45, zp)])
      etapes.push([t + 6.6, { piston: 0 }])
      t += 6.8
    }
    etapes.push([t + 1.2, P(1.0, 0.95, 0.6)])
    etapes.push([t + 2.2, { remplies: 0 }])
    return suite({ ...P(1.0, 0.95, 0.6), 'pip.ry': Math.PI / 2, piston: 0, colonne: 0, remplies: 0 }, etapes)
  }, [])
  const etat = useChronologie(cles)
  const [remplies, setRemplies] = useState(0)
  useFrame(() => { const r = Math.floor(etat.current.remplies); if (r !== remplies) setRemplies(r) })
  const teinte = useMemo(() => {
    const f = TEINTES_ELISA[etape] ?? TEINTES_ELISA.capture
    return (c: number) => (c < remplies ? f(c) : etape === 'revelation' ? '#5E7CC8' : null)
  }, [remplies, etape])
  return (
    <>
      <group position={[PLAQUE.x, 0, PLAQUE.z]}><Plaque96 teinte={teinte} /></group>
      {/* le réservoir de réactif, en V */}
      <group position={[BAC.x, 0, BAC.z]}>
        {/* plastique blanc translucide, bien lisible : on voit où plongent les huit cônes */}
        <RoundedBox args={[0.3, 0.12, 0.9]} radius={0.02} smoothness={2} position={[0, 0.06, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#F3F3EF" roughness={0.35} transparent opacity={0.82} depthWrite={false} />
        </RoundedBox>
        <mesh position={[0, 0.075, 0]}><boxGeometry args={[0.25, 0.07, 0.85]} />
          <meshStandardMaterial color={etape === 'revelation' ? '#B7C4D6' : '#9FB3C8'} roughness={0.15} /></mesh>
      </group>
      <PipetteTenue etat={etat} multi />
      <MainRepos position={[-1.95, 0, 1.15]} cap={-0.3} />
    </>
  )
}

/* ============================================================= lecteur */

/** La plaque posée sur le tiroir du lecteur, qui rentre pour la lecture à 450 nm. */
export function GesteLecteur() {
  const cles = useMemo<Cle[]>(() => {
    const P = (x: number, y: number, z: number) => ({ 'p.x': x, 'p.y': y, 'p.z': z })
    const M = (x: number, y: number, z: number) => ({ 'm.x': x, 'm.y': y, 'm.z': z })
    // le tiroir sort de 16 cm : la plaque s'y pose à 7 cm du boîtier, la main ne le touche pas
    const tiroir = { x: -0.45, y: 0.38, z: 2.65 - 0.6 }
    const depart = { x: 1.0, y: 0, z: 2.6 }
    return suite({ ...P(depart.x, depart.y, depart.z), ...M(depart.x, depart.y + 0.35, depart.z), ouvert: 1, tiroir: 1 }, [
      [0.8, {}],
      [1.6, M(depart.x, depart.y + 0.07, depart.z)],
      [2.0, { ouvert: 0 }],
      [2.8, { ...P(depart.x, 0.5, depart.z), ...M(depart.x, 0.57, depart.z) }],
      [4.2, { ...P(tiroir.x, tiroir.y + 0.1, tiroir.z), ...M(tiroir.x, tiroir.y + 0.17, tiroir.z) }],
      [4.8, { ...P(tiroir.x, tiroir.y, tiroir.z), ...M(tiroir.x, tiroir.y + 0.07, tiroir.z) }],
      [5.2, { ouvert: 1 }],
      [6.2, M(1.3, 0.9, 2.8)],
      [7.8, { tiroir: 0, 'p.z': tiroir.z - 1.6 }],
      [10.0, {}],
      [11.4, { tiroir: 1, 'p.z': tiroir.z }],
      [11.6, { ...P(depart.x, depart.y, depart.z) }],
    ])
  }, [])
  const etat = useChronologie(cles)
  const plaque = usePlace(etat, 'p.', { fixe: true })
  const main = usePlace(etat, 'm.', { graine: 0.9 })
  const ouvert = useVoie(etat, 'ouvert', 1)
  const tiroir = useVoie(etat, 'tiroir', 1)
  const teinte = useMemo(() => (c: number) => TEINTES_ELISA.revelation(c), [])
  return (
    <>
      <group position={[0, 0, -0.6]}><Lecteur tiroir={tiroir} /></group>
      <group ref={plaque}><Plaque96 teinte={teinte} /></group>
      <group ref={main}>
        {/* du bout des doigts sur les deux grands côtés, près du bord supérieur (pas au ras de la paillasse) */}
        <MainPrise type="pince" point={[0, 0.03, 0]} axe={[0, 0, 1]} ecart={0.085} incline={0.45}
          ouvert={() => ouvert.current} autres={[1.5, 1.8, 2.1]} bras={[0.6, -0.4, 0.7]} paume={[0, -1, 0]} />
      </group>
      <MainRepos position={[-1.8, 0, 2.3]} cap={-0.3} />
    </>
  )
}
