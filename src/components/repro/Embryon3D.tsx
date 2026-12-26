import { Suspense, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Toile } from '@/components/Toile'
import { AdaptiveDpr, OrbitControls, useGLTF } from '@react-three/drei'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  Box3, BufferAttribute, Color, DoubleSide, IcosahedronGeometry, InstancedMesh, Mesh, MeshPhysicalMaterial, Object3D,
  Quaternion, Vector3, type BufferGeometry, type Group,
} from 'three'
import { LocalEnv } from '@/components/Stage3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'

/**
 * Les premiers jours de l'embryon, en gros plan et en lumière de microscope :
 * la segmentation (J0 à J6), la nidation (J6 à J12) et la gastrulation
 * (J14 à J21). Fond sombre, cellules translucides dont on voit le noyau,
 * membranes un peu bosselées, liquide où flottent des particules : on
 * regarde du vivant, pas un schéma de billes.
 *
 * Repères : génome de l'embryon activé entre 4 et 8 cellules (Braude et al.
 * 1988, doi:10.1038/332459a0) ; implantation 8 à 10 jours après l'ovulation
 * le plus souvent (Wilcox et al. 1999, doi:10.1056/NEJM199906103402304) ;
 * gastrulation humaine décrite cellule par cellule à 16-19 jours (Tyser et
 * al. 2021, doi:10.1038/s41586-021-04158-y) ; mouvements et feuillets (Tam &
 * Loebel 2007, doi:10.1038/nrg2084).
 */

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }

/** Une sphère un peu bosselée, comme une membrane vivante. */
function sphereOrganique(detail = 4, bosses = 0.045, graine = 1): BufferGeometry {
  // fusionner les sommets : sinon chaque facette garde sa normale et la cellule paraît taillée à facettes
  const g = mergeVertices(new IcosahedronGeometry(1, detail))
  const p = g.getAttribute('position') as BufferAttribute
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    const n = Math.sin(v.x * 5.1 + graine) * Math.sin(v.y * 4.3 + 2 * graine) * Math.sin(v.z * 6.7 + 0.5 * graine)
      + 0.5 * Math.sin(v.x * 11 + v.y * 9 + graine * 3)
    v.multiplyScalar(1 + bosses * n)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

/** Le cadre commun : fond sombre et chaud, lumière rasante, particules en suspension, rotation lente. */
/** Quand la scène change, la caméra glisse vers sa nouvelle place (un seul canevas, pas de coupure). */
function Rig({ pos, cle }: { pos: [number, number, number]; cle: string }) {
  const fait = useRef('')
  const cible = useMemo(() => new Vector3(...pos), [pos[0], pos[1], pos[2]])
  const t0 = useRef(0)
  useFrame(({ camera, clock }) => {
    if (fait.current !== cle) { fait.current = cle; t0.current = clock.elapsedTime }
    const a = clock.elapsedTime - t0.current
    if (a < 1.4) camera.position.lerp(cible, 0.08)
  })
  return null
}

export function Immersif({ children, camera = [0, 0.6, 5.2], cle = '', cible = [0, 0, 0], className = 'h-full w-full', fond = 'radial-gradient(ellipse 70% 65% at 50% 45%, #3A2630 0%, #1D1419 55%, #100B0E 100%)' }: {
  children: ReactNode; camera?: [number, number, number]; cle?: string; cible?: [number, number, number]; className?: string; fond?: string
}) {
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: fond }}>
      <Toile camera={{ position: camera, fov: 38, far: 200 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true }}>
        <LocalEnv />
        <AdaptiveDpr />
        <fog attach="fog" args={['#1D1419', 7, 16]} />
        <ambientLight intensity={0.25} color="#FFE7D6" />
        {/* la lumière du microscope : une clé chaude, un contre-jour froid qui dessine les bords */}
        <directionalLight position={[3, 5, 4]} intensity={2.2} color="#FFE2C8" />
        <directionalLight position={[-4, 1, -5]} intensity={1.6} color="#9FC4FF" />
        <pointLight position={[0, -3, 2]} intensity={6} distance={9} color="#FF9A7A" />
        <Rig pos={camera} cle={cle} />
        <Suspense fallback={null}>
          <Amorce />
          {children}
          <Particules />
        </Suspense>
        <OrbitControls makeDefault enablePan={false} minDistance={2.2} maxDistance={11} target={cible} autoRotate autoRotateSpeed={0.35} dampingFactor={0.08} />
      </Toile>
    </div>
  )
}

/** Des débris et des protéines en suspension dans le liquide : ils dérivent, et donnent la profondeur. */
function Particules({ n = 160 }: { n?: number }) {
  const ref = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const base = useMemo(() => Array.from({ length: n }, (_, i) => new Vector3((hash(i) - 0.5) * 9, (hash(i + 99) - 0.5) * 6, (hash(i + 7) - 0.5) * 7)), [n])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (!ref.current) return
    base.forEach((b, i) => {
      o.position.set(b.x + Math.sin(t * 0.13 + i) * 0.25, b.y + ((t * 0.05 + hash(i + 3) * 6) % 6) - 3 + b.y * 0.0, b.z + Math.cos(t * 0.11 + i) * 0.25)
      o.scale.setScalar(0.008 + 0.018 * hash(i + 11))
      o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} raycast={() => null}>
      <sphereGeometry args={[1, 6, 4]} />
      <meshBasicMaterial color="#F6D9C6" transparent opacity={0.35} depthWrite={false} />
    </instancedMesh>
  )
}

