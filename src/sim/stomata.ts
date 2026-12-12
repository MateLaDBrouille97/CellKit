import {
  advanceMitoses, lerp, makeCell, rng, smooth, startMitosis,
  type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * L'épiderme de la feuille de lis, vu de dessus, de la base vers la pointe.
 *
 * Une feuille de monocotylédone pousse par sa base : les cellules jeunes sont
 * en bas (à gauche ici), les plus vieilles vers la pointe. L'épiderme est fait
 * de files parallèles ; dans certaines files, une cellule fait une division
 * ASYMÉTRIQUE (SPEECHLESS) : la petite fille, côté pointe, est la cellule mère
 * de stomate (MUTE). Elle se divise une seule fois, en long, et donne deux
 * cellules de garde (FAMA) qui s'écartent pour ouvrir l'ostiole. Le reste de
 * la file devient cellules de revêtement qui s'allongent.
 *
 * Chez le lis (stomates anomocytiques), pas de cellules annexes recrutées,
 * à la différence des graminées ; et pas de divisions d'amplification en
 * spirale, à la différence d'Arabidopsis.
 * Références : Raissig et al. 2016 / 2017 (lignée stomatique des monocots :
 * SPCH, MUTE, FAMA) ; Lilium, feuilles hypostomatiques à stomates en files.
 */

const FILES = 9
const FH = 4.6
const X0 = -66
const MERI = -36
const SPEC = [-36, -18]
const XEND = 72

interface File { y: number; stomatal: boolean; ids: number[] }

export function stomataModel(): SimModel {
  const R = rng(3)
  const cells: SimCell[] = []
  const byId = new Map<number, SimCell>()
  const add = (c: SimCell) => { cells.push(c); byId.set(c.id, c); return c }
  const files: File[] = Array.from({ length: FILES }, (_, k) => ({ y: (k - (FILES - 1) / 2) * FH, stomatal: k % 3 === 1, ids: [] }))

  // remplissage : des cellules de méristème jusqu'aux cellules allongées
  for (const f of files) {
    let x = X0
    while (x < XEND) {
      const w = x < MERI ? 2.4 + R() * 1.6 : lerp(3, 13, smooth(MERI, 10, x))
      const c = add(makeCell({ type: x < MERI ? 'protoderme' : 'revetement', x: x + w / 2, y: f.y, w, h: FH - 0.4, d: 3 }))
      c.data = { done: x > SPEC[0] ? 1 : 0 }
      c.nucleus = 0.75
      f.ids.push(c.id)
      x += w + 0.25
    }
  }

  let t = 0
  let stomates = 0

  const step = (dt: number) => {
    t += dt
    for (const f of files) {
      // 1. Croissance et divisions
      for (const id of f.ids) {
        const c = byId.get(id)!
        if (c.mitosis || c.data.partner) continue
        c.data.age = (c.data.age ?? 0) + dt
        const x = c.x
        if (c.type === 'protoderme') {
          c.w += dt * 0.32
          if (x < MERI && c.w > 4.8) {
            startMitosis(c, 0, 1.6, (a, b) => {
              a.type = b.type = 'protoderme'
              const i = f.ids.indexOf(a.id)
              f.ids.splice(i + 1, 0, b.id)
              add(b)
            })
          } else if (x >= MERI) {
            c.type = 'revetement'
            // division asymétrique dans une file à stomates, une cellule sur deux
            if (f.stomatal && !c.data.done && R() < 0.6) {
              c.type = 'precurseur'
              c.data.done = 1
            } else c.data.done = 1
          }
        } else if (c.type === 'precurseur' && c.data.age > 1.5 && !c.data.asym) {
          c.data.asym = 1
          startMitosis(c, 0, 2.2, (a, b) => {
            const tot = a.w + b.w
            a.w = tot * 0.7; b.w = tot * 0.3
            a.type = 'revetement'
            b.type = 'gmc'; b.data = { age: 0 }
            const i = f.ids.indexOf(a.id)
            f.ids.splice(i + 1, 0, b.id)
            add(b)
          })
        } else if (c.type === 'gmc') {
          c.w = Math.min(4.6, c.w + dt * 0.4)
          if (c.data.age > 4) {
            startMitosis(c, Math.PI / 2, 2.4, (a, b) => {
              a.type = b.type = 'garde'
              a.data = { age: 0, side: -1 }; b.data = { age: 0, side: 1, partner: a.id }
              a.data.mate = b.id
              stomates++
              add(b)
            })
          }
        } else if (c.type === 'revetement') {
          const target = lerp(3, 14, smooth(MERI, 20, x))
          if (c.w < target) c.w = Math.min(target, c.w + dt * 0.9)
        } else if (c.type === 'garde') {
          c.w = Math.min(6.2, c.w + dt * 0.3)
        }
      }
      // 2. Mise en file : chaque cellule pousse les suivantes vers la pointe
      let x = X0
      for (const id of f.ids) {
        const c = byId.get(id)!
        c.x = x + c.w / 2
        c.y = f.y
        if (c.type === 'garde') {
          c.h = FH * 0.42
          c.y = f.y - FH * 0.22
          const m = byId.get(c.data.mate)
          if (m) {
            m.x = c.x; m.w = c.w; m.h = c.h; m.y = f.y + FH * 0.22
            const open = smooth(0, 4, c.data.age) * (0.55 + 0.45 * Math.sin(t * 0.6 + c.id))
            c.extra.pore = 1; m.extra.pore = -1
            c.extra.open = m.extra.open = open
            c.y -= open * 0.5; m.y += open * 0.5
          }
        } else if (!c.mitosis) c.h = FH - 0.4
        x += c.w + 0.25
      }
      // 3. Ce qui passe la pointe sort du cadre
      while (f.ids.length && byId.get(f.ids[f.ids.length - 1])!.x > XEND) {
        const c = byId.get(f.ids.pop()!)!
        c.dying = 1
        if (c.type === 'garde' && c.data.mate) { const m = byId.get(c.data.mate); if (m) m.dying = 1 }
      }
    }
    for (const c of cells) c.expr = geneOf(c)
    for (const b of advanceMitoses(cells, dt)) byId.set(b.id, b)
    for (let i = cells.length - 1; i >= 0; i--) if (cells[i].dying >= 1) { byId.delete(cells[i].id); cells.splice(i, 1) }
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    const g = c.data.age ?? 0
    switch (c.type) {
      case 'protoderme': return { ATML1: 1, CYCB1: c.mitosis ? 1 : 0.3 }
      case 'precurseur': return { ATML1: 1, SPCH: 1 }
      case 'gmc': return { ATML1: 1, SPCH: 1 - smooth(0, 2, g), MUTE: smooth(0, 1.5, g) }
      case 'garde': return { ATML1: 1, MUTE: 1 - smooth(0, 2, g), FAMA: smooth(0, 1, g) * (1 - 0.5 * smooth(4, 8, g)), SLAC1: smooth(2, 6, g) }
      case 'revetement': return { ATML1: 1 }
      default: return {}
    }
  }

  const NAMES: Record<string, string> = {
    protoderme: 'Cellule de protoderme', precurseur: 'Précurseur de stomate', gmc: 'Cellule mère de stomate',
    garde: 'Cellule de garde', revetement: 'Cellule de revêtement',
  }

  return {
    key: 'stomates',
    title: 'Épiderme foliaire et stomates',
    clock: '1 s ≈ 1 h · la base de la feuille (à gauche) produit, la pointe (à droite) est la plus âgée',
    plant: true,
    types: {
      protoderme: { label: 'Protoderme', color: '#B8D99A', desc: 'Cellules jeunes de la base de la feuille, qui se divisent (ATML1 : identité épidermique).' },
      precurseur: { label: 'Précurseur', color: '#E3C25A', desc: 'SPEECHLESS allumé : va faire une division asymétrique.' },
      gmc: { label: 'Mère de stomate', color: '#E08A3C', desc: 'Petite fille de la division asymétrique (MUTE) : une seule division, en long.' },
      garde: { label: 'Cellule de garde', color: '#3E9C5A', desc: 'FAMA ; deux cellules en haricot qui s’écartent pour ouvrir l’ostiole.', shape: 'sphere' },
      revetement: { label: 'Revêtement', color: '#DDEBC8', desc: 'S’allonge, ne se divise plus : la majeure partie de l’épiderme.' },
    },
    genes: [
      { key: 'ATML1', protein: 'ATML1 (identité épidermique)', color: '#7AA03E', where: 'Tout l’épiderme' },
      { key: 'SPCH', protein: 'SPEECHLESS', color: '#C9A13E', where: 'Précurseurs' },
      { key: 'MUTE', protein: 'MUTE', color: '#E08A3C', where: 'Cellule mère de stomate' },
      { key: 'FAMA', protein: 'FAMA', color: '#2F8F5A', where: 'Jeunes cellules de garde' },
      { key: 'SLAC1', protein: 'Canal SLAC1 (fermeture)', color: '#3E7BD8', where: 'Cellules de garde mûres' },
      { key: 'CYCB1', protein: 'Cycline B1', color: '#D4542A', where: 'Cellules qui se divisent' },
    ],
    cells,
    step,
    extras: ['pore'],
    note: 'La même cellule de protoderme devient revêtement ou stomate selon une division asymétrique : c’est la position de la file et un facteur (SPEECHLESS) qui décident. Chez les graminées, des cellules annexes s’ajoutent ; chez le lis, non.',
    view: { cx: 2, cy: 0, w: 140, h: 48 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return c.type === 'gmc' ? `${n} : sa seule division, en long — deux cellules de garde.` : c.type === 'precurseur' ? `${n} : division asymétrique, la petite fille côté pointe sera la mère de stomate.` : `${n} en division.`
      if (c.type === 'garde') return `${n} : ostiole ${Math.round((c.extra.open ?? 0) * 100)} % ouvert. Stomates formés : ${stomates}.`
      return `${n}.`
    },
  }
}
