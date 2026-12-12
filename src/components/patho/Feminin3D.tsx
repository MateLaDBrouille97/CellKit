import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  CatmullRomCurve3, DoubleSide, Group, InstancedMesh, LatheGeometry, Mesh, MeshStandardMaterial, Object3D, Vector2, Vector3,
} from 'three'
import type { Pilote } from './PathoScene'

/*
 * L'appareil génital féminin, pour les pathologies de l'utérus, des trompes et de l'ovaire.
 * À gauche l'organe entier (utérus ouvert en coupe frontale, trompes, ovaires, ligaments utéro-sacrés),
 * à droite le tissu au même moment. Le curseur s va de 0 à 4 (repères régulièrement espacés).
 */

export type VarianteFeminin = 'endometriose' | 'fibrome' | 'adenomyose' | 'sopk' | 'sereux'

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const cache = (o: Object3D) => { o.position.set(0, -50, 0); o.scale.setScalar(0.0001); o.updateMatrix() }

/** Profil de l'utérus (rayon, hauteur) : fond arrondi, corps, isthme, col. */
const PROFIL_UTERUS = [
  [0.0, 0.78], [0.28, 0.76], [0.48, 0.66], [0.58, 0.45], [0.56, 0.18], [0.46, -0.12], [0.3, -0.38], [0.22, -0.52], [0.21, -0.8], [0.16, -0.92], [0.0, -0.94],
]
/** La cavité : un triangle aplati, sommets aux deux cornes et à l'orifice interne du col. */
const PROFIL_CAVITE = [[0.0, 0.5], [0.3, 0.48], [0.28, 0.3], [0.17, 0.0], [0.07, -0.34], [0.05, -0.86], [0.0, -0.88]]

function lathe(p: number[][], k = 1) { return new LatheGeometry(p.map(([r, y]) => new Vector2(r * k, y)), 48) }

/* ================================================================ organe */

