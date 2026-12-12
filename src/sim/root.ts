import {
  advanceMitoses, lerp, makeCell, rng, smooth,
  startMitosis, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * La pointe de racine, en coupe longitudinale.
 *
 * Les cellules initiales, autour du centre quiescent (WOX5), produisent des
 * files. Dans le méristème, les cellules se divisent en travers et la paroi
 * les oblige à construire une cloison au milieu (plaque cellulaire). Plus
 * haut, elles s'allongent ; plus haut encore, elles se différencient selon
 * leur file :
 *   - épiderme : à gauche une file « à poil » (le facteur GLABRA2 éteint, le
 *     poil absorbant pousse), à droite une file « sans poil » (GL2 allumé) —
 *     c'est la position au-dessus du cortex qui décide ;
 *   - endoderme : SCARECROW, et la bande de Caspary qui rend la paroi
 *     étanche ;
 *   - centre : élément de vaisseau. VND7 s'allume, des anneaux de lignine se
 *     déposent, puis la cellule se vide (mort programmée) et devient tube.
 * Sous le centre quiescent, la columelle sent la gravité avec ses grains
 * d'amidon ; les cellules externes de la coiffe se détachent.
 *
 * La racine pousse vers le bas : vue depuis sa pointe, ce sont les cellules
 * qui montent.
 */

interface File { key: string; x: number; w: number; ids: number[] }

const Y0 = 7            // ligne des cellules initiales, au-dessus du centre quiescent
const MERI_TOP = 36     // fin du méristème
const ELONG_TOP = 76    // fin de la zone d'élongation
const TOP = 132
const CELL_H0 = 2.6
const DEPTH = 5

export function rootModel(): SimModel {
  const R = rng(23)
  const cells: SimCell[] = []
  const byId = new Map<number, SimCell>()
  const add = (c: SimCell) => { cells.push(c); byId.set(c.id, c) }

  const spec: [string, number, number][] = [
    ['xyleme', 0, 3.2],
    ['procambium', -3.4, 2.6], ['procambium', 3.4, 2.6],
    ['pericycle', -6.2, 2.4], ['pericycle', 6.2, 2.4],
    ['endoderme', -9.0, 2.8], ['endoderme', 9.0, 2.8],
    ['cortex', -12.2, 3.4], ['cortex', 12.2, 3.4],
    ['epiderme_poil', -15.6, 3.2], ['epiderme_sanspoil', 15.6, 3.2],
  ]
  const files: File[] = spec.map(([key, x, w]) => ({ key, x, w, ids: [] }))

  const zoneH = (y: number) => {
    // hauteur cible d'une cellule selon sa position : courte au méristème,
    // longue après l'élongation
    if (y < MERI_TOP) return CELL_H0
    return lerp(CELL_H0, 13, smooth(MERI_TOP, ELONG_TOP, y))
  }

  // remplissage initial
  files.forEach((f, fi) => {
    let y = Y0
    while (y < TOP) {
      const h = zoneH(y)
      const c = makeCell({ type: f.key, x: f.x, y: y + h / 2, w: f.w - 0.3, h: h - 0.3, d: DEPTH })
      c.data = { file: fi, len: h, clock: R() * 5 }
      add(c)
      f.ids.push(c.id)
      y += h
    }
  })

  // centre quiescent, columelle, coiffe latérale : des cellules qui ne
  // suivent pas les files
  const qc: SimCell[] = []
  for (const x of [-1.7, 1.7]) {
    const c = makeCell({ type: 'quiescent', x, y: Y0 - 2, w: 3.2, h: 3.4, d: DEPTH })
    c.data = { fixed: 1 }
    add(c); qc.push(c)
  }
  const cap: SimCell[] = []
  const capCell = (x: number, y: number, w: number, h: number, type: string, rot = 0) => {
    const c = makeCell({ type, x, y, w, h, d: DEPTH, rot })
    c.data = { fixed: 1, home: y, homeX: x }
    add(c); cap.push(c)
    return c
  }
  // columelle : trois étages de grandes cellules à statolithes
  for (let tier = 0; tier < 4; tier++) {
    const n = 4 + tier
    const w = 3.6 + tier * 0.4
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * w
      capCell(x, Y0 - 5.5 - tier * 4.2, w - 0.3, 3.9, 'columelle')
    }
  }
  // coiffe latérale : de part et d'autre, le long du bas des files
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const y = Y0 - 4 + i * 4.4
      const x = side * (18.6 + Math.max(0, 3 - i) * 0.9)
      capCell(x, y, 2.6, 4.1, 'coiffe', side * 0.12)
    }
  }

  let t = 0

  const step = (dt: number) => {
    t += dt
    files.forEach((f) => {
      // 1. Les cellules du méristème grandissent puis se divisent en travers.
      for (const id of f.ids) {
        const c = byId.get(id)!
        if (c.mitosis) continue
        const yBottom = c.y - c.h / 2
        if (yBottom < MERI_TOP - CELL_H0) {
          c.data.len = Math.min(c.data.len + dt * 0.32, CELL_H0 * 2)
          if (c.data.len >= CELL_H0 * 2 - 0.01 && f.key !== 'quiescent') {
            c.data.len = CELL_H0 * 2
            startMitosis(c, Math.PI / 2, 2.4, (a, b) => {
              a.data.len = CELL_H0; b.data.len = CELL_H0
              b.data.clock = R()
              const idx = f.ids.indexOf(a.id)
              f.ids.splice(idx + 1, 0, b.id)
              add(b)
            })
          }
        } else {
          // 2. Élongation : la cellule s'allonge sans se diviser.
          c.data.len = Math.max(c.data.len, Math.min(c.data.len + dt * 0.9, zoneH(c.y)))
        }
      }
      // 3. On empile la file depuis les cellules initiales.
      let y = Y0
      for (const id of f.ids) {
        const c = byId.get(id)!
        const h = c.data.len
        c.y = y + h / 2
        c.x = f.x
        if (!c.mitosis) { c.h = h - 0.3; c.w = f.w - 0.3 }
        y += h
      }
      // la file sort du cadre par le haut
      while (f.ids.length) {
        const top = byId.get(f.ids[f.ids.length - 1])!
        if (top.y - top.h / 2 < TOP) break
        f.ids.pop()
        top.dying = 0.001
      }
      // 4. Différenciation selon la file et la hauteur.
      for (const id of f.ids) {
        const c = byId.get(id)!
        const y = c.y
        const diff = smooth(ELONG_TOP - 6, ELONG_TOP + 14, y)
        c.nucleus = 1
        c.extra = {}
        const e: Record<string, number> = {
          WOX5: 0,
          CYCB1: y < MERI_TOP ? (c.mitosis ? 1 : 0.35) : 0,
          SCR: 0, GL2: 0, RHD6: 0, VND7: 0, SHR: 0,
        }
        if (f.key === 'endoderme') { e.SCR = 1; e.SHR = 0.8; c.extra.caspary = smooth(ELONG_TOP - 4, ELONG_TOP + 6, y) }
        if (f.key === 'procambium' || f.key === 'pericycle') e.SHR = f.key === 'procambium' ? 1 : 0.6
        if (f.key === 'epiderme_sanspoil') e.GL2 = smooth(MERI_TOP - 10, MERI_TOP + 10, y)
        if (f.key === 'epiderme_poil') {
          e.RHD6 = smooth(MERI_TOP, ELONG_TOP, y)
          c.extra.hair = smooth(ELONG_TOP, ELONG_TOP + 40, y)
        }
        if (f.key === 'xyleme') {
          e.VND7 = smooth(ELONG_TOP - 14, ELONG_TOP, y) * (1 - smooth(ELONG_TOP + 28, ELONG_TOP + 36, y))
          c.extra.lignin = smooth(ELONG_TOP - 4, ELONG_TOP + 16, y)
          // mort programmée : le contenu disparaît, reste la paroi
          const dead = smooth(ELONG_TOP + 22, ELONG_TOP + 32, y)
          c.extra.hollow = dead
          c.nucleus = 1 - dead
          if (dead > 0.5) c.type = 'vaisseau'
        }
        // la vacuole grandit avec l'élongation : le noyau, lui, ne grossit pas
        c.extra.vacuole = smooth(MERI_TOP - 4, ELONG_TOP, y)
        c.expr = e
        void diff
      }
    })

    // centre quiescent
    for (const c of qc) c.expr = { WOX5: 1, SHR: 0.4, SCR: 0.6, CYCB1: 0.05 }
    // coiffe : statolithes au fond des cellules (ils tombent du côté de la
    // gravité), cellules externes qui se détachent puis repoussent
    for (const c of cap) {
      c.expr = { PIN3: c.type === 'columelle' ? 1 : 0 }
      c.extra.statolith = c.type === 'columelle' ? 1 : 0
      if (c.type === 'coiffe' && c.data.home < Y0 + 4) {
        const k = ((t * 0.06 + c.data.home * 0.01) % 1)
        c.y = c.data.home - k * 8
        c.x = c.data.homeX * (1 + k * 0.25)
        c.dying = k > 0.8 ? (k - 0.8) * 4.5 : 0
      }
    }

    for (const c of cells) if (c.dying > 0 && !c.data.fixed) c.dying += dt / 1.5
    for (const b of advanceMitoses(cells, dt)) byId.set(b.id, b)
    for (let i = cells.length - 1; i >= 0; i--) {
      const c = cells[i]
      if (c.dying >= 1 && !c.data.fixed) { byId.delete(c.id); cells.splice(i, 1) }
    }
  }

  const NAMES: Record<string, string> = {
    xyleme: 'Futur élément de vaisseau', vaisseau: 'Élément de vaisseau (mort)', procambium: 'Procambium',
    pericycle: 'Péricycle', endoderme: 'Endoderme', cortex: 'Cortex', epiderme_poil: 'Épiderme, file à poil',
    epiderme_sanspoil: 'Épiderme, file sans poil', quiescent: 'Centre quiescent', columelle: 'Columelle', coiffe: 'Coiffe latérale',
  }

  return {
    key: 'meristeme',
    title: 'Pointe de racine',
    clock: '1 s ≈ 1 h · une cellule du méristème se divise environ une fois par jour',
    plant: true,
    types: {
      quiescent: { label: 'Centre quiescent', color: '#E8C24A', desc: 'Divise rarement ; garde les cellules initiales autour de lui (WOX5).' },
      columelle: { label: 'Columelle', color: '#E9DCB8', desc: 'Sent la gravité : ses grains d’amidon (statolithes) tombent au fond.' },
      coiffe: { label: 'Coiffe', color: '#D9C99C', desc: 'Protège la pointe ; ses cellules externes se détachent.' },
      epiderme_poil: { label: 'Épiderme à poil', color: '#7FB069', desc: 'Au-dessus d’une jonction entre deux cellules du cortex : GL2 éteint, le poil pousse.' },
      epiderme_sanspoil: { label: 'Épiderme sans poil', color: '#A9CC8E', desc: 'Au-dessus d’une seule cellule du cortex : GL2 allumé, pas de poil.' },
      cortex: { label: 'Cortex', color: '#CFE0B5', desc: 'Parenchyme de réserve.' },
      endoderme: { label: 'Endoderme', color: '#B5895A', desc: 'Bande de Caspary : la paroi devient étanche, l’eau doit passer par la cellule.' },
      pericycle: { label: 'Péricycle', color: '#D8C0E0', desc: 'D’où partiront les racines latérales.' },
      procambium: { label: 'Procambium', color: '#C7D9A0', desc: 'Futur phloème et parenchyme conducteur.' },
      xyleme: { label: 'Futur vaisseau', color: '#9FC3DD', desc: 'Cellule vivante qui va se transformer en tube.' },
      vaisseau: { label: 'Vaisseau', color: '#A0784A', desc: 'Morte : paroi lignifiée en anneaux, contenu vidé.' },
    },
    genes: [
      { key: 'WOX5', protein: 'WOX5', color: '#D9A21F', where: 'Centre quiescent' },
      { key: 'CYCB1', protein: 'Cycline B1 (mitose)', color: '#D4542A', where: 'Méristème, cellules en division' },
      { key: 'SHR', protein: 'SHORTROOT', color: '#8E6BB8', where: 'Fabriqué dans le centre, la protéine passe dans l’endoderme' },
      { key: 'SCR', protein: 'SCARECROW', color: '#8A5A2A', where: 'Endoderme et centre quiescent' },
      { key: 'GL2', protein: 'GLABRA2', color: '#3E7F35', where: 'Épiderme sans poil' },
      { key: 'RHD6', protein: 'RHD6', color: '#7FB069', where: 'Épiderme à poil' },
      { key: 'VND7', protein: 'VND7', color: '#2F6FB0', where: 'Futurs éléments de vaisseau, avant leur mort' },
      { key: 'PIN3', protein: 'PIN3 (transporteur d’auxine)', color: '#B08A3A', where: 'Columelle' },
    ],
    cells,
    step,
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} en division : la paroi empêche l’étranglement, une cloison se construit au milieu.`
      if (c.type === 'vaisseau') return `${n} : il ne reste que la paroi lignifiée ; l’eau passe.`
      if (c.type === 'xyleme' && (c.expr.VND7 ?? 0) > 0.3) return `${n} : VND7 est allumé, la lignine se dépose en anneaux.`
      if (c.y < MERI_TOP) return `${n}, zone de division.`
      if (c.y < ELONG_TOP) return `${n}, zone d’élongation : la vacuole grossit, la cellule s’allonge.`
      return `${n}, zone de différenciation.`
    },
  }
}
