import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Body3D } from '@/components/Body3D'
import { Titres } from '@/components/Parcours3D'
import { CatmullRomCurve3, Color, MeshStandardMaterial, Vector3, type Group, type Mesh } from 'three'

/**
 * Deux trajets dans le corps, suivis au niveau des cellules : un comprimé de
 * paracétamol (Doliprane) sur quelques heures, et un vaccin à ARN messager sur
 * quelques semaines. Chaque scène lit une valeur de temps (`v.current`) pilotée
 * par le curseur de la planche. Schémas : positions et durées sont des ordres
 * de grandeur, pas une simulation pharmacocinétique.
 */
export interface Pilote { current: number }
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const borne = (x: number) => Math.min(1, Math.max(0, x))
/** Pseudo-hasard stable, pour que la scène soit la même à chaque visite. */
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

function Etiquette({ p, children }: { p: [number, number, number]; children: string }) {
  return (
    <Html position={p} center distanceFactor={9} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <span style={{ whiteSpace: 'nowrap', font: '500 12px/1.2 "Spline Sans Mono", ui-monospace, monospace', color: '#4A524D', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
        {children}
      </span>
    </Html>
  )
}

/* ======================================================= le paracétamol */

/** Le devenir d'une molécule : conjuguée (glucuronide ou sulfate), oxydée en NAPQI puis neutralisée, ou au cerveau. */
type Destin = 'glucuronide' | 'sulfate' | 'napqi' | 'cerveau'
const COUL: Record<Destin | 'para', string> = {
  para: '#F5F3EE', glucuronide: '#2E8B6E', sulfate: '#D9A520', napqi: '#C0392B', cerveau: '#E07A2E',
}

/** Les points de passage, à plat dans le plan de l'écran. */
const P = {
  estomac: new Vector3(-4.4, 1.5, 0),
  intestin: new Vector3(-3.5, -0.7, 0),
  foie: new Vector3(-1.5, 1.4, 0),
  cerveau: new Vector3(0.9, 2.7, 0),
  rein: new Vector3(2.9, -0.5, 0),
  vessie: new Vector3(3.4, -2.5, 0),
}
/** La circulation : une boucle de sang entre les organes. */
const BOUCLE = new CatmullRomCurve3([
  new Vector3(-2.3, -0.5, 0), new Vector3(-1.5, 0.9, 0), new Vector3(0, 1.4, 0), new Vector3(1.6, 0.9, 0),
  new Vector3(2.3, -0.4, 0), new Vector3(1.5, -1.6, 0), new Vector3(0, -1.9, 0), new Vector3(-1.6, -1.5, 0),
], true)

export function SceneDoliprane({ v }: { v: Pilote }) {
  const N = 64
  const mols = useMemo(() => Array.from({ length: N }).map((_, i) => {
    const u = hasard(i)
    // environ la moitié glucuronidée, un tiers sulfatée, 5 à 10 % oxydée en NAPQI (Mazaleuskaya 2015) ; quelques-unes au cerveau
    const destin: Destin = i % 16 === 3 ? 'cerveau' : u < 0.55 ? 'glucuronide' : u < 0.91 ? 'sulfate' : 'napqi'
    const debut = 0.25 + hasard(i, 1) * 0.9 // passage de l'intestin au sang
    const transforme = debut + 0.4 + -Math.log(1 - hasard(i, 2) * 0.97) * 2.6 // passage au foie
    return { destin, debut, transforme, phase: hasard(i, 3) }
  }), [])
  const refs = useRef<(Mesh | null)[]>([])
  const comprime = useRef<Mesh>(null)
  const gsh = useRef<Mesh>(null)
  const recepteur = useRef<Mesh>(null)
  const versFoie = useMemo(() => new CatmullRomCurve3([P.estomac, new Vector3(-4.1, 0.3, 0), P.intestin, new Vector3(-2.6, -0.4, 0)]), [])
  const versRein = useMemo(() => new CatmullRomCurve3([P.foie, new Vector3(-0.2, 1.3, 0), new Vector3(1.8, 0.6, 0), P.rein, new Vector3(3.2, -1.6, 0), P.vessie]), [])
  const versCerveau = useMemo(() => new CatmullRomCurve3([new Vector3(0, 1.4, 0), new Vector3(0.5, 2.1, 0), P.cerveau]), [])
  const tmp = useMemo(() => new Vector3(), [])

  useFrame((st) => {
    const t = v.current
    if (comprime.current) { const s = 1 - lisse(0, 0.6, t); comprime.current.scale.set(s, s, s); comprime.current.visible = s > 0.02 }
    let napqiActif = 0
    let auCerveau = 0
    mols.forEach((m, i) => {
      const o = refs.current[i]
      if (!o) return
      const mat = o.material as MeshStandardMaterial
      o.visible = true
      if (t < m.debut) {
        // encore dans l'estomac et l'intestin : la molécule descend avec le comprimé dissous
        const f = borne(t / m.debut)
        versFoie.getPoint(Math.min(0.95, f * 0.95), tmp)
        o.position.copy(tmp).add(new Vector3((m.phase - 0.5) * 0.3, (hasard(i, 4) - 0.5) * 0.3, 0))
        o.visible = t > 0.05
        mat.color.set(COUL.para)
      } else if (t < m.transforme) {
        // dans le sang : elle circule, intacte
        BOUCLE.getPoint((m.phase + (t - m.debut) * 0.35 + st.clock.elapsedTime * 0.01) % 1, tmp)
        o.position.copy(tmp)
        mat.color.set(COUL.para)
      } else if (m.destin === 'cerveau') {
        const f = borne((t - m.transforme) / 0.5)
        versCerveau.getPoint(f, tmp)
        o.position.copy(tmp).add(new Vector3((m.phase - 0.5) * 0.4 * f, 0, 0))
        mat.color.set(f < 1 ? COUL.para : COUL.cerveau)
        const fin = m.transforme + 0.5 + 3
        o.visible = t < fin
        if (f >= 1 && t < fin) auCerveau++
      } else {
        // au foie, puis vers le rein et la vessie
        const dansFoie = m.destin === 'napqi' ? 0.7 : 0.3
        const f = (t - m.transforme) / dansFoie
        if (f < 1) {
          o.position.set(P.foie.x + (m.phase - 0.5) * 0.7, P.foie.y + (hasard(i, 5) - 0.5) * 0.5, 0.35)
          if (m.destin === 'napqi') { mat.color.set(f < 0.5 ? COUL.napqi : '#7D5BA6'); napqiActif++ } else mat.color.set(f < 0.4 ? COUL.para : COUL[m.destin])
        } else {
          const g = borne((f - 1) * dansFoie / 0.9)
          versRein.getPoint(g, tmp)
          o.position.copy(tmp).add(new Vector3(0, 0, (m.phase - 0.5) * 0.3))
          mat.color.set(m.destin === 'napqi' ? '#7D5BA6' : COUL[m.destin])
          if (g >= 1) o.position.set(P.vessie.x + (m.phase - 0.5) * 0.5, P.vessie.y + (hasard(i, 6) - 0.5) * 0.4, 0)
        }
      }
    })
    // le glutathion s'allume quand il neutralise le NAPQI ; le récepteur TRPV1 quand l'AM404 arrive
    if (gsh.current) (gsh.current.material as MeshStandardMaterial).emissiveIntensity = napqiActif ? 0.8 : 0.05
    if (recepteur.current) (recepteur.current.material as MeshStandardMaterial).emissiveIntensity = auCerveau ? 0.9 : 0.05
  })

  return (
    <group position={[0.5, 0, 0]}>
      {/* estomac et comprimé */}
      <mesh position={P.estomac} scale={[0.75, 0.5, 0.45]} rotation={[0, 0, -0.4]}><sphereGeometry args={[1, 28, 18]} /><meshPhysicalMaterial color="#E8B8A8" roughness={0.5} transparent opacity={0.45} depthWrite={false} /></mesh>
      <mesh ref={comprime} position={P.estomac} rotation={[1.2, 0, 0]}><cylinderGeometry args={[0.22, 0.22, 0.08, 28]} /><meshStandardMaterial color="#FFFFFF" roughness={0.4} /></mesh>

      {/* intestin : des villosités, où le paracétamol passe dans le sang */}
      <group position={P.intestin}>
        <mesh position={[0, -0.25, 0]}><boxGeometry args={[1.2, 0.12, 0.6]} /><meshStandardMaterial color="#E7B9A2" roughness={0.6} /></mesh>
        {[-0.45, -0.15, 0.15, 0.45].map((x) => (
          <mesh key={x} position={[x, 0.05, 0]}><capsuleGeometry args={[0.1, 0.45, 6, 12]} /><meshStandardMaterial color="#EFC7B1" roughness={0.55} /></mesh>
        ))}
      </group>

      {/* la circulation */}
      <mesh><tubeGeometry args={[BOUCLE, 160, 0.09, 10, true]} /><meshPhysicalMaterial color="#C0392B" roughness={0.4} transparent opacity={0.25} depthWrite={false} /></mesh>

      {/* foie : un hépatocyte, ses enzymes et le glutathion */}
      <group position={P.foie}>
        <mesh scale={[0.9, 0.65, 0.55]}><sphereGeometry args={[1, 32, 20]} /><meshPhysicalMaterial color="#C9876A" roughness={0.55} transparent opacity={0.4} depthWrite={false} /></mesh>
        <mesh position={[0.35, 0.15, -0.1]}><sphereGeometry args={[0.2, 20, 14]} /><meshStandardMaterial color="#7E4E3B" /></mesh>
        <mesh ref={gsh} position={[-0.45, -0.25, 0.15]}><torusGeometry args={[0.13, 0.04, 10, 24]} /><meshStandardMaterial color="#7D5BA6" emissive="#7D5BA6" emissiveIntensity={0.05} /></mesh>
      </group>

      {/* cerveau : un neurone et ses récepteurs TRPV1 */}
      <group position={P.cerveau}>
        <mesh><sphereGeometry args={[0.28, 24, 16]} /><meshStandardMaterial color="#D9C7E0" roughness={0.5} /></mesh>
        {[0, 1.3, 2.6, 3.9, 5.2].map((a) => (
          <mesh key={a} position={[Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0]} rotation={[0, 0, a - Math.PI / 2]}><cylinderGeometry args={[0.03, 0.06, 0.45, 8]} /><meshStandardMaterial color="#D9C7E0" /></mesh>
        ))}
        <mesh ref={recepteur} position={[0.05, -0.3, 0.12]}><torusGeometry args={[0.08, 0.03, 8, 20]} /><meshStandardMaterial color="#E07A2E" emissive="#E07A2E" emissiveIntensity={0.05} /></mesh>
      </group>

      {/* rein et vessie */}
      <mesh position={P.rein} scale={[0.4, 0.6, 0.3]}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color="#A9564A" roughness={0.5} transparent opacity={0.55} depthWrite={false} /></mesh>
      <mesh position={P.vessie} scale={[0.55, 0.45, 0.4]}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color="#E9D98A" roughness={0.3} transparent opacity={0.35} depthWrite={false} /></mesh>

      {mols.map((_, i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el }}><sphereGeometry args={[0.07, 10, 8]} /><meshStandardMaterial color={COUL.para} roughness={0.4} /></mesh>
      ))}
      <group>
        {/* drei ouvre une racine React par <Html> et la première reste vide ici : une sentinelle la prend */}
        <Html><span /></Html>
        <Etiquette p={[P.estomac.x, P.estomac.y + 0.75, 0]}>Estomac</Etiquette>
        <Etiquette p={[P.intestin.x, P.intestin.y - 0.7, 0]}>Intestin grêle</Etiquette>
        <Etiquette p={[0, -2.35, 0]}>Sang</Etiquette>
        <Etiquette p={[P.foie.x, P.foie.y + 0.95, 0]}>Foie · hépatocyte</Etiquette>
        <Etiquette p={[P.cerveau.x, P.cerveau.y + 0.75, 0]}>Cerveau · neurone</Etiquette>
        <Etiquette p={[P.rein.x + 0.9, P.rein.y, 0]}>Rein</Etiquette>
        <Etiquette p={[P.vessie.x + 1, P.vessie.y, 0]}>Urine</Etiquette>
      </group>
    </group>
  )
}