export function AppareilFeminin({ v, variante }: { v: Pilote; variante: VarianteFeminin }) {
  const uterus = useRef<Group>(null)
  const myo = useRef<Mesh>(null)
  const ovG = useRef<Group>(null)
  const ovD = useRef<Group>(null)
  const endometriome = useRef<Mesh>(null)
  const taches = useRef<InstancedMesh>(null)
  const nodules = useRef<Group>(null)
  const follG = useRef<InstancedMesh>(null)
  const follD = useRef<InstancedMesh>(null)
  const dominant = useRef<Mesh>(null)
  const masse = useRef<Mesh>(null)
  const stic = useRef<Mesh>(null)
  const adhe = useRef<Group>(null)
  const o = useMemo(() => new Object3D(), [])
  const geoU = useMemo(() => lathe(PROFIL_UTERUS), [])
  const geoC = useMemo(() => lathe(PROFIL_CAVITE), [])
  const trompes = useMemo(() => [-1, 1].map((c) => new CatmullRomCurve3([
    new Vector3(0.5 * c, 0.6, 0), new Vector3(0.85 * c, 0.72, 0.02), new Vector3(1.25 * c, 0.62, 0.05),
    new Vector3(1.5 * c, 0.3, 0.1), new Vector3(1.42 * c, 0.02, 0.18),
  ])), [])
  // points de la surface où se posent les foyers d'endométriose : séreuse de l'utérus (face postérieure),
  // ligaments utéro-sacrés, surface des ovaires, cul-de-sac de Douglas
  const sites = useMemo(() => Array.from({ length: 34 }, (_, i) => {
    const k = hasard(i, 7)
    if (k < 0.35) { const a = Math.PI + (hasard(i, 1) - 0.5) * 2.2, y = -0.3 + hasard(i, 2) * 0.8; const r = 0.5 * (1 - Math.max(0, (y - 0.3)) * 0.6) + 0.02; return new Vector3(Math.sin(a) * r, y, Math.cos(a) * r) }
    if (k < 0.6) { const c = hasard(i, 3) < 0.5 ? -1 : 1, u = hasard(i, 4); return new Vector3(c * (0.18 + 0.3 * u), -0.5 - 0.15 * u, -0.25 - 0.45 * u) }
    if (k < 0.8) { const c = hasard(i, 3) < 0.5 ? -1 : 1, a = hasard(i, 5) * Math.PI * 2; return new Vector3(c * 1.05 + Math.cos(a) * 0.3, Math.sin(a) * 0.19, -0.1 + Math.sin(a * 2) * 0.05) }
    if (k < 0.9) return new Vector3((hasard(i, 6) - 0.5) * 0.8, -0.78 + hasard(i, 8) * 0.1, -0.62 - hasard(i, 9) * 0.15)
    // cul-de-sac vésico-utérin, en avant
    const a = (hasard(i, 1) - 0.5) * 1.6, y = -0.35 + hasard(i, 2) * 0.35; return new Vector3(Math.sin(a) * 0.52, y, Math.cos(a) * 0.5)
  }), [])
  const nFoll = 22
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const regles = 0.5 + 0.5 * Math.sin(t * 0.9) // le cycle, très accéléré : les foyers saignent avec l'endomètre
    // adénomyose : utérus globuleux, paroi épaissie, un peu asymétrique (paroi postérieure)
    if (uterus.current) {
      const g = variante === 'adenomyose' ? lisse(0.5, 4, s) : 0
      const f = variante === 'fibrome' ? lisse(1, 4, s) * 0.12 : 0
      uterus.current.scale.set(1 + 0.25 * g + f, 1 + 0.12 * g + f, 1 + 0.35 * g + f)
    }
    if (myo.current) (myo.current.material as MeshStandardMaterial).color.set(variante === 'adenomyose' && s > 1.2 ? '#C98A84' : '#D9A096')
    // foyers d'endométriose : rouges (récents, saignent), noirs (hémosidérine), blancs (fibreux)
    if (taches.current) {
      const n = variante === 'endometriose' ? Math.round(34 * lisse(0.6, 2.4, s)) : 0
      for (let i = 0; i < 34; i++) {
        if (i >= n) { cache(o); taches.current.setMatrixAt(i, o.matrix); continue }
        o.position.copy(sites[i]); o.scale.setScalar(0.045 + 0.035 * hasard(i, 10) + (hasard(i, 11) < 0.5 ? 0.015 * regles : 0)); o.updateMatrix()
        taches.current.setMatrixAt(i, o.matrix)
      }
      taches.current.instanceMatrix.needsUpdate = true
    }
    if (endometriome.current) { const u = variante === 'endometriose' ? lisse(1.6, 2.8, s) : 0; endometriome.current.visible = u > 0.01; endometriome.current.scale.setScalar(0.05 + 0.2 * u) }
    if (adhe.current) { const u = variante === 'endometriose' ? lisse(2.8, 3.8, s) : 0; adhe.current.visible = u > 0.01; adhe.current.scale.setScalar(Math.max(0.001, u)) }
    // fibromes (classification FIGO) : intramural (3-4), sous-muqueux (0-2), sous-séreux (5-7, ici pédiculé)
    nodules.current?.children.forEach((c, i) => {
      const seuil = [0.4, 1.8, 2.2, 3][i] ?? 9
      const u = variante === 'fibrome' ? lisse(seuil, seuil + 1.4, s) : variante === 'adenomyose' ? 0 : 0
      c.visible = u > 0.01; c.scale.setScalar(0.02 + [0.2, 0.16, 0.18, 0.11][i] * u)
    })
    // ovaires : follicules. SOPK : couronne de nombreux petits follicules (≥ 20 par ovaire à l'échographie), stroma épais, pas de dominant
    const sopk = variante === 'sopk' ? lisse(1.2, 3.6, s) : 0
    ;[ovG.current, ovD.current].forEach((g) => { if (g) g.scale.setScalar(1 + 0.45 * sopk) })
    ;[follG.current, follD.current].forEach((m, side) => {
      if (!m) return
      const n = 4 + Math.round(18 * sopk)
      for (let i = 0; i < nFoll; i++) {
        if (i >= n) { cache(o); m.setMatrixAt(i, o.matrix); continue }
        const a = (i / Math.max(1, n)) * Math.PI * 2 + side
        const pr = 0.24 + 0.04 * sopk
        o.position.set(Math.cos(a) * pr, Math.sin(a) * 0.12, Math.sin(a) * 0.1 + 0.06)
        o.scale.setScalar(0.035 + 0.006 * hasard(i, side)); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
      }
      m.instanceMatrix.needsUpdate = true
    })
    if (dominant.current) {
      // cycle normal : un follicule dominant grossit puis ovule ; SOPK : il n'apparaît plus
      const u = variante === 'sopk' ? 1 - lisse(0.6, 1.6, s) : 1
      dominant.current.visible = u > 0.02
      dominant.current.scale.setScalar(0.1 * u * (0.7 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.6))))
    }
    // carcinome séreux de haut grade : lésion précurseur (STIC) dans la frange de la trompe, puis l'ovaire, puis le péritoine
    if (stic.current) { const u = variante === 'sereux' ? lisse(0.5, 1.5, s) : 0; stic.current.visible = u > 0.01; stic.current.scale.setScalar(0.03 + 0.05 * u); (stic.current.material as MeshStandardMaterial).emissiveIntensity = 0.3 + 0.3 * Math.sin(t * 3) }
    if (masse.current) { const u = variante === 'sereux' ? lisse(1.6, 2.8, s) : 0; masse.current.visible = u > 0.01; masse.current.scale.set(0.05 + 0.42 * u, 0.05 + 0.34 * u, 0.05 + 0.34 * u) }
  })
  const implants = useMemo(() => Array.from({ length: 26 }, (_, i) => new Vector3((hasard(i, 1) - 0.5) * 3, -1.05 + hasard(i, 2) * 0.35, (hasard(i, 3) - 0.5) * 1.4)), [])
  const implRef = useRef<Group>(null)
  useFrame(() => {
    const s = v.current
    implRef.current?.children.forEach((c, i) => { const u = variante === 'sereux' ? lisse(2.7 + hasard(i) * 0.8, 3.9, s) : 0; c.visible = u > 0.01; c.scale.setScalar(0.03 + 0.06 * u) })
  })
  return (
    <group rotation={[0.3, -0.18, 0]} scale={1.08} position={[0.3, -0.1, 0]}>
      <group ref={uterus}>
        {/* myomètre : on ne garde que la moitié arrière pour voir la cavité (coupe frontale) */}
        <mesh ref={myo} geometry={geoU}><meshStandardMaterial color="#D9A096" roughness={0.55} transparent opacity={0.42} depthWrite={false} side={DoubleSide} /></mesh>
        {/* l'endomètre tapisse la cavité */}
        <mesh geometry={geoC} scale={[1, 1, 0.22]}><meshStandardMaterial color="#B8465C" roughness={0.6} /></mesh>
        <group ref={nodules}>
          <mesh position={[0.36, 0.25, 0.05]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#EEDCD0" roughness={0.5} /></mesh>
          <mesh position={[0.05, 0.12, 0.02]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#EEDCD0" roughness={0.5} /></mesh>
          <mesh position={[-0.42, 0.3, 0.05]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#EEDCD0" roughness={0.5} /></mesh>
          <mesh position={[0.15, 0.95, 0.05]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#EEDCD0" roughness={0.5} /></mesh>
        </group>
        {variante === 'adenomyose' && <Ilots v={v} />}
      </group>
      {/* trompes et franges */}
      {trompes.map((c, i) => (
        <group key={i}>
          <mesh><tubeGeometry args={[c, 40, 0.045, 10, false]} /><meshStandardMaterial color="#E3A8A0" roughness={0.55} /></mesh>
          {Array.from({ length: 7 }).map((_, k) => {
            const e = c.getPoint(1), a = (k / 7) * Math.PI * 2
            return <mesh key={k} position={[e.x + Math.cos(a) * 0.06, e.y - 0.05, e.z + Math.sin(a) * 0.06]} rotation={[Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6 + Math.PI]}><coneGeometry args={[0.02, 0.12, 6]} /><meshStandardMaterial color="#E6A6A0" /></mesh>
          })}
        </group>
      ))}
      {/* ligaments utéro-sacrés, vers l'arrière */}
      {[-1, 1].map((c) => (
        <mesh key={c} position={[c * 0.32, -0.58, -0.45]} rotation={[1.1, 0, c * -0.35]}><cylinderGeometry args={[0.03, 0.03, 0.9, 8]} /><meshStandardMaterial color="#E7C9BC" /></mesh>
      ))}
      {/* ovaires */}
      {[-1, 1].map((c) => (
        <group key={c} ref={c < 0 ? ovG : ovD} position={[c * 1.05, 0, -0.08]}>
          <mesh scale={[0.32, 0.2, 0.18]}><sphereGeometry args={[1, 28, 18]} /><meshStandardMaterial color={variante === 'sopk' ? '#E9D2C4' : '#EFDCCD'} roughness={0.65} transparent opacity={0.8} /></mesh>
          <instancedMesh frustumCulled={false} ref={c < 0 ? follG : follD} args={[undefined, undefined, nFoll]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#F6EBC4" roughness={0.3} transparent opacity={0.85} /></instancedMesh>
          {c > 0 && <mesh ref={dominant} position={[0.08, 0.05, 0.12]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#F7EDC6" roughness={0.25} transparent opacity={0.9} /></mesh>}
          {c < 0 && <mesh ref={endometriome} position={[-0.05, 0.02, 0.05]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#5A2A1E" roughness={0.35} /></mesh>}
          {c > 0 && <mesh ref={masse} position={[0.05, -0.02, 0.02]}><icosahedronGeometry args={[1, 2]} /><meshStandardMaterial color="#E3CFB0" roughness={0.8} flatShading /></mesh>}
        </group>
      ))}
      <mesh ref={stic} position={[1.42, 0.0, 0.2]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#C0392B" emissive="#C0392B" emissiveIntensity={0.4} /></mesh>
      <instancedMesh frustumCulled={false} ref={taches} args={[undefined, undefined, 34]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#5B1E24" roughness={0.5} />
      </instancedMesh>
      {/* adhérences : brides fibreuses entre l'ovaire, la trompe et la face postérieure de l'utérus */}
      <group ref={adhe}>
        {[[-0.85, 0.1, -0.2, 0.9], [-0.6, -0.25, -0.35, 1.3], [0.5, -0.5, -0.55, 0.4]].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]} rotation={[0, 0, r]}><cylinderGeometry args={[0.018, 0.018, 0.55, 6]} /><meshStandardMaterial color="#F0E4DA" /></mesh>
        ))}
        <mesh position={[0, -0.72, -0.6]} scale={[0.22, 0.14, 0.14]}><icosahedronGeometry args={[1, 2]} /><meshStandardMaterial color="#6D3A35" roughness={0.8} flatShading /></mesh>
      </group>
      <group ref={implRef}>
        {implants.map((p, i) => <mesh key={i} position={p}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#E1CBA8" flatShading /></mesh>)}
      </group>
    </group>
  )
}

/** Adénomyose : des îlots d'endomètre (glandes et stroma) au cœur du myomètre. */
function Ilots({ v }: { v: Pilote }) {
  const m = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const pts = useMemo(() => Array.from({ length: 40 }, (_, i) => {
    const y = -0.2 + hasard(i, 1) * 0.8, a = hasard(i, 2) * Math.PI * 2, r = 0.4 + hasard(i, 3) * 0.12
    return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r * (hasard(i, 4) < 0.6 ? -1 : 1))
  }), [])
  useFrame(({ clock }) => {
    if (!m.current) return
    const s = v.current, n = Math.round(40 * lisse(0.6, 3.2, s))
    for (let i = 0; i < 40; i++) {
      if (i >= n) { cache(o); m.current.setMatrixAt(i, o.matrix); continue }
      o.position.copy(pts[i]); o.scale.setScalar(0.04 + 0.02 * hasard(i, 5) + 0.008 * Math.sin(clock.elapsedTime * 0.9 + i)); o.updateMatrix()
      m.current.setMatrixAt(i, o.matrix)
    }
    m.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh frustumCulled={false} ref={m} args={[undefined, undefined, 40]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#7A2333" roughness={0.4} /></instancedMesh>
}

/* ================================================================ tissus */

/** Cellules fusiformes (muscle lisse) : orientées selon un champ donné par la variante. */
function Fusiformes({ v, mode }: { v: Pilote; mode: 'fibrome' | 'adenomyose' }) {
  const m = useRef<InstancedMesh>(null)
  const coll = useRef<InstancedMesh>(null)
  const N = 220
  const o = useMemo(() => new Object3D(), [])
  const base = useMemo(() => Array.from({ length: N }, (_, i) => ({ x: (hasard(i, 1) - 0.5) * 2.8, y: (hasard(i, 2) - 0.5) * 2, z: (hasard(i, 3) - 0.5) * 0.5, a: (Math.floor(hasard(i, 4) * 3) - 1) * 0.9 })), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const R = mode === 'fibrome' ? 0.15 + 0.7 * lisse(0.3, 3.6, s) : 0
    for (let i = 0; i < N; i++) {
      const b = base[i]
      let x = b.x, y = b.y, a = b.a, sc = 1
      if (mode === 'fibrome') {
        const d = Math.hypot(x, y)
        if (d < R) { a = Math.atan2(y, x) + Math.PI / 2 + Math.sin(d * 9) * 0.3; sc = 1.05 } // tourbillon
        else if (d < R + 0.35) { const k = R + 0.12 + (d - R) * 0.4; x = x / d * k; y = y / d * k; a = Math.atan2(y, x) + Math.PI / 2 } // refoulées en pseudo-capsule
      } else {
        // adénomyose : le muscle autour des îlots s'hypertrophie
        sc = 1 + 0.35 * lisse(1.5, 4, s) * (y < 0.4 ? 1 : 0)
        if (y > 0.55) { cache(o); m.current?.setMatrixAt(i, o.matrix); continue } // en haut, l'endomètre
      }
      o.position.set(x, y, b.z); o.rotation.set(0, 0, a); o.scale.set(0.16 * sc, 0.028 * sc, 0.03 * sc); o.updateMatrix()
      m.current?.setMatrixAt(i, o.matrix)
      void t
    }
    if (m.current) m.current.instanceMatrix.needsUpdate = true
    // le fibrome est riche en matrice extracellulaire (collagène désorganisé)
    for (let i = 0; i < 80; i++) {
      if (!coll.current) break
      const u = mode === 'fibrome' ? lisse(1.5, 3.8, s) : 0
      if (hasard(i, 9) > u) { cache(o); coll.current.setMatrixAt(i, o.matrix); continue }
      const a = hasard(i, 1) * Math.PI * 2, r = Math.sqrt(hasard(i, 2)) * R
      o.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.15); o.rotation.set(0, 0, hasard(i, 3) * 3); o.scale.set(0.12, 0.008, 0.008); o.updateMatrix()
      coll.current.setMatrixAt(i, o.matrix)
    }
    if (coll.current) coll.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <instancedMesh frustumCulled={false} ref={m} args={[undefined, undefined, N]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color="#D58F84" roughness={0.5} /></instancedMesh>
      <instancedMesh frustumCulled={false} ref={coll} args={[undefined, undefined, 80]}><cylinderGeometry args={[1, 1, 1, 5]} /><meshStandardMaterial color="#AFC6DA" /></instancedMesh>
      {mode === 'adenomyose' && <Glandes v={v} />}
    </group>
  )
}

/** Glandes endométriales : en haut l'endomètre normal ; avec l'adénomyose, des îlots descendent dans le muscle. */
function Glandes({ v }: { v: Pilote }) {
  const g = useRef<Group>(null)
  const pos = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ x: -1.2 + (i % 6) * 0.48 + (hasard(i) - 0.5) * 0.1, prof: i < 6 ? 0 : 0.5 + hasard(i, 2) * 1.0 })), [])
  useFrame(() => {
    const s = v.current
    g.current?.children.forEach((c, i) => {
      const p = pos[i]
      const u = i < 6 ? 1 : lisse(0.6 + hasard(i) * 1.2, 2.6 + hasard(i), s)
      c.visible = u > 0.02
      c.position.set(p.x, 0.75 - p.prof * u, 0)
    })
  })
  return (
    <group>
      <mesh position={[0, 0.8, -0.05]}><boxGeometry args={[2.9, 0.42, 0.4]} /><meshStandardMaterial color="#E7B7BE" roughness={0.7} transparent opacity={0.6} /></mesh>
      <group ref={g}>
        {pos.map((_, i) => (
          <group key={i}>
            {/* stroma endométrial autour de la glande */}
            <mesh scale={[0.17, 0.2, 0.17]}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#C9708A" transparent opacity={0.45} depthWrite={false} /></mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.08, 0.03, 8, 18]} /><meshStandardMaterial color="#9E3550" /></mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/** Endométriose : un foyer sur le péritoine, en coupe. */
function FoyerPeritoneal({ v }: { v: Pilote }) {
  const hem = useRef<InstancedMesh>(null)
  const macro = useRef<InstancedMesh>(null)
  const nerfs = useRef<Group>(null)
  const foyer = useRef<Group>(null)
  const o = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const regles = Math.max(0, Math.sin(t * 0.9)) // le foyer saigne au moment des règles
    const u = lisse(0.5, 1.6, s)
    if (foyer.current) { foyer.current.visible = u > 0.02; foyer.current.scale.setScalar(0.3 + 0.7 * u) }
    for (let i = 0; i < 60; i++) {
      if (!hem.current) break
      if (u < 0.05 || hasard(i, 4) > regles) { cache(o); hem.current.setMatrixAt(i, o.matrix); continue }
      const a = hasard(i, 1) * Math.PI * 2, r = 0.15 + hasard(i, 2) * 0.45 * u
      o.position.set(Math.cos(a) * r, -0.1 + Math.sin(a) * r * 0.6, 0.12); o.rotation.set(1.2, 0, 0); o.scale.set(0.04, 0.012, 0.04); o.updateMatrix()
      hem.current.setMatrixAt(i, o.matrix)
    }
    if (hem.current) hem.current.instanceMatrix.needsUpdate = true
    // macrophages chargés d'hémosidérine : ils s'accumulent cycle après cycle (taches brunes, puis noires)
    const nm = Math.round(30 * lisse(1.3, 3.2, s))
    for (let i = 0; i < 30; i++) {
      if (!macro.current) break
      if (i >= nm) { cache(o); macro.current.setMatrixAt(i, o.matrix); continue }
      const a = hasard(i, 5) * Math.PI * 2, r = 0.55 + hasard(i, 6) * 0.35
      o.position.set(Math.cos(a) * r, -0.15 + Math.sin(a) * r * 0.55, 0.05); o.rotation.set(0, 0, 0); o.scale.setScalar(0.06); o.updateMatrix()
      macro.current.setMatrixAt(i, o.matrix)
    }
    if (macro.current) macro.current.instanceMatrix.needsUpdate = true
    // fibres nerveuses qui poussent vers le foyer (NGF), et fibrose : la douleur chronique
    nerfs.current?.children.forEach((c) => { const w = lisse(2.4, 3.8, s); c.visible = w > 0.02; c.scale.set(1, w, 1) })
  })
  return (
    <group>
      {/* mésothélium : une seule couche de cellules plates à la surface du péritoine */}
      {Array.from({ length: 14 }).map((_, i) => <mesh key={i} position={[-1.3 + i * 0.2, 0.62, 0]} scale={[0.1, 0.025, 0.1]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color="#EFE3D8" /></mesh>)}
      <mesh position={[0, -0.2, -0.2]}><boxGeometry args={[2.9, 1.6, 0.25]} /><meshStandardMaterial color="#F3E6CC" roughness={0.9} transparent opacity={0.55} /></mesh>
      <group ref={foyer} position={[0, -0.1, 0]}>
        {/* stroma de type endométrial (CD10+) */}
        <mesh scale={[0.7, 0.45, 0.2]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#D87C93" transparent opacity={0.5} depthWrite={false} /></mesh>
        {/* glandes : épithélium cylindrique autour d'une lumière */}
        {[[-0.25, 0.05], [0.25, -0.05], [0, -0.2]].map(([x, y], i) => (
          <group key={i} position={[x, y, 0.08]}>
            {Array.from({ length: 12 }).map((_, k) => { const a = (k / 12) * Math.PI * 2; return <mesh key={k} position={[Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0]} rotation={[0, 0, a]} scale={[0.04, 0.018, 0.03]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#A63A57" /></mesh> })}
          </group>
        ))}
      </group>
      <instancedMesh frustumCulled={false} ref={hem} args={[undefined, undefined, 60]}><cylinderGeometry args={[1, 1, 1, 12]} /><meshStandardMaterial color="#C0392B" /></instancedMesh>
      <instancedMesh frustumCulled={false} ref={macro} args={[undefined, undefined, 30]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#6B3A22" roughness={0.7} /></instancedMesh>
      <group ref={nerfs}>
        {[[-1.1, -0.85, 0.5], [1.0, -0.9, -0.6], [0.2, -1.0, 0.1]].map(([x, y, r], i) => (
          <group key={i} position={[x, y, 0.1]} rotation={[0, 0, r]}><mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.018, 0.018, 0.7, 6]} /><meshStandardMaterial color="#E1B43C" /></mesh></group>
        ))}
      </group>
    </group>
  )
}

/** Ovaire en coupe : follicules. Normal : un dominant ; SOPK : beaucoup de petits follicules antraux en couronne, thèque et stroma épais. */
function OvaireCoupe({ v }: { v: Pilote }) {
  const f = useRef<Group>(null)
  const theque = useRef<InstancedMesh>(null)
  const andro = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const p = lisse(1.2, 3.6, s)
    f.current?.children.forEach((c, i) => {
      if (i === 0) { const u = 1 - lisse(0.6, 1.8, s); c.visible = u > 0.02; c.scale.setScalar(0.1 + 0.32 * u); return } // le dominant
      const n = 4 + Math.round(16 * p)
      c.visible = i <= n
      const a = (i / Math.max(4, n)) * Math.PI * 2
      c.position.set(Math.cos(a) * 1.0, Math.sin(a) * 0.68, 0)
      c.scale.setScalar(0.14 + 0.01 * Math.sin(t + i))
    })
    // cellules de la thèque : plus nombreuses, elles produisent trop d'androgènes (testostérone, androstènedione)
    const nt = 40 + Math.round(60 * p)
    for (let i = 0; i < 100; i++) {
      if (!theque.current) break
      if (i >= nt) { cache(o); theque.current.setMatrixAt(i, o.matrix); continue }
      const a = hasard(i, 1) * Math.PI * 2, r = 0.25 + hasard(i, 2) * 0.6
      o.position.set(Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.75, 0.05); o.scale.setScalar(0.035); o.updateMatrix()
      theque.current.setMatrixAt(i, o.matrix)
    }
    if (theque.current) theque.current.instanceMatrix.needsUpdate = true
    for (let i = 0; i < 40; i++) {
      if (!andro.current) break
      if (hasard(i, 8) > p) { cache(o); andro.current.setMatrixAt(i, o.matrix); continue }
      const u = (t * 0.25 + hasard(i, 1)) % 1, a = hasard(i, 2) * Math.PI * 2
      o.position.set(Math.cos(a) * (0.3 + u * 1.3), Math.sin(a) * (0.2 + u * 0.9), 0.2); o.scale.setScalar(0.022); o.updateMatrix()
      andro.current.setMatrixAt(i, o.matrix)
    }
    if (andro.current) andro.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <mesh scale={[1.4, 1.0, 0.3]}><sphereGeometry args={[1, 36, 22]} /><meshStandardMaterial color="#EFDCCD" roughness={0.75} transparent opacity={0.55} depthWrite={false} /></mesh>
      <group ref={f}>
        <group position={[0.35, 0.1, 0.05]}><Follicule /></group>
        {Array.from({ length: 20 }).map((_, i) => <group key={i}><Follicule petit /></group>)}
      </group>
      <instancedMesh frustumCulled={false} ref={theque} args={[undefined, undefined, 100]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#D9A35A" /></instancedMesh>
      <instancedMesh frustumCulled={false} ref={andro} args={[undefined, undefined, 40]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#E07B2E" emissive="#E07B2E" emissiveIntensity={0.3} /></instancedMesh>
    </group>
  )
}

function Follicule({ petit = false }: { petit?: boolean }) {
  return (
    <group>
      {/* l'antre, plein de liquide, bordé de cellules de la granulosa ; l'ovocyte dans son cumulus */}
      <mesh><sphereGeometry args={[1, 22, 16]} /><meshStandardMaterial color="#F7EFCF" transparent opacity={0.7} roughness={0.2} /></mesh>
      <mesh><sphereGeometry args={[1.06, 22, 16]} /><meshStandardMaterial color="#E9B984" wireframe transparent opacity={0.5} /></mesh>
      <mesh position={[petit ? 0.6 : 0.55, 0.45, 0.2]} scale={petit ? 0.18 : 0.16}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#D24E8C" /></mesh>
    </group>
  )
}

/** Carcinome séreux de haut grade : l'épithélium de la frange de la trompe, puis la lésion précurseur (STIC), puis des cellules qui s'en détachent. */
function EpitheliumTubaire({ v }: { v: Pilote }) {
  const cel = useRef<InstancedMesh>(null)
  const noy = useRef<InstancedMesh>(null)
  const cils = useRef<InstancedMesh>(null)
  const N = 26
  const o = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const stic = lisse(0.5, 1.6, s), detache = lisse(1.8, 3.6, s)
    for (let i = 0; i < N; i++) {
      const x = -1.3 + i * 0.104
      const zone = Math.abs(x) < 0.55 // la lésion, au milieu
      const cilie = i % 3 !== 0 // cellules ciliées et cellules sécrétoires (PAX8) alternent
      const atyp = zone ? stic : 0
      // dans la lésion : noyaux gros et sombres, cellules qui s'empilent et perdent les cils (p53 muté)
      let y = 0.3 + (zone && i % 2 ? 0.12 * atyp : 0)
      let z = 0
      if (zone && detache > 0 && i % 4 === 1) { const u = (t * 0.2 + hasard(i)) % 1; y += u * 1.2 * detache; z = Math.sin(u * 6 + i) * 0.2 }
      o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(0.048, 0.16 - 0.03 * atyp, 0.05); o.updateMatrix(); cel.current?.setMatrixAt(i, o.matrix)
      o.position.set(x, y + 0.02, z + 0.03); o.scale.setScalar(0.028 + 0.025 * atyp); o.updateMatrix(); noy.current?.setMatrixAt(i, o.matrix)
      if (cilie && atyp < 0.6) { o.position.set(x, y + 0.2, 0); o.rotation.set(0, 0, Math.sin(t * 8 + i) * 0.3); o.scale.set(0.01, 0.08, 0.01) } else cache(o)
      o.updateMatrix(); cils.current?.setMatrixAt(i, o.matrix)
    }
    ;[cel, noy, cils].forEach((r) => { if (r.current) r.current.instanceMatrix.needsUpdate = true })
    if (noy.current) (noy.current.material as MeshStandardMaterial).color.set(stic > 0.5 ? '#3B2350' : '#5E4A8A')
  })
  return (
    <group>
      <mesh position={[0, -0.25, 0]}><boxGeometry args={[2.9, 0.75, 0.3]} /><meshStandardMaterial color="#F1DDD3" roughness={0.9} /></mesh>
      <instancedMesh frustumCulled={false} ref={cel} args={[undefined, undefined, N]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#EBC9B4" /></instancedMesh>
      <instancedMesh frustumCulled={false} ref={noy} args={[undefined, undefined, N]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#5E4A8A" /></instancedMesh>
      <instancedMesh frustumCulled={false} ref={cils} args={[undefined, undefined, N]}><cylinderGeometry args={[1, 1, 1, 4]} /><meshStandardMaterial color="#9FB7C9" /></instancedMesh>
    </group>
  )
}

export function TissuFeminin({ v, variante }: { v: Pilote; variante: VarianteFeminin }) {
  if (variante === 'endometriose') return <FoyerPeritoneal v={v} />
  if (variante === 'fibrome') return <Fusiformes v={v} mode="fibrome" />
  if (variante === 'adenomyose') return <Fusiformes v={v} mode="adenomyose" />
  if (variante === 'sopk') return <OvaireCoupe v={v} />
  return <EpitheliumTubaire v={v} />
}

export const TISSU_FEMININ: Record<VarianteFeminin, string> = {
  endometriose: 'Un foyer sur le péritoine',
  fibrome: 'Le myomètre, puis le fibrome',
  adenomyose: 'Jonction endomètre-myomètre',
  sopk: 'L’ovaire en coupe',
  sereux: 'L’épithélium de la frange',
}
