import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Des levures de boulanger qui bourgeonnent.
 *
 * Le cycle : la cellule grandit jusqu'à une taille seuil (cycline CLN3), choisit
 * un site (CDC42) et y pousse un bourgeon ; le noyau migre dans le col et se
 * divise SANS que son enveloppe disparaisse (mitose fermée, cycline CLB2) ;
 * une cloison se forme, et la fille — et elle seule — active ACE2, qui fait
 * fabriquer la chitinase CTS1 pour couper la paroi de séparation.
 *
 * Mère et fille ne sont pas égales : la fille naît plus petite et doit
 * grandir avant son premier bourgeon ; la mère garde une cicatrice à chaque
 * bourgeon et, après une vingtaine de divisions, grossit, ralentit et meurt
 * (vieillissement réplicatif). Affamée, une cellule diploïde entre en méiose
 * (IME1) et forme un asque de quatre spores.
 *
 * Références : Steinkraus et al. 2008 (vieillissement réplicatif) ;
 * Colman-Lerner et al. 2001 (ACE2, asymétrie mère / fille).
 */

const R0 = 4.6
const LIFESPAN = 9      // bourgeons par mère, ici (≈ 25 en vrai)
const CAP = 26

export function yeastModel(): SimModel {
  const R = rng(91)
  const cells: SimCell[] = []
  const particles: Particle[] = []
  const add = (c: SimCell) => { cells.push(c); return c }

  const cell = (x: number, y: number, s: number, type = 'mere', scars = 0) => {
    const c = add(makeCell({ type, x, y, w: s, h: s * 0.88, d: s * 0.88, rot: R() * 6.28 }))
    c.data = { g1: 0, scars, size: s, site: R() * 6.28 }
    return c
  }
  for (let k = 0; k < 9; k++) cell((R() - 0.5) * 34, (R() - 0.5) * 20, R0 * (0.9 + R() * 0.3), k % 3 ? 'mere' : 'fille', Math.floor(R() * 6))

  let t = 0
  let nextAsc = 12
  let births = 0

  const step = (dt: number) => {
    t += dt
    for (const c of cells) {
      if (c.mitosis || c.dying > 0) continue
      c.data.age = (c.data.age ?? 0) + dt
      if (c.type === 'mere' || c.type === 'fille') {
        // G1 : grandir jusqu'au seuil (la fille part de plus petit)
        const old = smooth(LIFESPAN - 2, LIFESPAN, c.data.scars)
        if (!c.data.bud) {
          c.data.size = Math.min(R0 * (1 + 0.35 * old), c.data.size + dt * 0.22 * (1 - 0.6 * old))
          c.data.g1 += dt
          if (c.data.size >= R0 * 0.98 && c.data.g1 > 2.5 + old * 6) {
            // site du bourgeon : à côté de la cicatrice précédente (axial)
            c.data.site += 0.5 + R() * 0.4
            c.rot = c.data.site
            const b = cell(c.x, c.y, 0.8, 'bourgeon')
            b.data = { mother: c.id, grow: 0 }
            b.nucleus = 0
            c.data.bud = b.id
            c.data.g1 = 0
          }
        }
        c.w = c.data.size; c.h = c.d = c.data.size * 0.88
        if (c.data.scars >= LIFESPAN && !c.data.bud && !c.dying) c.dying = 0.001
      }
      if (c.type === 'bourgeon') {
        const m = cells.find((x) => x.id === c.data.mother)
        if (!m) { c.type = 'fille'; continue }
        c.data.grow += dt
        const g = c.data.grow
        const s = lerp(0.8, m.data.size * 0.72, smooth(0, 6, g))
        c.w = s; c.h = c.d = s * 0.9
        const a = m.data.site
        const dist = m.w / 2 + s / 2 - 0.35
        c.x = m.x + Math.cos(a) * dist; c.y = m.y + Math.sin(a) * dist; c.rot = a
        // mitose fermée : le noyau passe dans le col, s'étire, se partage
        m.extra.nucX = 0.42 * smooth(5, 6.2, g) * (1 - smooth(7, 7.6, g))
        c.nucleus = smooth(7, 7.6, g) * 0.9
        if (g > 7 && g < 7.6 && R() < dt * 6) particles.push({ x: m.x + Math.cos(a) * m.w / 2, y: m.y + Math.sin(a) * m.w / 2, z: 2, r: 0.35, color: '#7C68B8', life: 0.4 })
        // cloison, puis séparation (ACE2 → chitinase, côté fille)
        if (g > 8.6) {
          c.type = 'fille'
          c.data = { g1: 0, scars: 0, size: s, site: a + Math.PI, age: 0, born: 1 }
          m.data.bud = 0; m.data.scars++
          births++
          // la fille s'écarte un peu
          c.x += Math.cos(a) * 0.8; c.y += Math.sin(a) * 0.8
          if (m.type === 'fille') m.type = 'mere'
        }
      }
    }
    // méiose d'une cellule affamée : asque à quatre spores
    nextAsc -= dt
    if (nextAsc < 0) {
      nextAsc = 30
      const c = cells.find((x) => x.type === 'mere' && !x.data.bud && !x.mitosis && x.data.scars < 4)
      if (c) {
        c.type = 'asque'; c.data.mask = Math.floor(R() * 16)
        startMitosis(c, 0, 4, () => {
          startMitosis(c, Math.PI / 2, 3, () => { c.extra.lobes = 4; c.nucleus = 0.5; c.data.asc = 0 }, 'meiose2')
          c.mitosis!.noCyto = true
        }, 'meiose1')
        c.mitosis!.noCyto = true
      }
    }
    for (const c of cells) {
      if (c.type === 'asque' && c.data.asc !== undefined) {
        c.data.asc += dt
        c.extra.exine = smooth(0, 3, c.data.asc) * 0.6
        if (c.data.asc > 16) c.dying = Math.max(c.dying, 0.001)
      }
    }
    // les cellules se repoussent sans se chevaucher (sauf mère et bourgeon)
    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) {
        const a = cells[i], b = cells[j]
        if (a.data.mother === b.id || b.data.mother === a.id) continue
        const dx = b.x - a.x, dy = b.y - a.y
        const d = Math.hypot(dx, dy) || 0.01
        const min = (a.w + b.w) / 2 + 0.2
        if (d < min) {
          const p = (min - d) * 0.5
          if (a.type !== 'bourgeon') { a.x -= dx / d * p; a.y -= dy / d * p }
          if (b.type !== 'bourgeon') { b.x += dx / d * p; b.y += dy / d * p }
        }
      }
    }
    // la population reste lisible : les plus éloignées s'en vont (dilution)
    if (cells.length > CAP) {
      const far = cells.filter((c) => c.type !== 'bourgeon' && !c.data.bud && !c.dying)
        .sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y))[0]
      if (far) far.dying = 0.001
    }
    for (const c of cells) {
      if (c.dying > 0) c.dying += dt / 3
      c.extra.exine = c.type === 'asque' ? (c.extra.exine ?? 0) : 0
      c.expr = geneOf(c)
    }
    moveParticles(particles, dt)
    advanceMitoses(cells, dt)
    for (let i = cells.length - 1; i >= 0; i--) {
      if (cells[i].dying >= 1) {
        const d = cells[i]
        cells.splice(i, 1)
        // un bourgeon orphelin devient une fille
        for (const c of cells) if (c.data.mother === d.id) { c.type = 'fille'; c.data = { g1: 0, scars: 0, size: c.w, site: 0 } }
      }
    }
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    const g = c.data.grow ?? 0
    const sep = c.data.born ? 1 - smooth(0, 2, c.data.age ?? 9) : 0
    switch (c.type) {
      case 'mere': case 'fille': return {
        CLN3: c.data.bud ? 0.2 : smooth(R0 * 0.7, R0, c.data.size),
        CDC42: c.data.bud ? 0.6 : 0.1, ACE2: sep, CTS1: sep,
        CLB2: 0,
      }
      case 'bourgeon': return { CDC42: 1 - smooth(2, 6, g), CLB2: smooth(4, 6, g) * (1 - smooth(7.4, 8, g)), ACE2: smooth(7.8, 8.6, g), CTS1: smooth(8, 8.6, g) }
      case 'asque': return { IME1: 1 }
      default: return {}
    }
  }

  const NAMES: Record<string, string> = {
    mere: 'Cellule mère', fille: 'Cellule fille', bourgeon: 'Bourgeon', asque: 'Asque (méiose)',
  }

  return {
    key: 'levure',
    title: 'Levures en bourgeonnement',
    clock: '1 s ≈ 5 min · un bourgeon toutes les ~90 min',
    types: {
      mere: { label: 'Mère', color: '#E3C98E', desc: 'A déjà bourgeonné ; garde une cicatrice de chitine par bourgeon.', shape: 'sphere' },
      fille: { label: 'Fille', color: '#F1E4BC', desc: 'Neuve, plus petite : doit grandir avant de bourgeonner.', shape: 'sphere' },
      bourgeon: { label: 'Bourgeon', color: '#F6EBCB', desc: 'Grossit sur la mère ; reçoit un noyau par mitose fermée.', shape: 'sphere' },
      asque: { label: 'Asque', color: '#B486D0', desc: 'Diploïde affamée : méiose, quatre spores dans la paroi.', shape: 'sphere' },
    },
    genes: [
      { key: 'CLN3', protein: 'Cycline Cln3 (seuil de taille)', color: '#6A5ACD', where: 'Fin de G1' },
      { key: 'CDC42', protein: 'Cdc42 (polarité)', color: '#D4542A', where: 'Site du bourgeon' },
      { key: 'CLB2', protein: 'Cycline Clb2 (mitose)', color: '#C0457F', where: 'Bourgeon en mitose' },
      { key: 'ACE2', protein: 'Ace2', color: '#3E9CB5', where: 'Fille seulement, à la séparation' },
      { key: 'CTS1', protein: 'Chitinase', color: '#2F8F7A', where: 'Fille seulement' },
      { key: 'IME1', protein: 'Ime1 (entrée en méiose)', color: '#8C6BD9', where: 'Cellule affamée' },
    ],
    cells,
    step,
    particles,
    extras: ['lobes', 'exine'],
    rects: [{ x: 0, y: 0, w: 96, h: 60, z: -6, color: '#F3EBD6', opacity: 0.5 }],
    note: 'Une division asymétrique en tout : taille, âge, cicatrices, et même les gènes allumés (ACE2 chez la fille seulement). La mère vieillit, la fille repart à zéro.',
    view: { cx: 0, cy: 0, w: 62, h: 40 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} en méiose : les chromosomes des deux parents s’apparient, puis quatre noyaux.`
      if (c.type === 'mere' || c.type === 'fille') return `${n} : ${c.data.scars} cicatrice(s) de bourgeonnement${c.data.scars >= LIFESPAN - 2 ? ' — elle vieillit, ralentit' : ''}. Naissances : ${births}.`
      return `${n}.`
    },
  }
}
