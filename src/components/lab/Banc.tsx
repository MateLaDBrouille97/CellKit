import { Suspense, createContext, useContext, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Toile } from '@/components/Toile'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { RepeatWrapping, Vector3, type Mesh, type MeshPhysicalMaterial, type MeshBasicMaterial, type SkinnedMesh } from 'three'
import { LocalEnv } from '@/components/Stage3D'
import { OperateurCtx, operateurDepuis } from './Bras'
import { Audit, Cadrage, Cinematique } from './Audit'
import { paillasseTexture } from './kit'

/**
 * Le banc : la paillasse vue par l'opérateur.
 *
 * Tous les gestes s'y jouent à l'échelle réelle (1 unité = 10 cm), sous la
 * même lumière de plafonnier, avec des ombres douces. Chaque geste choisit
 * seulement où se tient l'œil et ce qu'il regarde.
 */

export interface Vue {
  /** Position de l'œil de l'opérateur. */
  oeil: [number, number, number]
  /** Ce qu'il regarde. */
  cible: [number, number, number]
  fov?: number
}

function Paillasse() {
  const tex = useMemo(() => {
    const t = paillasseTexture().clone()
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(5, 3.5)
    t.needsUpdate = true
    return t
  }, [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[16, 11]} />
        <meshStandardMaterial map={tex} roughness={0.8} metalness={0.02} />
      </mesh>
      <mesh position={[0, 2.6, -3.6]} receiveShadow>
        <planeGeometry args={[16, 5.2]} />
        <meshStandardMaterial color="#E7E7E1" roughness={0.95} />
      </mesh>
    </group>
  )
}

/** ?vue=x,y,z,cx,cy,cz déplace l'œil, pour vérifier un geste sous un autre angle. */
function vueDeLAdresse(vue: Vue): Vue {
  const v = new URLSearchParams(window.location.search).get('vue')?.split(',').map(Number)
  if (!v || v.length !== 6 || v.some((x) => !Number.isFinite(x))) return vue
  return { ...vue, oeil: [v[0], v[1], v[2]], cible: [v[3], v[4], v[5]] }
}

/** La durée de la boucle en cours : le fondu s'en sert pour masquer la reprise. */
const BoucleCtx = createContext<{ duree: number }>({ duree: 0 })

/**
 * Le fondu aux reprises : un voile de la couleur du fond, collé devant l'œil,
 * qui monte dans la dernière demi-seconde et redescend dans la première. Le
 * matériel qui doit revenir à sa place le fait derrière le voile.
 */
function FonduBoucle({ fond }: { fond: string }) {
  const { camera } = useThree()
  const boucle = useContext(BoucleCtx)
  const voile = useRef<Mesh>(null)
  const t = useHorloge()
  useFrame(() => {
    const m = voile.current
    if (!m) return
    const d = boucle.duree
    let o = 0
    if (d > 2) {
      const u = t.current % d
      o = u < 0.45 ? 1 - u / 0.45 : u > d - 0.45 ? (u - (d - 0.45)) / 0.45 : 0
      if (t.current < d) o = u > d - 0.45 ? o : 0 // pas de voile au tout premier départ
    }
    ;(m.material as MeshBasicMaterial).opacity = o
    m.visible = o > 0.003
    const devant = new Vector3(0, 0, -0.05).applyQuaternion(camera.quaternion)
    m.position.copy(camera.position).add(devant)
    m.quaternion.copy(camera.quaternion)
  })
  return (
    <mesh ref={voile} renderOrder={999}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color={fond} transparent opacity={0} depthTest={false} depthWrite={false} />
    </mesh>
  )
}

/**
 * ?verif=1 : toutes les secondes, on mesure les sommets réels (déformés) des
 * mains, et les segments des bras ; tout ce qui passe sous la paillasse est
 * signalé en console. C'est le contrôle qu'on fait avant de livrer.
 */