/** La légende des couleurs du paracétamol, pour le panneau. */
export const LEGENDE_DOLIPRANE: [string, string][] = [
  [COUL.para, 'paracétamol intact'],
  [COUL.glucuronide, 'glucuronide (UGT)'],
  [COUL.sulfate, 'sulfate (SULT)'],
  [COUL.napqi, 'NAPQI (CYP2E1)'],
  ['#7D5BA6', 'NAPQI neutralisé par le glutathion'],
  [COUL.cerveau, 'AM404, formé dans le cerveau'],
]

/* ================================================ le vaccin à ARN messager */

/** Taux relatif d'anticorps dans le sang au jour j (schéma), avec ou sans deuxième dose à J21. */
export function anticorps(j: number, rappel: boolean) {
  const primaire = lisse(7, 14, j) * 0.35 * (1 - 0.3 * lisse(14, 40, j))
  const secondaire = rappel ? lisse(22, 29, j) * 0.7 * (1 - 0.15 * lisse(32, 42, j)) : 0
  return Math.min(1, primaire + secondaire)
}

const Q = {
  aiguille: new Vector3(-4.6, 1.9, 0.3),
  muscle: new Vector3(-3.3, 0.2, 0),
  ganglion: new Vector3(1.0, -0.2, 0),
  sang: new Vector3(3.6, 1.7, 0),
}

