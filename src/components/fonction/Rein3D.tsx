import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, DoubleSide, InstancedMesh, MeshPhysicalMaterial, Object3D, SphereGeometry, Vector3, type Group } from 'three'
import { tubeR } from '@/components/repro/Lis3D'
import { Etiquette } from '@/components/cortex/Cortex3D'

/**
 * Le rein en volume, à l'échelle du néphron.
 *
 * Glomerule3D : l'artériole afférente (large) entre dans la capsule de Bowman,
 * se divise en une pelote de capillaires, qui se rejoignent dans l'artériole
 * efférente (plus étroite). La pression pousse le plasma à travers la paroi :
 * le filtrat tombe dans la capsule et part vers le tubule.
 *
 * Nephron3D : le néphron entier, cortex en haut, médulla en bas : glomérule,
 * tubule proximal contourné, anse de Henle qui plonge dans la médulla, tubule
 * distal contourné, tube collecteur. Le filtrat avance dans le tube ; selon
 * l'étape, ce qui est repris sort de la paroi.
 */

const pseudo = (i: number) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v) }
const mat = (c: string, o: Partial<MeshPhysicalMaterial> = {}) => new MeshPhysicalMaterial({ color: c, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.4, sheen: 0.3, sheenColor: new Color('#ffffff'), ...o })
const V = (x: number, y: number, z = 0) => new Vector3(x, y, z)

