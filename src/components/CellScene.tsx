import { useMemo, useRef, type MutableRefObject, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Mesh, Vector3, type Group, type Object3D } from 'three'
import { ALL_PARTS, EXTRA_DESTINATIONS, type PartId, type Track } from '@/lib/cellCycle'
import { CargoMolecule } from '@/components/CargoMolecule'
import { buildCyclePath } from '@/lib/cyclePath'
import { cargoStateAt, templateKindFor } from '@/lib/cargoState'

const MODEL: Record<PartId, string> = {
  membrane: '/models/cell/membrane.glb',
  nucleus: '/models/cell/nucleus.glb',
  ribosomes: '/models/cell/ribosomes.glb',
  er: '/models/cell/er.glb',
  golgi: '/models/cell/golgi.glb',
  mitochondria: '/models/cell/mitochondria.glb',
  lysosomes: '/models/cell/lysosomes.glb',
  cytoskeleton: '/models/cell/cytoskeleton.glb',
}

/** Les pièces du retour : elles n'entrent pas dans le jeu de démontage, mais sans elles le cycle ne boucle pas. */
const RETURN_MODELS = [
  '/models/cell/pit.glb',
  '/models/cell/endosome.glb',
  '/models/cell/proteasome.glb',
]

ALL_PARTS.forEach((p) => useGLTF.preload(MODEL[p]))
RETURN_MODELS.forEach((m) => useGLTF.preload(m))

function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  const cloned = useMemo(() => {
    const copy = scene.clone(true)
    copy.traverse((child: Object3D) => {
      if (child instanceof Mesh) {
        child.castShadow = true
        child.receiveShadow = true
      }
    })
    return copy
  }, [scene])
  return <primitive object={cloned} />
}

/**
 * Une cellule vivante n'est jamais immobile : les mitochondries dérivent le long
 * des microtubules, les lysosomes sont agités de mouvement brownien, le
 * réticulum se remodèle en permanence. Chaque compartiment a donc sa propre
 * amplitude et sa propre fréquence — en phase, l'ensemble respirerait comme un
 * seul objet, ce qui serait pire que l'immobilité.
 *
 * Amplitudes en unités de scène, pour un rayon cellulaire de 10 : de quoi
 * animer sans déplacer un organite hors de sa place.
 */
const LIFE: Partial<Record<PartId, { bob: number; sway: number; spin: number; freq: number }>> = {
  mitochondria: { bob: 0.1, sway: 0.08, spin: 0.014, freq: 0.31 },
  lysosomes: { bob: 0.07, sway: 0.06, spin: 0.022, freq: 0.86 },
  er: { bob: 0.05, sway: 0.035, spin: 0.007, freq: 0.19 },
  cytoskeleton: { bob: 0.025, sway: 0.02, spin: 0.005, freq: 0.24 },
  membrane: { bob: 0.035, sway: 0, spin: 0, freq: 0.13 },
  nucleus: { bob: 0.02, sway: 0.015, spin: 0.003, freq: 0.11 },
}

function Alive({ life, seed, children }: {
  life?: { bob: number; sway: number; spin: number; freq: number }
  seed: number
  children: ReactNode
}) {
  const ref = useRef<Group>(null)
  useFrame((state) => {
    if (!ref.current || !life) return
    const e = state.clock.elapsedTime * life.freq + seed
    ref.current.position.set(Math.sin(e * 1.3) * life.sway, Math.sin(e) * life.bob, Math.cos(e * 0.8) * life.sway)
    ref.current.rotation.y = Math.sin(e * 0.6) * life.spin
    ref.current.rotation.z = Math.cos(e * 0.45) * life.spin
  })
  return <group ref={ref}>{children}</group>
}

function Organelle({ id, visible, seed }: { id: PartId; visible: boolean; seed: number }) {
  if (!visible) return null
  return (
    <Alive life={LIFE[id]} seed={seed}>
      <Model url={MODEL[id]} />
    </Alive>
  )
}

/** Phases parcourues par seconde, reprise de l'ancienne cadence (0,016 / 60 ms). */
const PHASE_PER_SECOND = 0.2667

function CycleClock({
  clock, track, playing, onProgress, onFinish,
}: {
  clock: MutableRefObject<number>
  track: Track
  playing: boolean
  onProgress: (t: number) => void
  onFinish: () => void
}) {
  const lastPush = useRef(0)
  useFrame((_, dt) => {
    if (!playing) return
    const total = track.entries.length
    const i = Math.min(Math.floor(clock.current), total - 1)
    // dt est borne : apres un onglet masque, il vaut plusieurs secondes et
    // ferait sauter le cargo d'un bout a l'autre de la cellule.
    const step = Math.min(dt, 0.05) * PHASE_PER_SECOND * (track.entries[i]?.speed ?? 1)
    clock.current = Math.min(total, clock.current + step)
    if (clock.current >= total) {
      onFinish()
      return
    }
    // L'interface n'a pas besoin de 60 images : le texte de phase et le
    // graphique se contentent de 10 Hz, et autant de rendus React en moins.
    const now = performance.now()
    if (now - lastPush.current > 100) {
      lastPush.current = now
      onProgress(clock.current)
    }
  })
  return null
}