/* ================================================================ la segmentation */

interface Cel { p: Vector3; r: number }
const R_ZONE = 1.18

/** Les configurations successives : chaque cellule se coupe en deux, perpendiculairement à la précédente. */
function generations(): Cel[][] {
  const g: Cel[][] = [[{ p: new Vector3(), r: 0.82 }]]
  const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1), new Vector3(1, 1, 0).normalize()]
  for (let k = 1; k <= 4; k++) {
    const meres = g[k - 1]
    const rf = meres[0].r * Math.pow(0.5, 1 / 3) * 1.02 // même volume total, cellules plus petites
    const filles: Cel[] = []
    meres.forEach((m, i) => {
      const a = axes[(k - 1 + (i % 2)) % axes.length].clone()
      if (m.p.lengthSq() > 1e-4 && k > 2) a.copy(m.p).normalize().cross(axes[i % 3]).normalize()
      filles.push({ p: m.p.clone().addScaledVector(a, rf * 0.92), r: rf }, { p: m.p.clone().addScaledVector(a, -rf * 0.92), r: rf })
    })
    // on garde le tout dans la zone pellucide
    const ext = Math.max(...filles.map((f) => f.p.length() + f.r))
    const k2 = Math.min(1, (R_ZONE - 0.1) / ext)
    filles.forEach((f) => f.p.multiplyScalar(k2))
    g.push(filles)
  }
  return g
}
const BORNES = [1.0, 1.6, 2.3, 3.1] // 2, 4, 8, 16 cellules (jours après la fécondation)

/** La couche externe du blastocyste (trophectoderme) : des cellules aplaties sur une sphère. */
function coquille(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996
    return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
  })
}

