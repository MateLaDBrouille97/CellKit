import type { BPage } from '@/lib/archetypeB'

/** Le potentiel ne tombe pas d'un coup quand les pompes s'arrêtent : c'est ce
 *  délai qui fait de la membrane une réserve d'énergie. */
export const membrane: BPage = {
  id: 'membrane',
  lede: 'Règle les concentrations de part et d’autre, puis bloque les pompes. Le potentiel ne s’effondre pas d’un coup.',
  unitLabel: 'Gradient',
  traceLabel: 'Potentiel de membrane',
  axis: ['0 mV', '−45', '−90'],
  tick: 2,
  timeUnit: 'min',
  a0: 80,
  b0: 60,
  base: (a, b) => 22 + a * 0.55 + b * 0.18,
  knobs: [
    {
      label: 'ATP disponible',
      max: 100,
      step: 10,
      unit: '%',
      note: (a) =>
        a >= 70
          ? 'Les pompes tournent : trois sodium sortent, deux potassium entrent.'
          : a >= 30
            ? "Les pompes ralentissent, le gradient s'érode."
            : "Plus d'ATP : les pompes s'arrêtent.",
    },
    {
      label: 'Densité de pompes',
      max: 100,
      step: 10,
      unit: '%',
      note: (b) =>
        b >= 70
          ? 'Membrane bien équipée.'
          : 'Peu de pompes : le gradient met longtemps à se rétablir.',
    },
  ],
  shots: [
    { id: 'ouab', label: 'Bloqueur des pompes', color: '#D4542A', delta: -58 },
    { id: 'aqp', label: 'Bloqueur des aquaporines', color: '#4F3F7A', delta: -6 },
    { id: 'hypo', label: 'Passage en milieu hypotonique', color: '#1F5C4A', delta: -20 },
  ],
  sceneTag: (v) =>
    v.has('ouab')
      ? "Pompes bloquées, gradient qui s'effondre lentement"
      : v.has('hypo')
        ? "L'eau entre, la cellule gonfle"
        : v.has('aqp')
          ? 'Canaux à eau fermés'
          : 'Pompes actives, gradients maintenus',
  reading: (v) =>
    v.has('ouab')
      ? "Le gradient ne tombe pas d'un coup : il se dissipe lentement, parce qu'il faut du temps aux ions pour refluer. C'est ce délai qui fait de la membrane une réserve d'énergie, pas seulement une barrière."
      : v.has('hypo')
        ? "Moins de solutés dehors : l'eau entre par les aquaporines et dilue le cytosol. Les pompes doivent travailler plus pour tenir le même gradient."
        : v.has('aqp')
          ? "Sans canal dédié, l'eau ne traverse presque plus la bicouche. Le potentiel change peu — ce sont les ions qui le portent, pas l'eau."
          : v.a <= 20
            ? "Sans ATP, la pompe s'arrête. Le potentiel glisse vers zéro à mesure que les ions s'équilibrent."
            : "Les pompes consomment de l'ATP pour maintenir un déséquilibre. Coupe l'ATP, ou bloque les pompes, et regarde combien de temps le gradient tient.",
  stats: [
    { label: 'Potentiel de repos', value: (v) => `−${Math.round(v.now * 0.9)} mV` },
    {
      label: 'Coût en ATP',
      value: (v) => (v.has('ouab') ? 'nul, pompes bloquées' : `${Math.round(v.a * 0.6)} %`),
    },
    { label: "Perméabilité à l'eau", value: (v) => (v.has('aqp') ? 'très faible' : 'élevée') },
    { label: 'Temps de dissipation', value: (v) => (v.has('ouab') ? 'quelques minutes' : '—') },
  ],
  probes: [
    {
      text: "Bloquer les pompes ne met pas le potentiel à zéro tout de suite.",
      done: (v) => v.has('ouab'),
    },
    { text: 'Bloquer les aquaporines change à peine le potentiel.', done: (v) => v.has('aqp') },
    { text: "Sans ATP, le gradient s'érode de lui-même.", done: (v) => v.a <= 20 },
    { text: 'Plus de pompes, gradient plus vite rétabli.', done: (v) => v.b >= 90 && v.a >= 80 },
  ],
  caveat:
    'Potentiel de repos typique d’une cellule animale : environ −70 mV, maintenu par la pompe sodium-potassium, qui est électrogène.',
}
