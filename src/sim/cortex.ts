import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Link, type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Un morceau de cortex : des neurones qui ne se divisent plus, et des
 * cellules gliales qui, elles, continuent de vivre leur vie.
 *
 *  - Neurones (NeuN/RBFOX3) : pyramidaux excitateurs (SLC17A7) et
 *    interneurones inhibiteurs (GAD1). Ils déchargent ; l'influx file le long
 *    de l'axone (étincelle jaune) et va plus vite là où l'axone est myélinisé.
 *  - Précurseurs d'oligodendrocytes (OPC : PDGFRA, OLIG2) : les seules
 *    cellules du cortex adulte qui se divisent régulièrement. Une fille reste
 *    précurseur ; l'autre devient oligodendrocyte (MBP, PLP1) et enroule des
 *    gaines de myéline sur des segments d'axone, en laissant des nœuds de
 *    Ranvier entre elles.
 *  - Astrocytes (GFAP, AQP4) : leurs pieds tapissent le capillaire.
 *  - Microglie (AIF1, P2RY12) : sentinelles qui palpent sans cesse.
 *
 * La neurogenèse adulte chez l'humain (hippocampe) est débattue ; dans le
 * cortex, elle est absente.
 * Références : HPA brain single cell ; Yeung et al. 2014 (oligodendrocytes
 * renouvelés lentement chez l'humain) ; Nimmerjahn 2005 (microglie mobile).
 */

interface Axon { a: SimCell; b: SimCell; segs: { t0: number; t1: number; m: number; owner: number }[] }

export function cortexModel(): SimModel {
  const R = rng(23)
  const cells: SimCell[] = []
  const links: Link[] = []
  const particles: Particle[] = []
  const add = (c: SimCell) => { cells.push(c); return c }

  const neurons: SimCell[] = []
  const NPOS: [number, number, string][] = [
    [-38, 44, 'pyramidal'], [-20, 50, 'pyramidal'], [-2, 42, 'pyramidal'], [18, 49, 'pyramidal'], [38, 43, 'pyramidal'],
    [-28, 28, 'pyramidal'], [8, 27, 'pyramidal'], [30, 30, 'pyramidal'], [-10, 33, 'interneurone'], [44, 24, 'interneurone'],
  ]
  for (const [x, y, ty] of NPOS) {
    const pyr = ty === 'pyramidal'
    const n = add(makeCell({ type: ty, x, y, w: pyr ? 5.2 : 4.2, h: pyr ? 7.5 : 4.2, d: 5 }))
    n.data = { fixed: 1, v: R() * 3, rate: pyr ? 0.22 : 0.4 }
    neurons.push(n)
    // dendrite apicale vers la surface
    if (pyr) links.push({ ax: x, ay: y + 3.7, bx: x + (R() - 0.5) * 3, by: 62, z: 0, r: 0.4, color: '#A99BC9' })
  }

  // axones : chaque neurone en contacte deux autres
  const axons: Axon[] = []
  neurons.forEach((a, i) => {
    const near = neurons.map((b, j) => ({ b, j, d: Math.hypot(a.x - b.x, a.y - b.y) }))
      .filter((o) => o.j !== i).sort((p, q) => p.d - q.d).slice(1, 3)
    for (const { b } of near) {
      const len = Math.hypot(a.x - b.x, a.y - b.y)
      const n = Math.max(1, Math.floor(len / 7))
      const segs = Array.from({ length: n }, (_, k) => ({ t0: (k + 0.12) / n, t1: (k + 0.88) / n, m: 0, owner: -1 }))
      axons.push({ a, b, segs })
    }
  })

  // capillaire et ses astrocytes
  const CAP_Y = 9
  for (const x of [-34, -8, 16, 40]) {
    const s = add(makeCell({ type: 'astrocyte', x, y: CAP_Y + 6.5, w: 5, h: 5, d: 5 }))
    s.data = { fixed: 1 }
    s.extra.process = 1
    s.nucleus = 0.7
    // pied astrocytaire sur le capillaire
    links.push({ ax: x, ay: CAP_Y + 4, bx: x, by: CAP_Y + 1.8, z: 1, r: 0.8, color: '#7FB08A' })
  }
  for (const [x, y] of [[-14, 22], [26, 56]]) {
    const m = add(makeCell({ type: 'microglie', x, y, w: 3.2, h: 2.6, d: 3 }))
    m.data = { hx: x, hy: y, ph: R() * 6 }
    m.extra.process = 1; m.extra.crawl = 1
    m.nucleus = 0.8
  }
  for (const [x, y] of [[-22, 38], [22, 38]]) {
    const o = add(makeCell({ type: 'opc', x, y, w: 4, h: 4, d: 4 }))
    o.data = { hx: x, hy: y, clock: R() * 6 }
    o.extra.process = 1
  }

  let t = 0
  const myelinCount = () => axons.reduce((s, ax) => s + ax.segs.filter((g) => g.m > 0.5).length, 0)

  const freeSeg = () => {
    const pool: { ax: Axon; k: number }[] = []
    axons.forEach((ax) => ax.segs.forEach((g, k) => { if (g.owner < 0) pool.push({ ax, k }) }))
    return pool.length ? pool[Math.floor(R() * pool.length)] : null
  }
  const segPoint = (ax: Axon, tt: number) => ({ x: lerp(ax.a.x, ax.b.x, tt), y: lerp(ax.a.y, ax.b.y, tt) })

  const step = (dt: number) => {
    t += dt
    // 1. Décharges : spontanées, ou déclenchées par un voisin
    for (const n of neurons) {
      n.data.v += dt * n.data.rate * (0.6 + R() * 0.8)
      n.extra.flash = Math.max(0, (n.extra.flash ?? 0) - dt * 3)
      if (n.data.v >= 1) {
        n.data.v = 0
        n.extra.flash = 1
        for (const ax of axons) {
          if (ax.a !== n) continue
          const len = Math.hypot(ax.b.x - ax.a.x, ax.b.y - ax.a.y)
          const my = ax.segs.reduce((s, g) => s + g.m, 0) / ax.segs.length
          // la myéline accélère la conduction (saltatoire)
          const speed = lerp(14, 60, my)
          const life = len / speed
          particles.push({ x: ax.a.x, y: ax.a.y, z: 1.2, r: 0.7, color: '#F2C230',
            vx: (ax.b.x - ax.a.x) / life, vy: (ax.b.y - ax.a.y) / life, life })
          // excitation : rapproche la cible du seuil ; inhibition : l'en éloigne
          const target = ax.b
          const sign = n.type === 'interneurone' ? -0.5 : 0.45
          setTimeoutSim(life, () => { target.data.v = Math.max(0, target.data.v + sign) })
        }
      }
    }
    runTimers(dt)
    moveParticles(particles, dt)

    // 2. Microglie : patrouille et palpe
    for (const m of cells) {
      if (m.type !== 'microglie') continue
      m.x = m.data.hx + Math.sin(t * 0.13 + m.data.ph) * 6
      m.y = m.data.hy + Math.cos(t * 0.11 + m.data.ph) * 4
    }

    // 3. OPC : se divisent, une fille se différencie
    for (const c of cells) {
      if (c.mitosis) continue
      c.data.age = (c.data.age ?? 0) + dt
      if (c.type === 'opc') {
        c.data.clock += dt
        c.x = c.data.hx + Math.sin(t * 0.2 + c.id) * 2
        c.y = c.data.hy + Math.cos(t * 0.17 + c.id) * 2
        if (c.data.clock > 16) {
          c.data.clock = -R() * 4
          const target = freeSeg()
          startMitosis(c, R() * Math.PI, 2.5, (a, b) => {
            a.type = 'opc'; a.w = a.h = 4; a.data = { ...a.data, clock: -R() * 3 }
            if (target) {
              b.type = 'premyel'; b.w = b.h = 4
              target.ax.segs[target.k].owner = b.id
              b.data = { ...b.data, age: 0, ax: axons.indexOf(target.ax), k: target.k, k2: -1, sx: b.x, sy: b.y }
              cells.push(b)
            }
          })
        }
      } else if (c.type === 'premyel' || c.type === 'oligo') {
        const ax = axons[c.data.ax]
        const g = ax.segs[c.data.k]
        const mid = segPoint(ax, (g.t0 + g.t1) / 2)
        const nx = -(ax.b.y - ax.a.y), ny = ax.b.x - ax.a.x
        const nl = Math.hypot(nx, ny) || 1
        const home = { x: mid.x + nx / nl * 4.5, y: mid.y + ny / nl * 4.5 }
        const go = smooth(0, 5, c.data.age)
        c.x = lerp(c.data.sx, home.x, go); c.y = lerp(c.data.sy, home.y, go)
        if (c.type === 'premyel' && c.data.age > 5) { c.type = 'oligo'; c.data.age = 0 }
        if (c.type === 'oligo') {
          g.m = Math.min(1, g.m + dt / 8)
          // un second segment, sur un autre axone si possible
          if (c.data.k2 < 0 && c.data.age > 4) {
            const s2 = freeSeg()
            if (s2) { s2.ax.segs[s2.k].owner = c.id; c.data.ax2 = axons.indexOf(s2.ax); c.data.k2 = s2.k } else c.data.k2 = -2
          }
          if (c.data.k2 >= 0) { const g2 = axons[c.data.ax2].segs[c.data.k2]; g2.m = Math.min(1, g2.m + dt / 8) }
        }
      }
    }
    advanceMitoses(cells, dt)

    // 4. Dessin des axones, gaines et prolongements
    links.length = baseLinks
    for (const ax of axons) {
      links.push({ ax: ax.a.x, ay: ax.a.y, bx: ax.b.x, by: ax.b.y, z: 0.5, r: 0.28, color: '#8C7DB5' })
      for (const g of ax.segs) {
        if (g.m <= 0.02) continue
        const p0 = segPoint(ax, g.t0), p1 = segPoint(ax, lerp(g.t0, g.t1, smooth(0, 0.6, g.m)))
        links.push({ ax: p0.x, ay: p0.y, bx: p1.x, by: p1.y, z: 0.6, r: 0.3 + 0.7 * g.m, color: '#F4F1E6' })
      }
    }
    for (const c of cells) {
      if (c.type !== 'oligo') continue
      for (const [ai, k] of [[c.data.ax, c.data.k], [c.data.ax2, c.data.k2]]) {
        if (k === undefined || k < 0) continue
        const ax = axons[ai], g = ax.segs[k]
        const p = segPoint(ax, (g.t0 + g.t1) / 2)
        links.push({ ax: c.x, ay: c.y, bx: p.x, by: p.y, z: 0.8, r: 0.22, color: '#E2D7A8' })
      }
    }
    for (const c of cells) c.expr = geneOf(c)
  }

  // petits minuteurs en temps simulé (l'influx arrive au bout de l'axone)
  const timers: { t: number; f: () => void }[] = []
  function setTimeoutSim(d: number, f: () => void) { timers.push({ t: d, f }) }
  function runTimers(dt: number) {
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { timers[i].f(); timers.splice(i, 1) } }
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    switch (c.type) {
      case 'pyramidal': return { RBFOX3: 1, SLC17A7: 1 }
      case 'interneurone': return { RBFOX3: 1, GAD1: 1 }
      case 'astrocyte': return { GFAP: 1, AQP4: 1 }
      case 'microglie': return { AIF1: 1, P2RY12: 1 }
      case 'opc': return { PDGFRA: 1, OLIG2: 1, MKI67: c.mitosis ? 1 : 0 }
      case 'premyel': return { PDGFRA: 1 - smooth(0, 4, c.data.age), OLIG2: 1, BCAS1: 1, MBP: smooth(2, 5, c.data.age) * 0.4 }
      case 'oligo': return { OLIG2: 1, MBP: 1, PLP1: 1 }
      default: return {}
    }
  }

  const baseLinks = links.length

  const NAMES: Record<string, string> = {
    pyramidal: 'Neurone pyramidal', interneurone: 'Interneurone', astrocyte: 'Astrocyte', microglie: 'Microglie',
    opc: 'Précurseur d’oligodendrocyte', premyel: 'Oligodendrocyte en formation', oligo: 'Oligodendrocyte',
  }

  return {
    key: 'cortex',
    title: 'Cortex cérébral',
    clock: '1 s ≈ 1 semaine pour la glie · influx ralenti ~10 000 fois',
    types: {
      pyramidal: { label: 'Pyramidal', color: '#8C6BD9', desc: 'Neurone excitateur (glutamate). Ne se divise plus.', shape: 'cone' },
      interneurone: { label: 'Interneurone', color: '#D8875E', desc: 'Neurone inhibiteur (GABA) : freine les voisins.', shape: 'sphere' },
      astrocyte: { label: 'Astrocyte', color: '#7FB08A', desc: 'Pieds sur le capillaire (AQP4) ; recycle le glutamate, nourrit les neurones.', shape: 'sphere' },
      microglie: { label: 'Microglie', color: '#C0457F', desc: 'Macrophage résident : palpe en permanence, élague les synapses.', shape: 'spindle' },
      opc: { label: 'Précurseur (OPC)', color: '#3E9CB5', desc: 'PDGFRA, OLIG2 : la cellule du cortex adulte qui se divise.', shape: 'sphere' },
      premyel: { label: 'Pré-myélinisant', color: '#9EC9D8', desc: 'Sort du cycle, éteint PDGFRA, cherche un axone.', shape: 'sphere' },
      oligo: { label: 'Oligodendrocyte', color: '#E2D7A8', desc: 'Enroule la myéline (MBP, PLP1) sur plusieurs axones.', shape: 'sphere' },
    },
    genes: [
      { key: 'RBFOX3', protein: 'NeuN', color: '#8C6BD9', where: 'Neurones' },
      { key: 'GAD1', protein: 'GAD67 (fabrique le GABA)', color: '#D8875E', where: 'Interneurones' },
      { key: 'GFAP', protein: 'GFAP', color: '#4E9A64', where: 'Astrocytes' },
      { key: 'AIF1', protein: 'IBA1', color: '#C0457F', where: 'Microglie' },
      { key: 'PDGFRA', protein: 'Récepteur PDGF-α', color: '#3E9CB5', where: 'Précurseurs (OPC)' },
      { key: 'MBP', protein: 'Protéine basique de la myéline', color: '#B8962E', where: 'Oligodendrocytes' },
      { key: 'MKI67', protein: 'Ki-67', color: '#D4542A', where: 'Seuls les OPC, ici' },
    ],
    cells,
    step,
    links,
    particles,
    particleLegend: [{ color: '#F2C230', label: 'Potentiel d’action le long de l’axone' }, { color: '#F4F1E6', label: 'Gaine de myéline (trait épais)' }],
    extras: ['process'],
    rects: [{ x: 0, y: CAP_Y, w: 104, h: 3.6, z: -0.5, color: '#C0392B', opacity: 0.85 }],
    note: 'Les neurones du cortex ne se renouvellent pas ; la glie, si. La myéline posée par les oligodendrocytes accélère l’influx : regarde les étincelles aller plus vite sur les axones gainés. La neurogenèse adulte humaine (hippocampe) reste débattue.',
    view: { cx: 2, cy: 34, w: 108, h: 64 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} en division : une fille restera précurseur, l’autre ira myéliniser.`
      if (c.type === 'oligo') return `${n} : ${c.data.k2 >= 0 ? 'deux gaines' : 'une gaine'} en cours. Gaines au total : ${myelinCount()}.`
      return `${n}.`
    },
  }
}
