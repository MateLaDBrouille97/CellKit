import { makeCell, moveParticles, rng, type Link, type Particle, type SimCell, type SimModel } from '@/sim/engine'

/**
 * Un morceau de cortex cérébelleux : trois couches, pas six.
 *
 *  - Couche des grains (profonde) : les grains, minuscules et innombrables
 *    (l'essentiel des ≈ 86 milliards de neurones de l'encéphale ; seuls 19 %
 *    sont dans le cortex cérébral : Azevedo et al. 2009, doi:10.1002/cne.21974).
 *    Les fibres moussues (moelle, pont) les réveillent ; les cellules de Golgi
 *    les freinent.
 *  - Couche des cellules de Purkinje : une seule rangée de grands neurones.
 *    Leur arbre dendritique est plat, comme un éventail, tendu en travers des
 *    fibres parallèles. Une seule fibre grimpante (olive inférieure) s'enroule
 *    sur chacun ; quand elle décharge, toute la cellule s'embrase : le pic
 *    complexe. L'axone de Purkinje est la seule sortie du cortex cérébelleux,
 *    et il inhibe (GABA) les noyaux profonds (Ransdell & Nerbonne 2018,
 *    doi:10.1007/s00018-018-2868-y).
 *  - Couche moléculaire (surface) : les fibres parallèles, axones des grains
 *    divisés en T, qui courent le long de la lamelle ; cellules en panier et
 *    étoilées, qui freinent les Purkinje ; fibres de la glie de Bergmann.
 *  Les cellules de Purkinje ne portent pas NeuN (RBFOX3) : le marqueur
 *  « neuronal » classique les laisse dans l'ombre.
 */

export const CERV = { W: 100, D: 40, Y0: 62, BLANC: 8 }
/** Couches, de la surface vers la profondeur : moléculaire, Purkinje, grains. */
export const CERV_COUCHES = [
  { nom: 'moléculaire', haut: 62, bas: 35 },
  { nom: 'Purkinje', haut: 35, bas: 32 },
  { nom: 'grains', haut: 32, bas: 6 },
]
export const Y_PURKINJE = 33.5
/** Les Purkinje : x, z. Leurs éventails sont dans le plan x-y ; les fibres parallèles courent selon z. */
export const PURKINJE: [number, number][] = [[-36, -3], [-12, 4], [12, -4], [36, 3]]
/** La cellule qui reçoit la fibre grimpante dessinée. */
export const GRIMPEE = 1

