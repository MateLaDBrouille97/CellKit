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

/**
 * Le bloc de cortex, dans les unités de la simulation : la surface (pie-mère)
 * en haut, la substance blanche en bas, les six couches entre les deux avec
 * les proportions de la page Cortex (cortex moteur : couche IV presque absente).
 */
export const BLOC = { W: 100, D: 40, Y0: 62, H: 56, BLANC: 8 }

/**
 * Les aires du néocortex suivent toutes le même plan à six couches, mais pas
 * avec les mêmes épaisseurs (Amunts & Zilles 2015, doi:10.1016/j.neuron.2015.12.001).
 * Le cortex moteur envoie : couche V épaisse, couche IV presque absente
 * (« agranulaire »). Les aires sensorielles reçoivent : leur couche IV, où
 * arrive le thalamus, est épaisse et serrée de petits neurones étoilés
 * (« granulaire »). En V1, elle l'est tant qu'une bande d'axones myélinisés,
 * la strie de Gennari, s'y voit à l'œil nu et même en IRM 7 T
 * (Sánchez-Panchuelo et al. 2012, doi:10.1002/jmri.22822).
 * Proportions de la planche « Cerveau : un tissu par région ».
 */
export type Aire = 'moteur' | 'somesthesique' | 'auditif' | 'visuel'
export interface AireDef {
  nom: string
  /** Épaisseur relative des couches I à VI. */
  h: number[]
  /** Le noyau du thalamus qui l'alimente, et la couche où il arrive (avec la profondeur dans cette couche). */
  thalamus: string; entree: [number, number]
  /** Nombre de neurones étoilés en couche IV ; taille des pyramidaux de couche V. */
  etoiles: number; tailleV: number
  gennari?: boolean
}
export const AIRES: Record<Aire, AireDef> = {
  moteur: { nom: 'Cortex moteur', h: [0.09, 0.08, 0.25, 0.04, 0.28, 0.26], thalamus: 'VL', entree: [2, 0.7], etoiles: 0, tailleV: 15 },
  somesthesique: { nom: 'Cortex somesthésique', h: [0.1, 0.11, 0.2, 0.22, 0.2, 0.17], thalamus: 'VPL', entree: [3, 0.5], etoiles: 5, tailleV: 11 },
  auditif: { nom: 'Cortex auditif', h: [0.1, 0.12, 0.21, 0.2, 0.19, 0.18], thalamus: 'corps géniculé médian', entree: [3, 0.5], etoiles: 5, tailleV: 11 },
  visuel: { nom: 'Cortex visuel (V1)', h: [0.087, 0.1, 0.153, 0.4, 0.113, 0.147], thalamus: 'corps géniculé latéral', entree: [3, 0.7], etoiles: 7, tailleV: 10, gennari: true },
}
export const COUCHES_H = AIRES.moteur.h
export const coucheHaut = (i: number, h = COUCHES_H) => BLOC.Y0 - h.slice(0, i).reduce((a, b) => a + b, 0) * BLOC.H
/** Une profondeur dans la couche i (f = 0 en haut, 1 en bas). */
export const dansCouche = (i: number, f: number, h = COUCHES_H) => coucheHaut(i, h) - h[i] * BLOC.H * f
/** Les capillaires descendent dans l'épaisseur en ondulant ; les astrocytes y posent leurs pieds. */
export const CAPILLAIRES: [number, number][] = [[-27, -13], [5, 14], [33, -8]]
export const capX = (k: number, y: number) => CAPILLAIRES[k][0] + 1.4 * Math.sin(y * 0.11 + k * 2)

