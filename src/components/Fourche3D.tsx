import { memo, useContext, useMemo, useRef } from 'react'
import { SansEtiquettes } from '@/components/cortex/Cortex3D'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import {
  CatmullRomCurve3, Color, InstancedMesh, MeshPhysicalMaterial, Object3D, SphereGeometry, TubeGeometry, Vector3,
  CylinderGeometry, type Group, type Mesh,
} from 'three'

/**
 * Une fourche de réplication, à l'échelle : 1 unité = 1 nm (B-ADN : 2 nm de
 * diamètre, 3,4 nm par tour, 10,5 paires de bases par tour).
 *
 * L'hélice parentale entre par la droite et tourne en se déroulant ; l'hélicase
 * CMG l'ouvre en avançant sur un seul brin. En haut, le brin avancé est copié
 * en continu par la polymérase ε. En bas, le brin retardé forme une boucle
 * couverte de RPA ; la primase pose une amorce d'ARN, la polymérase δ l'allonge
 * en fragment d'Okazaki, puis l'amorce est déplacée, coupée, et la ligase soude.
 *
 * Sources : Zhang & O'Donnell 2016 (le réplisome eucaryote) ; Balakrishnan &
 * Bambara 2013 (fragments d'Okazaki : ≈ 1 200 nt chez les bactéries, bien plus
 * courts chez les eucaryotes, calés sur les nucléosomes) ; O'Donnell, Langston &
 * Stillman 2013.
 */

const R = 1          // rayon de l'hélice (nm)
const PAS = 3.4      // un tour (nm)
const BP = PAS / 10.5
const V = 2.2        // vitesse apparente de la fourche dans la scène (nm/s, ralentie)
const COUL = { A: '#E0703A', T: '#E9B949', G: '#3E8F84', C: '#5E86C2' }
const BASES = ['A', 'T', 'G', 'C'] as const
const pseudo = (i: number) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v) }

/** Le temps de la page, partagé sans rerendre la scène. */
export const horlogeFourche = { t: 0, etape: 0, bacterie: false }

export function materiau(c: string, opts: Partial<MeshPhysicalMaterial> = {}) {
  return new MeshPhysicalMaterial({ color: c, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, sheen: 0.4, sheenColor: new Color('#ffffff'), ...opts })
}

/** Un double brin droit le long de +x, longueur L, avec ses barreaux (paires de bases). */
export function DoubleBrin({ L, c1, c2, phase = 0, simple = false, rouge = 0 }: { L: number; c1: string; c2: string; phase?: number; simple?: boolean; rouge?: number }) {
  const { tubes, n } = useMemo(() => {
    const pts1: Vector3[] = [], pts2: Vector3[] = []
    const N = Math.ceil(L / 0.15)
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * L
      const a = (x / PAS) * Math.PI * 2 + phase
      pts1.push(new Vector3(x, R * Math.cos(a), R * Math.sin(a)))
      pts2.push(new Vector3(x, R * Math.cos(a + 2.4), R * Math.sin(a + 2.4)))
    }
    const g1 = new TubeGeometry(new CatmullRomCurve3(pts1), N, 0.22, 6, false)
    const g2 = simple ? null : new TubeGeometry(new CatmullRomCurve3(pts2), N, 0.22, 6, false)
    return { tubes: [g1, g2], n: Math.floor(L / BP) }
  }, [L, phase, simple])
  const mats = useMemo(() => [materiau(c1), materiau(c2)], [c1, c2])
  const barreaux = useRef<InstancedMesh>(null)
  const geo = useMemo(() => new CylinderGeometry(0.11, 0.11, 1, 5), [])
  useMemo(() => {
    // rempli au premier rendu, ci-dessous
  }, [])
  const remplir = (im: InstancedMesh | null) => {
    if (!im || im.userData.ok) return
    const o = new Object3D()
    const col = new Color()
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * BP
      const a = (x / PAS) * Math.PI * 2 + phase
      const p1 = new Vector3(x, R * Math.cos(a), R * Math.sin(a))
      const p2 = simple ? new Vector3(x, 0.15 * Math.cos(a + 2.4), 0.15 * Math.sin(a + 2.4)) : new Vector3(x, R * Math.cos(a + 2.4), R * Math.sin(a + 2.4))
      const m = p1.clone().add(p2).multiplyScalar(0.5)
      o.position.copy(m)
      o.lookAt(p2)
      o.rotateX(Math.PI / 2)
      o.scale.set(1, p1.distanceTo(p2) * (simple ? 0.6 : 1), 1)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
      const b = BASES[Math.floor(pseudo(i + phase * 100) * 4)]
      col.set(i < rouge ? '#C8453A' : COUL[b])
      im.setColorAt(i, col)
    }
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    im.userData.ok = true
  }
  return (
    <group>
      <mesh geometry={tubes[0]!} material={mats[0]} />
      {tubes[1] && <mesh geometry={tubes[1]} material={mats[1]} />}
      <instancedMesh ref={(im) => { barreaux.current = im; remplir(im) }} args={[geo, undefined, n]}>
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
    </group>
  )
}

