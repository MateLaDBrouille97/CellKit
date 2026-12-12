import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Link, type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * La moelle rouge du sternum : l'usine à cellules sanguines.
 *
 * Une cellule souche hématopoïétique (HSC, CD34+, près d'un vaisseau et des
 * cellules réticulaires CXCL12) se divise rarement : une fille reste souche,
 * l'autre devient progéniteur multipotent (MPP) qui se divise et s'engage :
 *  - lignée rouge (GATA1, KLF1) : proérythroblaste → érythroblastes qui se
 *    chargent d'hémoglobine (HBB) autour d'un macrophage central (îlot
 *    érythroblastique) → le noyau est expulsé et mangé par le macrophage →
 *    le réticulocyte passe dans le sinusoïde ;
 *  - lignée granuleuse (CEBPA) : myéloblaste (MPO) → promyélocyte (grains
 *    azurophiles, ELANE) → myélocyte (grains spécifiques, LTF) → noyau qui se
 *    replie et se segmente → polynucléaire neutrophile ;
 *  - mégacaryocyte (ITGA2B, CD41) : grossit sans se diviser (endomitose,
 *    jusqu'à 64n), tend des proplaquettes dans le sinusoïde, qui y laissent
 *    les plaquettes ;
 *  - lignée B (PAX5, CD19) : pro-B → pré-B → B immature, qui sort.
 *
 * Références : HPA bone marrow single cell ; Laurenti & Göttgens 2018 ;
 * Chasis & Mohandas 2008 (îlot érythroblastique) ; Junt 2007 (proplaquettes).
 */

const SIN_Y = 52
const HSC = { x: -38, y: 43 }
const ISLAND = { x: -12, y: 24 }
const MYELO = { x: 16, y: 16 }
const MK = { x: 38, y: 38 }
const BLYMPH = { x: -38, y: 14 }

export function marrowModel(): SimModel {
  const R = rng(31)
  const cells: SimCell[] = []
  const particles: Particle[] = []
  const links: Link[] = []
  const add = (c: SimCell) => { cells.push(c); return c }

  const hsc = add(makeCell({ type: 'hsc', x: HSC.x, y: HSC.y, w: 5, h: 5, d: 5 }))
  hsc.data = { clock: 14 }
  for (const [x, y] of [[-44, 37], [-30, 47], [-26, 34]]) {
    const r = add(makeCell({ type: 'car', x, y, w: 4, h: 3, d: 3 }))
    r.data = { fixed: 1 }; r.extra.process = 1.2
  }
  const mac = add(makeCell({ type: 'macrophage', x: ISLAND.x, y: ISLAND.y, w: 8, h: 7, d: 6 }))
  mac.data = { fixed: 1 }; mac.extra.process = 0.8; mac.extra.crawl = 0.3
  for (const [x, y] of [[44, 10], [-2, 6]]) {
    const a = add(makeCell({ type: 'adipocyte', x, y, w: 12, h: 11, d: 10 }))
    a.data = { fixed: 1 }; a.nucleus = 0.2; a.extra.nucX = 0.38
  }
  for (let i = 0; i < 9; i++) {
    const o = add(makeCell({ type: 'osteoblaste', x: -48 + i * 12, y: -1.8, w: 9, h: 3, d: 5 }))
    o.data = { fixed: 1 }; o.nucleus = 0.7
  }

  let t = 0
  const slot = { ery: 0, mye: 0, b: 0 }
  let mkAlive = 0
  const made = { rouge: 0, neutro: 0, plaquettes: 0, b: 0 }

  const commit = (c: SimCell) => {
    const r = R()
    const lin = r < 0.42 ? 'ery' : r < 0.74 ? 'mye' : r < 0.86 && mkAlive === 0 ? 'mk' : 'b'
    c.data = { ...c.data, d: 0, gen: 0, age: 0, sx: c.x, sy: c.y }
    if (lin === 'ery') { c.type = 'proerythroblaste'; c.data.slot = slot.ery++ % 8 }
    else if (lin === 'mye') { c.type = 'myeloblaste'; c.data.slot = slot.mye++ % 6 }
    else if (lin === 'mk') { c.type = 'megacaryocyte'; mkAlive = 1 }
    else { c.type = 'proB'; c.data.slot = slot.b++ % 4 }
  }

  // la moelle est déjà en activité quand on arrive : des cellules à tous les stades
  const seed = (lin: string, d: number) => {
    const c = add(makeCell({ type: 'mpp', x: 0, y: 30, w: 5, h: 5, d: 5 }))
    const pick = lin === 'ery' ? 0.1 : lin === 'mye' ? 0.5 : lin === 'mk' ? 0.8 : 0.95
    // engage la cellule dans la lignée voulue sans tirage au sort
    if (pick < 0.42) { c.type = 'proerythroblaste'; c.data = { slot: slot.ery++ % 8 } }
    else if (pick < 0.74) { c.type = 'myeloblaste'; c.data = { slot: slot.mye++ % 6 } }
    else if (pick < 0.86) { c.type = 'megacaryocyte'; c.data = {}; mkAlive = 1 }
    else { c.type = 'proB'; c.data = { slot: slot.b++ % 4 } }
    const cut1 = lin === 'b' ? 0.4 : lin === 'mye' ? 0.26 : 0.2
    const cut2 = lin === 'b' ? 9 : lin === 'mye' ? 0.5 : 0.45
    c.data = { ...c.data, d, gen: d > cut2 ? 2 : d > cut1 ? 1 : 0, age: 0, sx: 0, sy: 30 }
  }
  for (const d of [0.05, 0.3, 0.38, 0.55, 0.6, 0.7, 0.85]) seed('ery', d)
  for (const d of [0.1, 0.35, 0.55, 0.62, 0.8, 0.9]) seed('mye', d)
  for (const d of [0.2, 0.5, 0.75]) seed('b', d)
  seed('mk', 0.55)

  const leave = (c: SimCell) => { c.data.leave = 1; c.data.lx = c.x; c.data.ly = c.y; c.data.lt = 0 }

  const step = (dt: number) => {
    t += dt
    // 1. La souche se divise rarement, asymétriquement
    if (!hsc.mitosis) {
      hsc.data.clock += dt
      hsc.x = HSC.x; hsc.y = HSC.y; hsc.w = hsc.h = 5
      if (hsc.data.clock > 11) {
        hsc.data.clock = -R() * 3
        startMitosis(hsc, 0.3, 2.6, (a, b) => {
          a.type = 'hsc'; a.w = a.h = 5
          b.type = 'mpp'; b.w = b.h = 4.6; b.data = { age: 0, sx: b.x, sy: b.y }
          add(b)
        })
      }
    }
    // 2. Progression dans chaque lignée
    for (const c of cells) {
      if (c.mitosis || c.data.fixed || c === hsc) continue
      c.data.age = (c.data.age ?? 0) + dt
      if (c.data.leave) {
        // passage dans le sinusoïde, puis emporté par le courant
        c.data.lt += dt
        const k = smooth(0, 3, c.data.lt)
        c.x = lerp(c.data.lx, c.data.lx + 6, k) + Math.max(0, c.data.lt - 3) * 14
        c.y = lerp(c.data.ly, SIN_Y + 1, k)
        if (c.data.lt > 3 && !c.dying) c.dying = 0.001
        continue
      }
      if (c.type === 'mpp') {
        c.x = lerp(c.data.sx, -24, smooth(0, 3, c.data.age)); c.y = lerp(c.data.sy, 36, smooth(0, 3, c.data.age))
        if (c.data.age > 3.5) {
          startMitosis(c, R() * Math.PI, 2.2, (a, b) => {
            for (const z of [a, b]) { z.w = z.h = 4.6; commit(z); z.data.sx = z.x; z.data.sy = z.y }
            add(b)
          })
        }
        continue
      }
      const L = c.type
      if (['proerythroblaste', 'erythroblaste', 'reticulocyte'].includes(L)) {
        c.data.d += dt / 30
        const d = c.data.d
        const a = (c.data.slot / 8) * Math.PI * 2 + 0.3
        const home = { x: ISLAND.x + Math.cos(a) * 8.6, y: ISLAND.y + Math.sin(a) * 7.6 }
        const k = smooth(0, 4, c.data.age)
        c.x = lerp(c.data.sx, home.x, k); c.y = lerp(c.data.sy, home.y, k)
        const s = lerp(6, 3.6, smooth(0, 0.8, d))
        c.w = c.h = s
        c.type = d < 0.22 ? 'proerythroblaste' : d < 0.8 ? 'erythroblaste' : 'reticulocyte'
        c.nucleus = d < 0.8 ? lerp(1.1, 0.55, smooth(0.2, 0.75, d)) : 0
        c.extra.nucColor = lerp(0.72, 0.75, d)
        // deux divisions dans la lignée rouge
        if ((c.data.gen === 0 && d > 0.2) || (c.data.gen === 1 && d > 0.45)) {
          c.data.gen++
          startMitosis(c, R() * Math.PI, 2, (p, q) => {
            p.w = p.h = q.w = q.h = s
            q.data = { ...q.data, slot: slot.ery++ % 8, sx: q.x, sy: q.y, age: 0 }
            add(q)
          })
        }
        // expulsion du noyau : le macrophage le mange
        if (d >= 0.8 && !c.data.out) {
          c.data.out = 1
          particles.push({ x: c.x, y: c.y, z: 2, r: 1.2, color: '#6A55A8', vx: (ISLAND.x - c.x) / 1.6, vy: (ISLAND.y - c.y) / 1.6, life: 1.6 })
        }
        if (d >= 1) { made.rouge++; leave(c) }
      } else if (['myeloblaste', 'promyelocyte', 'myelocyte', 'neutrophile'].includes(L)) {
        c.data.d += dt / 32
        const d = c.data.d
        const k = smooth(0, 4, c.data.age)
        const home = { x: MYELO.x + (c.data.slot % 3 - 1) * 7, y: MYELO.y + Math.floor(c.data.slot / 3) * 6.5 + d * 16 }
        c.x = lerp(c.data.sx, home.x, k); c.y = lerp(c.data.sy, home.y, k)
        c.type = d < 0.2 ? 'myeloblaste' : d < 0.42 ? 'promyelocyte' : d < 0.68 ? 'myelocyte' : 'neutrophile'
        c.w = c.h = lerp(6, 4.4, smooth(0, 0.7, d))
        c.extra.granules = smooth(0.15, 0.3, d)
        c.extra.lobes = d > 0.82 ? 3 : 0
        c.nucleus = lerp(1, 0.75, smooth(0.5, 0.8, d))
        c.extra.nucX = d > 0.55 && d <= 0.82 ? 0.08 : 0
        if ((c.data.gen === 0 && d > 0.26) || (c.data.gen === 1 && d > 0.5)) {
          c.data.gen++
          const s = c.w
          startMitosis(c, R() * Math.PI, 2, (p, q) => {
            p.w = p.h = q.w = q.h = s
            q.data = { ...q.data, slot: slot.mye++ % 6, sx: q.x, sy: q.y, age: 0 }
            add(q)
          })
        }
        if (d >= 1) { made.neutro++; leave(c) }
      } else if (L === 'megacaryocyte') {
        c.data.d += dt / 34
        const d = c.data.d
        const k = smooth(0, 5, c.data.age)
        c.x = lerp(c.data.sx, MK.x, k); c.y = lerp(c.data.sy, MK.y, k)
        // endomitose : l'ADN se réplique sans division, la cellule enfle
        c.w = c.h = lerp(5, 13, smooth(0, 0.65, d))
        c.nucleus = lerp(1, 1.3, smooth(0, 0.65, d))
        c.extra.granules = smooth(0.4, 0.7, d)
        if (d > 0.7 && R() < dt * 5) {
          particles.push({ x: c.x + 3 + R() * 3, y: SIN_Y + (R() - 0.5) * 4, z: 1, r: 0.55, color: '#E9A8C8', vx: 12 + R() * 4, vy: 0, life: 6 })
          made.plaquettes++
        }
        if (d >= 1 && !c.dying) { c.dying = 0.001; mkAlive = 0 }
      } else if (['proB', 'preB', 'bImmature'].includes(L)) {
        c.data.d += dt / 26
        const d = c.data.d
        const k = smooth(0, 4, c.data.age)
        const home = { x: BLYMPH.x + (c.data.slot % 2) * 6 - 3, y: BLYMPH.y + Math.floor(c.data.slot / 2) * 6 + d * 10 }
        c.x = lerp(c.data.sx, home.x, k); c.y = lerp(c.data.sy, home.y, k)
        c.type = d < 0.3 ? 'proB' : d < 0.65 ? 'preB' : 'bImmature'
        c.w = c.h = lerp(5, 3.8, d)
        c.nucleus = 1.1
        if (c.data.gen === 0 && d > 0.4) {
          c.data.gen++
          startMitosis(c, R() * Math.PI, 2, (p, q) => {
            p.w = p.h = q.w = q.h = c.w
            q.data = { ...q.data, slot: slot.b++ % 4, sx: q.x, sy: q.y, age: 0 }
            add(q)
          })
        }
        if (d >= 1) { made.b++; leave(c) }
      }
    }
    for (const c of cells) if (c.dying > 0) c.dying += dt / 2

    // 3. Le sang dans le sinusoïde ; la proplaquette du mégacaryocyte
    if (R() < dt * 6) particles.push({ x: -52, y: SIN_Y + (R() - 0.5) * 5, z: (R() - 0.5) * 3, r: 1.3, color: '#C0392B', vx: 14 + R() * 3, vy: 0, life: 8 })
    links.length = 0
    const mk = cells.find((c) => c.type === 'megacaryocyte')
    if (mk && mk.data.d > 0.62) {
      const f = smooth(0.62, 0.75, mk.data.d)
      links.push({ ax: mk.x + 2, ay: mk.y + mk.h / 2 - 1, bx: mk.x + 4, by: lerp(mk.y + mk.h / 2, SIN_Y + 1.5, f), z: 1, r: 0.6, color: '#E9A8C8' })
    }
    moveParticles(particles, dt)
    while (particles.length > 400) particles.shift()

    for (const c of cells) c.expr = geneOf(c)
    advanceMitoses(cells, dt)
    for (let i = cells.length - 1; i >= 0; i--) if (cells[i].dying >= 1) cells.splice(i, 1)
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    const d = c.data.d ?? 0
    const div = c.mitosis ? 1 : 0
    switch (c.type) {
      case 'hsc': return { CD34: 1, HLF: 1, MKI67: div }
      case 'mpp': return { CD34: 1, MKI67: div }
      case 'proerythroblaste': case 'erythroblaste': case 'reticulocyte':
        return { GATA1: d < 0.85 ? 1 : 0.2, HBB: smooth(0.15, 0.8, d), CD34: 1 - smooth(0, 0.15, d), MKI67: div }
      case 'myeloblaste': case 'promyelocyte': case 'myelocyte': case 'neutrophile':
        return { MPO: smooth(0, 0.2, d) * (1 - smooth(0.45, 0.7, d)), ELANE: smooth(0.15, 0.3, d) * (1 - smooth(0.5, 0.75, d)), LTF: smooth(0.42, 0.6, d), CD34: 1 - smooth(0, 0.15, d), MKI67: div }
      case 'megacaryocyte': return { ITGA2B: 1, GATA1: 1, PF4: smooth(0.3, 0.6, d) }
      case 'proB': case 'preB': case 'bImmature': return { PAX5: 1, CD19: smooth(0.1, 0.3, d), DNTT: 1 - smooth(0.2, 0.45, d), MKI67: div }
      case 'macrophage': return { CD163: 1, VCAM1: 1 }
      case 'car': return { CXCL12: 1, KITLG: 1 }
      case 'osteoblaste': return { RUNX2: 1 }
      default: return {}
    }
  }

  const NAMES: Record<string, string> = {
    hsc: 'Cellule souche hématopoïétique', mpp: 'Progéniteur multipotent', proerythroblaste: 'Proérythroblaste',
    erythroblaste: 'Érythroblaste', reticulocyte: 'Réticulocyte', myeloblaste: 'Myéloblaste', promyelocyte: 'Promyélocyte',
    myelocyte: 'Myélocyte', neutrophile: 'Polynucléaire neutrophile', megacaryocyte: 'Mégacaryocyte', proB: 'Pro-B',
    preB: 'Pré-B', bImmature: 'Lymphocyte B immature', macrophage: 'Macrophage central', car: 'Cellule réticulaire (CAR)',
    adipocyte: 'Adipocyte médullaire', osteoblaste: 'Ostéoblaste',
  }

  return {
    key: 'moelle',
    title: 'Moelle osseuse rouge',
    clock: '1 s ≈ 6 h · ~500 milliards de cellules sanguines fabriquées par jour',
    types: {
      hsc: { label: 'Souche (HSC)', color: '#6A5ACD', desc: 'CD34+, quiescente la plupart du temps ; une fille reste souche.', shape: 'sphere' },
      mpp: { label: 'Multipotent', color: '#9A8CE0', desc: 'Peut encore tout donner ; se divise et choisit.', shape: 'sphere' },
      proerythroblaste: { label: 'Proérythroblaste', color: '#B14A6E', desc: 'Engagé rouge (GATA1). Grand noyau.', shape: 'sphere' },
      erythroblaste: { label: 'Érythroblaste', color: '#C4505A', desc: 'Se charge d’hémoglobine, rapetisse, condense son noyau.', shape: 'sphere' },
      reticulocyte: { label: 'Réticulocyte', color: '#D9473E', desc: 'Sans noyau : il entre dans le sang, et devient globule rouge en 1–2 jours.', shape: 'disc' },
      myeloblaste: { label: 'Myéloblaste', color: '#5E8FB5', desc: 'Engagé granuleux ; commence la myéloperoxydase (MPO).', shape: 'sphere' },
      promyelocyte: { label: 'Promyélocyte', color: '#6E7FC0', desc: 'Grains azurophiles (élastase, MPO).', granule: '#5A2E8A', shape: 'sphere' },
      myelocyte: { label: 'Myélocyte', color: '#9AA6D6', desc: 'Grains spécifiques (lactoferrine) ; dernière division.', granule: '#C98EAA', shape: 'sphere' },
      neutrophile: { label: 'Neutrophile', color: '#C7CDE8', desc: 'Noyau en 3–4 lobes ; sort dans le sang, vit ~1 jour.', granule: '#C98EAA', shape: 'sphere' },
      megacaryocyte: { label: 'Mégacaryocyte', color: '#D9A0C0', desc: 'Énorme et polyploïde : découpe ses plaquettes dans le sinusoïde.', granule: '#A05A86', shape: 'sphere' },
      proB: { label: 'Pro-B', color: '#4E9A8A', desc: 'Engagé B (PAX5) ; réarrange ses gènes d’anticorps (DNTT).', shape: 'sphere' },
      preB: { label: 'Pré-B', color: '#5FB39E', desc: 'Chaîne lourde testée ; se divise.', shape: 'sphere' },
      bImmature: { label: 'B immature', color: '#8FD1BF', desc: 'Anticorps complet à la surface (CD19) ; quitte la moelle.', shape: 'sphere' },
      macrophage: { label: 'Macrophage central', color: '#A77B4F', desc: 'Centre de l’îlot rouge : nourrit en fer et mange les noyaux expulsés.', shape: 'sphere' },
      car: { label: 'Réticulaire CAR', color: '#C9B98A', desc: 'Niche : sécrète CXCL12 et le facteur SCF qui retiennent la souche.', shape: 'spindle' },
      adipocyte: { label: 'Adipocyte', color: '#F4E7B8', desc: 'La moelle jaune gagne avec l’âge ; le sternum reste rouge chez l’adulte.', shape: 'sphere' },
      osteoblaste: { label: 'Ostéoblaste', color: '#E3D3B0', desc: 'Borde l’os spongieux ; participe à la niche.', shape: 'box' },
    },
    genes: [
      { key: 'CD34', protein: 'CD34', color: '#6A5ACD', where: 'Souche, progéniteurs' },
      { key: 'GATA1', protein: 'GATA1', color: '#B14A6E', where: 'Lignée rouge, mégacaryocyte' },
      { key: 'HBB', protein: 'Hémoglobine β', color: '#C0392B', where: 'Érythroblastes' },
      { key: 'MPO', protein: 'Myéloperoxydase', color: '#3E6FB5', where: 'Myéloblaste, promyélocyte' },
      { key: 'LTF', protein: 'Lactoferrine', color: '#C98EAA', where: 'Myélocyte et au-delà' },
      { key: 'ITGA2B', protein: 'CD41 (intégrine des plaquettes)', color: '#A05A86', where: 'Mégacaryocyte' },
      { key: 'PAX5', protein: 'PAX5', color: '#2F8F7A', where: 'Lignée B' },
      { key: 'MKI67', protein: 'Ki-67', color: '#D4542A', where: 'Cellules qui se divisent' },
    ],
    cells,
    step,
    links,
    particles,
    particleLegend: [
      { color: '#C0392B', label: 'Globules rouges dans le sinusoïde' },
      { color: '#E9A8C8', label: 'Plaquettes, détachées des proplaquettes' },
      { color: '#6A55A8', label: 'Noyau expulsé, mangé par le macrophage' },
    ],
    extras: ['granule', 'lobes', 'process'],
    rects: [
      { x: 0, y: SIN_Y, w: 108, h: 7, z: -1.5, color: '#E7A39A', opacity: 0.55, label: 'Sinusoïde' },
      { x: 0, y: -5, w: 108, h: 3.6, z: -1, color: '#EDE2C6' },
      { x: 0, y: 24, w: 108, h: 54, z: -5, color: '#F6E6E2', opacity: 0.5 },
    ],
    note: 'Une souche, quatre usines : la lignée rouge perd son noyau, la granuleuse replie le sien, le mégacaryocyte grossit sans se diviser, la lignée B se divise et sort. La cellule souche ne se divise que rarement : c’est ce qui la protège.',
    view: { cx: 0, cy: 26, w: 112, h: 66 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return c.type === 'hsc' ? `${n} en division : une fille reste souche, l’autre devient progéniteur.` : `${n} en division.`
      if (c.data.leave) return `${n} : passe la paroi du sinusoïde et part dans le sang.`
      if (c.type === 'megacaryocyte') return `${n} : ${Math.round(c.data.d * 100)} % de sa maturation ; plaquettes sorties : ${made.plaquettes}.`
      if (c.type === 'reticulocyte') return `${n} : le noyau a été expulsé. Rouges sortis : ${made.rouge}.`
      return `${n}.`
    },
  }
}
