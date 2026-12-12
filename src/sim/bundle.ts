import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Un faisceau conducteur de tige de lis, en coupe longitudinale.
 *
 * En haut, près de l'apex, toutes les files sont du procambium : petites
 * cellules qui se divisent. En descendant (donc en vieillissant), chaque
 * file prend son destin :
 *  - protoxylème : anneaux de lignine tôt (VND7), puis la cellule meurt et
 *    se vide ; l'allongement qui continue écarte les anneaux ;
 *  - métaxylème : plus large, lignifié plus tard, mort aussi : le tuyau qui
 *    monte l'eau (bleu) ;
 *  - phloème : une cellule mère se divise en long, inégalement : un tube
 *    criblé (perd son noyau, cribles aux extrémités) et une cellule compagne
 *    (dense, SUC2) qui charge le sucre (or) dans le tube ;
 *  - fibres de sclérenchyme : gaine qui coiffe le faisceau.
 * Le faisceau de monocotylédone est « fermé » : pas de cambium, tout le
 * procambium se différencie. La tige ne s'épaissit donc pas d'année en année.
 *
 * Références : Britannica (faisceaux fermés des monocots) ; Kubo et al.
 * 2005 (VND6/VND7) ; Furuta et al. 2014 (énucléation du tube criblé, NAC45/86).
 */

interface File { key: string; x: number; w: number; ids: number[] }

const TOP = 96
const MERI = 76
const ELONG = 50
const H0 = 2.6

