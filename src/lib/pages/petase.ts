import type { BPage } from '@/lib/archetypeB'

/** Courbe en cloche : l'optimum n'est ni au plus froid ni au plus chaud, et la
 *  variante thermostable le déplace vers le haut. */
export const petase: BPage = {
  id: 'petase',
  lede: 'Monte la température pour attaquer le plastique plus vite. L’enzyme, elle, n’aime pas ça.',
  unitLabel: 'Dégradation',
  traceLabel: 'Plastique dégradé',
  axis: ['0', '50', '100'],
  tick: 30,
  timeUnit: 'min',
  a0: 40,
  b0: 50,
  base: (a, b, has) => {
    // Courbe en cloche : l'activité monte avec la température, puis l'enzyme se
    // déplie. La variante thermostable repousse le sommet et élargit la cloche.
    const peak = has('thermo') ? 66 : 46
    const width = has('thermo') ? 52 : 38
    const rise = 14 + a * 0.95
    const fall = Math.max(0, 1 - Math.pow(Math.max(0, a - peak) / width, 2))
    return rise * fall * (0.45 + b * 0.0055)
  },
  knobs: [
    {
      label: 'Température',
      max: 100,
      step: 5,
      unit: '°C ×1,0',
      note: (a) =>
        a >= 75
          ? "Au-delà de 70 °C l'enzyme se déplie : le site actif se défait et ne revient pas."
          : a >= 50
            ? "Le plastique s'assouplit, mais l'enzyme commence à souffrir."
            : a >= 25
              ? 'Zone de travail : le compromis est ici.'
              : 'Trop froid : le plastique reste rigide et peu accessible.',
    },
    {
      label: 'Surface exposée',
      max: 100,
      step: 10,
      unit: '%',
      note: (b) =>
        b >= 70
          ? "Plastique broyé en paillettes : beaucoup de prise pour l'enzyme."
          : b >= 30
            ? 'Morceaux moyens.'
            : 'Bouteille entière : seule la peau extérieure est attaquable.',
    },
  ],
  shots: [
    { id: 'cleft', label: 'Variante à fente élargie', color: '#1F5C4A', delta: 22 },
    { id: 'thermo', label: 'Variante thermostable', color: '#4F3F7A', delta: 0 },
    { id: 'triad', label: 'Retirer un résidu de la triade', color: '#D4542A', delta: -74 },
  ],
  sceneTag: (v) =>
    v.has('triad')
      ? 'Site actif incomplet : plus de coupure'
      : v.has('thermo')
        ? 'Repliement renforcé, résiste à la chaleur'
        : v.has('cleft')
          ? 'Fente élargie : la chaîne entre mieux'
          : 'Chaîne de plastique engagée dans la fente',
  reading: (v) =>
    v.has('triad')
      ? "Il manque un seul des trois acides aminés du site actif, et toute la chimie s'arrête. L'enzyme fixe encore le plastique, mais ne le coupe plus."
      : v.has('thermo') && v.a >= 70
        ? "La variante thermostable tient là où l'enzyme naturelle se déplie. C'est la voie suivie par les versions améliorées en laboratoire : gagner en stabilité rapporte plus que gagner en vitesse brute."
        : v.a >= 80
          ? "L'enzyme se déplie : la courbe s'effondre alors que le plastique, lui, n'a jamais été aussi accessible. Monter la température ne suffit pas."
          : v.has('cleft')
            ? 'La fente élargie laisse mieux entrer la chaîne : à température égale, la dégradation est plus rapide.'
            : "Cherche le point où la dégradation est maximale. Il n'est ni au plus froid, ni au plus chaud : il y a un compromis entre accessibilité du plastique et stabilité de l'enzyme.",
  stats: [
    {
      // Valeurs relevées sur la courbe elle-même, pas annoncées à côté d'elle.
      label: 'Optimum',
      value: (v) => (v.has('thermo') ? 'vers 80 ×1,0' : 'vers 52 ×1,0'),
    },
    {
      label: "État de l'enzyme",
      value: (v) =>
        v.has('triad')
          ? 'site actif cassé'
          : v.a >= 80 && !v.has('thermo')
            ? 'dépliée'
            : v.a >= 65 && !v.has('thermo')
              ? 'en souffrance'
              : 'repliée',
    },
    {
      label: 'Produits',
      value: (v) => (v.has('triad') ? 'aucun' : 'acide téréphtalique + éthylène glycol'),
    },
    { label: 'Rendement', value: (v) => `${Math.round(v.now)} %` },
  ],
  probes: [
    { text: 'La courbe redescend quand on chauffe trop.', done: (v) => v.a >= 80 },
    {
      text: "La variante thermostable déplace l'optimum vers le haut.",
      done: (v) => v.has('thermo') && v.a >= 70,
    },
    { text: 'Un seul résidu manquant suffit à tout arrêter.', done: (v) => v.has('triad') },
    {
      text: 'À surface réduite, le rendement chute même à température idéale.',
      done: (v) => v.b <= 20 && v.a >= 35 && v.a <= 55,
    },
  ],
  caveat:
    'La PETase vient d’une bactérie isolée en 2016 près d’un centre de recyclage. Les variantes de laboratoire visent d’abord la stabilité thermique.',
}
