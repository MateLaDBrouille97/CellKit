import type { BPage } from '@/lib/archetypeB'

/** Protocole réel de respirométrie : oligomycine, découpleur, puis roténone. */
export const mitochondrie: BPage = {
  id: 'mitochondrie',
  lede: "Injecte les inhibiteurs un par un et lis la consommation d'oxygène. C'est le protocole réel de respirométrie.",
  unitLabel: 'O₂',
  traceLabel: "Consommation d'oxygène",
  axis: ['0', '50', '100'],
  tick: 0.6,
  timeUnit: 'min',
  a0: 70,
  b0: 60,
  base: (a, b) => 28 + a * 0.35 + b * 0.12,
  knobs: [
    {
      label: 'Carburant disponible',
      max: 100,
      step: 10,
      unit: '%',
      note: (a) =>
        a >= 70
          ? 'Glucose en abondance : la chaîne tourne à plein.'
          : a >= 30
            ? 'Apport limité : la chaîne ralentit.'
            : "À jeun : plus grand-chose à oxyder.",
    },
    {
      label: 'Densité de crêtes',
      max: 100,
      step: 10,
      unit: '%',
      note: (b) =>
        b >= 70
          ? 'Beaucoup de surface interne, donc beaucoup de machines installées.'
          : "Moins de crêtes, moins d'ATP synthases : le plafond baisse.",
    },
  ],
  shots: [
    { id: 'oligo', label: "Bloqueur de l'ATP synthase", color: '#4F3F7A', delta: -34 },
    { id: 'fccp', label: 'Découpleur de membrane', color: '#D4542A', delta: 46 },
    { id: 'rot', label: 'Bloqueur de la chaîne', color: '#1F5C4A', delta: -70 },
  ],
  sceneTag: (v) =>
    v.has('rot')
      ? "Chaîne respiratoire à l'arrêt"
      : v.has('fccp')
        ? "Protons qui refluent librement : chaleur, pas d'ATP"
        : v.has('oligo')
          ? 'Turbine bloquée, gradient saturé'
          : 'Électrons en transit, protons pompés',
  reading: (v) =>
    v.has('rot')
      ? "Les électrons ne circulent plus du tout : la consommation d'oxygène tombe au plancher. C'est le niveau de fuite, non mitochondrial."
      : v.has('fccp')
        ? "Regarde bien : la consommation d'oxygène MONTE alors que l'ATP s'effondre. Le découpleur ouvre un passage parallèle aux protons, qui reviennent sans faire tourner la turbine. L'énergie part en chaleur."
        : v.has('oligo')
          ? "La turbine est bloquée, les protons s'accumulent et la chaîne ralentit d'elle-même. Ce qui reste mesure la fuite de protons à travers la membrane."
          : "Les électrons descendent la chaîne, les protons sont pompés, la turbine fabrique l'ATP. Injecte le bloqueur de l'ATP synthase, puis le découpleur : l'ordre compte.",
  stats: [
    {
      label: 'Respiration basale',
      value: (v) => `${Math.round(28 + v.a * 0.35 + v.b * 0.12)} %`,
    },
    { label: "Part liée à l'ATP", value: (v) => (v.has('oligo') ? 'mesurée' : 'à mesurer') },
    {
      label: 'Capacité maximale',
      value: (v) => (v.has('fccp') ? `${Math.round(v.now)} %` : 'injecte le découpleur'),
    },
    { label: 'Fuite de protons', value: (v) => (v.has('rot') ? 'isolée' : '—') },
  ],
  probes: [
    {
      text: "Le découpleur fait monter l'oxygène et chuter l'ATP en même temps.",
      done: (v) => v.has('fccp'),
    },
    {
      text: "Bloquer l'ATP synthase ne met pas la consommation à zéro.",
      done: (v) => v.has('oligo'),
    },
    { text: 'Bloquer la chaîne, lui, met tout au plancher.', done: (v) => v.has('rot') },
    {
      text: 'Moins de crêtes abaisse le plafond, même avec du carburant à volonté.',
      done: (v) => v.b <= 30 && v.a >= 80,
    },
  ],
  caveat:
    "Tracé schématique inspiré des essais de respirométrie, où l'on injecte oligomycine, découpleur puis roténone dans cet ordre.",
}
