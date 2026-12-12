import type { BPage } from '@/lib/archetypeB'

/** Courbe de réponse à la lumière : saturation exponentielle, puis limitation
 *  par le CO₂ et par la température. */
export const chloroplaste: BPage = {
  id: 'chloroplaste',
  lede: 'Monte la lumière et regarde la courbe. Elle ne monte pas indéfiniment.',
  unitLabel: 'Sucre',
  traceLabel: 'Production de sucre',
  axis: ['0', '50', '100'],
  tick: 1,
  timeUnit: 'min',
  a0: 60,
  b0: 50,
  base: (a, b) => 100 * (1 - Math.exp(-a / 34)) * (0.5 + b * 0.005),
  knobs: [
    {
      label: 'Lumière',
      max: 100,
      step: 5,
      unit: '%',
      note: (a) =>
        a >= 75
          ? 'Plein soleil : les photosystèmes saturent, le surplus ne sert plus.'
          : a >= 30
            ? 'Lumière correcte, la phase claire suit.'
            : 'Pénombre : la phase claire limite tout le reste.',
    },
    {
      label: 'CO₂ disponible',
      max: 100,
      step: 10,
      unit: '%',
      note: (b) =>
        b >= 70
          ? "La Rubisco a tout le substrat qu'il lui faut."
          : b >= 30
            ? 'Apport moyen.'
            : "La Rubisco capte de l'oxygène à la place : énergie gaspillée.",
    },
  ],
  shots: [
    { id: 'dcmu', label: 'Bloqueur du photosystème II', color: '#1F5C4A', delta: -62 },
    { id: 'heat', label: 'Chaleur à 40 °C', color: '#D4542A', delta: -28 },
    { id: 'co2', label: 'Enrichissement en CO₂', color: '#4F3F7A', delta: 16 },
  ],
  sceneTag: (v) =>
    v.has('dcmu')
      ? "Transport d'électrons interrompu"
      : v.has('heat')
        ? 'Stomates fermés, enzymes en souffrance'
        : v.a < 15
          ? "Obscurité : phase claire à l'arrêt"
          : 'Photons captés, eau cassée, oxygène libéré',
  reading: (v) =>
    v.has('dcmu')
      ? "Sans photosystème II, l'eau n'est plus cassée : plus d'électrons, plus d'ATP ni de NADPH. Le cycle de Calvin s'arrête faute de carburant, même en plein soleil."
      : v.has('heat')
        ? 'La chaleur fait fermer les stomates pour limiter les pertes d’eau. Le CO₂ entre moins bien et les enzymes se dénaturent : la courbe redescend alors que la lumière n’a pas bougé.'
        : v.a >= 80 && v.b <= 30
          ? "La lumière est au maximum mais la courbe plafonne : c'est le CO₂ qui limite, pas les photons. Monte le CO₂ pour le vérifier."
          : v.a >= 75
            ? 'La courbe sature : au-delà d’un certain éclairement, ajouter des photons ne donne plus de sucre.'
            : 'La production suit la lumière, mais pas proportionnellement. Monte le curseur par paliers et regarde où la courbe cesse de répondre.',
  stats: [
    { label: 'Point de saturation', value: () => 'vers 75 % de lumière' },
    {
      label: 'Facteur limitant',
      value: (v) =>
        v.has('dcmu') ? 'photosystème II' : v.a < 40 ? 'lumière' : v.b < 40 ? 'CO₂' : 'aucun',
    },
    {
      label: 'Oxygène dégagé',
      value: (v) => (v.has('dcmu') ? 'nul' : `${Math.round(v.now * 0.9)} %`),
    },
    { label: 'Rendement', value: (v) => `${Math.round(v.now)} %` },
  ],
  probes: [
    { text: 'Au-delà de 75 % de lumière, la courbe ne monte presque plus.', done: (v) => v.a >= 85 },
    {
      text: "À lumière forte et CO₂ bas, c'est le CO₂ qui limite.",
      done: (v) => v.a >= 80 && v.b <= 30,
    },
    {
      text: 'Bloquer le photosystème II arrête tout, même en plein soleil.',
      done: (v) => v.has('dcmu'),
    },
    {
      text: 'La chaleur fait baisser la courbe sans toucher à la lumière.',
      done: (v) => v.has('heat'),
    },
  ],
  caveat:
    'Courbe de réponse à la lumière schématique : saturation, puis limitation par le CO₂ et par la température.',
}
