import { memo, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, TubeGeometry, Vector3, type Group } from 'three'
import { DoubleBrin, Etiquette, Proteine, materiau } from '@/components/Fourche3D'
import { Perle, Soupe, TubePousse, horlogeMol, lisse } from '@/components/fonction/KitMolecules'

/**
 * La transcription, au niveau moléculaire : 1 unité = 1 nm.
 *
 * L'ARN polymérase II s'assied sur le promoteur avec les facteurs généraux
 * (TBP sur la boîte TATA), ouvre une bulle d'une douzaine de paires, part,
 * puis avance : l'ADN entre dans la pince, l'ARN neuf reste apparié au brin
 * matrice sur neuf paires (hybride ARN-ADN) et sort par un canal. La coiffe est
 * posée dès les premiers nucléotides ; à la fin, l'ARN est coupé après le
 * signal AAUAAA et reçoit sa queue poly-A.
 *
 * Sources : Gnatt et al. 2001 (structure de la Pol II en élongation : hybride
 * de 9 paires, entrée des nucléotides par un pore) ; Ramanathan, Robb & Chan
 * 2016 (la coiffe) ; Proudfoot 2011 (fin de la transcription, poly-A).
 */

const PAS = 3.4
const V = 1.6
const SORTIE = [
  new Vector3(-0.6, -1.1, 0.6), new Vector3(-3, 1, 2), new Vector3(-6, 5, 3), new Vector3(-10, 9, 2.4),
  new Vector3(-14.5, 12.5, 1.2), new Vector3(-19, 15, 0), new Vector3(-24, 16.5, -1),
]

/** La part de l'ARN déjà sortie, selon l'étape. */
function longueur(etape: number, p: number) {
  if (etape < 2) return 0
  if (etape === 2) return 0.12 * lisse(p)
  if (etape === 3) return 0.12 + 0.5 * p
  if (etape === 4) return 0.62 + 0.28 * p
  return 1
}

