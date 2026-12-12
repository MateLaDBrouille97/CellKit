import { CATALOG } from '@/lib/catalog'

/**
 * Où vit chaque atelier dans l'application, maintenant que le catalogue a
 * disparu. Chaque atelier a :
 * - un lieu : le compartiment de la cellule (ou l'organe) où on le trouve ;
 * - un parent : là où l'on « remonte » quand on en sort ;
 * - des liens : les pages où il sert d'explication (pathologies, planches…).
 * Et chaque page qui en a besoin pointe vers lui (cellule, organe, tissu,
 * pathologie, planche), pour qu'on y arrive par le chemin naturel.
 */
export interface Lien { to: string; label: string }
export interface Atelier {
  route: string
  titre: string
  verbe: string
  resume: string
  /** Le compartiment, pour ranger la page Molécule. */
  lieu: 'Noyau' | 'Ribosomes et réticulum' | 'Membrane' | 'Organites' | 'Défense et microbes' | 'Cellules entières'
  parent: Lien
  liens: Lien[]
  image: string | null
  tint: string
}

const depuis = (route: string) => CATALOG.find((e) => e.route === route)

const base = (route: string, lieu: Atelier['lieu'], parent: Lien, liens: Lien[]): Atelier => {
  const e = depuis(route)
  return {
    route, lieu, parent, liens,
    titre: e?.title ?? route, verbe: e?.verb ?? 'Ouvrir', resume: e?.tagline ?? '',
    image: e?.image ?? (route === '/demonter' ? '/thumbs/cell_cellule_animale.webp' : null), tint: e?.tint ?? '#EFE9DE',
  }
}

export const ATELIERS_KITS: Atelier[] = [
  base('/chromosome', 'Noyau', { to: '/cellule?type=animale&focus=noyau', label: 'Le noyau' }, [
    { to: '/division', label: 'La division' }, { to: '/planche/xx-xy', label: 'XX ou XY' }, { to: '/pathologie/gonades/6', label: 'Klinefelter (47,XXY)' },
  ]),
  base('/crispr', 'Noyau', { to: '/cellule?type=animale&focus=noyau', label: 'Le noyau' }, [
    { to: '/methodes', label: 'Les méthodes' }, { to: '/pathologie/sternum/1', label: 'Drépanocytose (une lettre de HBB)' }, { to: '/pathologie/poumon/0', label: 'Mucoviscidose (CFTR)' },
  ]),
  { route: '/proteines', titre: 'Atelier protéique', verbe: 'Écrire une séquence', resume: 'De l’ADN à l’ARN, du ribosome à la protéine repliée : écris une séquence, regarde la forme qui en sort.', lieu: 'Ribosomes et réticulum', parent: { to: '/cellule?type=animale&focus=er', label: 'Le réticulum' }, liens: [{ to: '/insuline', label: 'Insuline' }, { to: '/anticorps', label: 'Anticorps' }], image: '/thumbs/cell_animale_er.webp', tint: '#E8EEF4' },
  base('/insuline', 'Ribosomes et réticulum', { to: '/cellule?type=animale&focus=er', label: 'Le réticulum' }, [
    { to: '/organe/foie', label: 'Le foie (sa cible)' }, { to: '/organe/quadriceps', label: 'Le muscle (sa cible)' }, { to: '/pathologie/rein/1', label: 'Rein du diabétique' },
  ]),
  base('/membrane', 'Membrane', { to: '/cellule?type=animale&focus=membrane', label: 'La membrane' }, [
    { to: '/pathologie/poumon/0', label: 'Mucoviscidose (canal CFTR)' }, { to: '/pathologie/coeur/2', label: 'QT long (canal potassique)' }, { to: '/pathologie/cerveau/2', label: 'Épilepsie (canaux du neurone)' },
  ]),
  base('/mitochondrie', 'Organites', { to: '/cellule?type=animale&focus=mito', label: 'La mitochondrie dans sa cellule' }, [
    { to: '/tissu/myocarde', label: 'Le myocarde, gros consommateur' }, { to: '/tissu/muscle', label: 'Le muscle squelettique' },
  ]),
  base('/chloroplaste', 'Organites', { to: '/cellule?type=vegetale&focus=chloro', label: 'Le chloroplaste dans sa cellule' }, [
    { to: '/tissu/parenchyme', label: 'Le mésophylle' }, { to: '/organe/feuille', label: 'La feuille' },
  ]),
  base('/anticorps', 'Défense et microbes', { to: '/tissu/moelle', label: 'La moelle osseuse' }, [
    { to: '/planche/vaccin', label: 'Le trajet d’un vaccin' }, { to: '/pathologie/quadriceps/1', label: 'Myasthénie (auto-anticorps)' }, { to: '/virus', label: 'Virus' },
  ]),
  base('/virus', 'Défense et microbes', { to: '/cellule?type=animale', label: 'La cellule qu’il infecte' }, [
    { to: '/planche/vaccin', label: 'Le trajet d’un vaccin' }, { to: '/anticorps', label: 'Anticorps' }, { to: '/pathologie/feuille/1', label: 'Un virus de plante (mosaïque)' },
  ]),
  base('/bacterie', 'Défense et microbes', { to: '/cellule?type=bacterienne', label: 'La cellule bactérienne' }, [
    { to: '/organe/colonie', label: 'Une colonie' }, { to: '/pathologie/estomac/0', label: 'Ulcère (H. pylori)' }, { to: '/pathologie/intestin/0', label: 'Maladie de Crohn' }, { to: '/petase', label: 'PETase' },
  ]),
  base('/petase', 'Défense et microbes', { to: '/cellule?type=bacterienne', label: 'La bactérie qui la fabrique' }, [
    { to: '/bacterie', label: 'Bactérie' }, { to: '/proteines', label: 'Atelier protéique' },
  ]),
  base('/demonter', 'Cellules entières', { to: '/cellule?type=animale', label: 'La cellule animale' }, [
    { to: '/mitochondrie', label: 'Mitochondrie' }, { to: '/membrane', label: 'Membrane' }, { to: '/proteines', label: 'Atelier protéique' },
  ]),
  base('/neurone', 'Cellules entières', { to: '/tissu/cortex', label: 'Le cortex' }, [
    { to: '/organe/cerveau', label: 'Le cerveau' }, { to: '/membrane', label: 'Membrane et canaux' }, { to: '/pathologie/cerveau/2', label: 'Épilepsie' },
  ]),
]