export function cortexModel(aire: Aire = 'moteur'): SimModel {
  const A = AIRES[aire]
  const dansCouche = (i: number, f: number) => coucheHaut(i, A.h) - A.h[i] * BLOC.H * f
  const R = rng(23)
  const cells: SimCell[] = []
  const links: Link[] = []
  const particles: Particle[] = []
  const add = (c: SimCell) => { cells.push(c); return c }

  const neurons: SimCell[] = []
  // [x, y, z, type, taille] : pyramidaux en couches III, V (cellules de Betz) et VI ; interneurones dispersés.
  // `taille` est l'échelle du neurone dessiné en entier par le décor (dendrites, axone) ; le corps simulé s'y loge.
  const NPOS: [number, number, number, string, number][] = [
    [-34, dansCouche(2, 0.55), -8, 'pyramidal', 10], [-9, dansCouche(2, 0.45), 9, 'pyramidal', 10],
    [15, dansCouche(2, 0.6), -11, 'pyramidal', 10], [37, dansCouche(2, 0.5), 7, 'pyramidal', 10],
    [-21, dansCouche(4, 0.45), 5, 'pyramidal', A.tailleV], [21, dansCouche(4, 0.5), -6, 'pyramidal', A.tailleV],
    [-37, dansCouche(5, 0.45), 11, 'pyramidal', 10], [3, dansCouche(5, 0.5), -12, 'pyramidal', 10],
    [-3, dansCouche(2, 0.2), -2, 'interneurone', 0], [31, dansCouche(4, 0.75), 13, 'interneurone', 0],
    // les neurones étoilés de la couche IV, là où arrive le thalamus (absents du cortex moteur)
    ...([[-28, 0.35, 12], [-8, 0.6, -14], [8, 0.3, 4], [26, 0.65, -4], [42, 0.4, -12], [-42, 0.7, -2], [0, 0.85, 14]] as [number, number, number][])
      .slice(0, A.etoiles).map(([x, f, z]) => [x, dansCouche(3, f), z, 'etoile', 0] as [number, number, number, string, number]),
  ]
  for (const [x, y, z, ty, taille] of NPOS) {
    const pyr = ty === 'pyramidal'
    const t0 = ty === 'etoile' ? 2.8 : 3.6
    const n = add(makeCell({ type: ty, x, y, z, w: pyr ? taille * 0.3 : t0, h: pyr ? taille * 0.4 : t0, d: pyr ? taille * 0.3 : t0 }))
    n.data = { fixed: 1, v: R() * 3, rate: pyr ? 0.22 : ty === 'etoile' ? 0.5 : 0.4, taille }
    if (ty === 'etoile') n.extra.process = 1
    neurons.push(n)
    // la dendrite apicale continue jusqu'à la surface, au-delà de la touffe dessinée par le décor
    if (pyr) links.push({ ax: x, ay: y + taille * 1.25, bx: x + (R() - 0.5) * 3, by: BLOC.Y0 - 0.6, z, r: 0.22, color: '#B9ACD6' })
  }

  // axones : chaque neurone en contacte deux autres
  const axons: Axon[] = []
  neurons.forEach((a, i) => {
    const near = neurons.map((b, j) => ({ b, j, d: Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) }))
      .filter((o) => o.j !== i).sort((p, q) => p.d - q.d).slice(1, 3)
    for (const { b } of near) {
      const len = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
      const n = Math.max(1, Math.floor(len / 7))
      const segs = Array.from({ length: n }, (_, k) => ({ t0: (k + 0.12) / n, t1: (k + 0.88) / n, m: 0, owner: -1 }))
      axons.push({ a, b, segs })
    }
  })

  // les astrocytes, chacun contre un capillaire, à des profondeurs différentes ; leur pied touche la paroi
  for (const [k, y, cote] of [[0, dansCouche(2, 0.3), 1], [1, dansCouche(2, 0.8), -1], [2, dansCouche(4, 0.3), -1], [0, dansCouche(5, 0.4), 1]] as [number, number, number][]) {
    const cx = capX(k, y), cz = CAPILLAIRES[k][1]
    const s = add(makeCell({ type: 'astrocyte', x: cx + cote * 5.5, y, z: cz, w: 4, h: 4, d: 4 }))
    s.data = { fixed: 1 }
    s.extra.process = 1
    s.nucleus = 0.7
    links.push({ ax: cx + cote * 3.6, ay: y, bx: cx + cote * 1.3, by: y - 0.6, z: cz, r: 0.75, color: '#7FB08A' })
  }
  for (const [x, y, z] of [[-12, dansCouche(4, 0.7), -4], [24, dansCouche(1, 0.6), 10]]) {
    const m = add(makeCell({ type: 'microglie', x, y, z, w: 3.2, h: 2.6, d: 3 }))
    m.data = { hx: x, hy: y, hz: z, ph: R() * 6 }
    m.extra.process = 1; m.extra.crawl = 1
    m.nucleus = 0.8
  }
  for (const [x, y, z] of [[-20, dansCouche(4, 0.1), -10], [20, dansCouche(5, 0.2), 8]]) {
    const o = add(makeCell({ type: 'opc', x, y, z, w: 4, h: 4, d: 4 }))
    o.data = { hx: x, hy: y, hz: z, clock: R() * 6 }
    o.extra.process = 1
  }

  let t = 0
  const myelinCount = () => axons.reduce((s, ax) => s + ax.segs.filter((g) => g.m > 0.5).length, 0)

  const freeSeg = () => {
    const pool: { ax: Axon; k: number }[] = []
    axons.forEach((ax) => ax.segs.forEach((g, k) => { if (g.owner < 0) pool.push({ ax, k }) }))
    return pool.length ? pool[Math.floor(R() * pool.length)] : null
  }
  const segPoint = (ax: Axon, tt: number) => ({ x: lerp(ax.a.x, ax.b.x, tt), y: lerp(ax.a.y, ax.b.y, tt), z: lerp(ax.a.z, ax.b.z, tt) })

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
          const len = Math.hypot(ax.b.x - ax.a.x, ax.b.y - ax.a.y, ax.b.z - ax.a.z)
          const my = ax.segs.reduce((s, g) => s + g.m, 0) / ax.segs.length
          // la myéline accélère la conduction (saltatoire)
          const speed = lerp(14, 60, my)
          const life = len / speed
          particles.push({ x: ax.a.x, y: ax.a.y, z: ax.a.z, r: 0.7, color: '#F2C230',
            vx: (ax.b.x - ax.a.x) / life, vy: (ax.b.y - ax.a.y) / life, vz: (ax.b.z - ax.a.z) / life, life })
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
      m.z = m.data.hz + Math.sin(t * 0.09 + m.data.ph * 2) * 4
    }

    // 3. OPC : se divisent, une fille se différencie
    for (const c of cells) {
      if (c.mitosis) continue
      c.data.age = (c.data.age ?? 0) + dt
      if (c.type === 'opc') {
        c.data.clock += dt
        c.x = c.data.hx + Math.sin(t * 0.2 + c.id) * 2
        c.y = c.data.hy + Math.cos(t * 0.17 + c.id) * 2
        c.z = c.data.hz + Math.sin(t * 0.13 + c.id) * 1.5
        if (c.data.clock > 16) {
          c.data.clock = -R() * 4
          const target = freeSeg()
          startMitosis(c, R() * Math.PI, 2.5, (a, b) => {
            a.type = 'opc'; a.w = a.h = 4; a.data = { ...a.data, clock: -R() * 3, hx: a.data.hx ?? c.data.hx, hy: a.data.hy ?? c.data.hy, hz: a.data.hz ?? c.data.hz }
            if (target) {
              b.type = 'premyel'; b.w = b.h = 4
              target.ax.segs[target.k].owner = b.id
              b.data = { ...b.data, age: 0, ax: axons.indexOf(target.ax), k: target.k, k2: -1, sx: b.x, sy: b.y, sz: b.z }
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
        const home = { x: mid.x + nx / nl * 4.5, y: mid.y + ny / nl * 4.5, z: mid.z + 2 }
        const go = smooth(0, 5, c.data.age)
        c.x = lerp(c.data.sx, home.x, go); c.y = lerp(c.data.sy, home.y, go); c.z = lerp(c.data.sz ?? home.z, home.z, go)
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
      links.push({ ax: ax.a.x, ay: ax.a.y, bx: ax.b.x, by: ax.b.y, z: ax.a.z, bz: ax.b.z, r: 0.2, color: '#9C8FC2' })
      for (const g of ax.segs) {
        if (g.m <= 0.02) continue
        const p0 = segPoint(ax, g.t0), p1 = segPoint(ax, lerp(g.t0, g.t1, smooth(0, 0.6, g.m)))
        links.push({ ax: p0.x, ay: p0.y, bx: p1.x, by: p1.y, z: p0.z, bz: p1.z, r: 0.3 + 0.7 * g.m, color: '#F4F1E6' })
      }
    }
    for (const c of cells) {
      if (c.type !== 'oligo') continue
      for (const [ai, k] of [[c.data.ax, c.data.k], [c.data.ax2, c.data.k2]]) {
        if (k === undefined || k < 0) continue
        const ax = axons[ai], g = ax.segs[k]
        const p = segPoint(ax, (g.t0 + g.t1) / 2)
        links.push({ ax: c.x, ay: c.y, bx: p.x, by: p.y, z: c.z, bz: p.z, r: 0.22, color: '#E2D7A8' })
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
      case 'pyramidal': case 'etoile': return { RBFOX3: 1, SLC17A7: 1 }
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
    pyramidal: 'Neurone pyramidal', etoile: 'Neurone étoilé (couche IV)', interneurone: 'Interneurone', astrocyte: 'Astrocyte', microglie: 'Microglie',
    opc: 'Précurseur d’oligodendrocyte', premyel: 'Oligodendrocyte en formation', oligo: 'Oligodendrocyte',
  }

  return {
    key: aire === 'moteur' ? 'cortex' : 'cortex-' + aire,
    title: A.nom,
    clock: '1 s ≈ 1 semaine pour la glie · influx ralenti ~10 000 fois',
    types: {
      pyramidal: { label: 'Pyramidal', color: '#8C6BD9', desc: 'Neurone excitateur (glutamate). Ne se divise plus.', shape: 'cone' },
      ...(A.etoiles ? { etoile: { label: 'Étoilé (couche IV)', color: '#5B79D6', desc: `Petit neurone excitateur de la couche IV : il reçoit le thalamus (${A.thalamus}) et passe le message aux couches au-dessus.`, shape: 'sphere' as const } } : {}),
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
    rects: [],
    note: 'Les neurones du cortex ne se renouvellent pas ; la glie, si. La myéline posée par les oligodendrocytes accélère l’influx : regarde les étincelles aller plus vite sur les axones gainés. La neurogenèse adulte humaine (hippocampe) reste débattue.',
    view: { cx: 0, cy: 27, w: 150, h: 96 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} en division : une fille restera précurseur, l’autre ira myéliniser.`
      if (c.type === 'oligo') return `${n} : ${c.data.k2 >= 0 ? 'deux gaines' : 'une gaine'} en cours. Gaines au total : ${myelinCount()}.`
      return `${n}.`
    },
  }
}