function Verification() {
  const { scene } = useThree()
  const actif = useMemo(() => new URLSearchParams(window.location.search).get('verif') === '1', [])
  const t = useRef(0)
  useFrame((_, dt) => {
    if (!actif) return
    t.current += dt
    if (t.current < 1) return
    t.current = 0
    const v = new Vector3()
    let pire = Infinity
    let sous = 0
    let total = 0
    scene.traverse((o) => {
      const m = o as SkinnedMesh
      if (!m.isSkinnedMesh || !m.visible) return
      const n = m.geometry.attributes.position.count
      for (let i = 0; i < n; i += 3) {
        m.getVertexPosition(i, v)
        v.applyMatrix4(m.matrixWorld)
        total++
        if (v.y < pire) pire = v.y
        if (v.y < -0.004) sous++
      }
    })
    console.info(`[verif] sommets de main testés ${total}, sous la paillasse ${sous}, plus bas ${pire.toFixed(3)}`)
  })
  return null
}

/**
 * Les verres et les liquides n'utilisent pas la « transmission » de three.js :
 * elle ne dessine que les objets opaques derrière elle, si bien qu'une lame
 * plongée dans un colorant, un tube dans un portoir, une coupe dans un verre
 * s'effaçaient. On convertit chaque matériau à transmission en transparence
 * classique : tout ce qui est derrière reste visible.
 */
function VerresVisibles() {
  const { scene } = useThree()
  const n = useRef(0)
  useFrame(() => {
    if (n.current++ % 20 !== 0) return
    scene.traverse((o) => {
      const m = o as Mesh
      if (!m.isMesh) return
      for (const mat of ([] as MeshPhysicalMaterial[]).concat(m.material as MeshPhysicalMaterial)) {
        if (!mat || mat.userData.verre !== undefined) continue
        const t = mat.transmission ?? 0
        mat.userData.verre = t
        if (t <= 0) continue
        mat.transmission = 0
        mat.transparent = true
        mat.opacity = Math.min(mat.opacity ?? 1, Math.max(0.22, 1 - t * 0.72))
        mat.depthWrite = false
        mat.needsUpdate = true
        m.renderOrder = Math.max(m.renderOrder, 1)
      }
    })
  })
  return null
}

export function Banc({ vue: vueParDefaut, children, fond = '#EEEDE7' }: { vue: Vue; children: ReactNode; fond?: string }) {
  const vue = useMemo(() => vueDeLAdresse(vueParDefaut), [vueParDefaut])
  const operateur = useMemo(() => operateurDepuis(vue.oeil, vue.cible), [vue])
  const boucle = useMemo(() => ({ duree: 0 }), [])
  return (
    <div className="h-full w-full" style={{ background: fond }}>
      <Toile shadows="soft" dpr={[1, 1.75]} gl={{ antialias: true }}
        camera={{ position: vue.oeil, fov: vue.fov ?? 32, near: 0.02, far: 80 }}>
        <color attach="background" args={[fond]} />
        <LocalEnv />
        <hemisphereLight args={['#F6F8FA', '#D8D2C6', 1.0]} />
        <directionalLight position={[1.2, 8, 2.6]} intensity={1.85} color="#FBFCFF" castShadow
          shadow-radius={6} shadow-mapSize-width={2048} shadow-mapSize-height={2048}
          shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4}
          shadow-camera-near={1} shadow-camera-far={18} shadow-bias={-0.0004} shadow-normalBias={0.015} />
        <directionalLight position={[-4, 3, 2]} intensity={0.45} color="#FFF4E6" />
        <Paillasse />
        {/* les ombres de contact : là où un doigt, un flacon, une boîte touchent ou frôlent la paillasse */}
        <ContactShadows position={[0, 0.003, 0.4]} scale={9} resolution={768} far={1.2} blur={2.4} opacity={0.5} color="#1E2622" frames={Infinity} />
        <OperateurCtx.Provider value={operateur}>
          <BoucleCtx.Provider value={boucle}>
            <Suspense fallback={null}>{children}</Suspense>
            <FonduBoucle fond={fond} />
            <Cinematique duree={() => boucle.duree} />
          </BoucleCtx.Provider>
        </OperateurCtx.Provider>
        <Verification />
        <Audit />
        <Cadrage />
        <VerresVisibles />
        <OrbitControls makeDefault target={vue.cible} enablePan={false}
          minDistance={1.2} maxDistance={10} minPolarAngle={0.25} maxPolarAngle={1.3}
          minAzimuthAngle={-1} maxAzimuthAngle={1} dampingFactor={0.08} />
      </Toile>
    </div>
  )
}

