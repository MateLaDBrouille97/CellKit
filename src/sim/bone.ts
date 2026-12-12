import { lerp, makeCell, moveParticles, rng, smooth, type Link, type Particle, type SimCell, type SimModel } from '@/sim/engine'

/**
 * L'os cortical : des ostéons, et une unité de remodelage qui en creuse un nouveau.
 *
 * En haut et en bas, des ostéons achevés vus en coupe : un canal central
 * (canal de Havers) entouré de lamelles concentriques ; dans les lamelles, les
 * ostéocytes, enfermés dans leurs lacunes, se touchent par leurs prolongements
 * logés dans des canalicules. Une ligne cémentante borde chaque ostéon.
 *
 * Au milieu, une unité multicellulaire de remodelage (BMU) avance de gauche
 * à droite, vue en long :
 *  - devant, les ostéoclastes (géants, plusieurs noyaux, CTSK, ACP5) creusent
 *    un tunnel (cône de forage) : ils dissolvent le minéral et digèrent le
 *    collagène ; des précurseurs arrivent par le vaisseau et fusionnent ;
 *  - derrière, une zone d'inversion, puis les ostéoblastes (RUNX2, SP7,
 *    COL1A1) tapissent la paroi et déposent l'ostéoïde, qui se minéralise
 *    ensuite : le tunnel se referme en lamelles jusqu'à ne laisser qu'un canal ;
 *  - certains ostéoblastes se laissent emmurer et deviennent ostéocytes
 *    (DMP1, SOST) ; les autres s'aplatissent en cellules bordantes.
 * Les ostéocytes sont la source principale de RANKL, qui commande la formation
 * des ostéoclastes (Nakashima 2011), et de la sclérostine, qui freine la
 * formation. Résorption ≈ 3 semaines, formation ≈ 3 mois : la zone de
 * formation est bien plus longue que le cône de forage.
 *
 * Références : Buenzli & Sims 2015 ; Nakashima et al. 2011 ; Sims & Martin 2014.
 */

const RT = 13 // rayon du tunnel creusé
const RC = 3.5 // rayon du canal qui reste
const ZR = 16 // longueur du cône de forage
const ZI = 14 // zone d'inversion
const ZF = 95 // longueur de la zone de formation
const V = 2.2 // avance du front (µm par seconde affichée)
const X0 = -80, X1 = 125
const OSTEONS = [{ x: -42, y: 36 }, { x: 22, y: 38 }, { x: -16, y: -37 }, { x: 46, y: -35 }]

