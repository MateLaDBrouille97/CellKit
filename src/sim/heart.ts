import {
  advanceMitoses, makeCell, rng, startMitosis, window4,
  type Link, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Le myocarde et son système de conduction, déplié en une bande.
 *
 * De gauche à droite : nœud sinusal (cellules pacemaker HCN4, TBX3, sans
 * NKX2-5, peu de Cx43), oreillette (NPPA, MYL7), nœud auriculo-ventriculaire
 * (lent : Cx45 au lieu de Cx43 — d'où le délai), réseau de Purkinje
 * (rapide), ventricule (MYL2). Même cellule de départ (progéniteur NKX2-5,
 * ISL1 dans l'embryon), programmes différents.
 *
 * Chaque battement part du nœud sinusal : la cellule s'éclaire (calcium),
 * puis se raccourcit (contraction). L'onde passe par les jonctions
 * communicantes (points verts aux disques intercalaires).
 *
 * Chez l'adulte, un cardiomyocyte ne se divise presque plus (< 1 % par an).
 * Quand il entre en cycle, il finit souvent binucléé : le noyau se divise,
 * pas la cellule.
 *
 * Références : HPA heart muscle single cell ; Christoffels & Moorman sur le
 * système de conduction (TBX3, HCN4) ; Bergmann et al. 2009 (renouvellement).
 */

const COLS = 11
const ROWS = 6
const CW = 10
const RH = 5.2
const PERIOD = 1.7

type Zone = 'sinusal' | 'auriculaire' | 'nav' | 'purkinje' | 'ventriculaire'
const ZONE: Zone[] = ['sinusal', 'auriculaire', 'auriculaire', 'auriculaire', 'auriculaire', 'nav', 'purkinje',
  'ventriculaire', 'ventriculaire', 'ventriculaire', 'ventriculaire']

export function heartModel(): SimModel {
  const R = rng(5)
  const cells: SimCell[] = []
  const links: Link[] = []
  const x0 = -((COLS - 1) / 2) * CW

  // délai d'activation de chaque colonne, en s : l'oreillette conduit vite,
  // le nœud AV retient, Purkinje rattrape.
  const delay: number[] = []
  let acc = 0
  for (let i = 0; i < COLS; i++) {
    const z = ZONE[i]
    delay.push(acc)
    acc += z === 'sinusal' ? 0.06 : z === 'auriculaire' ? 0.05 : z === 'nav' ? 0.34 : z === 'purkinje' ? 0.02 : 0.045
  }

  for (let r = 0; r < ROWS; r++) {
    const off = r % 2 ? CW / 2 : 0
    for (let i = 0; i < COLS; i++) {
      const z = ZONE[i]
      const nodal = z === 'sinusal' || z === 'nav'
      const x = x0 + i * CW + off
      if (x > x0 + (COLS - 1) * CW + 1) continue
      const w = nodal ? 6 : z === 'purkinje' ? CW - 0.6 : CW - 0.8
      const h = nodal ? 3.4 : z === 'purkinje' ? 4.6 : RH - 0.8
      const c = makeCell({ type: z, x, y: r * RH, w, h, d: 6 })
      c.data = { w0: w, h0: h, delay: delay[i] + r * 0.006 + R() * 0.01, binuc: R() < 0.25 && z === 'ventriculaire' ? 1 : 0 }
      if (c.data.binuc) c.extra.lobes = 2
      c.extra.nucX = 0
      cells.push(c)
      // disque intercalaire au bout droit de la cellule : jonctions communicantes
      if (!nodal) links.push({ ax: x + w / 2 + 0.4, ay: r * RH - h * 0.35, bx: x + w / 2 + 0.4, by: r * RH + h * 0.35, z: 2.6, r: 0.25, color: '#2F8F5A' })
    }
  }
  // capillaires entre les rangées, et quelques fibroblastes
  for (let r = 0; r < ROWS - 1; r += 2) links.push({ ax: x0 - 6, ay: r * RH + RH / 2, bx: x0 + COLS * CW, by: r * RH + RH / 2, z: -2.5, r: 0.7, color: '#C0392B' })
  for (const [x, r] of [[-22, 1], [8, 3], [34, 0]]) {
    const f = makeCell({ type: 'fibroblaste', x, y: r * RH + RH / 2, z: 3, w: 6, h: 1.2, d: 1.5 })
    f.data = { fixed: 1 }
    f.nucleus = 0.7
    cells.push(f)
  }

  let t = 0
  let nextCycle = 18

  const EXPR: Record<string, Record<string, number>> = {
    sinusal: { HCN4: 1, TBX3: 1, 'NKX2-5': 0, GJA1: 0.1, NPPA: 0, MYL2: 0, TNNT2: 0.7 },
    auriculaire: { HCN4: 0, TBX3: 0, 'NKX2-5': 1, GJA1: 1, NPPA: 1, MYL7: 1, MYL2: 0, TNNT2: 1 },
    nav: { HCN4: 0.7, TBX3: 1, 'NKX2-5': 1, GJA1: 0.1, NPPA: 0, MYL2: 0, TNNT2: 0.7 },
    purkinje: { HCN4: 0.3, 'NKX2-5': 1, GJA1: 1, NPPA: 0.3, MYL2: 0.3, TNNT2: 0.8, IRX3: 1 },
    ventriculaire: { 'NKX2-5': 1, GJA1: 1, MYL2: 1, NPPA: 0, TNNT2: 1 },
    fibroblaste: { DCN: 1, PDGFRA: 1 },
  }

  const step = (dt: number) => {
    t += dt
    for (const c of cells) {
      c.expr = { ...EXPR[c.type], MKI67: c.mitosis ? 1 : 0 }
      if (c.data.fixed) continue
      const ph = (((t - c.data.delay) % PERIOD) + PERIOD) % PERIOD
      c.extra.flash = window4(0, 0.03, 0.12, 0.3, ph)
      // contraction : la cellule se raccourcit et s'épaissit un peu
      const k = c.type === 'sinusal' || c.type === 'nav' ? 0.03 : 0.14
      const sh = window4(0.05, 0.2, 0.32, 0.55, ph) * k
      if (!c.mitosis) { c.w = c.data.w0 * (1 - sh); c.h = c.data.h0 * (1 + sh * 0.5) }
    }
    // rare entrée en cycle d'un cardiomyocyte ventriculaire : il finit binucléé
    nextCycle -= dt
    if (nextCycle < 0) {
      nextCycle = 25 + R() * 15
      const pool = cells.filter((c) => c.type === 'ventriculaire' && !c.data.binuc && !c.mitosis)
      const c = pool[Math.floor(R() * pool.length)]
      if (c) {
        startMitosis(c, 0, 4, (a) => { a.data.binuc = 1; a.extra.lobes = 2 })
        c.mitosis!.noCyto = true
      }
    }
    advanceMitoses(cells, dt)
  }

  const NAMES: Record<string, string> = {
    sinusal: 'Cellule du nœud sinusal', auriculaire: 'Cardiomyocyte auriculaire', nav: 'Cellule du nœud auriculo-ventriculaire',
    purkinje: 'Fibre de Purkinje', ventriculaire: 'Cardiomyocyte ventriculaire', fibroblaste: 'Fibroblaste cardiaque',
  }

  return {
    key: 'myocarde',
    title: 'Myocarde et conduction',
    clock: '≈ 35 battements/min affichés · conduction ralentie ~4 fois pour suivre l’onde',
    types: {
      sinusal: { label: 'Nœud sinusal', color: '#E39B2D', desc: 'Pacemaker : se dépolarise seul (canal HCN4). Peu de Cx43, pas de NKX2-5.' },
      auriculaire: { label: 'Oreillette', color: '#D97A7A', desc: 'Conduit vite ; sécrète le peptide natriurétique (NPPA).' },
      nav: { label: 'Nœud AV', color: '#C9A13E', desc: 'Conduit lentement (Cx45) : retient l’onde le temps que les ventricules se remplissent.' },
      purkinje: { label: 'Purkinje', color: '#E5C9C0', desc: 'Grosses cellules pâles, très rapides : répartissent l’onde dans le ventricule.' },
      ventriculaire: { label: 'Ventricule', color: '#B83A3A', desc: 'Cellule de travail (MYL2). Souvent binucléée, ne se divise presque plus.' },
      fibroblaste: { label: 'Fibroblaste', color: '#8FA37A', desc: 'Fait la matrice ; c’est lui qui comble la cicatrice après un infarctus.', shape: 'spindle' },
    },
    genes: [
      { key: 'HCN4', protein: 'Canal HCN4 (courant pacemaker)', color: '#E39B2D', where: 'Nœuds sinusal et AV' },
      { key: 'TBX3', protein: 'TBX3', color: '#C9A13E', where: 'Système de conduction lent' },
      { key: 'NKX2-5', protein: 'NKX2-5', color: '#6A5ACD', where: 'Tous sauf le nœud sinusal' },
      { key: 'GJA1', protein: 'Connexine 43', color: '#2F8F5A', where: 'Myocarde de travail, Purkinje' },
      { key: 'NPPA', protein: 'Peptide natriurétique A', color: '#3E7BD8', where: 'Oreillette' },
      { key: 'MYL2', protein: 'Chaîne légère de myosine 2v', color: '#8E2B2B', where: 'Ventricule' },
      { key: 'MKI67', protein: 'Ki-67', color: '#D4542A', where: 'Rare : cellule qui entre en cycle' },
    ],
    cells,
    step,
    links,
    extras: ['lobes'],
    rects: [{ x: -2, y: 13, w: 120, h: 36, z: -4, color: '#F3E3DE', opacity: 0.6 }],
    note: 'Même progéniteur dans l’embryon (NKX2-5, ISL1), programmes différents à l’arrivée : pacemaker, conduction lente, conduction rapide, travail. Chez l’adulte, presque aucune division : après un infarctus, ce sont les fibroblastes qui comblent.',
    view: { cx: 0, cy: 13, w: 124, h: 60 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      if (c.mitosis) return `${n} qui entre en cycle : le noyau va se diviser, mais pas la cellule — elle finira binucléée.`
      if (c.type === 'nav') return `${n} : l’onde y passe lentement (Cx45). C’est ce délai qui sépare oreillettes et ventricules.`
      if (c.type === 'sinusal') return `${n} : donne le rythme, sans qu’on la stimule.`
      if (c.data.binuc) return `${n}, binucléé : il a répliqué et divisé son noyau sans se couper en deux.`
      return `${n}.`
    },
  }
}
