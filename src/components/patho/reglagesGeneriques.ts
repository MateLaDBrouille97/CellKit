import type { Macro, ModePatho } from '@/components/patho/PathoScene'

/**
 * Les réglages des pathologies montrées sur le canevas commun (PathoScene).
 * Chaque source a été retrouvée dans PubMed (titre et DOI vérifiés) ; une
 * pathologie sans source vérifiée n'en affiche pas plutôt que d'en inventer.
 * Les étapes sont des repères pédagogiques, pas des stades cliniques officiels,
 * sauf mention contraire.
 */
export interface Facteur { id: string; label: string; poids: number }
export interface ReglageGenerique {
  mode: ModePatho
  variante: string
  /** Couleur des lésions visibles à la surface de l'organe ; absente si la maladie ne se voit pas de dehors. */
  lesion?: string
  /** Échelle de l'organe selon le stade (gonflement, atrophie). */
  taille?: (s: number) => number
  /** Ce que la maladie fait à l'organe entier, en phase avec le tissu. */
  macro?: Macro
  nom: string; min: number; max: number; depart: number; reperes: string[]
  lit: (v: number) => string
  stade: (v: number, on: Record<string, boolean>) => number
  facteurs: Facteur[]
  phrase: (stade: number, on: Record<string, boolean>) => string
  avertissement?: string
  sources: { titre: string; doi: string }[]
}

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Un curseur d'évolution de 0 à 4, et une phrase par étape. */
const evolution = (reperes: string[]) => ({ nom: 'Évolution', min: 0, max: 4, depart: 0, reperes, lit: (v: number) => reperes[Math.min(reperes.length - 1, Math.round(v * (reperes.length - 1) / 4))] })
const parEtape = (phrases: string[]) => (s: number) => phrases[Math.min(phrases.length - 1, Math.floor(s * (phrases.length - 1) / 4 + 0.0001))]
const direct = (v: number) => v

