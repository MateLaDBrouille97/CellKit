import {
  advanceMitoses, lerp, makeCell, moveParticles, rng, smooth, startMitosis,
  type Particle, type SimCell, type SimModel,
} from '@/sim/engine'

/**
 * Une loge d'anthère de lis, en coupe, pendant la formation du pollen.
 *
 * Quatre assises autour de la loge : épiderme, endothécium, assise moyenne,
 * tapis (DYT1, AMS, MS1). Au centre, les cellules mères des microspores
 * s'entourent de callose (CALS5) et font la méiose :
 *  - méiose I, avec cloison (dyade) ; méiose II, autre cloison : tétrade de
 *    quatre microspores haploïdes, encore prisonnières de la callose
 *    (division successive, la règle chez la plupart des monocotylédones) ;
 *  - le tapis sécrète la callase (A6) : les microspores sont libérées, et il
 *    leur fournit la sporopollénine de l'exine (paroi du pollen) ;
 *  - mitose pollinique I, très asymétrique : une grande cellule végétative et
 *    une petite cellule générative logée dedans (elle donnera les deux
 *    spermatiques) ;
 *  - le tapis meurt (mort cellulaire programmée) ; le pollen mûr est libéré.
 * Puis un nouveau cycle commence, pour la lecture.
 *
 * Références : HPA n'a pas de plante ; Wilson & Zhang 2009 (tapis, DYT1/AMS/
 * MS1) ; Radboud (méiose dans l'anthère de lis) ; Twell 2011 (mitose
 * pollinique asymétrique).
 */

const CYCLE = 78

