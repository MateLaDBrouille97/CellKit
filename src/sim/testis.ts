import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Le tube séminifère, de la lame basale à la lumière.
 *
 * Une spermatogonie souche (ID4, UTF1) se divise par mitose contre la lame
 * basale : une fille reste souche, l'autre s'engage (KIT). Elle devient
 * spermatocyte I (STRA8 puis SYCP3), franchit la barrière des jonctions
 * serrées entre cellules de Sertoli, et fait la méiose :
 *  - méiose I : les homologues s'apparient (complexe synaptonémal, SYCP3),
 *    échangent des segments (crossing-over), puis se séparent. Chaque pôle
 *    reçoit, pour chaque paire, soit le maternel soit le paternel, au
 *    hasard : c'est l'assortiment indépendant.
 *  - méiose II : les chromatides sœurs se séparent, comme une mitose, mais
 *    sans réplication avant.
 * Quatre spermatides haploïdes, toutes différentes, mûrissent (protamines
 * PRM1, flagelle) et sont libérées dans la lumière.
 *
 * 2n = 8 ici (46 chez l'humain). Rose : maternel ; bleu : paternel.
 * Références : Human Protein Atlas (testis single cell) ; revues sur
 * la spermatogenèse humaine (≈ 74 jours) ; barrière hémato-testiculaire.
 */

const LANES = [-30, -10, 10, 30]
const SERTOLI = [-40, -20, 0, 20, 40]
const TDIV = 13
const TSPERMATIDE = 26

export function testisModel(): SimModel {
  const R = rng(41)
  const cells: SimCell[] = []
  const add = (c: SimCell) => { cells.push(c); return c }
  const particles: Particle[] = []

  for (const x of SERTOLI) {
    const s = add(makeCell({ type: 'sertoli', x, y: 24, z: -1.5, w: 4.2, h: 46, d: 7 }))
    s.data.fixed = 1
    s.extra.nucY = -0.36
    s.nucleus = 0.55
    s.extra.hollow = 0.55
  }
  for (const [x, y] of [[-34, -9], [2, -11], [33, -8]]) {
    const l = add(makeCell({ type: 'leydig', x, y, w: 6, h: 5, d: 6 }))
    l.data = { fixed: 1, clock: R() * 2 }
    l.extra.granules = 0.8
  }
  for (let i = 0; i < 9; i++) {
    const m = add(makeCell({ type: 'myoide', x: -44 + i * 11, y: -2.6, w: 10, h: 1.4, d: 6 }))
    m.data.fixed = 1; m.nucleus = 0.5
  }

  // une souche par file, déjà avancée dans son cycle
  LANES.forEach((x, i) => {
    const s = add(makeCell({ type: 'souche', x: x - 4, y: 3, w: 5.5, h: 5, d: 6 }))
    s.data = { lane: i, clock: TDIV * (i / LANES.length) + 2 }
  })

  let t = 0

  const geneOf = (c: SimCell): Record<string, number> => {
    switch (c.type) {
      case 'souche': return { ID4: 1, UTF1: 1, KIT: 0 }
      case 'spermatogonie': return { ID4: 0.2, KIT: 1, STRA8: smooth(2, 5, c.data.age ?? 0) }
      case 'spermatocyte1': return { KIT: 0.2, STRA8: 1 - smooth(0, 3, c.data.age ?? 0), SYCP3: 1 }
      case 'spermatocyte2': return { SYCP3: 0.5 }
      case 'spermatide': return { PRM1: smooth(0.2, 0.7, c.data.d ?? 0), ACRV1: smooth(0, 0.3, c.data.d ?? 0) }
      case 'sertoli': return { SOX9: 1, AMH: 0.2 }
      case 'leydig': return { INSL3: 1, CYP17A1: 1 }
      case 'myoide': return { ACTA2: 1 }
      default: return {}
    }
  }

  const step = (dt: number) => {
    t += dt
    for (const c of cells) {
      if (c.data.fixed || c.mitosis) continue
      c.data.age = (c.data.age ?? 0) + dt
      const lane = LANES[c.data.lane]
      switch (c.type) {
        case 'souche': {
          c.data.clock += dt
          c.x = lane - 4; c.y = 3
          if (c.data.clock > TDIV) {
            c.data.clock = -R() * 2
            startMitosis(c, 0, 2.4, (a, b) => {
              a.type = 'souche'; a.w = 5.5; a.data = { ...a.data, clock: -R() * 2, age: 0 }
              b.type = 'spermatogonie'; b.w = 5.5; b.data = { ...b.data, age: 0 }
              add(b)
            })
          }
          break
        }
        case 'spermatogonie': {
          c.x = lane + 3; c.y = 3
          // elle se prépare à la méiose (préleptotène), puis franchit la barrière
          if (c.data.age > 5) { c.type = 'spermatocyte1'; c.data.age = 0 }
          break
        }
        case 'spermatocyte1': {
          const a = c.data.age
          const up = smooth(0, 4, a)
          c.x = lerp(lane + 3, lane, up)
          c.y = lerp(3, 16, up)
          c.w = c.h = lerp(5.5, 8.5, smooth(0, 7, a))
          // la prophase I est la phase la plus longue de la méiose
          if (a > 8) {
            c.data.mask = Math.floor(R() * 16)
            startMitosis(c, Math.PI / 2, 7, (a1, b1) => {
              const mask = a1.data.mask
              for (const [k, cell] of [[0, a1], [1, b1]] as [number, SimCell][]) {
                cell.type = 'spermatocyte2'
                cell.data = { ...cell.data, age: 0, k, mask: k ? (~mask & 15) : mask }
                cell.w = cell.h = 6.5
              }
              add(b1)
            }, 'meiose1')
          }
          break
        }
        case 'spermatocyte2': {
          c.x = lane + (c.data.k ? 3.4 : -3.4)
          c.y = 23
          if (c.data.age > 1.6) {
            startMitosis(c, 0, 4, (a2, b2) => {
              for (const [k, cell] of [[0, a2], [1, b2]] as [number, SimCell][]) {
                cell.type = 'spermatide'
                cell.data = { ...cell.data, age: 0, d: 0, k: cell.data.k * 2 + k }
                cell.w = cell.h = 4
              }
              add(b2)
            }, 'meiose2')
          }
          break
        }
        case 'spermatide': {
          c.data.d += dt / TSPERMATIDE
          const d = c.data.d
          const k = c.data.k
          c.x = lane + (k - 1.5) * 3.4 * (1 - 0.4 * smooth(0.5, 1, d))
          c.y = lerp(29, 44, smooth(0, 1, d))
          // la tête s'allonge, le noyau se condense, le cytoplasme est éliminé
          c.w = lerp(4, 2, smooth(0.3, 0.8, d))
          c.h = lerp(4, 4.6, smooth(0.3, 0.8, d))
          c.nucleus = lerp(1, 0.75, smooth(0.3, 0.9, d))
          c.extra.flagellum = smooth(0.25, 0.85, d)
          let ones = 0
          for (let p = 0; p < 4; p++) ones += (c.data.mask >> p) & 1
          c.extra.nucTint = 1 - ones / 4
          if (d >= 1 && !c.dying) c.dying = 0.001
          break
        }
      }
    }
    for (const c of cells) {
      c.expr = geneOf(c)
      if (c.dying > 0) { c.dying += dt / 3; c.y += dt * 8; c.x += Math.sin(t * 6 + c.id) * dt * 2 }
    }
    // la testostérone des cellules de Leydig traverse vers les Sertoli
    for (const c of cells) {
      if (c.type !== 'leydig') continue
      c.data.clock += dt
      if (c.data.clock > 0.7) {
        c.data.clock = 0
        particles.push({ x: c.x + (R() - 0.5) * 4, y: c.y + 2, z: 3, r: 0.45, color: '#E39B2D', vx: (R() - 0.5) * 2, vy: 4 + R() * 2, life: 3.2 })
      }
    }
    moveParticles(particles, dt)
    advanceMitoses(cells, dt)
    for (let i = cells.length - 1; i >= 0; i--) if (cells[i].dying >= 1) cells.splice(i, 1)
  }

  const NAMES: Record<string, string> = {
    souche: 'Spermatogonie souche', spermatogonie: 'Spermatogonie engagée', spermatocyte1: 'Spermatocyte I',
    spermatocyte2: 'Spermatocyte II', spermatide: 'Spermatide', sertoli: 'Cellule de Sertoli',
    leydig: 'Cellule de Leydig', myoide: 'Cellule myoïde péritubulaire',
  }

  return {
    key: 'germinal',
    title: 'Tube séminifère',
    clock: '1 s ≈ 2 jours · de la spermatogonie au spermatozoïde : ~74 jours',
    types: {
      souche: { label: 'Spermatogonie souche', color: '#6A5ACD', desc: 'Contre la lame basale. Mitose : une fille reste souche (ID4, UTF1).', shape: 'sphere' },
      spermatogonie: { label: 'Spermatogonie engagée', color: '#8F7FE0', desc: 'Différenciation lancée (KIT) ; prépare l’entrée en méiose (STRA8).', shape: 'sphere' },
      spermatocyte1: { label: 'Spermatocyte I (2n)', color: '#D98BB0', desc: 'Franchit la barrière ; prophase I : appariement, crossing-over (SYCP3).', shape: 'sphere' },
      spermatocyte2: { label: 'Spermatocyte II (n)', color: '#C57AC2', desc: 'Issu de la méiose I : un homologue de chaque paire. Se divise vite.', shape: 'sphere' },
      spermatide: { label: 'Spermatide (n)', color: '#7EB3D8', desc: 'Haploïde ; protamines (PRM1), acrosome, flagelle. Libérée dans la lumière.', shape: 'sphere' },
      sertoli: { label: 'Sertoli', color: '#E8D9B8', desc: 'Cellule de soutien (SOX9) : nourrit, et ses jonctions serrées font la barrière.' },
      leydig: { label: 'Leydig', color: '#D9A03F', desc: 'Hors du tube : fabrique la testostérone (CYP17A1, INSL3).', granule: '#B8701E', shape: 'sphere' },
      myoide: { label: 'Myoïde', color: '#C79A8F', desc: 'Contractile (ACTA2) : fait avancer le contenu du tube.', shape: 'spindle' },
    },
    genes: [
      { key: 'ID4', protein: 'ID4', color: '#6A5ACD', where: 'Spermatogonie souche' },
      { key: 'KIT', protein: 'Récepteur KIT', color: '#3E7BD8', where: 'Spermatogonie engagée' },
      { key: 'STRA8', protein: 'STRA8 (entrée en méiose)', color: '#D4542A', where: 'Avant la méiose' },
      { key: 'SYCP3', protein: 'SYCP3 (complexe synaptonémal)', color: '#C0457F', where: 'Spermatocytes en prophase I' },
      { key: 'PRM1', protein: 'Protamine 1', color: '#2F8F7A', where: 'Spermatides qui s’allongent' },
      { key: 'SOX9', protein: 'SOX9', color: '#B8962E', where: 'Sertoli' },
      { key: 'INSL3', protein: 'INSL3', color: '#E39B2D', where: 'Leydig' },
    ],
    cells,
    step,
    particles,
    particleLegend: [{ color: '#E39B2D', label: 'Testostérone (Leydig → Sertoli)' }],
    extras: ['flagellum', 'granule'],
    rects: [
      { x: 0, y: -0.6, w: 92, h: 1, color: '#A8761F' },
      { x: 0, y: -11, w: 92, h: 18, z: -3, color: '#F2E6DA', opacity: 0.55 },
      { x: 0, y: 50, w: 92, h: 4, z: -3, color: '#DCE9EF', opacity: 0.4, label: 'Lumière' },
      ...SERTOLI.slice(0, -1).map((x) => ({ x: x + 10, y: 9.5, w: 16, h: 0.7, z: 0, color: '#E0B83A' })),
    ],
    note: 'Méiose : une réplication, deux divisions, quatre cellules haploïdes toutes différentes (assortiment indépendant + crossing-over). Chez la femme, l’ovocyte entre en méiose avant la naissance et s’arrête en prophase I ; il ne finit la méiose I qu’à l’ovulation, la II qu’à la fécondation, et chaque division rejette un globule polaire : une seule cellule viable par méiose. 2n = 8 ici (46 chez l’humain).',
    view: { cx: 0, cy: 21, w: 96, h: 72 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      const m = c.mitosis
      if (m?.kind === 'meiose1') return `${n} en méiose I : les homologues (rose maternel, bleu paternel) s’apparient, échangent un bout, puis se séparent — chaque pôle reçoit un mélange tiré au hasard.`
      if (m?.kind === 'meiose2') return `${n} en méiose II : les chromatides sœurs se séparent. Pas de réplication avant.`
      if (m) return `${n} en mitose : une fille reste souche, l’autre s’engage.`
      if (c.type === 'spermatide') {
        let ones = 0
        for (let p = 0; p < 4; p++) ones += (c.data.mask >> p) & 1
        return `${n} : ${4 - ones} chromosome(s) maternel(s), ${ones} paternel(s) sur 4, plus les bouts échangés. ${Math.round((c.data.d ?? 0) * 100)} % de la maturation.`
      }
      if (c.type === 'spermatocyte1') return `${n} : ${c.y > 9 ? 'au-dessus de la barrière, en prophase I' : 'franchit la barrière des jonctions serrées'}.`
      return `${n}.`
    },
  }
}