function Anticorps() {
  return (
    <group scale={0.22}>
      <mesh position={[0, -0.45, 0]}><cylinderGeometry args={[0.12, 0.12, 0.9, 8]} /><meshStandardMaterial color="#2F6FB5" /></mesh>
      <mesh position={[-0.3, 0.3, 0]} rotation={[0, 0, 0.7]}><cylinderGeometry args={[0.12, 0.12, 0.8, 8]} /><meshStandardMaterial color="#2F6FB5" /></mesh>
      <mesh position={[0.3, 0.3, 0]} rotation={[0, 0, -0.7]}><cylinderGeometry args={[0.12, 0.12, 0.8, 8]} /><meshStandardMaterial color="#2F6FB5" /></mesh>
    </group>
  )
}

export function SceneVaccin({ v, rappel }: { v: Pilote; rappel: boolean }) {
  const NL = 18
  const NA = 40
  const NB = 22
  const lnp = useRef<Group>(null)
  const dc = useRef<Group>(null)
  const spikes = useRef<Group>(null)
  const ribo = useRef<Group>(null)
  const gc = useRef<Mesh>(null)
  const bcells = useRef<Group>(null)
  const abs = useRef<Group>(null)
  const lymphe = useMemo(() => new CatmullRomCurve3([new Vector3(-2.6, -0.9, 0), new Vector3(-1.4, -1.6, 0.1), new Vector3(-0.2, -1.1, 0), Q.ganglion]), [])
  const tmp = useMemo(() => new Vector3(), [])

  useFrame((st) => {
    const j = v.current
    const el = st.clock.elapsedTime
    // les nanoparticules lipidiques : injectées, puis absorbées par les cellules (endocytose) ; une seconde vague au rappel
    const vague = (d: number) => j >= d && j < d + 1.2
    const dose = rappel && j >= 21 ? 21 : 0
    lnp.current?.children.forEach((c, i) => {
      const f = borne((j - dose) / 0.6)
      const cible = new Vector3(Q.muscle.x + (hasard(i) - 0.5) * 1.6, Q.muscle.y + (hasard(i, 1) - 0.5) * 1.2, 0.2)
      c.position.lerpVectors(Q.aiguille, cible, Math.min(1, f * 1.4))
      c.scale.setScalar(Math.max(0.01, 1 - lisse(0.6, 1.2, j - dose)))
      c.visible = vague(dose)
    })
    // l'ARNm est lu par les ribosomes quelques jours, puis dégradé
    const lecture = lisse(0.2, 0.6, j - dose) * (1 - lisse(2, 4, j - dose))
    ribo.current?.children.forEach((c, i) => { c.visible = lecture > 0.05; c.scale.setScalar(0.5 + 0.5 * lecture + 0.1 * Math.sin(el * 4 + i)) })
    // la cellule dendritique porte la protéine Spike, puis migre vers le ganglion (J1 à J3)
    const migre = lisse(1, 3, j - dose) * (j - dose < 8 ? 1 : 0)
    if (dc.current) {
      if (j - dose < 8) { lymphe.getPoint(migre, tmp); dc.current.position.copy(tmp) } else dc.current.position.copy(Q.ganglion)
      dc.current.visible = j - dose < 8
      dc.current.rotation.z = el * 0.3
    }
    if (spikes.current) spikes.current.children.forEach((c) => { c.scale.setScalar(Math.max(0.01, lisse(0.4, 1, j - dose))) })
    // le centre germinatif grandit, les lymphocytes B s'y multiplient
    const taille = lisse(5, 12, j) * 0.4 + (rappel ? lisse(22, 28, j) * 0.25 : 0)
    if (gc.current) { gc.current.scale.setScalar(Math.max(0.01, 0.15 + taille)); gc.current.visible = taille > 0.02 }
    bcells.current?.children.forEach((c, i) => {
      const a = hasard(i) * Math.PI * 2 + el * (0.2 + hasard(i, 1) * 0.3)
      const r = (0.1 + 0.7 * taille) * (0.4 + 0.6 * hasard(i, 2))
      c.position.set(Q.ganglion.x + 0.2 + Math.cos(a) * r, Q.ganglion.y + Math.sin(a) * r * 0.8, 0.25)
      c.visible = i < Math.round(NB * Math.min(1, taille / 0.65))
    })
    // les anticorps, sécrétés par les plasmocytes, s'accumulent dans le sang
    const n = Math.round(NA * anticorps(j, rappel))
    abs.current?.children.forEach((c, i) => {
      c.visible = i < n
      c.position.set(Q.sang.x + (hasard(i) - 0.5) * 1.3 + Math.sin(el * 0.6 + i) * 0.08, Q.sang.y + (hasard(i, 1) - 0.5) * 0.45, (hasard(i, 2) - 0.5) * 0.35)
      c.rotation.set(el * 0.3 + i, el * 0.2, i)
    })
  })

  return (
    <group position={[0.4, 0, 0]}>
      {/* le muscle : quelques fibres */}
      <group position={Q.muscle}>
        {[-0.5, 0, 0.5].map((y, k) => (
          <mesh key={k} position={[0, y, -0.15]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.22, 1.6, 6, 16]} /><meshPhysicalMaterial color="#C96A5A" roughness={0.55} /></mesh>
        ))}
        <group ref={ribo}>
          {Array.from({ length: 10 }).map((_, i) => (
            <mesh key={i} position={[(hasard(i, 7) - 0.5) * 1.5, (Math.floor(i / 4) - 1) * 0.5, 0.12]}><sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial color="#F2D16B" emissive="#F2D16B" emissiveIntensity={0.4} /></mesh>
          ))}
        </group>
      </group>
      <mesh position={Q.aiguille} rotation={[0, 0, 0.9]}><cylinderGeometry args={[0.02, 0.02, 1.1, 8]} /><meshStandardMaterial color="#9AA3A0" metalness={0.6} roughness={0.3} /></mesh>

      <group ref={lnp}>
        {Array.from({ length: NL }).map((_, i) => (
          <group key={i}>
            <mesh><sphereGeometry args={[0.09, 14, 10]} /><meshPhysicalMaterial color="#F4E3B0" roughness={0.3} transparent opacity={0.8} /></mesh>
            <mesh><torusGeometry args={[0.05, 0.012, 6, 14]} /><meshStandardMaterial color="#D24E8C" /></mesh>
          </group>
        ))}
      </group>

      {/* le vaisseau lymphatique jusqu'au ganglion */}
      <mesh><tubeGeometry args={[lymphe, 60, 0.07, 8, false]} /><meshPhysicalMaterial color="#C9D9C2" roughness={0.5} transparent opacity={0.5} depthWrite={false} /></mesh>

      {/* la cellule dendritique et ses fragments de Spike */}
      <group ref={dc}>
        <mesh><sphereGeometry args={[0.22, 18, 12]} /><meshStandardMaterial color="#8FB7A0" roughness={0.5} /></mesh>
        {[0, 1.2, 2.4, 3.6, 4.8].map((a) => (
          <mesh key={a} position={[Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0]} rotation={[0, 0, a - Math.PI / 2]}><coneGeometry args={[0.07, 0.3, 8]} /><meshStandardMaterial color="#8FB7A0" /></mesh>
        ))}
        <group ref={spikes}>
          {[0.6, 1.8, 3.0, 4.2, 5.4].map((a) => (
            <mesh key={a} position={[Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.1]}><sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial color="#D9483B" /></mesh>
          ))}
        </group>
      </group>

      {/* le ganglion lymphatique et son centre germinatif */}
      <mesh position={Q.ganglion} scale={[1.3, 1.0, 0.7]}><sphereGeometry args={[1, 32, 20]} /><meshPhysicalMaterial color="#D8E2D0" roughness={0.6} transparent opacity={0.35} depthWrite={false} /></mesh>
      <mesh ref={gc} position={[Q.ganglion.x + 0.2, Q.ganglion.y, 0.1]}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color="#B9A3D6" roughness={0.6} transparent opacity={0.45} depthWrite={false} /></mesh>
      <group ref={bcells}>
        {Array.from({ length: NB }).map((_, i) => (
          <mesh key={i}><sphereGeometry args={[0.07, 10, 8]} /><meshStandardMaterial color={new Color('#6C4FA0')} /></mesh>
        ))}
      </group>

      {/* le sang, où s'accumulent les anticorps */}
      <mesh position={Q.sang} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.5, 1.4, 8, 20]} /><meshPhysicalMaterial color="#C0392B" roughness={0.4} transparent opacity={0.18} depthWrite={false} /></mesh>
      <group ref={abs}>
        {Array.from({ length: NA }).map((_, i) => <group key={i}><Anticorps /></group>)}
      </group>
      <group>
        {/* drei ouvre une racine React par <Html> et la première reste vide ici : une sentinelle la prend */}
        <Html><span /></Html>
        <Etiquette p={[Q.muscle.x, Q.muscle.y + 1.05, 0]}>Muscle · site d’injection</Etiquette>
        <Etiquette p={[-1.9, -2.2, 0]}>Vaisseau lymphatique</Etiquette>
        <Etiquette p={[Q.ganglion.x + 0.6, Q.ganglion.y - 1.45, 0]}>Ganglion · centre germinatif</Etiquette>
        <Etiquette p={[Q.sang.x, Q.sang.y + 0.85, 0]}>Sang · anticorps</Etiquette>
      </group>
    </group>
  )
}

