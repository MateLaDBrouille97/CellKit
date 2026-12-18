/**
 * Les méthodes : comment on VOIT ce que la descente montre.
 *
 * Chaque élément du vivant de l'application est relié aux approches de
 * laboratoire qui permettent de le révéler. Le but est pédagogique : montrer
 * l'enchaînement logique des étapes, le point critique de chacune, et ce qu'on
 * finit par observer. Ce n'est pas un protocole : une manipulation réelle se
 * fait avec le mode opératoire de son laboratoire et un encadrement.
 */

import type { CellType } from '@/lib/descent'

export type Family =
  | 'Histologie'
  | 'Microbiologie'
  | 'Biologie moléculaire'
  | 'Immunologie'
  | 'Génome'

/** Scène 3D associée à une étape. */
export type SceneKey =
  | 'prelevement' | 'froid' | 'coupe' | 'lame' | 'marquage' | 'microscope'
  | 'coloration' | 'ecrasement' | 'racine'
  | 'boite' | 'etuve' | 'frottis'
  | 'tube' | 'pipette' | 'cycleur' | 'gel'
  | 'plaque' | 'lecteur'
  | 'guide' | 'cellule' | 'controle'
  | 'resultat'

/** Coloration appliquée à la simulation, pour l'étape « au microscope ». */
export type StainKey = 'he' | 'if-muscle' | 'carmin-vert' | 'orceine' | 'gram'

export interface Step {
  title: string
  /** Ce que fait l'étape, et pourquoi elle est là. */
  text: string
  /** Le point critique : ce qui décide de la réussite. */
  cle?: string
  /** L'erreur la plus fréquente, et ce qu'elle produit. */
  piege?: string
  scene: SceneKey
  /** Combien de temps ça prend vraiment : l'animation, elle, est accélérée. */
  duree?: string
  params?: Record<string, string | number>
  /** Étape à faire soi-même. */
  interactive?: 'pipette'
  /** Les résultats qu'on peut obtenir, le bon et les ratés : c'est en voyant
   *  le gel d'une série contaminée qu'on comprend à quoi servent les témoins. */
  variantes?: { key: string; label: string; effet: string }[]
}

export interface Method {
  key: string
  name: string
  family: Family
  /** Une phrase : l'idée de la méthode. */
  lede: string
  /** Ce qu'elle permet de voir. */
  reveals: string
  /** Le principe physique ou chimique derrière. */
  principe: string
  organs: string[]
  tissues: string[]
  cells?: CellType[]
  /** L'étape finale : la simulation, colorée comme sous le microscope. */
  result?: { sim: string; stain: StainKey; text: string }
  /**
   * Une vraie image du résultat, sous licence libre, affichée à côté de la
   * simulation. Fichier dans public/images/methodes/ ; crédit et licence obligatoires.
   */
  photo?: { src: string; legende: string; auteur: string; licence: string; lien: string }
  steps: Step[]
  /** Rappel de cadre : encadrement, précautions générales. */
  cadre: string[]
  refs?: { label: string; url: string }[]
  /** Un atelier existant de l'application qui prolonge la méthode. */
  atelier?: { to: string; label: string }
}

