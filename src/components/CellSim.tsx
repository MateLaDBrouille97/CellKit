import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import {
  BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, Group, LatheGeometry, Vector2, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera,
  Quaternion, SphereGeometry, TorusGeometry, BoxGeometry, Vector3, type Object3D,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { smooth, window4, type SimCell, type SimModel } from '@/sim/engine'

/**
 * Le rendu d'un tissu vivant : une cellule = un petit groupe 3D.
 *
 * Le modèle fixe où chaque cellule doit être ; ici on la fait glisser vers
 * cette place, respirer un peu, s'arrondir pour se diviser, s'étrangler (ou
 * construire une cloison, chez la plante), et on la colore par son type ou
 * par l'expression du gène choisi — comme un immunomarquage.
 */

// Silhouettes, toutes de taille 1 : la cellule les étire à ses dimensions.
function spindleGeo() {
  // fuseau : renflé au centre, effilé aux deux bouts, couché selon x
  const pts: Vector2[] = []
  for (let i = 0; i <= 16; i++) {
    const t = i / 16
    pts.push(new Vector2(0.5 * Math.pow(Math.sin(Math.PI * t), 0.8), t - 0.5))
  }
  return new LatheGeometry(pts, 18).rotateZ(Math.PI / 2)
}
function discGeo() {
  // globule rouge : profil biconcave d'Evans et Fung, face vers la caméra
  const pts: Vector2[] = []
  const n = 22
  for (let i = 0; i <= n; i++) {
    const r = (i / n) * 0.5
    const x = Math.min(1, r / 0.5)
    const h = 0.5 * Math.sqrt(Math.max(0, 1 - x * x)) * (0.207 + 2.003 * x * x - 1.123 * x * x * x * x)
    pts.push(new Vector2(r, h))
  }
  for (let i = n; i >= 0; i--) pts.push(new Vector2(pts[i].x, -pts[i].y))
  return new LatheGeometry(pts, 28).rotateX(Math.PI / 2)
}
const CAPS = new Map<number, BufferGeometry>()
/** Bâtonnet à bouts hémisphériques, couché selon x, de hauteur 1 et de
 *  longueur « aspect » : mis en cache par élongation, pour que les bouts
 *  restent ronds au lieu d'être étirés. */
function capsuleGeo(aspect: number) {
  const k = Math.max(1, Math.round(aspect * 4) / 4)
  let g = CAPS.get(k)
  if (!g) { g = new CapsuleGeometry(0.5, Math.max(0.001, k - 1), 6, 14).rotateZ(Math.PI / 2); CAPS.set(k, g) }
  return g
}

const GEO = {
  box: new RoundedBoxGeometry(1, 1, 1, 3, 0.22),
  ellipsoid: new SphereGeometry(0.5, 22, 16),
  spindle: spindleGeo(),
  disc: discGeo(),
  cone: new ConeGeometry(0.5, 1, 14).translate(0, 0, 0),
  sphere: new SphereGeometry(1, 16, 12),
  bar: new CylinderGeometry(0.5, 0.5, 1, 6),
  ring: new TorusGeometry(1, 0.06, 6, 24),
  slab: new BoxGeometry(1, 1, 1),
}
const GREY = new Color('#DEDAD2')
const FLASH = new Color('#FFE37A')
// origine des chromosomes en méiose : maternelle, paternelle
const MAT = new Color('#E0558C'), PAT = new Color('#2F7FD6'), CHR = new Color('#3D2F6B')
export const CHROMO_LEGEND = [{ color: '#E0558C', label: 'Chromosome d’origine maternelle' }, { color: '#2F7FD6', label: 'Chromosome d’origine paternelle' }]

interface Visual {
  root: Group
  body: Mesh
  twin: Mesh
  nucleus: Mesh
  chromos: Group
  plate: Mesh
  extras: Group
  pos: Vector3
  size: Vector3
  rot: number
  built: string
  seed: number
}

function mat(color: string, opts: Partial<MeshStandardMaterial> = {}) {
  return new MeshStandardMaterial({ color, roughness: 0.5, ...opts })
}

function mesh(geo: keyof typeof GEO, m: MeshStandardMaterial) {
  const x = new Mesh(GEO[geo], m)
  x.castShadow = false
  return x
}

/** Les détails qui disent le type : on les bâtit une fois par type. */
function buildExtras(v: Visual, c: SimCell, kind: string, list: string[] = [], tint = '#888888') {
  const g = v.extras
  g.clear()
  const r = (k: number) => {
    const x = Math.sin(v.seed * 91.7 + k * 13.1) * 43758.5
    return x - Math.floor(x)
  }
  // on ne bâtit que les détails dont ce tissu se sert
  const WANT: Record<string, string[]> = {
    peau: ['melanin', 'granule', 'dendrite', 'melanosome'],
    intestin: ['granule', 'brush', 'mucus', 'tuft'],
    meristeme: ['hair', 'caspary', 'lignin', 'statolith'],
  }
  const want = new Set(WANT[kind] ?? list)
  const add = (geo: keyof typeof GEO, color: string, name: string, opts: Partial<MeshStandardMaterial> = {}) => {
    if (!want.has(name)) return new Mesh()
    const m = mesh(geo, mat(color, opts))
    m.name = name
    g.add(m)
    return m
  }
  // coiffe de mélanine au-dessus du noyau
  add('sphere', '#4A2C1C', 'melanin')
  // grains : kératohyaline, granules de Paneth, d'entéroendocrine
  for (let i = 0; i < 7; i++) {
    const m = add('sphere', '#4E3F63', 'granule')
    m.userData.k = [r(i) - 0.5, r(i + 7) - 0.5, r(i + 14) - 0.5]
  }
  add('slab', '#9EC4D8', 'brush')                 // bordure en brosse
  add('sphere', '#F2F0F6', 'mucus', { roughness: 0.3 })
  for (let i = 0; i < 4; i++) add('bar', '#C0457F', 'tuft').userData.k = i
  add('bar', '#BFD99E', 'hair')                    // poil absorbant
  add('slab', '#8A3A1E', 'caspary')               // bande de Caspary
  for (let i = 0; i < 4; i++) add('ring', '#8A5A2A', 'lignin').userData.k = i
  for (let i = 0; i < 3; i++) add('sphere', '#F4EED8', 'statolith').userData.k = i
  // cils vibratiles, flagelle, noyau lobé, ostiole, callose, exine, crible
  for (let i = 0; i < 9; i++) add('bar', '#7FB7C9', 'cilia').userData.k = i
  for (let i = 0; i < 6; i++) add('bar', '#6E6A8E', 'flagellum').userData.k = i
  for (let i = 0; i < 4; i++) add('sphere', '#6A55A8', 'lobes').userData.k = i
  add('slab', '#2A2A2A', 'pore')
  add('sphere', '#F4F1E4', 'callose', { transparent: true, opacity: 0.35, depthWrite: false })
  add('sphere', '#E1B43C', 'exine', { transparent: true, opacity: 0.45, roughness: 0.8, depthWrite: false })
  for (let i = 0; i < 2; i++) add('slab', '#BFAE5A', 'sieve').userData.k = i
  for (let i = 0; i < 2; i++) add('slab', '#8C7A52', 'septa').userData.k = i
  // fibre musculaire : bandes A des sarcomères, noyaux sous le sarcolemme
  for (let i = 0; i < 44; i++) add('slab', '#7A2A22', 'striae', { roughness: 0.6 }).userData.k = i
  for (let i = 0; i < 12; i++) add('sphere', '#5E4A9A', 'myonuclei', { roughness: 0.35 }).userData.k = i
  // prolongements génériques (astrocyte, microglie, oligodendrocyte, podocyte)
  for (let i = 0; i < 6; i++) {
    const m = add('bar', tint, 'process')
    const a = i * (Math.PI / 3) + r(i) * 0.5
    m.userData.a = a; m.userData.len = 0.6 + r(i + 5) * 0.6
  }
  // prolongements des cellules dendritiques (mélanocyte, Langerhans)
  if (c.type === 'melanocyte' || c.type === 'langerhans') {
    for (let i = 0; i < 5; i++) {
      const m = add('bar', c.type === 'melanocyte' ? '#5C3A28' : '#4E8FB5', 'dendrite')
      const a = (c.type === 'melanocyte' ? 0.35 : -0.6) + i * (Math.PI / 5) + r(i) * 0.3
      const len = 7 + r(i + 3) * 6
      m.scale.set(0.5, len, 0.5)
      m.position.set(Math.cos(a) * len / 2, Math.sin(a) * len / 2, 0)
      m.rotation.z = a - Math.PI / 2
      // mélanosomes qui voyagent le long du prolongement
      if (c.type === 'melanocyte') {
        for (let j = 0; j < 2; j++) {
          const dot = add('sphere', '#3B2418', 'melanosome')
          dot.userData.a = a; dot.userData.len = len; dot.userData.ph = r(i * 2 + j)
        }
      }
    }
  }
  v.built = c.type
}

function makeVisual(c: SimCell, kind: string, list: string[] = [], tint = '#888888'): Visual {
  const root = new Group()
  const body = mesh('box', mat('#ffffff', { transparent: true, roughness: 0.42 }))
  const twin = mesh('box', body.material as MeshStandardMaterial)
  twin.visible = false
  const nucleus = mesh('sphere', mat('#7C68B8', { roughness: 0.35 }))
  // les chromosomes ne sont bâtis qu'à la première division (voir plus bas)
  const chromos = new Group()
  const plate = mesh('slab', mat('#EEE4A8', { emissive: new Color('#EEE4A8'), emissiveIntensity: 0.3 }))
  plate.visible = false
  const extras = new Group()
  root.add(body, twin, nucleus, chromos, plate, extras)
  for (const o of [body, twin, nucleus]) o.userData.cellId = c.id
  const v: Visual = {
    root, body, twin, nucleus, chromos, plate, extras,
    pos: new Vector3(c.x, c.y, c.z), size: new Vector3(c.w, c.h, c.d), rot: c.rot,
    built: '', seed: c.id,
  }
  buildExtras(v, c, kind, list, tint)
  return v
}

function colourOf(model: SimModel, c: SimCell, gene: string | null, out: Color) {
  const base = model.types[c.type]?.color ?? '#CCCCCC'
  if (!gene) return out.set(base)
  const g = model.genes.find((x) => x.key === gene)
  const e = c.expr[gene] ?? 0
  return out.copy(GREY).lerp(new Color(g?.color ?? '#D4542A'), e)
}


/** Les colorations : ce que la simulation devient quand on la regarde comme
 *  une préparation sous le microscope. Chaque mode ne retient que ce que la
 *  technique révèle — c'est le point : un colorant montre peu, mais clairement. */
export type StainMode = 'he' | 'if-muscle' | 'carmin-vert' | 'orceine' | 'gram'

/** Teinte du noyau selon la coloration (null : le noyau n'est pas révélé). */
const STAIN_NUC: Record<StainMode, string | null> = {
  he: '#54307F', 'if-muscle': '#3F63D8', 'carmin-vert': null, orceine: '#5A1E4A', gram: null,
}

/** Les parois ou protéines que chaque coloration met en avant. */
function stainOf(stain: StainMode, type: string, out: Color): { emissive: number } {
  const t = type.toLowerCase()
  if (stain === 'if-muscle') {
    // immunofluorescence : seules les myosines marquées sortent du noir
    if (t === 'lente') return (out.set('#2BBF86'), { emissive: 0.9 })
    if (t === 'rapide' || t === 'myotube') return (out.set('#E8452F'), { emissive: 0.9 })
    if (t === 'satellite' || t === 'activee') return (out.set('#E05AC8'), { emissive: 0.7 })
    return (out.set('#1F2A2E'), { emissive: 0 })
  }
  if (stain === 'carmin-vert') {
    // vert : lignine ; rose : cellulose
    const ligneux = t.includes('xyleme') || t.includes('vaisseau') || t === 'fibre' || t.includes('tracheide')
    return (out.set(ligneux ? '#2F7A52' : '#D8769E'), { emissive: 0 })
  }
  if (stain === 'gram') {
    // la paroi décide : épaisse, elle retient le violet
    const neg = t.includes('coli') || t.includes('mobile') || t.includes('gram')
    return (out.set(neg ? '#C94A72' : '#4B3C9E'), { emissive: 0 })
  }
  if (stain === 'orceine') {
    // l'écrasement ne colore que la chromatine : le reste reste pâle
    return (out.set('#EDE3E6'), { emissive: 0 })
  }
  // hématoxyline-éosine : le cytoplasme rose, les noyaux violets
  const pale = t.includes('goblet') || t.includes('mucus') || t.includes('calici')
  return (out.set(pale ? '#EFE4EC' : '#E09BAE'), { emissive: 0 })
}

export interface SimView { cx: number; cy: number; w: number; h: number }

export function CellSim({
  model, view, gene, playing = true, speed = 1, stain, onHover, onPick, children, focus,
}: {
  /** Les types mis en avant par le récit : les autres s'estompent. */
  focus?: string[] | null
  model: SimModel
  view: SimView
  gene: string | null
  /** Regarder la coupe comme une préparation colorée, pas comme un schéma. */
  stain?: StainMode
  playing?: boolean
  speed?: number
  onHover?: (c: SimCell | null) => void
  onPick?: (c: SimCell, screen: { x: number; y: number }) => void
  children?: React.ReactNode
}) {
  const group = useMemo(() => new Group(), [])
  const visuals = useRef(new Map<number, Visual>())
  const clock = useRef(0)
  const tmp = useMemo(() => new Color(), [])
  const hoverId = useRef<number | null>(null)

  // Caméra : de face, un peu en surplomb, cadrée sur la coupe en laissant
  // de la place aux panneaux de chaque côté.
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const controls = useThree((s) => s.controls) as unknown as { target: Vector3; update: () => void } | null
  useEffect(() => {
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    const aspect = size.width / size.height
    // la coupe doit tenir entre les deux panneaux et sous la barre du haut
    // ce qui reste visible : sur grand écran, les panneaux mangent la moitié de la largeur ; en haut
    // la légende du récit, en bas la barre et la bande. Sur tablette et téléphone la scène est seule.
    const compact = size.width < 1024
    const libre = compact ? 0.94 : 0.5
    const haut = compact ? 0.2 : 0.21, bas = compact ? 0.03 : 0.25
    const utile = 1 - haut - bas
    const dist = Math.max(view.h / (2 * tan * utile), view.w / (2 * tan * aspect * libre))
    // le centre de la coupe tombe au milieu de la bande utile
    const ty = view.cy + (haut + utile / 2 - 0.5) * 2 * dist * tan
    camera.position.set(view.cx + dist * 0.16, ty + dist * 0.08, dist)
    camera.near = 0.5; camera.far = dist * 6
    camera.updateProjectionMatrix()
    if (controls) { controls.target.set(view.cx, ty, 0); controls.update() }
    else camera.lookAt(view.cx, ty, 0)
  }, [camera, size, controls, view])

  useEffect(() => () => { visuals.current.clear() }, [model])

  // particules et segments : instanciés, mis à jour à chaque image
  const parts = useMemo(() => {
    const im = new InstancedMesh(GEO.sphere, new MeshStandardMaterial({ roughness: 0.4 }), 900)
    im.count = 0; im.frustumCulled = false
    im.raycast = () => {}
    return im
  }, [])
  const links = useMemo(() => {
    const im = new InstancedMesh(GEO.bar, new MeshStandardMaterial({ roughness: 0.5 }), 900)
    im.count = 0; im.frustumCulled = false
    im.raycast = () => {}
    return im
  }, [])
  const M4 = useMemo(() => new Matrix4(), [])
  const Q = useMemo(() => new Quaternion(), [])
  const UP = useMemo(() => new Vector3(0, 1, 0), [])
  const DIR = useMemo(() => new Vector3(), [])
  const POS = useMemo(() => new Vector3(), [])
  const SCL = useMemo(() => new Vector3(), [])
  const COL = useMemo(() => new Color(), [])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    if (playing) { model.step(dt * speed); clock.current += dt * speed }
    const T = clock.current
    const k = 1 - Math.exp(-dt * 6)
    const alive = new Set<number>()
    for (const c of model.cells) {
      alive.add(c.id)
      let v = visuals.current.get(c.id)
      if (!v) {
        v = makeVisual(c, model.key, model.extras, model.types[c.type]?.color)
        visuals.current.set(c.id, v)
        group.add(v.root)
      }
      if (v.built !== c.type && (c.type === 'melanocyte' || c.type === 'langerhans' || model.extras?.includes('process')))
        buildExtras(v, c, model.key, model.extras, model.types[c.type]?.color)
      v.pos.lerp(new Vector3(c.x, c.y, c.z), k)
      v.size.lerp(new Vector3(c.w, c.h, c.d), k)
      v.rot += (c.rot - v.rot) * k
      // un tissu vivant ne se tient jamais tout à fait immobile
      const breath = 1 + Math.sin(T * 1.3 + c.id * 0.7) * 0.015
      v.root.position.set(v.pos.x + Math.sin(T * 0.9 + c.id) * 0.06, v.pos.y + Math.cos(T * 0.8 + c.id * 1.3) * 0.05, v.pos.z)
      v.root.rotation.z = v.rot

      const m = c.mitosis
      const w = v.size.x, h = v.size.y, d = v.size.z
      // silhouette du type (elle peut changer : l'érythroblaste devient disque)
      const shape = model.types[c.type]?.shape ?? 'box'
      const sameUnit = shape === 'capsule'
      const geo = shape === 'capsule' ? capsuleGeo(w / Math.max(h, 0.01))
        : shape === 'sphere' ? GEO.ellipsoid : shape === 'box' ? GEO.box : GEO[shape]
      if (v.body.geometry !== geo) { v.body.geometry = geo; v.twin.geometry = geo }
      const bodyMat = v.body.material as MeshStandardMaterial
      if (stain) {
        const { emissive } = stainOf(stain, c.type, tmp)
        bodyMat.color.copy(tmp)
        bodyMat.emissive.copy(tmp)
        bodyMat.emissiveIntensity = emissive
      } else {
        colourOf(model, c, gene, tmp)
        bodyMat.color.copy(tmp)
        bodyMat.emissiveIntensity = 0
      }
      const hollow = c.extra.hollow ?? 0
      bodyMat.opacity = (1 - c.dying) * (gene ? 0.92 : 0.86) * (1 - 0.75 * hollow)
      // une cellule qui se divise devient translucide : on doit voir ses chromosomes
      if (c.mitosis) bodyMat.opacity *= 0.5
      // le récit éteint ce dont il ne parle pas, sans le cacher
      const eteinte = !!focus && !focus.includes(c.type)
      if (eteinte) bodyMat.opacity *= 0.16
      bodyMat.depthWrite = bodyMat.opacity > 0.6
      bodyMat.emissive.copy(tmp).multiplyScalar(gene ? 0.35 * (c.expr[gene] ?? 0) : 0.04)
      const flash = c.extra.flash ?? 0
      if (flash > 0) bodyMat.emissive.lerp(FLASH, Math.min(1, flash) * 0.8)
      if (hoverId.current === c.id) bodyMat.emissive.set('#D4542A').multiplyScalar(0.35)

      // ------------------------------------------------ division ---
      let bw = w, bh = h
      v.twin.visible = false
      v.plate.visible = false
      v.chromos.visible = false
      const ax = m ? Math.cos(m.axis) : 1, ay = m ? Math.sin(m.axis) : 0
      // axe dans le repère de la cellule
      const la = m ? m.axis - c.rot : 0
      const lx = Math.cos(la), ly = Math.sin(la)
      void ax; void ay
      const fission = m?.kind === 'scission'
      if (m && fission) {
        // scission binaire : pas de chromosomes condensés, pas d'arrondi ; un
        // anneau (FtsZ) se resserre au milieu et la cellule s'étrangle en deux
        const f = smooth(0.3, 1, m.t)
        const L = w / 2 + h * 0.35 * (1 - f)
        const g2 = sameUnit ? capsuleGeo(L / Math.max(h, 0.01)) : v.body.geometry
        v.body.geometry = g2; v.twin.geometry = g2
        v.twin.visible = true
        const off = (w / 4) * (0.92 + 0.12 * f)
        if (sameUnit) { v.body.scale.set(h, h, d); v.twin.scale.set(h, h, d) }
        else { v.body.scale.set(L, h, d); v.twin.scale.set(L, h, d) }
        v.body.position.set(-lx * off, -ly * off, 0)
        v.twin.position.set(lx * off, ly * off, 0)
        if (m.t > 0.08 && m.t < 0.9) {
          v.plate.visible = true
          v.plate.position.set(0, 0, 0)
          v.plate.rotation.z = la
          v.plate.scale.set(0.35, h * (1 - 0.75 * f), d * (1 - 0.75 * f))
        }
      } else if (m) {
        const t = m.t
        if (!model.plant && !m.noCyto) {
          // la cellule animale s'arrondit pour se diviser
          const round = smooth(0, 0.2, t) * (1 - smooth(0.92, 1, t))
          const r0 = (w + h) / 2 * 0.9
          bw = w + (r0 - w) * round
          bh = h + (r0 - h) * round
        }
        v.chromos.visible = t > 0.04 && t < 0.97
        const sep = smooth(0.45, 0.72, t)
        const align = smooth(0.18, 0.4, t)
        const s = Math.min(bw, bh)
        if (v.chromos.children.length === 0) {
          for (let i = 0; i < 16; i++) v.chromos.add(mesh('bar', mat('#3D2F6B', { roughness: 0.4 })))
        }
        const kind = m.kind ?? 'mitose'
        const mask = c.data.mask ?? 0
        v.chromos.children.forEach((bb, j) => {
          const tip = j >= 8, i = j % 8
          const b = bb as Mesh
          const pair = i % 4, half = i < 4 ? -1 : 1
          const bm = b.material as MeshStandardMaterial
          let org = -1
          if (kind === 'meiose1') org = ((mask >> pair) & 1) ^ (half > 0 ? 1 : 0)
          else if (kind === 'meiose2') org = (mask >> pair) & 1
          if (tip) {
            // crossing-over : un bout échangé avec l'homologue
            const show = kind === 'meiose1' ? t > 0.16 : kind === 'meiose2' && half > 0
            b.visible = show
            if (!show) return
            bm.color.copy(org ? MAT : PAT)
          } else {
            b.visible = true
            bm.color.copy(org < 0 ? CHR : org ? PAT : MAT)
          }
          // prophase : dispersés ; métaphase : sur la plaque ; anaphase : aux pôles
          const jx = Math.sin(v.seed + i * 2.1) * 0.25 * s * (1 - align)
          const jy = Math.cos(v.seed + i * 1.7) * 0.25 * s * (1 - align)
          const along = half * (0.03 + sep * 0.32) * s
          const across = (pair - 1.5) * 0.16 * s
          // en prophase I, les homologues s'apparient (synapsis)
          const syn = kind === 'meiose1' ? window4(0.06, 0.2, 0.45, 0.6, t) : 0
          const along2 = along * (1 - 0.6 * syn)
          const px = jx + lx * along2 - ly * across, py = jy + ly * along2 + lx * across
          const thick = 0.1 * s * smooth(0.02, 0.2, t) * (kind === 'meiose1' ? 1.25 : 1)
          b.rotation.z = la
          if (tip) {
            const dx = -Math.sin(la), dy = Math.cos(la)
            b.position.set(px + dx * 0.08 * s, py + dy * 0.08 * s, d * 0.2 + 0.05)
            b.scale.set(thick * 1.05, 0.07 * s, thick * 1.05)
          } else {
            b.position.set(px, py, d * 0.2)
            b.scale.set(thick, 0.22 * s, thick)
          }
        })
        if (model.plant) {
          // pas d'étranglement : une cloison pousse du centre vers les bords
          if (t > 0.62) {
            v.plate.visible = true
            const grow = smooth(0.62, 1, t)
            v.plate.position.set(0, 0, 0)
            v.plate.rotation.z = la + Math.PI / 2
            v.plate.scale.set(0.25, (Math.abs(lx) > 0.5 ? h : w) * grow, d * 0.95)
          }
        } else if (t > 0.72 && !m.noCyto) {
          // sillon de division : deux moitiés qui se séparent
          const f = smooth(0.72, 1, t)
          v.twin.visible = true
          const halfAlong = (Math.abs(lx) > 0.5 ? bw : bh) / 2
          const sx = Math.abs(lx) > 0.5 ? bw * (1 - 0.5 * f) : bw
          const sy = Math.abs(lx) > 0.5 ? bh : bh * (1 - 0.5 * f)
          v.body.scale.set(sx * breath, sy * breath, d)
          v.twin.scale.copy(v.body.scale)
          v.body.position.set(-lx * halfAlong / 2 * f, -ly * halfAlong / 2 * f, 0)
          v.twin.position.set(lx * halfAlong / 2 * f, ly * halfAlong / 2 * f, 0)
        }
      }
      if (!fission && (!m || model.plant || m.t <= 0.72 || m.noCyto)) {
        if (sameUnit) v.body.scale.set(bh * breath, bh * breath, d)
        else v.body.scale.set(bw * breath, bh * breath, d)
        v.body.position.set(0, 0, 0)
      }

      // ------------------------------------------------ noyau ---
      const nr = model.plant ? 1.05 * c.nucleus : Math.min(w, h) * 0.3 * c.nucleus
      const nucleusOn = c.nucleus > 0.02 && (!m || fission || m.t < 0.06 || m.t > 0.97)
      v.nucleus.visible = nucleusOn
      v.nucleus.scale.set(nr, nr * (h < w ? Math.max(0.45, h / w) : 1), nr * 0.9)
      v.nucleus.position.set((c.extra.nucX ?? 0) * w, model.key === 'intestin' ? -h * 0.18 : (c.extra.nucY ?? 0) * h, d * 0.05)
      const lobed = (c.extra.lobes ?? 0) >= 2 && nucleusOn
      if (lobed) v.nucleus.visible = false
      const nm = v.nucleus.material as MeshStandardMaterial
      nm.opacity = 1 - c.dying; nm.transparent = c.dying > 0
      // noyau haploïde : sa teinte dit la part maternelle / paternelle reçue
      const teinteNoyau = stain ? STAIN_NUC[stain] : null
      if (stain) {
        // un noyau que la technique ne révèle pas ne se voit pas
        nm.color.set(teinteNoyau ?? '#C9BFC2')
        nm.opacity = (1 - c.dying) * (teinteNoyau ? 1 : 0.3)
        nm.transparent = !teinteNoyau || c.dying > 0
      } else if (c.extra.nucTint !== undefined) nm.color.copy(PAT).lerp(MAT, c.extra.nucTint)
      else if (c.extra.nucColor !== undefined) nm.color.setHSL(c.extra.nucColor, 0.35, 0.42)
      if (eteinte) { nm.transparent = true; nm.opacity *= 0.16 }

      // ------------------------------------------------ détails ---
      const ex = c.extra
      v.extras.children.forEach((o) => {
        const mm = o as Mesh
        const om = mm.material as MeshStandardMaterial
        om.transparent = c.dying > 0; om.opacity = 1 - c.dying
        switch (o.name) {
          case 'melanin': {
            const a = ex.melanin ?? 0
            o.visible = a > 0.05 && nucleusOn
            o.scale.set(nr * 1.1 * a, nr * 0.35 * a, nr * 0.9 * a)
            o.position.set(0, nr * 0.95, d * 0.1)
            break
          }
          case 'granule': {
            const g = ex.granules ?? 0
            o.visible = g > 0.05
            const kk = o.userData.k as number[]
            const paneth = c.type === 'paneth', eec = c.type === 'enteroendocrine'
            om.color.set(stain
              ? (stain === 'if-muscle' ? '#1A2428' : stain === 'orceine' ? '#E4D8DC' : '#CF8398')
              : model.types[c.type]?.granule ?? (paneth ? '#E0862F' : eec ? '#2F6B52' : '#4E3F63'))
            const yb = paneth ? h * 0.22 : eec ? -h * 0.32 : 0
            o.position.set(kk[0] * w * 0.6, yb + kk[1] * h * (paneth || eec ? 0.2 : 0.6), kk[2] * d * 0.5)
            const rr = paneth ? 0.32 : eec ? 0.2 : 0.28
            o.scale.setScalar(rr * g)
            break
          }
          case 'brush': {
            const b = ex.brush ?? 0
            o.visible = b > 0.05
            o.scale.set(w * 0.96, 0.7 * b, d * 0.9)
            o.position.set(0, h / 2 + 0.35 * b, 0)
            break
          }
          case 'mucus': {
            const mu = ex.mucus ?? 0
            o.visible = mu > 0.05
            o.scale.set(w * 0.42 * mu, h * 0.28 * mu, d * 0.38 * mu)
            o.position.set(0, h * 0.2, d * 0.05)
            break
          }
          case 'tuft': {
            const tu = ex.tuft ?? 0
            o.visible = tu > 0
            const i = o.userData.k as number
            o.scale.set(0.12, 1.6, 0.12)
            o.position.set((i - 1.5) * 0.35, h / 2 + 0.8 + Math.sin(T * 3 + i) * 0.08, 0)
            break
          }
          case 'hair': {
            const hr = ex.hair ?? 0
            o.visible = hr > 0.02
            const len = 16 * hr
            o.scale.set(0.9, len, 0.9)
            // le poil part vers l'extérieur de la racine, et ondule
            o.position.set(-w / 2 - len / 2, Math.sin(T * 1.2 + v.seed) * 0.3, 0)
            o.rotation.z = Math.PI / 2 + Math.sin(T * 0.8 + v.seed) * 0.05
            break
          }
          case 'caspary': {
            const cs = ex.caspary ?? 0
            o.visible = cs > 0.05
            o.scale.set(w * 1.06, Math.min(1.4, h * 0.2) * cs, d * 1.06)
            break
          }
          case 'lignin': {
            const lg = ex.lignin ?? 0
            const i = o.userData.k as number
            o.visible = lg > 0.05 && i < Math.ceil(lg * 4) && h > 4
            o.position.set(0, (i - 1.5) * h / 4.2, 0)
            o.rotation.x = Math.PI / 2
            o.scale.set(w * 0.52, w * 0.52, 1 + lg)
            break
          }
          case 'statolith': {
            const st = ex.statolith ?? 0
            const i = o.userData.k as number
            o.visible = st > 0
            // ils reposent au fond de la cellule, côté gravité
            o.position.set((i - 1) * w * 0.22, -h / 2 + 0.55, 0)
            o.scale.setScalar(0.45)
            break
          }
          case 'cilia': {
            const ci = ex.cilia ?? 0
            const i = o.userData.k as number
            o.visible = ci > 0.05
            // battement asynchrone : une onde métachronale court sur la bordure
            const beat = Math.sin(T * 9 - i * 0.7 + (c.x * 0.4)) * 0.45
            const len = 3.2 * ci
            o.scale.set(0.22, len, 0.22)
            const x0 = (i / 8 - 0.5) * w * 0.85
            o.rotation.z = -beat
            o.position.set(x0 + Math.sin(beat) * len / 2, h / 2 + Math.cos(beat) * len / 2, 0)
            break
          }
          case 'flagellum': {
            const fl = ex.flagellum ?? 0
            const i = o.userData.k as number
            o.visible = fl > 0.05
            const seg = 2.2 * fl
            // la queue part vers la lumière (+y local) et ondule
            const yy = h / 2 + seg * (i + 0.5)
            o.position.set(Math.sin(T * 7 - i * 0.9) * 0.5 * (i / 5) * fl, yy, 0)
            o.rotation.z = Math.cos(T * 7 - i * 0.9) * 0.25
            o.scale.set(0.18, seg, 0.18)
            break
          }
          case 'lobes': {
            const i = o.userData.k as number
            const nl = Math.round(ex.lobes ?? 0)
            o.visible = lobed && i < nl
            const two = nl === 2
            const rr = two ? nr * 0.85 : Math.min(w, h) * 0.17
            o.scale.set(rr, two ? rr * 0.8 : rr, rr)
            o.position.set((i - (nl - 1) / 2) * (two ? w * 0.3 : rr * 1.25), two ? 0 : Math.sin(i * 2.3) * rr * 0.6, d * 0.1)
            break
          }
          case 'pore': {
            const side = ex.pore ?? 0
            o.visible = side !== 0
            const op = 0.4 + 0.6 * (ex.open ?? 1)
            o.scale.set(w * 0.62, 0.55 * op, d * 1.02)
            o.position.set(0, side * h / 2, 0)
            break
          }
          case 'callose': {
            const ca = ex.callose ?? 0
            o.visible = ca > 0.05
            const rr = Math.max(w, h) * 0.62
            o.scale.set(rr, rr, d * 0.62)
            om.opacity = 0.32 * ca
            break
          }
          case 'exine': {
            const e = ex.exine ?? 0
            o.visible = e > 0.05
            o.scale.set(w * 0.56, h * 0.56, d * 0.56)
            om.opacity = 0.5 * e
            break
          }
          case 'sieve': {
            const sv = ex.sieve ?? 0
            const i = o.userData.k as number
            o.visible = sv > 0.05
            o.scale.set(w * 0.98, 0.45, d * 0.98)
            o.position.set(0, (i ? 1 : -1) * h / 2, 0)
            break
          }
          case 'striae': {
            const st = ex.striae ?? 0
            const i = o.userData.k as number
            // sarcomère ≈ 2,5 µm au repos, ~2 µm contracté : les bandes A
            // (myosine) gardent leur largeur, ce sont les bandes I qui raccourcissent
            const sarc = 2.6 * (1 - 0.18 * (ex.contract ?? 0))
            const n = Math.min(44, Math.floor((w - h * 0.6) / sarc))
            o.visible = st > 0.05 && i < n
            if (!o.visible) break
            o.position.set((i - (n - 1) / 2) * sarc, 0, 0)
            o.scale.set(1.55, h * 0.94 * st, d * 0.94)
            break
          }
          case 'myonuclei': {
            const nn = Math.round(ex.myonuclei ?? 0)
            const i = o.userData.k as number
            o.visible = i < nn
            if (!o.visible) break
            const central = ex.central ?? 0
            const span = Math.max(1, w - h * 1.2)
            const x = nn > 1 ? (i / (nn - 1) - 0.5) * span : 0
            const side = i % 2 ? 1 : -1
            o.position.set(x, side * (h / 2 - 0.55) * (1 - central), d * 0.3)
            o.scale.set(Math.min(1.6, h * 0.8), Math.min(0.55, h * 0.2), Math.min(0.7, h * 0.25))
            break
          }
          case 'septa': {
            // cloison d'hyphe, au bout du compartiment (le long de x)
            const sp = ex.septa ?? 0
            const i = o.userData.k as number
            o.visible = sp > 0.05
            o.scale.set(0.35, h * 0.96, d * 0.96)
            o.position.set((i ? 1 : -1) * (w / 2 - 0.2), 0, 0)
            break
          }
          case 'hemo': {
            o.visible = false
            break
          }
          case 'process': {
            const pr = ex.process ?? 0
            const a = o.userData.a as number, ln = (o.userData.len as number) * pr * 1.0
            o.visible = pr > 0.3
            const wob = Math.sin(T * 0.9 + a * 3 + v.seed) * 0.12 * (ex.crawl ?? 0)
            const aa = a + wob
            const rad = Math.min(w, h) / 2
            o.scale.set(0.45, ln, 0.45)
            o.position.set(Math.cos(aa) * (rad + ln / 2), Math.sin(aa) * (rad + ln / 2), 0)
            o.rotation.z = aa - Math.PI / 2
            break
          }
          case 'melanosome': {
            const ph = ((T * 0.25 + (o.userData.ph as number)) % 1)
            const a = o.userData.a as number, len = o.userData.len as number
            o.position.set(Math.cos(a) * len * ph, Math.sin(a) * len * ph, 0.3)
            o.scale.setScalar(0.45)
            break
          }
          default:
            break
        }
        if (eteinte) { om.transparent = true; om.opacity *= 0.16 }
      })
    }
    const ps = stain ? [] : (model.particles ?? [])
    parts.count = Math.min(ps.length, 900)
    for (let i = 0; i < parts.count; i++) {
      const p = ps[i]
      M4.makeScale(p.r, p.r, p.r).setPosition(p.x, p.y, p.z)
      parts.setMatrixAt(i, M4)
      parts.setColorAt(i, COL.set(p.color))
    }
    parts.instanceMatrix.needsUpdate = true
    if (parts.instanceColor) parts.instanceColor.needsUpdate = true
    const ls = stain ? [] : (model.links ?? [])
    links.count = Math.min(ls.length, 900)
    for (let i = 0; i < links.count; i++) {
      const l = ls[i]
      const za = l.z ?? 0, zb = l.bz ?? za
      DIR.set(l.bx - l.ax, l.by - l.ay, zb - za)
      const len = Math.max(0.01, DIR.length())
      Q.setFromUnitVectors(UP, DIR.normalize())
      POS.set((l.ax + l.bx) / 2, (l.ay + l.by) / 2, (za + zb) / 2)
      SCL.set(l.r * 2, len, l.r * 2)
      M4.compose(POS, Q, SCL)
      links.setMatrixAt(i, M4)
      links.setColorAt(i, COL.set(l.color))
    }
    links.instanceMatrix.needsUpdate = true
    if (links.instanceColor) links.instanceColor.needsUpdate = true
    // les cellules disparues
    for (const [id, v] of visuals.current) {
      if (!alive.has(id)) { group.remove(v.root); visuals.current.delete(id) }
    }
  })

  const findCell = (o: Object3D | null): SimCell | null => {
    let x: Object3D | null = o
    while (x) {
      const id = x.userData?.cellId as number | undefined
      if (id !== undefined) return model.cells.find((c) => c.id === id) ?? null
      x = x.parent
    }
    return null
  }

  return (
    <group
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        const c = findCell(e.intersections[0]?.object ?? null)
        if ((c?.id ?? null) !== hoverId.current) { hoverId.current = c?.id ?? null; onHover?.(c) }
      }}
      onPointerLeave={() => { hoverId.current = null; onHover?.(null) }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.delta > 4) return
        const c = findCell(e.intersections[0]?.object ?? null)
        if (c) onPick?.(c, { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY })
      }}
    >
      <primitive object={group} />
      <primitive object={parts} />
      <primitive object={links} />
      {/* le décor du tissu : sous coloration il s'efface, puisqu'aucun colorant
          ne le révèle — en fluorescence il disparaît tout à fait dans le noir */}
      {(model.rects ?? []).map((r, i) => (
        <mesh key={i} position={[r.x, r.y, r.z ?? -2]} raycast={() => null}
          visible={stain !== 'if-muscle'}>
          <boxGeometry args={[r.w, r.h, r.d ?? 2]} />
          <meshStandardMaterial
            color={stain ? (stain === 'orceine' ? '#F2ECEE' : '#F0E2E6') : r.color}
            transparent={stain ? true : (r.opacity ?? 1) < 1}
            opacity={stain ? 0.45 : (r.opacity ?? 1)}
            depthWrite={!stain && (r.opacity ?? 1) >= 1} roughness={0.75} />
        </mesh>
      ))}
      {children}
    </group>
  )
}