export const LEGENDE_VACCIN: [string, string][] = [
  ['#F4E3B0', 'nanoparticule lipidique avec son ARNm'],
  ['#F2D16B', 'ribosomes qui lisent l’ARNm'],
  ['#D9483B', 'fragments de Spike présentés'],
  ['#6C4FA0', 'lymphocytes B du centre germinatif'],
  ['#2F6FB5', 'anticorps dans le sang'],
]

/* ======================================================= dans le corps entier */

/**
 * Les mêmes trajets, posés sur le corps de la page d'accueil (mêmes modèles, mêmes organes).
 * Coordonnées en unités du corps (hauteur 10, face vers +Z ; le côté gauche du patient est en +X).
 */
const C = {
  bouche: new Vector3(0, 9.0, 0.55),
  oesophage: new Vector3(0.03, 8.2, 0.12),
  estomac: new Vector3(0.2, 7.08, 0.32),
  intestin: new Vector3(0.02, 6.3, 0.3),
  foie: new Vector3(-0.22, 7.15, 0.3),
  coeur: new Vector3(0.1, 7.68, 0.3),
  cerveau: new Vector3(0, 9.5, 0.2),
  reinG: new Vector3(0.3, 6.83, 0.03),
  reinD: new Vector3(-0.27, 6.75, 0.06),
  vessie: new Vector3(0, 5.62, 0.12),
  deltoide: new Vector3(1.2, 7.9, 0.28),
  ganglion: new Vector3(0.82, 7.55, 0.12),
  sternum: new Vector3(0, 7.85, 0.6),
}

