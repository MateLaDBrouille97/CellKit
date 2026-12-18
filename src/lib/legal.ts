/**
 * Identité de l'éditeur et dates, pour la page /mentions.
 * Les champs laissés vides s'affichent « à compléter » sur la page : ils sont
 * à remplir avant une mise en ligne publique.
 */
export const LEGAL = {
  editeur: 'ÖTOMATA AGENCY',
  forme: '',
  neq: '',
  adresse: '',
  responsable: '',
  courriel: '',
  telephone: '',
  site: '',
  /** Hébergeur des pages. Vide = à compléter. */
  hebergeur: 'Vercel Inc.',
  hebergeurAdresse: '440 N Barranca Avenue #4133, Covina, CA 91723, USA — vercel.com',
  majLe: '11 décembre 2026',
  majLeEn: '11 December 2026',
}

/** Un champ vide devient un repère visible plutôt qu'un blanc silencieux. */
export const champ = (v: string, en: boolean) => v || (en ? '[to be completed]' : '[à compléter]')
