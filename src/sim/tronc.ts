import { makeCell, moveParticles, rng, type Link, type Particle, type SimCell, type SimModel } from '@/sim/engine'

/**
 * Le tronc cérébral, en coupe transversale du mésencéphale : des noyaux de
 * neurones (substance grise) mêlés à des faisceaux d'axones (substance
 * blanche), sans couches. L'axe z du bloc est l'axe du tronc : vers +z, le
 * cerveau ; vers −z, la moelle.
 *
 *  - Autour de l'aqueduc : le noyau du nerf oculomoteur (III), dont les
 *    motoneurones envoient leurs axones vers l'avant, entre les pédoncules.
 *  - La formation réticulée : des neurones épars aux longues dendrites, qui
 *    règlent la vigilance.
 *  - La substance noire compacte : les neurones à dopamine, chargés de
 *    neuromélanine (d'où la couleur), qui se projettent vers le striatum.
 *    Ce sont eux qui dégénèrent dans la maladie de Parkinson
 *    (Chinta & Andersen 2005, doi:10.1016/j.biocel.2004.09.009).
 *  - Les pédoncules cérébraux : le faisceau corticospinal, qui descend du
 *    cortex moteur vers la moelle.
 */

export const TRONC = { W: 100, D: 40, H: 60 }
export const AQUEDUC: [number, number] = [0, 50]
/** Les deux pédoncules : centre (x, y) et demi-axes. */
export const PEDONCULES: [number, number, number, number][] = [[-30, 10, 13, 7], [30, 10, 13, 7]]