/** Le corps, immobile, avec les organes du moment allumés, et une couche pour les particules (en unités du corps). */
function Corps({ lit, children }: { lit: string[]; children: React.ReactNode }) {
  const cle = lit.join('|')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const allumes = useMemo(() => lit, [cle])
  return (
    <group>
      <Body3D sites={[]} spin={0} lit={allumes} layer="organes" />
      <group scale={0.58} position={[0, -2.75, 0]}>{children}</group>
    </group>
  )
}

export function CorpsDoliprane({ v }: { v: Pilote }) {
  const N = 36
  const mols = useMemo(() => Array.from({ length: N }).map((_, i) => {
    const u = hasard(i)
    const destin: Destin = i % 12 === 3 ? 'cerveau' : u < 0.55 ? 'glucuronide' : u < 0.91 ? 'sulfate' : 'napqi'
    return { destin, debut: 0.25 + hasard(i, 1) * 0.9, transforme: 0.65 + hasard(i, 1) * 0.9 + -Math.log(1 - hasard(i, 2) * 0.97) * 2.6, phase: hasard(i, 3) }
  }), [])
  const refs = useRef<(Mesh | null)[]>([])
  // la descente : bouche, œsophage, estomac, intestin grêle ; puis la veine porte mène au foie
  const digestion = useMemo(() => new CatmullRomCurve3([C.bouche, C.oesophage, C.estomac, C.intestin]), [])
  // la circulation : cœur, cerveau, cœur, reins, foie, cœur
  const sang = useMemo(() => new CatmullRomCurve3([C.coeur, new Vector3(0.12, 8.6, 0.2), C.cerveau, new Vector3(-0.12, 8.6, 0.15), C.coeur, C.reinG, new Vector3(0, 6.4, 0.05), C.reinD, C.foie], true), [])
  const versVessie = useMemo(() => new CatmullRomCurve3([C.foie, C.coeur, C.reinG, new Vector3(0.12, 6.1, 0.05), C.vessie]), [])
  const tmp = useMemo(() => new Vector3(), [])
  useFrame((st) => {
    const t = v.current
    mols.forEach((m, i) => {
      const o = refs.current[i]
      if (!o) return
      const mat = o.material as MeshStandardMaterial
      o.visible = t > 0.02
      if (t < m.debut) {
        digestion.getPoint(Math.min(1, t / m.debut), tmp); o.position.copy(tmp).add(new Vector3((m.phase - 0.5) * 0.08, 0, 0)); mat.color.set(COUL.para)
      } else if (t < m.transforme) {
        sang.getPoint((m.phase + (t - m.debut) * 0.3 + st.clock.elapsedTime * 0.02) % 1, tmp); o.position.copy(tmp); mat.color.set(COUL.para)
      } else if (m.destin === 'cerveau') {
        o.position.copy(C.cerveau).add(new Vector3((m.phase - 0.5) * 0.4, (hasard(i, 4) - 0.5) * 0.25, 0.15)); mat.color.set(COUL.cerveau)
        o.visible = t < m.transforme + 3
      } else {
        const f = (t - m.transforme) / 0.4
        if (f < 1) { o.position.copy(C.foie).add(new Vector3((m.phase - 0.5) * 0.45, (hasard(i, 5) - 0.5) * 0.3, 0.1)); mat.color.set(m.destin === 'napqi' ? (f < 0.5 ? COUL.napqi : '#7D5BA6') : COUL[m.destin]) }
        else { versVessie.getPoint(borne((f - 1) * 0.4 / 1.2), tmp); o.position.copy(tmp).add(new Vector3((m.phase - 0.5) * 0.12, 0, 0)); mat.color.set(m.destin === 'napqi' ? '#7D5BA6' : COUL[m.destin]) }
      }
    })
  })
  const t = v.current
  const lit = t < 0.4 ? ['Estomac', 'Oesophage'] : t < 1.5 ? ['Intestin', 'Cerveau'] : t < 5 ? ['Foie', 'Vesicule'] : ['Rein', 'Vessie']
  return (
    <Corps lit={lit}>
      {mols.map((_, i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el }}><sphereGeometry args={[0.085, 10, 8]} /><meshStandardMaterial color={COUL.para} roughness={0.4} emissive="#FFFFFF" emissiveIntensity={0.15} /></mesh>
      ))}
      <Titres items={[
        { pos: [2.25, C.estomac.y + 0.2, 0.3], titre: 'Estomac' },
        { pos: [-2.25, C.intestin.y - 0.2, 0.3], titre: 'Intestin grêle', sous: 'absorption' },
        { pos: [-2.25, C.foie.y + 0.5, 0.3], titre: 'Foie', sous: 'conjugaison, NAPQI' },
        { pos: [2.1, C.cerveau.y, 0.2], titre: 'Cerveau', sous: 'AM404' },
        { pos: [2.25, C.vessie.y + 0.3, 0.2], titre: 'Reins → urine' },
      ]} />
    </Corps>
  )
}