export function SceneSegmentation({ j }: { j: number }) {
  const GEN = useMemo(generations, [])
  const NMAX = 16
  const cellules = useRef<InstancedMesh>(null)
  const noyaux = useRef<InstancedMesh>(null)
  const te = useRef<InstancedMesh>(null)
  const icm = useRef<InstancedMesh>(null)
  const cavite = useRef<Mesh>(null)
  const zone = useRef<Group>(null)
  const embryon = useRef<Group>(null)
  const pronoyaux = useRef<Group>(null)
  const o = useMemo(() => new Object3D(), [])
  const geoCel = useMemo(() => sphereOrganique(4, 0.035, 2), [])
  const geoZone = useMemo(() => sphereOrganique(5, 0.012, 5), [])
  const DIR_TE = useMemo(() => coquille(70), [])
  const POS_ICM = useMemo(() => Array.from({ length: 14 }, (_, i) => new Vector3((hash(i) - 0.5) * 0.55, 0.55 + hash(i + 5) * 0.3, (hash(i + 9) - 0.5) * 0.55)), [])
  const q = useMemo(() => new Quaternion(), [])
  const haut = useMemo(() => new Vector3(0, 0, 1), [])
  const matCel = useMemo(() => new MeshPhysicalMaterial({
    color: '#F4E2CF', roughness: 0.28, transmission: 0.7, thickness: 0.5, ior: 1.37, attenuationColor: new Color('#E8B597'), attenuationDistance: 2.2,
    sheen: 0.6, sheenColor: new Color('#FFF1E4'), clearcoat: 0.3, transparent: true, opacity: 0.82, depthWrite: false,
  }), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // combien de cellules, et où en est la division qui arrive (sur les 0,35 jour avant la borne)
    let k = 0
    while (k < BORNES.length && j >= BORNES[k]) k++
    const prochaine = k < BORNES.length ? BORNES[k] : Infinity
    const u = lisse(prochaine - 0.35, prochaine, j)
    const meres = GEN[k], filles = k < 4 ? GEN[k + 1] : null
    const compaction = lisse(3.2, 3.9, j)
    const blasto = lisse(4.1, 4.7, j)
    const allume = lisse(2.2, 3.2, j) // le génome de l'embryon s'allume : les noyaux s'éclairent
    // les cellules de la segmentation
    if (cellules.current && noyaux.current) {
      for (let i = 0; i < NMAX; i++) {
        let p: Vector3, r: number, etire = 1
        const mere = meres[i >> (filles && u > 0 ? 1 : 0)] ?? meres[i]
        if (filles && u > 0) {
          const f = filles[i]
          if (!f) { o.scale.setScalar(0); o.updateMatrix(); cellules.current.setMatrixAt(i, o.matrix); noyaux.current.setMatrixAt(i, o.matrix); continue }
          const m = meres[i >> 1]
          p = m.p.clone().lerp(f.p, u)
          r = m.r + (f.r - m.r) * u
          etire = 1 + 0.35 * Math.sin(u * Math.PI)
          o.lookAt(f.p.clone().sub(m.p).add(p))
        } else {
          const c = meres[i]
          if (!c) { o.scale.setScalar(0); o.updateMatrix(); cellules.current.setMatrixAt(i, o.matrix); noyaux.current.setMatrixAt(i, o.matrix); continue }
          p = c.p.clone(); r = c.r
          o.rotation.set(0, 0, 0)
        }
        void mere
        // compaction : les cellules se serrent et s'aplatissent les unes contre les autres
        p.multiplyScalar(1 - 0.12 * compaction)
        r *= (1 + 0.12 * compaction) * (1 + 0.025 * Math.sin(t * 1.3 + i * 1.7)) * (1 - blasto)
        o.position.copy(p)
        o.scale.set(r / Math.sqrt(etire), r / Math.sqrt(etire), r * etire)
        o.updateMatrix(); cellules.current.setMatrixAt(i, o.matrix)
        // le noyau : une sphère sombre au centre ; pendant la division, il disparaît (la chromatine se condense)
        const vis = (1 - Math.sin(u * Math.PI)) * (j < 0.85 ? 0 : 1)
        o.scale.setScalar(r * 0.32 * vis)
        o.updateMatrix(); noyaux.current.setMatrixAt(i, o.matrix)
      }
      cellules.current.instanceMatrix.needsUpdate = true
      noyaux.current.instanceMatrix.needsUpdate = true
      const mn = noyaux.current.material as MeshPhysicalMaterial
      mn.emissiveIntensity = 0.3 + 0.9 * allume
    }
    // le zygote : deux pronoyaux, celui de l'ovocyte et celui du spermatozoïde, qui se rapprochent
    if (pronoyaux.current) {
      const a = 1 - lisse(0.6, 0.9, j)
      pronoyaux.current.visible = a > 0.02
      pronoyaux.current.children.forEach((m, i) => { m.position.x = (i ? 1 : -1) * (0.2 - 0.12 * lisse(0, 0.7, j)); m.scale.setScalar(0.2 * a) })
    }
    // le blastocyste : une coquille de cellules aplaties, une cavité, une masse interne
    const R = 0.72 + 0.32 * lisse(4.4, 5.6, j) + 0.03 * Math.sin(t * 0.8) * blasto
    if (te.current) {
      DIR_TE.forEach((d, i) => {
        o.position.copy(d).multiplyScalar(R)
        q.setFromUnitVectors(haut, d); o.quaternion.copy(q)
        const s = 0.24 * blasto * (0.9 + 0.2 * hash(i))
        o.scale.set(s, s, s * 0.32)
        o.updateMatrix(); te.current!.setMatrixAt(i, o.matrix)
        o.quaternion.identity()
      })
      te.current.instanceMatrix.needsUpdate = true
    }
    if (icm.current) {
      POS_ICM.forEach((p, i) => {
        o.position.copy(p).multiplyScalar(R)
        o.scale.setScalar(0.17 * blasto * (0.9 + 0.2 * hash(i + 3)))
        o.updateMatrix(); icm.current!.setMatrixAt(i, o.matrix)
      })
      icm.current.instanceMatrix.needsUpdate = true
    }
    if (cavite.current) cavite.current.scale.setScalar(R * 0.93 * blasto + 0.001)
    // l'éclosion : la zone s'amincit et se fend, l'embryon sort
    const ecl = lisse(5.4, 6.3, j)
    if (zone.current) {
      zone.current.scale.setScalar(R_ZONE + 0.08 * lisse(4.4, 5.6, j))
      zone.current.children.forEach((m) => { const mt = (m as Mesh).material as MeshPhysicalMaterial; mt.opacity = 0.55 * (1 - 0.65 * ecl); mt.thickness = 0.5 * (1 - 0.6 * lisse(4.4, 5.6, j)) })
    }
    if (embryon.current) embryon.current.position.x = ecl * 1.15
  })

  const blasto = j >= 4.3
  return (
    <group rotation={[0.15, 0, 0]} position={[-0.45 * lisse(5.4, 6.3, j), 0, 0]}>
      {/* la zone pellucide : une coque de glycoprotéines, épaisse et translucide ; elle se fend à l'éclosion */}
      <group ref={zone}>
        <mesh geometry={geoZone} raycast={() => null}>
          <meshPhysicalMaterial color="#E9E1F2" roughness={0.15} transmission={0.9} thickness={0.5} ior={1.2} iridescence={0.35}
            transparent opacity={0.55} side={DoubleSide} depthWrite={false} />
        </mesh>
        <mesh scale={1.06} raycast={() => null}>
          <sphereGeometry args={[1, 64, 40, 0, Math.PI * 2 - (j > 5.6 ? 0.5 : 0), Math.PI]} />
          <meshPhysicalMaterial color="#D8CDE8" roughness={0.4} transparent opacity={0.18} side={DoubleSide} depthWrite={false} />
        </mesh>
      </group>
      {/* les deux globules polaires, restes de la méiose, sous la zone */}
      {j < 4 && [0, 1].map((i) => (
        <mesh key={i} position={[0.55 + 0.18 * i, 0.9 - 0.12 * i, 0.32]} scale={0.1 * (1 - lisse(3.2, 4, j))}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshPhysicalMaterial color="#F1E2D2" roughness={0.4} transmission={0.4} thickness={0.2} />
        </mesh>
      ))}
      <group ref={embryon}>
        <instancedMesh ref={cellules} args={[geoCel, matCel, NMAX]} />
        <instancedMesh ref={noyaux} args={[undefined, undefined, NMAX]}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshPhysicalMaterial color="#7A5A98" emissive="#B58BE0" emissiveIntensity={0.35} roughness={0.5} />
        </instancedMesh>
        <group ref={pronoyaux}>
          {[0, 1].map((i) => (
            <mesh key={i}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color={i ? '#7FA6D6' : '#D88FA6'} emissive={i ? '#5B87C9' : '#C96C8A'} emissiveIntensity={0.4} roughness={0.4} /></mesh>
          ))}
        </group>
        <instancedMesh ref={te} args={[geoCel, undefined, 70]}>
          <meshPhysicalMaterial color="#F2D2BE" roughness={0.35} transmission={0.45} thickness={0.4} sheen={0.5} sheenColor="#FFF1E4" />
        </instancedMesh>
        <instancedMesh ref={icm} args={[geoCel, undefined, 14]}>
          <meshPhysicalMaterial color="#E09078" roughness={0.38} transmission={0.25} thickness={0.5} emissive="#8A3A26" emissiveIntensity={0.15} />
        </instancedMesh>
        <mesh ref={cavite} raycast={() => null}>
          <sphereGeometry args={[1, 40, 28]} />
          <meshPhysicalMaterial color="#CFE3EC" roughness={0.05} transmission={0.95} thickness={0.2} transparent opacity={0.25} depthWrite={false} />
        </mesh>
      </group>
      {j < 0.9 && <Etiquette position={[0, -1.45, 0.4]} fort>{'Zygote : une cellule, deux pronoyaux'}</Etiquette>}
      {j >= 0.9 && j < 3.2 && <Etiquette position={[0, -1.45, 0.4]} fort>{'Blastomères : elles se divisent sans grandir'}</Etiquette>}
      {j >= 3.2 && j < 4.3 && <Etiquette position={[0, -1.45, 0.4]} fort>{'Morula : les cellules se serrent'}</Etiquette>}
      {!blasto && <Etiquette position={[-1.55, 0.55, 0]}>{'zone pellucide'}</Etiquette>}
      {j < 3.6 && <Etiquette position={[1.05, 1.15, 0.3]}>{'globules polaires'}</Etiquette>}
      {blasto && (
        <group position={[lisse(5.4, 6.3, j) * 1.15, 0, 0]}>
          <Etiquette position={[0, 1.35, 0.2]} couleur="#8A3A26" fort>{'masse interne : l’embryon'}</Etiquette>
          <Etiquette position={[1.2, -0.5, 0.3]}>{'trophectoderme : le futur placenta'}</Etiquette>
          <Etiquette position={[0, -0.25, 0.9]}>{'cavité (blastocœle)'}</Etiquette>
        </group>
      )}
      {j >= 5.4 && <Etiquette position={[-0.4, -1.5, 0]} couleur="#4A3C5A">{'éclosion : il sort de sa coque'}</Etiquette>}
    </group>
  )
}