export const REGLAGES_GENERIQUES: Record<string, ReglageGenerique> = {
  /* ---------------------------------------------------------------- peau */
  'peau/0': {
    mode: 'tumeur', variante: 'melanome', lesion: '#3B2A24',
    macro: { lesions: 5 },
    ...evolution(['sain', 'en surface', 'invasif', 'métastases']),
    stade: (v, on) => Math.min(4, v * (on.uv ? 1.25 : 1)),
    facteurs: [{ id: 'uv', label: 'Coups de soleil répétés (UV)', poids: 0.25 }],
    phrase: parEtape([
      'Les mélanocytes, dans la couche basale de l’épiderme, fabriquent le pigment. Une mutation de BRAF (le plus souvent V600E) les pousse à proliférer.',
      'Phase horizontale : les cellules s’étalent le long de la couche basale ; la tache s’élargit, ses bords deviennent irréguliers.',
      'Phase verticale : des cellules franchissent la membrane basale et descendent dans le derme. L’épaisseur de la tumeur devient le facteur pronostique principal.',
      'Des cellules atteignent les vaisseaux et partent à distance : métastases.',
    ]),
    sources: [{ titre: 'Davies et al. 2002 : BRAF muté dans 66 % des mélanomes étudiés, une substitution dominante', doi: '10.1038/nature00766' }],
  },
  'peau/1': {
    mode: 'inflammation', variante: 'psoriasis', lesion: '#D9806E',
    macro: { lesions: 7 },
    ...evolution(['sain', 'poussée', 'plaque', 'plaque épaisse']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Peau normale : les kératinocytes montent de la couche basale à la surface en environ un mois.',
      'Des lymphocytes T activés gagnent le derme et libèrent des messagers inflammatoires (axe IL-23 / IL-17).',
      'Les kératinocytes se renouvellent en quelques jours : l’épiderme s’épaissit, la surface se couvre de squames.',
      'La plaque est épaisse, rouge (vaisseaux dilatés) et squameuse. Ce n’est pas contagieux.',
    ]),
    sources: [{ titre: 'Nair et al. 2006 : HLA-C (allèle Cw6) est le gène de susceptibilité PSORS1', doi: '10.1086/503821' }],
  },
  'peau/2': {
    mode: 'tumeur', variante: 'basal', lesion: '#E8D7CF',
    macro: { lesions: 2 },
    ...evolution(['sain', 'nid', 'nodule', 'ulcéré']),
    stade: direct, facteurs: [{ id: 'uv', label: 'Exposition solaire cumulée', poids: 0.2 }],
    phrase: parEtape([
      'Les cellules de la couche basale se divisent à la demande ; la voie Hedgehog est freinée par PTCH1.',
      'PTCH1 inactivé : la voie Hedgehog reste allumée, des nids de cellules basales bourgeonnent vers le derme.',
      'Un nodule perlé grandit lentement, sur des mois ou des années.',
      'Il peut s’ulcérer et détruire localement, mais donne très rarement des métastases.',
    ]),
    sources: [{ titre: 'Johnson et al. 1996 : PTCH, homologue humain de patched, muté dans le carcinome basocellulaire', doi: '10.1126/science.272.5268.1668' }],
  },
  /* ------------------------------------------------------------- cerveau */
  'cerveau/0': {
    mode: 'neuro', variante: 'alzheimer', taille: (s) => 1 - 0.08 * lisse(1.5, 4, s),
    macro: { teinte: '#B3A497', force: 0.55 },
    ...evolution(['sain', 'silencieux', 'troubles légers', 'démence']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Les neurones communiquent par leurs synapses (éclairs).',
      'Des années avant les symptômes, l’amyloïde β s’agrège hors des neurones en plaques (jaune).',
      'La protéine tau s’enchevêtre dans les neurones et se propage ; les synapses se perdent, la mémoire flanche.',
      'Les neurones meurent : le cerveau s’atrophie, d’abord l’hippocampe. Le risque dépend à 60-80 % de l’hérédité, APOE en tête.',
    ]),
    sources: [{ titre: 'Scheltens et al. 2021 : la maladie d’Alzheimer, état des connaissances (Lancet)', doi: '10.1016/S0140-6736(20)32205-4' }],
  },
  'cerveau/1': {
    mode: 'neuro', variante: 'parkinson',
    macro: { tremble: true, zone: { pos: [[0.12, -0.38, 0.02], [-0.12, -0.38, 0.02]], taille: 0.1, sain: '#2E2320', malade: '#D9BE78' } },
    ...evolution(['sain', 'début', 'symptômes', 'avancé']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Dans la substance noire, au fond du cerveau, des neurones pigmentés fabriquent la dopamine.',
      'L’α-synucléine s’agrège en corps de Lewy (rose) dans les neurones.',
      'Quand environ la moitié des neurones pigmentés a disparu, les symptômes moteurs apparaissent : lenteur, raideur, tremblement.',
      'La perte continue et touche d’autres régions. La surface du cerveau reste normale : c’est en coupe que la substance noire apparaît pâle (ici, vue par transparence).',
    ]),
    sources: [
      { titre: 'Polymeropoulos et al. 1997 : une mutation de l’α-synucléine dans des familles atteintes', doi: '10.1126/science.276.5321.2045' },
      { titre: 'Fearnley & Lees 1991 : environ 48 % de neurones pigmentés perdus dans la substance noire caudale aux premiers symptômes', doi: '10.1093/brain/114.5.2283' },
    ],
  },
  'cerveau/2': {
    mode: 'neuro', variante: 'epilepsie',
    macro: { rythme: 'decharge', altere: 'crise' },
    nom: 'Activité', min: 0, max: 4, depart: 0, reperes: ['normale', 'excitable', 'crise'], lit: (v) => v < 1.5 ? 'normale' : v < 3 ? 'excitable' : 'crise',
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Chaque neurone décharge à son rythme : l’activité est désynchronisée.',
      'Un canal ionique mal réglé (sodium SCN1A, potassium KCNQ2) rend le réseau trop excitable.',
      'Les neurones se mettent à décharger ensemble, de plus en plus vite : c’est la crise.',
    ]),
    sources: [
      { titre: 'Claes et al. 2001 : mutations de SCN1A dans l’épilepsie myoclonique sévère du nourrisson (Dravet)', doi: '10.1086/320609' },
      { titre: 'Singh et al. 1998 : KCNQ2, canal potassique muté dans une épilepsie du nouveau-né', doi: '10.1038/ng0198-25' },
    ],
  },
  /* ---------------------------------------------------------------- cœur */
  'coeur/0': {
    mode: 'muscle', variante: 'infarctus', lesion: '#B9ADA6',
    macro: { rythme: 'coeur', altere: 'faible', lesions: 3 },
    ...evolution(['sain', 'occlusion', 'nécrose', 'cicatrice']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Les coronaires nourrissent le muscle cardiaque.',
      'Une plaque de cholestérol se rompt, un caillot bouche l’artère.',
      'Privés d’oxygène, les cardiomyocytes en aval meurent en quelques heures (gris). Ils ne se divisent presque pas : ils ne seront pas remplacés.',
      'En quelques semaines, une cicatrice de collagène (blanche) prend leur place ; elle ne se contracte pas.',
    ]),
    avertissement: 'Douleur dans la poitrine qui dure : appelle les secours (911 au Canada, 15 en France, 112 en Europe).',
    sources: [{ titre: 'Cohen et al. 2006 : variants de PCSK9, LDL-cholestérol plus bas et moins de maladie coronaire', doi: '10.1056/NEJMoa054013' }],
  },
  'coeur/1': {
    mode: 'muscle', variante: 'hcm', taille: (s) => 1 + 0.12 * lisse(0.5, 3.5, s),
    macro: { rythme: 'coeur', teinte: '#8E3A33', force: 0.3 },
    ...evolution(['sain', 'porteur', 'hypertrophie', 'désorganisé']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Des cardiomyocytes alignés, qui se contractent ensemble.',
      'Une mutation d’un gène du sarcomère (MYH7, MYBPC3) est présente ; le cœur peut rester normal longtemps.',
      'Les cellules grossissent, la paroi du ventricule gauche s’épaissit.',
      'Les fibres se désorganisent et de la fibrose s’installe : risque de troubles du rythme.',
    ]),
    sources: [{ titre: 'Geisterfer-Lowrance et al. 1990 : une mutation de la chaîne lourde β de la myosine cardiaque', doi: '10.1016/0092-8674(90)90274-i' }],
  },
  'coeur/2': {
    mode: 'canal', variante: 'qt',
    macro: { rythme: 'coeur', altere: 'irregulier' },
    ...evolution(['normal', 'allongé', 'très allongé']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'À chaque battement, la cellule se dépolarise (elle s’allume) puis des canaux potassiques la ramènent au repos.',
      'Un canal potassique défaillant (KCNQ1, KCNH2) laisse sortir moins d’ions : la cellule reste allumée plus longtemps, l’intervalle QT de l’ECG s’allonge.',
      'Très allongé, il expose à des troubles du rythme soudains, parfois déclenchés par l’effort, l’émotion ou certains médicaments.',
    ]),
    sources: [{ titre: 'Wang et al. 1996 : KVLQT1 (KCNQ1), canal potassique muté dans le QT long', doi: '10.1038/ng0196-17' }],
  },
  /* -------------------------------------------------------------- poumon */
  'poumon/0': {
    mode: 'canal', variante: 'mucoviscidose', lesion: '#C9C36A',
    macro: { rythme: 'respire', altere: 'faible', lesions: 8, teinte: '#D8C59A', force: 0.3 },
    ...evolution(['sain', 'mucus épais', 'encombrement', 'infections']),
    stade: direct, facteurs: [{ id: 'modulateur', label: 'Modulateur de CFTR (traitement)', poids: 0 }],
    phrase: (s, on) => on.modulateur
      ? 'Les modulateurs aident la protéine CFTR mal repliée (F508del) à atteindre la membrane et à s’ouvrir : le chlorure repasse, le mucus s’hydrate, les cils le chassent mieux.'
      : parEtape([
        'Le canal CFTR fait sortir le chlorure ; l’eau suit et hydrate le mucus, que les cils évacuent.',
        'CFTR absent ou mal replié (F508del) : le chlorure ne sort plus (moins d’ions verts), le mucus se déshydrate.',
        'Le mucus épais colle aux cils, qui battent de plus en plus mal.',
        'Les bactéries s’installent dans ce mucus : infections répétées, inflammation, bronches abîmées.',
      ])(s),
    sources: [
      { titre: 'Riordan et al. 1989 : identification du gène de la mucoviscidose (CFTR)', doi: '10.1126/science.2475911' },
      { titre: 'Middleton et al. 2019 : elexacaftor-tezacaftor-ivacaftor chez les patients porteurs d’un allèle F508del', doi: '10.1056/NEJMoa1908639' }, { titre: 'Sly et al. 2013 : les bronches se dilatent tôt dans la mucoviscidose, souvent avant 3 ans', doi: '10.1056/NEJMoa1301725' },
    ],
  },
  'poumon/1': {
    mode: 'alveoles', variante: 'emphyseme', lesion: '#F1E6DE', taille: (s) => 1 + 0.1 * lisse(1, 4, s),
    macro: { rythme: 'respire', altere: 'faible', lesions: 8, teinte: '#B9A79E', force: 0.4 },
    ...evolution(['sain', 'inflammation', 'emphysème', 'sévère']),
    stade: direct, facteurs: [{ id: 'tabac', label: 'Tabac', poids: 0 }],
    phrase: parEtape([
      'Des millions d’alvéoles à paroi fine : la surface d’échange est immense.',
      'Des neutrophiles (violet) affluent, attirés par la fumée ; leur élastase digère les cloisons. L’α1-antitrypsine (gène SERPINA1) la freine normalement.',
      'Les cloisons cèdent : les alvéoles fusionnent en grandes poches, la surface d’échange chute.',
      'Le poumon distendu piège l’air ; l’essoufflement s’installe. Un déficit génétique en α1-antitrypsine (allèle Z) donne un emphysème précoce.',
    ]),
    sources: [{ titre: 'Stoller et Aboussouan 2005 : le déficit en α1-antitrypsine (Lancet)', doi: '10.1016/S0140-6736(05)66781-5' }],
  },
  'poumon/2': {
    mode: 'tumeur', variante: 'bronche', lesion: '#E8E2D2',
    macro: { rythme: 'respire', lesions: 2 },
    ...evolution(['sain', 'lésion', 'tumeur', 'métastases']),
    stade: (v, on) => Math.min(4, v * (on.tabac ? 1.2 : 1)),
    facteurs: [{ id: 'tabac', label: 'Tabac', poids: 0.2 }],
    phrase: parEtape([
      'Les cellules épithéliales des bronches accumulent des mutations, surtout sous l’effet du tabac.',
      'Une cellule gagne un moteur de croissance : mutation d’EGFR, de KRAS, ou fusion EML4-ALK.',
      'La tumeur grossit dans la paroi de la bronche et envahit le tissu voisin.',
      'Des cellules partent par les vaisseaux. Les tumeurs EGFR ou ALK répondent souvent à des inhibiteurs ciblés.',
    ]),
    sources: [
      { titre: 'Lynch et al. 2004 : mutations activatrices d’EGFR et réponse au géfitinib', doi: '10.1056/NEJMoa040938' },
      { titre: 'Soda et al. 2007 : identification de la fusion EML4-ALK', doi: '10.1038/nature05945' },
    ],
  },
  /* ------------------------------------------------------------ intestin */
  'intestin/0': {
    mode: 'inflammation', variante: 'crohn', lesion: '#C0392B',
    macro: { lesions: 6, teinte: '#B5463E', force: 0.25 },
    ...evolution(['sain', 'barrière', 'ulcères', 'granulomes']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'La barrière épithéliale sépare les bactéries de l’intestin du système immunitaire.',
      'Des variants de NOD2 modifient la reconnaissance des bactéries ; la barrière se fragilise.',
      'Les bactéries passent (vert), les cellules immunitaires affluent (violet) : inflammation, ulcères.',
      'Des granulomes se forment ; l’inflammation peut toucher toute l’épaisseur de la paroi, par segments.',
    ]),
    sources: [{ titre: 'Hugot et al. 2001 : association de variants de NOD2 avec la maladie de Crohn', doi: '10.1038/35079107' }],
  },
  'intestin/1': {
    mode: 'tumeur', variante: 'colon', lesion: '#B5655A',
    macro: { lesions: 2 },
    ...evolution(['sain', 'APC', 'KRAS', 'TP53']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Dans la crypte, les cellules souches renouvellent l’épithélium en quelques jours.',
      'APC perdu : la crypte prolifère, un petit polype (adénome) apparaît.',
      'KRAS activé : le polype grossit.',
      'TP53 perdu : la tumeur franchit la paroi et devient un cancer, qui peut essaimer. Le dépistage enlève les polypes avant.',
    ]),
    sources: [{ titre: 'Fearon et Vogelstein 1990 : un modèle génétique du cancer colorectal', doi: '10.1016/0092-8674(90)90186-i' }],
  },
  'intestin/2': {
    mode: 'inflammation', variante: 'coeliaque',
    ...evolution(['sain', 'gluten', 'atrophie partielle', 'atrophie totale']),
    stade: (v, on) => on.regime ? Math.max(0, v - 3) : v,
    facteurs: [{ id: 'regime', label: 'Régime sans gluten', poids: 0 }],
    phrase: (s, on) => on.regime
      ? 'Sans gluten, la réaction s’éteint et les villosités se reconstituent progressivement.'
      : parEtape([
        'De hautes villosités multiplient la surface d’absorption.',
        'Chez les porteurs de HLA-DQ2 ou DQ8, des fragments du gluten sont présentés aux lymphocytes T, qui s’activent.',
        'L’inflammation raccourcit les villosités.',
        'Les villosités disparaissent : l’intestin absorbe mal.',
      ])(s),
    sources: [{ titre: 'Sollid et al. 1989 : la maladie cœliaque associée à un hétérodimère HLA-DQ (DQ2)', doi: '10.1084/jem.169.1.345' }],
  },
  /* ------------------------------------------------------------- estomac */
  'estomac/0': {
    mode: 'inflammation', variante: 'ulcere', lesion: '#8E3522',
    macro: { lesions: 1 },
    ...evolution(['sain', 'infection', 'gastrite', 'ulcère']),
    stade: (v, on) => on.eradication ? Math.min(v, 0.8) : v,
    facteurs: [{ id: 'eradication', label: 'Traitement contre H. pylori', poids: 0 }],
    phrase: (s, on) => on.eradication
      ? 'La bactérie éliminée, l’inflammation régresse et l’ulcère cicatrise ; il récidive beaucoup moins.'
      : parEtape([
        'Une couche de mucus protège l’épithélium de l’acide.',
        'Helicobacter pylori s’installe sous le mucus ; son uréase neutralise l’acide autour d’elle.',
        'L’inflammation chronique amincit la protection (gastrite).',
        'L’acide atteint la paroi : un cratère se creuse.',
      ])(s),
    sources: [{ titre: 'Marshall et Warren 1984 : des bacilles incurvés dans l’estomac des patients avec gastrite et ulcère', doi: '10.1016/s0140-6736(84)91816-6' }],
  },
  'estomac/1': {
    mode: 'tumeur', variante: 'diffus', lesion: '#E9D9C8',
    macro: { teinte: '#D9CBB8', force: 0.45 },
    ...evolution(['sain', 'foyers', 'infiltration', 'paroi rigide']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'L’E-cadhérine colle les cellules de l’épithélium entre elles.',
      'Une mutation héréditaire de CDH1 plus une seconde altération : de petits foyers de cellules isolées apparaissent.',
      'Sans colle, les cellules s’égaillent une à une dans la paroi, sans former de masse visible.',
      'La paroi s’épaissit et se rigidifie. Chez les porteurs, une surveillance ou une chirurgie préventive est discutée.',
    ]),
    sources: [{ titre: 'Guilford et al. 1998 : mutations de l’E-cadhérine (CDH1) dans le cancer gastrique familial', doi: '10.1038/32918' }],
  },
  /* ---------------------------------------------------------------- rein */
  'rein/0': {
    mode: 'kystes', variante: 'pkd', lesion: '#F5EBC8', taille: (s) => 1 + 0.6 * lisse(1, 4, s),
    macro: { lesions: 12 },
    nom: 'Âge', min: 0, max: 4, depart: 0, reperes: ['enfance', '30 ans', '60 ans'], lit: (v) => ['enfance', '20 ans', '30 ans', '45 ans', '60 ans'][Math.round(v)],
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Les tubules ont un calibre régulier.',
      'PKD1 ou PKD2 muté : des cellules tubulaires prolifèrent et sécrètent du liquide ; des kystes se forment.',
      'Les kystes grossissent au fil des décennies, les reins augmentent de volume.',
      'Les reins, énormes, ne filtrent plus assez : insuffisance rénale, souvent vers 50-60 ans.',
    ]),
    sources: [{ titre: 'European PKD Consortium 1994 : le gène PKD1 code un transcrit de 14 kb sur le chromosome 16', doi: '10.1016/0092-8674(94)90137-6' }, { titre: 'Grantham et al. 2006 : le volume des reins polykystiques croît de façon exponentielle, environ 5 % par an', doi: '10.1056/NEJMoa054341' }],
  },
  'rein/1': {
    mode: 'kystes', variante: 'diabete',
    macro: { teinte: '#C9A08E', force: 0.4 },
    nom: 'Années de diabète', min: 0, max: 4, depart: 0, reperes: ['0', '10', '20', '30 ans'], lit: (v) => `${Math.round(v * 7.5)} ans`,
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Le glomérule filtre le sang ; ses podocytes retiennent l’albumine.',
      'L’hyperglycémie chronique fait filtrer davantage (hyperfiltration) : le glomérule grossit.',
      'La matrice s’accumule (rose), des podocytes se perdent : l’albumine fuit dans l’urine (jaune).',
      'Le glomérule se sclérose ; la fibrose gagne. C’est la première cause d’insuffisance rénale chronique dans le monde.',
    ]),
    sources: [{ titre: 'Alicic et al. 2017 : la maladie rénale du diabète, mécanismes et évolution', doi: '10.2215/CJN.11491116' }],
  },
  'rein/2': {
    mode: 'tumeur', variante: 'rein', lesion: '#E8C15A',
    macro: { lesions: 1 },
    ...evolution(['sain', 'VHL perdu', 'tumeur', 'métastases']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'La protéine VHL fait détruire HIF quand l’oxygène est suffisant.',
      'VHL perdu : HIF s’accumule, la cellule se croit en manque d’oxygène.',
      'Elle fabrique des vaisseaux (VEGF) et stocke lipides et glycogène : cellules claires, tumeur jaune et très vascularisée.',
      'Des cellules partent par les vaisseaux. Les traitements anti-angiogéniques visent cette voie.',
    ]),
    sources: [{ titre: 'Latif et al. 1993 : identification du gène suppresseur de tumeur VHL', doi: '10.1126/science.8493574' }],
  },
  /* ------------------------------------------------------- gonades ♀ */
  // l'organe montré à gauche est l'appareil génital féminin (utérus ouvert, trompes, ovaires), pas la gonade seule
  'gonades/0': {
    mode: 'feminin', variante: 'endometriose',
    ...evolution(['sain', 'foyers superficiels', 'endométriome', 'profonde, adhérences']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Le péritoine tapisse le pelvis. À chaque règle, un peu de sang reflue par les trompes vers le ventre (règles rétrogrades) chez la plupart des femmes ; d’ordinaire, il est éliminé.',
      'Des cellules de type endométrial (glandes et stroma) se fixent sur le péritoine, les ligaments utéro-sacrés, l’ovaire. Elles répondent aux hormones et saignent à chaque cycle : inflammation, douleurs. Environ 10 % des femmes en âge d’avoir des enfants sont concernées.',
      'Sur l’ovaire, un kyste se remplit de vieux sang : l’endométriome, le « kyste chocolat ». Le foyer fabrique lui-même de l’œstradiol (aromatase, CYP19A1) et répond mal à la progestérone ; des macrophages chargés de fer s’accumulent.',
      'Endométriose profonde : des nodules s’enfoncent sous le péritoine, avec fibrose, adhérences entre les organes et fibres nerveuses qui poussent dans les foyers. Des mutations somatiques (KRAS…) y sont trouvées sans qu’il y ait de cancer.',
    ]),
    sources: [
      { titre: 'Zondervan et al. 2020 : l’endométriose, revue (NEJM)', doi: '10.1056/NEJMra1810764' },
      { titre: 'Rahmioglu et al. 2023 : 42 loci de prédisposition, lien avec la douleur chronique', doi: '10.1038/s41588-023-01323-z' },
      { titre: 'Anglesio et al. 2017 : mutations somatiques (KRAS…) dans l’endométriose profonde sans cancer', doi: '10.1056/NEJMoa1614814' },
    ],
  },
  'gonades/1': {
    mode: 'feminin', variante: 'sopk',
    ...evolution(['cycle normal', 'follicules arrêtés', 'couronne']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'À chaque cycle, plusieurs follicules démarrent ; un seul devient dominant et ovule.',
      'Trop d’androgènes (fabriqués par la thèque), souvent trop d’insuline, une LH trop haute par rapport à la FSH : les follicules s’arrêtent vers 2 à 9 mm, aucun ne domine, l’ovulation devient rare.',
      'Les petits follicules s’accumulent en couronne sous la surface : 20 ou plus par ovaire à l’échographie. C’est un des trois critères, avec l’excès d’androgènes et les cycles irréguliers ; deux suffisent. Les « kystes » sont en fait des follicules arrêtés. Environ 10 à 13 % des femmes.',
    ]),
    sources: [
      { titre: 'Teede et al. 2023 : recommandations internationales sur le SOPK (critères, ≥ 20 follicules)', doi: '10.1093/ejendo/lvad096' },
      { titre: 'Chen et al. 2011 : étude d’association pangénomique, loci 2p16.3, 2p21, 9q33.3', doi: '10.1038/ng.732' },
    ],
  },
  'gonades/2': {
    mode: 'feminin', variante: 'fibrome',
    ...evolution(['sain', 'intramural', 'sous-muqueux, sous-séreux']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Le myomètre, le muscle de l’utérus : des faisceaux de cellules musculaires lisses croisés dans tous les sens.',
      'Une seule cellule musculaire, porteuse d’une mutation de MED12 dans environ 70 % des cas, prolifère : un nodule bien limité, en tourbillon, refoule le muscle autour de lui (pseudo-capsule). Ici dans l’épaisseur de la paroi : fibrome intramural.',
      'Les fibromes grossissent sous l’effet des œstrogènes et de la progestérone et fabriquent beaucoup de collagène. Sous-muqueux, ils déforment la cavité (règles abondantes, infertilité) ; sous-séreux, ils poussent vers l’extérieur, parfois au bout d’un pédicule. Tumeur bénigne : avant 50 ans, la majorité des femmes en ont au moins un. Ils régressent à la ménopause.',
    ]),
    sources: [
      { titre: 'Mäkinen et al. 2011 : mutations de MED12 dans environ 70 % des fibromes', doi: '10.1126/science.1208930' },
      { titre: 'Baird et al. 2003 : fibromes chez près de 70 % des femmes blanches et plus de 80 % des femmes noires à 50 ans', doi: '10.1067/mob.2003.99' },
      { titre: 'Munro et al. 2011 : classification FIGO (PALM-COEIN) des saignements, dont fibromes et adénomyose', doi: '10.1016/j.ijgo.2010.11.011' },
    ],
  },
  'gonades/3': {
    mode: 'feminin', variante: 'adenomyose',
    ...evolution(['sain', 'îlots dans le muscle', 'utérus globuleux']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Normalement, l’endomètre (glandes et stroma) s’arrête net au contact du myomètre.',
      'Adénomyose : des îlots d’endomètre s’enfoncent dans le muscle et saignent à chaque cycle, dans l’épaisseur de la paroi. Elle accompagne souvent l’endométriose ou les fibromes.',
      'Le muscle autour des îlots s’épaissit : l’utérus devient gros et globuleux, souvent plus épais en arrière ; règles abondantes et douloureuses. Des mutations de KRAS sont trouvées dans environ un tiers des cas.',
    ]),
    sources: [
      { titre: 'Inoue et al. 2019 : adénomyose oligoclonale, mutations de KRAS dans 37 % des cas', doi: '10.1038/s41467-019-13708-y' },
      { titre: 'Munro et al. 2011 : classification FIGO (PALM-COEIN) des saignements, dont fibromes et adénomyose', doi: '10.1016/j.ijgo.2010.11.011' },
    ],
  },
  'gonades/4': {
    mode: 'feminin', variante: 'sereux',
    ...evolution(['sain', 'trompe (STIC)', 'ovaire', 'péritoine']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'L’épithélium de la frange de la trompe, tout contre l’ovaire : cellules ciliées et cellules sécrétoires (PAX8).',
      'TP53 muté (96 % des cas) dans des cellules sécrétoires de la frange : une lésion précurseur, le carcinome intra-épithélial tubaire (STIC). Noyaux gros et sombres, cellules empilées, plus de cils.',
      'Des cellules se détachent et gagnent l’ovaire tout proche, où la masse se développe. La réparation de l’ADN par recombinaison homologue fait défaut dans environ la moitié des cas (BRCA1, BRCA2…).',
      'Elle essaime sur le péritoine et l’épiploon, avec du liquide (ascite) ; le diagnostic est souvent tardif. Les tumeurs sans recombinaison homologue répondent aux inhibiteurs de PARP ; retirer les trompes réduit le risque chez les porteuses de BRCA.',
    ]),
    sources: [
      { titre: 'TCGA 2011 : TP53 muté dans 96 % des carcinomes séreux de haut grade', doi: '10.1038/nature10166' },
      { titre: 'Kindelberger et al. 2007 : carcinome intra-épithélial de la frange et carcinome séreux pelvien', doi: '10.1097/01.pas.0000213335.40358.47' },
    ],
  },
  /* ----------------------------------------------------------- quadriceps */
  'quadriceps/0': {
    mode: 'muscle', variante: 'duchenne',
    macro: { rythme: 'contraction', altere: 'faible', teinte: '#E7D3A4', force: 0.6 },
    nom: 'Âge', min: 0, max: 4, depart: 0, reperes: ['naissance', '7 ans', '20 ans'], lit: (v) => ['naissance', '3 ans', '7 ans', '12 ans', '20 ans'][Math.round(v)],
    stade: direct, facteurs: [],
    phrase: parEtape([
      'La dystrophine relie l’intérieur de la fibre à sa membrane et l’ancre à la matrice.',
      'Sans dystrophine (gène DMD, sur le chromosome X), la membrane se déchire à chaque contraction.',
      'Les fibres meurent plus vite que les cellules satellites ne les réparent.',
      'Graisse (jaune) et fibrose (blanc) remplacent le muscle ; la marche se perd, le cœur et la respiration sont touchés.',
    ]),
    sources: [{ titre: 'Hoffman, Brown et Kunkel 1987 : la dystrophine, produit du locus DMD', doi: '10.1016/0092-8674(87)90579-4' }],
  },
  'quadriceps/1': {
    mode: 'canal', variante: 'myasthenie',
    macro: { rythme: 'contraction', altere: 'fatigue' },
    ...evolution(['normal', 'fatigable', 'faiblesse']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Le nerf libère l’acétylcholine (orange), qui ouvre les récepteurs du muscle (vert).',
      'Des auto-anticorps (bleu) se fixent sur les récepteurs et les font disparaître.',
      'Moins de récepteurs disponibles : le muscle répond de moins en moins à l’effort répété, la faiblesse s’aggrave au fil de la journée.',
    ]),
    sources: [{ titre: 'Gilhus 2016 : la myasthénie, revue (NEJM)', doi: '10.1056/NEJMra1602678' }],
  },
  /* -------------------------------------------------------------- sternum */
  'sternum/0': {
    mode: 'sang', variante: 'lmc',
    macro: { zone: { pos: [[0, 0.45, 0.02], [0, 0, 0.02], [0, -0.45, 0.02]], taille: 0.13, sain: '#A3342C', malade: '#8C6CC0' } },
    ...evolution(['sain', 'chronique', 'avancé']),
    stade: direct, facteurs: [{ id: 'imatinib', label: 'Imatinib (inhibiteur de BCR-ABL)', poids: 0 }],
    phrase: (s, on) => on.imatinib
      ? 'L’imatinib bloque la kinase BCR-ABL : la production de globules blancs revient à la normale chez la plupart des patients en phase chronique.'
      : parEtape([
        'La moelle fabrique les cellules du sang en proportions réglées.',
        'Une translocation entre les chromosomes 9 et 22 (chromosome de Philadelphie) crée la fusion BCR-ABL1, une kinase toujours active.',
        'Les globules blancs de la lignée myéloïde envahissent le sang.',
      ])(s),
    sources: [
      { titre: 'Rowley 1973 : une translocation 9;22 dans la leucémie myéloïde chronique', doi: '10.1038/243290a0' },
      { titre: 'Druker et al. 2001 : efficacité d’un inhibiteur de BCR-ABL (imatinib) dans la LMC', doi: '10.1056/NEJM200104053441401' },
    ],
  },
  'sternum/1': {
    mode: 'sang', variante: 'drepano',
    macro: { zone: { pos: [[0, 0.45, 0.02], [0, 0, 0.02], [0, -0.45, 0.02]], taille: 0.13, sain: '#A3342C', malade: '#6E1F1A' } },
    ...evolution(['porteur', 'malade', 'crise']),
    stade: direct, facteurs: [{ id: 'hypoxie', label: 'Manque d’oxygène (effort, altitude, infection)', poids: 0 }],
    phrase: parEtape([
      'Une seule lettre change dans HBB : l’hémoglobine S.',
      'Quand l’oxygène baisse, l’hémoglobine S polymérise : le globule rouge se déforme en faucille et se rigidifie.',
      'Les faucilles ralentissent et bouchent les petits vaisseaux : crises douloureuses ; elles sont aussi détruites trop vite (anémie).',
    ]),
    sources: [{ titre: 'Kato et al. 2018 : la drépanocytose (Nature Reviews Disease Primers)', doi: '10.1038/nrdp.2018.10' }],
  },
  /* ------------------------------------------------------------ pancréas */
  'pancreas/0': {
    mode: 'inflammation', variante: 't1', macro: { teinte: '#D9B9A0', force: 0.2 },
    ...evolution(['sain', 'auto-anticorps', 'insulite', 'plus d’insuline']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Dans l’îlot humain, les cellules β (insuline), α (glucagon) et δ (somatostatine) sont mélangées le long des capillaires.',
      'Des années avant les symptômes, des auto-anticorps contre l’insuline ou d’autres protéines de la cellule β apparaissent dans le sang.',
      'Des lymphocytes T entrent dans l’îlot (insulite) et tuent les cellules β une à une ; les cellules α et δ restent.',
      'Il ne reste presque plus de cellules β : sans insuline, le sucre s’accumule dans le sang. Le traitement est l’insuline, à vie.',
    ]),
    sources: [{ titre: 'Atkinson et al. 2014 : le diabète de type 1 (Lancet)', doi: '10.1016/S0140-6736(13)60591-7' }, { titre: 'Cabrera et al. 2006 : dans l’îlot humain, les cellules β, α et δ sont mélangées le long des vaisseaux', doi: '10.1073/pnas.0510790103' }],
  },
  'pancreas/1': {
    mode: 'inflammation', variante: 't2',
    ...evolution(['sain', 'résistance', 'compensation', 'épuisement']),
    stade: (v, on) => Math.min(4, v * (on.poids ? 1.2 : 1)),
    facteurs: [{ id: 'poids', label: 'Surpoids et sédentarité', poids: 0.2 }],
    phrase: parEtape([
      'Après un repas, les cellules β libèrent l’insuline ; le muscle, le foie et la graisse captent le glucose.',
      'Les tissus répondent moins bien à l’insuline (résistance) : il en faut davantage pour le même effet.',
      'Les cellules β compensent en sécrétant plus ; des dépôts d’amyloïde s’accumulent entre elles.',
      'Les cellules β s’épuisent et diminuent : la glycémie monte. Activité physique, alimentation et médicaments la font redescendre.',
    ]),
    sources: [{ titre: 'Grant et al. 2006 : un variant de TCF7L2 augmente le risque de diabète de type 2', doi: '10.1038/ng1732' }],
  },
  'pancreas/2': {
    mode: 'tumeur', variante: 'pancreas', lesion: '#C9774F',
    macro: { lesions: 2, tailleLesion: 0.6 },
    ...evolution(['sain', 'lésion précurseur', 'cancer', 'métastases']),
    stade: (v, on) => Math.min(4, v * (on.tabac ? 1.2 : 1)),
    facteurs: [{ id: 'tabac', label: 'Tabac', poids: 0.2 }],
    phrase: parEtape([
      'Les canaux du pancréas exocrine conduisent les enzymes vers le duodénum.',
      'Une mutation de KRAS dans une cellule de canal : une petite lésion précurseur, sans symptôme.',
      'D’autres gènes tombent (CDKN2A, TP53, SMAD4) : la tumeur envahit le tissu autour, souvent sans bruit.',
      'Elle part au foie et au péritoine : c’est pourquoi on la découvre souvent tard.',
    ]),
    sources: [{ titre: 'Jones et al. 2008 : 63 altérations génétiques en moyenne par cancer du pancréas, réparties sur 12 voies', doi: '10.1126/science.1164368' }],
  },
  /* ------------------------------------------------------------ vaisseaux */
  'vaisseaux/0': {
    mode: 'inflammation', variante: 'athero',
    ...evolution(['sain', 'strie lipidique', 'plaque', 'rupture']),
    stade: (v, on) => Math.min(4, v * (1 + (on.tabac ? 0.15 : 0) + (on.ldl ? 0.15 : 0))),
    facteurs: [{ id: 'ldl', label: 'Cholestérol LDL élevé', poids: 0.15 }, { id: 'tabac', label: 'Tabac', poids: 0.15 }],
    phrase: parEtape([
      'La paroi d’une grosse artère : endothélium, média musclée, adventice.',
      'Des LDL, les particules qui transportent le cholestérol, se logent dans l’intima et s’y modifient.',
      'Des macrophages les avalent et deviennent des cellules spumeuses ; des cellules musculaires lisses montent former une chape fibreuse.',
      'Si la chape cède, un caillot se forme sur la plaque : il peut boucher l’artère (infarctus, AVC).',
    ]),
    sources: [{ titre: 'Libby et al. 2019 : l’athérosclérose (Nature Reviews Disease Primers)', doi: '10.1038/s41572-019-0106-z' }, { titre: 'Bentzon et al. 2014 : formation et rupture des plaques', doi: '10.1161/CIRCRESAHA.114.302721' }],
  },
  'vaisseaux/1': {
    mode: 'inflammation', variante: 'anevrisme',
    ...evolution(['sain', 'inflammation', 'dilatation', 'risque de rupture']),
    stade: (v, on) => Math.min(4, v * (on.tabac ? 1.2 : 1)),
    facteurs: [{ id: 'tabac', label: 'Tabac', poids: 0.2 }],
    phrase: parEtape([
      'La média de l’aorte : des lames d’élastine et des cellules musculaires lisses lui donnent sa résistance.',
      'Des cellules inflammatoires s’installent dans la paroi et libèrent des enzymes qui digèrent l’élastine.',
      'Les lames se fragmentent, des cellules musculaires lisses meurent : la paroi s’amincit et se dilate.',
      'Plus la poche grandit, plus le risque de rupture augmente : on la surveille, puis on la répare.',
    ]),
    avertissement: 'Repères pédagogiques : la taille qui justifie une réparation se décide au cas par cas.',
    sources: [{ titre: 'Sakalihasan et al. 2018 : les anévrismes de l’aorte abdominale ; amincissement de la média par perte des cellules musculaires lisses et dégradation de la matrice', doi: '10.1038/s41572-018-0030-7' }],
  },
  /* ------------------------------------------------- bactéries, champignons */
  'colonie/0': {
    mode: 'inflammation', variante: 'resistance',
    ...evolution(['avant', 'antibiotique', 'sélection', 'transfert']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Dans une population, de rares bactéries portent un plasmide de résistance (vert).',
      'L’antibiotique tue les sensibles ; celles qui portent l’enzyme (ici NDM-1, une carbapénémase) le détruisent.',
      'Les résistantes se multiplient sur la place libérée : l’antibiotique les a sélectionnées.',
      'Le plasmide passe à d’autres bactéries, même d’autres espèces (Klebsiella, en violet) : la résistance se répand.',
    ]),
    sources: [{ titre: 'Kumarasamy et al. 2010 : NDM-1, surtout chez E. coli et Klebsiella pneumoniae, porté par des plasmides', doi: '10.1016/S1473-3099(10)70143-2' }],
  },
  'colonie/1': {
    mode: 'inflammation', variante: 'urinaire',
    ...evolution(['sain', 'adhésion', 'invasion', 'défense']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'La vessie est tapissée d’un urothélium étanche, couvert de grandes cellules en ombrelle.',
      'E. coli s’accroche à leur surface par les fimbriae de type 1 (adhésine FimH).',
      'Il entre dans les cellules et s’y multiplie en communautés, à l’abri de l’urine et des défenses.',
      'L’hôte réagit : les neutrophiles arrivent, les cellules infectées se détachent. Les réservoirs restants expliquent les récidives.',
    ]),
    sources: [{ titre: 'Flores-Mireles et al. 2015 : infections urinaires, épidémiologie et mécanismes', doi: '10.1038/nrmicro3432' }],
  },
  'biofilm/0': {
    mode: 'inflammation', variante: 'catheter',
    ...evolution(['propre', 'adhésion', 'biofilm', 'dispersion']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Un cathéter se recouvre en quelques heures d’un film de protéines de l’hôte.',
      'Des bactéries s’y accrochent et fabriquent leur matrice.',
      'Le biofilm mûrit. L’antibiotique tue les bactéries libres, beaucoup moins celles de la matrice, et épargne les dormantes (persistantes).',
      'Des grappes se détachent et réensemencent le sang : il faut souvent retirer le dispositif.',
    ]),
    sources: [{ titre: 'Costerton et al. 1999 : les biofilms bactériens, cause fréquente d’infections persistantes', doi: '10.1126/science.284.5418.1318' }, { titre: 'Lewis 2007 : cellules persistantes, dormance et maladies infectieuses', doi: '10.1038/nrmicro1557' }],
  },
  'levure/0': {
    mode: 'inflammation', variante: 'candidose',
    ...evolution(['commensal', 'filaments', 'invasion', 'défense']),
    stade: (v, on) => Math.min(4, v * (on.antibio ? 1.2 : 1)),
    facteurs: [{ id: 'antibio', label: 'Antibiotiques, immunité affaiblie', poids: 0.2 }],
    phrase: parEtape([
      'Candida albicans vit à la surface des muqueuses sous forme de levure, sans faire de mal.',
      'Quand l’équilibre change (antibiotiques, immunité), il passe en filaments (hyphes).',
      'Les hyphes s’enfoncent dans l’épithélium et sécrètent la candidalysine, une toxine qui perce les membranes.',
      'Les cellules endommagées donnent l’alarme ; les neutrophiles arrivent. Les antifongiques traitent.',
    ]),
    avertissement: 'La levure montrée sur la page de l’organe est Saccharomyces cerevisiae ; la candidose est due à Candida albicans, une autre levure.',
    sources: [{ titre: 'Moyes et al. 2016 : la candidalysine, toxine de C. albicans indispensable à l’infection des muqueuses', doi: '10.1038/nature17625' }],
  },
  'mycelium/0': {
    mode: 'inflammation', variante: 'aspergillose',
    ...evolution(['inhalation', 'défense', 'germination', 'invasion']),
    stade: (v, on) => Math.min(4, v * (on.immuno ? 1.25 : 1)),
    facteurs: [{ id: 'immuno', label: 'Immunité très affaiblie (greffe, chimiothérapie)', poids: 0.25 }],
    phrase: parEtape([
      'Nous inhalons chaque jour des spores (conidies) d’Aspergillus fumigatus, un champignon du sol.',
      'Chez la plupart des gens, les macrophages des alvéoles les éliminent.',
      'Si l’immunité s’effondre, les conidies germent et poussent en filaments ramifiés.',
      'Les filaments traversent la paroi des alvéoles et entrent dans les vaisseaux : l’infection devient grave.',
    ]),
    avertissement: 'Le mycélium montré sur la page de l’organe n’est pas celui d’Aspergillus : c’est le même type de structure, chez un autre champignon.',
    sources: [{ titre: 'Latgé et Chamilos 2019 : Aspergillus fumigatus et l’aspergillose', doi: '10.1128/CMR.00140-18' }],
  },
  'carpophore/0': {
    mode: 'inflammation', variante: 'amanite',
    ...evolution(['ingestion', 'silence', 'atteinte du foie', 'insuffisance']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'L’α-amanitine, toxine de l’amanite phalloïde, résiste à la cuisson.',
      'Elle gagne le foie par le sang et entre dans les hépatocytes.',
      'Elle se fixe à l’ARN polymérase II : la cellule ne fabrique plus d’ARN messager, donc plus de protéines, et meurt.',
      'La nécrose s’étend dans le foie : c’est une urgence. En cas de doute après une cueillette, appeler le centre antipoison.',
    ]),
    sources: [{ titre: 'Bushnell et al. 2002 : structure de l’ARN polymérase II liée à l’α-amanitine', doi: '10.1073/pnas.251664698' }, { titre: 'Garcia et al. 2015 : l’intoxication par l’amanite phalloïde, mécanismes et atteinte du foie', doi: '10.1016/j.fct.2015.09.008' }],
  },
  /* -------------------------------------------------------------- plantes */
  'feuille/0': {
    mode: 'vegetal', variante: 'mildiou', lesion: '#6E6A3A',
    macro: { tailleLesion: 0.45, lesions: 7, teinte: '#7E7A4A', force: 0.4 },
    ...evolution(['sain', 'infection', 'tache', 'sporulation']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Le mésophylle d’une feuille saine.',
      'Une spore de Phytophthora infestans germe ; ses filaments passent entre les cellules et y enfoncent des suçoirs.',
      'Les cellules envahies meurent : la tache brune s’étend.',
      'Le pathogène ressort par les stomates et forme des sporanges, emportés par l’eau et le vent. (C’est un oomycète, pas un vrai champignon.)',
    ]),
    sources: [{ titre: 'Haas et al. 2009 : séquence du génome de Phytophthora infestans', doi: '10.1038/nature08358' }],
  },
  'feuille/1': {
    mode: 'vegetal', variante: 'tmv', lesion: '#C9DE8F',
    macro: { tailleLesion: 0.45, lesions: 9 },
    ...evolution(['sain', 'foyer', 'extension', 'mosaïque']),
    stade: direct, facteurs: [{ id: 'geneN', label: 'Plante porteuse du gène N', poids: 0 }],
    phrase: (s, on) => on.geneN
      ? 'Le récepteur N reconnaît le virus : les cellules autour du foyer se suicident (réaction hypersensible, brun) et enferment le virus.'
      : parEtape([
        'Des cellules saines, reliées par leurs plasmodesmes.',
        'Le virus de la mosaïque du tabac entre par une blessure et se multiplie.',
        'Il passe de cellule en cellule par les plasmodesmes.',
        'Toute la feuille est marbrée de vert clair et foncé.',
      ])(s),
    sources: [{ titre: 'Whitham et al. 1994 : le gène N de résistance au virus de la mosaïque du tabac', doi: '10.1016/0092-8674(94)90283-6' }],
  },
  'tige/0': {
    mode: 'vegetal', variante: 'ralstonia',
    macro: { fletrit: true, teinte: '#A9A66A', force: 0.4 },
    ...evolution(['sain', 'entrée', 'colonisation', 'flétrissement']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'L’eau monte par les vaisseaux du xylème.',
      'Ralstonia solanacearum entre par les racines et gagne les vaisseaux.',
      'Les bactéries s’y multiplient et produisent un polysaccharide qui bouche le flux.',
      'L’eau ne monte plus : la plante flétrit d’un coup.',
    ]),
    sources: [{ titre: 'Salanoubat et al. 2002 : séquence du génome de Ralstonia solanacearum', doi: '10.1038/415497a' }],
  },
  'racine/0': {
    mode: 'vegetal', variante: 'galle', lesion: '#D7C98E',
    macro: { lesions: 2 },
    ...evolution(['sain', 'transfert', 'tumeur']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Des cellules végétales qui se divisent sur commande.',
      'Agrobacterium tumefaciens transfère un fragment d’ADN (T-DNA) dans le génome de la cellule.',
      'Les gènes transférés font produire auxine et cytokinine : les cellules prolifèrent en tumeur, la galle. C’est ce mécanisme qu’on détourne pour créer des plantes transgéniques.',
    ]),
    sources: [{ titre: 'Chilton et al. 1977 : intégration stable d’ADN plasmidique dans les cellules végétales', doi: '10.1016/0092-8674(77)90043-5' }],
  },
  'racine/1': {
    mode: 'vegetal', variante: 'nematode', lesion: '#E7D8A6',
    macro: { lesions: 7 },
    ...evolution(['sain', 'entrée', 'cellules géantes', 'galle']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Les cellules d’une racine.',
      'Une larve de Meloidogyne entre près de la pointe et migre jusqu’au cylindre central.',
      'Ses sécrétions transforment quelques cellules en cellules géantes à nombreux noyaux, qui la nourrissent.',
      'Les tissus autour gonflent : la racine porte des galles.',
    ]),
    sources: [{ titre: 'Abad et al. 2008 : génome du nématode à galles Meloidogyne incognita', doi: '10.1038/nbt.1482' }, { titre: 'Pan et al. 2026 : les nématodes à galles menacent plus de 3 000 espèces de plantes', doi: '10.1007/s10142-025-01804-w' }],
  },
  'fleur/0': {
    mode: 'vegetal', variante: 'botrytis', lesion: '#8E8A84',
    macro: { tailleLesion: 0.45, lesions: 6, teinte: '#8E8A84', force: 0.6 },
    ...evolution(['sain', 'infection', 'pourriture', 'feutrage']),
    stade: direct, facteurs: [],
    phrase: parEtape([
      'Les cellules d’un pétale.',
      'Une spore de Botrytis cinerea germe, surtout par temps humide ou sur une blessure.',
      'Le champignon tue les cellules devant lui et s’en nourrit (nécrotrophe).',
      'Un feutrage gris de conidiophores couvre la fleur et libère des milliers de spores.',
    ]),
    sources: [{ titre: 'Dean et al. 2012 : les dix champignons pathogènes des plantes les plus étudiés (Botrytis 2e)', doi: '10.1111/j.1364-3703.2011.00783.x' }, { titre: 'Malvestiti et al. 2021 : chez le lis, le « feu » est causé par Botrytis elliptica', doi: '10.3389/fpls.2021.660337' }],
  },
}
