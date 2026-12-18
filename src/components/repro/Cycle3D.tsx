import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, IcosahedronGeometry, InstancedMesh,
  MeshPhysicalMaterial, Object3D, Shape, ShapeGeometry, Vector3, type Group, type Mesh,
} from 'three'

/**
 * L'appareil génital féminin en coupe frontale, comme dans un atlas : on
 * regarde la moitié arrière de l'utérus, du col au fond, avec la cavité
 * triangulaire, l'épaisseur du myomètre et l'endomètre qui la tapisse ; de
 * chaque côté la trompe (isthme, ampoule, pavillon et franges), l'ovaire et
 * ses ligaments, l'artère utérine et le ligament large.
 *
 * Proportions d'après les dimensions usuelles de l'utérus adulte (environ
 * 7-8 cm de haut, 5 de large, 2,5-3 d'épaisseur), de l'ovaire (≈ 3 × 2 × 1 cm)
 * et de la trompe (≈ 10-12 cm) : 1 unité ≈ 2 cm. Le jour du cycle pilote
 * l'endomètre, le follicule dominant, l'ovulation, le trajet de l'ovocyte, le
 * corps jaune et les règles. Tout bouge un peu en permanence (franges qui
 * balaient l'ovaire, artères qui battent).
 */

/** Épaisseur relative de l'endomètre au jour j (0,25 après les règles → 1 en phase lutéale). */
export function epaisseurEndometre(j: number) {
  if (j <= 5) return 1 - 0.75 * (j - 1) / 4
  if (j <= 21) return 0.25 + 0.75 * (j - 5) / 16
  if (j <= 26) return 1
  return 1 - 0.5 * (j - 26) / 2
}

const g = (j: number, m: number, s: number) => Math.exp(-(((j - m) / s) ** 2) / 2)
/** Courbes hormonales schématiques (sans unités), pour la forme seulement. */
export const HORMONES = {
  FSH: (j: number) => 0.35 + 0.35 * g(j, 3, 3) + 0.35 * g(j, 14, 0.9),
  LH: (j: number) => 0.15 + 1.0 * g(j, 14, 0.8),
  'œstradiol': (j: number) => 0.1 + 0.9 * g(j, 13, 2.2) + 0.45 * g(j, 21, 3),
  'progestérone': (j: number) => 0.03 + 0.95 * g(j, 21, 3.2),
}
export const COULEURS: Record<string, string> = { FSH: '#1E6B57', LH: '#B26A1E', 'œstradiol': '#5A6FB0', 'progestérone': '#B4472F' }

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

/* ----------------------------------------------------------- profils */

type Profil = [number, number][] // [y, rayon]
export const interp = (p: Profil, y: number) => {
  if (y <= p[0][0]) return p[0][1]
  for (let i = 1; i < p.length; i++) if (y <= p[i][0]) { const [y0, r0] = p[i - 1], [y1, r1] = p[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0) }
  return p[p.length - 1][1]
}
/** Le contour extérieur : col, isthme, corps, fond. */
export const EXT: Profil = [[-2.3, 0.26], [-2.22, 0.44], [-1.95, 0.52], [-1.45, 0.53], [-1.05, 0.5], [-0.7, 0.64], [-0.2, 0.97], [0.4, 1.22], [0.9, 1.34], [1.3, 1.32], [1.6, 1.16], [1.82, 0.88], [1.94, 0.48], [1.99, 0.001]]
/** La limite myomètre / endomètre : canal du col, orifice interne, cavité triangulaire. */
export const BASAL: Profil = [[-2.3, 0.05], [-2.0, 0.09], [-1.6, 0.15], [-1.25, 0.11], [-1.02, 0.05], [-0.6, 0.18], [0.0, 0.42], [0.6, 0.66], [1.1, 0.86], [1.3, 0.83], [1.38, 0.45], [1.42, 0.001], [1.99, 0.001]]
const Y0 = -2.3, Y1 = 1.99, NY = 64, NPHI = 40
const ZEXT = 0.62, ZINT = 0.22

/**
 * La moitié arrière d'un volume de révolution aplati, entre deux contours :
 * surface extérieure, surface intérieure, et les deux bandes de la coupe (z = 0).
 */
