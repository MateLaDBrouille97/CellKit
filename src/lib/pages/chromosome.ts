import type { BPage } from '@/lib/archetypeB'

/** L'échelle de compaction : 1 ×, 6 ×, 1 000 ×, 10 000 ×, avec les largeurs
 *  réelles 2, 11, 30 et 700 nm. */
export const chromosome: BPage = {
  id: 'chromosome',
  lede: 'Deux mètres d’ADN dans six micromètres. Remonte les niveaux de repliement et regarde le facteur grimper.',
  unitLabel: 'Compaction',
  traceLabel: 'Degré de condensation',
  axis: ['nu', 'fibre', 'métaphase'],
  tick: 1.5,
  timeUnit: 'min',
  a0: 40,
  b0: 70,
  base: (a, b) => a * 0.88 + b * 0.1,
  knobs: [
    {
      label: 'Niveau de repliement',
      max: 100,
      step: 10,
      unit: '%',
      note: (a) =>
        a >= 80
          ? 'Chromosome métaphasique : compaction maximale, visible au microscope optique.'
          : a >= 50
            ? 'Fibre de chromatine repliée en boucles.'
            : a >= 20
              ? "Chapelet de nucléosomes : l'ADN fait un tour et demi autour de chaque histone."
              : 'ADN nu : deux nanomètres de large.',
    },
    {
      label: 'Cohésion des chromatides',
      max: 100,
      step: 10,
      unit: '%',
      note: (b) =>
        b >= 60
          ? 'Les deux chromatides tiennent ensemble au centromère.'
          : 'Cohésion faible : risque de séparation prématurée.',
    },
  ],
  shots: [
    { id: 'spindle', label: 'Attacher le fuseau', color: '#4F3F7A', delta: 12 },
    { id: 'check', label: 'Désactiver le point de contrôle', color: '#D4542A', delta: -18 },
    { id: 'anaphase', label: 'Déclencher la séparation', color: '#1F5C4A', delta: -40 },
  ],
  sceneTag: (v) =>
    v.has('anaphase')
      ? 'Chromatides tirées vers les deux pôles'
      : v.has('spindle')
        ? 'Fuseau accroché aux centromères'
        : v.a < 25
          ? 'ADN déroulé, nucléosomes visibles'
          : 'Chromatine en cours de condensation',
  reading: (v) =>
    v.has('anaphase') && v.has('check')
      ? "La séparation s'est faite sans vérification. Si une chromatide n'était pas correctement attachée, une cellule fille reçoit un chromosome en trop et l'autre en moins."
      : v.has('anaphase')
        ? 'Les chromatides se séparent et partent chacune vers un pôle. Chaque cellule fille reçoit une copie complète.'
        : v.has('check')
          ? "Sans point de contrôle, rien ne retarde la division en cas d'erreur d'attachement."
          : v.a >= 80
            ? "À compaction maximale, l'ADN est environ dix mille fois plus court qu'étiré. C'est ce qui rend le chromosome visible au microscope optique."
            : v.a < 25
              ? "À ce niveau, on voit le chapelet : l'ADN s'enroule d'un tour et demi autour de chaque octamère d'histones."
              : 'Monte le curseur de repliement par paliers et regarde le facteur de compaction : il ne progresse pas linéairement.',
  stats: [
    {
      label: 'Facteur de compaction',
      value: (v) =>
        v.a >= 80 ? '≈ 10 000 ×' : v.a >= 50 ? '≈ 1 000 ×' : v.a >= 20 ? '≈ 6 ×' : '1 ×',
    },
    {
      label: 'Largeur apparente',
      value: (v) => (v.a >= 80 ? '700 nm' : v.a >= 50 ? '30 nm' : v.a >= 20 ? '11 nm' : '2 nm'),
    },
    { label: 'Visible au microscope', value: (v) => (v.a >= 80 ? 'oui, optique' : 'non') },
    {
      label: 'Partage',
      value: (v) =>
        v.has('anaphase') && v.has('check')
          ? 'risque d’anomalie'
          : v.has('anaphase')
            ? 'correct'
            : 'en attente',
    },
  ],
  probes: [
    {
      text: 'La compaction passe de 6 à 10 000 fois entre le chapelet et la métaphase.',
      done: (v) => v.a >= 80,
    },
    { text: 'À faible repliement, on distingue les nucléosomes.', done: (v) => v.a < 25 },
    {
      text: 'Sans point de contrôle, la division se poursuit malgré les erreurs.',
      done: (v) => v.has('check') && v.has('anaphase'),
    },
    {
      text: 'Une cohésion faible fait partir les chromatides trop tôt.',
      done: (v) => v.b <= 20 && v.has('anaphase'),
    },
  ],
  caveat:
    'Ordres de grandeur réels : ADN nu 2 nm, nucléosome 11 nm, fibre 30 nm, chromosome métaphasique environ 700 nm.',
}