interface CargoProps {
  track: Track
  clock: MutableRefObject<number>
  /** Phase courante : elle ne change que toutes les quelques secondes. */
  index: number
}

/** Le cargo qui traverse la cellule, dans l'état où chaque phase le laisse. */
function Cargo({ track, clock, index }: CargoProps) {
  const ref = useRef<Group>(null)
  const tmpl = useRef<Group>(null)
  const grow = useRef(1)
  const path = useMemo(() => buildCyclePath(track), [track])

  useFrame(() => {
    const st = cargoStateAt(track, clock.current, path)
    ref.current?.position.copy(st.position)
    grow.current = st.grow
    if (tmpl.current && st.template) {
      tmpl.current.position.copy(st.template.at)
      // La matrice s'efface en fin de phase au lieu de disparaître d'un coup.
      tmpl.current.scale.setScalar(st.template.fade)
    }
  })

  const entry = track.entries[index]
  if (!entry || entry.status === 'skip' || entry.status === 'stop') return null
  const templateKind = templateKindFor(entry.phase.n)

  return (
    <>
      {/* La matrice lue pendant cette phase : elle reste où elle est. */}
      {templateKind && (
        <group ref={tmpl}>
          <CargoMolecule kind={templateKind} />
        </group>
      )}
      <group ref={ref}>
        <CargoMolecule kind={entry.phase.energy.mol} growRef={grow} />
      </group>
      {/* Pendant la livraison, les deux autres sorties se montrent aussi. */}
      {entry.phase.n === '07' &&
        EXTRA_DESTINATIONS.map((dest, i) => (
          <mesh key={i} position={dest}>
            <sphereGeometry args={[0.3, 18, 14]} />
            <meshStandardMaterial
              color={i === 0 ? '#5F86D1' : '#B79BE8'}
              roughness={0.45}
              transparent
              opacity={0.6}
            />
          </mesh>
        ))}
    </>
  )
}

/** Marqueur là où le cycle s'est interrompu. */
function Halt({ position }: { position: [number, number, number] }) {
  const ref = useRef<Mesh>(null)
  useFrame((state) => {
    if (ref.current) ref.current.rotation.z = state.clock.elapsedTime * 1.4
  })
  return (
    <mesh ref={ref} position={position}>
      <torusGeometry args={[1.5, 0.16, 10, 28]} />
      <meshStandardMaterial color="#C0542F" emissive="#C0542F" emissiveIntensity={0.7} />
    </mesh>
  )
}

interface ControlsLike {
  target: Vector3
  update: () => void
}

/**
 * Le gros plan. On ne déplace que la cible et la distance : l'angle reste celui
 * que la personne a choisi à la souris, sinon la caméra lui arrache la vue.
 */
function CloseUp({ track, clock, active }: {
  track: Track
  clock: MutableRefObject<number>
  active: boolean
}) {
  const path = useMemo(() => buildCyclePath(track), [track])
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as ControlsLike | null
  const home = useRef(new Vector3(0, 0, 0))

  useFrame((_, dt) => {
    if (!controls) return
    const k = 1 - Math.pow(0.0015, dt)
    const i = Math.min(Math.floor(clock.current), track.entries.length - 1)
    const st = track.entries[i]?.status
    const here = active && st !== 'skip' && st !== 'stop' ? path.at(clock.current) : null
    const goal = here ?? home.current
    const wantDist = here ? 5.2 : 22

    controls.target.lerp(goal, k)
    const dir = camera.position.clone().sub(controls.target)
    const dist = dir.length() || 1
    dir.multiplyScalar((dist + (wantDist - dist) * k) / dist)
    camera.position.copy(controls.target).add(dir)
    controls.update()
  })
  return null
}

interface CellSceneProps {
  placed: PartId[]
  track: Track
  clock: MutableRefObject<number>
  /** Phase courante, issue de l'état React : elle change toutes les quelques secondes. */
  index: number
  playing: boolean
  running: boolean
  halted: boolean
  onProgress: (t: number) => void
  onFinish: () => void
  /** Suit le cargo de près au lieu de garder la cellule entière en vue. */
  closeUp?: boolean
}

export function CellScene({
  placed, track, clock, index, playing, running, halted, onProgress, onFinish, closeUp = false,
}: CellSceneProps) {
  const haltPosition = halted
    ? track.entries[track.entries.length - 1].phase.from
    : ([0, 0, 0] as [number, number, number])

  return (
    <group>
      {ALL_PARTS.map((id, i) => (
        <Organelle key={id} id={id} visible={placed.includes(id)} seed={i * 1.7} />
      ))}
      {placed.includes('membrane') &&
        RETURN_MODELS.map((url, i) => (
          <Alive key={url} life={{ bob: 0.05, sway: 0.04, spin: 0.015, freq: 0.52 }} seed={i * 2.3 + 0.9}>
            <Model url={url} />
          </Alive>
        ))}
      {running && <Cargo track={track} clock={clock} index={index} />}
      {halted && <Halt position={haltPosition} />}
      <CloseUp track={track} clock={clock} active={closeUp && running} />
      <CycleClock clock={clock} track={track} playing={playing} onProgress={onProgress} onFinish={onFinish} />
    </group>
  )
}
