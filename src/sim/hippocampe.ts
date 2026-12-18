import { advanceMitoses, makeCell, moveParticles, rng, startMitosis, type Link, type Particle, type SimCell, type SimModel } from '@/sim/engine'
import { CatmullRomCurve3, Vector3 } from 'three'

/**
 * L'hippocampe en coupe transversale, comme la tranche qu'on pose sous le
 * microscope : la corne d'Ammon (CA1 → CA3), en C, s'emboîte dans le gyrus
 * denté, en V. Ce n'est pas du néocortex : trois couches seulement.
 *
 * Le circuit trisynaptique : le cortex entorhinal envoie la voie perforante
 * aux grains du gyrus denté ; leurs axones (fibres moussues) gagnent CA3 ;
 * les collatérales de Schaffer de CA3 gagnent CA1, qui sort par le subiculum.
 *
 * La zone sous-granulaire du gyrus denté abrite des cellules souches chez le
 * rongeur. Chez l'humain adulte, c'est débattu : des jeunes neurones
 * indétectables après l'enfance pour Sorrells et al. 2018
 * (doi:10.1038/nature25975), présents jusqu'au grand âge pour Moreno-Jiménez
 * et al. 2021 (doi:10.1523/JNEUROSCI.0675-20.2020), selon la façon dont les
 * tissus sont préparés ; le séquençage cellule unique n'a pas tranché
 * (Tosoni et al. 2023, doi:10.1016/j.neuron.2023.03.010).
 */

export const HIPPO = { W: 110, D: 16, Y0: 66, BAS: 0 }
/** La couche des pyramidaux, du subiculum à l'extrémité de CA3, dans le hile. */
export const COURBE_CA = new CatmullRomCurve3([
  [-50, 26], [-36, 44], [-14, 55], [10, 54], [32, 46], [44, 34], [38, 25], [24, 21],
].map(([x, y]) => new Vector3(x, y, 0)))
/** La couche des grains, en V autour du hile ; son ouverture regarde CA3. */
export const COURBE_GD = new CatmullRomCurve3([
  [30, 33], [14, 35], [1, 28], [1, 15], [15, 9], [33, 13],
].map(([x, y]) => new Vector3(x, y, 0)))
/** Où commencent CA1, CA2 et CA3 le long de la corne (u de 0 à 1). */
export const U_CA = { sub: 0, ca1: 0.1, ca2: 0.5, ca3: 0.6 }
/** Le centre du hile, à l'intérieur du V. */
export const HILE = new Vector3(16, 22, 0)