export function boneModel(): SimModel {
  const R = rng(57)
  const cells: SimCell[] = []
  const particles: Particle[] = []
  const links: Link[] = []
  const add = (c: SimCell) => { cells.push(c); return c }

  // ostéons achevés : ostéocytes fixes dans les lamelles
  const fixes: SimCell[] = []
  for (const o of OSTEONS) {
    for (const [r, n] of [[8, 5], [13, 8], [18, 10]] as [number, number][]) {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + r
        const c = add(makeCell({ type: 'osteocyte', x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r * 0.9, w: 3.4, h: 1.7, d: 2, rot: a + Math.PI / 2 }))
        c.data = { fixed: 1, age: 1 }; c.nucleus = 0.75
        fixes.push(c)
      }
    }
  }

  let front = X0
  let t = 0
  const made = { ostéocytes: 0, cycles: 0 }
  const precs: SimCell[] = []
  const ocl: SimCell[] = []
  for (let k = 0; k < 3; k++) {
    const c = add(makeCell({ type: 'osteoclaste', x: front - 4, y: (k - 1) * 8, w: 11, h: 6.5, d: 7 }))
    c.data = { k }; c.extra.lobes = 3
    ocl.push(c)
  }
  // le rayon du tunnel, selon la distance derrière le front
  const rayon = (x: number) => {
    const d = front - x
    if (d < 0) return 0
    if (d < ZR) return RT * Math.sqrt(d / ZR)
    if (d < ZR + ZI) return RT
    return lerp(RT, RC, smooth(ZR + ZI, ZR + ZI + ZF, d))
  }
  const placesOb = new Set<string>()

  const reset = () => {
    for (let i = cells.length - 1; i >= 0; i--) if (!cells[i].data.fixed && cells[i].type !== 'osteoclaste') cells.splice(i, 1)
    precs.length = 0; placesOb.clear(); particles.length = 0
    front = X0; made.cycles++
  }

  function step(dt: number) {
    t += dt
    front += V * dt
    if (front - ZR - ZI - ZF * 0.9 > X1) reset()
    // ostéoclastes : collés au fond du cône, ils dissolvent l'os (calcium, fragments de collagène)
    ocl.forEach((c, k) => {
      const y = (k - 1) * 7
      const d = Math.max(0.5, ZR * (y / RT) ** 2)
      c.x = front - d - 3; c.y = y; c.rot = Math.atan2(-y, RT) * 0.6
      if (R() < dt * 3) particles.push({ x: c.x + 5, y: c.y + (R() - 0.5) * 4, z: 1, r: 0.5, color: R() < 0.6 ? '#F4F1E8' : '#C7A36B', vx: -3 - R() * 3, vy: (R() - 0.5) * 3, life: 3 })
    })
    // précurseurs d'ostéoclastes : ils arrivent par le vaisseau et rejoignent le front
    if (R() < dt * 0.35 && precs.length < 3) {
      const p = add(makeCell({ type: 'preosteoclaste', x: front - ZR - ZI - 10, y: (R() - 0.5) * 3, w: 3.6, h: 3.6, d: 3.6 }))
      p.data = { age: 0 }; precs.push(p)
    }
    for (let i = precs.length - 1; i >= 0; i--) {
      const p = precs[i]
      p.data.age += dt
      p.x = lerp(p.x, front - 8, dt * 0.6); p.y = lerp(p.y, (i - 1) * 5, dt * 0.6)
      if (p.x > front - 10) { p.dying = Math.min(1, p.dying + dt * 0.8) } // fusion dans un ostéoclaste
      if (p.dying >= 1) { cells.splice(cells.indexOf(p), 1); precs.splice(i, 1) }
    }
    // ostéoblastes : ils apparaissent après la zone d'inversion, tous les 6 µm, sur chaque paroi
    for (let x = Math.ceil((front - ZR - ZI - 6) / 6) * 6; x > front - ZR - ZI - 30 && x > X0 - 40; x -= 6) {
      for (const s of [-1, 1]) {
        const key = `${x}:${s}`
        if (placesOb.has(key)) continue
        placesOb.add(key)
        const c = add(makeCell({ type: 'osteoblaste', x: x + (R() - 0.5) * 1.5, y: s * (RT - 2), w: 5, h: 3.2, d: 4, rot: 0 }))
        c.data = { side: s, emmure: R() < 0.22 ? 0.25 + R() * 0.55 : -1, age: 0 }
        c.nucleus = 0.6; c.extra.nucX = 0
      }
    }
    for (const c of cells) {
      if (c.data.fixed || c.type === 'osteoclaste' || c.type === 'preosteoclaste') continue
      c.data.age += dt
      const r = rayon(c.x)
      const prog = smooth(ZR + ZI, ZR + ZI + ZF, front - c.x) // avancement de la formation à cet endroit
      if (c.type === 'osteoblaste') {
        c.y = c.data.side * (r - 1.6)
        // emmuré : la paroi l'a dépassé, il devient ostéocyte et garde sa place
        if (c.data.emmure > 0 && prog > c.data.emmure) {
          c.type = 'osteocyte'; c.w = 3.4; c.h = 1.7; c.d = 2; c.rot = 0; c.y = c.data.side * (r + 0.8); c.data.fixed = 0; c.data.lieu = c.y; c.nucleus = 0.75
          made.ostéocytes++
        } else if (prog > 0.96) { c.type = 'bordante'; c.h = 1.1; c.w = 6.5; c.nucleus = 0.35 }
      } else if (c.type === 'bordante') {
        c.y = c.data.side * (r - 0.6)
      }
      c.expr = exprOf(c, prog)
    }
    for (const c of fixes) c.expr = exprOf(c, 1)
    for (const c of ocl) c.expr = exprOf(c, 0)
    for (const p of precs) p.expr = exprOf(p, 0)
    moveParticles(particles, dt)

    // ---- le décor, redessiné à chaque pas : le tunnel, l'ostéoïde, le vaisseau, les canalicules
    links.length = 0
    for (let x = X0 - 40; x <= X1; x += 2.5) {
      const r = rayon(x)
      if (r > 0.2) links.push({ ax: x, ay: -r, bx: x, by: r, z: -0.5, r: 1.35, color: '#F6EEE6' }) // la cavité
      // l'ostéoïde : la matrice neuve, pas encore minéralisée (une dizaine de jours de retard)
      const d = front - x
      if (d > ZR + ZI && r > RC + 0.3) {
        const e = 2.2 * smooth(ZR + ZI, ZR + ZI + 10, d)
        for (const s of [-1, 1]) links.push({ ax: x, ay: s * r, bx: x, by: s * (r + e), z: -0.4, r: 1.35, color: '#F2DFAE' })
      }
      // lignes de lamelles déjà minéralisées, parallèles à la paroi
      if (d > ZR + ZI + 8) {
        for (let l = RT - 2.5; l > r + 2; l -= 3) for (const s of [-1, 1]) links.push({ ax: x, ay: s * l, bx: x + 2.5, by: s * l, z: -0.3, r: 0.18, color: '#D8C9A6' })
      }
    }
    // ligne cémentante : la limite de ce qui a été creusé
    links.push({ ax: front - ZR, ay: RT + 0.4, bx: X0 - 40, by: RT + 0.4, z: -0.3, r: 0.35, color: '#B89F72' })
    links.push({ ax: front - ZR, ay: -RT - 0.4, bx: X0 - 40, by: -RT - 0.4, z: -0.3, r: 0.35, color: '#B89F72' })
    // le capillaire qui suit le cône de forage
    links.push({ ax: front - ZR - 4, ay: 0, bx: X0 - 40, by: 0, z: 0.2, r: 1.2, color: '#C9574C' })
    // ostéons achevés : canal central, lamelles, ligne cémentante
    for (const o of OSTEONS) {
      for (const [rr, col, w] of [[4.3, '#C9574C', 1.4], [10.5, '#D8C9A6', 0.2], [15.5, '#D8C9A6', 0.2], [21, '#B89F72', 0.4]] as [number, string, number][]) {
        const n = rr < 5 ? 10 : 22
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2, b = ((k + 1) / n) * Math.PI * 2
          links.push({ ax: o.x + Math.cos(a) * rr, ay: o.y + Math.sin(a) * rr * 0.9, bx: o.x + Math.cos(b) * rr, by: o.y + Math.sin(b) * rr * 0.9, z: -0.3, r: w, color: col })
        }
      }
    }
    // canalicules : chaque ostéocyte touche ses voisins et la surface (moins de 6 µm ici, schéma)
    const osts = cells.filter((c) => c.type === 'osteocyte')
    for (let i = 0; i < osts.length && links.length < 880; i++) {
      for (let j = i + 1; j < osts.length; j++) {
        const a = osts[i], b = osts[j]
        const dd = Math.hypot(a.x - b.x, a.y - b.y)
        if (dd < 7.5) links.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, z: 0.3, r: 0.12, color: '#8A6A3E' })
      }
    }
  }

  const exprOf = (c: SimCell, prog: number): Record<string, number> => {
    switch (c.type) {
      case 'osteoclaste': return { CTSK: 1, ACP5: 1, CALCR: 0.8 }
      case 'preosteoclaste': return { CSF1R: 1, TNFRSF11A: 1 }
      case 'osteoblaste': return { RUNX2: 1, SP7: 0.9, COL1A1: 1 - 0.4 * prog, ALPL: 0.8, BGLAP: smooth(0.3, 0.8, prog) }
      case 'osteocyte': return { DMP1: 1, SOST: 0.9, TNFSF11: 0.7 }
      case 'bordante': return { RUNX2: 0.3 }
      default: return {}
    }
  }

  const NAMES: Record<string, string> = {
    osteoclaste: 'Ostéoclaste', preosteoclaste: 'Précurseur d’ostéoclaste', osteoblaste: 'Ostéoblaste', osteocyte: 'Ostéocyte', bordante: 'Cellule bordante',
  }

  step(0)
  return {
    key: 'os',
    title: 'Os cortical',
    clock: '1 s ≈ 4 h · le front avance d’environ 25 µm par jour',
    types: {
      osteoclaste: { label: 'Ostéoclaste', color: '#B0527A', desc: 'Géant à plusieurs noyaux, né de la fusion de cellules de la lignée des monocytes. Il scelle la surface, l’acidifie et digère le collagène (cathepsine K).', shape: 'sphere' },
      preosteoclaste: { label: 'Précurseur', color: '#C98BA8', desc: 'Arrive par le sang ; RANKL et M-CSF le font fusionner en ostéoclaste.', shape: 'sphere' },
      osteoblaste: { label: 'Ostéoblaste', color: '#E0A84A', desc: 'Dépose le collagène de type I (l’ostéoïde) puis aide à le minéraliser.', shape: 'box' },
      osteocyte: { label: 'Ostéocyte', color: '#A9814F', desc: 'Ancien ostéoblaste emmuré dans sa lacune ; ses prolongements dans les canalicules sentent les contraintes. Il commande le remodelage (RANKL, sclérostine).', shape: 'spindle' },
      bordante: { label: 'Cellule bordante', color: '#D8C49A', desc: 'Ostéoblaste au repos, aplati sur la surface de l’os.', shape: 'box' },
    },
    genes: [
      { key: 'CTSK', protein: 'Cathepsine K', color: '#B0527A', where: 'Ostéoclastes' },
      { key: 'ACP5', protein: 'Phosphatase acide (TRAP)', color: '#8E3A62', where: 'Ostéoclastes' },
      { key: 'TNFRSF11A', protein: 'RANK', color: '#C98BA8', where: 'Précurseurs d’ostéoclastes' },
      { key: 'RUNX2', protein: 'RUNX2', color: '#E0A84A', where: 'Lignée ostéoblastique' },
      { key: 'COL1A1', protein: 'Collagène de type I', color: '#D98A3C', where: 'Ostéoblastes qui déposent l’ostéoïde' },
      { key: 'BGLAP', protein: 'Ostéocalcine', color: '#C2883A', where: 'Ostéoblastes mûrs, minéralisation' },
      { key: 'DMP1', protein: 'DMP1', color: '#8A6A3E', where: 'Ostéocytes' },
      { key: 'SOST', protein: 'Sclérostine', color: '#5E7FA8', where: 'Ostéocytes : freine la formation' },
      { key: 'TNFSF11', protein: 'RANKL', color: '#3E8F7A', where: 'Ostéocytes surtout : déclenche la résorption' },
    ],
    cells,
    step,
    links,
    particles,
    particleLegend: [
      { color: '#F4F1E8', label: 'Calcium et phosphate libérés par la dissolution du minéral' },
      { color: '#C7A36B', label: 'Fragments de collagène digérés' },
    ],
    extras: ['lobes'],
    rects: [
      { x: 22, y: 0, w: 210, h: 120, z: -4, color: '#ECE0C4' },
    ],
    note: 'L’os se renouvelle sans cesse : des ostéoclastes creusent, des ostéoblastes rebouchent, au même endroit et dans cet ordre (couplage). Chez l’adulte, environ 9 millions d’ostéocytes sont remplacés chaque jour par ce remodelage ; on en compte environ 42 milliards dans le squelette.',
    view: { cx: 22, cy: 0, w: 170, h: 100 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.type === 'osteoclaste') return `${n} : creuse le tunnel, front à ${Math.round(front)} µm.`
      if (c.type === 'osteocyte') return c.data.fixed ? `${n} d’un ostéon achevé, relié à ses voisins par les canalicules.` : `${n} tout juste emmuré dans la paroi (${made.ostéocytes} depuis l’arrivée).`
      if (c.type === 'osteoblaste') return `${n} : dépose l’ostéoïde sur la paroi du tunnel.`
      return `${n}.`
    },
  }
}
