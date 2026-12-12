import {
  advanceMitoses, lerp, makeCell, rng, smooth, startMitosis,
  type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * L'escalator de l'intestin grêle : de la crypte au sommet de la villosité.
 *
 * Au fond de la crypte, des cellules souches LGR5 alternent avec des cellules
 * de Paneth, qui leur fournissent Wnt et les ligands de Notch. Les filles
 * montent, se divisent encore quelques fois (cellules d'amplification), puis
 * choisissent leur destin à la sortie de la crypte : Notch actif (HES1) →
 * entérocyte ; Notch faible (ATOH1) → lignée sécrétoire : caliciforme
 * (MUC2), entéroendocrine (chromogranine A) ou en touffe (DCLK1). Deux
 * voisines ne prennent pas le même chemin : c'est l'inhibition latérale.
 * Au sommet, après 3 à 5 jours, la cellule tombe dans la lumière.
 */

interface Lane {
  pts: [number, number][]
  len: number
  /** cumul des longueurs aux sommets */
  acc: number[]
  /** côté de la lumière : +1 ou -1 par rapport à la normale à gauche */
  lumen: number
  /** la file sort du cadre au lieu de finir au sommet d'une villosité */
  offscreen: boolean
  ids: number[]
}

function lane(pts: [number, number][], lumen: number, offscreen = false): Lane {
  const acc = [0]
  for (let i = 1; i < pts.length; i++) {
    acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  }
  return { pts, len: acc[acc.length - 1], acc, lumen, offscreen, ids: [] }
}

function at(l: Lane, s: number): { x: number; y: number; nx: number; ny: number; tx: number; ty: number } {
  const ss = Math.max(0, Math.min(l.len - 1e-3, s))
  let i = 1
  while (i < l.acc.length - 1 && l.acc[i] < ss) i++
  const [x0, y0] = l.pts[i - 1], [x1, y1] = l.pts[i]
  const seg = l.acc[i] - l.acc[i - 1] || 1
  const f = (ss - l.acc[i - 1]) / seg
  const tx = (x1 - x0) / seg, ty = (y1 - y0) / seg
  return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, nx: -ty * l.lumen, ny: tx * l.lumen, tx, ty }
}

/** Une courbe en arc, pour arrondir le fond de crypte et le sommet. */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, n = 8): [number, number][] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + (a1 - a0) * i / n
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number]
  })
}

const CW = 2.3          // largeur d'une cellule le long de la file
const CH = 7.5          // hauteur (cylindrique)
const CRYPT_X = 26
const CRYPT_BOTTOM = -28
const CRYPT_R = 5
const VIL_HALF = 12
const VIL_TOP = 44
const STEM_ZONE = 6     // s < : niche des cellules souches
const TA_ZONE = 22      // s < : cellules d'amplification
const FATE_S = 20       // le destin se joue ici
const SPEED = 1.35      // µm/s de défilement à la sortie de la crypte