export function bundleModel(): SimModel {
  const R = rng(29)
  const cells: SimCell[] = []
  const particles: Particle[] = []
  const byId = new Map<number, SimCell>()
  const add = (c: SimCell) => { cells.push(c); byId.set(c.id, c); return c }

  const spec: [string, number, number][] = [
    ['fibre', -22, 3.2], ['fibre', -18.4, 3.2], ['phloeme', -13, 6], ['parenchyme', -7.4, 3.6],
    ['metaxyleme', -1.6, 6.8], ['protoxyleme', 4.6, 3.6], ['parenchyme', 9.2, 3.6], ['fibre', 13.4, 3.2],
  ]
  const files: File[] = spec.map(([key, x, w]) => ({ key, x, w, ids: [] }))
  const zoneH = (y: number) => (y > MERI ? H0 : lerp(14, H0, smooth(ELONG, MERI, y)))
  const m = (y: number) => 1 - (y - 0) / TOP     // 0 en haut (jeune), 1 en bas (âgé)

  for (const f of files) {
    let y = TOP
    while (y > -6) {
      const h = zoneH(y)
      const c = add(makeCell({ type: 'procambium', x: f.x, y: y - h / 2, w: f.w, h, d: 4 }))
      c.data = { file: files.indexOf(f) }
      c.nucleus = 0.8
      f.ids.push(c.id)
      y -= h + 0.3
    }
  }

  let t = 0

  const step = (dt: number) => {
    t += dt
    for (const f of files) {
      // 1. Croissance ; divisions en travers près de l'apex
      for (const id of f.ids) {
        const c = byId.get(id)!
        if (c.mitosis) continue
        const target = zoneH(c.y)
        if (c.h < target) c.h = Math.min(target, c.h + dt * 0.8)
        else if (c.y > MERI) c.h += dt * 0.5
        if (c.y > MERI && c.h > H0 * 2 && !c.data.mate) {
          startMitosis(c, Math.PI / 2, 1.6, (a, b) => {
            const i = f.ids.indexOf(a.id)
            f.ids.splice(i, 0, b.id)
            add(b)
          })
        }
        // la cellule mère du phloème se divise en long : tube criblé + compagne
        if (f.key === 'phloeme' && c.type === 'procambium' && m(c.y) > 0.28 && !c.data.split) {
          c.data.split = 1
          startMitosis(c, 0, 2, (a, b) => {
            a.type = 'tube'; b.type = 'compagne'
            a.data.mate = b.id; b.data = { ...b.data, partner: a.id }
            add(b)
          })
        }
      }
      // 2. Empilement depuis l'apex
      let y = TOP
      for (const id of f.ids) {
        const c = byId.get(id)!
        c.y = y - c.h / 2
        c.x = f.x
        if (c.type === 'tube' && c.data.mate) {
          c.w = 4.2; c.x = f.x - 0.9
          const p = byId.get(c.data.mate)
          if (p) { p.x = f.x + 2.3; p.w = 1.6; p.h = c.h * 0.96; p.y = c.y }
        } else if (!c.mitosis) c.w = f.w
        y -= c.h + 0.3
      }
      // 3. Différenciation selon la file et l'âge
      for (const id of f.ids) {
        const c = byId.get(id)!
        const a = m(c.y)
        if (f.key !== 'phloeme' && a > 0.22) c.type = f.key
        if (c.type === 'protoxyleme') {
          c.extra.lignin = smooth(0.22, 0.32, a)
          c.extra.hollow = smooth(0.34, 0.42, a)
          c.nucleus = 0.8 * (1 - c.extra.hollow)
        } else if (c.type === 'metaxyleme') {
          c.extra.lignin = smooth(0.48, 0.6, a)
          c.extra.hollow = smooth(0.6, 0.7, a)
          c.nucleus = 0.8 * (1 - c.extra.hollow)
        } else if (c.type === 'tube') {
          c.nucleus = 0.8 * (1 - smooth(0.38, 0.52, a))
          c.extra.sieve = smooth(0.45, 0.6, a)
        } else if (c.type === 'compagne') {
          c.nucleus = 0.7
        } else if (c.type === 'fibre') {
          c.extra.lignin = smooth(0.7, 0.85, a) * 0.5
          c.nucleus = 0.8 * (1 - smooth(0.82, 0.95, a))
        }
        c.expr = geneOf(c, a)
      }
      // 4. Ce qui dépasse le bas du cadre en sort
      while (f.ids.length && byId.get(f.ids[f.ids.length - 1])!.y < -8) {
        const c = byId.get(f.ids.pop()!)!
        c.dying = 1
        if (c.data.mate) { const p = byId.get(c.data.mate); if (p) p.dying = 1 }
      }
    }
    for (const c of cells) if (c.type === 'compagne') { c.nucleus = 0.7; c.expr = geneOf(c, m(c.y)) }
    // 5. Sèves : l'eau monte dans les vaisseaux morts, le sucre descend dans
    // les tubes criblés, chargé par les cellules compagnes
    for (const f of files) {
      if (f.key === 'metaxyleme' || f.key === 'protoxyleme') {
        if (R() < dt * (f.key === 'metaxyleme' ? 3.5 : 1.2)) particles.push({ x: f.x + (R() - 0.5) * 2, y: -6, z: 0.5, r: 0.55, color: '#5DA9E9', vx: 0, vy: 16, life: 3.4 })
      }
      if (f.key === 'phloeme' && R() < dt * 2.6) {
        const yy = 4 + R() * 40
        particles.push({ x: f.x + 2.3, y: yy, z: 1, r: 0.5, color: '#E1B43C', vx: -2.4, vy: 0, life: 0.5, kind: 'load' })
      }
    }
    for (const p of particles) {
      if (p.kind === 'load' && (p.life ?? 0) < 0.05) { p.kind = 'flow'; p.vx = 0; p.vy = -10; p.life = 3 }
      // l'eau ne passe que là où le vaisseau est vide
      if (p.color === '#5DA9E9' && p.y > TOP * 0.55) p.life = 0
    }
    moveParticles(particles, dt)
    while (particles.length > 300) particles.shift()
    for (const b of advanceMitoses(cells, dt)) byId.set(b.id, b)
    for (let i = cells.length - 1; i >= 0; i--) if (cells[i].dying >= 1) { byId.delete(cells[i].id); cells.splice(i, 1) }
  }

  const geneOf = (c: SimCell, a: number): Record<string, number> => {
    const div = c.mitosis ? 1 : 0
    switch (c.type) {
      case 'procambium': return { ATHB8: 1, CYCB1: div || 0.2 }
      case 'protoxyleme': return { VND7: 1 - smooth(0.3, 0.42, a), CESA4: smooth(0.2, 0.3, a) * (1 - smooth(0.36, 0.42, a)) }
      case 'metaxyleme': return { VND6: 1 - smooth(0.6, 0.7, a), CESA4: smooth(0.45, 0.55, a) * (1 - smooth(0.62, 0.7, a)) }
      case 'tube': return { APL: 1, NAC45: smooth(0.32, 0.4, a) * (1 - smooth(0.5, 0.6, a)) }
      case 'compagne': return { APL: 0.5, SUC2: smooth(0.3, 0.45, a) }
      case 'fibre': return { CESA4: smooth(0.6, 0.8, a) }
      case 'parenchyme': return {}
      default: return {}
    }
  }

  const NAMES: Record<string, string> = {
    procambium: 'Cellule de procambium', protoxyleme: 'Élément de protoxylème', metaxyleme: 'Élément de métaxylème',
    tube: 'Élément de tube criblé', compagne: 'Cellule compagne', fibre: 'Fibre de sclérenchyme', parenchyme: 'Parenchyme du faisceau',
  }

  return {
    key: 'xyleme',
    title: 'Faisceau conducteur',
    clock: '1 s ≈ 2 h · l’apex est en haut : on descend en vieillissant',
    plant: true,
    types: {
      procambium: { label: 'Procambium', color: '#B8D99A', desc: 'Petites cellules qui se divisent, toutes semblables (ATHB8).' },
      protoxyleme: { label: 'Protoxylème', color: '#B07A3E', desc: 'Premier vaisseau : anneaux de lignine, écartés par l’allongement.' },
      metaxyleme: { label: 'Métaxylème', color: '#8A5A2A', desc: 'Gros vaisseau, mort et vide : monte l’eau.' },
      tube: { label: 'Tube criblé', color: '#E3C25A', desc: 'Vivant mais sans noyau ; cribles aux bouts. Conduit le sucre.' },
      compagne: { label: 'Cellule compagne', color: '#D98B3C', desc: 'Sœur du tube criblé : garde le noyau, charge le sucre (SUC2).' },
      fibre: { label: 'Fibre', color: '#C9B98A', desc: 'Paroi épaisse : soutient et protège le faisceau.' },
      parenchyme: { label: 'Parenchyme', color: '#DDEBC8', desc: 'Reste vivant entre les conduits.' },
    },
    genes: [
      { key: 'ATHB8', protein: 'ATHB8', color: '#7AA03E', where: 'Procambium' },
      { key: 'VND7', protein: 'VND7', color: '#B07A3E', where: 'Protoxylème' },
      { key: 'VND6', protein: 'VND6', color: '#8A5A2A', where: 'Métaxylème' },
      { key: 'CESA4', protein: 'Cellulose synthase (paroi secondaire)', color: '#6E4A2A', where: 'Vaisseaux, fibres' },
      { key: 'APL', protein: 'ALTERED PHLOEM DEVELOPMENT', color: '#C9A13E', where: 'Phloème' },
      { key: 'NAC45', protein: 'NAC45/86 (énucléation)', color: '#C0457F', where: 'Tube criblé qui perd son noyau' },
      { key: 'SUC2', protein: 'SUC2 (transporteur de saccharose)', color: '#D98B3C', where: 'Cellule compagne' },
      { key: 'CYCB1', protein: 'Cycline B1', color: '#D4542A', where: 'Procambium qui se divise' },
    ],
    cells,
    step,
    particles,
    particleLegend: [{ color: '#5DA9E9', label: 'Sève brute (eau) : monte dans les vaisseaux morts' }, { color: '#E1B43C', label: 'Sucre : chargé par la compagne, descend dans le tube criblé' }],
    extras: ['lignin', 'sieve'],
    note: 'Toutes les files partent du même procambium. Le xylème devient utile en mourant ; le tube criblé reste vivant mais sans noyau, et dépend de sa cellule compagne, sa sœur. Faisceau fermé : pas de cambium chez le lis.',
    view: { cx: -4, cy: 45, w: 52, h: 106 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return c.type === 'procambium' && c.data.split ? `${n} : division inégale, en long — un tube criblé et sa compagne.` : `${n} en division.`
      if (c.type === 'metaxyleme' || c.type === 'protoxyleme') return `${n} : ${(c.extra.hollow ?? 0) > 0.5 ? 'mort et vide, il conduit l’eau' : 'se lignifie avant de mourir'}.`
      if (c.type === 'tube') return `${n} : ${c.nucleus < 0.2 ? 'noyau perdu, cribles ouverts' : 'en train de perdre son noyau'}.`
      return `${n}.`
    },
  }
}