/* ------------------------------------------------------------ chronologie */

export type Cle = { t: number } & Record<string, number>

/** Le profil d'un geste humain : départ et arrivée sans à-coup. */
export const minJerk = (u: number) => u * u * u * (10 - 15 * u + 6 * u * u)

/** Interpole toutes les voies d'une suite de clés, au temps t. */
export function interpole(cles: Cle[], t: number): Record<string, number> {
  const out: Record<string, number> = {}
  if (t <= cles[0].t) return { ...cles[0] }
  for (let i = 0; i < cles.length - 1; i++) {
    const a = cles[i], b = cles[i + 1]
    if (t <= b.t) {
      const u = minJerk((t - a.t) / Math.max(1e-6, b.t - a.t))
      for (const k of Object.keys(a)) out[k] = a[k] + ((b[k] ?? a[k]) - a[k]) * u
      out.t = t
      return out
    }
  }
  return { ...cles[cles.length - 1] }
}

/**
 * Une suite de clés, où chaque clé ne dit que ce qui change : les voies non
 * mentionnées gardent leur valeur précédente.
 */
export function suite(depart: Record<string, number>, etapes: [number, Record<string, number>][]): Cle[] {
  let courant = { ...depart }
  const out: Cle[] = [{ t: 0, ...courant }]
  for (const [t, changement] of etapes) {
    courant = { ...courant, ...changement }
    out.push({ t, ...courant })
  }
  return out
}

/** L'heure du geste : réglable par l'adresse (?t=secondes) pour vérifier un instant précis. */
export function useHorloge() {
  const q = new URLSearchParams(window.location.search)
  const t = useRef(Number(q.get('t') ?? 0) || 0)
  // ?fige=1 : le temps reste à ?t= — pour vérifier un instant précis
  const fige = q.get('fige') === '1'
  // ?pas=0.04 : le temps avance d'un pas fixe à chaque image, quelle que soit la vitesse du rendu
  const pas = Number(q.get('pas') ?? 0)
  useFrame((_, dt) => { if (!fige) t.current += pas > 0 ? pas : Math.min(dt, 0.1) })
  return t
}

/**
 * Joue une chronologie en boucle et écrit l'état courant dans une référence,
 * à chaque image. Les objets la lisent dans leur propre useFrame.
 */
export function useChronologie(cles: Cle[]) {
  const horloge = useHorloge()
  const etat = useRef<Record<string, number>>({ ...cles[0] })
  const duree = cles[cles.length - 1].t
  // le fondu de reprise suit la plus longue chronologie de la scène
  const boucle = useContext(BoucleCtx)
  if (duree > boucle.duree) boucle.duree = duree
  useFrame(() => {
    etat.current = interpole(cles, horloge.current % duree)
    etat.current.temps = horloge.current
  })
  return etat
}

/**
 * Le tremblement physiologique : quelques dixièmes de millimètre à 8–12 Hz,
 * plus une dérive lente de la main. `appui` l'amortit quand le poignet est posé.
 */
export function tremble(t: number, graine = 0, appui = 1): [number, number, number] {
  const a = appui
  return [
    (Math.sin(t * 57.2 + graine) * 0.0016 + Math.sin(t * 73.5 + 1.3 + graine) * 0.001 + Math.sin(t * 2.1 + graine) * 0.004) * a,
    (Math.sin(t * 64.3 + 2 * graine) * 0.0009 + Math.sin(t * 1.3 + graine) * 0.002) * a,
    (Math.sin(t * 61.7 + 0.4 + graine) * 0.0014 + Math.sin(t * 69.1 + 2.1) * 0.001 + Math.sin(t * 1.7 + 1 + graine) * 0.003) * a,
  ]
}
