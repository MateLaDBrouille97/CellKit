import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Link, type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Une microcolonie d'Escherichia coli vue d'en haut, comme au microscope sur
 * un coussin de gélose : tout part d'une cellule.
 *
 * Chaque bâtonnet s'allonge à vitesse constante et se coupe au milieu
 * (anneau FtsZ) quand il a doublé de longueur. En grandissant, les cellules
 * se poussent : la colonie s'étale en plaques de cellules alignées. Au
 * centre, privées de nutriments, elles ralentissent (RpoS).
 *
 * Pas de différenciation au sens strict, mais une hétérogénéité :
 *  - une cellule DONNEUSE porte un plasmide F : elle tend un pilus vers une
 *    voisine et lui transmet le plasmide (conjugaison) ; la receveuse
 *    s'allume (gène rapporteur) et devient donneuse à son tour ;
 *  - de rares PERSISTANTES s'endorment (toxine HipA) : elles ne poussent plus,
 *    et c'est pour cela qu'un antibiotique ne les tue pas ;
 *  - autour, des cellules NAGEUSES alternent courses et culbutes.
 *
 * Références : Balaban et al. 2004 (persistance) ; Berg 2004 (nage) ;
 * Babić et al. 2008 (conjugaison suivie en direct).
 */

const W0 = 4
const H = 1.8
const RESET = 150

