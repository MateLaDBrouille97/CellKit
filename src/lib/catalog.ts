/** L'index des douze pages. C'est la seule source de la numérotation :
 *  les pages lisent leur numéro ici, donc il ne peut pas diverger. */
export interface CatalogEntry {
  id: string
  num: string
  title: string
  category: 'Cellule' | 'Organites' | 'Protéines' | 'Noyau' | 'Microbes'
  /** Le verbe de la page : ce que l'utilisateur y fait. */
  verb: string
  tagline: string
  route: string
  /** Rendu servi depuis public/renders, ou null pour la cellule. */
  image: string | null
  alt: string
  /** Aplat de fond du rendu sur la carte. */
  tint: string
  /** Mise en avant sur le catalogue. */
  lead?: string
}

export const CATALOG: CatalogEntry[] = [
  {
    id: 'cellule',
    num: '01',
    title: 'Cellule animale',
    category: 'Cellule',
    verb: 'Démonter',
    tagline: 'Huit compartiments en marche. Retire-en un et regarde ce qui casse.',
    route: '/demonter',
    image: null,
    alt: 'Cellule animale en coupe avec ses huit compartiments',
    tint: '#EFE9DE',
    lead: 'Commençons par là',
  },
  {
    id: 'neurone',
    num: '02',
    title: 'Neurone',
    category: 'Cellule',
    verb: 'Stimuler',
    tagline: 'Monte le stimulus jusqu’au seuil. En dessous, rien ne part.',
    route: '/neurone',
    image: '/renders/neurone.webp',
    alt: 'Neurone : soma, dendrites, axone myélinisé et terminaisons',
    tint: '#E9E6F0',
  },
  {
    id: 'mitochondrie',
    num: '03',
    title: 'Mitochondrie',
    category: 'Organites',
    verb: 'Injecter',
    tagline: 'Trois injections, dans l’ordre du protocole réel.',
    route: '/mitochondrie',
    image: '/renders/mitochondrie.webp',
    alt: 'Mitochondrie en coupe : deux membranes, crêtes et ATP synthases',
    tint: '#F2E6DC',
  },
  {
    id: 'chloroplaste',
    num: '04',
    title: 'Chloroplaste',
    category: 'Organites',
    verb: 'Éclairer',
    tagline: 'Double la lumière et vois la courbe refuser de suivre.',
    route: '/chloroplaste',
    image: '/renders/chloroplaste.webp',
    alt: 'Chloroplaste en coupe : thylakoïdes empilés en granums',
    tint: '#E4ECDD',
  },
  {
    id: 'membrane',
    num: '05',
    title: 'Membrane & canaux',
    category: 'Cellule',
    verb: 'Titrer',
    tagline: 'Coupe les pompes et chronomètre la chute du potentiel.',
    route: '/membrane',
    image: '/renders/membrane.webp',
    alt: 'Bicouche lipidique avec une aquaporine et une pompe',
    tint: '#F2EADD',
  },
  {
    id: 'insuline',
    num: '06',
    title: 'Insuline',
    category: 'Protéines',
    verb: 'Muter',
    tagline: 'Casse un pont, inverse deux résidus, présente-la au récepteur.',
    route: '/insuline',
    image: '/renders/insuline.webp',
    alt: 'Insuline : chaînes A et B reliées par des ponts disulfure',
    tint: '#F2E4DC',
  },
  {
    id: 'anticorps',
    num: '07',
    title: 'Anticorps',
    category: 'Protéines',
    verb: 'Sélectionner',
    tagline: 'Deux mutations de la cible suffisent à le faire décrocher.',
    route: '/anticorps',
    image: '/renders/anticorps.webp',
    alt: 'Immunoglobuline G en Y avec ses chaînes lourdes et légères',
    tint: '#E3E9F2',
  },
  {
    id: 'petase',
    num: '08',
    title: 'PETase',
    category: 'Protéines',
    verb: 'Concevoir',
    tagline: 'L’optimum n’est ni au plus froid ni au plus chaud.',
    route: '/petase',
    image: '/renders/petase.webp',
    alt: 'Enzyme PETase avec sa triade catalytique et une chaîne de PET',
    tint: '#E1ECE5',
  },
  {
    id: 'crispr',
    num: '09',
    title: 'CRISPR-Cas9',
    category: 'Noyau',
    verb: 'Écrire',
    tagline: 'Tape vingt lettres. La Cas9 ira là où elles l’emmènent.',
    route: '/crispr',
    image: '/renders/crispr.webp',
    alt: 'Protéine Cas9 posée sur une double hélice d’ADN avec son ARN guide',
    tint: '#E1ECE5',
  },
  {
    id: 'chromosome',
    num: '10',
    title: 'Chromosome',
    category: 'Noyau',
    verb: 'Déplier',
    tagline: 'De deux nanomètres à sept cents, en quatre crans.',
    route: '/chromosome',
    image: '/renders/chromosome.webp',
    alt: 'Chromosome condensé et chapelet de nucléosomes',
    tint: '#E9E6F0',
  },
  {
    id: 'virus',
    num: '11',
    title: 'Virus',
    category: 'Microbes',
    verb: 'Emboîter',
    tagline: 'C’est la serrure qui décide, pas la clé.',
    route: '/virus',
    image: '/renders/virus.webp',
    alt: 'Particule virale : capside, enveloppe et spicules autour d’un génome',
    tint: '#E9E6F0',
  },
  {
    id: 'bacterie',
    num: '12',
    title: 'Bactérie',
    category: 'Microbes',
    verb: 'Cultiver',
    tagline: 'Arrête le traitement trop tôt et regarde ce qui repousse.',
    route: '/bacterie',
    image: '/renders/bacterie.webp',
    alt: 'Bactérie en coupe : paroi, chromosome circulaire, plasmides et flagelle',
    tint: '#F2EDDC',
  },
]

export const FILTERS = ['Tout', 'Cellule', 'Organites', 'Protéines', 'Noyau', 'Microbes'] as const

export function entry(id: string): CatalogEntry {
  const found = CATALOG.find((e) => e.id === id)
  if (!found) throw new Error(`Page inconnue au catalogue : ${id}`)
  return found
}