export function troncModel(): SimModel {
  const R = rng(91)
  const cells: SimCell[] = []
  const links: Link[] = []
  const particles: Particle[] = []
  const add = (c: SimCell) => { cells.push(c); return c }
  const { D } = TRONC

  // noyau oculomoteur : sous l'aqueduc, de part et d'autre de la ligne médiane
  const motos: SimCell[] = []
  for (let k = 0; k < 8; k++) {
    const cote = k % 2 ? 1 : -1, x = cote * (2.5 + (k >> 1) % 2 * 4), y = 41 - (k >> 2) * 4, z = -8 + (k >> 1) * 5
    const c = add(makeCell({ type: 'moto', x, y, z, w: 3.4, h: 3.4, d: 3.4 }))
    c.data = { fixed: 1, v: R(), sortie: cote * 4 }; c.extra.process = 1
    motos.push(c)
    // l'axone descend entre les pédoncules : la racine du nerf III
    links.push({ ax: x, ay: y - 1.5, bx: cote * 3.5, by: 1, z, bz: z + 2, r: 0.3, color: '#C99B5A' })
  }
  // formation réticulée
  for (const [x, y, z] of [[-16, 34, 6], [14, 33, -6], [-8, 28, -12], [10, 26, 12], [-20, 26, -2]]) {
    const c = add(makeCell({ type: 'reticule', x, y, z, w: 2.8, h: 2.8, d: 2.8 }))
    c.data = { fixed: 1, v: R() }; c.extra.process = 1
    for (const [dx, dy] of [[-7, 3], [7, -2], [2, 7]]) links.push({ ax: x, ay: y, bx: x + dx, by: y + dy, z, r: 0.16, color: '#B5A9CF' })
  }
  // substance noire compacte : une bande au-dessus de chaque pédoncule
  const dopa: SimCell[] = []
  for (const cote of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const f = k / 6, x = cote * (12 + f * 24), y = 21 - f * 3 + Math.sin(k * 1.7) * 1.2, z = -14 + ((k * 7) % 5) * 7
      const c = add(makeCell({ type: 'dopamine', x, y, z, w: 3, h: 2.4, d: 2.6 }))
      c.data = { fixed: 1, v: R(), rythme: 0.35 + R() * 0.1 }; c.extra.process = 1
      dopa.push(c)
      // l'axone monte vers le striatum (vers +z, hors du bloc)
      links.push({ ax: x, ay: y, bx: x * 0.7, by: y + 6, z, bz: D / 2 + 3, r: 0.18, color: '#8A6A55' })
    }
  }
  // le faisceau corticospinal : des axones qui traversent les pédoncules de bout en bout
  for (const [cx, cy, ax, ay] of PEDONCULES) {
    for (let k = 0; k < 16; k++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.85
      const x = cx + Math.cos(a) * ax * r, y = cy + Math.sin(a) * ay * r
      links.push({ ax: x, ay: y, bx: x, by: y, z: D / 2 + 2, bz: -D / 2 - 2, r: 0.45, color: '#F1EADB' })
    }
  }
  for (const [x, y, z] of [[-24, 38, 8], [22, 40, -10], [0, 20, 14]]) {
    const c = add(makeCell({ type: 'astrocyte', x, y, z, w: 2.8, h: 2.8, d: 2.8 }))
    c.data = { fixed: 1 }; c.extra.process = 1
  }
  for (const [x, y, z] of [[-30, 12, -12], [30, 9, 10]]) {
    const c = add(makeCell({ type: 'oligo', x, y, z, w: 2.6, h: 2.6, d: 2.6 }))
    c.data = { fixed: 1 }
  }
  const micro = add(makeCell({ type: 'microglie', x: -22, y: 22, z: 4, w: 3, h: 2.4, d: 2.8 }))
  micro.data = { hx: -22, hy: 22, hz: 4 }; micro.extra.process = 1; micro.extra.crawl = 1

  let t = 0
  const step = (dt: number) => {
    t += dt
    for (const c of cells) c.extra.flash = Math.max(0, (c.extra.flash ?? 0) - dt * 3)
    // les neurones à dopamine battent seuls, lentement et régulièrement (pacemakers)
    for (const c of dopa) {
      c.data.v += dt * c.data.rythme
      if (c.data.v < 1) continue
      c.data.v = 0; c.extra.flash = 0.8
      const life = 1.4
      particles.push({ x: c.x, y: c.y, z: c.z, r: 0.45, color: '#D9A24A', vx: (c.x * 0.7 - c.x) / life, vy: 6 / life, vz: (D / 2 + 3 - c.z) / life, life })
    }
    // les motoneurones du III : des salves brèves (un mouvement des yeux)
    if (R() < dt * 0.5) {
      const cote = R() < 0.5 ? -1 : 1
      for (const c of motos) if (Math.sign(c.x) === cote) {
        c.extra.flash = 1
        particles.push({ x: c.x, y: c.y, z: c.z, r: 0.5, color: '#F2C230', vx: (cote * 3.5 - c.x) / 0.9, vy: (1 - c.y) / 0.9, vz: 2 / 0.9, life: 0.9 })
      }
    }
    for (const c of cells) if (c.type === 'reticule') { c.data.v += dt * 0.3 * (0.5 + R()); if (c.data.v > 1) { c.data.v = 0; c.extra.flash = 0.7 } }
    // le faisceau corticospinal : des influx qui descendent vers la moelle
    if (R() < dt * 4) {
      const [cx, cy, ax, ay] = PEDONCULES[R() < 0.5 ? 0 : 1]
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.85
      particles.push({ x: cx + Math.cos(a) * ax * r, y: cy + Math.sin(a) * ay * r, z: D / 2 + 2, r: 0.55, color: '#F2C230', vz: -60, life: (D + 4) / 60 })
    }
    micro.x = micro.data.hx + Math.sin(t * 0.13) * 5; micro.y = micro.data.hy + Math.cos(t * 0.11) * 3; micro.z = micro.data.hz + Math.sin(t * 0.09) * 4
    moveParticles(particles, dt)
    for (const c of cells) c.expr = geneOf(c)
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    switch (c.type) {
      case 'moto': return { RBFOX3: 1, CHAT: 1 }
      case 'dopamine': return { RBFOX3: 1, TH: 1, SLC6A3: 1 }
      case 'reticule': return { RBFOX3: 1 }
      case 'astrocyte': return { GFAP: 1 }
      case 'oligo': return { MBP: 1 }
      case 'microglie': return { AIF1: 1 }
      default: return {}
    }
  }

  const NOMS: Record<string, string> = {
    moto: 'Motoneurone du nerf oculomoteur', dopamine: 'Neurone à dopamine (substance noire)', reticule: 'Neurone de la formation réticulée',
    astrocyte: 'Astrocyte', oligo: 'Oligodendrocyte', microglie: 'Microglie',
  }

  return {
    key: 'tronc',
    title: 'Tronc cérébral (mésencéphale)',
    clock: 'influx ralenti ~10 000 fois',
    types: {
      dopamine: { label: 'Dopamine', color: '#6B4A36', desc: 'Substance noire compacte : bat seul, envoie la dopamine au striatum. Il dégénère dans la maladie de Parkinson.', shape: 'sphere' },
      moto: { label: 'Motoneurone (III)', color: '#C98A3A', desc: 'Noyau oculomoteur : commande les muscles qui bougent l’œil (acétylcholine).', shape: 'sphere' },
      reticule: { label: 'Réticulé', color: '#8C7DB5', desc: 'Formation réticulée : longues dendrites, règle la vigilance.', shape: 'sphere' },
      astrocyte: { label: 'Astrocyte', color: '#5E9E6B', desc: 'Recycle les neurotransmetteurs, nourrit les neurones.', shape: 'sphere' },
      oligo: { label: 'Oligodendrocyte', color: '#E2D7A8', desc: 'Gaine les axones des faisceaux.', shape: 'sphere' },
      microglie: { label: 'Microglie', color: '#C0457F', desc: 'Macrophage résident : palpe en permanence.', shape: 'spindle' },
    },
    genes: [
      { key: 'TH', protein: 'Tyrosine hydroxylase (fabrique la dopamine)', color: '#6B4A36', where: 'Neurones à dopamine' },
      { key: 'SLC6A3', protein: 'Transporteur de la dopamine (DAT)', color: '#A3714A', where: 'Neurones à dopamine' },
      { key: 'CHAT', protein: 'Choline acétyltransférase', color: '#C98A3A', where: 'Motoneurones' },
      { key: 'RBFOX3', protein: 'NeuN', color: '#8C7DB5', where: 'Neurones' },
      { key: 'GFAP', protein: 'GFAP', color: '#4E9A64', where: 'Astrocytes' },
      { key: 'MBP', protein: 'Protéine basique de la myéline', color: '#B8962E', where: 'Oligodendrocytes' },
    ],
    cells,
    step,
    links,
    particles,
    particleLegend: [{ color: '#D9A24A', label: 'Dopamine : influx vers le striatum' }, { color: '#F2C230', label: 'Influx moteurs (nerf III, faisceau corticospinal)' }],
    extras: ['process'],
    rects: [],
    note: 'Pas de couches : des noyaux et des faisceaux. La bande sombre est la substance noire ; dans la maladie de Parkinson, ses neurones meurent et elle pâlit.',
    view: { cx: 0, cy: 28, w: 140, h: 90 },
    describe: (c) => `${NOMS[c.type] ?? c.type}.`,
  }
}