/** Des particules qui avancent le long d'une courbe (sang, filtrat). */
function Flux({ courbe, n, couleur, r, vitesse, couleurs }: { courbe: CatmullRomCurve3; n: number; couleur: string; r: number; vitesse: number; couleurs?: (s: number) => string }) {
  const im = useRef<InstancedMesh>(null)
  const geo = useMemo(() => new SphereGeometry(r, 10, 8), [r])
  const o = useMemo(() => new Object3D(), [])
  const c = useMemo(() => new Color(), [])
  const p = useMemo(() => new Vector3(), [])
  useFrame(({ clock }) => {
    const m = im.current
    if (!m) return
    for (let i = 0; i < n; i++) {
      const s = (clock.elapsedTime * vitesse + i / n) % 1
      courbe.getPointAt(s, p)
      o.position.set(p.x + (pseudo(i) - 0.5) * r * 1.2, p.y + (pseudo(i * 3) - 0.5) * r * 1.2, p.z + (pseudo(i * 7) - 0.5) * r * 1.2)
      o.updateMatrix(); m.setMatrixAt(i, o.matrix)
      if (couleurs) { c.set(couleurs(s)); m.setColorAt(i, c) }
    }
    m.instanceMatrix.needsUpdate = true
    if (couleurs && m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={im} args={[geo, undefined, n]} frustumCulled={false}>
      <meshStandardMaterial color={couleurs ? '#ffffff' : couleur} roughness={0.45} />
    </instancedMesh>
  )
}

/** Le glomérule et sa capsule, centrés sur l'origine (≈ 0,2 mm de diamètre en vrai). */
export function Glomerule3D({ actif = true, etiquettes = true }: { actif?: boolean; etiquettes?: boolean }) {
  const d = useMemo(() => {
    const afferente = new CatmullRomCurve3([V(-2.6, 1.3, 0.2), V(-1.7, 0.9, 0.15), V(-0.95, 0.42, 0.1), V(-0.35, 0.15, 0)])
    const efferente = new CatmullRomCurve3([V(-0.35, -0.2, 0), V(-0.95, -0.5, -0.1), V(-1.7, -0.95, -0.15), V(-2.6, -1.3, -0.2)])
    // la pelote : des anses de capillaires qui partent du pôle vasculaire et y reviennent
    const anses = Array.from({ length: 9 }, (_, k) => {
      const a = (k / 9) * Math.PI * 2
      const pts: Vector3[] = [V(-0.35, 0.1, 0)]
      for (let j = 1; j <= 6; j++) {
        const u = j / 7
        const rr = 0.62 * Math.sin(u * Math.PI) + 0.05
        const b = a + u * 2.2
        pts.push(V(-0.25 + 0.95 * Math.sin(u * Math.PI * 0.9) * 0.75 + rr * 0.2 * Math.cos(b * 2), rr * Math.cos(b), rr * Math.sin(b)))
      }
      pts.push(V(-0.35, -0.15, 0))
      return tubeR(new CatmullRomCurve3(pts), () => 0.075, 60, 7)
    })
    const tubule = new CatmullRomCurve3([V(0.95, 0, 0), V(1.5, 0.05, 0.1), V(2.1, -0.15, 0.2), V(2.7, -0.1, 0)])
    const filtrat = new CatmullRomCurve3([V(0.1, 0.55, 0.3), V(0.75, 0.3, 0.2), V(1.1, 0.02, 0.05), V(1.6, 0.03, 0.1), V(2.1, -0.15, 0.2), V(2.7, -0.1, 0)])
    return {
      afferente, efferente, anses, tubule, filtrat,
      gAff: tubeR(afferente, () => 0.2, 40, 12), gEff: tubeR(efferente, () => 0.13, 40, 12), gTub: tubeR(tubule, (u) => 0.24 - 0.02 * u, 40, 12),
    }
  }, [])
  const mats = useMemo(() => ({
    aff: mat('#C62A22'), eff: mat('#9E3027'), cap: mat('#B8392F', { roughness: 0.35 }),
    capsule: mat('#F4E6D6', { transparent: true, opacity: 0.28, side: DoubleSide, depthWrite: false, roughness: 0.3 }),
    tub: mat('#EED7B2'),
  }), [])
  const pelote = useRef<Group>(null)
  useFrame(({ clock }) => { if (pelote.current) pelote.current.scale.setScalar(1 + 0.025 * Math.sin(clock.elapsedTime * 6)) })
  return (
    <group>
      <mesh geometry={d.gAff} material={mats.aff} />
      <mesh geometry={d.gEff} material={mats.eff} />
      <group ref={pelote} position={[0, 0, 0]}>{d.anses.map((g, i) => <mesh key={i} geometry={g} material={mats.cap} />)}</group>
      {/* la capsule de Bowman : une coupe ouverte vers nous */}
      <mesh material={mats.capsule} position={[0.05, 0, 0]}><sphereGeometry args={[1.05, 40, 28, 0.25, Math.PI * 2 - 0.5]} /></mesh>
      <mesh geometry={d.gTub} material={mats.tub} />
      <Flux courbe={d.afferente} n={10} couleur="#7A1E12" r={0.07} vitesse={0.35} />
      <Flux courbe={d.efferente} n={8} couleur="#7A1E12" r={0.06} vitesse={0.35} />
      {actif && <Flux courbe={d.filtrat} n={12} couleur="#E2B23A" r={0.055} vitesse={0.25} />}
      {etiquettes && (
        <>
          <Etiquette position={[-2.2, 1.6, 0.2]}>artériole afférente (large)</Etiquette>
          <Etiquette position={[-2.2, -1.65, -0.2]}>artériole efférente (étroite)</Etiquette>
          <Etiquette position={[0.2, 1.35, 0]}>capsule de Bowman</Etiquette>
          <Etiquette position={[2.3, 0.38, 0.2]} couleur="#8A6A2A">vers le tubule</Etiquette>
          {actif && <Etiquette position={[0.3, -0.55, 1.1]} couleur="#B8431F" fort>le plasma filtré</Etiquette>}
        </>
      )}
    </group>
  )
}

// ------------------------------------------------------------------ le néphron

/** Des anses en volume : un tube qui s'enroule autour d'un axe (tubules contournés). */
function pelote(de: Vector3, a: Vector3, tours: number, ampY: number, ampZ: number, n = 60) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n
    const env = Math.sin(Math.PI * u) ** 0.6
    return new Vector3(
      de.x + (a.x - de.x) * u,
      de.y + (a.y - de.y) * u + ampY * env * Math.sin(u * tours * Math.PI * 2),
      de.z + (a.z - de.z) * u + ampZ * env * Math.cos(u * tours * Math.PI * 2),
    )
  })
}

