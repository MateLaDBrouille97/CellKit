import {
  advanceMitoses, lerp, makeCell, rng, smooth, startMitosis, window4,
  type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * L'épiderme, colonne par colonne.
 *
 * Une cellule basale (KRT5/KRT14, en cycle) se divise. Si le fuseau est
 * vertical, une fille quitte la lame basale et monte ; s'il est à plat, les
 * deux filles restent côte à côte et l'une se détache un peu plus tard
 * (délamination). En montant, la cellule éteint K5/K14, allume K1/K10
 * (épineuse), puis l'involucrine, la loricrine et la filaggrine (granuleuse),
 * perd son noyau et s'aplatit en cornéocyte, qui finit par tomber.
 *
 * Références : couches et marqueurs (StatPearls ; revues sur les marqueurs
 * KRT5/14, KRT1/10, IVL, LOR, FLG) ; gradient de calcium qui déclenche la
 * différenciation ; renouvellement en 4 semaines environ.
 */

const COLS = 9
const W = 10
const TDIV = 7          // s entre deux divisions d'une cellule basale
const TLIFE = 60        // s de la sortie de la basale à la chute
const BASAL_H = 11

// stades, d'après l'avancement d (0 basale → 1 chute)
const GRANULEUX = 0.58
const CORNE = 0.74

export function skinModel(): SimModel {
  const R = rng(17)
  const cells: SimCell[] = []
  const stacks: number[][] = Array.from({ length: COLS }, () => [])
  const byId = new Map<number, SimCell>()
  const colX = (c: number) => (c - (COLS - 1) / 2) * W

  const add = (c: SimCell) => { cells.push(c); byId.set(c.id, c) }

  // État initial : chaque colonne déjà pleine, à tous les stades.
  for (let col = 0; col < COLS; col++) {
    const basal = makeCell({ type: 'basale', x: colX(col), y: BASAL_H / 2, z: 0, w: W - 0.8, h: BASAL_H, d: 9 })
    basal.data = { col, d: 0, clock: R() * TDIV, melanin: 0.3 + R() * 0.3 }
    add(basal)
    stacks[col].push(basal.id)
    const n = Math.round(TLIFE / TDIV)
    for (let k = n; k >= 1; k--) {
      const c = makeCell({ type: 'epineuse', x: colX(col), y: 0, w: W, h: 8, d: 9 })
      c.data = { col, d: (k / n) * 0.98 - R() * 0.04, melanin: 0.2, jitter: (R() - 0.5) * 3 }
      add(c)
      stacks[col].splice(1, 0, c.id)
    }
  }

  // Cellules résidentes : mélanocyte (basale), cellule de Langerhans
  // (épineuse), cellule de Merkel (basale, contre une terminaison nerveuse).
  const melano = makeCell({ type: 'melanocyte', x: colX(3) + W / 2, y: 4, z: 3, w: 5, h: 6, d: 5 })
  melano.data = { fixed: 1 }
  add(melano)
  const langer = makeCell({ type: 'langerhans', x: colX(6) + W / 2, y: 32, z: 3.5, w: 5, h: 4, d: 4 })
  langer.data = { fixed: 1, home: colX(6) + W / 2 }
  add(langer)
  const merkel = makeCell({ type: 'merkel', x: colX(7) + W / 2, y: 3, z: 3, w: 3.5, h: 3.5, d: 3.5 })
  merkel.data = { fixed: 1 }
  add(merkel)

  let t = 0

  const expr = (d: number, basal: boolean) => ({
    KRT14: basal ? 1 : 1 - smooth(0.0, 0.3, d),
    KRT5: basal ? 1 : 1 - smooth(0.0, 0.3, d),
    MKI67: basal ? 1 : 0,
    KRT10: basal ? 0 : smooth(0.0, 0.12, d) * (1 - 0.35 * smooth(CORNE, 0.9, d)),
    KRT1: basal ? 0 : smooth(0.0, 0.12, d) * (1 - 0.35 * smooth(CORNE, 0.9, d)),
    IVL: basal ? 0 : smooth(0.3, 0.6, d),
    LOR: basal ? 0 : smooth(GRANULEUX - 0.06, GRANULEUX + 0.06, d),
    FLG: basal ? 0 : window4(GRANULEUX - 0.06, GRANULEUX + 0.04, CORNE + 0.06, 0.95, d),
    TYR: 0,
  })

  const step = (dt: number) => {
    t += dt
    // 1. Les cellules basales avancent dans leur cycle et se divisent.
    for (let col = 0; col < COLS; col++) {
      const b = byId.get(stacks[col][0])!
      if (b.mitosis) continue
      b.data.clock += dt
      if (b.data.clock >= TDIV) {
        b.data.clock = -R() * 4   // les cycles se désynchronisent
        const vertical = R() < 0.7
        startMitosis(b, vertical ? Math.PI / 2 : 0, 2.2, (a, c) => {
          // a reste basale ; c monte (tout de suite ou par délamination)
          a.type = 'basale'; a.data = { ...a.data, d: 0, clock: -R() * 3 }
          c.data = { ...c.data, d: 0.01, clock: 0, jitter: (R() - 0.5) * 3, delam: vertical ? 0 : 1.6 }
          c.type = 'epineuse'
          const s = stacks[col]
          s.splice(1, 0, c.id)
          add(c)
        })
      }
    }

    // 2. La différenciation avance ; la cornée tombe.
    for (const c of cells) {
      if (c.data.fixed || c.type === 'basale') continue
      if (c.data.delam > 0) { c.data.delam -= dt; continue }
      c.data.d += dt / TLIFE
      const d = c.data.d
      c.type = d < GRANULEUX ? 'epineuse' : d < CORNE ? 'granuleuse' : 'corneocyte'
      if (d >= 1 && !c.dying) c.dying = 0.001
    }
    for (const c of cells) {
      if (c.dying > 0) {
        c.dying += dt / 2.2
        c.y += dt * 6
        c.x += dt * 2.5
        c.rot += dt * 0.3
      }
    }
    for (let col = 0; col < COLS; col++) {
      stacks[col] = stacks[col].filter((id) => {
        const c = byId.get(id)!
        return !(c.dying > 0)
      })
    }

    // 3. Mise en place : on empile chaque colonne de bas en haut.
    for (let col = 0; col < COLS; col++) {
      let y = 0
      stacks[col].forEach((id, k) => {
        const c = byId.get(id)!
        const d = c.data.d ?? 0
        const basal = k === 0 && c.type === 'basale'
        const delam = c.data.delam > 0
        let w: number, h: number, nuc: number
        if (basal || delam) { w = W - 0.8; h = BASAL_H; nuc = 1 }
        else if (d < GRANULEUX) { w = lerp(W - 0.4, W + 0.4, d / GRANULEUX); h = lerp(8.5, 6.5, d / GRANULEUX); nuc = lerp(0.9, 0.7, d / GRANULEUX) }
        else if (d < CORNE) { w = W + 1.2; h = lerp(4.2, 2.6, (d - GRANULEUX) / (CORNE - GRANULEUX)); nuc = lerp(0.55, 0.15, smooth(GRANULEUX, CORNE, d)) }
        else { w = W + 1.8; h = 1.3; nuc = 0 }
        if (!c.mitosis) { c.w = w; c.h = h }
        c.d = 9
        c.nucleus = nuc
        c.x = colX(col) + (basal || delam ? 0 : (c.data.jitter ?? 0) * (1 - smooth(GRANULEUX, CORNE, d)))
        if (delam) {
          // la fille née à plat glisse de côté avant de se détacher
          c.x = colX(col) + W * 0.32
          c.y = BASAL_H / 2 + 1.5
          c.w = W * 0.5
        } else {
          c.y = y + h / 2
          y += h + (d < CORNE ? 0.5 : 0.25)
        }
        c.expr = expr(basal ? 0 : d, basal)
        // les coiffes de mélanine, transmises par le mélanocyte, protègent
        // le noyau du côté où vient la lumière
        c.extra.melanin = c.data.melanin ?? 0
        c.extra.granules = c.type === 'granuleuse' ? 1 : 0
      })
    }

    // 4. Les résidents bougent un peu : le mélanocyte transfère ses
    // mélanosomes, la cellule de Langerhans patrouille.
    melano.expr = { TYR: 1, MITF: 1, KRT14: 0, KRT10: 0 }
    langer.expr = { CD207: 1 }
    merkel.expr = { KRT20: 1 }
    langer.x = langer.data.home + Math.sin(t * 0.25) * 6
    langer.y = 30 + Math.sin(t * 0.17) * 3
    for (const c of cells) {
      if (c.type === 'basale' || c.type === 'epineuse') {
        const near = Math.abs(c.x - melano.x) < W * 2.2
        if (near) c.data.melanin = Math.min(1, (c.data.melanin ?? 0) + dt * 0.02)
      }
    }

    for (const b of advanceMitoses(cells, dt)) byId.set(b.id, b)
    // les cellules tombées s'en vont pour de bon
    for (let i = cells.length - 1; i >= 0; i--) {
      if (cells[i].dying >= 1) { byId.delete(cells[i].id); cells.splice(i, 1) }
    }
  }

  const NAMES: Record<string, string> = {
    basale: 'Kératinocyte basal', epineuse: 'Kératinocyte épineux', granuleuse: 'Kératinocyte granuleux',
    corneocyte: 'Cornéocyte', melanocyte: 'Mélanocyte', langerhans: 'Cellule de Langerhans', merkel: 'Cellule de Merkel',
  }

  return {
    key: 'peau',
    title: 'Épiderme',
    clock: '1 s ≈ 11 h · une cellule met ~4 semaines de la base à la chute',
    types: {
      basale: { label: 'Basale', color: '#8C6BD9', desc: 'Cellules souches et progénitrices, en cycle (KRT5, KRT14, Ki-67).' },
      epineuse: { label: 'Épineuse', color: '#E7A98C', desc: 'Sortie du cycle ; kératines K1/K10, desmosomes nombreux.' },
      granuleuse: { label: 'Granuleuse', color: '#C98E5A', desc: 'Grains de kératohyaline ; involucrine, loricrine, filaggrine ; joints serrés.' },
      corneocyte: { label: 'Cornéocyte', color: '#E8DCC0', desc: 'Morte, sans noyau, aplatie : la barrière.' },
      melanocyte: { label: 'Mélanocyte', color: '#5C3A28', desc: 'Fabrique la mélanine (tyrosinase) et la cède aux kératinocytes voisins.', shape: 'sphere' },
      langerhans: { label: 'Langerhans', color: '#4E8FB5', desc: 'Cellule immunitaire dendritique : elle capte les antigènes.', shape: 'sphere' },
      merkel: { label: 'Merkel', color: '#3E9C7A', desc: 'Capteur du toucher léger, au contact d’une terminaison nerveuse.', shape: 'sphere' },
    },
    genes: [
      { key: 'KRT14', protein: 'Kératine 14', color: '#8C6BD9', where: 'Couche basale' },
      { key: 'MKI67', protein: 'Ki-67 (cycle cellulaire)', color: '#D4542A', where: 'Cellules qui se divisent' },
      { key: 'KRT10', protein: 'Kératine 10', color: '#D8875E', where: 'Épineuse et au-dessus' },
      { key: 'IVL', protein: 'Involucrine', color: '#C0A040', where: 'Haut de l’épineuse, granuleuse' },
      { key: 'LOR', protein: 'Loricrine', color: '#A86A2E', where: 'Granuleuse, enveloppe cornée' },
      { key: 'FLG', protein: 'Filaggrine', color: '#7E4A1E', where: 'Granuleuse ; dégradée dans la cornée' },
      { key: 'TYR', protein: 'Tyrosinase', color: '#3B2418', where: 'Mélanocyte seulement' },
    ],
    cells,
    step,
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} en division : ${c.mitosis.axis > 1 ? 'fuseau vertical, une fille va monter' : 'fuseau à plat, les filles restent côte à côte'}.`
      if (c.type === 'basale') return `${n} : collée à la lame basale, elle se divise environ toutes les ${TDIV} s ici (~3 jours en vrai).`
      if (c.type === 'corneocyte') return `${n} : plus de noyau, des kératines pontées. Elle va tomber.`
      if (c.type === 'melanocyte') return `${n} : ses mélanosomes passent dans les kératinocytes, qui en coiffent leur noyau.`
      return `${n} : ${Math.round((c.data.d ?? 0) * 100)} % du chemin vers la surface.`
    },
  }
}