export const METHODS: Method[] = [
  {
    key: 'coupe-musculaire',
    name: 'Coupe de muscle et immunofluorescence',
    family: 'Histologie',
    lede: 'Couper le muscle en tranches très minces, puis donner une couleur à chaque type de fibre grâce à des anticorps.',
    reveals: 'Les faisceaux, la mosaïque des fibres lentes et rapides, la position des noyaux en bordure de fibre, les cellules satellites.',
    principe: 'Un anticorps ne reconnaît qu’une protéine. En choisissant un anticorps anti-myosine lente et un anti-myosine rapide, et en leur associant deux fluorophores de couleurs différentes, on sépare visuellement deux populations de fibres qui, sans marquage, se ressemblent.',
    organs: ['quadriceps'],
    tissues: ['muscle'],
    result: {
      sim: 'muscle', stain: 'if-muscle',
      text: 'Vert : myosine lente (fibres de type I). Rouge : myosine rapide (type IIa). Bleu : noyaux. Les noyaux sont normalement au bord de la fibre ; au centre, ils signent une régénération.',
    },
    steps: [
      { title: 'Prélever', scene: 'prelevement',
        text: 'Un petit fragment de muscle est prélevé, et l’on note tout de suite le sens des fibres : il décidera de l’orientation de la coupe.',
        cle: 'Repérer le sens des fibres au moment du prélèvement.',
        piege: 'Un fragment écrasé donne des fibres contractées, impossibles à typer.' },
      { title: 'Congeler très vite', scene: 'froid', duree: '10 à 20 s dans l’isopentane refroidi',
        text: 'Le fragment est congelé le plus brutalement possible. Plus le froid est rapide, plus les cristaux de glace restent petits.',
        cle: 'La vitesse de refroidissement.',
        piege: 'Une congélation lente laisse de gros cristaux : les fibres apparaissent criblées de trous.' },
      { title: 'Couper au froid', scene: 'coupe', params: { machine: 'cryostat' },
        text: 'Le bloc congelé est tranché en coupes de l’ordre de dix micromètres, recueillies sur une lame de verre. Transversales, elles servent à compter et typer les fibres ; longitudinales, à voir les stries.',
        cle: 'Un bloc à la bonne température : trop froid il éclate, trop chaud la coupe se froisse.' },
      { title: 'Préparer la lame', scene: 'lame', duree: 'anticorps : 1 h à température ambiante, ou une nuit à 4 °C',
        text: 'La coupe est fixée brièvement, puis les sites où un anticorps pourrait se coller « au hasard » sont saturés, pour que le marquage ne vienne que de la reconnaissance de la cible.',
        piege: 'Une coupe qui sèche entre deux étapes donne un bruit de fond fluorescent partout.' },
      { title: 'Marquer', scene: 'marquage',
        text: 'Les anticorps dirigés contre les myosines, la laminine (le contour de la fibre) et les cellules satellites sont déposés ; des anticorps secondaires fluorescents viennent les révéler, et un marqueur de l’ADN colore les noyaux.',
        cle: 'Un contrôle sans anticorps primaire : il montre ce que fait le secondaire tout seul.',
        piege: 'Deux primaires de même espèce animale : les secondaires ne les distinguent plus et les couleurs se mélangent.' },
      { title: 'Observer', scene: 'microscope',
        text: 'Chaque fluorophore est excité à sa longueur d’onde, photographié dans son canal, puis les images sont superposées.',
        cle: 'Les mêmes réglages d’exposition pour tous les échantillons qu’on veut comparer.' },
      { title: 'Ce qu’on voit', scene: 'resultat',
        text: 'La coupe marquée, à relier aux fibres simulées.',
        cle: 'Compter beaucoup de fibres avant d’annoncer des proportions.' },
    ],
    cadre: ['Un prélèvement sur une personne est un acte médical', 'Solvants volatils et fixateurs : sous hotte, avec un encadrement', 'Azote liquide : protections cryogéniques'],
    refs: [{ label: 'Bloemberg & Quadrilatero 2012 — typage des fibres par immunofluorescence', url: 'https://doi.org/10.1371/journal.pone.0035273' }],
  },

  {
    key: 'histologie-he',
    name: 'Coupe histologique colorée',
    family: 'Histologie',
    lede: 'La préparation de base de tout laboratoire d’histologie : fixer, inclure, couper, colorer. Les noyaux ressortent en violet, le cytoplasme en rose.',
    reveals: 'L’architecture d’un organe : les couches, la forme des cellules, leur place — la crypte et la villosité de l’intestin, le tube séminifère, les couches de la peau.',
    principe: 'Les deux colorants ont des charges opposées. L’un se fixe sur ce qui est acide, l’ADN des noyaux ; l’autre sur ce qui est basique, les protéines du cytoplasme. Le contraste vient de cette différence de charge, pas d’une reconnaissance biologique.',
    organs: ['intestin', 'peau', 'gonades', 'rein', 'estomac', 'foie'],
    tissues: ['intestin', 'peau', 'germinal', 'tubulaire', 'gastrique'],
    result: {
      sim: 'intestin', stain: 'he',
      text: 'Noyaux violets, cytoplasme rose. Les cellules à mucus restent pâles : leur contenu ne retient ni l’un ni l’autre.',
    },
    steps: [
      { title: 'Fixer', scene: 'lame', duree: '24 à 48 h dans le formol', params: { label: 'fixateur', objet: 'tissu' },
        text: 'Le prélèvement est plongé dans un fixateur qui ponte les protéines et arrête l’autolyse : le tissu reste tel qu’il était.',
        cle: 'Fixer tôt, et sur des fragments minces — le fixateur pénètre lentement.',
        piege: 'Un fragment trop épais se dégrade en son centre avant que le fixateur y arrive.' },
      { title: 'Inclure', scene: 'coupe', duree: 'une nuit en automate (déshydratation puis paraffine)', params: { machine: 'inclusion' },
        text: 'L’eau du tissu est remplacée par étapes, jusqu’à la paraffine qui, refroidie, donne un bloc assez dur pour être coupé.',
        cle: 'Orienter le fragment dans le moule : on ne pourra plus le tourner après.' },
      { title: 'Couper', scene: 'coupe', params: { machine: 'microtome' },
        text: 'Le microtome débite un ruban de coupes de quelques micromètres, étalées sur l’eau tiède puis repêchées sur une lame.',
        piege: 'Un couteau émoussé laisse des rayures régulières sur toute la coupe.' },
      { title: 'Colorer', scene: 'coloration', duree: 'hématoxyline 3 à 5 min, éosine 30 s à 1 min', params: { seq: 'he' },
        text: 'La paraffine est retirée, puis la coupe passe dans les colorants, chacun pour un temps court et contrôlé.',
        cle: 'Vérifier la couleur au microscope avant de monter la lamelle : après, c’est définitif.' },
      { title: 'Ce qu’on voit', scene: 'resultat',
        text: 'L’épithélium intestinal coloré.',
        cle: 'Repérer l’orientation avant d’interpréter.' },
    ],
    cadre: ['Fixateurs et solvants d’histologie : toxiques, sous hotte, avec un encadrement'],
  },

  {
    key: 'coupe-vegetale',
    name: 'Coupe de tige, double coloration',
    family: 'Histologie',
    lede: 'Une coupe fine dans une tige et deux colorants : la paroi lignifiée devient verte, la paroi de cellulose rose. Xylème et phloème se séparent à l’œil.',
    reveals: 'Les faisceaux conducteurs, le xylème lignifié, le phloème cellulosique, les fibres de soutien — et donc les deux sens de circulation des sèves.',
    principe: 'Les deux colorants n’ont pas la même affinité : l’un se fixe sur la lignine, l’autre sur la cellulose. Comme le xylème est lignifié et le phloème non, la chimie de la paroi devient une couleur.',
    organs: ['tige', 'feuille', 'racine'],
    tissues: ['xyleme', 'parenchyme', 'meristeme'],
    result: {
      sim: 'xyleme', stain: 'carmin-vert',
      text: 'Vert : parois lignifiées (vaisseaux du xylème, fibres). Rose : parois de cellulose (tubes criblés, cellules compagnes, parenchyme). Les cellules sont vides : leur contenu a été retiré avant la coloration.',
    },
    steps: [
      { title: 'Couper à main levée', scene: 'coupe', params: { machine: 'rasoir' },
        text: 'Le fragment est tenu dans de la moelle de sureau et tranché d’un geste long et tiré. On fait beaucoup de coupes et on ne garde que les plus fines.',
        cle: 'Un seul geste long, lame et échantillon mouillés.',
        piege: 'Une coupe épaisse superpose les cellules ; une coupe oblique déforme les vaisseaux.' },
      { title: 'Vider les cellules', scene: 'coloration', duree: '10 à 20 min dans l’eau de Javel diluée', params: { seq: 'vider' },
        text: 'Un bain oxydant détruit le contenu cellulaire : il ne reste que les parois, qui sont justement ce qu’on veut colorer. Un rinçage soigné suit.',
        piege: 'Un rinçage insuffisant laisse un reste d’oxydant qui décolore ensuite les colorants.' },
      { title: 'Colorer', scene: 'coloration', duree: 'vert d’iode 1 à 2 min, carmin 15 à 20 min', params: { seq: 'carmin' },
        text: 'Le colorant de la lignine passe en premier et brièvement ; celui de la cellulose ensuite, plus longuement. L’ordre et les durées font tout.',
        cle: 'Le premier colorant doit rester court.',
        piege: 'S’il reste trop longtemps, il gagne aussi la cellulose : tout devient vert et le phloème disparaît.' },
      { title: 'Ce qu’on voit', scene: 'resultat',
        text: 'Le faisceau conducteur coloré : xylème vert vers l’intérieur, phloème rose vers l’extérieur.',
        cle: 'Situer les deux tissus l’un par rapport à l’autre avant de les nommer.' },
    ],
    cadre: ['Lame de rasoir : couper en s’éloignant des doigts', 'Bain oxydant et acides dilués : gants et lunettes, avec un encadrement'],
  },

  {
    key: 'ecrasement-racine',
    name: 'Écrasement de pointe de racine',
    family: 'Histologie',
    lede: 'La préparation classique pour voir les chromosomes : une pointe de racine en croissance, ramollie, colorée, puis étalée en une seule couche de cellules.',
    reveals: 'Toutes les phases de la mitose, cellule par cellule, et la proportion de cellules en division dans un méristème.',
    principe: 'Dans une pointe de racine, les cellules se divisent sans arrêt. Un bain acide chaud dissout le ciment qui les colle ; elles peuvent alors s’étaler sous la lamelle, en une couche assez mince pour que chaque noyau soit lisible.',
    organs: ['racine'],
    tissues: ['meristeme'],
    result: {
      sim: 'meristeme', stain: 'orceine',
      text: 'Les chromosomes, fortement colorés, apparaissent dans les cellules en division ; les noyaux au repos restent pâles. Cliquer une cellule en division ouvre la mitose, phase par phase.',
    },
    steps: [
      { title: 'Faire pousser les racines', scene: 'racine', duree: '2 à 4 jours',
        text: 'Un bulbe posé sur l’eau émet des racines dont les pointes sont pleines de divisions.',
        cle: 'Prélever le dernier centimètre, là où les cellules se divisent.' },
      { title: 'Fixer', scene: 'lame', duree: 'au moins 1 h', params: { label: 'fixateur' },
        text: 'Le fixateur immobilise les cellules à l’instant où elles sont, chacune à une phase différente : c’est ce qui permet de voir toutes les phases sur une même lame.' },
      { title: 'Ramollir', scene: 'racine', duree: '5 à 10 min dans HCl 1 M à 60 °C', params: { bain: 1 },
        text: 'Un bain acide tiède dissout la lamelle qui soude les cellules entre elles.',
        cle: 'Un temps juste : trop court les cellules restent collées, trop long la chromatine s’abîme.' },
      { title: 'Colorer et écraser', scene: 'ecrasement', duree: '10 à 15 min d’orcéine acétique',
        text: 'La pointe colorée est écrasée sous la lamelle, d’une pression verticale, jusqu’à obtenir une seule couche de cellules.',
        piege: 'Une lamelle qui glisse déchire les cellules et disperse les chromosomes.' },
      { title: 'Ce qu’on voit', scene: 'resultat',
        text: 'Le méristème coloré, chaque cellule à sa phase.',
        cle: 'Pour une proportion fiable, compter beaucoup de cellules.' },
    ],
    cadre: ['Acide dilué chaud et colorants acétiques : gants, lunettes, encadrement'],
  },

  {
    key: 'gram',
    name: 'Isolement en stries et coloration de Gram',
    family: 'Microbiologie',
    lede: 'Obtenir des colonies issues chacune d’une seule cellule, puis les colorer : certaines bactéries restent violettes, d’autres deviennent roses.',
    reveals: 'La différence entre B. subtilis, à paroi épaisse, et E. coli, à paroi fine doublée d’une membrane externe.',
    principe: 'Un complexe coloré violet se forme à l’intérieur de la cellule. Une paroi épaisse le retient quand on décolore ; une paroi fine le laisse partir, et un second colorant vient alors remplacer le violet par du rose. La différence observée est une différence de structure de paroi.',
    organs: ['biofilm', 'colonie'],
    tissues: ['biofilm', 'coli'],
    cells: ['bacterienne'],
    result: {
      sim: 'biofilm', stain: 'gram',
      text: 'Violet : Gram positif. Rose : Gram négatif. Tout se joue à la décoloration — c’est elle qui révèle la différence de paroi.',
    },
    steps: [
      { title: 'Isoler en stries', scene: 'boite',
        text: 'L’échantillon est étalé dans un premier secteur de la boîte, puis chaque secteur suivant est tracé depuis le précédent avec un outil stérilisé : la densité baisse jusqu’à des colonies séparées.',
        cle: 'Stériliser entre chaque secteur, et laisser refroidir avant de toucher la gélose.',
        piege: 'Des secteurs qui se recoupent : aucune colonie isolée, donc aucune culture pure.' },
      { title: 'Incuber', scene: 'etuve', duree: '18 à 24 h à 37 °C',
        text: 'Les boîtes passent à l’étuve, retournées pour que la condensation ne retombe pas sur la gélose.',
        cle: 'Étiqueter le fond, pas le couvercle.' },
      { title: 'Préparer le frottis', scene: 'frottis',
        text: 'Un peu d’une colonie est étalé en couche très mince sur une lame, séché, puis fixé.',
        cle: 'Un frottis que l’on distingue à peine.',
        piege: 'Un frottis épais ne se décolore pas à cœur et fait passer des Gram négatif pour des Gram positif.' },
      { title: 'Colorer', scene: 'coloration', duree: 'violet 1 min, lugol 1 min, alcool 5 à 15 s, safranine 1 min', params: { seq: 'gram' },
        text: 'Le premier colorant teinte tout, un réactif le fixe en complexe, un solvant décolore, un dernier colorant recolore ce qui a été décoloré.',
        cle: 'La décoloration est l’étape décisive : trop longue, tout paraît Gram négatif ; trop courte, tout paraît Gram positif.' },
      { title: 'Ce qu’on voit', scene: 'resultat',
        text: 'Le biofilm coloré, à l’immersion.',
        cle: 'Toujours des témoins positif et négatif connus sur la même lame : eux seuls disent si la décoloration était juste.' },
    ],
    cadre: ['Toute culture est manipulée comme potentiellement pathogène, en laboratoire encadré', 'Souches de niveau 1 uniquement en enseignement ; déchets inactivés'],
  },

  {
    key: 'pcr',
    name: 'PCR : chercher une séquence propre à une espèce',
    family: 'Biologie moléculaire',
    lede: 'Multiplier un fragment d’ADN choisi, pour savoir s’il était présent. Le résultat ne vaut que par ses témoins.',
    reveals: 'La présence d’une espèce dans un échantillon, ou la diversité des espèces d’un milieu quand on amplifie un gène commun à toutes avant de le séquencer.',
    principe: 'Deux amorces encadrent la région cherchée. À chaque cycle, les brins se séparent, les amorces s’y fixent, une enzyme recopie : la région encadrée double, le reste du génome non. Après trente cycles, elle est assez abondante pour être vue sur un gel — et une seule molécule contaminante le devient tout autant.',
    organs: ['colonie', 'biofilm', 'mycorhize', 'levure', 'carpophore', 'intestin'],
    tissues: ['coli', 'biofilm', 'arbuscule', 'levure'],
    cells: ['bacterienne', 'fongique'],
    steps: [
      { title: 'Extraire l’ADN', scene: 'tube', duree: '30 min à 1 h selon le kit',
        text: 'Les cellules sont ouvertes, l’ADN séparé du reste, puis récupéré dans un petit volume.',
        cle: 'Traiter un tube « à vide », sans échantillon, exactement comme les autres : il révélera une contamination des réactifs.',
        piege: 'Des traces de solvant de lavage restées dans l’éluat inhibent l’enzyme.' },
      { title: 'Choisir les amorces', scene: 'guide',
        text: 'Pour identifier une bactérie : des amorces d’un gène présent chez toutes, puis séquençage ; ou des amorces d’une séquence propre à l’espèce cherchée. Pour un champignon, une région qui varie beaucoup d’une espèce à l’autre. On vérifie en amont, par comparaison de séquences, qu’elles ne reconnaissent que la cible.',
        cle: 'Deux amorces de températures de fusion proches.',
        piege: 'Des amorces qui s’apparient entre elles donnent une petite bande parasite.' },
      { title: 'Répartir les tubes', scene: 'pipette', interactive: 'pipette',
        text: 'Un mélange commun est réparti, puis l’ADN ajouté : les échantillons, un témoin sans ADN, un témoin positif connu, et le tube à vide de l’extraction.',
        cle: 'Préparer loin de tout ADN déjà amplifié, et pipeter le témoin négatif en dernier : il voit tout ce qui aurait pu contaminer.',
        piege: 'Un produit amplifié rapporté dans la zone de préparation rend tous les tubes positifs.' },
      { title: 'Lancer les cycles', scene: 'cycleur', duree: '30 à 35 cycles : 1 h 30 à 2 h',
        text: 'Chaque cycle enchaîne séparation des brins, fixation des amorces, copie. La température de fixation décide de la spécificité.',
        cle: 'Une température de fixation ajustée aux amorces.',
        piege: 'Trop basse, les amorces se fixent ailleurs et des bandes non attendues apparaissent.' },
      { title: 'Lire le gel', scene: 'gel', duree: 'migration 30 à 45 min',
        text: 'Les produits migrent et se séparent par taille, à côté d’un marqueur de référence. On lit les témoins d’abord, les échantillons ensuite.',
        cle: 'Une bande dans le témoin négatif invalide toute la série, quels que soient les échantillons. Rien dans le témoin positif signifie que la réaction n’a pas marché : on ne conclut pas.',
        variantes: [
          { key: 'ok', label: 'Série valide', effet: 'Une bande à la taille attendue chez l’échantillon et chez le témoin positif, rien chez le témoin négatif : le résultat se lit.' },
          { key: 'contamination', label: 'Témoin négatif positif', effet: 'Une bande est apparue dans le tube d’eau. Elle ne peut venir que d’un ADN entré en route : toute la série tombe, y compris les échantillons qui paraissent corrects.' },
          { key: 'inhibition', label: 'Rien du tout', effet: 'Même le témoin positif est vide : la réaction n’a pas eu lieu. On ne peut pas dire que l’espèce est absente — seulement que l’essai a échoué.' },
          { key: 'dimeres', label: 'Bandes parasites', effet: 'Une bande très basse, présente partout : les amorces se sont appariées entre elles. Et des bandes de tailles inattendues : l’hybridation était trop permissive.' },
        ] },
    ],
    cadre: ['Colorants d’ADN et lampe UV : gants, protection des yeux, encadrement'],
    refs: [
      { label: 'Kwok & Higuchi 1989 — éviter les faux positifs en PCR', url: 'https://doi.org/10.1038/339237a0' },
      { label: 'Weisburg et al. 1991 — amplification du gène ribosomique bactérien', url: 'https://doi.org/10.1128/jb.173.2.697-703.1991' },
    ],
  },

  {
    key: 'pipetage',
    name: 'Le pipetage',
    family: 'Biologie moléculaire',
    lede: 'Le geste dont dépendent tous les autres. Mal pipeter fausse une PCR, une gamme, un dosage — sans que rien ne le signale.',
    reveals: 'Rien en soi : tout ce qu’on mesure en dépend.',
    principe: 'Une micropipette déplace un volume d’air qui déplace le liquide. Tout ce qui change ce volume d’air — un cône mal posé, un piston relâché d’un coup, une profondeur d’immersion trop grande — change le volume prélevé, de quelques pour cent, invisible à l’œil et décisif sur un résultat.',
    organs: [],
    tissues: [],
    steps: [
      { title: 'À toi de pipeter', scene: 'pipette', interactive: 'pipette',
        text: 'Choisir la pipette adaptée au volume, régler, poser un cône neuf, aspirer lentement, distribuer contre la paroi, éjecter. Le score indique ce qui, dans le geste, a faussé le volume.',
        cle: 'La plus petite pipette qui contient le volume, une aspiration et un relâchement lents, une immersion juste sous la surface.',
        piege: 'Un relâchement brusque fait des bulles et un volume faux.' },
    ],
    cadre: ['Ne jamais renverser une pipette dont le cône est plein'],
  },

  {
    key: 'elisa',
    name: 'ELISA : doser une protéine',
    family: 'Immunologie',
    lede: 'Mesurer la quantité d’une protéine dans un échantillon, en la prenant entre deux anticorps, et en traduisant sa présence en couleur.',
    reveals: 'La concentration d’une protéine précise — par exemple une protéine du muscle cardiaque libérée dans le sang quand des cardiomyocytes meurent, cellules que le cœur ne remplace pas.',
    principe: 'Un premier anticorps, fixé au fond du puits, capture la protéine ; un second, qui reconnaît une autre partie de la même protéine, vient s’y ajouter et porte une enzyme. L’enzyme transforme un substrat en produit coloré : l’intensité de la couleur suit la quantité de protéine, et une gamme de concentrations connues sert d’échelle.',
    organs: ['coeur'],
    tissues: ['myocarde'],
    steps: [
      { title: 'Préparer la plaque', scene: 'plaque', duree: 'une nuit à 4 °C', params: { etat: 'capture' },
        text: 'L’anticorps de capture est laissé s’adsorber au fond des puits, puis ce qui reste libre du plastique est saturé pour que rien d’autre ne s’y colle.',
        cle: 'Ne jamais laisser les puits sécher.' },
      { title: 'Gamme et échantillons', scene: 'plaque', duree: '1 à 2 h d’incubation', params: { etat: 'depots' }, interactive: 'pipette',
        text: 'Des concentrations connues construisent la courbe de référence ; les échantillons sont déposés au moins en double, et des puits ne reçoivent que du tampon pour mesurer le fond.',
        cle: 'Un cône neuf à chaque puits, et le même rythme de dépôt pour toute la plaque.',
        piege: 'Garder le même cône le long d’une gamme entraîne du concentré dans les dilutions.' },
      { title: 'Révéler', scene: 'plaque', duree: '15 à 30 min de substrat, à l’abri de la lumière', params: { etat: 'revelation' },
        text: 'Le second anticorps et son enzyme sont ajoutés, les puits lavés entre chaque étape, puis le substrat fait apparaître la couleur, que l’on arrête au même moment partout.',
        cle: 'Les lavages : c’est eux qui font la différence entre un signal et un fond.',
        piege: 'Des lavages bâclés colorent même les puits témoins et noient les faibles concentrations.' },
      { title: 'Lire et calculer', scene: 'lecteur',
        text: 'L’appareil mesure l’absorbance de chaque puits. Une courbe est ajustée sur la gamme, et les échantillons y sont lus — seulement dans la zone où elle monte.',
        cle: 'Ne jamais lire un échantillon hors de la gamme : il faut le diluer et recommencer.' },
    ],
    cadre: ['Échantillons biologiques humains : considérés comme potentiellement infectieux', 'Acides et substrats : encadrement, protections'],
    refs: [{ label: 'Engvall & Perlmann 1971 — le principe de l’ELISA', url: 'https://doi.org/10.1016/0019-2791(71)90454-X' }],
  },

  {
    key: 'crispr-cas',
    name: 'CRISPR-Cas9 : couper un gène choisi',
    family: 'Génome',
    lede: 'Guider une enzyme vers une séquence précise du génome pour la couper, et observer ce que devient la cellule sans ce gène.',
    reveals: 'Le rôle d’un gène : ce que la cellule ne sait plus faire quand il est éteint.',
    principe: 'La protéine Cas9 est une nucléase qui ne coupe que là où un petit ARN guide l’amène, à condition qu’un motif court soit présent juste à côté sur l’ADN. La cellule répare la coupure, souvent en perdant ou ajoutant quelques bases : le gène devient illisible. La spécificité vient donc entièrement du choix du guide.',
    organs: ['levure'],
    tissues: ['levure'],
    cells: ['fongique', 'animale'],
    atelier: { to: '/crispr', label: 'Atelier CRISPR : concevoir un guide' },
    steps: [
      { title: 'Choisir le guide', scene: 'guide',
        text: 'Une vingtaine de bases, dans le gène visé, suivies du motif que l’enzyme exige. On compare ensuite cette séquence au reste du génome pour repérer les sites où elle pourrait aussi se fixer.',
        cle: 'La recherche des cibles secondaires : c’est elle qui sépare une expérience interprétable d’un génome abîmé au hasard.' },
      { title: 'Introduire dans la cellule', scene: 'cellule',
        text: 'Le guide et l’enzyme sont associés hors de la cellule, puis introduits ensemble. Comme ils ne durent pas, la fenêtre de coupure est courte et le risque de coupures secondaires diminue.',
        cle: 'Un témoin de cellules traitées sans guide : il montre ce que fait le traitement lui-même.' },
      { title: 'Réparer', scene: 'cellule', params: { etape: 'reparation' },
        text: 'La cellule recolle la coupure. Soit elle le fait rapidement, en perdant quelques bases, ce qui éteint le gène ; soit, si on lui fournit une matrice, elle recopie la séquence voulue.',
        cle: 'Les deux voies ne donnent pas le même résultat : il faut savoir laquelle on cherche.' },
      { title: 'Vérifier', scene: 'controle',
        text: 'La région est amplifiée puis analysée pour voir si elle a changé, et le séquençage dit exactement quelle modification porte chaque cellule.',
        cle: 'Sans vérification de séquence, on ne sait pas ce qu’on observe : un phénotype peut venir d’une autre cause.' },
      { title: 'Ce qu’on voit', scene: 'cellule', params: { etape: 'reparation' },
        text: 'Chez la levure, éteindre un gène de séparation cellulaire donne des cellules qui bourgeonnent sans se détacher : elles restent accrochées en chaînes. Le phénotype se lit au microscope, mais il ne vaut que confirmé par la séquence.',
        cle: 'Comparer toujours à des cellules traitées sans guide, cultivées en même temps.' },
    ],
    cadre: [
      'Modification du génome : encadrement institutionnel, cadre réglementaire et déclaration selon les pays',
      'Rien de tout cela ne concerne des cellules humaines transmissibles, interdites dans ce cadre',
      'Organismes génétiquement modifiés : confinement et inactivation des déchets',
    ],
    refs: [
      { label: 'Jinek et al. 2012 — coupure de l’ADN guidée par un ARN', url: 'https://doi.org/10.1126/science.1225829' },
      { label: 'DiCarlo et al. 2013 — édition du génome de la levure', url: 'https://doi.org/10.1093/nar/gkt135' },
    ],
  },
]