/** Une protéine en grappe de sphères, qui frémit (agitation thermique). */
export function Proteine({ c, n = 9, r = 2.4, seed = 1, refExt }: { c: string; n?: number; r?: number; seed?: number; refExt?: React.MutableRefObject<Group | null> }) {
  const g = useRef<Group>(null)
  const mat = useMemo(() => materiau(c, { roughness: 0.55 }), [c])
  const geo = useMemo(() => new SphereGeometry(1, 20, 14), [])
  const boules = useMemo(() => Array.from({ length: n }, (_, i) => {
    const u = pseudo(seed * 31 + i), v = pseudo(seed * 17 + i * 3), w = pseudo(seed * 7 + i * 5)
    return { p: new Vector3((u - 0.5) * r * 1.3, (v - 0.5) * r * 1.1, (w - 0.5) * r * 1.1), s: r * (0.42 + 0.25 * pseudo(seed + i * 11)) }
  }), [n, r, seed])
  useFrame(({ clock }) => {
    if (!g.current) return
    const t = clock.elapsedTime
    g.current.children.forEach((m, i) => {
      const b = boules[i]
      m.position.set(b.p.x + 0.06 * Math.sin(t * 3.1 + i), b.p.y + 0.06 * Math.cos(t * 2.7 + i * 2), b.p.z + 0.05 * Math.sin(t * 3.7 + i * 3))
    })
  })
  return (
    <group ref={(x) => { g.current = x; if (refExt) refExt.current = x }}>
      {boules.map((b, i) => <mesh key={i} geometry={geo} material={mat} position={b.p} scale={b.s} castShadow />)}
    </group>
  )
}


/** Un fragment d'Okazaki : la matrice (grise) et le brin neuf qui s'allonge ; amorce d'ARN rouge au début. */
function Fragment({ L, idx, etat }: { L: number; idx: number; etat: React.MutableRefObject<{ frac: number[]; soude: boolean[] }> }) {
  const N = Math.ceil(L / 0.15)
  const n = Math.floor(L / BP)
  const { gMat, gNeuf } = useMemo(() => {
    const p1: Vector3[] = [], p2: Vector3[] = []
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * L, a = (x / PAS) * Math.PI * 2
      p1.push(new Vector3(x, R * Math.cos(a), R * Math.sin(a)))
      p2.push(new Vector3(x, R * Math.cos(a + 2.4), R * Math.sin(a + 2.4)))
    }
    return { gMat: new TubeGeometry(new CatmullRomCurve3(p1), N, 0.22, 6, false), gNeuf: new TubeGeometry(new CatmullRomCurve3(p2), N, 0.22, 6, false) }
  }, [L, N])
  const mMat = useMemo(() => materiau('#5C6B7A'), [])
  const mNeuf = useMemo(() => materiau('#6E9A4E'), [])
  const geoB = useMemo(() => new CylinderGeometry(0.11, 0.11, 1, 5), [])
  const barreaux = useRef<InstancedMesh>(null)
  const amorce = Math.min(n, 6)
  useMemo(() => undefined, [])
  const remplir = (im: InstancedMesh | null) => {
    barreaux.current = im
    if (!im || im.userData.ok) return
    const o = new Object3D(), col = new Color()
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * BP, a = (x / PAS) * Math.PI * 2
      const q1 = new Vector3(x, R * Math.cos(a), R * Math.sin(a)), q2 = new Vector3(x, R * Math.cos(a + 2.4), R * Math.sin(a + 2.4))
      o.position.copy(q1.clone().add(q2).multiplyScalar(0.5)); o.lookAt(q2); o.rotateX(Math.PI / 2); o.scale.set(1, q1.distanceTo(q2), 1); o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
      col.set(COUL[BASES[Math.floor(pseudo(i * 3 + idx * 50) * 4)]]); im.setColorAt(i, col)
    }
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    im.userData.ok = true
  }
  const amorceRef = useRef<Mesh>(null)
  useFrame(() => {
    const f = etat.current.frac[idx] ?? 1
    const idxCount = gNeuf.index ? gNeuf.index.count : 0
    // le brin neuf pousse de l'amorce (côté fourche, x = L) vers le fragment précédent (x = 0)
    const total = Math.floor((idxCount / 6) * f) * 6
    gNeuf.setDrawRange(Math.max(0, idxCount - total), total)
    if (barreaux.current) barreaux.current.count = n
    if (amorceRef.current) amorceRef.current.visible = !etat.current.soude[idx]
  })
  return (
    <group>
      <mesh geometry={gMat} material={mMat} />
      <mesh geometry={gNeuf} material={mNeuf} />
      <instancedMesh ref={remplir} args={[geoB, undefined, n]}><meshStandardMaterial roughness={0.5} /></instancedMesh>
      <mesh ref={amorceRef} position={[L - amorce * BP / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.25, 1.25, amorce * BP, 12]} /><meshPhysicalMaterial color="#C8453A" transparent opacity={0.55} roughness={0.4} />
      </mesh>
    </group>
  )
}

