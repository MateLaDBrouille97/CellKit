import { Suspense, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import { CatmullRomCurve3, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, TubeGeometry, Vector3, type Group } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { tissueMaterial } from '@/components/Organ3D'
import { Etiquette } from '@/components/cortex/Cortex3D'
import { CellSim } from '@/components/CellSim'
import { SIM_VIEWS } from '@/components/SimDecor'
import { FlowArrow } from '@/components/FlowArrow'
import { SIMS } from '@/sim'

/**
 * Les deux sèves, de la plante entière au faisceau.
 *
 * PlanteSeves : le lis de départ (le même modèle que la page Organisme), tige
 * translucide. La sève brute (bleu) entre par les racines, monte dans la tige
 * et part dans chaque feuille et vers la fleur. La sève élaborée (or) part des
 * feuilles, qui fabriquent les sucres, et va vers ce qui consomme : la fleur en
 * haut, le bulbe et les racines en bas.
 *
 * FaisceauVivant : la coupe en long du faisceau (planche Xylème), simulée
 * cellule par cellule ; l'eau monte dans les vaisseaux morts, le sucre descend
 * dans les tubes criblés.
 */

const URL = '/models/plant/plante.glb'
useGLTF.preload(URL)
const BLEU = '#3D8FD9', OR = '#E1A92C'
const V = (x: number, y: number, z = 0) => new Vector3(x, y, z)

// les feuilles suivies : point d'attache sur la tige, puis pointe
const FEUILLES: [Vector3, Vector3][] = [
  [V(0.06, 2.62, 0), V(2.1, 2.72, -0.05)],
  [V(0.04, 3.32, 0.05), V(0.33, 3.52, 1.8)],
  [V(0.02, 4.02, 0), V(-1.55, 4.3, 0)],
  [V(0.08, 4.42, 0.05), V(1.55, 4.78, 0.8)],
  [V(0.06, 5.45, 0), V(1.5, 5.98, -0.4)],
  [V(0.04, 6.15, 0.05), V(0.68, 6.75, 1.2)],
  [V(0.02, 7.2, 0), V(1.05, 7.85, 0.3)],
]
const TRONC_BAS = [V(0.25, -0.45, 0.35), V(0.08, 0.5, 0.1), V(0.04, 1.3, 0), V(0.04, 2.6, 0)]
const TRONC = [V(0.04, 1.3, 0), V(0.04, 4.5, 0), V(0.03, 7.5, 0), V(-0.05, 9.0, 0), V(-0.1, 9.55, 0)]

function Courant({ pts, couleur, n, vitesse, actif, r = 0.075 }: { pts: Vector3[]; couleur: string; n: number; vitesse: number; actif: boolean; r?: number }) {
  const courbe = useMemo(() => new CatmullRomCurve3(pts), [pts])
  const fil = useMemo(() => new TubeGeometry(courbe, 40, 0.035, 6, false), [courbe])
  const im = useRef<InstancedMesh>(null)
  const geo = useMemo(() => new SphereGeometry(r, 10, 8), [r])
  const o = useMemo(() => new Object3D(), [])
  const p = useMemo(() => new Vector3(), [])
  useFrame(({ clock }) => {
    const m = im.current
    if (!m) return
    for (let i = 0; i < n; i++) {
      courbe.getPointAt((clock.elapsedTime * vitesse * (actif ? 1 : 0.35) + i / n) % 1, p)
      o.position.copy(p); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <mesh geometry={fil}><meshStandardMaterial color={couleur} transparent opacity={actif ? 0.55 : 0.18} depthWrite={false} /></mesh>
      <instancedMesh ref={im} args={[geo, undefined, n]} frustumCulled={false}>
        <meshStandardMaterial color={couleur} emissive={couleur} emissiveIntensity={actif ? 0.35 : 0} transparent opacity={actif ? 1 : 0.3} />
      </instancedMesh>
    </group>
  )
}

/** La vapeur d'eau qui quitte les feuilles par les stomates (transpiration). */
function Vapeur({ points }: { points: Vector3[] }) {
  const g = useRef<Group>(null)
  useFrame(({ clock }) => {
    g.current?.children.forEach((m, i) => {
      const k = i % points.length
      const f = (clock.elapsedTime * 0.5 + i / 9) % 1
      m.position.copy(points[k]).add(V(0.15 * Math.sin(i * 2.1 + f * 3), 0.2 + f * 1.1, 0))
      m.scale.setScalar(0.12 * (1 - f) + 0.02)
    })
  })
  return <group ref={g}>{Array.from({ length: points.length * 3 }, (_, i) => <mesh key={i}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#BBD8F2" transparent opacity={0.8} /></mesh>)}</group>
}

function Lis() {
  const { scene } = useGLTF(URL)
  const modele = useMemo(() => {
    const m = scene.clone(true)
    m.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      const me = o as Mesh
      const mat = tissueMaterial(me, me.material as MeshStandardMaterial) as MeshStandardMaterial
      // la tige et le sol en transparence : on voit les sèves passer
      if (o.name === 'Tige' || o.name === 'Sol' || o.name.startsWith('Tige_bulbe')) {
        const t = mat.clone(); t.transparent = true; t.opacity = o.name === 'Sol' ? 0.22 : 0.4; t.depthWrite = false
        me.material = t
      } else me.material = mat
    })
    return m
  }, [scene])
  return <primitive object={modele} />
}

export function PlanteSeves({ etape }: { etape: number }) {
  const brute = etape <= 2
  const elaboree = etape >= 3
  const bouts = useMemo(() => FEUILLES.map(([, b]) => b), [])
  return (
    <group position={[0, -4.6, 0]}>
      {/* la première étiquette HTML de cette scène reste vide au montage : on lui donne un porteur invisible */}
      <Html position={[0, 0, 0]} style={{ display: 'none' }}><span /></Html>
      <Suspense fallback={null}><Lis /></Suspense>
      {/* sève brute : des racines vers les feuilles et la fleur */}
      <Courant pts={TRONC_BAS} couleur={BLEU} n={5} vitesse={0.22} actif={brute} />
      <Courant pts={TRONC.map((v) => v.clone().add(V(-0.06, 0, 0.08)))} couleur={BLEU} n={18} vitesse={0.09} actif={brute} />
      {FEUILLES.map(([a, b], i) => <Courant key={'x' + i} pts={[a.clone().add(V(0, 0, 0.06)), a.clone().lerp(b, 0.5).add(V(0, 0.05, 0.06)), b]} couleur={BLEU} n={3} vitesse={0.25} actif={brute} r={0.06} />)}
      {/* sève élaborée : des feuilles vers la fleur, le bulbe, les racines */}
      {FEUILLES.map(([a, b], i) => <Courant key={'p' + i} pts={[b.clone().add(V(0, -0.06, -0.04)), a.clone().lerp(b, 0.5).add(V(0, -0.05, -0.06)), a.clone().add(V(0, 0, -0.06))]} couleur={OR} n={3} vitesse={0.25} actif={elaboree} r={0.06} />)}
      <Courant pts={[V(0.1, 6.2, -0.08), V(0.08, 7.8, -0.08), V(0.0, 8.9, -0.08), V(-0.1, 9.4, -0.05)]} couleur={OR} n={7} vitesse={0.18} actif={elaboree} />
      <Courant pts={[V(0.1, 7.2, -0.08), V(0.1, 4.5, -0.08), V(0.1, 2.0, -0.08), V(0.05, 1.1, -0.05), V(0.2, 0.2, -0.2), V(0.35, -0.4, -0.35)]} couleur={OR} n={16} vitesse={0.08} actif={elaboree} />
      {etape === 0 && <Vapeur points={bouts} />}
      {/* l'endroit agrandi à droite */}
      <mesh position={[0.04, 5.0, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.42, 0.03, 8, 40]} /><meshBasicMaterial color="#D4542A" /></mesh>
      <Etiquette position={[1.7, -0.5, 0]} fort={etape === 2} couleur={etape === 2 ? '#2F5389' : '#151A1A'}>racines : l’eau entre</Etiquette>
      <Etiquette position={[2.6, 3.2, 0]} fort={etape === 0 || etape === 3} couleur={etape === 3 ? '#A8582A' : etape === 0 ? '#2F5389' : '#151A1A'}>{etape === 3 ? 'feuilles : les sucres sont chargés' : 'feuilles : l’eau s’évapore'}</Etiquette>
      <Etiquette position={[1.6, 10.3, 0]} fort={etape === 4} couleur={etape === 4 ? '#A8582A' : '#151A1A'}>fleur : consomme les sucres</Etiquette>
      <Etiquette position={[-1.7, 1.2, 0]} fort={etape === 4} couleur={etape === 4 ? '#A8582A' : '#151A1A'}>bulbe : met en réserve</Etiquette>
    </group>
  )
}

/** La coupe en long du faisceau, simulée cellule par cellule (planche Xylème). */
export function FaisceauVivant({ etape }: { etape: number }) {
  const sim = useMemo(() => {
    const m = SIMS.xyleme()
    // on laisse le faisceau se former avant d'arriver : vaisseaux et tubes criblés en place
    for (let i = 0; i < 900; i++) m.step(1 / 30)
    return m
  }, [])
  const view = sim.view ?? SIM_VIEWS.xyleme
  const focus = etape <= 2 ? ['protoxyleme', 'metaxyleme'] : ['tube', 'compagne']
  return (
    <Stage3D fit={false} controls maxDistance={900} shadows={false} className="h-full w-full">
      <CellSim model={sim} view={view} gene={null} playing speed={2} focus={focus}>
        <FlowArrow from={[-1.6, 6, 6]} to={[-1.6, 52, 6]} color="#2F7FD1" side={1} radius={0.8}
          label="Xylème ↑" sub="sève brute : racines → feuilles et fleur" />
        <FlowArrow from={[-14.5, 54, 6]} to={[-14.5, 8, 6]} color="#C98A12" side={-1} radius={0.8}
          label="Phloème ↓" sub="sucres : feuilles → racines, bulbe" />
      </CellSim>
    </Stage3D>
  )
}

export function VuePlanteSeves({ etape }: { etape: number }) {
  return (
    <div className="relative h-full w-full">
      <Stage3D className="h-full w-full" shadows={false} margin={1.02} camera={[3, 2.5, 14]} controls maxDistance={60}>
        <PlanteSeves etape={etape} />
      </Stage3D>
      <span className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1.5 rounded-[2px] bg-[rgba(251,250,247,0.92)] px-2 py-1 text-[11.5px] text-ink">
        <span className="inline-block h-[10px] w-[10px] rounded-full border-2 border-accent" />l’anneau rouge sur la tige : le faisceau agrandi à droite
      </span>
    </div>
  )
}
