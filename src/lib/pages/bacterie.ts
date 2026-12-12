import type { BPage } from '@/lib/archetypeB'

/** Arrêter le traitement trop tôt fait repartir la population, et ce qui
 *  repousse est résistant. */
export const bacterie: BPage = {
  id: 'bacterie',
  lede: 'Lance une culture, ajoute l’antibiotique quand tu veux, et regarde ce que fait la population.',
  unitLabel: 'Population',
  traceLabel: 'Densité de la culture',
  axis: ['0', '50', '100'],
  tick: 4,
  timeUnit: 'min',
  a0: 80,
  b0: 0,
  base: (a, b) => 18 + a * 0.72 + b * 0.1,
  knobs: [
    {
      label: 'Richesse du milieu',
      max: 100,
      step: 10,
      unit: '%',
      note: (a) =>
        a >= 70
          ? 'Milieu riche : division possible toutes les vingt minutes.'
          : a >= 30
            ? 'Milieu pauvre : la division ralentit.'
            : 'Famine : la population stagne.',
    },
    {
      label: 'Part de porteurs de plasmide',
      max: 100,
      step: 10,
      unit: '%',
      note: (b) =>
        b >= 50
          ? 'La majorité porte déjà le gène de résistance.'
          : b > 0
            ? 'Quelques porteurs seulement, mais ils suffisent à repartir.'
            : 'Population entièrement sensible.',
    },
  ],
  shots: [
    { id: 'atb', label: 'Antibiotique', color: '#D4542A', delta: -56 },
    { id: 'stop', label: 'Arrêt du traitement', color: '#A8761F', delta: 34 },
    { id: 'conj', label: 'Échange de plasmides', color: '#4F3F7A', delta: 26 },
  ],
  sceneTag: (v) =>
    v.has('conj')
      ? 'Plasmides transmis de cellule à cellule'
      : v.has('stop')
        ? 'Traitement interrompu : les survivants repartent'
        : v.has('atb')
          ? 'Paroi attaquée, division bloquée'
          : 'Division active, chromosome copié puis partagé',
  reading: (v) =>
    v.has('atb') && v.has('stop')
      ? "Le traitement s'est arrêté trop tôt. Les survivants, qui portaient déjà la résistance, repartent et occupent tout le milieu. La population qui repousse est maintenant résistante en entier."
      : v.has('conj')
        ? "Les bactéries s'échangent leurs plasmides directement. Le gène de résistance se répand sans qu'aucune mutation nouvelle n'apparaisse."
        : v.has('atb') && v.b >= 40
          ? "L'antibiotique ne fait presque rien : une grande part de la population porte déjà le plasmide qui le neutralise."
          : v.has('atb')
            ? "L'antibiotique bloque la construction de la paroi : les cellules sensibles cessent de se diviser et la densité chute."
            : "La population double tant qu'il y a de quoi manger. Ajoute l'antibiotique, puis arrête-le avant la fin : regarde ce qui repousse.",
  stats: [
    {
      label: 'Temps de doublement',
      value: (v) => (v.a >= 70 ? '≈ 20 min' : v.a >= 30 ? '≈ 45 min' : 'très long'),
    },
    {
      label: 'Part résistante',
      value: (v) =>
        v.has('conj')
          ? `${Math.min(100, v.b + 45)} %`
          : v.has('atb')
            ? 'en hausse'
            : `${v.b} %`,
    },
    { label: 'Densité', value: (v) => `${Math.round(v.now)} %` },
    {
      label: 'Issue',
      value: (v) =>
        v.has('atb') && v.has('stop')
          ? 'rechute résistante'
          : v.has('atb') && v.b < 20
            ? 'population contrôlée'
            : v.has('atb')
              ? 'sélection en cours'
              : 'croissance libre',
    },
  ],
  probes: [
    {
      text: 'Arrêter le traitement trop tôt fait repartir la population.',
      done: (v) => v.has('atb') && v.has('stop'),
    },
    {
      text: "Avec beaucoup de porteurs, l'antibiotique ne fait presque rien.",
      done: (v) => v.has('atb') && v.b >= 40,
    },
    {
      text: 'La résistance peut se transmettre sans nouvelle mutation.',
      done: (v) => v.has('conj'),
    },
    {
      text: 'En milieu pauvre, la population plafonne même sans traitement.',
      done: (v) => v.a <= 20,
    },
  ],
  caveat:
    'Courbe de croissance schématique. Dans de bonnes conditions, certaines bactéries doublent toutes les vingt minutes.',
}