export const Transcription3D = memo(function Transcription3D({ etape, bacterie }: { etape: number; bacterie: boolean }) {
  const adnG = useRef<Group>(null)
  const adnD = useRef<Group>(null)
  const bulle = useRef<Group>(null)
  const hybride = useRef<Group>(null)
  const arn = useRef<Group>(null)
  const coiffe = useRef<Group>(null)
  const enzCoiffe = useRef<Group>(null)
  const polyA = useRef<Group>(null)
  const epingle = useRef<Group>(null)
  const pol = useRef<Group>(null)
  const sigma = useRef<Group>(null)
  const phos = useRef<Group>(null)

  const courbe = useMemo(() => new CatmullRomCurve3(SORTIE), [])
  const brins = useMemo(() => {
    const haut = [new Vector3(-4.6, 0.6, 0), new Vector3(-2.2, 1.9, 0.4), new Vector3(2.2, 1.9, 0.4), new Vector3(4.6, 0.6, 0)]
    const bas = haut.map((v) => new Vector3(v.x, -v.y, v.z))
    return [new TubeGeometry(new CatmullRomCurve3(haut), 40, 0.22, 6, false), new TubeGeometry(new CatmullRomCurve3(bas), 40, 0.22, 6, false)]
  }, [])
  const matCode = useMemo(() => materiau('#5C6B7A'), [])
  const matMatrice = useMemo(() => materiau('#2F3B4A'), [])
  const matARN = useMemo(() => materiau('#C8453A'), [])
  const ctd = useMemo(() => {
    const pts = Array.from({ length: 9 }, (_, i) => new Vector3(2 + i * 0.9, -5 - i * 1.1, -1 + Math.sin(i * 1.3) * 1.2))
    return { geo: new TubeGeometry(new CatmullRomCurve3(pts), 60, 0.18, 6, false), pts }
  }, [])

  useFrame(() => {
    const { t, p } = horlogeMol
    const e = etape
    // l'ADN défile dans la pince pendant l'élongation ; un tour d'hélice = la même image
    const glisse = e >= 2 && e <= 4 ? (t * V) % PAS : 0
    if (adnG.current) adnG.current.position.x = -38 - glisse
    if (adnD.current) adnD.current.position.x = 4.2 - glisse
    // la bulle : fermée sur le promoteur, ouverte ensuite, refermée à la fin quand la polymérase part
    const ouvert = e === 0 ? 0.18 : e === 1 ? 0.18 + 0.82 * lisse(p) : e === 5 ? 1 - 0.82 * lisse(p) : 1
    if (bulle.current) bulle.current.scale.y = ouvert
    if (hybride.current) hybride.current.visible = e >= 2 && !(e === 5 && p > 0.4)
    const L = longueur(e, p)
    // l'ARN libéré s'éloigne à la dernière étape
    if (arn.current) {
      const part = e === 5 ? lisse(p) : 0
      arn.current.position.set(-4 * part, 3 * part, 1.5 * part)
    }
    const bout = courbe.getPointAt(Math.max(0.001, L))
    if (coiffe.current) {
      coiffe.current.visible = !bacterie && e >= 4
      coiffe.current.position.copy(bout)
      coiffe.current.scale.setScalar(e === 4 ? lisse(p * 2) : 1)
    }
    if (enzCoiffe.current) {
      enzCoiffe.current.visible = !bacterie && e === 4
      enzCoiffe.current.position.copy(bout).add(new Vector3(-1.5, 3, 0))
    }
    if (polyA.current) {
      polyA.current.visible = !bacterie && e === 5
      polyA.current.children.forEach((c, i) => { c.visible = i < Math.floor(lisse(p * 1.4) * 12) })
    }
    if (epingle.current) { epingle.current.visible = bacterie && e === 5; epingle.current.scale.setScalar(lisse(p * 2)) }
    if (pol.current) {
      const part = e === 5 ? lisse((p - 0.3) / 0.7) : 0
      pol.current.position.set(0, 0.6 + 9 * part, -2.8 - 3 * part)
    }
    if (sigma.current) {
      // le facteur σ quitte la polymérase bactérienne peu après le départ
      const part = e >= 2 ? (e === 2 ? lisse(p) : 1) : 0
      sigma.current.visible = bacterie && part < 1
      sigma.current.position.set(-5.5 - 8 * part, -2.4 - 6 * part, 1)
    }
    if (phos.current) {
      phos.current.visible = !bacterie
      phos.current.children.forEach((c, i) => { c.visible = e >= 2 && i < (e === 2 ? Math.floor(p * 9) : 9) })
    }
  })

  const actif = (k: number) => etape === k
  return (
    <group scale={0.17} position={[0.6, -0.4, 0]}>
      <group ref={adnG}><DoubleBrin L={33.8} c1="#2F3B4A" c2="#5C6B7A" /></group>
      <group ref={adnD}><DoubleBrin L={34} c1="#2F3B4A" c2="#5C6B7A" phase={1.1} /></group>
      <group ref={bulle}>
        <mesh geometry={brins[0]} material={matCode} />
        <mesh geometry={brins[1]} material={matMatrice} />
      </group>
      {/* l'hybride ARN-ADN : neuf paires le long du brin matrice */}
      <group ref={hybride}>
        <mesh material={matARN} position={[0.9, -1.15, 0.6]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.26, 0.26, 3.1, 8]} />
        </mesh>
      </group>
      {/* l'ARN qui sort par le canal de sortie, sa coiffe, sa queue */}
      <group ref={arn}>
        <TubePousse points={SORTIE} couleur="#C8453A" rayon={0.26} part={() => longueur(horlogeMol.etape, horlogeMol.p)} />
        <group ref={coiffe}><Perle c="#E2B23A" r={0.9} /></group>
        <group ref={polyA}>
          {Array.from({ length: 12 }, (_, i) => <Perle key={i} c="#E9B949" r={0.42} position={[-0.9 - i * 0.75, -1.6 - Math.sin(i * 0.9) * 0.4, 0.8]} />)}
        </group>
        <group ref={epingle} position={[-1.6, -0.4, 0.8]}>
          <mesh material={matARN}><torusGeometry args={[1, 0.24, 8, 24]} /></mesh>
        </group>
      </group>
      <group ref={enzCoiffe}>
        <Proteine c="#E0703A" n={6} r={2} seed={21} />
      </group>
      {/* l'ARN polymérase : une grosse pince posée sur la bulle */}
      <group ref={pol} scale={actif(3) ? 1.06 : 1}>
        <Proteine c={actif(2) || actif(3) ? '#7B5EA7' : '#9C86C2'} n={15} r={5.2} seed={31} />
        <Etiquette position={[0, 6.2, 0]} actif={actif(2) || actif(3)}>{bacterie ? 'ARN polymérase' : 'ARN polymérase II'}</Etiquette>
      </group>
      {/* la queue CTD de la Pol II, phosphorylée au départ */}
      {!bacterie && (
        <group>
          <mesh geometry={ctd.geo} material={matCode} />
          <group ref={phos}>{ctd.pts.map((v, i) => <Perle key={i} c="#E0703A" r={0.45} position={[v.x + 0.5, v.y, v.z + 0.4]} />)}</group>
          <Etiquette position={[9, -13, 0]} actif={actif(2)}>queue CTD · phosphorylée</Etiquette>
        </group>
      )}
      {/* le promoteur : TBP sur la boîte TATA (eucaryote), facteur σ (bactérie) */}
      {!bacterie && (
        <group position={[-9, -2.4, 0.6]} scale={actif(0) ? 1.15 : 1}>
          <Proteine c={actif(0) ? '#3E8F84' : '#5FA79A'} n={6} r={2.2} seed={41} />
          <Etiquette position={[0, -3.6, 0]} actif={actif(0)}>TBP · boîte TATA</Etiquette>
        </group>
      )}
      {bacterie && etape <= 2 && (
        <group ref={sigma}>
          <Proteine c="#3E8F84" n={6} r={2.2} seed={43} />
          <Etiquette position={[0, -3.4, 0]} actif={actif(0) || actif(2)}>facteur σ</Etiquette>
        </group>
      )}
      <Soupe n={110} couleur="#C9A227" />
      <Etiquette position={[22, 4, 0]} actif={actif(1)}>ADN double brin</Etiquette>
      <Etiquette position={[1, -3.6, 3]} actif={actif(3)}>hybride ARN-ADN · 9 paires</Etiquette>
      <Etiquette position={[-21, 18.5, 0]} actif={actif(4) || actif(5)}>ARN messager</Etiquette>
      {etape === 4 && !bacterie && <Etiquette position={[-17, 9, 0]} actif>enzymes de la coiffe</Etiquette>}
      {etape === 5 && <Etiquette position={[-6, -5, 2]} actif>{bacterie ? 'épingle de terminaison' : 'coupure après AAUAAA · queue poly-A'}</Etiquette>}
    </group>
  )
})