/** Le trajet du filtrat, de la capsule au tube collecteur (cortex : y > 0,6 ; médulla en dessous). */
const TRAJET = {
  proximal: pelote(V(-2.55, 2.55, 0), V(-0.1, 2.35, 0), 3, 0.42, 0.7),
  descendante: [V(-0.1, 2.35, 0), V(-0.05, 1.2, 0.05), V(0.0, -1.2, 0.1), V(0.05, -3.3, 0.15)],
  coude: [V(0.05, -3.3, 0.15), V(0.32, -3.85, 0.2), V(0.6, -3.3, 0.15)],
  montante: [V(0.6, -3.3, 0.15), V(0.65, -1.2, 0.1), V(0.72, 1.0, 0.05), V(0.8, 2.15, 0)],
  distal: pelote(V(0.8, 2.15, 0), V(2.75, 2.5, 0), 2.5, 0.35, 0.6),
  collecteur: [V(2.75, 2.5, 0), V(3.2, 2.3, 0), V(3.35, 0.6, 0), V(3.45, -2.0, 0), V(3.55, -4.5, 0)],
}
const SEGMENTS = ['proximal', 'descendante', 'coude', 'montante', 'distal', 'collecteur'] as const
const ACTIF: Record<number, string[]> = { 1: ['proximal'], 2: ['descendante', 'coude', 'montante'], 3: ['distal'], 4: ['collecteur'] }

export const COULEURS_NEPHRON = { glucose: '#E2B23A', eau: '#4F86D9', sels: '#7E8582', uree: '#A9772A', filtrat: '#9DBB8A' }
const C = COULEURS_NEPHRON

/** Ce qui sort de la paroi selon l'étape : [segment, couleur, nombre]. */
const REPRIS: Record<number, [string, string, number][]> = {
  1: [['proximal', C.glucose, 7], ['proximal', C.eau, 6], ['proximal', C.sels, 4]],
  2: [['descendante', C.eau, 7], ['montante', C.sels, 7]],
  3: [['distal', C.sels, 7]],
  4: [['collecteur', C.eau, 8], ['collecteur', C.uree, 4]],
}

function Repris({ courbe, couleur, n, graine }: { courbe: CatmullRomCurve3; couleur: string; n: number; graine: number }) {
  const g = useRef<Group>(null)
  const depart = useMemo(() => Array.from({ length: n }, (_, i) => {
    const s = 0.1 + 0.8 * pseudo(i * 5 + graine)
    const p = courbe.getPointAt(s)
    const t = courbe.getTangentAt(s)
    const dir = new Vector3(-t.y, t.x, 0).normalize()
    if (pseudo(i * 9 + graine) > 0.5) dir.multiplyScalar(-1)
    dir.z = 0.35 + 0.4 * pseudo(i + graine)
    return { p, dir: dir.normalize() }
  }), [courbe, n, graine])
  const m = useMemo(() => mat(couleur, { emissive: new Color(couleur), emissiveIntensity: 0.15 }), [couleur])
  useFrame(({ clock }) => {
    g.current?.children.forEach((o, i) => {
      const f = (clock.elapsedTime * 0.4 + i / n) % 1
      const d = depart[i]
      o.position.copy(d.p).addScaledVector(d.dir, 0.2 + f * 1.1)
      o.scale.setScalar(1 - f * 0.5)
    })
  })
  return <group ref={g}>{depart.map((_, i) => <mesh key={i} material={m}><sphereGeometry args={[0.12, 12, 10]} /></mesh>)}</group>
}

