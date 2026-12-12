import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Link, type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Une lame de champignon de Paris, en coupe : la trame au centre, et de part
 * et d'autre l'hyménium, une palissade de basides.
 *
 * Chaque baside commence avec DEUX noyaux, un de chaque parent (dicaryon).
 * Ils fusionnent (caryogamie : le seul moment diploïde du cycle), puis la
 * méiose se fait DANS la baside, sans qu'elle se coupe : quatre noyaux
 * haploïdes. Rose : chromosomes du premier parent, bleu : du second.
 * Deux stérigmates poussent (Agaricus bisporus : deux spores, pas quatre) ;
 * chaque spore reçoit deux noyaux, généralement de types sexuels différents,
 * ce qui la rend fertile seule. Une goutte (goutte de Buller) se forme à la
 * base de la spore, fusionne avec elle, et la projette.
 *
 * Références : Kamzolkina et al. 2006 (méiose chez A. bisporus).
 */

const SLOTS = 9
const SY = 6.2

export function hymeniumModel(): SimModel {
  const R = rng(71)
  const cells: SimCell[] = []
  const particles: Particle[] = []
  const links: Link[] = []
  const add = (c: SimCell) => { cells.push(c); return c }

  // trame : hyphes allongées, parallèles, au centre de la lame
  for (let col = -1; col <= 1; col++) {
    for (let r = 0; r < 5; r++) {
      const c = add(makeCell({ type: 'trame', x: col * 2.6, y: -24 + r * 12 + (col % 2 ? 6 : 0), w: 11.4, h: 2.2, d: 2.2, rot: Math.PI / 2 }))
      c.data = { fixed: 1 }; c.extra = { myonuclei: 2, central: 1 }; c.nucleus = 0
    }
  }
  // sous-hyménium
  for (const side of [-1, 1]) {
    for (let k = 0; k < SLOTS; k++) {
      const c = add(makeCell({ type: 'soushymenium', x: side * 5.4, y: (k - (SLOTS - 1) / 2) * SY, w: 2.6, h: 2.6, d: 2.4 }))
      c.data = { fixed: 1 }; c.nucleus = 0.6
    }
  }
  // cystides : grandes cellules stériles, de loin en loin
  for (const [side, k] of [[1, 2], [-1, 6]] as [number, number][]) {
    const c = add(makeCell({ type: 'cystide', x: side * 12, y: (k - (SLOTS - 1) / 2) * SY + SY / 2, w: 11, h: 3.4, d: 3, rot: side > 0 ? 0 : Math.PI }))
    c.data = { fixed: 1 }; c.nucleus = 0.6
  }

  interface Slot { side: number; y: number; b: SimCell | null; spores: SimCell[]; t: number }
  const slots: Slot[] = []
  for (const side of [-1, 1]) for (let k = 0; k < SLOTS; k++) {
    if ((side > 0 && k === 2) || (side < 0 && k === 6)) continue
    slots.push({ side, y: (k - (SLOTS - 1) / 2) * SY, b: null, spores: [], t: -R() * 22 })
  }

  const newBasidium = (s: Slot) => {
    const c = add(makeCell({ type: 'basidiole', x: s.side * 8, y: s.y, w: 3, h: 2.6, d: 2.6, rot: s.side > 0 ? 0 : Math.PI }))
    c.data = { side: s.side }
    c.extra = { lobes: 2 }
    c.nucleus = 0.7
    s.b = c; s.t = 0
  }

  let t = 0
  let ejected = 0

  const step = (dt: number) => {
    t += dt
    links.length = 0
    for (const s of slots) {
      s.t += dt
      if (!s.b) { if (s.t > 0) newBasidium(s); continue }
      const b = s.b
      const T = s.t
      if (b.mitosis) continue
      // croissance de la baside (massue)
      const L = lerp(3, 8.5, smooth(0, 5, T))
      b.w = L; b.h = lerp(2.6, 3.6, smooth(0, 5, T))
      b.x = s.side * (6.7 + L / 2); b.y = s.y
      if (T > 3 && b.type === 'basidiole') b.type = 'baside'
      // caryogamie : les deux noyaux fusionnent
      if (T > 5 && b.data.stage === undefined) { b.extra.lobes = 0; b.nucleus = 1.1; b.data.stage = 1 }
      // méiose dans la baside, qui ne se divise pas
      if (T > 6.5 && b.data.stage === 1) {
        b.data.stage = 2; b.data.mask = Math.floor(R() * 16)
        startMitosis(b, b.rot, 5, () => { b.data.stage = 3 }, 'meiose1')
        b.mitosis!.noCyto = true
      }
      if (b.data.stage === 3) {
        b.data.stage = 4
        startMitosis(b, b.rot + Math.PI / 2, 3.2, () => { b.data.stage = 5; b.extra.lobes = 4; b.nucleus = 0.5 }, 'meiose2')
        b.mitosis!.noCyto = true
      }
      // stérigmates et spores
      const tipX = b.x + s.side * L / 2
      if (b.data.stage === 5) {
        b.data.st = (b.data.st ?? 0) + dt
        const st = b.data.st
        const grow = smooth(0, 2, st)
        for (const k of [-1, 1]) {
          const ex = tipX + s.side * 2.2 * grow, ey = s.y + k * 1.2 * grow
          links.push({ ax: tipX, ay: s.y + k * 0.5, bx: ex, by: ey, z: 0.3, r: 0.28, color: '#D9C9A8' })
        }
        if (st > 2 && s.spores.length === 0) {
          for (const k of [-1, 1]) {
            const sp = add(makeCell({ type: 'spore', x: tipX + s.side * 3.2, y: s.y + k * 1.8, w: 0.5, h: 0.4, d: 0.4, rot: b.rot }))
            sp.data = { k, side: s.side }
            sp.nucleus = 0
            s.spores.push(sp)
          }
        }
        // les noyaux passent dans les spores, deux par spore
        b.extra.lobes = st < 4 ? 4 : st < 5 ? 2 : 0
        for (const sp of s.spores) {
          if (sp.data.flying) continue
          sp.w = lerp(0.5, 3.4, smooth(2, 5, st)); sp.h = lerp(0.4, 2.4, smooth(2, 5, st))
          sp.x = tipX + s.side * (2.2 + sp.w / 2); sp.y = s.y + sp.data.k * 1.6
          sp.extra.exine = smooth(4, 6, st)
          sp.extra.lobes = st > 4.5 ? 2 : 0
          sp.nucleus = st > 4.5 ? 0.6 : 0
          // goutte de Buller, puis éjection
          if (st > 6.5 && !sp.data.drop) {
            sp.data.drop = 1
            particles.push({ x: sp.x - s.side * sp.w * 0.45, y: sp.y - sp.data.k * 0.3, z: 0.6, r: 0.55, color: '#BFE0F0', life: 0.6 })
          }
          if (st > 7.1 + (sp.data.k > 0 ? 0.4 : 0)) { sp.data.flying = 1; ejected++ }
        }
        if (st > 9 && !b.dying) b.dying = 0.001
      }
      if (b.dying > 0) {
        b.dying += dt / 2
        if (b.dying >= 1) { s.b = null; s.t = -1 - R() * 2; s.spores = s.spores.filter((x) => x.data.flying) }
      }
    }
    for (const c of cells) {
      if (c.data.flying) {
        // ~1 m/s sur ~0,1 mm, puis la spore tombe entre les lames
        c.x += c.data.side * (c.data.vx = (c.data.vx ?? 22) * (1 - dt * 3)) * dt
        c.y -= dt * 4
        c.dying += dt / 2.2
      }
      c.expr = geneOf(c)
    }
    moveParticles(particles, dt)
    advanceMitoses(cells, dt)
    for (let i = cells.length - 1; i >= 0; i--) {
      if (cells[i].dying >= 1) {
        const dead = cells[i]
        cells.splice(i, 1)
        for (const s of slots) s.spores = s.spores.filter((x) => x !== dead)
      }
    }
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    const st = c.data.stage ?? 0
    switch (c.type) {
      case 'basidiole': return { MAT: 1 }
      case 'baside': return { MAT: st < 1 ? 1 : 0.4, SPO11: st >= 1 && st < 4 ? 1 : 0.2, DMC1: st >= 2 && st < 4 ? 1 : 0 }
      case 'spore': return { HYP: smooth(0, 1, c.extra.exine ?? 0) }
      case 'trame': return { HYP: 0.2 }
      case 'cystide': return { HYP: 0.5 }
      default: return {}
    }
  }

  const NAMES: Record<string, string> = {
    trame: 'Hyphe de la trame', soushymenium: 'Cellule du sous-hyménium', basidiole: 'Jeune baside (dicaryon)',
    baside: 'Baside', spore: 'Basidiospore', cystide: 'Cystide (stérile)',
  }

  return {
    key: 'hymenium',
    title: 'Hyménium d’Agaricus bisporus',
    clock: '1 s ≈ 15 min · une baside fait ses spores en quelques heures',
    types: {
      trame: { label: 'Trame', color: '#E8DCC8', desc: 'Hyphes allongées au cœur de la lame (plusieurs noyaux).', shape: 'capsule' },
      soushymenium: { label: 'Sous-hyménium', color: '#D9C9A8', desc: 'Petites cellules qui donnent les basides.', shape: 'sphere' },
      basidiole: { label: 'Jeune baside', color: '#CDB8E8', desc: 'Deux noyaux, un de chaque parent (n + n).', shape: 'capsule' },
      baside: { label: 'Baside', color: '#B486D0', desc: 'Les noyaux fusionnent (2n), puis méiose sans division de la cellule.', shape: 'capsule' },
      spore: { label: 'Spore', color: '#6E4A33', desc: 'Brune, à deux noyaux ; projetée par la goutte de Buller.', shape: 'sphere' },
      cystide: { label: 'Cystide', color: '#EFE6D2', desc: 'Grande cellule stérile qui écarte les lames.', shape: 'capsule' },
    },
    genes: [
      { key: 'MAT', protein: 'Types sexuels (dicaryon)', color: '#6A5ACD', where: 'Jeunes basides' },
      { key: 'SPO11', protein: 'SPO11 (coupures de recombinaison)', color: '#D4542A', where: 'Baside en prophase I' },
      { key: 'DMC1', protein: 'DMC1 (appariement)', color: '#C0457F', where: 'Baside en méiose' },
      { key: 'HYP', protein: 'Hydrophobines', color: '#B8962E', where: 'Paroi des spores, surfaces' },
    ],
    cells,
    step,
    links,
    particles,
    particleLegend: [{ color: '#BFE0F0', label: 'Goutte de Buller (projette la spore)' }, { color: '#D9C9A8', label: 'Stérigmates' }],
    extras: ['lobes', 'exine', 'myonuclei'],
    note: 'Une baside fait ce que fait le tube séminifère, autrement : deux noyaux parentaux qui fusionnent, une méiose, quatre noyaux haploïdes. Chez le champignon de Paris, deux spores seulement, chacune avec deux noyaux.',
    view: { cx: 0, cy: 0, w: 56, h: 60 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      const m = c.mitosis
      if (m?.kind === 'meiose1') return `${n} en méiose I : homologues des deux parents appariés puis séparés, sans que la baside se coupe.`
      if (m?.kind === 'meiose2') return `${n} en méiose II : quatre noyaux haploïdes vont naître.`
      if (c.type === 'baside' && (c.data.stage ?? 0) === 1) return `${n} : caryogamie — les deux noyaux ont fusionné, la cellule est diploïde.`
      if (c.type === 'spore') return `${n}. Spores projetées : ${ejected}.`
      return `${n}.`
    },
  }
}