export function Etiquette({ position, children, actif }: { position: [number, number, number]; children: string; actif: boolean }) {
  if (useContext(SansEtiquettes)) return null
  return (
    <Html position={position} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div style={{
        whiteSpace: 'nowrap', font: `${actif ? 600 : 500} 11.5px Archivo, system-ui, sans-serif`, padding: '2px 6px', borderRadius: 2,
        background: actif ? '#D4542A' : 'rgba(251,250,247,0.92)', color: actif ? '#FBFAF7' : '#151A1A', border: '1px solid rgba(21,26,26,0.2)',
      }}>{children}</div>
    </Html>
  )
}

/** La scène : à ne rendre qu'une fois ; l'animation lit horlogeFourche dans useFrame. */
export const Fourche3D = memo(function Fourche3D({ etape, bacterie }: { etape: number; bacterie: boolean }) {
  const parent = useRef<Group>(null)
  const avance = useRef<Group>(null)
  const retarde = useRef<Group>(null)
  const fragments = useRef<Group>(null)
  const nucleotides = useRef<InstancedMesh>(null)
  const ligase = useRef<Mesh>(null)
  const polD = useRef<Group | null>(null)
  const ss = useRef<Mesh>(null)
  const etatFrag = useRef({ frac: [0, 1, 1, 1], soude: [false, false, true, true] })
  const prim = useRef<Group | null>(null)

  // les bras de la fourche : directions des deux brins fils
  const DIR_AV = useMemo(() => new Vector3(-1, 0.55, 0).normalize(), [])
  const DIR_RE = useMemo(() => new Vector3(-1, -0.55, 0).normalize(), [])
  const N_NUC = 140
  const nucGeo = useMemo(() => new SphereGeometry(0.28, 8, 6), [])
  const nucPos = useMemo(() => Array.from({ length: N_NUC }, (_, i) => new Vector3((pseudo(i) - 0.5) * 70, (pseudo(i * 3) - 0.5) * 44, (pseudo(i * 7) - 0.5) * 24)), [])
  const ssMat = useMemo(() => materiau('#9DB4CF'), [])
  const rpaGeo = useMemo(() => new SphereGeometry(0.75, 12, 8), [])
  const rpaMat = useMemo(() => materiau('#B9A2D9'), [])

  useFrame(() => {
    const { t } = horlogeFourche
    const d = t * V
    // l'hélice parentale avance vers la fourche et tourne (déroulement) ; boucle sans couture d'un tour à l'autre
    if (parent.current) {
      const m = d % PAS
      // translater une hélice d'un tour revient à la faire tourner : on la voit visser et se dérouler
      parent.current.position.x = 1.2 - m
    }
    // les deux bras s'éloignent de la fourche à la même vitesse
    if (avance.current) { const m = d % PAS; avance.current.position.set(2 + m, 0, 0) }
    // le brin retardé : fragments d'Okazaki, nés près de la fourche, allongés vers le fragment précédent
    const Lf = bacterie ? 16 : 7     // longueur d'un fragment dans la scène (les bactériens sont bien plus longs)
    const Tf = Lf / V                // un fragment par Lf parcourus
    const age = t % Tf
    const g = fragments.current
    if (g) {
      g.children.forEach((child, k) => {
        // k = 0 : le fragment en cours ; k > 0 : les précédents, déjà soudés
        const debut = 3 + V * age + k * Lf
        child.position.copy(DIR_RE.clone().multiplyScalar(debut + Lf)).add(new Vector3(0, -1.6, 0))
        child.visible = debut < 40
      })
      etatFrag.current.frac = [Math.min(1, age / (Tf * 0.8)), 1, 1, 1, 1, 1]
      etatFrag.current.soude = [false, age / Tf < 0.9, true, true, true, true]
    }
    if (ss.current) {
      const p = 3 + V * age
      ss.current.position.copy(DIR_RE.clone().multiplyScalar(p / 2 + 0.6)).add(new Vector3(0, -1.6, 0))
      ss.current.scale.set(1, Math.max(0.5, p - 1.2), 1)
    }
    if (polD.current) {
      const bout = 3 + V * age + Lf * Math.min(1, age / (Tf * 0.8))
      polD.current.position.copy(DIR_RE.clone().multiplyScalar(bout)).add(new Vector3(0, -1.6, 0))
    }
    if (prim.current) {
      const p = 3 + V * Math.min(age, 0.6)
      prim.current.position.copy(DIR_RE.clone().multiplyScalar(p)).add(new Vector3(0, -4.2, 0))
    }
    if (ligase.current) {
      // la ligase scintille à la jonction quand le fragment rejoint le précédent
      const j = age / Tf
      ligase.current.visible = j > 0.8
      ligase.current.position.copy(DIR_RE.clone().multiplyScalar(3 + V * age + Lf)).add(new Vector3(0, -1.6, 0))
      ligase.current.scale.setScalar(1 + 0.3 * Math.sin(t * 12))
    }
    // les nucléotides libres : agitation brownienne
    const im = nucleotides.current
    if (im) {
      const o = new Object3D()
      for (let i = 0; i < N_NUC; i++) {
        const p = nucPos[i]
        p.x += (pseudo(i + Math.floor(t * 30)) - 0.5) * 0.35
        p.y += (pseudo(i * 2 + Math.floor(t * 30)) - 0.5) * 0.35
        p.z += (pseudo(i * 5 + Math.floor(t * 30)) - 0.5) * 0.35
        if (Math.abs(p.x) > 36 || Math.abs(p.y) > 24 || Math.abs(p.z) > 14) p.multiplyScalar(0.6)
        o.position.copy(p); o.updateMatrix(); im.setMatrixAt(i, o.matrix)
      }
      im.instanceMatrix.needsUpdate = true
    }
  })

  const actif = (k: number) => etape === k
  const posLagging = (k: number) => DIR_RE.clone().multiplyScalar(k).add(new Vector3(0, -1.6, 0))
  return (
    <group scale={0.16} position={[0.4, 0.2, 0]}>
      {/* hélice parentale, à droite */}
      <group ref={parent}><DoubleBrin L={30} c1="#2F3B4A" c2="#5C6B7A" /></group>
      {/* hélicase CMG : un anneau autour du brin matrice du brin avancé */}
      <group position={[0, 0.6, 0]} scale={actif(0) ? 1.12 : 1}>
        {Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2
          return <mesh key={i} position={[0, 2.4 * Math.cos(a), 2.4 * Math.sin(a)]} scale={1.25}>
            <sphereGeometry args={[1, 18, 12]} /><meshPhysicalMaterial color={actif(0) ? '#E0703A' : '#C98A5A'} roughness={0.5} clearcoat={0.4} />
          </mesh>
        })}
        <group position={[-1.4, 3.6, 0]}><Proteine c="#B88A5E" n={6} r={2} seed={3} /></group>
        <Etiquette position={[0, 6, 0]} actif={actif(0)}>{bacterie ? 'Hélicase DnaB' : 'Hélicase CMG'}</Etiquette>
      </group>
      {/* brin avancé : duplex neuf, continu */}
      <group rotation={[0, 0, Math.atan2(DIR_AV.y, DIR_AV.x)]}>
        <group ref={avance}><DoubleBrin L={34} c1="#2F3B4A" c2="#D4542A" phase={0.6} /></group>
      </group>
      <group position={DIR_AV.clone().multiplyScalar(4).add(new Vector3(0, 2.6, 0)).toArray()} scale={actif(2) ? 1.15 : 1}>
        <Proteine c={actif(2) ? '#3E8F84' : '#5FA79A'} n={11} r={3.2} seed={5} />
        <Etiquette position={[0, 4.6, 0]} actif={actif(2)}>{bacterie ? 'ADN polymérase III' : 'ADN polymérase ε'}</Etiquette>
      </group>
      {/* brin retardé : simple brin couvert de RPA, près de la fourche */}
      <group ref={retarde}>
        {[1, 2, 3].map((k) => (
          <mesh key={k} geometry={rpaGeo} material={rpaMat} position={DIR_RE.clone().multiplyScalar(k * 1.1).add(new Vector3(0, -0.4 - k * 0.2, 0.3)).toArray()} scale={actif(1) ? 1.4 : 1} />
        ))}
        <Etiquette position={DIR_RE.clone().multiplyScalar(2).add(new Vector3(0, 1.2, 0)).toArray() as [number, number, number]} actif={actif(1)}>{bacterie ? 'SSB' : 'RPA'}</Etiquette>
      </group>
      {/* fragments d'Okazaki : celui en cours et les précédents, orientés le long du bras, la fourche du côté x = L */}
      <group ref={fragments}>
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <group key={k + (bacterie ? 'b' : 'e')}>
            <group rotation={[0, 0, Math.atan2(DIR_RE.y, DIR_RE.x) + Math.PI]}>
              <Fragment L={bacterie ? 16 : 7} idx={k} etat={etatFrag} />
            </group>
          </group>
        ))}
      </group>
      <mesh ref={ss} material={ssMat} rotation={[0, 0, Math.atan2(DIR_RE.y, DIR_RE.x) + Math.PI / 2]}>
        <cylinderGeometry args={[0.24, 0.24, 1, 6]} />
      </mesh>
      <group ref={(x) => { prim.current = x }} scale={actif(3) ? 1.15 : 1}>
        <Proteine c={actif(3) ? '#C8453A' : '#D9878A'} n={7} r={2.2} seed={9} />
        <Etiquette position={[7, -2.5, 0]} actif={actif(3)}>{bacterie ? 'Primase DnaG' : 'Primase (Pol α)'}</Etiquette>
      </group>
      <group ref={(x) => { polD.current = x }} scale={actif(4) ? 1.15 : 1}>
        <Proteine c={actif(4) ? '#7B5EA7' : '#9C86C2'} n={10} r={2.8} seed={13} />
        <Etiquette position={[0, -4.2, 0]} actif={actif(4)}>{bacterie ? 'ADN polymérase III' : 'ADN polymérase δ'}</Etiquette>
      </group>
      <mesh ref={ligase}>
        <sphereGeometry args={[1.4, 16, 12]} /><meshPhysicalMaterial color="#E2B23A" emissive="#E2B23A" emissiveIntensity={0.4} roughness={0.4} />
      </mesh>
      {etape === 5 && <Etiquette position={posLagging(14).add(new Vector3(0, -4, 0)).toArray() as [number, number, number]} actif>{bacterie ? 'Pol I + ligase : soudure' : 'Ligase : soudure'}</Etiquette>}
      <instancedMesh ref={nucleotides} args={[nucGeo, undefined, N_NUC]}>
        <meshStandardMaterial color="#C9A227" roughness={0.6} transparent opacity={0.75} />
      </instancedMesh>
      <Etiquette position={[16, 4, 0]} actif={false}>ADN parental</Etiquette>
      <Etiquette position={DIR_AV.clone().multiplyScalar(26).add(new Vector3(0, 4, 0)).toArray() as [number, number, number]} actif={actif(2)}>brin avancé · continu</Etiquette>
      <Etiquette position={DIR_RE.clone().multiplyScalar(26).add(new Vector3(0, -6, 0)).toArray() as [number, number, number]} actif={actif(4) || actif(5)}>brin retardé · fragments d’Okazaki</Etiquette>
    </group>
  )
})
