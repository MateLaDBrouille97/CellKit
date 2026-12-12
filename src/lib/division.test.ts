import { billFor, phasesOf, sceneFor, sci, M_TOTAL, S_TOTAL, type Kingdom, type Mode } from '@/lib/division'

let bad = 0
const check = (name: string, ok: boolean, detail: string) => {
  console.log((ok ? '  ok   ' : '  ÉCHEC') + '  ' + name.padEnd(52) + detail)
  if (!ok) bad++
}

// 1. Le régime S écrase le reste : c'est la leçon de la page.
const m = billFor('mitose')
check('la phase S domine', m.mShare < 1, (100 - m.mShare).toFixed(1) + ' % pour la réplication')
check('le total est la somme des phases',
  Math.abs(m.total - (S_TOTAL + M_TOTAL)) < 1, sci(m.total) + ' ATP')

// 2. Les parts de division somment à 1 : sinon le budget M fuit.
for (const mode of ['mitose', 'meiose'] as Mode[]) {
  const sum = phasesOf(mode).reduce((a, p) => a + p.share, 0)
  check(`les parts de ${mode} somment à 1`, Math.abs(sum - 1) < 1e-9, sum.toFixed(3))
}

// 3. Le bug qui m'a échappé : la cytodiérèse doit basculer dans LES DEUX modes,
//    à tous ses rangs. En méiose elle est aux rangs 4 et 7, pas 6.
for (const mode of ['mitose', 'meiose'] as Mode[]) {
  const list = phasesOf(mode)
  const cyto = list.map((p, i) => [p, i] as const).filter(([p]) => p.name.startsWith('Cytodiérèse'))
  check(`${mode} : cytodiérèses trouvées`, cyto.length === (mode === 'mitose' ? 1 : 2),
    'rangs ' + cyto.map(([, i]) => i).join(', '))
  for (const [p, i] of cyto) {
    const a = sceneFor(p, 'animal' as Kingdom)
    const v = sceneFor(p, 'vegetal' as Kingdom)
    check(`${mode} rang ${i} : sillon chez l’animal, plaque chez le végétal`,
      a.furrow && !a.plate && v.plate && !v.furrow,
      a.label + ' / ' + v.label)
  }
}

// 4. Aucune phase ne montre à la fois le fuseau et deux noyaux.
for (const mode of ['mitose', 'meiose'] as Mode[]) {
  const clash = phasesOf(mode).filter((p) => {
    const s = sceneFor(p, 'animal')
    return s.spindle && s.split
  })
  check(`${mode} : pas de fuseau avec deux noyaux`, clash.length === 0,
    clash.length ? clash.map((p) => p.name).join(', ') : 'aucun conflit')
}

// 5. La méiose n'a qu'une seule réplication, pour quatre cellules.
const mei = billFor('meiose')
check('une seule phase S en méiose',
  phasesOf('meiose').filter((p) => p.name === 'Réplication').length === 1 && mei.cells === 4,
  mei.cells + ' cellules pour 1 réplication')

console.log(bad ? `\n${bad} test(s) en échec` : '\ntout passe')
process.exit(bad ? 1 : 0)
