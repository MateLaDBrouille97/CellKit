import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Un biofilm de Bacillus subtilis, en coupe, posé sur la gélose.
 *
 * Toutes les cellules ont le même génome. Ce qui change, c'est la dose d'un
 * régulateur, Spo0A phosphorylé (Spo0A~P), qui monte avec la densité et le
 * manque de nourriture :
 *  - bas : cellules MOBILES, flagelles (SigD, flagelline hag), surtout à la
 *    base et en bordure ;
 *  - moyen : cellules à MATRICE (SinI lève la répression de SinR : opéron
 *    tapA-sipW-tasA et eps). Elles restent attachées bout à bout en longues
 *    chaînes, et la matrice (or) les colle. Certaines deviennent CANNIBALES
 *    (skf, sdp) et tuent leurs voisines pour s'en nourrir ;
 *  - haut : SPORULATION, au sommet. Une cloison se forme près d'un pôle
 *    (SpoIIE), la petite cellule (préspore, SigF puis SigG) est avalée par la
 *    grande (cellule mère, SigE puis SigK), qui l'habille d'un manteau (cotA)
 *    puis se lyse. La spore survit des siècles.
 *
 * Références : Vlamakis et al. 2008 (Genes Dev) ; Vlamakis et al. 2013 (Nat
 * Rev Microbiol) ; López & Kolter 2010 (destins et Spo0A).
 */

const ROWS = 7
const RY = 2.35
const XMAX = 32

interface Row { y: number; role: 'mobile' | 'matrice' | 'sommet'; ids: number[] }