export function gutModel(): SimModel {
  const R = rng(5)
  const cells: SimCell[] = []
  const byId = new Map<number, SimCell>()
  const add = (c: SimCell) => { cells.push(c); byId.set(c.id, c) }

  // Quatre files, deux par crypte : la paroi intérieure monte sur notre
  // villosité ; la paroi extérieure part vers la villosité voisine.
  const lanes: Lane[] = []
  for (const side of [-1, 1]) {
    const cx = side * CRYPT_X
    // fond de crypte (demi-cercle) puis paroi vers la villosité centrale
    const bottom = arc(cx, CRYPT_BOTTOM, CRYPT_R, -Math.PI / 2, side < 0 ? 0 : -Math.PI, 6)
    const inner = lane([
      ...bottom,
      [cx - side * CRYPT_R, -2],
      [side * (VIL_HALF + 4), 0.5],
      [side * VIL_HALF, 6],
      [side * VIL_HALF, VIL_TOP],
      ...arc(0, VIL_TOP, VIL_HALF, side < 0 ? Math.PI : 0, Math.PI / 2, 5).slice(1),
    ], side < 0 ? 1 : -1)
    const outerBottom = arc(cx, CRYPT_BOTTOM, CRYPT_R, -Math.PI / 2, side < 0 ? -Math.PI : 0, 6)
    const outer = lane([
      ...outerBottom,
      [cx + side * CRYPT_R, -2],
      [cx + side * (CRYPT_R + 4), 0.5],
      [cx + side * (CRYPT_R + 9), 1.2],
    ], side < 0 ? -1 : 1, true)
    lanes.push(inner, outer)
  }

  // Remplissage initial : on pose les cellules de proche en proche, avec
  // le type qu'elles auraient à cette hauteur.
  const fateFor = (prev: SimCell | undefined) => {
    if (prev && prev.data.secretory) return 'enterocyte'
    const r = R()
    if (r < 0.62) return 'enterocyte'
    if (r < 0.88) return 'goblet'
    if (r < 0.95) return 'enteroendocrine'
    return 'tuft'
  }

  lanes.forEach((l, li) => {
    let s = 0.2
    let prev: SimCell | undefined
    while (s < l.len - CW / 2) {
      let type: string
      if (s < STEM_ZONE) type = (Math.round(s / CW) % 2 === 1) ? 'paneth' : 'stem'
      else if (s < FATE_S) type = 'ta'
      else type = fateFor(prev)
      const c = makeCell({ type, w: CW, h: CH, d: 2.6 })
      c.data = { lane: li, s, gen: type === 'ta' ? 1 : 0, secretory: ['goblet', 'enteroendocrine', 'tuft', 'paneth'].includes(type) ? 1 : 0, clock: R() * 4, age: R() }
      add(c)
      l.ids.push(c.id)
      prev = c
      s += CW
    }
  })

  let t = 0

  const exprFor = (c: SimCell, s: number) => {
    const ty = c.type
    const villus = smooth(FATE_S, FATE_S + 30, s)
    return {
      LGR5: ty === 'stem' ? 1 : 0,
      MKI67: ty === 'stem' || ty === 'ta' ? 1 : 0,
      HES1: ty === 'enterocyte' ? 1 - 0.6 * villus : ty === 'ta' ? 0.5 : 0,
      ATOH1: (['goblet', 'enteroendocrine', 'tuft', 'paneth'].includes(ty)) ? 1 - 0.5 * villus : 0,
      SI: ty === 'enterocyte' ? villus : 0,
      MUC2: ty === 'goblet' ? 0.4 + 0.6 * villus : 0,
      LYZ: ty === 'paneth' ? 1 : 0,
      CHGA: ty === 'enteroendocrine' ? 1 : 0,
      DCLK1: ty === 'tuft' ? 1 : 0,
    }
  }

  const step = (dt: number) => {
    t += dt
    lanes.forEach((l) => {
      // 1. Les cellules souches et d'amplification se divisent.
      for (let k = 0; k < l.ids.length; k++) {
        const c = byId.get(l.ids[k])!
        if (c.mitosis || c.dying) continue
        if (c.type !== 'stem' && c.type !== 'ta') continue
        c.data.clock += dt
        const period = c.type === 'stem' ? 9 : 5.5
        if (c.data.clock < period) continue
        c.data.clock = R() * 1.5
        const p = at(l, c.data.s)
        // fuseau le long de la paroi : les deux filles restent dans l'assise
        startMitosis(c, Math.atan2(p.ty, p.tx), 1.8, (a, b) => {
          const idx = l.ids.indexOf(a.id)
          if (a.type === 'stem') {
            // une fille garde la niche, l'autre entre en amplification
            b.type = 'ta'; b.data = { ...b.data, gen: 1, clock: R() * 2 }
          } else {
            a.data.gen += 1; b.data.gen = a.data.gen
            b.data.clock = R() * 2
          }
          b.data.secretory = 0
          l.ids.splice(idx + 1, 0, b.id)
          add(b)
        })
      }

      // 2. On repose la file : chaque cellule pousse les suivantes.
      let s = 0.2
      for (let k = 0; k < l.ids.length; k++) {
        const c = byId.get(l.ids[k])!
        const wAlong = c.mitosis ? CW * 1.15 : c.w
        // les nouvelles venues reprennent leur taille au fil des secondes
        if (!c.mitosis && c.w < CW) c.w = Math.min(CW, c.w + dt * 0.8)
        c.data.s = s + wAlong / 2
        s += wAlong
      }

      // 3. Destin : à la sortie de la crypte, Notch décide.
      for (let k = 0; k < l.ids.length; k++) {
        const c = byId.get(l.ids[k])!
        if (c.type !== 'ta' || c.data.s < FATE_S || c.mitosis) continue
        const prev = byId.get(l.ids[k - 1]), next = byId.get(l.ids[k + 1])
        const neighbourSecretory = (prev?.data.secretory || next?.data.secretory)
        c.type = neighbourSecretory ? 'enterocyte' : fateFor(undefined)
        c.data.secretory = c.type === 'enterocyte' ? 0 : 1
        c.data.fateAt = t
      }

      // 4. Sommet de la villosité (ou bord du cadre) : la cellule tombe.
      while (l.ids.length) {
        const last = byId.get(l.ids[l.ids.length - 1])!
        if (last.data.s < l.len - CW * 0.3) break
        l.ids.pop()
        last.dying = 0.001
        const p = at(l, l.len - 0.01)
        last.data.fx = p.nx; last.data.fy = p.ny
      }

      // 5. Position, orientation, expression.
      for (const id of l.ids) {
        const c = byId.get(id)!
        const p = at(l, c.data.s)
        c.x = p.x + p.nx * (-CH / 2 + 0.2)
        c.y = p.y + p.ny * (-CH / 2 + 0.2)
        c.rot = Math.atan2(p.ny, p.nx) - Math.PI / 2
        c.h = c.type === 'paneth' ? CH * 0.85 : c.type === 'stem' ? CH * 0.9 : CH
        c.expr = exprFor(c, c.data.s)
        c.nucleus = 1
        c.extra.brush = c.type === 'enterocyte' ? lerp(0.3, 1, smooth(FATE_S, FATE_S + 20, c.data.s)) : 0
        c.extra.mucus = c.type === 'goblet' ? lerp(0.35, 1, smooth(FATE_S, FATE_S + 25, c.data.s)) : 0
        c.extra.granules = c.type === 'paneth' ? 1 : c.type === 'enteroendocrine' ? 0.6 : 0
        c.extra.tuft = c.type === 'tuft' ? 1 : 0
      }
    })

    // la cellule tombée s'éloigne dans la lumière et s'efface
    for (const c of cells) {
      if (c.dying > 0) {
        c.dying += dt / 2.5
        c.x += (c.data.fx ?? 0) * dt * 5
        c.y += (c.data.fy ?? 1) * dt * 5 + dt * 1.5
        c.rot += dt * 0.6
      }
    }

    for (const b of advanceMitoses(cells, dt)) byId.set(b.id, b)
    for (let i = cells.length - 1; i >= 0; i--) {
      if (cells[i].dying >= 1) { byId.delete(cells[i].id); cells.splice(i, 1) }
    }
  }
  void SPEED; void TA_ZONE

  const NAMES: Record<string, string> = {
    stem: 'Cellule souche LGR5', ta: 'Cellule d’amplification', enterocyte: 'Entérocyte',
    goblet: 'Cellule caliciforme', paneth: 'Cellule de Paneth', enteroendocrine: 'Cellule entéroendocrine', tuft: 'Cellule en touffe',
  }

  return {
    key: 'intestin',
    title: 'Crypte et villosité',
    clock: '1 s ≈ 2 h · de la crypte au sommet en 3 à 5 jours',
    types: {
      stem: { label: 'Souche LGR5', color: '#6E56CF', desc: 'Au fond de la crypte, entre deux cellules de Paneth ; se divise environ une fois par jour.' },
      ta: { label: 'Amplification', color: '#A99BE6', desc: 'Se divise encore quelques fois en montant, puis choisit son destin.' },
      enterocyte: { label: 'Entérocyte', color: '#E7B08E', desc: 'Absorbe ; bordure en brosse, sucrase-isomaltase. ~80 % des cellules.' },
      goblet: { label: 'Caliciforme', color: '#9EC4E8', desc: 'Sécrète le mucus (mucine MUC2).' },
      paneth: { label: 'Paneth', color: '#E0862F', desc: 'Reste au fond : défensines, lysozyme ; nourrit la niche des souches.' },
      enteroendocrine: { label: 'Entéroendocrine', color: '#4FA683', desc: 'Sécrète des hormones vers le sang (chromogranine A).' },
      tuft: { label: 'En touffe', color: '#D0619A', desc: 'Sentinelle chimique (DCLK1), rare.' },
    },
    genes: [
      { key: 'LGR5', protein: 'LGR5 (récepteur Wnt)', color: '#6E56CF', where: 'Cellules souches du fond de crypte' },
      { key: 'MKI67', protein: 'Ki-67 (cycle cellulaire)', color: '#D4542A', where: 'Souches et amplification' },
      { key: 'HES1', protein: 'HES1 (Notch actif)', color: '#C98A5A', where: 'Lignée absorbante' },
      { key: 'ATOH1', protein: 'ATOH1 (Notch faible)', color: '#3E86C9', where: 'Lignées sécrétoires' },
      { key: 'SI', protein: 'Sucrase-isomaltase', color: '#B0643A', where: 'Entérocytes mûrs, sur la villosité' },
      { key: 'MUC2', protein: 'Mucine 2', color: '#5A9BD8', where: 'Cellules caliciformes' },
      { key: 'LYZ', protein: 'Lysozyme', color: '#E0862F', where: 'Cellules de Paneth' },
      { key: 'CHGA', protein: 'Chromogranine A', color: '#2F8F6A', where: 'Cellules entéroendocrines' },
      { key: 'DCLK1', protein: 'DCLK1', color: '#C0457F', where: 'Cellules en touffe' },
    ],
    cells,
    step,
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} en division, dans le plan de l’assise : les deux filles restent dans la paroi.`
      if (c.type === 'stem') return `${n} : Wnt et Notch, fournis par ses voisines de Paneth, la gardent souche.`
      if (c.type === 'ta') return `${n} : ${c.data.gen} division(s) depuis la niche ; elle choisira son destin à la sortie de la crypte.`
      if (c.type === 'paneth') return `${n} : elle ne monte pas ; elle vit plusieurs semaines au fond.`
      const s = c.data.s ?? 0
      return `${n} : ${Math.round(Math.max(0, (s - FATE_S)) / 0.6)} h depuis son choix (temps compressé).`
    },
  }
}
