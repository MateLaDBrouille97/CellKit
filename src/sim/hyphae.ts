import {
  lerp, makeCell, moveParticles, rng, smooth,
  type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Le mycélium qui pousse, vu d'en haut, à partir d'une spore qui germe.
 *
 * Une hyphe ne grandit que par sa POINTE. Les vésicules chargées de paroi
 * (chitine synthases) remontent l'hyphe et s'accumulent juste derrière
 * l'apex, dans le Spitzenkörper (point doré), d'où elles fusionnent avec la
 * membrane. Derrière la pointe, une cloison (septum, anneau de septines) se
 * forme ; elle reste percée d'un pore, et chaque compartiment garde
 * plusieurs noyaux (3 à 5 chez A. bisporus). Sous l'apex, des branches
 * partent ; les hyphes s'évitent. Les compartiments anciens se vident et se
 * remplissent de vacuoles : le cytoplasme suit les pointes.
 *
 * Références : Riquelme et al. 2018 (croissance apicale) ; Kamzolkina et al.
 * 2006 (noyaux par compartiment chez Agaricus).
 */

const HH = 1.5
const V = 3.2
const SEPT = 9
const MAX = 230
const RMAX = 46

interface Tip { c: SimCell; bx: number; by: number; a: number; L: number; alive: boolean }

export function hyphaeModel(): SimModel {
  const R = rng(83)
  const cells: SimCell[] = []
  const particles: Particle[] = []
  let tips: Tip[] = []
  let t = 0
  let gen = 0
  let frozen = 0

  const newTip = (bx: number, by: number, a: number): Tip => {
    const c = makeCell({ type: 'apex', x: bx, y: by, w: 1.5, h: HH, d: HH, rot: a })
    c.extra = { myonuclei: 1, central: 1 }
    c.nucleus = 0
    cells.push(c)
    const tip = { c, bx, by, a, L: 1.5, alive: true }
    tips.push(tip)
    return tip
  }

  const seed = () => {
    cells.length = 0; tips = []; particles.length = 0; gen++; frozen = 0
    const sp = makeCell({ type: 'spore', x: 0, y: 0, w: 3.4, h: 2.8, d: 2.8 })
    sp.data = { fixed: 1 }
    sp.extra = { exine: 1 }
    cells.push(sp)
    // la spore germe : deux tubes germinatifs
    newTip(1.4, 0, 0.2)
    newTip(-1.4, 0, Math.PI + 0.3)
  }
  seed()

  const step = (dt: number) => {
    t += dt
    if (frozen > 0) { frozen += dt; if (frozen > 16) seed() }
    const compartments = cells.filter((c) => c.type === 'compartiment' || c.type === 'vacuolise')
    for (const tip of tips) {
      if (!tip.alive || frozen) continue
      // l'hyphe s'écarte des autres (autotropisme négatif) et ondule un peu
      const hx = tip.bx + Math.cos(tip.a) * (tip.L + 3), hy = tip.by + Math.sin(tip.a) * (tip.L + 3)
      for (const c of compartments) {
        const d = Math.hypot(c.x - hx, c.y - hy)
        if (d < 3.2) {
          const side = Math.sign(-Math.sin(tip.a) * (c.x - hx) + Math.cos(tip.a) * (c.y - hy)) || 1
          tip.a -= side * dt * 0.9
        }
      }
      tip.a += (R() - 0.5) * dt * 0.6
      tip.L += V * dt
      // une cloison se forme derrière la pointe
      if (tip.L > SEPT) {
        const keep = SEPT - 2.5
        const comp = makeCell({ type: 'compartiment', x: tip.bx + Math.cos(tip.a) * keep / 2, y: tip.by + Math.sin(tip.a) * keep / 2,
          w: keep, h: HH, d: HH, rot: tip.a })
        comp.data = { age: 0, branched: 0 }
        comp.extra = { myonuclei: 3 + Math.floor(R() * 3), central: 1, septa: 1 }
        comp.nucleus = 0
        cells.push(comp)
        tip.bx += Math.cos(tip.a) * keep; tip.by += Math.sin(tip.a) * keep
        tip.L -= keep
      }
      if (Math.hypot(tip.bx, tip.by) > RMAX) tip.alive = false
      const c = tip.c
      c.rot = tip.a; c.w = tip.L
      c.x = tip.bx + Math.cos(tip.a) * tip.L / 2; c.y = tip.by + Math.sin(tip.a) * tip.L / 2
      c.extra.myonuclei = tip.L > 5 ? 2 : 1
      // vésicules qui remontent vers la pointe ; Spitzenkörper
      if (R() < dt * 8) {
        const back = 6 + R() * 6
        particles.push({ x: c.x - Math.cos(tip.a) * back, y: c.y - Math.sin(tip.a) * back, z: 0.9, r: 0.22, color: '#E1B43C',
          vx: Math.cos(tip.a) * (back + tip.L / 2) / 1.2, vy: Math.sin(tip.a) * (back + tip.L / 2) / 1.2, life: 1.2 })
      }
    }
    // branches sous l'apex
    for (const c of compartments) {
      c.data.age += dt
      if (frozen) continue
      if (!c.data.branched && c.data.age > 2.5 && R() < dt * 0.35 && cells.length < MAX) {
        c.data.branched = 1
        const side = R() < 0.5 ? -1 : 1
        const a = c.rot + side * (0.7 + R() * 0.4)
        newTip(c.x + Math.cos(c.rot) * c.w * 0.3, c.y + Math.sin(c.rot) * c.w * 0.3, a)
      }
      // les compartiments âgés se vident (vacuoles)
      if (c.data.age > 18 && c.type === 'compartiment') c.type = 'vacuolise'
      c.extra.hollow = c.type === 'vacuolise' ? smooth(18, 30, c.data.age) * 0.7 : 0
      c.extra.myonuclei = c.type === 'vacuolise' ? Math.max(1, 3 - Math.floor((c.data.age - 18) / 5)) : c.extra.myonuclei
    }
    if (!frozen && (cells.length >= MAX || tips.every((x) => !x.alive))) frozen = 0.001
    // Spitzenkörper : un point dense juste derrière chaque pointe
    for (let i = particles.length - 1; i >= 0; i--) if (particles[i].kind === 'spk') particles.splice(i, 1)
    for (const tip of tips) {
      if (!tip.alive) continue
      const c = tip.c
      particles.push({ x: c.x + Math.cos(tip.a) * (tip.L / 2 - 0.5), y: c.y + Math.sin(tip.a) * (tip.L / 2 - 0.5), z: 1, r: 0.5, color: '#F2C230', kind: 'spk' })
    }
    for (const c of cells) {
      const a = c.data.age ?? 0
      c.expr = c.type === 'apex'
        ? { CHS: 1, SPA2: 1, SEPT: 0.2, HYD: 0 }
        : c.type === 'compartiment' ? { CHS: lerp(0.5, 0.1, smooth(0, 4, a)), SEPT: 1 - smooth(0, 3, a) * 0.7, HYD: smooth(8, 18, a) * 0.6 }
        : c.type === 'vacuolise' ? { HYD: 1, SEPT: 0.2 } : { HYD: 0.5 }
    }
    moveParticles(particles, dt)
  }

  const NAMES: Record<string, string> = {
    spore: 'Spore qui germe', apex: 'Pointe d’hyphe', compartiment: 'Compartiment', vacuolise: 'Compartiment ancien, vacuolisé',
  }

  return {
    key: 'hyphe',
    title: 'Mycélium en croissance',
    clock: '1 s ≈ 5 min · une pointe avance de ~1 µm/min',
    types: {
      spore: { label: 'Spore', color: '#6E4A33', desc: 'Germe en émettant des tubes germinatifs.', shape: 'sphere' },
      apex: { label: 'Pointe', color: '#F3EFE4', desc: 'Seul endroit où la paroi se construit ; Spitzenkörper en or.', shape: 'capsule' },
      compartiment: { label: 'Compartiment', color: '#E3D7BE', desc: 'Entre deux cloisons percées ; plusieurs noyaux ; peut lancer une branche.', shape: 'capsule' },
      vacuolise: { label: 'Ancien', color: '#CFC6B3', desc: 'Vidé au profit des pointes, rempli de vacuoles.', shape: 'capsule' },
    },
    genes: [
      { key: 'CHS', protein: 'Chitine synthases', color: '#B8962E', where: 'Pointe' },
      { key: 'SPA2', protein: 'Polarisome (SPA2)', color: '#D4542A', where: 'Pointe' },
      { key: 'SEPT', protein: 'Septines', color: '#6A5ACD', where: 'Cloisons qui se forment' },
      { key: 'HYD', protein: 'Hydrophobines', color: '#3E9CB5', where: 'Hyphes âgées et aériennes' },
    ],
    cells,
    step,
    particles,
    particleLegend: [{ color: '#F2C230', label: 'Spitzenkörper et vésicules de paroi' }],
    extras: ['myonuclei', 'septa', 'exine'],
    rects: [{ x: 0, y: 0, w: 104, h: 104, z: -2, color: '#EFE7D6', opacity: 0.45 }],
    note: 'Pas de division cellulaire comme chez l’animal : le mycélium pousse en longueur et se cloisonne derrière ses pointes. Les noyaux se divisent dans les compartiments et migrent par les pores.',
    view: { cx: 0, cy: 0, w: 100, h: 100 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.type === 'apex') return `${n} : avance d’un micromètre par minute environ. Mycélium n° ${gen}.`
      if (c.type === 'compartiment' || c.type === 'vacuolise') return `${n} : ${Math.round(c.extra.myonuclei ?? 0)} noyaux ; cloisons percées d’un pore.`
      return `${n}.`
    },
  }
}