export const atelierDe = (pathname: string) =>
  ATELIERS_KITS.find((a) => pathname === a.route || (a.route === '/demonter' && pathname === '/etabli'))

/** Chaque organite de la cellule ouvre son atelier, au lieu d'un établi générique. */
export const ATELIER_DE_L_ELEMENT: Record<string, { to: string; label: string }> = {
  noyau: { to: '/chromosome', label: 'Chromosome' },
  nucleoide: { to: '/bacterie', label: 'Bactérie' },
  plasmide: { to: '/bacterie', label: 'Bactérie' },
  mito: { to: '/mitochondrie', label: 'Mitochondrie' },
  chloro: { to: '/chloroplaste', label: 'Chloroplaste' },
  membrane: { to: '/membrane', label: 'Membrane et canaux' },
  er: { to: '/proteines', label: 'Atelier protéique' },
  ribosomes: { to: '/proteines', label: 'Atelier protéique' },
  golgi: { to: '/proteines', label: 'Atelier protéique' },
  paroi: { to: '/bacterie', label: 'Bactérie' },
  flagelles: { to: '/bacterie', label: 'Bactérie' },
  pili: { to: '/bacterie', label: 'Bactérie' },
  lyso: { to: '/demonter', label: 'Démonter la cellule' },
}

/** Les ateliers utiles depuis une planche. */
export const ATELIERS_DE_LA_PLANCHE: Record<string, Lien[]> = {
  vaccin: [{ to: '/anticorps', label: 'Anticorps' }, { to: '/virus', label: 'Virus' }],
  'xx-xy': [{ to: '/chromosome', label: 'Chromosome' }],
  spermatogenese: [{ to: '/chromosome', label: 'Chromosome' }, { to: '/division', label: 'La méiose' }],
  ovocytes: [{ to: '/division', label: 'La méiose' }],
  divisions: [{ to: '/division', label: 'La mitose en détail' }],
  differenciation: [{ to: '/planche/divisions', label: 'Les premières divisions' }],
  doliprane: [{ to: '/pathologie/foie/2', label: 'Surdosage en paracétamol' }, { to: '/organe/cerveau', label: 'Le cerveau' }],
  pollen: [{ to: '/tissu/sporogene', label: 'Le tissu sporogène' }, { to: '/division', label: 'La méiose' }],
}

/** Les ateliers utiles depuis une pathologie (clé organe/indice). */
export const ATELIERS_DE_LA_PATHOLOGIE: Record<string, Lien[]> = {
  'poumon/0': [{ to: '/membrane', label: 'Le canal dans la membrane' }],
  'coeur/2': [{ to: '/membrane', label: 'Les canaux de la membrane' }],
  'cerveau/2': [{ to: '/neurone', label: 'Un neurone et ses décharges' }, { to: '/membrane', label: 'Les canaux' }],
  'quadriceps/1': [{ to: '/anticorps', label: 'Anticorps' }],
  'rein/1': [{ to: '/insuline', label: 'Insuline' }],
  'feuille/1': [{ to: '/virus', label: 'Virus' }],
  'estomac/0': [{ to: '/bacterie', label: 'Bactérie' }],
  'intestin/0': [{ to: '/bacterie', label: 'Bactérie' }],
  'sternum/1': [{ to: '/chromosome', label: 'Gènes et chromosomes' }, { to: '/crispr', label: 'Modifier un gène (CRISPR)' }],
  'sternum/0': [{ to: '/chromosome', label: 'La translocation 9;22' }],
  'gonades/0': [{ to: '/planche/endometriose', label: 'Les foyers au fil du cycle' }, { to: '/planche/cycle', label: 'Le cycle menstruel' }],
  'gonades/1': [{ to: '/tissu/ovaire', label: 'Le développement d’un follicule' }, { to: '/planche/cycle', label: 'Le cycle menstruel' }],
  'gonades/3': [{ to: '/planche/cycle', label: 'L’endomètre au fil du cycle' }],
  'gonades/6': [{ to: '/chromosome', label: 'Le chromosome en trop' }],
  'gonades/5': [{ to: '/chromosome', label: 'Le chromosome Y' }],
  'foie/2': [{ to: '/planche/doliprane', label: 'Le trajet d’un Doliprane' }],
}
