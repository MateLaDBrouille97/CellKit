import { advanceMitoses, lerp, makeCell, rng, smooth, startMitosis, type Link, type Particle, type SimCell, type SimModel } from '@/sim/engine'

/**
 * La substance blanche : presque pas de corps de neurones, seulement leurs
 * axones, gainés de myéline, en faisceaux. Entre les faisceaux, les
 * oligodendrocytes en files : chacun gaine des segments de plusieurs axones,
 * et laisse entre deux gaines un nœud de Ranvier où l'influx « saute ».
 *
 * La myéline n'est pas posée une fois pour toutes : quand une gaine est
 * perdue, la microglie nettoie les débris et des précurseurs (OPC, PDGFRA)
 * se divisent, se différencient et regainent l'axone, plus finement.
 * C'est ce qui échoue peu à peu dans la sclérose en plaques.
 */

export const BLANCHE = { W: 100, D: 40, H: 44 }
const X0 = -48, X1 = 48, NSEG = 10
const LSEG = (X1 - X0) / NSEG

interface Seg { x0: number; x1: number; m: number; owner: number; mince: number }
interface Axone { y: number; z: number; segs: Seg[]; r: number }

export function blancheModel(): SimModel {
  const R = rng(73)
  const cells: SimCell[] = []
  const links: Link[] = []
  const particles: Particle[] = []
  const add = (c: SimCell) => { cells.push(c); return c }

  // les axones, en deux faisceaux
  const axones: Axone[] = []
  for (const [yc, zc] of [[30, -8], [12, 8]]) {
    for (let k = 0; k < 8; k++) {
      axones.push({ y: yc + (R() - 0.5) * 12, z: zc + (R() - 0.5) * 20, r: 0.22 + R() * 0.12, segs: [] })
    }
  }
  for (const a of axones) for (let s = 0; s < NSEG; s++) a.segs.push({ x0: X0 + s * LSEG + 0.5, x1: X0 + (s + 1) * LSEG - 0.5, m: 1, owner: -1, mince: 0 })

  // les oligodendrocytes, en files entre les faisceaux ; chacun prend un segment sur trois axones
  for (let k = 0; k < 9; k++) {
    const x = X0 + 6 + k * 10.5, y = 21 + (R() - 0.5) * 4, z = (R() - 0.5) * 16
    const o = add(makeCell({ type: 'oligo', x, y, z, w: 3, h: 3, d: 3 }))
    o.data = { fixed: 1, cibles: 0 }
    const s = Math.min(NSEG - 1, Math.floor((x - X0) / LSEG))
    const choix = [...axones.keys()].sort(() => R() - 0.5).slice(0, 3)
    choix.forEach((ai, j) => { axones[ai].segs[s].owner = o.id; o.data['a' + j] = ai; o.data['s' + j] = s })
    o.data.n = 3
  }
  // les segments sans propriétaire dessiné appartiennent à des oligodendrocytes hors champ
  for (const [x, y, z] of [[-30, 22, 12], [26, 20, -12]]) {
    const c = add(makeCell({ type: 'opc', x, y, z, w: 3.4, h: 3.4, d: 3.4 }))
    c.data = { hx: x, hy: y, hz: z, horloge: R() * 4 }; c.extra.process = 1
  }
  for (const [x, y, z] of [[-14, 40, -14], [14, 3, 14], [38, 40, 10]]) {
    const c = add(makeCell({ type: 'astrocyte', x, y, z, w: 3.2, h: 3.2, d: 3.2 }))
    c.data = { fixed: 1 }; c.extra.process = 1
  }
  const micro = add(makeCell({ type: 'microglie', x: 0, y: 36, z: 0, w: 3, h: 2.4, d: 2.8 }))
  micro.data = { hx: 0, hy: 36, hz: 0, ph: 1 }; micro.extra.process = 1; micro.extra.crawl = 1

  // la lésion en cours : un segment perdu, que les précurseurs viennent réparer
  const lesion = { a: 3, s: 5 }
  axones[lesion.a].segs[lesion.s].m = 0
  axones[lesion.a].segs[lesion.s].owner = -2
  let t = 0
  let attenteNouvelle = -1

  // l'influx de chaque axone : on avance la particule nous-mêmes, vite sous la myéline, lentement à nu
  const etincelles: { p: Particle; a: Axone }[] = []
  const vitesse = (a: Axone, x: number) => {
    const s = a.segs[Math.min(NSEG - 1, Math.max(0, Math.floor((x - X0) / LSEG)))]
    return lerp(9, 70, Math.min(1, s.m))
  }

  const step = (dt: number) => {
    t += dt
    for (const c of cells) c.extra.flash = Math.max(0, (c.extra.flash ?? 0) - dt * 3)
    if (R() < dt * 1.6) {
      const a = axones[Math.floor(R() * axones.length)]
      const p: Particle = { x: X0, y: a.y, z: a.z, r: 0.55, color: '#F2C230' }
      particles.push(p); etincelles.push({ p, a })
    }
    for (let i = etincelles.length - 1; i >= 0; i--) {
      const e = etincelles[i]
      e.p.x += vitesse(e.a, e.p.x) * dt
      if (e.p.x > X1) { particles.splice(particles.indexOf(e.p), 1); etincelles.splice(i, 1) }
    }

    // les précurseurs se divisent ; une fille part gainer le segment nu
    const nu = axones[lesion.a].segs[lesion.s]
    for (const c of [...cells]) {
      if (c.mitosis) continue
      if (c.type === 'opc') {
        c.data.horloge += dt
        c.x = c.data.hx + Math.sin(t * 0.2 + c.id) * 1.5; c.y = c.data.hy + Math.cos(t * 0.17 + c.id) * 1.5; c.z = c.data.hz
        if (c.data.horloge > 9 && nu.owner === -2) {
          c.data.horloge = -R() * 4
          nu.owner = -3
          startMitosis(c, R() * Math.PI, 2.5, (a, b) => {
            a.type = 'opc'; a.w = a.h = 3.4
            b.type = 'premyel'; b.w = b.h = b.d = 3
            b.data = { ...b.data, age: 0, sx: b.x, sy: b.y, sz: b.z }
            nu.owner = b.id
            cells.push(b)
          })
        }
      } else if (c.type === 'premyel' || c.type === 'oligo' && c.data.repare) {
        c.data.age += dt
        const cible = { x: (nu.x0 + nu.x1) / 2, y: axones[lesion.a].y + 3.2, z: axones[lesion.a].z }
        const go = smooth(0, 5, c.data.age)
        c.x = lerp(c.data.sx, cible.x, go); c.y = lerp(c.data.sy, cible.y, go); c.z = lerp(c.data.sz, cible.z, go)
        if (c.type === 'premyel' && c.data.age > 5) { c.type = 'oligo'; c.data.repare = 1; c.data.n = 1; c.data.a0 = lesion.a; c.data.s0 = lesion.s }
        if (c.type === 'oligo') {
          nu.m = Math.min(1, nu.m + dt / 7); nu.mince = 1
          if (nu.m >= 1 && attenteNouvelle < 0) attenteNouvelle = 8
        }
      }
    }
    // la lésion suivante : une autre gaine est perdue ailleurs ; la microglie vient nettoyer
    if (attenteNouvelle > 0) {
      attenteNouvelle -= dt
      if (attenteNouvelle <= 0) {
        attenteNouvelle = -1
        for (const c of cells) if (c.type === 'oligo' && c.data.repare) c.data.repare = 0
        lesion.a = (lesion.a + 5) % axones.length; lesion.s = (lesion.s + 3) % NSEG
        const s = axones[lesion.a].segs[lesion.s]
        s.m = 0; s.owner = -2; s.mince = 0
      }
    }
    const cibleM = { x: (nu.x0 + nu.x1) / 2, y: axones[lesion.a].y - 3, z: axones[lesion.a].z }
    const k = 1 - Math.exp(-dt * 0.5)
    micro.data.hx += (cibleM.x - micro.data.hx) * k; micro.data.hy += (cibleM.y - micro.data.hy) * k; micro.data.hz += (cibleM.z - micro.data.hz) * k
    micro.x = micro.data.hx + Math.sin(t * 0.7) * 1.2; micro.y = micro.data.hy + Math.cos(t * 0.6) * 1; micro.z = micro.data.hz
    advanceMitoses(cells, dt)

    // dessin : axones, gaines (plus fines après réparation), prolongements des oligodendrocytes
    links.length = 0
    for (const a of axones) {
      links.push({ ax: X0 - 2, ay: a.y, bx: X1 + 2, by: a.y, z: a.z, r: a.r, color: '#9C8FC2' })
      for (const s of a.segs) {
        if (s.m <= 0.02) continue
        links.push({ ax: s.x0, ay: a.y, bx: lerp(s.x0, s.x1, smooth(0, 0.7, s.m)), by: a.y, z: a.z, r: a.r + (s.mince ? 0.55 : 1.05) * s.m, color: '#F4F1E6' })
      }
    }
    for (const c of cells) {
      if (c.type !== 'oligo') continue
      for (let j = 0; j < (c.data.n ?? 0); j++) {
        const a = axones[c.data['a' + j]], s = a?.segs[c.data['s' + j]]
        if (!s) continue
        links.push({ ax: c.x, ay: c.y, bx: (s.x0 + s.x1) / 2, by: a.y, z: c.z, bz: a.z, r: 0.22, color: '#E2D7A8' })
      }
    }
    for (const c of cells) c.expr = geneOf(c)
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    switch (c.type) {
      case 'oligo': return { OLIG2: 1, MBP: 1, PLP1: 1 }
      case 'premyel': return { OLIG2: 1, PDGFRA: 1 - smooth(0, 4, c.data.age ?? 0), MBP: smooth(2, 5, c.data.age ?? 0) * 0.5 }
      case 'opc': return { OLIG2: 1, PDGFRA: 1, MKI67: c.mitosis ? 1 : 0 }
      case 'astrocyte': return { GFAP: 1 }
      case 'microglie': return { AIF1: 1 }
      default: return {}
    }
  }

  const NOMS: Record<string, string> = { oligo: 'Oligodendrocyte', premyel: 'Oligodendrocyte en formation', opc: 'Précurseur d’oligodendrocyte', astrocyte: 'Astrocyte fibreux', microglie: 'Microglie' }

  return {
    key: 'blanche',
    title: 'Substance blanche',
    clock: 'influx ralenti ~100 000 fois · 1 s ≈ quelques jours pour la réparation',
    types: {
      oligo: { label: 'Oligodendrocyte', color: '#E2D7A8', desc: 'En files entre les axones ; chacun gaine des segments de plusieurs axones.', shape: 'sphere' },
      premyel: { label: 'En formation', color: '#9EC9D8', desc: 'Fille d’un précurseur, partie regainer un axone nu.', shape: 'sphere' },
      opc: { label: 'Précurseur (OPC)', color: '#3E9CB5', desc: 'PDGFRA : se divise quand une gaine manque.', shape: 'sphere' },
      astrocyte: { label: 'Astrocyte fibreux', color: '#5E9E6B', desc: 'Longs prolongements entre les faisceaux ; touche les nœuds de Ranvier.', shape: 'sphere' },
      microglie: { label: 'Microglie', color: '#C0457F', desc: 'Accourt là où une gaine est perdue et nettoie les débris de myéline.', shape: 'spindle' },
    },
    genes: [
      { key: 'MBP', protein: 'Protéine basique de la myéline', color: '#B8962E', where: 'Oligodendrocytes (et leurs gaines)' },
      { key: 'OLIG2', protein: 'OLIG2', color: '#6A8FC8', where: 'Toute la lignée oligodendrocytaire' },
      { key: 'PDGFRA', protein: 'Récepteur PDGF-α', color: '#3E9CB5', where: 'Précurseurs' },
      { key: 'GFAP', protein: 'GFAP', color: '#4E9A64', where: 'Astrocytes' },
      { key: 'AIF1', protein: 'IBA1', color: '#C0457F', where: 'Microglie' },
      { key: 'MKI67', protein: 'Ki-67', color: '#D4542A', where: 'Précurseurs en division' },
    ],
    cells,
    step,
    links,
    particles,
    particleLegend: [{ color: '#F2C230', label: 'Influx : rapide sous la myéline, lent sur un segment nu' }, { color: '#F4F1E6', label: 'Gaine de myéline (plus fine après réparation)' }],
    extras: ['process'],
    rects: [],
    note: 'Regarde l’influx ralentir sur le segment nu. Les précurseurs le regainent, mais plus finement : c’est la remyélinisation. Dans la sclérose en plaques, elle finit par échouer.',
    view: { cx: 0, cy: 21, w: 140, h: 76 },
    describe: (c) => {
      const n = NOMS[c.type] ?? c.type
      if (c.mitosis) return `${n} en division : une fille part regainer l’axone nu.`
      if (c.type === 'oligo') return c.data.repare ? `${n} : regaine le segment perdu, plus finement.` : `${n} : gaine ${c.data.n} segments, sur ${c.data.n} axones différents.`
      return `${n}.`
    },
  }
}
