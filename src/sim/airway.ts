import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * L'épithélium bronchique : pseudostratifié, cilié, avec son tapis de mucus.
 *
 * Toutes les cellules touchent la lame basale, mais seules les hautes
 * atteignent la lumière. Les cellules basales (KRT5, TP63) sont les souches :
 * quand une cellule de surface meurt, une basale se divise, et sa fille monte
 * occuper la place. Elle passe par le stade « club » (SCGB1A1), puis devient
 * ciliée (FOXJ1 : ~200 cils qui battent) ou caliciforme (MUC5AC : mucus).
 * Les cils battent en onde et poussent le mucus vers la gorge : l'escalator
 * mucociliaire.
 *
 * Références : HPA lung / bronchus single cell ; Rock et al. 2009 (cellules
 * basales souches) ; Montoro et al. 2018 (ionocytes, FOXI1).
 */

const N = 12
const CW = 6.4
const BASE_H = 6
const TOP = 30

export function airwayModel(): SimModel {
  const R = rng(9)
  const cells: SimCell[] = []
  const particles: Particle[] = []
  const x0 = -((N - 1) / 2) * CW
  const colX = (i: number) => x0 + i * CW
  // une cellule de surface par colonne, une basale sous une colonne sur deux
  const slots: (SimCell | null)[] = []
  const basals: SimCell[] = []

  const surface = (i: number, type: string, m: number) => {
    const c = makeCell({ type, x: colX(i), y: BASE_H + 0.4 + lerp(5, TOP - BASE_H - 0.6, m) / 2, w: CW - 0.5, h: lerp(5, TOP - BASE_H - 0.6, m), d: 6 })
    c.data = { col: i, m, life: 30 + R() * 40, age: R() * 20 }
    c.extra.nucY = -0.2
    return c
  }
  for (let i = 0; i < N; i++) {
    const roll = R()
    const ty = i === 7 ? 'ionocyte' : roll < 0.55 ? 'ciliee' : roll < 0.75 ? 'caliciforme' : 'club'
    const c = surface(i, ty, 1)
    slots.push(c); cells.push(c)
    if (i % 2 === 0) {
      const b = makeCell({ type: 'basale', x: colX(i) + CW / 2, y: BASE_H / 2, w: CW * 0.9, h: BASE_H - 0.6, d: 6 })
      b.data = { col: i }
      basals.push(b); cells.push(b)
    }
  }
  for (let k = 0; k < 46; k++) particles.push({ x: x0 + R() * N * CW, y: TOP + 2.6 + R() * 1.4, z: (R() - 0.5) * 4, r: 0.9 + R() * 0.6, color: '#CFE3B8', kind: 'mucus' })

  let t = 0
  let divisions = 0

  const step = (dt: number) => {
    t += dt
    // 1. Les cellules de surface vieillissent ; parfois l'une meurt et tombe
    for (let i = 0; i < N; i++) {
      const c = slots[i]
      if (!c) continue
      c.data.age += dt
      if (c.type !== 'club' && c.type !== 'immature' && c.data.age > c.data.life && !c.dying) {
        c.dying = 0.001
        slots[i] = null
        // la basale la plus proche se divise : fuseau vertical, la fille monte
        const b = basals.reduce((p, q) => (Math.abs(q.data.col - i) < Math.abs(p.data.col - i) ? q : p))
        if (!b.mitosis) {
          divisions++
          startMitosis(b, Math.PI / 2, 2.5, (a, d) => {
            a.type = 'basale'; a.h = BASE_H - 0.6; a.y = BASE_H / 2
            const n = surface(i, 'immature', 0)
            n.x = d.x; n.y = d.y
            n.data.age = 0; n.data.life = 40 + R() * 40
            slots[i] = n
            cells.push(n)
          })
        }
      }
    }
    // 2. La fille monte et se différencie : club, puis ciliée ou caliciforme
    for (const c of cells) {
      if (c.dying > 0) { c.dying += dt / 2.5; c.y += dt * 5; continue }
      if (c.type === 'basale') { c.expr = { KRT5: 1, TP63: 1, MKI67: c.mitosis ? 1 : 0 }; continue }
      const i = c.data.col
      if (c.type === 'immature' || c.type === 'club') {
        c.data.m = Math.min(1, c.data.m + dt / 6)
        if (c.type === 'immature' && c.data.m > 0.55) c.type = 'club'
        if (c.type === 'club' && c.data.age > 14) {
          c.type = R() < 0.7 ? 'ciliee' : 'caliciforme'
          c.data.age = 0
        }
      }
      const m = c.data.m
      c.x = colX(i); c.w = CW - 0.5
      c.h = lerp(5, TOP - BASE_H - 0.6, m)
      c.y = BASE_H + 0.4 + c.h / 2
      const fresh = smooth(0, 6, c.data.age)
      c.extra.cilia = c.type === 'ciliee' ? fresh : 0
      c.extra.mucus = c.type === 'caliciforme' ? 0.6 + 0.4 * fresh : 0
      c.extra.granules = c.type === 'club' ? 0.7 : 0
      c.expr = {
        KRT5: c.type === 'immature' ? 0.5 : 0, SCGB1A1: c.type === 'club' ? 1 : c.type === 'immature' ? 0.4 : c.type === 'caliciforme' ? 0.3 : 0,
        FOXJ1: c.type === 'ciliee' ? 1 : 0, MUC5AC: c.type === 'caliciforme' ? 1 : 0, FOXI1: c.type === 'ionocyte' ? 1 : 0, CFTR: c.type === 'ionocyte' ? 1 : 0.15,
      }
      // les caliciformes sécrètent du mucus
      if (c.type === 'caliciforme' && R() < dt * 0.6) particles.push({ x: c.x, y: TOP + 2.4, z: (R() - 0.5) * 3, r: 1.1, color: '#CFE3B8', kind: 'mucus' })
    }
    // 3. L'escalator : le mucus avance là où il y a des cils
    for (const p of particles) {
      const i = Math.round((p.x - x0) / CW)
      const s = slots[Math.max(0, Math.min(N - 1, i))]
      const push = s && s.type === 'ciliee' ? (s.extra.cilia ?? 0) : 0.1
      p.vx = 3.2 * push + 0.6
      p.vy = 0
      if (p.x > x0 + N * CW) p.x = x0 - CW / 2
    }
    while (particles.length > 70) particles.shift()
    moveParticles(particles, dt)
    advanceMitoses(cells, dt)
    for (let k = cells.length - 1; k >= 0; k--) if (cells[k].dying >= 1) cells.splice(k, 1)
  }

  const NAMES: Record<string, string> = {
    basale: 'Cellule basale', immature: 'Fille en montée', club: 'Cellule club', ciliee: 'Cellule ciliée',
    caliciforme: 'Cellule caliciforme', ionocyte: 'Ionocyte',
  }

  return {
    key: 'bronche',
    title: 'Épithélium bronchique',
    clock: '1 s ≈ 1 jour pour le renouvellement · battement des cils ralenti',
    types: {
      basale: { label: 'Basale', color: '#8C6BD9', desc: 'Souche (KRT5, TP63) : se divise pour remplacer une cellule perdue.' },
      immature: { label: 'En montée', color: '#B9A8E6', desc: 'Fille d’une basale qui grandit vers la lumière.' },
      club: { label: 'Club', color: '#D8875E', desc: 'Sécrétoire (SCGB1A1) ; peut encore devenir ciliée ou caliciforme.', granule: '#9A5A2E' },
      ciliee: { label: 'Ciliée', color: '#7FB7C9', desc: 'FOXJ1 : ~200 cils qui battent ~15 fois par seconde.' },
      caliciforme: { label: 'Caliciforme', color: '#9DBF6E', desc: 'MUC5AC : fabrique le mucus qui piège les poussières.' },
      ionocyte: { label: 'Ionocyte', color: '#3E9C7A', desc: 'Rare, très riche en CFTR : règle l’eau du mucus.' },
    },
    genes: [
      { key: 'KRT5', protein: 'Kératine 5', color: '#8C6BD9', where: 'Basales' },
      { key: 'TP63', protein: 'p63', color: '#6A4FC0', where: 'Basales' },
      { key: 'SCGB1A1', protein: 'Sécrétoglobine (CC10)', color: '#D8875E', where: 'Club' },
      { key: 'FOXJ1', protein: 'FOXJ1 (programme des cils)', color: '#3E9CB5', where: 'Ciliées' },
      { key: 'MUC5AC', protein: 'Mucine 5AC', color: '#7AA03E', where: 'Caliciformes' },
      { key: 'CFTR', protein: 'Canal CFTR', color: '#2F8F5A', where: 'Ionocytes surtout' },
      { key: 'MKI67', protein: 'Ki-67', color: '#D4542A', where: 'Basale qui se divise' },
    ],
    cells,
    step,
    particles,
    particleLegend: [{ color: '#CFE3B8', label: 'Mucus, poussé par les cils vers la gorge' }],
    extras: ['cilia', 'mucus', 'granule'],
    rects: [
      { x: 0, y: -0.6, w: N * CW + 8, h: 1, color: '#A8761F' },
      { x: 0, y: -8, w: N * CW + 8, h: 13, z: -3, color: '#F2E2D8', opacity: 0.55 },
      { x: 0, y: TOP + 3, w: N * CW + 8, h: 3.4, z: -3, color: '#E8F0DA', opacity: 0.55 },
    ],
    note: 'Une seule souche, plusieurs destins : la basale fabrique la cellule club, qui choisit ensuite entre cils et mucus. Si les cils s’arrêtent (tabac, mucoviscidose), le mucus stagne.',
    view: { cx: 0, cy: 14, w: N * CW + 14, h: 52 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} en division : la fille du haut va remplacer la cellule de surface perdue (divisions : ${divisions}).`
      if (c.type === 'immature' || c.type === 'club') return `${n} : ${Math.round(c.data.m * 100)} % de la hauteur. Encore libre de choisir : cils ou mucus.`
      return `${n}.`
    },
  }
}