function coupe(ext: (y: number) => number, int: (y: number) => number, zExt: number, zInt: number) {
  const pos: number[] = [], idx: number[] = []
  const grille = (r: (y: number) => number, zs: number) => {
    const base = pos.length / 3
    for (let k = 0; k <= NY; k++) {
      const y = Y0 + (Y1 - Y0) * k / NY
      for (let a = 0; a <= NPHI; a++) {
        const phi = Math.PI * a / NPHI
        const rr = Math.max(0.0005, r(y))
        pos.push(rr * Math.cos(phi), y, -rr * Math.sin(phi) * zs)
      }
    }
    return base
  }
  const e = grille(ext, zExt), i = grille(int, zInt)
  const W = NPHI + 1
  for (let k = 0; k < NY; k++) for (let a = 0; a < NPHI; a++) {
    const p = e + k * W + a, q = i + k * W + a
    idx.push(p, p + W, p + 1, p + 1, p + W, p + W + 1) // extérieur
    idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W) // intérieur, retourné
  }
  // la coupe : de chaque côté (phi = 0 et phi = π), une bande entre extérieur et intérieur
  for (const a of [0, NPHI]) for (let k = 0; k < NY; k++) {
    const p = e + k * W + a, q = i + k * W + a
    if (a === 0) idx.push(p, q, p + W, q, q + W, p + W)
    else idx.push(p, p + W, q, q, p + W, q + W)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** Un tube dont le rayon varie le long de la courbe (isthme fin, ampoule large). */
function tubeVariable(c: CatmullRomCurve3, r: (u: number) => number, n = 80, rad = 14) {
  const cadres = c.computeFrenetFrames(n, false)
  const pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = c.getPointAt(u), N = cadres.normals[i], B = cadres.binormals[i], rr = r(u)
    for (let k = 0; k <= rad; k++) {
      const a = (k / rad) * Math.PI * 2
      pos.push(p.x + rr * (Math.cos(a) * N.x + Math.sin(a) * B.x), p.y + rr * (Math.cos(a) * N.y + Math.sin(a) * B.y), p.z + rr * (Math.cos(a) * N.z + Math.sin(a) * B.z))
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < rad; k++) {
    const a = i * (rad + 1) + k, b = a + rad + 1
    idx.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** Un ovaire : un ellipsoïde bosselé (follicules sous la surface), pas une sphère lisse. */
function ovaireGeo(graine: number) {
  const geo = new IcosahedronGeometry(1, 5)
  const p = geo.attributes.position as BufferAttribute
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const bosses = 0.035 * Math.sin(v.x * 9 + graine) * Math.sin(v.y * 11 + graine * 2) * Math.sin(v.z * 8) + 0.02 * Math.sin(v.x * 23 + v.y * 17)
    v.multiplyScalar(1 + bosses)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

type Survol = { onPointerOver?: (e: ThreeEvent<PointerEvent>) => void; onPointerOut?: (e: ThreeEvent<PointerEvent>) => void; onClick?: (e: ThreeEvent<MouseEvent>) => void }

export function Cycle3D({ jour, foyers, parties, etiquettes = true, ovulation = true, ovaires: echelleOvaires = 1, uterusEchelle, enfants }: {
  jour: { current: number }; foyers: boolean; etiquettes?: boolean; parties?: { uterus?: Survol; ovaire?: Survol; trompe?: Survol }
  /** false : pas de follicule dominant ni d'ovocyte (ovaires polykystiques, ménopause). */
  ovulation?: boolean
  /** Échelle des ovaires (gros ovaires polykystiques). */
  ovaires?: number
  /** Échelle de l'utérus (gros utérus globuleux de l'adénomyose). */
  uterusEchelle?: [number, number, number]
  /** Ce qu'une pathologie ajoute, dans le même repère (lésions, nodules, masses). */
  enfants?: ReactNode
}) {
  const myometre = useMemo(() => coupe((y) => interp(EXT, y), (y) => interp(BASAL, y), ZEXT, ZINT), [])
  const endo = useRef<Mesh>(null)
  const derniere = useRef(-1)
  const matEndo = useMemo(() => new MeshPhysicalMaterial({ color: '#E59A8F', roughness: 0.5, sheen: 1, sheenColor: new Color('#F6C9C0'), side: DoubleSide, clearcoat: 0.25 }), [])
  // le vagin : la moitié arrière d'un tube aplati, dans lequel le col fait saillie
  const follicule = useRef<Mesh>(null)
  const corps = useRef<Mesh>(null)
  const ovocyte = useRef<Group>(null)
  const etiquette = useRef<HTMLSpanElement>(null)
  const regles = useRef<InstancedMesh>(null)
  const franges = useRef<Group>(null)
  const arteres = useRef<Group>(null)
  const foyersG = useRef<Group>(null)
  const o = useMemo(() => new Object3D(), [])

  // les trompes : de la corne utérine, au-dessus de l'ovaire, jusqu'au pavillon tourné vers lui
  const trompes = useMemo(() => [1, -1].map((s) => new CatmullRomCurve3([
    new Vector3(s * 1.22, 1.42, -0.05), new Vector3(s * 1.7, 1.55, -0.05), new Vector3(s * 2.4, 1.72, 0.0),
    new Vector3(s * 3.1, 1.66, 0.1), new Vector3(s * 3.65, 1.25, 0.15), new Vector3(s * 3.75, 0.72, 0.2),
  ])), [])
  // isthme étroit près de l'utérus, ampoule large, puis l'entonnoir du pavillon
  const rTrompe = (u: number) => 0.055 + 0.09 * lisse(0.25, 0.75, u) + 0.12 * lisse(0.86, 1, u)
  const geoTrompes = useMemo(() => trompes.map((c) => tubeVariable(c, rTrompe)), [trompes])
  const ovaires = useMemo(() => [[3.0, 0.42, 0.05], [-3.0, 0.42, 0.05]] as [number, number, number][], [])
  const geoOvaires = useMemo(() => [ovaireGeo(1), ovaireGeo(2.7)], [])
  // ligament large : une fine membrane entre l'utérus, la trompe et l'ovaire
  const ligament = useMemo(() => {
    const sh = new Shape()
    sh.moveTo(1.1, 1.35); sh.bezierCurveTo(2.0, 1.55, 3.0, 1.55, 3.55, 1.2); sh.lineTo(3.5, 0.1); sh.bezierCurveTo(2.8, -0.6, 1.6, -0.9, 0.75, -0.95); sh.lineTo(1.1, 1.35)
    return new ShapeGeometry(sh, 24)
  }, [])
  // artères utérines : sinueuses le long des bords, avec des branches qui entrent dans le muscle
  const arteresC = useMemo(() => [1, -1].map((s) => new CatmullRomCurve3(Array.from({ length: 14 }).map((_, k) => {
    const y = -1.3 + k * 0.2
    return new Vector3(s * (interp(EXT, y) + 0.06 + 0.05 * Math.sin(k * 1.7)), y, -0.12 + 0.06 * Math.cos(k * 2.1))
  }))), [])
  const geoArteres = useMemo(() => arteresC.map((c) => tubeVariable(c, () => 0.045, 90, 8)), [arteresC])

  useEffect(() => () => { endo.current?.geometry.dispose() }, [])

  useFrame(({ clock }) => {
    const j = jour.current, t = clock.elapsedTime
    // l'endomètre : reconstruit quand le jour change d'un quart
    const cle = Math.round(j * 4)
    if (endo.current && cle !== derniere.current) {
      derniere.current = cle
      const ep = 0.04 + 0.26 * epaisseurEndometre(j)
      const lumen = (y: number) => {
        const b = interp(BASAL, y)
        const corpsU = lisse(-1.05, -0.7, y) // l'endomètre qui se renouvelle tapisse le corps, pas le col
        return Math.max(0.0005, b - (0.03 + ep * corpsU) * Math.min(1, b / 0.25))
      }
      const ancien = endo.current.geometry
      endo.current.geometry = coupe((y) => interp(BASAL, y), lumen, ZINT, ZINT * 0.55)
      if (ancien !== myometre) ancien.dispose()
      matEndo.color.setStyle(j <= 5 ? '#A33A33' : j > 14 ? '#D77F74' : '#E59A8F')
    }
    // le follicule dominant (ovaire droit) : une cloque translucide qui soulève la surface jusqu'à J14
    const croissance = lisse(1, 14, j)
    if (follicule.current) {
      follicule.current.visible = ovulation && j <= 14.2
      follicule.current.scale.setScalar(0.08 + 0.3 * croissance)
    }
    if (corps.current) {
      corps.current.visible = ovulation && j > 14.2
      const vie = j <= 21 ? lisse(14.2, 18, j) : 1 - 0.6 * lisse(23, 28, j)
      corps.current.scale.setScalar(0.12 + 0.2 * vie)
      ;(corps.current.material as MeshPhysicalMaterial).color.setStyle(j > 25 ? '#E9E1D2' : '#E3B53E')
    }
    // l'ovocyte : libéré à J14, capté par les franges, il gagne l'ampoule. Sans fécondation, il ne reste
    // fécondable qu'environ un jour (la fenêtre fertile se termine le jour de l'ovulation, Wilcox 1995) :
    // il s'éteint alors dans la trompe au lieu de disparaître d'un coup. Fécondé, c'est l'embryon qui
    // descend jusqu'à l'utérus (planche « Le trajet et l'implantation de l'embryon »).
    if (ovocyte.current) {
      // visible de la sortie du follicule (J14) jusqu'à sa dégénérescence (≈ J17,5) ; vu à travers la paroi de la trompe
      const g = ovocyte.current
      g.visible = ovulation && j > 13.9 && j < 17.5
      const u = lisse(14, 16, j)
      g.position.copy(trompes[0].getPointAt(1 - 0.55 * u))
      const fin = lisse(16, 17.5, j)
      g.scale.setScalar((1 - 0.55 * fin) * (1 + 0.06 * Math.sin(t * 3) * (1 - fin)))
      g.children.forEach((c) => {
        const m = (c as Mesh).material as MeshPhysicalMaterial | undefined
        if (!m || !('opacity' in m)) return
        const base = (c.userData.op as number) ?? 1
        m.opacity = base * (1 - 0.8 * fin)
        if ('emissiveIntensity' in m) m.emissiveIntensity = 0.7 * (1 - fin)
        if (fin > 0) m.color.setStyle(fin > 0.5 ? '#D9CFC2' : '#F2E6D6')
        else m.color.setStyle((c.userData.c as string) ?? '#FFF8EE')
      })
      g.children[1].rotation.y = t * 0.6
      if (etiquette.current) {
        etiquette.current.textContent = j < 14.6 ? 'Ovocyte · libéré, capté par les franges'
          : j < 16 ? 'Ovocyte · gagne l’ampoule (≈ 24 h fécondable)' : 'Ovocyte non fécondé · dégénère dans la trompe'
        etiquette.current.style.opacity = String(1 - 0.6 * fin)
      }
    }
    // les franges du pavillon balaient l'ovaire, plus fort autour de l'ovulation
    const balaie = 0.15 + 0.35 * Math.exp(-(((j - 14) / 1.5) ** 2))
    franges.current?.children.forEach((f, i) => { f.rotation.z = (f.userData.a as number) + Math.sin(t * 1.6 + i) * balaie })
    // les artères battent
    arteres.current?.children.forEach((a) => a.scale.setScalar(1 + 0.02 * Math.max(0, Math.sin(t * 7))))
    // les règles : des gouttes qui descendent par le canal du col
    const r = regles.current
    if (r) {
      for (let i = 0; i < 24; i++) {
        const u = (t * 0.35 + hasard(i)) % 1
        o.position.set((hasard(i, 1) - 0.5) * 0.08, -1.0 - u * 1.9, -0.02)
        o.scale.setScalar(j <= 5 ? 0.035 * (0.6 + hasard(i, 2)) : 0.0001)
        o.updateMatrix(); r.setMatrixAt(i, o.matrix)
      }
      r.instanceMatrix.needsUpdate = true
    }
    if (foyersG.current) {
      foyersG.current.visible = foyers
      const e = epaisseurEndometre(j)
      foyersG.current.children.forEach((c) => c.scale.setScalar(0.6 + 0.6 * e))
    }
  })

  const stop = (s?: Survol): Survol | undefined => s && {
    onPointerOver: (e) => { e.stopPropagation(); s.onPointerOver?.(e) },
    onPointerOut: (e) => { e.stopPropagation(); s.onPointerOut?.(e) },
    onClick: (e) => { e.stopPropagation(); s.onClick?.(e) },
  }

  return (
    <group rotation={[0.12, 0, 0]} position={[0, -0.1, 0]}>
      <group {...stop(parties?.uterus)} scale={uterusEchelle ?? [1, 1, 1]}>
        {/* le myomètre en coupe : séreuse rosée dehors, muscle épais, cavité dedans */}
        <mesh geometry={myometre} castShadow>
          <meshPhysicalMaterial color="#D48A80" roughness={0.55} sheen={0.6} sheenColor="#F2C4B8" clearcoat={0.2} side={DoubleSide} />
        </mesh>
        <mesh ref={endo} geometry={myometre} material={matEndo} />
        {/* le vagin, ouvert, et le col qui y fait saillie */}
        <mesh position={[0, -2.7, 0]} scale={[1, 1, 0.55]}>
          <cylinderGeometry args={[0.72, 0.62, 1.6, 40, 1, true, Math.PI / 2, Math.PI]} />
          <meshPhysicalMaterial color="#E7B0A6" roughness={0.6} sheen={0.5} sheenColor="#F6CFC5" side={DoubleSide} transparent opacity={0.8} />
        </mesh>
        <instancedMesh ref={regles} args={[undefined, undefined, 24]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#8E1F1C" roughness={0.3} /></instancedMesh>
        <group ref={arteres}>
          {geoArteres.map((ge, i) => <mesh key={i} geometry={ge}><meshPhysicalMaterial color="#B23A33" roughness={0.4} clearcoat={0.4} /></mesh>)}
        </group>
      </group>

      {/* ligaments larges, ronds, et de l'ovaire */}
      {[1, -1].map((s) => (
        <mesh key={`l${s}`} geometry={ligament} scale={[s, 1, 1]} position={[0, 0, -0.25]}>
          <meshPhysicalMaterial color="#F1D3C8" roughness={0.7} transparent opacity={0.28} side={DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      {[1, -1].map((s) => (
        <mesh key={`lo${s}`} position={[s * 1.95, 0.75, -0.05]} rotation={[0, 0, s * 1.2]}><cylinderGeometry args={[0.05, 0.06, 1.55, 10]} /><meshPhysicalMaterial color="#E2B3A6" roughness={0.6} /></mesh>
      ))}
      {[1, -1].map((s) => (
        <mesh key={`lr${s}`} position={[s * 1.85, 0.6, 0.35]} rotation={[0.3, 0, s * 0.85]}><cylinderGeometry args={[0.045, 0.05, 1.9, 10]} /><meshPhysicalMaterial color="#DDA79A" roughness={0.6} /></mesh>
      ))}

      <group {...stop(parties?.trompe)}>
        {geoTrompes.map((ge, i) => <mesh key={i} geometry={ge} castShadow><meshPhysicalMaterial color="#DD9C90" roughness={0.5} sheen={0.6} sheenColor="#F6CFC5" clearcoat={0.25} /></mesh>)}
        {/* les franges du pavillon */}
        <group ref={franges}>
          {trompes.flatMap((c, k) => {
            const p = c.getPointAt(1)
            return Array.from({ length: 12 }).map((_, i) => {
              const a = (i / 12) * Math.PI * 2
              return (
                <group key={`${k}-${i}`} position={[p.x, p.y, p.z]} userData={{ a: Math.PI + Math.cos(a) * 0.5 }}>
                  <mesh position={[Math.cos(a) * 0.17, -0.12, Math.sin(a) * 0.17]} rotation={[Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6 + Math.PI]}>
                    <capsuleGeometry args={[0.028, 0.22, 4, 8]} /><meshPhysicalMaterial color="#E7A79B" roughness={0.5} />
                  </mesh>
                </group>
              )
            })
          })}
        </group>
        {/* drei ouvre une racine React par <Html> et la première reste vide : une sentinelle la prend */}
        <Html><span /></Html>
        <group ref={ovocyte}>
          {/* l'ovocyte (≈ 120 µm, grossi pour être vu), sa zone pellucide et la corona radiata : dessinés par-dessus la paroi */}
          <mesh renderOrder={22} userData={{ op: 1, c: '#FFF8EE' }}><sphereGeometry args={[0.15, 24, 18]} /><meshPhysicalMaterial color="#FFF8EE" emissive="#FFE2C8" emissiveIntensity={0.7} roughness={0.3} transparent depthTest={false} /></mesh>
          <mesh renderOrder={21} userData={{ op: 0.45, c: '#F6E7C9' }}><icosahedronGeometry args={[0.22, 1]} /><meshPhysicalMaterial color="#F6E7C9" roughness={0.8} transparent opacity={0.45} wireframe depthTest={false} /></mesh>
          <mesh renderOrder={20} userData={{ op: 0.22, c: '#FFE9D6' }}><sphereGeometry args={[0.3, 20, 14]} /><meshPhysicalMaterial color="#FFE9D6" roughness={1} transparent opacity={0.22} depthTest={false} depthWrite={false} /></mesh>
          {etiquettes && <Html position={[0, 0.36, 0]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
            <span ref={etiquette} style={{ width: 170, textAlign: 'center', font: '500 12px/1.2 Archivo, system-ui, sans-serif', color: '#151A1A', background: 'rgba(244,242,236,0.92)', border: '1px solid rgba(21,26,26,0.18)', borderLeft: '3px solid #E3B53E', borderRadius: 2, padding: '3px 7px', display: 'inline-block', transform: 'translate(-50%, -100%)' }}>Ovocyte</span>
          </Html>}
        </group>
      </group>

      <group {...stop(parties?.ovaire)}>
        {ovaires.map((p, i) => (
          <mesh key={`o${i}`} geometry={geoOvaires[i]} position={p} rotation={[0.2, 0, i ? 0.35 : -0.35]} scale={[0.75 * echelleOvaires, 0.42 * echelleOvaires, 0.36 * echelleOvaires]} castShadow>
            <meshPhysicalMaterial color="#EFD6C8" roughness={0.75} sheen={0.5} sheenColor="#FFF1E6" />
          </mesh>
        ))}
        {/* follicules au repos qui affleurent */}
        {ovaires.map((p, i) => [0, 1, 2, 3].map((k) => (
          <mesh key={`f${i}${k}`} position={[p[0] + (k - 1.5) * 0.28 * (i ? -1 : 1), p[1] - 0.12 + (k % 2) * 0.16, p[2] + 0.3]}>
            <sphereGeometry args={[0.06, 12, 8]} /><meshPhysicalMaterial color="#FBF3EA" roughness={0.3} transmission={0.2} />
          </mesh>
        )))}
        <mesh ref={follicule} position={[2.82, 0.52, 0.3]}>
          <sphereGeometry args={[1, 28, 18]} /><meshPhysicalMaterial color="#F7F0F4" roughness={0.15} transmission={0.4} thickness={0.3} clearcoat={0.6} />
        </mesh>
        <mesh ref={corps} position={[2.82, 0.52, 0.28]}>
          <icosahedronGeometry args={[1, 2]} /><meshPhysicalMaterial color="#E3B53E" roughness={0.6} flatShading />
        </mesh>
      </group>

      {enfants}
      {/* endométriose : foyers sur le péritoine, l'ovaire gauche, derrière l'utérus */}
      <group ref={foyersG}>
        {([[-2.6, 0.1, 0.5], [1.5, -1.2, 0.5], [-1.2, -1.5, 0.45], [0.9, 1.95, 0.3], [-2.2, 1.15, 0.4]] as [number, number, number][]).map((p, i) => (
          <mesh key={i} position={p}><sphereGeometry args={[0.11, 14, 10]} /><meshStandardMaterial color="#5E1620" roughness={0.35} emissive="#5A0E16" emissiveIntensity={0.25} /></mesh>
        ))}
      </group>
    </group>
  )
}