export function antherModel(): SimModel {
  const R = rng(19)
  const cells: SimCell[] = []
  const particles: Particle[] = []
  const add = (c: SimCell) => { cells.push(c); return c }

  // assises de la paroi, en anneaux
  const ring = (type: string, r: number, w: number, h: number) => {
    const n = Math.floor((2 * Math.PI * r) / (w + 0.3))
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const c = add(makeCell({ type, x: Math.cos(a) * r, y: Math.sin(a) * r, w, h, d: 4, rot: a - Math.PI / 2 }))
      c.data = { fixed: 1, a }
      c.nucleus = 0.7
      if (type === 'tapis') { c.extra.lobes = 2; c.nucleus = 0.6 }
    }
  }
  ring('epiderme', 31, 5.2, 2.6)
  ring('endothecium', 27.6, 5.2, 3.2)
  ring('moyenne', 24.4, 5, 1.8)
  ring('tapis', 20.8, 4.6, 3.8)

  const CENTERS: [number, number][] = [[0, 0], [-8.6, 0], [8.6, 0], [-4.3, 7.4], [4.3, 7.4], [-4.3, -7.4], [4.3, -7.4]]
  let cycle = -1
  const freshPMC = () => {
    for (const [x, y] of CENTERS) {
      const c = add(makeCell({ type: 'mere', x, y, w: 6.4, h: 6.4, d: 6 }))
      c.data = { hx: x, hy: y, k: 0 }
    }
  }
  let t = CYCLE - 0.01
  let lt = 0

  const step = (dt: number) => {
    t += dt
    lt = t % CYCLE
    const c0 = Math.floor(t / CYCLE)
    if (c0 !== cycle) {
      cycle = c0
      for (let i = cells.length - 1; i >= 0; i--) if (!cells[i].data.fixed) cells.splice(i, 1)
      for (const c of cells) c.dying = 0
      freshPMC()
    }
    for (const c of cells) {
      if (c.data.fixed) {
        if (c.type === 'tapis') {
          // le tapis meurt pendant la maturation du pollen
          c.dying = 0.85 * smooth(44, 60, lt)
          if (lt > 22 && lt < 48 && R() < dt * 0.5) {
            const a = c.data.a
            particles.push({ x: c.x, y: c.y, z: 1, r: 0.45, color: '#E1B43C', vx: -Math.cos(a) * 5, vy: -Math.sin(a) * 5, life: 1.8 })
          }
        }
        continue
      }
      if (c.mitosis) continue
      c.data.age = (c.data.age ?? 0) + dt
      if (c.type === 'mere') {
        c.extra.callose = smooth(2, 7, lt)
        c.x = c.data.hx; c.y = c.data.hy
        if (lt > 9) {
          c.data.mask = Math.floor(R() * 16)
          startMitosis(c, 0, 7, (a, b) => {
            const m = a.data.mask
            a.type = b.type = 'dyade'
            a.data = { ...a.data, mask: m, k: 0 }; b.data = { ...b.data, mask: ~m & 15, k: 1 }
            add(b)
          }, 'meiose1')
        }
      } else if (c.type === 'dyade') {
        c.x = c.data.hx + (c.data.k ? 1.6 : -1.6); c.y = c.data.hy
        c.w = 3.2; c.h = 6.4
        if (lt > 18) {
          startMitosis(c, Math.PI / 2, 4.5, (a, b) => {
            a.type = b.type = 'tetrade'
            a.data = { ...a.data, k: a.data.k * 2 }; b.data = { ...b.data, k: a.data.k + 1 }
            add(b)
          }, 'meiose2')
        }
      } else if (c.type === 'tetrade' || c.type === 'microspore') {
        const k = c.data.k
        const free = smooth(25, 30, lt)
        // quand la callose est digérée, les quatre se séparent
        const spread = lerp(1.6, 2.6, free)
        c.x = c.data.hx + (k < 2 ? -1 : 1) * spread
        c.y = c.data.hy + (k % 2 ? 1 : -1) * spread
        c.w = c.h = lerp(3.2, 4, free)
        c.extra.callose = 1 - free
        c.extra.exine = smooth(28, 36, lt)
        c.extra.nucTint = 1 - [0, 1, 2, 3].reduce((s, p) => s + ((c.data.mask >> p) & 1), 0) / 4
        c.extra.nucX = 0.18 * smooth(32, 36, lt)
        if (lt > 26) c.type = 'microspore'
        if (lt > 38 && !c.data.pm) {
          c.data.pm = 1
          startMitosis(c, 0, 4, (a, b) => {
            a.type = 'vegetative'; b.type = 'generative'
            b.data = { ...b.data, host: a.id }
            b.w = b.h = 1.6
            a.w = a.h = 4
            add(b)
          })
        }
      } else if (c.type === 'vegetative') {
        const k = c.data.k
        c.x = c.data.hx + (k < 2 ? -1 : 1) * 2.7
        c.y = c.data.hy + (k % 2 ? 1 : -1) * 2.7
        c.w = c.h = lerp(4, 4.6, smooth(40, 60, lt))
        c.extra.exine = 1
        c.extra.nucX = 0
        delete c.extra.nucTint
        if (lt > 66) { c.dying = Math.max(c.dying, 0.001) }
      } else if (c.type === 'generative') {
        const h = cells.find((x) => x.id === c.data.host)
        if (h) { c.x = h.x + 0.9; c.y = h.y + 0.5; c.z = 1.4 } else c.dying = 1
        c.w = c.h = 1.7; c.nucleus = 0.7
        c.rot = 0.6
      }
      if (c.dying > 0) { c.dying += dt / 6; c.y += dt * 2 }
    }
    for (const c of cells) c.expr = geneOf(c)
    moveParticles(particles, dt)
    advanceMitoses(cells, dt)
    for (let i = cells.length - 1; i >= 0; i--) if (cells[i].dying >= 1) cells.splice(i, 1)
  }

  const geneOf = (c: SimCell): Record<string, number> => {
    switch (c.type) {
      case 'mere': return { DMC1: 1, CALS5: smooth(1, 4, lt) }
      case 'dyade': case 'tetrade': return { DMC1: 0.3, CALS5: 1 }
      case 'microspore': return { MS2: smooth(26, 32, lt) }
      case 'vegetative': return { MS2: 0.5, LAT52: 1 }
      case 'generative': return { DUO1: 1 }
      case 'tapis': return { DYT1: 1 - smooth(20, 34, lt) * 0.6, AMS: smooth(10, 20, lt) * (1 - smooth(44, 56, lt)), MS1: smooth(26, 34, lt) * (1 - smooth(48, 58, lt)), A6: smooth(20, 25, lt) * (1 - smooth(30, 36, lt)) }
      default: return {}
    }
  }

  const NAMES: Record<string, string> = {
    mere: 'Cellule mère des microspores', dyade: 'Dyade (après la méiose I)', tetrade: 'Microspore en tétrade',
    microspore: 'Microspore libre', vegetative: 'Cellule végétative du pollen', generative: 'Cellule générative',
    tapis: 'Cellule du tapis', epiderme: 'Épiderme de l’anthère', endothecium: 'Endothécium', moyenne: 'Assise moyenne',
  }

  return {
    key: 'sporogene',
    title: 'Loge d’anthère',
    clock: '1 s ≈ 3 h · un cycle complet ≈ 10 jours chez le lis',
    plant: true,
    types: {
      mere: { label: 'Mère des microspores', color: '#C57AC2', desc: '2n ; s’entoure de callose puis fait la méiose.', shape: 'sphere' },
      dyade: { label: 'Dyade', color: '#B486D0', desc: 'Après la méiose I : deux cellules, une cloison.' },
      tetrade: { label: 'Tétrade', color: '#9C8FE0', desc: 'Quatre microspores n, toutes différentes, encore dans la callose.' },
      microspore: { label: 'Microspore', color: '#E6C35A', desc: 'Libérée ; l’exine (sporopollénine) se dépose.', shape: 'sphere' },
      vegetative: { label: 'Cellule végétative', color: '#EBD58A', desc: 'Grande cellule du grain de pollen : fera le tube pollinique.', shape: 'sphere' },
      generative: { label: 'Cellule générative', color: '#7A5AB0', desc: 'Petite cellule dans la grande : se divisera en deux cellules spermatiques.', shape: 'spindle' },
      tapis: { label: 'Tapis', color: '#D98B6A', desc: 'Nourrit la loge, digère la callose, fournit l’exine ; meurt à la fin (binucléé).' },
      epiderme: { label: 'Épiderme', color: '#DDEBC8', desc: 'Protège l’anthère.' },
      endothecium: { label: 'Endothécium', color: '#C9B98A', desc: 'Bandes fibreuses : en séchant, il ouvre l’anthère.' },
      moyenne: { label: 'Assise moyenne', color: '#E7DCC6', desc: 'Écrasée pendant la maturation.' },
    },
    genes: [
      { key: 'DMC1', protein: 'DMC1 (recombinaison méiotique)', color: '#C0457F', where: 'Cellules mères' },
      { key: 'CALS5', protein: 'Callose synthase 5', color: '#8C8C8C', where: 'Autour des méiocytes' },
      { key: 'DYT1', protein: 'DYT1', color: '#D98B6A', where: 'Tapis, tôt' },
      { key: 'AMS', protein: 'ABORTED MICROSPORES', color: '#C9603E', where: 'Tapis' },
      { key: 'A6', protein: 'Callase A6', color: '#E1B43C', where: 'Tapis, au moment de la libération' },
      { key: 'MS1', protein: 'MALE STERILITY 1', color: '#A84F2E', where: 'Tapis, tard' },
      { key: 'DUO1', protein: 'DUO1', color: '#7A5AB0', where: 'Cellule générative' },
    ],
    cells,
    step,
    particles,
    particleLegend: [{ color: '#E1B43C', label: 'Sécrétions du tapis : callase, précurseurs de l’exine' }],
    extras: ['callose', 'exine', 'lobes'],
    note: 'Même mécanique que la gonade humaine (deux divisions, quatre cellules n différentes), autre suite : chez la plante, chaque microspore refait une mitose avant d’être un pollen. 2n = 8 ici (24 chez le lis).',
    view: { cx: 0, cy: 0, w: 72, h: 72 },
    describe: (c) => {
      const n = NAMES[c.type] ?? c.type
      const m = c.mitosis
      if (m?.kind === 'meiose1') return `${n} en méiose I : homologues appariés puis séparés ; une cloison va pousser.`
      if (m?.kind === 'meiose2') return `${n} en méiose II : les chromatides se séparent ; quatre cellules à l’arrivée.`
      if (m) return `${n} en mitose pollinique : division asymétrique, une grande cellule et une petite dedans.`
      if (c.type === 'tapis') return `${n} : ${lt > 44 ? 'en train de mourir (mort programmée)' : 'nourrit la loge et sécrète'}.`
      return `${n}.`
    },
  }
}