export function cerveletModel(): SimModel {
  const R = rng(41)
  const cells: SimCell[] = []
  const links: Link[] = []
  const particles: Particle[] = []
  const add = (c: SimCell) => { cells.push(c); return c }
  const { D } = CERV

  const purk = PURKINJE.map(([x, z], i) => {
    const c = add(makeCell({ type: 'purkinje', x, y: Y_PURKINJE, z, w: 4, h: 4.4, d: 4 }))
    c.data = { fixed: 1, v: R(), cs: 1.5 + i * 1.3, dernierCS: -9 }
    return c
  })

  // les grains et leur axone : il monte, puis se divise en T en une fibre parallèle
  const grains: SimCell[] = []
  for (let k = 0; k < 34; k++) {
    const x = -46 + R() * 92, z = -16 + R() * 32, y = 9 + R() * 20
    const g = add(makeCell({ type: 'grain', x, y, z, w: 1.7, h: 1.7, d: 1.7 }))
    const yF = 37 + R() * 22
    g.data = { fixed: 1, v: R() * 2, yF }
    grains.push(g)
    links.push({ ax: x, ay: y + 0.8, bx: x, by: yF, z, r: 0.12, color: '#B9C3A2' })
    links.push({ ax: x, ay: yF, bx: x, by: yF, z: -D / 2 + 0.6, bz: D / 2 - 0.6, r: 0.13, color: '#C9D0B4' })
  }
  for (const [x, y, z] of [[-24, 26, 9], [22, 27, -10]]) {
    const c = add(makeCell({ type: 'golgi', x, y, z, w: 3.4, h: 3.4, d: 3.4 }))
    c.data = { fixed: 1 }; c.extra.process = 1
  }
  for (const [x, y, z] of [[-24, 38, -6], [0, 38.5, 8], [24, 38, -2], [-30, 53, 6], [18, 52, -9]]) {
    const c = add(makeCell({ type: 'panier', x, y, z, w: 2.6, h: 2.6, d: 2.6 }))
    c.data = { fixed: 1 }; c.extra.process = 1
  }
  // la glie de Bergmann : corps à côté des Purkinje, fibres radiales jusqu'à la surface
  for (const [x, z] of [[-24, 9], [0, -9], [24, 10]]) {
    const c = add(makeCell({ type: 'bergmann', x, y: Y_PURKINJE, z, w: 2.6, h: 2.6, d: 2.6 }))
    c.data = { fixed: 1 }
    for (const dx of [-1.5, 1.5]) links.push({ ax: x, ay: Y_PURKINJE + 1.2, bx: x + dx, by: CERV.Y0 - 0.4, z, r: 0.22, color: '#8FC09A' })
  }
  for (const [x, z] of [[-14, -8], [20, 9]]) {
    const c = add(makeCell({ type: 'oligo', x, y: 2, z, w: 2.8, h: 2.8, d: 2.8 }))
    c.data = { fixed: 1 }
  }
  {
    const m = add(makeCell({ type: 'microglie', x: 34, y: 18, z: 12, w: 3, h: 2.4, d: 2.8 }))
    m.data = { hx: 34, hy: 18, hz: 12, ph: 2 }; m.extra.process = 1; m.extra.crawl = 1
  }

  let t = 0
  const minuteries: { t: number; f: () => void }[] = []
  const plusTard = (d: number, f: () => void) => minuteries.push({ t: d, f })

  const step = (dt: number) => {
    t += dt
    for (let i = minuteries.length - 1; i >= 0; i--) { minuteries[i].t -= dt; if (minuteries[i].t <= 0) { minuteries[i].f(); minuteries.splice(i, 1) } }
    for (const c of cells) c.extra.flash = Math.max(0, (c.extra.flash ?? 0) - dt * 3)

    // un grain décharge : l'influx monte, puis file des deux côtés le long de la fibre parallèle
    for (const g of grains) {
      g.data.v += dt * 0.12 * (0.5 + R())
      if (g.data.v < 1) continue
      g.data.v = 0; g.extra.flash = 1
      const monte = (g.data.yF - g.y) / 30
      particles.push({ x: g.x, y: g.y, z: g.z, r: 0.45, color: '#F2C230', vy: 30, life: monte })
      plusTard(monte, () => {
        for (const s of [-1, 1]) {
          const dist = s > 0 ? D / 2 - g.z : g.z + D / 2
          particles.push({ x: g.x, y: g.data.yF, z: g.z, r: 0.45, color: '#F2C230', vz: s * 24, life: dist / 24 })
        }
        // les fibres parallèles qui croisent un éventail l'excitent un peu (pics simples)
        for (const p of purk) if (Math.abs(p.x - g.x) < 9) p.data.v += 0.35
      })
    }
    // les Purkinje : pics simples fréquents ; de temps en temps, la fibre grimpante → pic complexe
    for (const p of purk) {
      p.data.v += dt * 0.5
      if (p.data.v >= 1) {
        p.data.v = 0; p.extra.flash = Math.max(p.extra.flash ?? 0, 0.6)
        particles.push({ x: p.x, y: p.y - 2, z: p.z, r: 0.5, color: '#7C6BD0', vy: -22, life: (p.y - CERV_COUCHES[2].bas + CERV.BLANC) / 22 })
      }
      p.data.cs -= dt
      if (p.data.cs <= 0) {
        p.data.cs = 3.5 + R() * 2.5; p.data.dernierCS = t
        p.extra.flash = 1.6
      }
      p.data.depuisCS = t - p.data.dernierCS
    }
    const m = cells.find((c) => c.type === 'microglie')
    if (m) { m.x = m.data.hx + Math.sin(t * 0.13) * 5; m.y = m.data.hy + Math.cos(t * 0.11) * 3; m.z = m.data.hz + Math.sin(t * 0.09) * 3 }
    moveParticles(particles, dt)
    for (const c of cells) c.expr = geneOf(c)
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    switch (c.type) {
      case 'purkinje': return { CALB1: 1, PVALB: 1, GAD1: 1 }
      case 'grain': return { RBFOX3: 1, GABRA6: 1 }
      case 'golgi': return { RBFOX3: 1, GAD1: 1 }
      case 'panier': return { RBFOX3: 1, GAD1: 1, PVALB: 1 }
      case 'bergmann': return { GFAP: 1 }
      case 'oligo': return { MBP: 1 }
      case 'microglie': return { AIF1: 1 }
      default: return {}
    }
  }

  const NOMS: Record<string, string> = {
    purkinje: 'Cellule de Purkinje', grain: 'Grain', golgi: 'Cellule de Golgi', panier: 'Cellule en panier ou étoilée',
    bergmann: 'Glie de Bergmann', oligo: 'Oligodendrocyte', microglie: 'Microglie',
  }

  return {
    key: 'cervelet',
    title: 'Cortex cérébelleux',
    clock: 'influx ralenti ~10 000 fois',
    types: {
      purkinje: { label: 'Purkinje', color: '#7C6BD0', desc: 'Grand neurone en éventail ; seule sortie du cortex cérébelleux, il inhibe (GABA) les noyaux profonds.', shape: 'sphere' },
      grain: { label: 'Grain', color: '#9DB07A', desc: 'Le neurone le plus nombreux de l’encéphale ; son axone devient une fibre parallèle.', shape: 'sphere' },
      golgi: { label: 'Golgi', color: '#D8875E', desc: 'Interneurone de la couche des grains : il freine les grains.', shape: 'sphere' },
      panier: { label: 'Panier / étoilée', color: '#E0A14A', desc: 'Interneurones de la couche moléculaire : ils freinent les Purkinje.', shape: 'sphere' },
      bergmann: { label: 'Glie de Bergmann', color: '#5E9E6B', desc: 'Astrocyte à fibres radiales, qui guide et entoure les synapses des Purkinje.', shape: 'sphere' },
      oligo: { label: 'Oligodendrocyte', color: '#E2D7A8', desc: 'Myélinise les axones de la substance blanche.', shape: 'sphere' },
      microglie: { label: 'Microglie', color: '#C0457F', desc: 'Macrophage résident : palpe en permanence.', shape: 'spindle' },
    },
    genes: [
      { key: 'CALB1', protein: 'Calbindine', color: '#7C6BD0', where: 'Purkinje' },
      { key: 'RBFOX3', protein: 'NeuN', color: '#9DB07A', where: 'Grains, interneurones (pas les Purkinje)' },
      { key: 'GABRA6', protein: 'Récepteur GABA-A α6', color: '#6F8F3E', where: 'Grains seulement' },
      { key: 'PVALB', protein: 'Parvalbumine', color: '#E0A14A', where: 'Purkinje, panier, étoilées' },
      { key: 'GAD1', protein: 'GAD67 (fabrique le GABA)', color: '#D8875E', where: 'Tous les neurones inhibiteurs' },
      { key: 'GFAP', protein: 'GFAP', color: '#4E9A64', where: 'Glie de Bergmann' },
    ],
    cells,
    step,
    links,
    particles,
    particleLegend: [{ color: '#F2C230', label: 'Influx d’un grain, puis le long de la fibre parallèle' }, { color: '#7C6BD0', label: 'Sortie de Purkinje vers les noyaux profonds' }],
    extras: ['process'],
    rects: [],
    note: 'Toute l’information entre par les grains et les fibres grimpantes, et ne sort que par les cellules de Purkinje, qui inhibent. Le cervelet n’ordonne pas les mouvements : il les corrige.',
    view: { cx: 0, cy: 27, w: 150, h: 96 },
    describe: (c) => {
      const n = NOMS[c.type] ?? c.type
      if (c.type === 'purkinje') return (c.data.depuisCS ?? 9) < 0.6 ? `${n} : pic complexe, déclenché par sa fibre grimpante.` : `${n} : pics simples, au rythme des fibres parallèles.`
      return `${n}.`
    },
  }
}
