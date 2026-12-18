import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import {
  Box3, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D,
  SphereGeometry, Vector3,
} from 'three'
import { groupUnits, meshesOf, splitMesh, type Unit } from '@/lib/split'
import { Titres } from '@/components/Parcours3D'
import { FlowArrow } from '@/components/FlowArrow'
import { CELL_FRAME, type CellType, type Tissue } from '@/lib/descent'

/**
 * La vie, à l'échelle du tissu et de la cellule.
 *
 * Les vitesses sont celles de la littérature, en µm/s, et la scène est en µm :
 * une onde calcique à 20 µm/s traverse une assise de 80 µm en 4 s, comme sous
 * le microscope. Quand un phénomène est trop rapide (potentiel d'action) ou
 * trop lent (migration le long d'une villosité), on le dit dans la note de la
 * page plutôt que de le maquiller.
 */

const CALCIUM = new Color('#F2C14E')
const SPIKE = new Color('#D4542A')

/* ------------------------------------------------------------ particules -- */

export interface Particles {
  count: number
  color: string
  radius: number
  /** Durée d'un trajet, en secondes. */
  period: number
  /** Position le long du trajet t ∈ [0,1] pour la particule i. */
  path: (i: number, t: number, out: Vector3) => void
}

function ParticleField({ p, playing }: { p: Particles; playing: boolean }) {
  const ref = useRef<InstancedMesh>(null)
  const geo = useMemo(() => new SphereGeometry(1, 10, 8), [])
  const tmp = useMemo(() => ({ m: new Matrix4(), v: new Vector3() }), [])
  const clock = useRef(0)
  useFrame((_, dt) => {
    if (playing) clock.current += dt
    const mesh = ref.current
    if (!mesh) return
    for (let i = 0; i < p.count; i++) {
      const t = ((clock.current / p.period) + i / p.count) % 1
      p.path(i, t, tmp.v)
      // apparition et disparition en douceur aux deux bouts du trajet
      const s = p.radius * Math.min(1, t * 8, (1 - t) * 8)
      tmp.m.makeScale(s, s, s).setPosition(tmp.v)
      mesh.setMatrixAt(i, tmp.m)
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[geo, undefined, p.count]} frustumCulled={false}>
      <meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={0.55} roughness={0.4} />
    </instancedMesh>
  )
}

const rnd = (i: number, k = 1) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return x - Math.floor(x)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/* ---------------------------------------------------------------- tissus -- */

type Effect =
  | { kind: 'calcium'; speed: number }
  | { kind: 'beat'; speed: number; period: number }
  | { kind: 'peristalsis'; speed: number; period: number }
  | { kind: 'spikes' }
  | { kind: 'breath'; period: number; amp: number }
  | { kind: 'wiggle'; part: string }
  | { kind: 'stream'; part: string }
  | { kind: 'divide' }

interface Arrow {
  from: [number, number, number]; to: [number, number, number]
  color: string; label: string; sub?: string; side?: 1 | -1; radius?: number
}
interface LifeSpec {
  effects: Effect[]; particles?: Particles[]; arrows?: Arrow[]
  /** Des titres posés sur les assises du tissu, en fractions de sa boîte (0 à 1 sur chaque axe). */
  titres?: { frac: [number, number, number]; titre: string; sous?: string }[]
}

/** Coordonnées : celles des pièces glTF (Y vers le haut), en µm. */
const LIFE: Record<string, LifeSpec> = {
  intestin: {
    effects: [{ kind: 'calcium', speed: 20 }],
    particles: [{
      // absorption transcellulaire : du pôle apical vers le pôle basal
      count: 26, color: '#E9A23B', radius: 0.55, period: 9,
      path: (i, t, o) => o.set(lerp(-34, 34, rnd(i)), lerp(27, -1, t), lerp(-3, 3, rnd(i, 2))),
    }],
  },
  peau: { effects: [{ kind: 'calcium', speed: 25 }] },
  'intestin-muscle': { effects: [{ kind: 'peristalsis', speed: 30, period: 5 }, { kind: 'calcium', speed: 30 }] },
  amas: { effects: [{ kind: 'breath', period: 6, amp: 0.015 }] },
  cortex: { effects: [{ kind: 'spikes' }] },
  bhe: {
    effects: [{ kind: 'calcium', speed: 15 }],
    particles: [{
      // le sang file dans la lumière ; la barrière ne laisse presque rien sortir
      count: 40, color: '#C0392B', radius: 0.9, period: 6,
      path: (i, t, o) => {
        const a = rnd(i) * Math.PI * 2, r = 5 * Math.sqrt(rnd(i, 3))
        o.set(lerp(-48, 48, t), Math.sin(a) * r, Math.cos(a) * r)
      },
    }],
  },
  myocarde: { effects: [{ kind: 'beat', speed: 140, period: 1.2 }] },
  alveole: {
    effects: [{ kind: 'breath', period: 4, amp: 0.03 }, { kind: 'calcium', speed: 15 }],
    particles: [{
      // O₂ de l'air alvéolaire vers les capillaires
      count: 24, color: '#6FA8DC', radius: 0.5, period: 5,
      path: (i, t, o) => {
        const th = rnd(i) * Math.PI, ph = rnd(i, 2) * Math.PI / 2
        const r = lerp(18, 44, t)
        o.set(r * Math.cos(ph) * Math.cos(th), r * Math.sin(ph), r * Math.cos(ph) * Math.sin(th))
      },
    }],
  },
  hepatique: {
    effects: [{ kind: 'calcium', speed: 20 }],
    particles: [{
      count: 14, color: '#C0392B', radius: 1.6, period: 7,
      path: (i, t, o) => o.set(lerp(-55, 55, t), lerp(2, 40, rnd(i)), lerp(-3, 3, rnd(i, 2))),
    }, {
      // la bile part dans les canalicules, en sens inverse du sang
      count: 10, color: '#7FA55A', radius: 0.55, period: 9,
      path: (i, t, o) => o.set(lerp(55, -55, t), 11, (rnd(i) > 0.5 ? 1 : -1) * 17.5),
    }],
  },
  tubulaire: {
    effects: [{ kind: 'calcium', speed: 15 }],
    particles: [{
      // réabsorption : de la lumière vers le sang, à travers les cellules
      count: 30, color: '#E9A23B', radius: 0.5, period: 6,
      path: (i, t, o) => {
        const a = rnd(i) * Math.PI, r = lerp(8, 28, t)
        o.set(r * Math.cos(a), lerp(-7, 7, rnd(i, 2)), -r * Math.sin(a))
      },
    }],
  },
  gastrique: {
    effects: [{ kind: 'calcium', speed: 12 }],
    particles: [{
      // H⁺ pompés par les cellules pariétales vers la lumière, qui remontent
      count: 30, color: '#E05A5A', radius: 0.45, period: 7,
      path: (i, t, o) => {
        const a = rnd(i) * Math.PI
        const r = t < 0.3 ? lerp(10, 1.5, t / 0.3) : 1.5 * rnd(i, 4)
        const y = t < 0.3 ? lerp(24, 42, rnd(i, 2)) : lerp(lerp(24, 42, rnd(i, 2)), 66, (t - 0.3) / 0.7)
        o.set(r * Math.cos(a), y, -r * Math.sin(a))
      },
    }],
  },
  germinal: {
    effects: [{ kind: 'calcium', speed: 8 }],
    particles: [{
      // les spermatozoïdes libérés gagnent la lumière
      count: 10, color: '#9C8CC8', radius: 0.7, period: 12,
      path: (i, t, o) => {
        const a = lerp(1.0, 2.15, rnd(i)), r = lerp(33, 8, t)
        o.set(r * Math.cos(a), lerp(-3, 3, rnd(i, 2)), -r * Math.sin(a))
      },
    }],
  },
  parenchyme: {
    effects: [{ kind: 'stream', part: 'brush' }],
    titres: [
      { frac: [0, 0.97, 0.5], titre: 'Épiderme supérieur', sous: 'cuticule, pas de chloroplastes' },
      { frac: [0, 0.72, 0.5], titre: 'Parenchyme palissadique', sous: 'cellules serrées, riches en chloroplastes' },
      { frac: [0, 0.32, 0.5], titre: 'Parenchyme lacuneux', sous: 'cellules lâches, lacunes pleines d’air' },
      { frac: [0.5, 0.0, 0.5], titre: 'Épiderme inférieur et stomates', sous: 'le CO₂ (gris) entre par l’ostiole' },
    ],
    particles: [{
      // CO₂ qui entre par l'ostiole et diffuse dans les lacunes
      count: 22, color: '#8FA9B8', radius: 0.45, period: 6,
      path: (i, t, o) => o.set(lerp(0, lerp(-30, 30, rnd(i)), t), lerp(-4, 16, Math.sqrt(t)), lerp(-4, 4, rnd(i, 2))),
    }],
  },
  meristeme: { effects: [{ kind: 'divide' }, { kind: 'wiggle', part: 'gap' }] },
  xyleme: {
    effects: [],
    arrows: [
      { from: [-3, -32, 14], to: [-3, 34, 14], color: '#2F7FD1', side: -1, radius: 1.1,
        label: 'Xylème · sève brute ↑', sub: 'eau et sels : racines → feuilles' },
      { from: [27, 34, 12], to: [27, -32, 12], color: '#C98A12', side: 1, radius: 1.1,
        label: 'Phloème · sève élaborée', sub: 'sucres : feuilles → organes puits' },
    ],
    particles: [{
      // la sève brute monte, tirée par la transpiration
      count: 60, color: '#6FA8DC', radius: 0.7, period: 4,
      path: (i, t, o) => {
        const v = [-14, 0, 15][i % 3], r = [3, 4.5, 6][i % 3]
        const a = rnd(i) * Math.PI * 2, rr = r * Math.sqrt(rnd(i, 3))
        o.set(v + Math.cos(a) * rr, lerp(-40, 40, t), Math.sin(a) * rr)
      },
    }, {
      // la sève élaborée descend dans le tube criblé
      count: 14, color: '#E3B04B', radius: 0.6, period: 9,
      path: (i, t, o) => o.set(27 + lerp(-2, 2, rnd(i)), lerp(40, -40, t), lerp(-2, 2, rnd(i, 2))),
    }],
  },
  sporogene: {
    effects: [{ kind: 'wiggle', part: 'gap' }],
    particles: [{
      // le tapis nourrit les cellules mères : sécrétions vers la loge
      count: 28, color: '#D9A86B', radius: 0.55, period: 6,
      path: (i, t, o) => {
        const a = rnd(i) * Math.PI * 2, r = lerp(28, 12, t)
        o.set(r * Math.cos(a), lerp(-3, 3, rnd(i, 2)), -r * Math.sin(a))
      },
    }],
  },
}

export const lifeOf = (key: string) => LIFE[key]

function bump(x: number, w: number) {
  return Math.exp(-(x * x) / (w * w))
}

export function LiveTissue({ tissue, playing = true, arrows = true }: { tissue: Tissue; playing?: boolean; arrows?: boolean }) {
  const model = tissue.model!
  const urls = model.parts.map((p) => `/models/tissus/${model.prefix}_${p}.glb`)
  const gltfs = useGLTF(urls)
  const spec = LIFE[tissue.key] ?? { effects: [] }

  const built = useMemo(() => {
    const root = new Group()
    let units: Unit[] = []
    const loose: Record<string, Mesh[]> = {}
    const box = new Box3()
    gltfs.forEach((g, k) => {
      const part = model.parts[k]
      const ms = meshesOf(g.scene)
      ms.forEach((m) => box.expandByObject(m))
      const animated = spec.effects.some((e) => ('part' in e && e.part === part))
      if (part === 'cells') {
        const pieces = ms.flatMap((m) => splitMesh(m))
        units = groupUnits(pieces)
        units.forEach((u) => root.add(u.group))
      } else if (animated) {
        loose[part] = ms.flatMap((m) => splitMesh(m)).map((p) => p.mesh)
        loose[part].forEach((m) => { (m.userData as { home: Vector3 }).home = m.position.clone(); root.add(m) })
      } else {
        ms.forEach((m) => root.add(m))
      }
    })
    units.forEach((u) => {
      const mat = u.body.material as MeshStandardMaterial
      u.body.userData.base = mat.emissive.clone()
      u.body.userData.baseI = mat.emissiveIntensity
    })
    const lo = box.min.x, hi = box.max.x
    return { root, units, loose, lo, hi, box }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltfs])

  const clock = useRef(0)
  const flashes = useRef(new Map<Unit, number>())

  useFrame((_, dt) => {
    if (playing) clock.current += dt
    const t = clock.current
    const { units, lo, hi, loose, root } = built
    const span = hi - lo
    for (const u of units) {
      const m = u.body.material as MeshStandardMaterial
      let glow = 0, color = CALCIUM
      u.group.scale.set(1, 1, 1)
      for (const e of spec.effects) {
        const s = u.center.x - lo
        if (e.kind === 'calcium') {
          const travel = span + 40
          const front = (t * e.speed) % travel - 20
          glow = Math.max(glow, bump(s - front, 10) * 0.9)
        } else if (e.kind === 'beat') {
          const local = (t % e.period) - s / e.speed
          glow = Math.max(glow, bump(local - 0.05, 0.06))
          const c = bump(local - 0.25, 0.14)
          u.group.scale.x = 1 - 0.09 * c
          u.group.scale.z = 1 + 0.04 * c
        } else if (e.kind === 'peristalsis') {
          const travel = span + 60
          const front = ((t / e.period) * travel) % travel - 30
          const c = bump(s - front, 14)
          u.group.scale.y = 1 - 0.16 * c
          u.group.scale.z = 1 - 0.1 * c
        } else if (e.kind === 'spikes') {
          let f = flashes.current.get(u) ?? -10
          if (playing && Math.random() < dt * 0.35) { f = t; flashes.current.set(u, f) }
          glow = Math.max(glow, Math.exp(-(t - f) * 6))
          color = SPIKE
        } else if (e.kind === 'divide') {
          let f = flashes.current.get(u) ?? -10
          if (playing && Math.random() < dt * 0.04) { f = t; flashes.current.set(u, f) }
          const k = Math.exp(-(t - f) * 1.5)
          glow = Math.max(glow, k * 0.6)
          u.group.scale.y = 1 + 0.08 * k
        }
      }
      m.emissive.copy(glow > 0.02 ? color : (u.body.userData.base as Color))
      m.emissiveIntensity = glow > 0.02 ? glow : (u.body.userData.baseI as number)
    }
    for (const e of spec.effects) {
      if (e.kind === 'breath') {
        const k = 1 + e.amp * Math.sin((t / e.period) * Math.PI * 2)
        root.scale.setScalar(k)
      } else if (e.kind === 'wiggle' && loose[e.part]) {
        loose[e.part].forEach((m, i) => {
          m.rotation.z = Math.sin(t * 3 + i) * 0.25
          m.rotation.x = Math.cos(t * 2.3 + i * 1.7) * 0.15
        })
      } else if (e.kind === 'stream' && loose[e.part]) {
        loose[e.part].forEach((m, i) => {
          // stop-and-go : des courses de ~1 µm/s entrecoupées d'arrêts
          const home = m.userData.home as Vector3
          const ph = t * 0.35 + rnd(i) * 10
          const go = Math.max(0, Math.sin(ph))
          m.position.set(home.x + Math.sin(ph * 0.7 + i) * 1.2 * go, home.y + Math.cos(ph * 0.5 + i) * 0.6 * go, home.z)
        })
      }
    }
  })

  return (
    <group rotation={[0, Math.atan2(6, 9), 0]}>
      <primitive object={built.root} />
      {spec.particles?.map((p, i) => <ParticleField key={i} p={p} playing={playing} />)}
      {arrows && spec.arrows?.map((a, i) => <FlowArrow key={i} {...a} playing={playing} />)}
      {spec.titres && (
        <Titres items={spec.titres.map((x) => {
          const b = built.box, d = b.max.clone().sub(b.min)
          return { pos: [b.min.x + d.x * x.frac[0], b.min.y + d.y * x.frac[1], b.min.z + d.z * x.frac[2]] as [number, number, number], titre: x.titre, sous: x.sous }
        })} />
      )}
    </group>
  )
}

/* -------------------------------------------------------------- cellules -- */

interface Mover { mesh: Object3D; home: Vector3; phase: number }

function centerOf(o: Object3D) {
  return new Box3().setFromObject(o).getCenter(new Vector3())
}

/**
 * Une cellule vivante. Animale : mitochondries qui dérivent, lysosomes qui
 * sautent (mouvement saltatoire), vésicules du réticulum vers le Golgi puis
 * vers la membrane (sécrétion), et vésicules d'endocytose qui rentrent.
 * Végétale : cyclose — chloroplastes, mitochondries et dictyosomes portés
 * par le flux en « stop-and-go », vésicules du Golgi vers la paroi, échanges
 * par les plasmodesmes.
 */
export function LiveCell({
  type, files, dir, dimmed, playing = true, onHover, onPick,
}: {
  type: CellType; files: string[]; dir: string; dimmed: (file: string) => boolean; playing?: boolean
  /** Survol d'un organite : le nom de son fichier, ou null. */
  onHover?: (file: string | null) => void
  onPick?: (file: string, screen: { x: number; y: number }) => void
}) {
  const gltfs = useGLTF(files.map((f) => `${dir}/${f}.glb`))

  const built = useMemo(() => {
    const root = new Group()
    const byFile: Record<string, Object3D[]> = {}
    const movers: Record<string, Mover[]> = {}
    const centers: Record<string, Vector3> = {}
    const splitThese = {
      animale: ['mitochondria', 'lysosomes'],
      vegetale: ['chloroplastes', 'mitochondries', 'golgi'],
      bacterienne: ['ribosomes', 'plasmide'],
      fongique: ['mitochondries', 'golgi', 'gouttelettes', 'peroxysomes'],
    }[type]
    gltfs.forEach((g, k) => {
      const f = files[k]
      const ms = meshesOf(g.scene)
      ms.forEach((m) => {
        m.material = (Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone())
      })
      centers[f] = ms.length ? centerOf(ms[0]) : new Vector3()
      ms.forEach((m) => { m.userData.file = f })
      if (splitThese.includes(f)) {
        const units = groupUnits(ms.flatMap((m) => splitMesh(m)), 0.05)
        byFile[f] = units.map((u) => u.group)
        movers[f] = units.map((u, i) => ({ mesh: u.group, home: u.group.position.clone(), phase: rnd(i, k) * 10 }))
        units.forEach((u) => { u.group.traverse((o) => { o.userData.file = f }); root.add(u.group) })
      } else {
        byFile[f] = ms
        ms.forEach((m) => root.add(m))
      }
    })
    // les taches nucléaires : là où se regroupent les machines de l'épissage ; on les survole pour le voir
    const fNoyau = type === 'animale' ? 'nucleus' : type === 'bacterienne' ? null : 'noyau'
    if (fNoyau && byFile[fNoyau]?.length) {
      const bb = new Box3()
      byFile[fNoyau].forEach((m) => bb.expandByObject(m))
      const c = bb.getCenter(new Vector3()), t = bb.getSize(new Vector3())
      const r = Math.max(t.x, t.y, t.z)
      const mat = new MeshStandardMaterial({ color: '#6FCB8E', emissive: '#2F9B5A', emissiveIntensity: 0.7, roughness: 0.35 })
      const geo = new SphereGeometry(1, 18, 14)
      const taches = [[-0.18, 0.12, 0.2], [0.16, -0.1, 0.22], [0.05, 0.2, 0.18], [-0.08, -0.18, 0.24]]
      taches.forEach(([dx, dy, dz], i) => {
        const m = new Mesh(geo, mat)
        m.position.set(c.x + dx * r, c.y + dy * r, c.z + dz * Math.max(t.z, r * 0.4))
        m.scale.setScalar(r * (0.055 + 0.012 * (i % 2)))
        m.userData.file = 'taches'
        root.add(m)
      })
      byFile.taches = []
    }
    return { root, byFile, movers, centers }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltfs])

  // atténuer ce qui n'est pas l'organite choisi
  useEffect(() => {
    for (const [f, objs] of Object.entries(built.byFile)) {
      const dim = dimmed(f)
      for (const o of objs) {
        o.traverse((c) => {
          if (!(c instanceof Mesh)) return
          const mats = Array.isArray(c.material) ? c.material : [c.material]
          for (const m of mats as MeshStandardMaterial[]) {
            if (m.userData.o === undefined) { m.userData.o = m.opacity; m.userData.t = m.transparent }
            m.transparent = dim || (m.userData.t as boolean)
            m.opacity = dim ? 0.14 : (m.userData.o as number)
            m.depthWrite = !dim
            m.needsUpdate = true
          }
        })
      }
    }
  }, [built, dimmed])

  const clock = useRef(0)
  useFrame((_, dt) => {
    if (playing) clock.current += dt
    const t = clock.current
    const { movers } = built
    const drift = (list: Mover[] | undefined, amp: number, sp: number) => list?.forEach((m) => {
      m.mesh.position.set(
        m.home.x + Math.sin(t * sp + m.phase) * amp,
        m.home.y + Math.cos(t * sp * 0.8 + m.phase * 1.3) * amp * 0.6,
        m.home.z + Math.sin(t * sp * 0.6 + m.phase * 0.7) * amp * 0.3)
      m.mesh.rotation.z = Math.sin(t * sp * 0.5 + m.phase) * 0.2
    })
    // course puis pause : la signature des transports sur le cytosquelette
    const saltatory = (list: Mover[] | undefined, hop: number, cycle: number) => list?.forEach((m, i) => {
      const k = Math.floor((t + m.phase) / cycle)
      const f = ((t + m.phase) / cycle) % 1
      const step = Math.min(1, f / 0.35)                 // ~1/3 du temps en course
      const from = new Vector3(rnd(i, k) - 0.5, rnd(i, k + 7) - 0.5, 0).multiplyScalar(hop)
      const to = new Vector3(rnd(i, k + 1) - 0.5, rnd(i, k + 8) - 0.5, 0).multiplyScalar(hop)
      m.mesh.position.copy(m.home).add(from.lerp(to, step * step * (3 - 2 * step)))
    })
    if (type === 'animale') {
      drift(movers.mitochondria, 0.35, 0.4)
      saltatory(movers.lysosomes, 2.0, 2.5)
    } else if (type === 'bacterienne') {
      // pas de cytosquelette moteur : agitation thermique seulement
      drift(movers.ribosomes, 0.18, 3.2)
      drift(movers.plasmide, 0.4, 0.9)
    } else if (type === 'fongique') {
      saltatory(movers.mitochondries, 1.2, 3)
      saltatory(movers.golgi, 2.2, 2.4)
      drift(movers.gouttelettes, 0.3, 0.5)
      saltatory(movers.peroxysomes, 1.6, 2)
    } else {
      saltatory(movers.chloroplastes, 1.6, 4)
      saltatory(movers.mitochondries, 2.4, 2.6)
      saltatory(movers.golgi, 3.2, 2.2)
    }
  })

  const c = built.centers
  const particles: Particles[] = useMemo(() => {
    if (type === 'animale') {
      const er = c.er ?? new Vector3(), golgi = c.golgi ?? new Vector3(4, 0, 0)
      const pit = c.pit ?? new Vector3(9, 2, -1), endo = c.endosome ?? new Vector3(4, -2, -1)
      return [{
        // sécrétion : RE → Golgi → membrane, 1 à 3 µm/s (Golgi → surface)
        count: 14, color: '#F4C46A', radius: 0.22, period: 12,
        path: (i, t, o) => {
          const th = rnd(i) * Math.PI * 1.6 - 0.8
          const end = new Vector3(Math.cos(th) * 11, Math.sin(th) * 7.8, -1.2)
          if (t < 0.45) o.copy(er).lerp(golgi, t / 0.45)
          else o.copy(golgi).lerp(end, (t - 0.45) / 0.55)
          o.y += Math.sin(t * 9 + i) * 0.15
        },
      }, {
        // endocytose : de la fossette vers l'endosome
        count: 5, color: '#9EC4D8', radius: 0.25, period: 8,
        path: (_i, t, o) => { o.copy(pit).lerp(endo, t) },
      }]
    }
    if (type === 'bacterienne') return []
    if (type === 'fongique') {
      const golgi = c.golgi ?? new Vector3(2, 2, 0)
      return [{
        // vésicules vers le site du bourgeon : la croissance est polarisée
        count: 12, color: '#F4C46A', radius: 0.22, period: 6,
        path: (i, t, o) => {
          const end = new Vector3(10.2, lerp(-3, 3, rnd(i, 2)), lerp(-3, 3, rnd(i, 3)))
          o.copy(golgi).lerp(end, t)
        },
      }]
    }
    const golgi = c.golgi ?? new Vector3(), pd = c.plasmodesmes ?? new Vector3(11, 0, -2)
    return [{
      // vésicules du Golgi vers la paroi (matrice de la paroi)
      count: 12, color: '#F4C46A', radius: 0.25, period: 7,
      path: (i, t, o) => {
        const end = new Vector3(rnd(i) > 0.5 ? 10.8 : -10.8, lerp(-7, 7, rnd(i, 2)), lerp(-6, 0, rnd(i, 3)))
        o.copy(golgi).lerp(end, t)
      },
    }, {
      // passage par les plasmodesmes vers la cellule voisine
      count: 6, color: '#8FB3C2', radius: 0.22, period: 5,
      path: (i, t, o) => o.set(lerp(pd.x - 4, pd.x + 4, t), pd.y + lerp(-6, 6, rnd(i)), pd.z),
    }]
  }, [type, c])

  // L'organite sous le curseur : le premier touché qui n'est pas un décor.
  const SKIP = new Set(CELL_FRAME[type])
  const fileAt = (e: { intersections: { object: Object3D }[] }) => {
    // une tache nucléaire est dans le noyau : elle passe avant l'enveloppe qui l'entoure
    if (!dimmed('taches') && e.intersections.some((i) => i.object.userData.file === 'taches')) return 'taches'
    for (const i of e.intersections) {
      const f = i.object.userData.file as string | undefined
      if (f && !SKIP.has(f) && !dimmed(f)) return f
    }
    return null
  }
  const handlers = onHover || onPick ? {
    onPointerMove: (e: { stopPropagation: () => void; intersections: { object: Object3D }[] }) => {
      e.stopPropagation(); onHover?.(fileAt(e))
    },
    onPointerLeave: () => onHover?.(null),
    onClick: (e: { stopPropagation: () => void; delta: number; intersections: { object: Object3D }[]; nativeEvent: MouseEvent }) => {
      e.stopPropagation()
      if (e.delta > 4) return
      const f = fileAt(e)
      if (f) onPick?.(f, { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY })
    },
  } : {}

  return (
    <group {...handlers}>
      <primitive object={built.root} />
      {particles.map((p, i) => <ParticleField key={i} p={p} playing={playing} />)}
    </group>
  )
}