export function CorpsVaccin({ v, rappel }: { v: Pilote; rappel: boolean }) {
  const lnp = useRef<Group>(null)
  const dc = useRef<Mesh>(null)
  const ganglion = useRef<Mesh>(null)
  const plasmo = useRef<Group>(null)
  const abs = useRef<Group>(null)
  const lymphe = useMemo(() => new CatmullRomCurve3([C.deltoide, new Vector3(1.05, 7.7, 0.2), C.ganglion]), [])
  const versMoelle = useMemo(() => new CatmullRomCurve3([C.ganglion, new Vector3(0.5, 7.9, 0.35), C.sternum]), [])
  const sang = useMemo(() => new CatmullRomCurve3([C.coeur, new Vector3(0.12, 8.6, 0.2), C.cerveau, new Vector3(-0.12, 8.6, 0.15), C.coeur, new Vector3(0.95, 7.6, 0.2), new Vector3(1.6, 6.9, 0.2), new Vector3(0.9, 7.5, 0.1), C.coeur, C.intestin, new Vector3(0.35, 4.5, 0.15), new Vector3(0.6, 2.4, 0.1), new Vector3(0.3, 4.6, 0.1), C.foie], true), [])
  const tmp = useMemo(() => new Vector3(), [])
  useFrame((st) => {
    const j = v.current
    const el = st.clock.elapsedTime
    const dose = rappel && j >= 21 ? 21 : 0
    lnp.current?.children.forEach((c, i) => {
      c.visible = j - dose < 1.2
      c.position.copy(C.deltoide).add(new Vector3((hasard(i) - 0.5) * 0.18, (hasard(i, 1) - 0.5) * 0.25, (hasard(i, 2) - 0.5) * 0.1))
      c.scale.setScalar(Math.max(0.01, 1 - lisse(0.6, 1.2, j - dose)))
    })
    if (dc.current) {
      const m = lisse(1, 3, j - dose)
      dc.current.visible = j - dose > 0.5 && j - dose < 8
      lymphe.getPoint(m, tmp); dc.current.position.copy(tmp)
    }
    if (ganglion.current) {
      const g = lisse(3, 10, j) * (1 - 0.4 * lisse(18, 21, j)) + (rappel ? lisse(22, 27, j) * 0.6 : 0)
      ganglion.current.scale.setScalar(0.07 + 0.08 * g)
      ;(ganglion.current.material as MeshStandardMaterial).emissiveIntensity = 0.15 + 0.7 * g
    }
    // des plasmocytes à longue vie partent s'installer dans la moelle osseuse
    plasmo.current?.children.forEach((c, i) => {
      const d = (rappel && i % 2 ? 24 : 10) + hasard(i) * 6
      const f = lisse(d, d + 3, j)
      c.visible = f > 0.02
      versMoelle.getPoint(f, tmp); c.position.copy(tmp).add(new Vector3((hasard(i, 3) - 0.5) * 0.15, (hasard(i, 4) - 0.5) * 0.2, 0))
    })
    const n = Math.round(48 * anticorps(j, rappel))
    abs.current?.children.forEach((c, i) => {
      c.visible = i < n
      sang.getPoint((hasard(i) + el * 0.01) % 1, tmp); c.position.copy(tmp)
      c.rotation.set(el * 0.5 + i, el * 0.3, i)
    })
  })
  const j = v.current
  const lit = j >= 9 ? ['Sternum', 'Rate'] : []
  return (
    <Corps lit={lit}>
      <mesh position={[C.deltoide.x + 0.28, C.deltoide.y + 0.18, C.deltoide.z + 0.15]} rotation={[0.4, 0, 0.9]}><cylinderGeometry args={[0.012, 0.012, 0.5, 8]} /><meshStandardMaterial color="#9AA3A0" metalness={0.6} roughness={0.3} /></mesh>
      <group ref={lnp}>{Array.from({ length: 12 }).map((_, i) => <mesh key={i}><sphereGeometry args={[0.065, 10, 8]} /><meshStandardMaterial color="#F4E3B0" emissive="#D24E8C" emissiveIntensity={0.25} /></mesh>)}</group>
      <mesh ref={dc}><icosahedronGeometry args={[0.07, 1]} /><meshStandardMaterial color="#8E6AB8" emissive="#8E6AB8" emissiveIntensity={0.4} /></mesh>
      <mesh ref={ganglion} position={C.ganglion}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#7CB38A" emissive="#4E9A62" emissiveIntensity={0.15} /></mesh>
      <group ref={plasmo}>{Array.from({ length: 10 }).map((_, i) => <mesh key={i}><sphereGeometry args={[0.07, 10, 8]} /><meshStandardMaterial color="#3A6FB0" emissive="#3A6FB0" emissiveIntensity={0.4} /></mesh>)}</group>
      <group ref={abs}>{Array.from({ length: 48 }).map((_, i) => <mesh key={i}><torusGeometry args={[0.025, 0.008, 6, 10, Math.PI * 1.2]} /><meshStandardMaterial color="#2E8B6E" emissive="#2E8B6E" emissiveIntensity={0.3} /></mesh>)}</group>
      <Titres items={[
        { pos: [2.4, C.deltoide.y + 0.6, 0.3], titre: 'Injection dans le deltoïde' },
        { pos: [2.4, C.ganglion.y - 0.6, 0.3], titre: 'Ganglion de l’aisselle', sous: 'centre germinatif' },
        ...(j >= 9 ? [{ pos: [-2.3, C.sternum.y + 0.6, 0.6] as [number, number, number], titre: 'Moelle osseuse', sous: 'plasmocytes à longue vie' }] : []),
        ...(j >= 8 ? [{ pos: [-2.3, 6.5, 0.3] as [number, number, number], titre: 'Anticorps dans le sang' }] : []),
      ]} />
    </Corps>
  )
}