export function hippocampeModel(): SimModel {
  const R = rng(57)
  const cells: SimCell[] = []
  const links: Link[] = []
  const particles: Particle[] = []
  const add = (c: SimCell) => { cells.push(c); return c }

  // pyramidaux le long de la corne : CA1 puis CA3 (CA2, étroite, entre les deux)
  for (let k = 0; k < 13; k++) {
    const u = 0.1 + k * 0.066
    const p = COURBE_CA.getPointAt(u)
    const type = u < U_CA.ca2 ? 'ca1' : 'ca3'
    const c = add(makeCell({ type, x: p.x, y: p.y, z: (R() - 0.5) * 8, w: 2.6, h: 3.2, d: 2.6 }))
    const tg = COURBE_CA.getTangentAt(u)
    c.data = { fixed: 1, u, v: R(), angle: Math.atan2(tg.y, tg.x) }
  }
  // grains le long du V
  for (let k = 0; k < 14; k++) {
    const u = 0.03 + k * 0.072
    const p = COURBE_GD.getPointAt(u)
    const c = add(makeCell({ type: 'grain', x: p.x, y: p.y, z: (R() - 0.5) * 8, w: 1.9, h: 1.9, d: 1.9 }))
    c.data = { fixed: 1, u, v: R() }
  }
  // la zone sous-granulaire : le bord du V tourné vers le hile
  const versHile = (u: number, d: number) => {
    const p = COURBE_GD.getPointAt(u)
    return p.clone().add(HILE.clone().sub(p).normalize().multiplyScalar(d))
  }
  for (const u of [0.35, 0.62]) {
    const p = versHile(u, 3.2)
    const c = add(makeCell({ type: 'souche', x: p.x, y: p.y, z: (R() - 0.5) * 6, w: 2, h: 2.6, d: 2 }))
    c.data = { u, horloge: R() * 8 }
    c.extra.process = 1
  }
  for (const [x, y, z] of [[-24, 46, 4], [22, 46, -4], [10, 27, 3]]) {
    const c = add(makeCell({ type: 'panier', x, y, z, w: 2.4, h: 2.4, d: 2.4 }))
    c.data = { fixed: 1 }; c.extra.process = 1
  }
  for (const [x, y, z] of [[-30, 32, -4], [0, 44, 5], [36, 18, -3]]) {
    const c = add(makeCell({ type: 'astrocyte', x, y, z, w: 2.8, h: 2.8, d: 2.8 }))
    c.data = { fixed: 1 }; c.extra.process = 1
  }
  {
    const m = add(makeCell({ type: 'microglie', x: -10, y: 38, z: 3, w: 3, h: 2.4, d: 2.8 }))
    m.data = { hx: -10, hy: 38, hz: 3, ph: 1 }; m.extra.process = 1; m.extra.crawl = 1
  }

  // les fibres, fixes : moussues (grain → CA3), Schaffer (CA3 → CA1)
  const ca3 = cells.filter((c) => c.type === 'ca3'), ca1 = cells.filter((c) => c.type === 'ca1')
  const grains = () => cells.filter((c) => c.type === 'grain')
  grains().forEach((g, i) => {
    const cible = ca3[i % ca3.length]
    links.push({ ax: g.x, ay: g.y, bx: cible.x, by: cible.y, z: g.z, bz: cible.z, r: 0.18, color: '#7FA36A' })
  })
  ca3.forEach((a, i) => {
    for (const k of [i * 2, i * 2 + 3]) {
      const b = ca1[k % ca1.length]
      links.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, z: a.z, bz: b.z, r: 0.16, color: '#B39BD8' })
    }
  })
  const fixes = links.length

  let t = 0
  const plusTard: { t: number; f: () => void }[] = []
  const tir = (a: SimCell, b: SimCell, couleur: string, vitesse = 26) => {
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), life = d / vitesse
    particles.push({ x: a.x, y: a.y, z: a.z, r: 0.5, color: couleur, vx: (b.x - a.x) / life, vy: (b.y - a.y) / life, vz: (b.z - a.z) / life, life })
    return life
  }

  const step = (dt: number) => {
    t += dt
    for (let i = plusTard.length - 1; i >= 0; i--) { plusTard[i].t -= dt; if (plusTard[i].t <= 0) { plusTard[i].f(); plusTard.splice(i, 1) } }
    for (const c of cells) c.extra.flash = Math.max(0, (c.extra.flash ?? 0) - dt * 3)
    // une salve traverse le circuit : grain → CA3 → CA1
    for (const g of grains()) {
      g.data.v = (g.data.v ?? 0) + dt * 0.1 * (0.5 + R())
      if (g.data.v < 1) continue
      g.data.v = 0; g.extra.flash = 1
      const a = ca3[Math.floor(R() * ca3.length)]
      plusTard.push({ t: tir(g, a, '#F2C230'), f: () => {
        a.extra.flash = 1
        const b = ca1[Math.floor(R() * ca1.length)]
        plusTard.push({ t: tir(a, b, '#F2C230'), f: () => { b.extra.flash = 1 } })
      } })
    }
    // la niche sous-granulaire : rarement, une division ; une fille reste souche, l'autre devient un jeune neurone
    for (const c of [...cells]) {
      if (c.mitosis) continue
      if (c.type === 'souche') {
        c.data.horloge += dt
        if (c.data.horloge > 14) {
          c.data.horloge = -R() * 6
          startMitosis(c, R() * Math.PI, 2.5, (a, b) => {
            a.type = 'souche'; a.w = 2; a.h = 2.6
            b.type = 'jeune'; b.w = b.h = b.d = 1.8; b.data = { ...b.data, age: 0, sx: b.x, sy: b.y, u: c.data.u + (R() - 0.5) * 0.08 }
            cells.push(b)
          })
        }
      } else if (c.type === 'jeune') {
        c.data.age += dt
        // il gagne la couche des grains, puis en devient un
        const cible = COURBE_GD.getPointAt(Math.min(0.98, Math.max(0.02, c.data.u)))
        const f = Math.min(1, c.data.age / 8)
        c.x = c.data.sx + (cible.x - c.data.sx) * f; c.y = c.data.sy + (cible.y - c.data.sy) * f
        if (c.data.age > 12) {
          c.type = 'grain'; c.w = c.h = c.d = 1.9; c.data = { fixed: 1, u: c.data.u, v: 0 }
          // on garde la couche lisible : le plus ancien grain du même endroit s'efface (le modèle ne compte pas les morts)
          const voisins = grains().filter((g) => g !== c && Math.abs(g.data.u - c.data.u) < 0.06)
          if (voisins.length) voisins[0].dying = 0.01
        }
      }
      if (c.dying > 0) c.dying = Math.min(1, c.dying + dt * 0.4)
    }
    for (let i = cells.length - 1; i >= 0; i--) if (cells[i].dying >= 1) cells.splice(i, 1)
    advanceMitoses(cells, dt)
    const m = cells.find((c) => c.type === 'microglie')
    if (m) { m.x = m.data.hx + Math.sin(t * 0.13) * 5; m.y = m.data.hy + Math.cos(t * 0.11) * 3 }
    // la fibre moussue suit chaque grain, même nouveau
    links.length = fixes
    moveParticles(particles, dt)
    for (const c of cells) c.expr = geneOf(c)
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    switch (c.type) {
      case 'ca1': case 'ca3': return { RBFOX3: 1, SLC17A7: 1 }
      case 'grain': return { RBFOX3: 1, PROX1: 1 }
      case 'souche': return { SOX2: 1, GFAP: 1, MKI67: c.mitosis ? 1 : 0 }
      case 'jeune': return { DCX: 1, PROX1: Math.min(1, (c.data.age ?? 0) / 8) }
      case 'panier': return { RBFOX3: 1, GAD1: 1 }
      case 'astrocyte': return { GFAP: 1 }
      case 'microglie': return { AIF1: 1 }
      default: return {}
    }
  }

  const NOMS: Record<string, string> = {
    ca1: 'Pyramidal de CA1', ca3: 'Pyramidal de CA3', grain: 'Grain du gyrus denté', souche: 'Cellule souche (zone sous-granulaire)',
    jeune: 'Jeune neurone', panier: 'Interneurone en panier', astrocyte: 'Astrocyte', microglie: 'Microglie',
  }

  return {
    key: 'hippocampe',
    title: 'Hippocampe',
    clock: 'influx ralenti ~10 000 fois · 1 s ≈ quelques jours pour la niche',
    types: {
      ca1: { label: 'Pyramidal CA1', color: '#8C6BD9', desc: 'Reçoit CA3 par les collatérales de Schaffer ; sort vers le subiculum.', shape: 'cone' },
      ca3: { label: 'Pyramidal CA3', color: '#B57BD0', desc: 'Reçoit les fibres moussues des grains ; ses axones se recontactent entre eux.', shape: 'cone' },
      grain: { label: 'Grain', color: '#7FA36A', desc: 'Petit neurone du gyrus denté (PROX1) ; reçoit la voie perforante.', shape: 'sphere' },
      souche: { label: 'Cellule souche', color: '#3E9CB5', desc: 'SOX2, GFAP : la niche sous-granulaire. Active chez le rongeur ; chez l’humain adulte, débattu.', shape: 'sphere' },
      jeune: { label: 'Jeune neurone', color: '#9EC9D8', desc: 'DCX : migre de quelques micromètres dans la couche des grains.', shape: 'sphere' },
      panier: { label: 'Panier', color: '#D8875E', desc: 'Interneurone inhibiteur : cadence les pyramidaux.', shape: 'sphere' },
      astrocyte: { label: 'Astrocyte', color: '#5E9E6B', desc: 'Recycle le glutamate, nourrit les neurones.', shape: 'sphere' },
      microglie: { label: 'Microglie', color: '#C0457F', desc: 'Macrophage résident : palpe en permanence.', shape: 'spindle' },
    },
    genes: [
      { key: 'RBFOX3', protein: 'NeuN', color: '#8C6BD9', where: 'Neurones mûrs' },
      { key: 'PROX1', protein: 'PROX1', color: '#7FA36A', where: 'Grains du gyrus denté' },
      { key: 'DCX', protein: 'Doublecortine', color: '#3FA0C8', where: 'Jeunes neurones' },
      { key: 'SOX2', protein: 'SOX2', color: '#3E9CB5', where: 'Cellules souches' },
      { key: 'GFAP', protein: 'GFAP', color: '#4E9A64', where: 'Astrocytes et cellules souches' },
      { key: 'MKI67', protein: 'Ki-67', color: '#D4542A', where: 'Cellules en division' },
    ],
    cells,
    step,
    links,
    particles,
    particleLegend: [{ color: '#F2C230', label: 'Influx : grain → CA3 → CA1' }],
    extras: ['process'],
    rects: [],
    note: 'Le circuit va dans un seul sens : cortex entorhinal → gyrus denté → CA3 → CA1 → subiculum. La naissance de nouveaux grains chez l’humain adulte reste débattue : elle dépend de la façon dont les cerveaux donnés sont préparés.',
    view: { cx: 0, cy: 31, w: 150, h: 92 },
    describe: (c) => {
      const n = NOMS[c.type] ?? c.type
      if (c.mitosis) return `${n} en division : une fille reste souche, l’autre deviendra un grain.`
      if (c.type === 'souche') return `${n} : chez l’humain adulte, son activité reste débattue.`
      return `${n}.`
    },
  }
}
