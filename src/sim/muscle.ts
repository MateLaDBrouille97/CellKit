import {
  advanceMitoses, lerp, makeCell, smooth, startMitosis, window4,
  type Link, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Le muscle squelettique (quadriceps), en coupe longitudinale.
 *
 * Une fibre musculaire est UNE cellule géante, née de la fusion de centaines
 * de myoblastes : ses noyaux (des centaines) sont plaqués sous la membrane, et
 * son cytoplasme est rempli de sarcomères alignés, d'où les stries. Les fibres
 * lentes (type I, MYH7) et rapides (type IIa, MYH2) se mélangent en mosaïque.
 *
 * À chaque influx du motoneurone, le calcium monte (éclair) et les sarcomères
 * raccourcissent : les bandes A gardent leur largeur, les bandes I se
 * resserrent (filaments glissants).
 *
 * Une fibre ne se divise pas. Quand elle est lésée, ce sont les cellules
 * satellites (PAX7), endormies entre la fibre et sa lame basale, qui
 * réparent : activation (MYF5, MYOD1), division asymétrique (une fille
 * retourne au repos), prolifération des myoblastes (Ki-67), sortie du cycle
 * (MYOG), puis FUSION en un myotube aux noyaux centraux, qui exprime d'abord
 * la myosine embryonnaire (MYH3) avant de mûrir. Les macrophages nettoient
 * d'abord la zone nécrosée.
 *
 * Références : Relaix & Zammit 2012 (cellules satellites) ; Kuang et al. 2007
 * (division asymétrique) ; Schiaffino & Reggiani 2011 (types de fibres) ;
 * HPA skeletal muscle single cell.
 */

const ROWS = 4
const RH = 9.4
const FH = 7.6
const LEN = 92
const PERIOD = 1.6

export function muscleModel(): SimModel {
  const cells: SimCell[] = []
  const links: Link[] = []
  const add = (c: SimCell) => { cells.push(c); return c }
  const rowY = (r: number) => r * RH

  const fibre = (r: number) => {
    const f = add(makeCell({ type: r % 2 ? 'rapide' : 'lente', x: 0, y: rowY(r), w: LEN, h: FH, d: 7 }))
    f.data = { row: r, x0: 0, w0: LEN, nmj: 1 }
    f.extra = { striae: 1, myonuclei: 12, central: 0 }
    f.nucleus = 0
    return f
  }
  for (let r = 0; r < ROWS; r++) fibre(r)
  const sats: SimCell[] = []
  for (let r = 0; r < ROWS; r++) {
    const s = add(makeCell({ type: 'satellite', x: -4 + r * 7, y: rowY(r) + FH / 2 + 0.7, w: 6, h: 1.4, d: 3 }))
    s.data = { row: r, hx: -4 + r * 7 }
    s.nucleus = 0.7
    sats.push(s)
  }
  // capillaires entre les fibres, motoneurone et ses plaques motrices
  for (let r = 0; r < ROWS - 1; r++) links.push({ ax: -50, ay: rowY(r) + RH / 2, bx: 50, by: rowY(r) + RH / 2, z: -3, r: 0.55, color: '#C0392B' })
  const NMJ_X = -30
  links.push({ ax: -52, ay: rowY(ROWS - 1) + 10, bx: NMJ_X - 6, by: rowY(ROWS - 1) + 7, z: 3, r: 0.45, color: '#E2C25A' })
  for (let r = 0; r < ROWS; r++) {
    links.push({ ax: NMJ_X - 6, ay: rowY(ROWS - 1) + 7, bx: NMJ_X + r * 1.2, by: rowY(r) + FH / 2 + 0.2, z: 3.6, r: 0.3, color: '#E2C25A' })
    links.push({ ax: NMJ_X - 1 + r * 1.2, ay: rowY(r) + FH / 2 + 0.25, bx: NMJ_X + 2 + r * 1.2, by: rowY(r) + FH / 2 + 0.25, z: 3.6, r: 0.55, color: '#D9A82E' })
  }

  let t = 0
  let nextInjury = 6
  let injRow = 0
  let phase = 0   // 0 : rien ; sinon temps depuis la lésion
  let gap: { L: SimCell; N: SimCell | null; Rt: SimCell; row: number } | null = null
  let myotube: SimCell | null = null
  const macros: SimCell[] = []

  const injure = (r: number) => {
    const f = cells.find((c) => c.data.row === r && (c.type === 'lente' || c.type === 'rapide') && c.w > LEN * 0.9)
    if (!f) return
    cells.splice(cells.indexOf(f), 1)
    const ty = f.type
    const mk = (x: number, w: number, type: string) => {
      const c = add(makeCell({ type, x, y: rowY(r), w, h: FH, d: 7 }))
      c.data = { row: r, x0: x, w0: w, nmj: x < 0 ? 1 : 0, ft: ty === 'lente' ? 0 : 1 }
      c.extra = { striae: 1, myonuclei: 4, central: 0 }
      c.nucleus = 0
      return c
    }
    const L = mk(-30.5, 31, ty)
    const N = mk(0, 29, 'necrose')
    const Rt = mk(30.5, 31, ty)
    gap = { L, N, Rt, row: r }
    phase = 0.001
    for (let k = 0; k < 2; k++) {
      const m = add(makeCell({ type: 'macrophage', x: -6 + k * 12, y: -14, w: 5, h: 4.4, d: 4 }))
      m.data = { k, row: r }
      m.extra = { process: 0.7, crawl: 1 }
      macros.push(m)
    }
  }

  const step = (dt: number) => {
    t += dt
    // 1. Influx moteur, calcium, contraction (fibres innervées seulement)
    for (const c of cells) {
      const isFiber = c.type === 'lente' || c.type === 'rapide' || c.type === 'myotube'
      if (!isFiber) continue
      const ph = (((t - c.data.row * 0.4) % PERIOD) + PERIOD) % PERIOD
      const ok = c.data.nmj && (c.type !== 'myotube' || (c.extra.striae ?? 0) > 0.6)
      c.extra.flash = ok ? window4(0, 0.03, 0.1, 0.25, ph) : 0
      c.extra.contract = ok ? window4(0.04, 0.16, 0.3, 0.6, ph) : 0
      c.w = c.data.w0 * (1 - 0.05 * c.extra.contract)
      // la fibre raccourcit vers son milieu (la plaque motrice)
      c.x = c.data.x0 * (1 - 0.05 * c.extra.contract)
    }

    // 2. Lésion et réparation
    nextInjury -= dt
    if (!gap && nextInjury < 0) { injure(injRow % ROWS); injRow++ }
    if (gap) {
      phase += dt
      const g = gap
      if (g.N) {
        g.N.extra.striae = Math.max(0, 1 - phase / 3)
        g.N.extra.myonuclei = phase < 2 ? 4 : 0
        if (phase > 3 && !g.N.dying) g.N.dying = 0.001
        if (g.N.dying > 0) g.N.dying += dt / 5
        if (g.N.dying >= 1) { cells.splice(cells.indexOf(g.N), 1); g.N = null }
      }
      // les macrophages viennent nettoyer, puis repartent
      for (const m of macros) {
        const k = m.data.k
        const there = smooth(1, 4, phase) * (1 - smooth(11, 15, phase))
        m.x = lerp(-6 + k * 12, -7 + k * 14, there) + Math.sin(t * 0.7 + k) * 1.5
        m.y = lerp(-14, rowY(g.row) + (k ? -1.5 : 1.5), there)
      }
      // la cellule satellite de cette fibre s'active et se divise
      const sat = sats[g.row]
      if (phase > 2 && sat.type === 'satellite') { sat.type = 'activee'; sat.data.age = 0 }
      if (sat.type === 'activee' && !sat.mitosis) {
        sat.data.age += dt
        sat.w = lerp(6, 5, smooth(0, 2, sat.data.age)); sat.h = lerp(1.4, 4, smooth(0, 2, sat.data.age))
        sat.x = lerp(sat.data.hx, -2, smooth(0, 2, sat.data.age))
        if (sat.data.age > 2.2) {
          startMitosis(sat, Math.PI / 2, 2.4, (a, b) => {
            // la fille contre la lame basale (au-dessus) reste souche ;
            // celle qui touche la fibre devient myoblaste (asymétrie)
            const [up, down] = a.y > b.y ? [a, b] : [b, a]
            up.type = 'satellite'; up.w = 6; up.h = 1.4; up.data = { ...up.data, age: 0 }
            down.type = 'myoblaste'; down.w = 5; down.h = 3; down.data = { row: g.row, age: 0, gen: 0, slot: 0 }
            sats[g.row] = up
            cells.push(b)
          })
        }
      }
      if (sat.type === 'satellite' && sat.data.age !== undefined) {
        sat.data.age += dt
        sat.x = lerp(sat.x, sat.data.hx, dt); sat.y = rowY(g.row) + FH / 2 + 0.7
      }
      // myoblastes : prolifèrent, puis sortent du cycle (MYOG)
      const mbs = cells.filter((c) => c.type === 'myoblaste' || c.type === 'myocyte')
      mbs.forEach((c, i) => {
        if (c.mitosis) return
        c.data.age += dt
        const slotX = -10.5 + (i % 4) * 7
        if (c.type === 'myoblaste') {
          c.x = lerp(c.x, slotX, dt * 1.5); c.y = lerp(c.y, rowY(g.row) + (i % 2 ? 1.2 : -1.2), dt * 1.5)
          if (c.data.gen < 2 && c.data.age > 2 && mbs.length < 4) {
            c.data.gen++; c.data.age = 0
            startMitosis(c, 0, 2, (a, b) => {
              a.w = b.w = 5; a.h = b.h = 3
              b.data = { ...b.data, age: 0 }
              cells.push(b)
            })
          } else if (phase > 15 && mbs.length >= 4) { c.type = 'myocyte'; c.data.age = 0 }
        } else {
          // le myocyte s'allonge et s'aligne sur l'axe de la fibre
          c.w = lerp(5, 8, smooth(0, 2, c.data.age)); c.h = lerp(3, 2.6, smooth(0, 2, c.data.age))
          c.x = lerp(c.x, slotX * (1 - smooth(2, 5, c.data.age) * 0.5), dt * 1.5)
          c.y = lerp(c.y, rowY(g.row), dt * 1.5)
        }
      })
      // fusion : les myocytes ne font plus qu'une cellule, le myotube
      if (!myotube && phase > 22 && mbs.length && mbs.every((c) => c.type === 'myocyte')) {
        for (const c of mbs) c.dying = 0.6
        myotube = add(makeCell({ type: 'myotube', x: 0, y: rowY(g.row), w: 14, h: FH * 0.7, d: 6 }))
        myotube.data = { row: g.row, x0: 0, w0: 14, nmj: 0, age: 0, ft: g.L.data.ft }
        myotube.extra = { striae: 0, myonuclei: mbs.length, central: 1 }
        myotube.nucleus = 0
      }
      for (const c of mbs) if (c.dying > 0) { c.dying += dt * 1.6; c.x *= 1 - dt }
      if (myotube) {
        const mt = myotube
        mt.data.age += dt
        const a = mt.data.age
        mt.data.w0 = lerp(14, 29.6, smooth(0, 6, a))
        mt.h = lerp(FH * 0.7, FH, smooth(4, 16, a))
        mt.extra.myonuclei = Math.min(8, 4 + Math.floor(a / 3))
        mt.extra.striae = smooth(6, 16, a)
        mt.extra.central = 1 - smooth(18, 28, a)
        // une fois rejointe, la fibre est réinnervée par la même plaque motrice
        mt.data.nmj = a > 12 ? 1 : 0
        g.Rt.data.nmj = a > 12 ? 1 : 0
        if (a > 30) {
          // la fibre réparée redevient une seule cellule
          for (const c of [g.L, mt, g.Rt]) cells.splice(cells.indexOf(c), 1)
          fibre(g.row)
          gap = null; myotube = null
          for (const m of macros) cells.splice(cells.indexOf(m), 1)
          macros.length = 0
          nextInjury = 6
          delete sats[g.row].data.age
        }
      }
    }
    for (const c of cells) c.expr = geneOf(c)
    advanceMitoses(cells, dt)
    for (let i = cells.length - 1; i >= 0; i--) if (cells[i].dying >= 1) cells.splice(i, 1)
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    const a = c.data.age ?? 0
    switch (c.type) {
      case 'lente': return { MYH7: 1, MYH2: 0, TTN: 1, DMD: 1 }
      case 'rapide': return { MYH7: 0, MYH2: 1, TTN: 1, DMD: 1 }
      case 'necrose': return { MYH7: 0.2, MYH2: 0.2 }
      case 'satellite': return { PAX7: 1, MYF5: 0.3 }
      case 'activee': return { PAX7: 1, MYF5: 1, MYOD1: smooth(0, 1.5, a), MKI67: c.mitosis ? 1 : 0 }
      case 'myoblaste': return { PAX7: 0.3, MYOD1: 1, MKI67: c.mitosis ? 1 : 0.6 }
      case 'myocyte': return { MYOD1: 0.6, MYOG: 1 }
      case 'myotube': {
        const mature = smooth(14, 28, a)
        return { MYOG: 1 - mature, MYH3: 1 - mature, MYH7: c.data.ft ? 0 : mature, MYH2: c.data.ft ? mature : 0, TTN: smooth(4, 14, a), DMD: smooth(6, 16, a) }
      }
      case 'macrophage': return { CD68: 1 }
      default: return {}
    }
  }

  const NAMES: Record<string, string> = {
    lente: 'Fibre lente (type I)', rapide: 'Fibre rapide (type IIa)', necrose: 'Segment de fibre nécrosé',
    satellite: 'Cellule satellite au repos', activee: 'Cellule satellite activée', myoblaste: 'Myoblaste',
    myocyte: 'Myocyte', myotube: 'Myotube en régénération', macrophage: 'Macrophage',
  }

  return {
    key: 'muscle',
    title: 'Muscle squelettique',
    clock: 'Contractions en temps réel (~0,6 Hz) · réparation : 1 s ≈ 8 h (≈ 3 semaines en vrai)',
    types: {
      lente: { label: 'Fibre lente (I)', color: '#A3342B', desc: 'Une cellule, des centaines de noyaux sous la membrane ; myosine lente (MYH7), riche en mitochondries.', shape: 'capsule' },
      rapide: { label: 'Fibre rapide (IIa)', color: '#D98272', desc: 'Myosine rapide (MYH2) : contraction vive, fatigue plus vite.', shape: 'capsule' },
      necrose: { label: 'Segment nécrosé', color: '#B9A49A', desc: 'Lésé : ses sarcomères se défont, il est digéré.', shape: 'capsule' },
      satellite: { label: 'Satellite (repos)', color: '#6A5ACD', desc: 'Souche du muscle (PAX7), endormie entre la fibre et la lame basale.', shape: 'spindle' },
      activee: { label: 'Satellite activée', color: '#8F7FE0', desc: 'MYF5, MYOD1 : sort du repos ; division asymétrique.', shape: 'sphere' },
      myoblaste: { label: 'Myoblaste', color: '#3E9CB5', desc: 'Prolifère (Ki-67) dans la zone lésée.', shape: 'spindle' },
      myocyte: { label: 'Myocyte', color: '#5FB39E', desc: 'Sorti du cycle (myogénine) ; s’allonge, s’aligne, va fusionner.', shape: 'spindle' },
      myotube: { label: 'Myotube', color: '#E3A35A', desc: 'Né de la fusion ; noyaux au centre, myosine embryonnaire (MYH3), puis mûrit.', shape: 'capsule' },
      macrophage: { label: 'Macrophage', color: '#A77B4F', desc: 'Nettoie les débris, puis envoie le signal de réparation.', shape: 'sphere' },
    },
    genes: [
      { key: 'PAX7', protein: 'PAX7', color: '#6A5ACD', where: 'Cellules satellites' },
      { key: 'MYOD1', protein: 'MyoD', color: '#3E7BD8', where: 'Activées, myoblastes' },
      { key: 'MYOG', protein: 'Myogénine', color: '#2F8F7A', where: 'Myocytes, jeune myotube' },
      { key: 'MYH3', protein: 'Myosine embryonnaire', color: '#E3A35A', where: 'Fibre en régénération' },
      { key: 'MYH7', protein: 'Myosine lente (β)', color: '#8E2B2B', where: 'Fibres de type I' },
      { key: 'MYH2', protein: 'Myosine rapide IIa', color: '#D98272', where: 'Fibres de type IIa' },
      { key: 'DMD', protein: 'Dystrophine', color: '#B8962E', where: 'Sous la membrane des fibres' },
      { key: 'MKI67', protein: 'Ki-67', color: '#D4542A', where: 'Myoblastes qui prolifèrent' },
    ],
    cells,
    step,
    links,
    extras: ['striae', 'myonuclei', 'process'],
    particleLegend: [{ color: '#D9A82E', label: 'Motoneurone et plaques motrices' }, { color: '#C0392B', label: 'Capillaires entre les fibres' }],
    rects: [{ x: 0, y: rowY(ROWS - 1) / 2, w: 104, h: ROWS * RH + 4, z: -5, color: '#F3E3DE', opacity: 0.55 }],
    note: 'Une fibre musculaire ne se divise jamais : c’est une cellule géante née de la fusion de myoblastes. Elle se répare grâce aux cellules satellites (PAX7). Les noyaux au centre d’une fibre sont la signature d’une régénération récente, celle qu’on cherche sur une biopsie.',
    view: { cx: 0, cy: 9, w: 108, h: 58 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return c.type === 'activee' ? `${n} en division asymétrique : la fille contre la lame basale reste souche.` : `${n} en division.`
      if (c.type === 'myotube') return `${n} : ${Math.round(c.extra.myonuclei ?? 0)} noyaux ${(c.extra.central ?? 0) > 0.5 ? 'au centre' : 'qui migrent vers la périphérie'} ; sarcomères ${Math.round((c.extra.striae ?? 0) * 100)} % assemblés.`
      if ((c.type === 'lente' || c.type === 'rapide') && !c.data.nmj) return `${n} : séparée de sa plaque motrice, elle ne se contracte plus jusqu’à la réparation.`
      return `${n}.`
    },
  }
}