export function coliModel(): SimModel {
  const R = rng(61)
  const cells: SimCell[] = []
  const particles: Particle[] = []
  const links: Link[] = []
  let pili: { a: SimCell; b: SimCell; t: number }[] = []
  let t = 0
  let colonies = 0

  const seed = () => {
    cells.length = 0
    pili = []
    colonies++
    const c = makeCell({ type: 'croissance', x: -2, y: 0, w: W0 * 1.4, h: H, d: H, rot: R() * Math.PI })
    c.data = { age: 0 }
    const d = makeCell({ type: 'donneuse', x: 5, y: 3, w: W0 * 1.2, h: H, d: H, rot: R() * Math.PI })
    d.data = { age: 0, f: 1 }
    cells.push(c, d)
    for (let k = 0; k < 3; k++) {
      const s = makeCell({ type: 'nageuse', x: (R() - 0.5) * 70, y: (R() - 0.5) * 40, z: 1, w: W0 * 1.3, h: H, d: H, rot: R() * 6.28 })
      s.data = { swim: 1, run: R() * 1.5, free: 1 }
      cells.push(s)
    }
  }
  seed()

  const colony = () => cells.filter((c) => !c.data.free)

  const step = (dt: number) => {
    t += dt
    const col = colony()
    if (col.length > RESET) seed()
    const cx = col.reduce((s, c) => s + c.x, 0) / Math.max(1, col.length)
    const cy = col.reduce((s, c) => s + c.y, 0) / Math.max(1, col.length)
    const rmax = Math.max(6, ...col.map((c) => Math.hypot(c.x - cx, c.y - cy)))

    // 1. Croissance et division
    for (const c of col) {
      if (c.mitosis) continue
      c.data.age += dt
      if (c.type === 'persistante') continue
      const edge = Math.hypot(c.x - cx, c.y - cy) / rmax
      const g = 0.75 * (0.35 + 0.65 * edge)
      c.data.edge = edge
      c.w += g * dt
      if (c.w >= W0 * 2) {
        startMitosis(c, c.rot, 1.4, (a, b) => {
          a.data = { ...a.data, age: 0 }
          b.data = { ...b.data, age: 0 }
          // rarement, une fille s'endort
          if (R() < 0.012) { b.type = 'persistante' }
          cells.push(b)
        }, 'scission')
      }
    }

    // 2. Les cellules se poussent (bâtonnets approchés par trois points)
    const pts = (c: SimCell, k: number) => {
      const u = (k - 1) * (c.w / 2 - H / 2)
      return [c.x + Math.cos(c.rot) * u, c.y + Math.sin(c.rot) * u]
    }
    for (let i = 0; i < col.length; i++) {
      const a = col[i]
      for (let j = i + 1; j < col.length; j++) {
        const b = col[j]
        const dx0 = b.x - a.x, dy0 = b.y - a.y
        const reach = (a.w + b.w) / 2 + H
        if (dx0 * dx0 + dy0 * dy0 > reach * reach) continue
        for (let p = 0; p < 3; p++) {
          const [ax, ay] = pts(a, p)
          for (let q = 0; q < 3; q++) {
            const [bx, by] = pts(b, q)
            const dx = bx - ax, dy = by - ay
            const d2 = dx * dx + dy * dy
            if (d2 > H * H || d2 < 1e-6) continue
            const d = Math.sqrt(d2)
            const push = (H - d) * 0.5
            const nx = dx / d, ny = dy / d
            if (!a.mitosis) { a.x -= nx * push * 0.5; a.y -= ny * push * 0.5 }
            if (!b.mitosis) { b.x += nx * push * 0.5; b.y += ny * push * 0.5 }
            // un léger couple aligne les voisins (pression latérale)
            const ta = (p - 1) * (-Math.sin(a.rot) * nx + Math.cos(a.rot) * ny) * push * 0.04
            const tb = (q - 1) * (-Math.sin(b.rot) * nx + Math.cos(b.rot) * ny) * push * 0.04
            if (!a.mitosis) a.rot -= ta
            if (!b.mitosis) b.rot += tb
          }
        }
      }
    }

    // 3. Conjugaison : un donneur tend un pilus vers une voisine
    for (const d of col) {
      if (!d.data.f || d.mitosis || pili.some((p) => p.a === d)) continue
      if (R() > dt * 0.25) continue
      const target = col.find((c) => !c.data.f && c !== d && Math.hypot(c.x - d.x, c.y - d.y) < 7)
      if (target) pili.push({ a: d, b: target, t: 0 })
    }
    for (const p of pili) {
      p.t += dt
      if (p.t > 2.5 && !p.b.data.f) {
        p.b.data.f = 1; p.b.data.gfp = 0
        if (p.b.type !== 'persistante') p.b.type = 'transconjugante'
      }
    }
    pili = pili.filter((p) => p.t < 3.2 && cells.includes(p.a) && cells.includes(p.b))
    links.length = 0
    for (const p of pili) {
      const k = smooth(0, 1, p.t) * (1 - smooth(2.6, 3.2, p.t))
      links.push({ ax: p.a.x, ay: p.a.y, bx: lerp(p.a.x, p.b.x, k), by: lerp(p.a.y, p.b.y, k), z: 1.2, r: 0.14, color: '#6E9A4E' })
      if (p.t > 1 && p.t < 2.6 && R() < dt * 6) particles.push({ x: p.a.x, y: p.a.y, z: 1.4, r: 0.3, color: '#3FA27A', vx: (p.b.x - p.a.x) / 1.2, vy: (p.b.y - p.a.y) / 1.2, life: 1.2 })
    }

    // 4. Nageuses : courses droites, culbutes
    for (const s of cells) {
      if (!s.data.free) continue
      s.data.run -= dt
      if (s.data.run < 0) {
        s.data.swim = s.data.swim ? 0 : 1
        s.data.run = s.data.swim ? 0.6 + R() * 1.6 : 0.15 + R() * 0.2
        if (!s.data.swim) s.data.turn = (R() - 0.5) * 2.4
      }
      if (s.data.swim) {
        s.x += Math.cos(s.rot) * 14 * dt; s.y += Math.sin(s.rot) * 14 * dt
      } else s.rot += s.data.turn * dt * 4
      if (Math.abs(s.x) > 50 || Math.abs(s.y) > 30) { s.rot += Math.PI; s.x = Math.max(-50, Math.min(50, s.x)); s.y = Math.max(-30, Math.min(30, s.y)) }
    }

    for (const c of cells) {
      if (c.data.f && c.data.gfp !== undefined) c.data.gfp = Math.min(1, c.data.gfp + dt / 2)
      c.expr = {
        ftsZ: c.mitosis ? 1 : c.data.free ? 0 : smooth(W0 * 1.5, W0 * 2, c.w),
        fliC: c.data.free ? 1 : 0.1,
        traA: c.data.f ? 1 : 0,
        gfp: c.data.gfp ?? (c.type === 'donneuse' ? 1 : 0),
        hipA: c.type === 'persistante' ? 1 : 0.05,
        rpoS: c.data.free ? 0.2 : 1 - (c.data.edge ?? 1),
      }
    }
    moveParticles(particles, dt)
    advanceMitoses(cells, dt)
  }

  const NAMES: Record<string, string> = {
    croissance: 'Cellule en croissance', donneuse: 'Donneuse (plasmide F)', transconjugante: 'Receveuse devenue donneuse',
    persistante: 'Persistante endormie', nageuse: 'Nageuse',
  }

  return {
    key: 'coli',
    title: 'Microcolonie d’E. coli',
    clock: '1 s ≈ 2 min · une division toutes les ~20 min',
    types: {
      croissance: { label: 'En croissance', color: '#D9B48A', desc: 'S’allonge, se coupe au milieu, recommence.', shape: 'capsule' },
      donneuse: { label: 'Donneuse', color: '#C0392B', desc: 'Porte le plasmide F : sait fabriquer le pilus sexuel.', shape: 'capsule' },
      transconjugante: { label: 'Receveuse', color: '#3FA27A', desc: 'A reçu le plasmide par conjugaison ; le donne à son tour.', shape: 'capsule' },
      persistante: { label: 'Persistante', color: '#6E6A8E', desc: 'Endormie (HipA) : ne grandit plus, survit aux antibiotiques.', shape: 'capsule' },
      nageuse: { label: 'Nageuse', color: '#9EC4D8', desc: 'Flagelles en faisceau : courses droites, culbutes pour changer de cap.', shape: 'capsule' },
    },
    genes: [
      { key: 'ftsZ', protein: 'FtsZ (anneau de division)', color: '#E3A35A', where: 'Cellules longues, prêtes à se couper' },
      { key: 'rpoS', protein: 'σS (phase stationnaire)', color: '#6A5ACD', where: 'Centre de la colonie, affamé' },
      { key: 'traA', protein: 'Piline du pilus F', color: '#6E9A4E', where: 'Cellules qui portent le plasmide' },
      { key: 'gfp', protein: 'Rapporteur fluorescent (sur le plasmide)', color: '#3FA27A', where: 'Toute cellule qui a reçu le plasmide' },
      { key: 'hipA', protein: 'Toxine HipA', color: '#4E3F7A', where: 'Persistantes' },
      { key: 'fliC', protein: 'Flagelline', color: '#3E9CB5', where: 'Nageuses' },
    ],
    cells,
    step,
    links,
    particles,
    particleLegend: [{ color: '#6E9A4E', label: 'Pilus sexuel' }, { color: '#3FA27A', label: 'ADN du plasmide qui passe' }],
    note: 'Une seule cellule au départ, des milliers en quelques heures. La simulation recommence une nouvelle microcolonie quand celle-ci devient trop grande.',
    view: { cx: 0, cy: 0, w: 76, h: 48 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} en scission : l’ADN est déjà copié et séparé ; l’anneau FtsZ coupe au milieu.`
      if (c.type === 'persistante') return `${n} : ne pousse plus depuis ${Math.round((c.data.age ?? 0) * 2)} min. Un antibiotique qui vise la croissance ne la touche pas.`
      return `${n}. Microcolonie n° ${colonies}, ${colony().length} cellules.`
    },
  }
}