export function Nephron3D({ etape }: { etape: number }) {
  const d = useMemo(() => {
    const courbes = Object.fromEntries(SEGMENTS.map((k) => [k, new CatmullRomCurve3(TRAJET[k])])) as Record<string, CatmullRomCurve3>
    const r: Record<string, (u: number) => number> = {
      proximal: () => 0.19, descendante: () => 0.09, coude: () => 0.09, montante: (u) => (u < 0.35 ? 0.09 : 0.14), distal: () => 0.15, collecteur: (u) => 0.2 + 0.08 * u,
    }
    const geos = Object.fromEntries(SEGMENTS.map((k) => [k, tubeR(courbes[k], r[k], k === 'coude' ? 24 : k === 'proximal' || k === 'distal' ? 160 : 80, 14)]))
    const tout = new CatmullRomCurve3([
      ...TRAJET.proximal, ...TRAJET.descendante.slice(1), ...TRAJET.coude.slice(1), ...TRAJET.montante.slice(1), ...TRAJET.distal.slice(1), ...TRAJET.collecteur.slice(1),
    ])
    // d'autres néphrons se jettent dans le même tube collecteur
    const voisins = [
      tubeR(new CatmullRomCurve3([V(4.9, 2.9, -0.4), V(4.2, 2.3, -0.2), V(3.4, 1.6, 0)]), () => 0.13, 30, 10),
      tubeR(new CatmullRomCurve3([V(5.0, 0.9, -0.4), V(4.3, 0.5, -0.2), V(3.45, 0.0, 0)]), () => 0.13, 30, 10),
    ]
    return { courbes, geos, tout, voisins }
  }, [])
  const mats = useMemo(() => ({
    base: mat('#EED7B2'), actif: mat('#E58A62', { emissive: new Color('#D4542A'), emissiveIntensity: 0.28 }),
    voisin: mat('#EED7B2', { transparent: true, opacity: 0.45 }),
  }), [])
  const actifs = ACTIF[etape] ?? []
  const couleurFiltrat = (s: number) => (s < 0.24 ? C.glucose : s < 0.78 ? C.filtrat : C.uree)
  const lbl = (k: number) => (etape === k ? '#B8431F' : '#151A1A')
  return (
    <group position={[-0.4, 0.2, 0]}>
      {/* cortex et médulla, en fond, de face */}
      <mesh position={[0.3, 2.35, -1.2]}><planeGeometry args={[12.5, 3.5]} /><meshStandardMaterial color="#F3DDD3" roughness={1} /></mesh>
      <mesh position={[0.3, -2.0, -1.2]}><planeGeometry args={[12.5, 5.2]} /><meshStandardMaterial color="#E6BFB0" roughness={1} /></mesh>
      <mesh position={[0.3, 0.6, -1.15]}><planeGeometry args={[12.5, 0.03]} /><meshBasicMaterial color="#B8897A" /></mesh>
      <Etiquette position={[5.6, 3.75, -1]} couleur="#4A514E">CORTEX</Etiquette>
      <Etiquette position={[5.6, 0.25, -1]} couleur="#4A514E">MÉDULLA</Etiquette>
      <group position={[-3.5, 2.55, 0]} scale={0.8}><Glomerule3D actif={etape === 0} etiquettes={false} /></group>
      {etape === 0 && <mesh position={[-3.5, 2.55, 0.2]}><torusGeometry args={[1.05, 0.035, 8, 48]} /><meshBasicMaterial color="#D4542A" /></mesh>}
      {SEGMENTS.map((k) => <mesh key={k} geometry={d.geos[k]} material={actifs.includes(k) ? mats.actif : mats.base} />)}
      {d.voisins.map((g, i) => <mesh key={i} geometry={g} material={mats.voisin} />)}
      <Flux courbe={d.tout} n={60} couleur={C.glucose} r={0.11} vitesse={0.028} couleurs={couleurFiltrat} />
      {(REPRIS[etape] ?? []).map(([k, c, n], i) => <Repris key={`${etape}-${i}`} courbe={d.courbes[k]} couleur={c} n={n} graine={i * 13 + etape} />)}
      <Etiquette position={[-3.6, 0.95, 0.3]} fort={etape === 0} couleur={lbl(0)}>glomérule · capsule de Bowman</Etiquette>
      <Etiquette position={[-1.3, 3.55, 0.3]} fort={etape === 1} couleur={lbl(1)}>tubule proximal</Etiquette>
      <Etiquette position={[-1.05, -2.0, 0.2]} fort={etape === 2} couleur={lbl(2)}>anse de Henle</Etiquette>
      <Etiquette position={[-0.95, -2.55, 0.2]} couleur="#4A514E">branche fine · branche large</Etiquette>
      <Etiquette position={[1.8, 3.4, 0.3]} fort={etape === 3} couleur={lbl(3)}>tubule distal</Etiquette>
      <Etiquette position={[4.55, -1.6, 0]} fort={etape === 4} couleur={lbl(4)}>tube collecteur</Etiquette>
      <Etiquette position={[4.9, 1.75, 0]} couleur="#7A7F7C">d’autres néphrons</Etiquette>
      <Etiquette position={[3.55, -4.9, 0]} couleur="#7A5320">urine → bassinet</Etiquette>
    </group>
  )
}