/* ================================================================ la nidation */

export function SceneNidation({ j }: { j: number }) {
  // la paroi de l'utérus : un épithélium de cellules en colonnes, des glandes, et le stroma dessous avec ses capillaires
  const epi = useRef<InstancedMesh>(null)
  const blasto = useRef<Group>(null)
  const syncytium = useRef<Mesh>(null)
  const lacunes = useRef<Group>(null)
  const bouchon = useRef<Mesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const geoCel = useMemo(() => sphereOrganique(3, 0.05, 3), [])
  const geoSync = useMemo(() => sphereOrganique(4, 0.22, 7), [])
  const DIR_TE = useMemo(() => coquille(90), [])
  const q = useMemo(() => new Quaternion(), [])
  const haut = useMemo(() => new Vector3(0, 0, 1), [])
  const GRILLE = useMemo(() => {
    const pts: Vector3[] = []
    for (let x = -24; x <= 24; x++) for (let z = -18; z <= 18; z++) {
      const p = new Vector3(x * 0.125 + (z % 2) * 0.0625, 0, z * 0.11)
      // en coupe : on ne garde que la moitié arrière, pour voir l'intérieur de la paroi
      if (p.length() < 3.1 && p.z <= 0.02) pts.push(p)
    }
    return pts
  }, [])
  const GLANDES = useMemo(() => [new Vector3(-1.6, 0, -0.6), new Vector3(1.7, 0, -0.4), new Vector3(-0.6, 0, -1.6), new Vector3(1.1, 0, -1.5), new Vector3(-2.3, 0, -0.05), new Vector3(2.4, 0, -0.05)], [])
  const CAPS = useMemo(() => [[-2.8, -0.75, -0.08, 2.8, -0.95, -0.08], [-2.6, -1.45, -0.08, 2.6, -1.3, -0.08], [-2.2, -1.2, -1.6, 2.4, -1.0, -1.1], [-0.5, -0.6, -2.6, 0.6, -1.5, -0.1]], [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const arrivee = lisse(6.2, 7.2, j) // il descend vers la paroi
    const enfonce = lisse(7.6, 10.5, j) // il s'enfonce dans le stroma
    const ferme = lisse(10, 12, j) // l'épithélium se referme au-dessus
    if (epi.current) {
      GRILLE.forEach((g, i) => {
        const d = Math.hypot(g.x, g.z)
        // les cellules s'écartent autour du point d'entrée, puis reviennent quand la brèche se referme
        const ecart = Math.max(0, 0.55 - d) * enfonce * (1 - ferme)
        const glande = GLANDES.some((gl) => gl.distanceTo(g) < 0.2)
        const h = 0.2 + 0.03 * Math.sin(i * 1.3)
        o.position.set(g.x * (1 + ecart * 1.4), -h / 2 + 0.02 * Math.sin(t * 0.8 + i), g.z * (1 + ecart * 1.4))
        if (glande) o.scale.setScalar(0); else o.scale.set(0.066, h, 0.06)
        o.updateMatrix(); epi.current!.setMatrixAt(i, o.matrix)
      })
      epi.current.instanceMatrix.needsUpdate = true
    }
    if (blasto.current) {
      // il arrive (de haut), se pose par le pôle de la masse interne, puis s'enfonce sous la surface
      blasto.current.position.set(0, 1.6 - 1.05 * arrivee - 1.35 * enfonce, 0)
      blasto.current.rotation.z = Math.PI * (1 - arrivee) * 0.4 + Math.PI
      blasto.current.scale.setScalar(0.72 + 0.1 * enfonce)
    }
    if (syncytium.current) {
      // le syncytiotrophoblaste : des cellules qui fusionnent et grignotent le stroma
      const s = lisse(7.2, 10, j)
      syncytium.current.visible = s > 0.02
      syncytium.current.position.y = 0.45 - 1.35 * enfonce
      syncytium.current.scale.set(0.35 + 0.35 * s, 0.22 + 0.25 * s, 0.35 + 0.35 * s)
      syncytium.current.rotation.y = t * 0.05
    }
    if (lacunes.current) {
      const l = lisse(8.8, 11.5, j)
      lacunes.current.visible = l > 0.02
      lacunes.current.position.y = -0.95
      lacunes.current.children.forEach((m, i) => m.scale.setScalar(0.09 + 0.1 * l * (0.7 + 0.5 * hash(i))))
    }
    if (bouchon.current) {
      bouchon.current.visible = enfonce > 0.6 && ferme < 0.98
      bouchon.current.scale.set(0.45 * (1 - ferme), 0.06, 0.45 * (1 - ferme))
    }
    if (blasto.current) {
      const te = blasto.current.children[0] as InstancedMesh
      DIR_TE.forEach((d, i) => {
        o.position.copy(d)
        q.setFromUnitVectors(haut, d); o.quaternion.copy(q)
        o.scale.set(0.21, 0.21, 0.07)
        o.updateMatrix(); te.setMatrixAt(i, o.matrix)
        o.quaternion.identity()
      })
      te.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group position={[0, 0.1, 0]} rotation={[0.32, 0, 0]}>
      {/* le stroma de l'endomètre, épais, rosé, vascularisé */}
      <mesh position={[0, -1.15, 0]} raycast={() => null}>
        <cylinderGeometry args={[3.2, 3.2, 1.9, 64, 1, false, Math.PI / 2, Math.PI]} />
        <meshPhysicalMaterial color="#E7A79A" roughness={0.6} transmission={0.25} thickness={1.5} attenuationColor="#C9675A" attenuationDistance={1.2} sheen={0.4} sheenColor="#FFD9CF" side={DoubleSide} />
      </mesh>
      {/* la face de la coupe : translucide, pour voir l'embryon dans la paroi */}
      <mesh position={[0, -1.15, 0]} renderOrder={1} raycast={() => null}>
        <boxGeometry args={[6.4, 1.9, 0.01]} />
        <meshPhysicalMaterial color="#D9897B" roughness={0.7} transparent opacity={0.5} depthWrite={false} />
      </mesh>
      {CAPS.map(([a, b, c, d, e, f], i) => {
        const A = new Vector3(a, b, c), B = new Vector3(d, e, f)
        const mid = A.clone().add(B).multiplyScalar(0.5), len = A.distanceTo(B)
        const qq = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), B.clone().sub(A).normalize())
        return (
          <mesh key={i} position={mid} quaternion={qq} raycast={() => null}>
            <cylinderGeometry args={[0.06, 0.06, len, 12]} />
            <meshStandardMaterial color="#B2271F" emissive="#7A120D" emissiveIntensity={0.3} roughness={0.4} />
          </mesh>
        )
      })}
      {GLANDES.map((g, i) => (
        <mesh key={i} position={[g.x, -0.55, g.z]} raycast={() => null}>
          <cylinderGeometry args={[0.13, 0.08, 1.0, 16, 1, true]} />
          <meshPhysicalMaterial color="#E9A99A" emissive="#7A3A2E" emissiveIntensity={0.35} roughness={0.5} side={DoubleSide} />
        </mesh>
      ))}
      <instancedMesh ref={epi} args={[geoCel, undefined, GRILLE.length]}>
        <meshPhysicalMaterial color="#F1C6B6" roughness={0.42} transmission={0.25} thickness={0.4} sheen={0.6} sheenColor="#FFE9E0" />
      </instancedMesh>
      <group ref={blasto}>
        <instancedMesh args={[geoCel, undefined, 90]}>
          <meshPhysicalMaterial color="#F2D2BE" roughness={0.35} transmission={0.4} thickness={0.4} />
        </instancedMesh>
        {/* la masse interne, vers le bas : c'est par ce pôle qu'il se pose */}
        {Array.from({ length: 10 }).map((_, i) => (
          <mesh key={i} geometry={geoCel} position={[(hash(i) - 0.5) * 0.4, 0.62 + hash(i + 2) * 0.15, (hash(i + 4) - 0.5) * 0.4]} scale={0.15}>
            <meshPhysicalMaterial color="#E09078" roughness={0.38} transmission={0.25} thickness={0.5} />
          </mesh>
        ))}
        <mesh scale={0.95} raycast={() => null}>
          <sphereGeometry args={[1, 32, 24]} />
          <meshPhysicalMaterial color="#CFE3EC" transmission={0.95} transparent opacity={0.2} depthWrite={false} />
        </mesh>
      </group>
      <mesh ref={syncytium} geometry={geoSync} raycast={() => null}>
        <meshPhysicalMaterial color="#C9607A" roughness={0.45} transmission={0.3} thickness={0.6} emissive="#6A1E33" emissiveIntensity={0.25} transparent opacity={0.6} depthWrite={false} />
      </mesh>
      {/* les lacunes : le syncytium ouvre les capillaires de la mère, le sang s'y répand */}
      <group ref={lacunes}>
        {Array.from({ length: 9 }).map((_, i) => (
          <mesh key={i} position={[Math.cos(i * 0.7) * (0.55 + 0.2 * hash(i)), (hash(i + 1) - 0.5) * 0.4, Math.sin(i * 0.7) * (0.55 + 0.2 * hash(i))]}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshPhysicalMaterial color="#C0261E" emissive="#7A0E0B" emissiveIntensity={0.5} roughness={0.25} clearcoat={0.6} />
          </mesh>
        ))}
      </group>
      <mesh ref={bouchon} position={[0, 0.03, 0]} raycast={() => null}>
        <sphereGeometry args={[1, 24, 12]} />
        <meshStandardMaterial color="#E9DCC2" roughness={0.7} />
      </mesh>
      <Etiquette position={[-2.3, 0.2, -0.6]}>{'épithélium de l’utérus'}</Etiquette>
      <Etiquette position={[2.0, -1.75, 0.1]}>{'stroma et capillaires de la mère (en coupe)'}</Etiquette>
      {j < 7.4 && <Etiquette position={[0, 1.35, 0]} fort>{'le blastocyste se pose par la masse interne'}</Etiquette>}
      {j >= 7.4 && j < 10 && <Etiquette position={[1.3, -0.55, 0.3]} couleur="#7A1E36" fort>{'syncytiotrophoblaste : il grignote la paroi'}</Etiquette>}
      {j >= 9 && <Etiquette position={[-1.2, -1.15, 0.3]} couleur="#7A0E0B">{'lacunes : le sang de la mère'}</Etiquette>}
      {j >= 10 && <Etiquette position={[0, 0.35, 0]}>{'la paroi se referme au-dessus'}</Etiquette>}
    </group>
  )
}