export const METHOD_BY_KEY: Record<string, Method> = Object.fromEntries(
  METHODS.map((m) => [m.key, m]),
)

/** Les méthodes qui permettent de voir un organe donné. */
export function methodsForOrgan(key: string): Method[] {
  return METHODS.filter((m) => m.organs.includes(key))
}

/** Les méthodes qui permettent de voir un tissu donné. */
export function methodsForTissue(key: string): Method[] {
  return METHODS.filter((m) => m.tissues.includes(key))
}

/** Les méthodes qui permettent de voir un type cellulaire donné. */
export function methodsForCell(type: CellType): Method[] {
  return METHODS.filter((m) => m.cells?.includes(type))
}

/** Les ateliers déjà présents dans l'application, listés sur la page Méthodes. */
export const ATELIERS: { to: string; label: string; note: string }[] = [
  { to: '/crispr', label: 'Atelier CRISPR', note: 'Concevoir un guide, voir la coupure et la réparation.' },
  { to: '/proteines', label: 'Laboratoire de protéines', note: 'Replier une chaîne, voir la forme décider de la fonction.' },
  { to: '/demonter', label: 'Établi', note: 'Assembler les pièces d’une cellule et les mettre en marche.' },
  { to: '/neurone', label: 'Neurone', note: 'Suivre un potentiel d’action le long de l’axone.' },
  { to: '/molecule', label: 'L’ADN, de l’hélice au chromosome', note: 'Les cinq niveaux de repliement, et les machines qui lisent l’ADN.' },
  { to: '/mitochondrie', label: 'Mitochondrie', note: 'Fabriquer l’ATP, et ce qui l’arrête.' },
  { to: '/chloroplaste', label: 'Chloroplaste', note: 'Capter la lumière.' },
  { to: '/membrane', label: 'Membrane et canaux', note: 'Laisser entrer, garder dehors.' },
  { to: '/insuline', label: 'Insuline', note: 'Une hormone, sa forme, son récepteur.' },
  { to: '/anticorps', label: 'Anticorps', note: 'Reconnaître une cible.' },
  { to: '/virus', label: 'Virus', note: 'Entrer dans une cellule et s’y copier.' },
  { to: '/bacterie', label: 'Bactérie', note: 'Une cellule sans noyau.' },
  { to: '/petase', label: 'PETase', note: 'Une enzyme qui digère le plastique.' },
]
