import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Un néphron déplié, du glomérule au canal collecteur.
 *
 * Le rein ne FABRIQUE pas l'urée : c'est le foie (cycle de l'urée, dans les
 * hépatocytes). Le rein la filtre, en reprend une partie, la recycle dans la
 * médullaire et s'en sert pour concentrer l'urine, puis élimine le reste.
 *
 *  - Glomérule : podocytes (NPHS1, NPHS2) dont les pieds forment le filtre.
 *  - Tubule proximal (LRP2, SLC5A2) : reprend tout le glucose, ~2/3 de l'eau,
 *    ~40 % de l'urée. Bordure en brosse.
 *  - Anse de Henle : branche fine (eau sort, urée rentre : recyclage),
 *    branche large (UMOD, SLC12A1 : sel sans eau).
 *  - Tube distal (SLC12A3).
 *  - Canal collecteur : cellules principales (AQP2, sous ADH) et
 *    intercalaires (FOXI1). Dans sa partie profonde, le transporteur UT-A
 *    (SLC14A2) laisse ressortir l'urée dans l'interstitium : c'est elle qui
 *    rend la médullaire concentrée et permet de retenir l'eau.
 *
 * Les cellules tubulaires se renouvellent peu ; après une agression, les
 * survivantes se dédifférencient (KIM-1/HAVCR1, vimentine), se divisent et
 * comblent la place.
 * Références : Sands & Layton (recyclage de l'urée) ; HPA kidney single cell ;
 * Humphreys et al. 2008 (réparation par les cellules survivantes).
 */

const SEG = { pt: [-60, -24], fin: [-24, -12], tal: [-12, 6], dct: [6, 20], cd: [20, 64] } as const
const CW = 5.2
const LUM = 2.8

export function nephronModel(): SimModel {
  const R = rng(13)
  const cells: SimCell[] = []
  const particles: Particle[] = []
  const add = (c: SimCell) => { cells.push(c); return c }

  const segOf = (x: number) =>
    x < SEG.pt[1] ? 'pt' : x < SEG.fin[1] ? 'fin' : x < SEG.tal[1] ? 'tal' : x < SEG.dct[1] ? 'dct' : 'cd'

  for (const side of [1, -1]) {
    let k = 0
    for (let x = SEG.pt[0] + CW / 2; x < SEG.cd[1]; x += CW) {
      const s = segOf(x)
      let type = s
      if (s === 'cd') type = k % 4 === 2 ? 'intercalaire' : 'principale'
      const flat = s === 'fin'
      const h = flat ? 1.8 : s === 'pt' ? 5.4 : 4.4
      const c = add(makeCell({ type, x, y: side * (LUM + h / 2), w: CW - 0.4, h, d: 6 }))
      c.data = { sx: x, side, h0: h, redo: 1 }
      if (s === 'pt') c.extra.brush = 1
      c.rot = side < 0 ? Math.PI : 0
      k++
    }
  }
  // glomérule : podocytes autour du peloton capillaire
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const p = add(makeCell({ type: 'podocyte', x: -72 + Math.cos(a) * 6.2, y: Math.sin(a) * 6.2, w: 3.4, h: 3, d: 4 }))
    p.data = { fixed: 1 }
    p.extra.process = 0.9
  }

  let t = 0
  let injury = 14
  const urine = { eau: 0, glucose: 0, uree: 0 }

  const spawn = (kind: string) => {
    const col = kind === 'eau' ? '#5DA9E9' : kind === 'glucose' ? '#E0762F' : '#D9B030'
    particles.push({ x: -63, y: (R() - 0.5) * LUM * 1.4, z: (R() - 0.5) * 3, r: kind === 'eau' ? 0.45 : 0.6, color: col, kind, vx: 10, vy: 0 })
  }
  const REABS: Record<string, Record<string, number>> = {
    pt: { eau: 0.42, glucose: 2.2, uree: 0.22 },
    fin: { eau: 0.5, glucose: 0, uree: 0 },
    tal: { eau: 0, glucose: 0, uree: 0 },
    dct: { eau: 0.05, glucose: 0, uree: 0 },
    cd: { eau: 0.3, glucose: 0, uree: 0 },
  }

  const step = (dt: number) => {
    t += dt
    // 1. Filtration : le glomérule laisse passer eau, glucose, urée
    if (R() < dt * 9) spawn('eau')
    if (R() < dt * 3) spawn('glucose')
    if (R() < dt * 3.2) spawn('uree')
    for (const p of particles) {
      if (p.kind === 'out' || p.kind === 'interst') continue
      if (p.vy !== 0 && Math.abs(p.y) > LUM + 1) continue
      const s = segOf(p.x)
      let rate = REABS[s][p.kind ?? ''] ?? 0
      // urée : ressort au fond du canal collecteur (UT-A, SLC14A2)
      if (p.kind === 'uree' && s === 'cd' && p.x > 42) rate = 0.32
      if (R() < rate * dt) {
        const back = p.kind === 'uree' && s === 'cd'
        p.kind = back ? 'interst' : 'out'
        p.vx = back ? -4 : 0.5
        p.vy = -9
        p.life = back ? 16 : 1.4
      }
    }
    // 2. Recyclage : l'urée de l'interstitium rentre dans la branche fine
    for (const p of particles) {
      if (p.kind === 'interst' && p.y < -10) {
        p.vy = 0
        p.vx = -6
        if (p.x < -18 && p.x > -22) { p.kind = 'uree'; p.vy = 9; p.y = -10; p.life = undefined }
      }
      if (p.kind === 'uree' && (p.vy ?? 0) > 0 && p.y > -0.5) { p.vy = 0; p.vx = 10 }
    }
    // 3. Écoulement : l'eau partant, le reste ralentit et se concentre
    for (const p of particles) {
      if (p.kind === 'out' || p.kind === 'interst') continue
      if (Math.abs(p.y) <= LUM) p.vx = lerp(12, 7, smooth(SEG.pt[0], SEG.cd[1], p.x))
      if (p.x > SEG.cd[1] + 2) { urine[p.kind as keyof typeof urine] = (urine[p.kind as keyof typeof urine] ?? 0) + 1; p.life = 0.001 }
    }
    moveParticles(particles, dt)
    while (particles.length > 850) particles.shift()

    // 4. Agression et réparation d'une cellule du tubule proximal
    injury -= dt
    if (injury < 0) {
      injury = 32 + R() * 16
      const pts = cells.filter((c) => c.type === 'pt' && !c.dying && !c.mitosis && c.data.redo >= 1)
      const v = pts[Math.floor(R() * pts.length)]
      if (v) {
        v.dying = 0.001
        const nb = pts.filter((c) => c.data.side === v.data.side && Math.abs(c.data.sx - v.data.sx) < CW * 1.5 && c !== v)[0]
        if (nb) { nb.data.repair = 1; nb.data.gap = v.data.sx; nb.data.rt = 0 }
      }
    }
    for (const c of cells) {
      if (c.dying > 0) { c.dying += dt / 3; c.y *= 1 - dt * 0.5; continue }
      if (c.data.fixed || c.mitosis) continue
      if (c.data.repair) {
        c.data.rt += dt
        c.data.redo = Math.max(0, 1 - c.data.rt / 2)
        if (c.data.rt > 3) {
          c.data.repair = 0
          const gap = c.data.gap
          startMitosis(c, 0, 2.6, (a, b) => {
            a.data = { ...a.data, redo: 0, repair: 0 }
            b.data = { ...b.data, sx: gap, redo: 0, repair: 0 }
            cells.push(b)
          })
        }
      } else if (c.data.redo < 1) c.data.redo = Math.min(1, c.data.redo + dt / 12)
      if (!c.mitosis) {
        c.x = c.data.sx
        c.w = CW - 0.4
        c.h = c.data.h0
        c.y = c.data.side * (LUM + c.h / 2)
      }
    }
    for (const c of cells) {
      const r = c.data.redo ?? 1
      const hurt = c.data.repair || r < 1 ? 1 - r * 0.8 : 0
      if (c.type === 'pt') c.extra.brush = r
      c.expr = c.type === 'podocyte' ? { NPHS1: 1, NPHS2: 1 }
        : c.type === 'pt' ? { LRP2: r, SLC5A2: r, HAVCR1: hurt, VIM: hurt, MKI67: c.mitosis ? 1 : 0 }
        : c.type === 'fin' ? { AQP1: c.x < -18 ? 1 : 0.2 }
        : c.type === 'tal' ? { UMOD: 1, SLC12A1: 1 }
        : c.type === 'dct' ? { SLC12A3: 1 }
        : c.type === 'principale' ? { AQP2: 1, SLC14A2: c.x > 42 ? 1 : 0 }
        : c.type === 'intercalaire' ? { FOXI1: 1 } : {}
    }
    advanceMitoses(cells, dt)
    for (let i = cells.length - 1; i >= 0; i--) if (cells[i].dying >= 1) cells.splice(i, 1)
  }

  const NAMES: Record<string, string> = {
    podocyte: 'Podocyte', pt: 'Cellule du tubule proximal', fin: 'Cellule de la branche fine', tal: 'Cellule de la branche large',
    dct: 'Cellule du tube distal', principale: 'Cellule principale', intercalaire: 'Cellule intercalaire',
  }

  return {
    key: 'tubulaire',
    title: 'Néphron',
    clock: 'Écoulement accéléré · la réparation d’une cellule prend ~1 semaine en vrai',
    types: {
      podocyte: { label: 'Podocyte', color: '#6A5ACD', desc: 'Ses pieds entrecroisés forment le filtre du glomérule (néphrine).', shape: 'sphere' },
      pt: { label: 'Tubule proximal', color: '#D98B6A', desc: 'Bordure en brosse : reprend glucose, eau, une partie de l’urée.' },
      fin: { label: 'Branche fine', color: '#E7C9B8', desc: 'Très mince : l’eau sort, l’urée rentre (recyclage).' },
      tal: { label: 'Branche large', color: '#C9A13E', desc: 'Pompe le sel sans l’eau (NKCC2) ; sécrète l’uromoduline.' },
      dct: { label: 'Tube distal', color: '#A8B86A', desc: 'Ajuste le sodium (NCC).' },
      principale: { label: 'Principale', color: '#5DA9E9', desc: 'Aquaporine 2 sous ADH ; au fond, laisse ressortir l’urée (UT-A).' },
      intercalaire: { label: 'Intercalaire', color: '#2F8F7A', desc: 'Règle l’acidité (FOXI1, pompe à protons).' },
    },
    genes: [
      { key: 'NPHS1', protein: 'Néphrine', color: '#6A5ACD', where: 'Podocytes' },
      { key: 'LRP2', protein: 'Mégaline', color: '#D98B6A', where: 'Tubule proximal' },
      { key: 'UMOD', protein: 'Uromoduline', color: '#C9A13E', where: 'Branche large' },
      { key: 'AQP2', protein: 'Aquaporine 2', color: '#3E7BD8', where: 'Canal collecteur' },
      { key: 'SLC14A2', protein: 'UT-A (transporteur d’urée)', color: '#B8901E', where: 'Fond du canal collecteur' },
      { key: 'HAVCR1', protein: 'KIM-1 (agression)', color: '#C0392B', where: 'Cellule qui répare' },
      { key: 'MKI67', protein: 'Ki-67', color: '#D4542A', where: 'Cellule qui se divise pour combler' },
    ],
    cells,
    step,
    particles,
    particleLegend: [
      { color: '#D9B030', label: 'Urée (fabriquée par le foie)' },
      { color: '#5DA9E9', label: 'Eau' },
      { color: '#E0762F', label: 'Glucose' },
    ],
    extras: ['brush', 'process'],
    rects: [
      { x: -72, y: 0, w: 7, h: 7, z: -0.5, color: '#C0392B', opacity: 0.85 },
      { x: 2, y: -14, w: 132, h: 5, z: -2, color: '#C0392B', opacity: 0.55, label: 'Capillaire péritubulaire' },
      { x: 22, y: 0, w: 92, h: 2 * LUM, z: -3, color: '#FBF3D2', opacity: 0.5 },
      { x: 53, y: -9, w: 22, h: 4, z: -3, color: '#F1DE8C', opacity: 0.45, label: 'Médullaire riche en urée' },
    ],
    note: 'Correction : l’urée est fabriquée par le foie (cycle de l’urée). Le rein la filtre, en reprend une partie, la recycle dans la médullaire (elle ressort du canal collecteur et rentre dans l’anse) pour concentrer l’urine, et élimine le reste.',
    view: { cx: -4, cy: -2, w: 150, h: 40 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} en division : une voisine survivante comble la place laissée par la cellule morte.`
      if (c.data.repair || (c.data.redo ?? 1) < 1) return `${n} en réparation : brosse perdue, KIM-1 allumé ; elle se redifférencie (${Math.round((c.data.redo ?? 0) * 100)} %).`
      if (c.type === 'principale' && c.x > 42) return `${n} profonde : laisse ressortir l’urée (UT-A). Urine sortie : ${urine.uree} urées, ${urine.eau} eaux, ${urine.glucose} glucoses.`
      return `${n}.`
    },
  }
}