/* ================================================================ la gastrulation */

const BLEU = '#5B8FD0', ROUGE = '#D0553A', JAUNE = '#E1B33E'

export function SceneGastrula({ j }: { j: number }) {
  const epiblaste = useRef<InstancedMesh>(null)
  const hypo = useRef<InstancedMesh>(null)
  const meso = useRef<InstancedMesh>(null)
  const plongeurs = useRef<InstancedMesh>(null)
  const ligne = useRef<Mesh>(null)
  const chorde = useRef<Mesh>(null)
  const somites = useRef<Group>(null)
  const coeur = useRef<Mesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const geoCel = useMemo(() => sphereOrganique(3, 0.05, 4), [])
  const R = 1.55
  const DISQUE = useMemo(() => {
    const pts: Vector3[] = []
    const n = 1500
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt((i + 0.5) / n) * R, a = i * 2.39996
      const p = new Vector3(Math.cos(a) * r * 1.18, 0, Math.sin(a) * r * 0.9)
      if (p.z <= 0.03) pts.push(p) // en coupe le long de l'axe : la moitié arrière seulement
    }
    return pts
  }, [])
  const couleurs = useMemo(() => ({ endo: new Color(JAUNE).multiplyScalar(0.85), hypo: new Color('#E9CF86'), blanc: new Color('#FFFFFF') }), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const streak = lisse(14.5, 16, j) // la ligne primitive se creuse
    const gastr = lisse(15.5, 19.5, j) // les cellules plongent et s'étalent
    const neur = lisse(18.5, 21.5, j) // la plaque neurale se soulève en plis
    // l'épiblaste : des cellules en colonnes ; au centre, la plaque neurale se soulève de chaque côté de l'axe
    if (epiblaste.current) {
      DISQUE.forEach((p, i) => {
        const dx = Math.abs(p.z), dans = p.x < 0.6 // la moitié crâniale porte la plaque neurale
        const pli = dans ? neur * 0.32 * Math.exp(-((dx - 0.32) ** 2) / 0.02) : 0
        const sillon = streak * 0.07 * Math.exp(-(p.z ** 2) / 0.006) * (p.x > -0.2 ? 1 : 0)
        o.position.set(p.x, 0.12 + pli - sillon + 0.006 * Math.sin(t + i), p.z)
        o.scale.set(0.046, 0.085 + pli * 0.3, 0.046)
        o.updateMatrix(); epiblaste.current!.setMatrixAt(i, o.matrix)
      })
      epiblaste.current.instanceMatrix.needsUpdate = true
    }
    // l'hypoblaste, dessous, remplacé par l'endoderme définitif à partir du centre
    if (hypo.current) {
      DISQUE.forEach((p, i) => {
        o.position.set(p.x, -0.12, p.z)
        o.scale.set(0.045, 0.03, 0.045)
        o.updateMatrix(); hypo.current!.setMatrixAt(i, o.matrix)
        const remplace = gastr > Math.hypot(p.x / 1.18, p.z / 0.9) / R + 0.05
        hypo.current!.setColorAt(i, remplace ? couleurs.endo : couleurs.hypo)
      })
      hypo.current.instanceMatrix.needsUpdate = true
      if (hypo.current.instanceColor) hypo.current.instanceColor.needsUpdate = true
    }
    // le mésoderme : il part de la ligne primitive et s'étale entre les deux couches
    if (meso.current) {
      DISQUE.forEach((p, i) => {
        const front = gastr * R * 1.05
        const d = Math.hypot(p.x / 1.18, p.z / 0.9)
        const la = d < front && Math.abs(p.z) > 0.04
        o.position.set(p.x, 0.0, p.z)
        o.scale.setScalar(la ? 0.036 : 0)
        o.updateMatrix(); meso.current!.setMatrixAt(i, o.matrix)
      })
      meso.current.instanceMatrix.needsUpdate = true
    }
    // les cellules qui plongent par la ligne : elles descendent, puis partent sur les côtés
    if (plongeurs.current) {
      for (let i = 0; i < 40; i++) {
        const ph = (t * 0.35 + i / 40) % 1
        const x = -0.1 + 1.0 * hash(i)
        const cote = -1
        o.position.set(x, 0.08 - 0.12 * Math.min(1, ph * 3), cote * Math.max(0, ph - 0.33) * 0.9)
        o.scale.setScalar(gastr > 0.02 && gastr < 0.98 ? 0.05 : 0)
        o.updateMatrix(); plongeurs.current.setMatrixAt(i, o.matrix)
      }
      plongeurs.current.instanceMatrix.needsUpdate = true
    }
    if (ligne.current) { ligne.current.visible = streak > 0.02; ligne.current.scale.set(1, 1, 1 * streak) }
    if (chorde.current) { const c = lisse(17, 19, j); chorde.current.visible = c > 0.02; chorde.current.scale.set(c, 1, 1) }
    if (somites.current) {
      const n = Math.round(lisse(19.5, 23, j) * 5)
      somites.current.children.forEach((m, i) => { m.visible = (i >> 1) < n })
    }
    // le tube cardiaque, devant la tête, se met à battre vers le 22e jour
    if (coeur.current) {
      const c = lisse(20, 22, j)
      coeur.current.visible = c > 0.02
      const bat = j >= 21.8 ? Math.exp(-(((t * 1.6) % 1) ** 2) / 0.01) : 0
      coeur.current.scale.set(0.13 * c * (1 + 0.25 * bat), 0.3 * c, 0.13 * c * (1 + 0.25 * bat))
    }
  })

  return (
    <group rotation={[0.26, -0.25, 0]} position={[0, 0.35, 0]}>
      {/* la cavité amniotique au-dessus, la vésicule vitelline en dessous */}
      <mesh position={[0, 0.12, 0]} scale={[1.95, 1.0, 1.5]} raycast={() => null}>
        <sphereGeometry args={[1, 48, 24, Math.PI, Math.PI, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color="#CFE2F2" roughness={0.1} transmission={0.85} thickness={0.2} transparent opacity={0.18} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, -1.25, 0]} scale={[1.7, 1.15, 1.35]} raycast={() => null}>
        <sphereGeometry args={[1, 48, 32, Math.PI, Math.PI]} />
        <meshPhysicalMaterial color="#EFD38A" roughness={0.3} transmission={0.6} thickness={0.6} transparent opacity={0.32} side={DoubleSide} depthWrite={false} />
      </mesh>
      <instancedMesh ref={epiblaste} args={[geoCel, undefined, DISQUE.length]}>
        <meshPhysicalMaterial color={BLEU} roughness={0.4} transmission={0.2} thickness={0.3} sheen={0.5} sheenColor="#DDEBFF" />
      </instancedMesh>
      <instancedMesh ref={hypo} args={[geoCel, undefined, DISQUE.length]}>
        <meshPhysicalMaterial color="#FFFFFF" roughness={0.45} />
      </instancedMesh>
      <instancedMesh ref={meso} args={[geoCel, undefined, DISQUE.length]}>
        <meshPhysicalMaterial color={ROUGE} roughness={0.4} emissive="#5A1A0E" emissiveIntensity={0.2} />
      </instancedMesh>
      <instancedMesh ref={plongeurs} args={[geoCel, undefined, 40]}>
        <meshPhysicalMaterial color={ROUGE} roughness={0.35} emissive="#D0553A" emissiveIntensity={0.5} />
      </instancedMesh>
      {/* la ligne primitive, dans la moitié caudale, et le nœud à son extrémité */}
      <mesh ref={ligne} position={[0.5, 0.06, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
        <boxGeometry args={[0.05, 0.03, 1.1]} />
        <meshStandardMaterial color="#2A3E6A" roughness={0.6} />
      </mesh>
      <mesh ref={chorde} position={[-0.45, 0.0, 0]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
        <cylinderGeometry args={[0.035, 0.035, 1.1, 16]} />
        <meshStandardMaterial color="#B8C4C8" roughness={0.4} />
      </mesh>
      <group ref={somites}>
        {Array.from({ length: 10 }).map((_, i) => (
          <mesh key={i} position={[-0.05 + (i >> 1) * 0.15, 0.0, -0.2 - (i % 2) * 0.0]} geometry={geoCel} scale={[0.065, 0.06, 0.08]}>
            <meshPhysicalMaterial color="#C0442C" roughness={0.4} />
          </mesh>
        ))}
      </group>
      <mesh ref={coeur} position={[-1.55, -0.05, 0]} rotation={[0, 0, Math.PI / 2]} raycast={() => null}>
        <capsuleGeometry args={[1, 1, 8, 16]} />
        <meshPhysicalMaterial color="#C8322A" emissive="#E04A3A" emissiveIntensity={0.5} roughness={0.4} />
      </mesh>
      <Etiquette position={[0, 1.2, 0]} couleur="#2C4A7A">{'cavité amniotique'}</Etiquette>
      <Etiquette position={[0.3, -2.35, 0]} couleur="#5E4A08">{'vésicule vitelline'}</Etiquette>
      <Etiquette position={[-1.9, 0.25, 0.1]} couleur="#2C4A7A" fort>{'ectoderme (bleu)'}</Etiquette>
      {j >= 15.5 && <Etiquette position={[1.1, 0.45, 0.1]} couleur="#8A3A1A" fort>{'ligne primitive : les cellules plongent'}</Etiquette>}
      {j >= 16.5 && <Etiquette position={[1.95, -0.05, 0.1]} couleur="#8A3A1A">{'mésoderme (rouge)'}</Etiquette>}
      {j >= 17 && <Etiquette position={[-1.9, -0.25, 0.1]} couleur="#5E4A08">{'endoderme (jaune)'}</Etiquette>}
      {j >= 18.5 && <Etiquette position={[-0.6, 0.6, -0.6]} couleur="#2C4A7A">{'plaque neurale qui se plie'}</Etiquette>}
      {j >= 20 && <Etiquette position={[0.4, 0.3, -0.45]} couleur="#8A3A1A">{'somites'}</Etiquette>}
      {j >= 21 && <Etiquette position={[-1.9, -0.55, 0]} couleur="#B8431F" fort>{'le cœur bat'}</Etiquette>}
    </group>
  )
}


/* ================================================================ les vrais embryons */

/**
 * Les embryons de la collection Carnegie, reconstruits à partir de leurs coupes
 * histologiques (Virtual Human Embryo Project, NIH 3D, licence CC-BY).
 * Allégés pour le web (≈ 28 000 triangles chacun).
 */
export const MODELES_EMBRYON: { stade: number; jour: number; url: string; taille: string; rot: [number, number, number] }[] = [
  // les reconstructions n'ont pas toutes le même repère : on les tourne pour les voir de profil
  { stade: 12, jour: 30, url: '/models/embryon/embryon_cs12.glb', taille: '≈ 4 mm', rot: [Math.PI / 2, 0, 0] },
  { stade: 14, jour: 33, url: '/models/embryon/embryon_cs14.glb', taille: '≈ 6 mm', rot: [Math.PI / 2, 0, 0] },
  { stade: 16, jour: 39, url: '/models/embryon/embryon_cs16.glb', taille: '≈ 10 mm', rot: [Math.PI / 2, 0, 0] },
  { stade: 18, jour: 44, url: '/models/embryon/embryon_cs18.glb', taille: '≈ 14 mm', rot: [0, -Math.PI / 2, 0] },
  { stade: 20, jour: 49, url: '/models/embryon/embryon_cs20.glb', taille: '≈ 20 mm', rot: [0, -Math.PI / 2, 0] },
  { stade: 23, jour: 56, url: '/models/embryon/embryon_cs23.glb', taille: '≈ 30 mm', rot: [0, -Math.PI / 2, 0] },
]
MODELES_EMBRYON.forEach((m) => useGLTF.preload(m.url))

/** Un modèle scanné : centré, ramené à une taille donnée, avec une peau translucide. */
export function Scanne({ url, taille = 3, rot = [0, 0, 0] as [number, number, number], opacite = 1, peau = '#F0BBA6' }: { url: string; taille?: number; rot?: [number, number, number]; opacite?: number; peau?: string }) {
  const { scene } = useGLTF(url)
  const mat = useMemo(() => new MeshPhysicalMaterial({
    color: peau, roughness: 0.42, transmission: 0.35, thickness: 1.2, ior: 1.4, attenuationColor: new Color('#C8523E'), attenuationDistance: 1.5,
    sheen: 0.7, sheenColor: new Color('#FFE3D8'), clearcoat: 0.25, clearcoatRoughness: 0.4, transparent: true,
  }), [peau])
  const c = useMemo(() => {
    const m = scene.clone(true)
    m.traverse((o) => { const me = o as Mesh; if (me.isMesh) { me.geometry.computeVertexNormals(); me.material = mat } })
    const b = new Box3().setFromObject(m)
    const s = b.getSize(new Vector3()), ctr = b.getCenter(new Vector3())
    return { m, k: taille / Math.max(s.x, s.y, s.z), ctr }
  }, [scene, mat, taille])
  mat.opacity = opacite
  mat.depthWrite = opacite > 0.95
  return (
    <group rotation={rot} scale={c.k}>
      <group position={[-c.ctr.x, -c.ctr.y, -c.ctr.z]}><primitive object={c.m} /></group>
    </group>
  )
}

/** De 4 à 8 semaines : le vrai embryon du stade le plus proche, qui se fond dans le suivant. */
export function SceneEmbryonReel({ j }: { j: number }) {
  const M = MODELES_EMBRYON
  let k = 0
  while (k < M.length - 1 && j >= M[k + 1].jour) k++
  const a = M[k], b = M[k + 1]
  const f = b ? lisse(b.jour - 1.5, b.jour, j) : 0
  // la caméra « recule » : à l'écran il grossit doucement, en réalité il passe de 4 à 30 mm
  const taille = 2.4 + 1.0 * lisse(28, 58, j)
  const tourne = useRef<Group>(null)
  useFrame(({ clock }) => { if (tourne.current) tourne.current.rotation.y = Math.sin(clock.elapsedTime * 0.2) * 0.25 })
  return (
    <group ref={tourne}>
      <Scanne url={a.url} rot={a.rot} taille={taille} opacite={1 - f} />
      {b && f > 0.01 && <Scanne url={b.url} rot={b.rot} taille={taille} opacite={f} />}
      <Etiquette position={[0, taille * 0.6, 0]} fort>{`stade de Carnegie ${(f > 0.5 && b ? b : a).stade} · ${(f > 0.5 && b ? b : a).taille}`}</Etiquette>
    </group>
  )
}
