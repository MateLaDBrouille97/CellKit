import {
  lerp, makeCell, moveParticles, rng, smooth,
  type Link, type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Une racine de lis colonisée par un champignon mycorhizien à arbuscules
 * (Rhizophagus irregularis), en coupe longitudinale. Le champignon est en
 * bleu : c'est la couleur que lui donne la coloration au bleu trypan, la
 * méthode de tous les laboratoires.
 *
 * 1. Une hyphe du sol touche l'épiderme et s'y aplatit (hyphopode).
 * 2. La cellule de la plante prépare le passage (appareil de prépénétration :
 *    son noyau vient au contact, son cytoplasme forme un pont).
 * 3. L'hyphe traverse, puis court ENTRE les cellules du cortex.
 * 4. Dans une cellule du cortex interne, elle entre et se ramifie en
 *    arbuscule, enveloppé par la membrane de la plante. La cellule allume
 *    RAM1, puis le transporteur de phosphate PT4 et le transporteur de
 *    lipides STR. Le phosphate (orange) passe au végétal, les lipides (vert)
 *    au champignon, qui ne sait pas fabriquer ses acides gras.
 * 5. Après quelques jours, l'arbuscule s'effondre ; la cellule redevient
 *    normale, et un autre arbuscule pousse ailleurs. Des vésicules de réserve
 *    gonflent entre les cellules.
 *
 * Références : Gutjahr & Parniske 2013 ; Luginbuehl et al. 2017 (lipides).
 */

const COLS = 10
const CW = 9.4
const ROWS: [string, number, number][] = [
  ['epiderme', 23.5, 5], ['cortex', 16.5, 7], ['cortex', 9, 7], ['cortex', 1.5, 7], ['endoderme', -4.8, 4.6],
]
const BLUE = '#3F6FB5', BLUE2 = '#6F96CF'

export function arbusculeModel(): SimModel {
  const R = rng(97)
  const cells: SimCell[] = []
  const links: Link[] = []
  const particles: Particle[] = []
  const grid: SimCell[][] = []
  const x0 = -((COLS - 1) / 2) * CW
  ROWS.forEach(([type, y, h], r) => {
    const row: SimCell[] = []
    for (let i = 0; i < COLS; i++) {
      const off = r % 2 ? CW * 0.25 : 0
      const c = makeCell({ type, x: x0 + i * CW + off, y, w: CW - 0.7, h, d: 8 })
      c.data = { r, i }
      c.nucleus = 0.9
      c.extra.nucX = (R() - 0.5) * 0.5
      cells.push(c); row.push(c)
    }
    grid.push(row)
  })

  // le champignon : hyphe du sol, hyphopode, hyphes intercellulaires
  const entryX = x0 + 2 * CW
  const hypho = makeCell({ type: 'hyphopode', x: entryX, y: 27.3, w: 3.6, h: 2, d: 2.4 })
  hypho.data = { fixed: 1 }; hypho.nucleus = 0.5
  cells.push(hypho)
  const spore = makeCell({ type: 'spore', x: entryX - 16, y: 38, w: 6, h: 6, d: 6 })
  spore.data = { fixed: 1 }; spore.nucleus = 0
  cells.push(spore)

  interface Arb { cell: SimCell; t: number; life: number; tree: [number, number, number, number, number][] }
  const arbs: Arb[] = []
  const vesicles: SimCell[] = []
  let t = 0
  let made = 0

  const buildTree = (cx: number, cy: number, w: number, h: number) => {
    const tree: [number, number, number, number, number][] = []
    const grow = (x: number, y: number, a: number, len: number, g: number) => {
      if (g > 5) return
      const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len
      if (Math.abs(nx - cx) > w / 2 - 0.4 || Math.abs(ny - cy) > h / 2 - 0.4) return
      tree.push([x, y, nx, ny, g])
      for (const s of [-1, 1]) grow(nx, ny, a + s * (0.45 + R() * 0.4), len * 0.72, g + 1)
    }
    grow(cx - w / 2 + 0.3, cy + (R() - 0.5) * 1.5, (R() - 0.5) * 0.4, w * 0.3, 0)
    return tree
  }

  const startArb = () => {
    const pool = grid[2].concat(grid[3]).filter((c) => !arbs.some((a) => a.cell === c) && c.type === 'cortex')
    const c = pool[Math.floor(R() * pool.length)]
    if (!c) return
    arbs.push({ cell: c, t: 0, life: 22 + R() * 8, tree: buildTree(c.x, c.y, c.w, c.h) })
    made++
  }
  startArb(); startArb()

  const step = (dt: number) => {
    t += dt
    links.length = 0
    // hyphe extraradicale jusqu'à l'hyphopode, et traversée de l'épiderme
    links.push({ ax: spore.x + 2, ay: spore.y - 2, bx: entryX - 6, by: 31, z: 1, r: 0.5, color: BLUE2 })
    links.push({ ax: entryX - 6, ay: 31, bx: entryX, by: 28, z: 1, r: 0.5, color: BLUE2 })
    for (const [ax, ay, bx, by] of [[entryX + 20, 40, entryX + 26, 31], [entryX + 26, 31, entryX + 40, 33], [entryX - 30, 30, entryX - 22, 40]]) {
      links.push({ ax, ay, bx, by, z: 1, r: 0.4, color: BLUE2 })
    }
    links.push({ ax: entryX, ay: 26.5, bx: entryX + 1, by: 20.5, z: 1.5, r: 0.45, color: BLUE })
    // hyphes intercellulaires, entre les rangées du cortex
    for (const yy of [12.75, 5.25]) {
      links.push({ ax: entryX + 1, ay: 20.5, bx: entryX + 1.5, by: yy, z: 1.5, r: 0.42, color: BLUE })
      links.push({ ax: x0 - 3, ay: yy + Math.sin(t * 0.2) * 0.1, bx: x0 + COLS * CW, by: yy, z: 1.5, r: 0.42, color: BLUE })
    }
    // appareil de prépénétration : le noyau de la cellule épidermique vient au contact
    const epi = grid[0].reduce((p, q) => (Math.abs(q.x - entryX) < Math.abs(p.x - entryX) ? q : p))
    epi.type = 'epiderme_ppa'
    epi.extra.nucX = (entryX - epi.x) / epi.w * 0.6

    // arbuscules : croissance, échanges, effondrement
    for (const a of arbs) {
      a.t += dt
      const c = a.cell
      const grow = smooth(0, 6, a.t)
      const collapse = smooth(a.life - 5, a.life, a.t)
      c.type = collapse > 0.5 ? 'cortex_post' : 'cortex_arb'
      c.extra.nucX = lerp(c.extra.nucX ?? 0, 0, dt)
      c.data.arb = grow * (1 - collapse)
      const shown = Math.floor(a.tree.length * grow)
      for (let k = 0; k < shown; k++) {
        const [ax, ay, bx, by, g] = a.tree[k]
        const shrink = 1 - collapse * 0.7
        const mx = lerp(ax, bx, shrink), my = lerp(ay, by, shrink)
        links.push({ ax, ay, bx: mx, by: my, z: 4.2, r: Math.max(0.12, 0.42 - g * 0.06) * (1 - collapse * 0.5), color: collapse > 0.3 ? '#8FA3C2' : BLUE })
      }
      // échanges à travers la membrane périarbusculaire
      if (grow > 0.6 && collapse < 0.3) {
        if (R() < dt * 5) {
          const tip = a.tree[Math.floor(R() * a.tree.length)]
          particles.push({ x: tip[2], y: tip[3], z: 4.6, r: 0.38, color: '#E07B2F', vx: (R() - 0.5) * 1.5, vy: -2.8, life: 1.6 })
        }
        if (R() < dt * 4) {
          const tip = a.tree[Math.floor(R() * a.tree.length)]
          particles.push({ x: tip[2] + (R() - 0.5) * 2, y: tip[3] + 1.6, z: 4.6, r: 0.34, color: '#5FB35E', vx: (tip[2] - c.x) * -0.05, vy: -1.4, life: 1.1 })
        }
      }
      if (a.t > a.life + 2) { c.type = 'cortex'; c.data.arb = 0 }
    }
    for (let i = arbs.length - 1; i >= 0; i--) if (arbs[i].t > arbs[i].life + 2) arbs.splice(i, 1)
    if (arbs.length < 3 && R() < dt * 0.25) startArb()

    // vésicules de réserve entre les cellules
    if (vesicles.length < 5 && R() < dt * 0.05) {
      const yy = R() < 0.5 ? 12.75 : 5.25
      const v = makeCell({ type: 'vesicule', x: x0 + R() * (COLS - 1) * CW, y: yy, z: 2, w: 0.5, h: 0.4, d: 0.4 })
      v.data = { g: 0 }; v.nucleus = 0
      cells.push(v); vesicles.push(v)
    }
    for (const v of vesicles) { v.data.g += dt; v.w = lerp(0.5, 3.6, smooth(0, 10, v.data.g)); v.h = v.d = v.w * 0.62 }
    for (const c of cells) c.expr = geneOf(c)
    moveParticles(particles, dt)
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    const a = c.data.arb ?? 0
    switch (c.type) {
      case 'cortex_arb': return { RAM1: smooth(0, 0.3, a), PT4: smooth(0.3, 0.7, a), STR: smooth(0.3, 0.7, a), SYMRK: 0.6 }
      case 'cortex_post': return { RAM1: 0.4, PT4: 0.2, STR: 0.2 }
      case 'epiderme_ppa': return { SYMRK: 1, CCaMK: 1 }
      case 'epiderme': case 'cortex': return { SYMRK: 0.3 }
      default: return {}
    }
  }

  const NAMES: Record<string, string> = {
    epiderme: 'Cellule de l’épiderme', epiderme_ppa: 'Cellule de l’épiderme traversée', cortex: 'Cellule du cortex',
    cortex_arb: 'Cellule du cortex avec arbuscule', cortex_post: 'Cellule dont l’arbuscule s’effondre',
    endoderme: 'Endoderme', hyphopode: 'Hyphopode du champignon', spore: 'Spore du champignon', vesicule: 'Vésicule de réserve',
  }

  return {
    key: 'arbuscule',
    title: 'Racine colonisée par un champignon mycorhizien',
    clock: '1 s ≈ 6 h · un arbuscule vit environ une semaine',
    plant: true,
    types: {
      epiderme: { label: 'Épiderme', color: '#DDEBC8', desc: 'Première couche ; le champignon y entre par un hyphopode.' },
      epiderme_ppa: { label: 'Épiderme traversé', color: '#B8D99A', desc: 'Prépare le passage : noyau au contact, pont de cytoplasme (SYMRK, CCaMK).' },
      cortex: { label: 'Cortex', color: '#EFE8CF', desc: 'Grandes cellules de réserve, entre lesquelles court le champignon.' },
      cortex_arb: { label: 'Avec arbuscule', color: '#F2C98A', desc: 'Héberge un arbuscule : RAM1, PT4 (phosphate), STR (lipides).' },
      cortex_post: { label: 'Arbuscule effondré', color: '#E2D7B8', desc: 'L’arbuscule meurt, la cellule redevient normale.' },
      endoderme: { label: 'Endoderme', color: '#C9A87A', desc: 'Barrière : jamais colonisé.' },
      hyphopode: { label: 'Hyphopode', color: BLUE, desc: 'Hyphe aplatie contre l’épiderme, avant d’entrer.', shape: 'sphere' },
      spore: { label: 'Spore', color: '#E0BE62', desc: 'Spore du sol, pleine de lipides et de centaines de noyaux.', shape: 'sphere' },
      vesicule: { label: 'Vésicule', color: BLUE2, desc: 'Réserve de lipides du champignon, entre les cellules.', shape: 'sphere' },
    },
    genes: [
      { key: 'SYMRK', protein: 'SYMRK (voie symbiotique commune)', color: '#6A5ACD', where: 'Cellules au contact du champignon' },
      { key: 'CCaMK', protein: 'CCaMK (décode le calcium)', color: '#8C6BD9', where: 'Cellule traversée' },
      { key: 'RAM1', protein: 'RAM1 (facteur de transcription)', color: '#D4542A', where: 'Cellule avec arbuscule' },
      { key: 'PT4', protein: 'PT4 (transporteur de phosphate)', color: '#E07B2F', where: 'Membrane autour de l’arbuscule' },
      { key: 'STR', protein: 'STR (transporteur de lipides)', color: '#5FB35E', where: 'Membrane autour de l’arbuscule' },
    ],
    cells,
    step,
    links,
    particles,
    particleLegend: [
      { color: BLUE, label: 'Champignon (bleu trypan)' },
      { color: '#E07B2F', label: 'Phosphate : du champignon à la plante' },
      { color: '#5FB35E', label: 'Lipides : de la plante au champignon' },
    ],
    rects: [
      { x: 0, y: 35, w: 104, h: 14, z: -4, color: '#B89A72', opacity: 0.35, label: 'Sol' },
      { x: 0, y: -11, w: 104, h: 8, z: -3, color: '#D9C98E', opacity: 0.7, label: 'Cylindre central' },
    ],
    note: `Le lis nourrit son champignon, le champignon nourrit le lis. Les gènes de la plante qui l’accueillent (SYMRK, CCaMK) servent aussi, chez les légumineuses, à accueillir les bactéries fixatrices d’azote.`,
    view: { cx: 0, cy: 14, w: 100, h: 56 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.type === 'cortex_arb') return `${n} : l’arbuscule occupe ${Math.round((c.data.arb ?? 0) * 100)} % de sa taille. Arbuscules formés : ${made}.`
      return `${n}.`
    },
  }
}