export function biofilmModel(): SimModel {
  const R = rng(51)
  const cells: SimCell[] = []
  const byId = new Map<number, SimCell>()
  const particles: Particle[] = []
  const add = (c: SimCell) => { cells.push(c); byId.set(c.id, c); return c }
  const rows: Row[] = Array.from({ length: ROWS }, (_, k) => ({
    y: 1.3 + k * RY, role: k < 2 ? 'mobile' : k < 5 ? 'matrice' : 'sommet', ids: [],
  }))

  const veg = (row: Row, w: number) => {
    const type = row.role === 'mobile' ? 'mobile' : row.role === 'matrice' ? 'matrice' : 'matrice'
    const c = add(makeCell({ type, x: 0, y: row.y, w, h: 1.5, d: 1.5 }))
    c.data = { row: rows.indexOf(row), age: R() * 5 }
    c.nucleus = 0.55
    return c
  }
  for (const row of rows) {
    let x = -XMAX
    while (x < XMAX) {
      const w = 2.4 + R() * 1.8
      const c = veg(row, w)
      row.ids.push(c.id)
      x += w + (row.role === 'mobile' ? 1.4 : 0.2)
      // au sommet : des cellules déjà engagées dans la sporulation, ou des spores
      if (row.role === 'sommet') {
        const r = R()
        if (r < 0.35) { c.type = 'spore'; c.w = 1.3; c.h = 1.0 }
        else if (r < 0.7) { c.type = 'sporulante'; c.data.sp = R() * 8 }
      }
    }
  }

  let t = 0
  const gap = (row: Row) => (row.role === 'mobile' ? 1.4 : 0.2)

  const step = (dt: number) => {
    t += dt
    for (const row of rows) {
      const k = rows.indexOf(row)
      row.ids = row.ids.filter((id) => byId.has(id))
      for (const id of row.ids) {
        const c = byId.get(id)
        if (!c || c.mitosis || c.dying > 0) continue
        c.data.age = (c.data.age ?? 0) + dt
        // croissance : rapide en bas, lente au milieu, nulle au sommet
        const g = row.role === 'mobile' ? 0.32 : row.role === 'matrice' ? 0.17 : 0.05
        if (c.type === 'mobile' || c.type === 'matrice') {
          c.w += g * dt
          if (c.w > 4.6) {
            startMitosis(c, 0, 1.6, (a, b) => {
              const i = row.ids.indexOf(a.id)
              row.ids.splice(i + 1, 0, b.id)
              b.data = { ...b.data, age: 0 }
              add(b)
            }, 'scission')
          }
          // en montant vers le sommet, Spo0A~P grimpe : sporulation
          if (row.role === 'sommet' && c.data.age > 3 && R() < dt * 0.08) { c.type = 'sporulante'; c.data.sp = 0 }
          // une cellule à matrice sur cent devient cannibale
          if (c.type === 'matrice' && row.role === 'matrice' && R() < dt * 0.004) { c.type = 'cannibale'; c.data.kill = 0 }
        } else if (c.type === 'cannibale') {
          c.data.kill += dt
          if (c.data.kill > 1.5) {
            c.data.kill = -6
            const i = row.ids.indexOf(c.id)
            const v = byId.get(row.ids[i + (R() < 0.5 ? -1 : 1)] ?? -1)
            if (v && v.type === 'matrice' && !v.mitosis) {
              v.dying = 0.001
              for (let n = 0; n < 6; n++) particles.push({ x: v.x + (R() - 0.5) * v.w, y: v.y, z: 1, r: 0.25, color: '#C0457F', vx: (c.x - v.x) * 0.6, vy: (R() - 0.5), life: 1.5 })
            }
          }
          if (c.data.age > 40) c.type = 'matrice'
        } else if (c.type === 'sporulante') {
          c.data.sp += dt
          const s = c.data.sp
          // la préspore apparaît au pôle, est avalée, mûrit ; la mère se lyse
          if (s > 1.2 && !c.data.ps) {
            const p = add(makeCell({ type: 'prespore', x: c.x + c.w * 0.32, y: c.y, z: 0.5, w: 0.9, h: 0.8, d: 0.8 }))
            p.data = { host: c.id, row: k }
            p.nucleus = 0.5
            c.data.ps = p.id
          }
          const p = c.data.ps ? byId.get(c.data.ps) : undefined
          if (p) {
            const eng = smooth(1.2, 4, s)
            p.x = c.x + c.w * lerp(0.32, 0.22, eng)
            p.y = c.y
            p.w = lerp(0.9, 1.2, smooth(3, 8, s)); p.h = lerp(0.8, 0.95, smooth(3, 8, s))
            p.extra.exine = smooth(5, 8, s)
            if (s > 4) p.type = 'prespore'
          }
          if (s > 9 && p) {
            // lyse : la spore prend la place de la mère dans la file
            p.type = 'spore'; p.z = 0; p.data = { row: k }
            const i = row.ids.indexOf(c.id)
            row.ids.splice(i, 1, p.id)
            c.dying = 0.001
            for (let n = 0; n < 5; n++) particles.push({ x: c.x + (R() - 0.5) * c.w, y: c.y, z: 0.6, r: 0.2, color: '#B9A49A', vx: (R() - 0.5) * 2, vy: 0.8 + R(), life: 1.6 })
          }
        }
        // matrice : TasA et polysaccharides autour des chaînes
        if (c.type === 'matrice' && R() < dt * 0.45) {
          particles.push({ x: c.x + (R() - 0.5) * c.w, y: c.y + (R() < 0.5 ? 1 : -1) * 0.95, z: (R() - 0.5) * 1.2, r: 0.28, color: '#E1B43C', vx: (R() - 0.5) * 0.3, vy: (R() - 0.5) * 0.2, life: 14 })
        }
      }
      // mise en file : les chaînes s'étirent depuis le centre
      const live = row.ids.map((id) => byId.get(id)!).filter((c) => c)
      const L = live.reduce((s, c) => s + c.w + gap(row), 0)
      let x = -L / 2
      for (const c of live) {
        if (c.dying > 0 && !c.mitosis) { x += c.w + gap(row); continue }
        c.x = x + c.w / 2
        c.y = row.y + (row.role === 'mobile' ? Math.sin(t * 2 + c.id) * 0.3 : 0)
        if (!c.mitosis) c.h = c.type === 'spore' ? 1.0 : 1.5
        x += c.w + gap(row)
      }
      // ce qui sort du cadre est retiré (le biofilm continue au-delà)
      row.ids = row.ids.filter((id) => {
        const c = byId.get(id)
        if (!c) return false
        if (Math.abs(c.x) > XMAX + 2 && !c.mitosis) { c.dying = 1; return false }
        if (c.dying >= 1) return false
        return true
      })
    }
    for (const c of cells) {
      if (c.dying > 0) c.dying += dt / 1.5
      if (c.type === 'prespore' || (c.type === 'spore' && c.data.host)) {
        const h = byId.get(c.data.host)
        if (!h || h.dying >= 1) { if (c.type === 'prespore') c.dying = 1 }
      }
      c.extra.cilia = c.type === 'mobile' ? 0.45 : 0
      c.expr = geneOf(c)
    }
    moveParticles(particles, dt)
    while (particles.length > 260) particles.shift()
    for (const b of advanceMitoses(cells, dt)) byId.set(b.id, b)
    for (let i = cells.length - 1; i >= 0; i--) if (cells[i].dying >= 1) { byId.delete(cells[i].id); cells.splice(i, 1) }
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    const s = c.data.sp ?? 0
    const div = c.mitosis ? 1 : 0
    switch (c.type) {
      case 'mobile': return { spo0A: 0.1, hag: 1, tasA: 0, ftsZ: div || 0.4 }
      case 'matrice': return { spo0A: 0.45, tasA: 1, epsA: 1, hag: 0, ftsZ: div || 0.2 }
      case 'cannibale': return { spo0A: 0.55, skfA: 1, tasA: 0.6 }
      case 'sporulante': return { spo0A: 1, spoIIE: smooth(0, 1, s) * (1 - smooth(2, 4, s)), sigK: smooth(5, 7, s), tasA: 0.2 }
      case 'prespore': return { sigF: 1, cotA: smooth(5, 8, s) }
      case 'spore': return { cotA: 1 }
      default: return {}
    }
  }

  const NAMES: Record<string, string> = {
    mobile: 'Cellule mobile', matrice: 'Cellule à matrice', cannibale: 'Cellule cannibale',
    sporulante: 'Cellule mère en sporulation', prespore: 'Préspore', spore: 'Spore',
  }

  return {
    key: 'biofilm',
    title: 'Biofilm de Bacillus subtilis',
    clock: '1 s ≈ 10 min · une division toutes les ~2 h dans le biofilm',
    types: {
      mobile: { label: 'Mobile', color: '#3E9CB5', desc: 'Spo0A~P bas : flagelles (hag), cellules séparées, à la base.', shape: 'capsule' },
      matrice: { label: 'Matrice', color: '#C9A13E', desc: 'Spo0A~P moyen : TasA et polysaccharides ; chaînes collées.', shape: 'capsule' },
      cannibale: { label: 'Cannibale', color: '#C0457F', desc: 'Sécrète des toxines (skf, sdp) qui tuent les sœurs non protégées.', shape: 'capsule' },
      sporulante: { label: 'Cellule mère', color: '#8C6BD9', desc: 'Spo0A~P haut : septum asymétrique, avale la préspore (SigE, SigK).', shape: 'capsule' },
      prespore: { label: 'Préspore', color: '#4E3F7A', desc: 'Petite cellule dans la grande (SigF, SigG) ; se couvre d’un manteau.', shape: 'sphere' },
      spore: { label: 'Spore', color: '#3B2E1E', desc: 'Déshydratée, cuirassée : survit à la chaleur, aux UV, au temps.', shape: 'sphere' },
    },
    genes: [
      { key: 'spo0A', protein: 'Spo0A~P (régulateur maître)', color: '#8C6BD9', where: 'Monte de la base au sommet' },
      { key: 'hag', protein: 'Flagelline', color: '#3E9CB5', where: 'Cellules mobiles' },
      { key: 'tasA', protein: 'TasA (fibres de matrice)', color: '#C9A13E', where: 'Cellules à matrice' },
      { key: 'skfA', protein: 'Toxine de cannibalisme', color: '#C0457F', where: 'Cannibales' },
      { key: 'spoIIE', protein: 'SpoIIE (septum asymétrique)', color: '#D4542A', where: 'Début de sporulation' },
      { key: 'sigF', protein: 'σF', color: '#4E3F7A', where: 'Préspore' },
      { key: 'sigK', protein: 'σK', color: '#6A5ACD', where: 'Cellule mère, tard' },
      { key: 'cotA', protein: 'CotA (manteau de la spore)', color: '#7E4A1E', where: 'Spore' },
      { key: 'ftsZ', protein: 'FtsZ (anneau de division)', color: '#E3A35A', where: 'Cellules qui se divisent' },
    ],
    cells,
    step,
    particles,
    particleLegend: [{ color: '#E1B43C', label: 'Matrice : fibres TasA, polysaccharides' }, { color: '#C0457F', label: 'Contenu d’une sœur tuée par un cannibale' }],
    extras: ['cilia', 'exine'],
    rects: [
      { x: 0, y: -2, w: 72, h: 4, z: -1, color: '#D8B55E', opacity: 0.85, label: 'Gélose' },
      { x: 0, y: 9, w: 72, h: 17, z: -3, color: '#F4EBD2', opacity: 0.45 },
    ],
    note: 'Des cellules clones, des destins différents : la dose d’un seul régulateur (Spo0A~P) décide. Bacillus subtilis est Gram positif : une seule membrane, une paroi épaisse.',
    view: { cx: 0, cy: 8, w: 66, h: 26 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} en scission binaire : pas de mitose, un anneau FtsZ se resserre au milieu.`
      if (c.type === 'sporulante') return `${n} : ${(c.data.sp ?? 0) < 1.2 ? 'septum près d’un pôle' : (c.data.sp ?? 0) < 4 ? 'avale la préspore' : 'habille la spore, avant de se lyser'}.`
      return `${n}.`
    },
  }
}
