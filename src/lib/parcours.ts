/**
 * Le parcours d'un tissu : l'histoire qu'il raconte, dans l'ordre, étape par étape.
 *
 * Les panneaux disent tout ce qu'il y a à savoir, mais d'un bloc. Le parcours
 * le raconte dans la scène : chaque étape est posée sur une cellule vivante du
 * bon type (une pastille numérotée la suit), la scène éteint les autres, et
 * une flèche dit dans quel sens le tissu se développe quand il y en a un.
 *
 * - `types` : les cellules de l'étape ; la pastille suit l'une d'elles.
 * - `choix` : laquelle (la plus haute, la plus basse, la plus centrale…).
 * - `sens` : tracer la flèche de la première à la dernière étape. On ne la
 *   trace pas quand les étapes se succèdent sur place (une lignée qui mûrit
 *   là où elle est née, une réparation, une colonie).
 *
 * Rien n'est retiré des panneaux : le parcours ajoute un ordre de lecture.
 */
export type Choix = 'haut' | 'bas' | 'gauche' | 'droite' | 'centre'

export interface EtapeParcours {
  label: string
  texte: string
  types: string[]
  choix?: Choix
}

export interface Parcours {
  /** Ce que raconte le parcours, en une ligne. */
  titre: string
  /** Le libellé de la flèche (ce qui avance, d'où vers où), si le tissu a un sens. */
  sens?: string
  etapes: EtapeParcours[]
  /** Ce sur quoi s'appuie le récit, en plus des références du tissu. */
  sources?: { titre: string; doi: string }[]
}

export const PARCOURS: Record<string, Parcours> = {
  intestin: {
    titre: 'Une cellule naît au fond de la crypte, monte, travaille, puis tombe au sommet : 3 à 5 jours.',
    sens: 'De la crypte au sommet',
    etapes: [
      { label: 'Cellule souche', types: ['stem'], choix: 'bas',
        texte: 'Au fond de la crypte, entre les cellules de Paneth qui l’entretiennent, une cellule souche LGR5 se divise environ une fois par jour. Une fille reste souche, l’autre part vers le haut.' },
      { label: 'Amplification', types: ['ta'], choix: 'centre',
        texte: 'Les filles se divisent encore quelques fois en montant : c’est la zone d’amplification, là où le tissu fabrique le nombre.' },
      { label: 'Choix du destin', types: ['goblet', 'enteroendocrine', 'tuft', 'paneth'], choix: 'centre',
        texte: 'Le voisinage (signal Notch) tranche : la plupart deviennent absorbantes ; quelques-unes, sous ATOH1, deviennent sécrétrices : caliciformes (mucus), entéroendocrines (hormones), en touffe, ou Paneth, qui redescendent au fond.' },
      { label: 'Au travail', types: ['enterocyte'], choix: 'centre',
        texte: 'L’entérocyte absorbe les nutriments par sa bordure en brosse pendant qu’il continue de monter, poussé par celles qui naissent sous lui.' },
      { label: 'Mort au sommet', types: ['enterocyte'], choix: 'haut',
        texte: 'Arrivée au sommet de la villosité, la cellule se détache et meurt : la paroi de l’intestin est entièrement renouvelée en quelques jours.' },
    ],
  },
  peau: {
    titre: 'Un kératinocyte naît en bas, monte en se transformant, et finit en écaille morte à la surface.',
    sens: 'De la couche basale à la surface',
    etapes: [
      { label: 'Couche basale', types: ['basale'], choix: 'bas',
        texte: 'Collées à la lame basale, les cellules basales (KRT5, KRT14) se divisent. Une fille reste en bas ; l’autre quitte la couche et commence à monter.' },
      { label: 'Couche épineuse', types: ['epineuse'], choix: 'centre',
        texte: 'Elle sort du cycle, change de kératines (KRT1, KRT10) et s’accroche à ses voisines par des desmosomes : les « épines » vues au microscope.' },
      { label: 'Couche granuleuse', types: ['granuleuse'], choix: 'centre',
        texte: 'Elle se remplit de grains (kératohyaline, filaggrine), scelle l’espace entre cellules par des jonctions serrées, puis détruit son propre noyau.' },
      { label: 'Couche cornée', types: ['corneocyte'], choix: 'haut',
        texte: 'Morte, aplatie, pleine de kératine : la cornéocyte fait la barrière, puis se détache. La traversée prend environ un mois.' },
      { label: 'À côté : le pigment', types: ['melanocyte'], choix: 'centre',
        texte: 'Dans la couche basale, le mélanocyte ne monte pas : il fabrique la mélanine et la passe aux kératinocytes voisins par ses prolongements.' },
    ],
  },
  germinal: {
    titre: 'Une cellule germinale part de la paroi du tube et avance vers sa lumière en faisant sa méiose.',
    sens: 'De la paroi à la lumière du tube',
    etapes: [
      { label: 'Spermatogonie souche', types: ['souche'], choix: 'bas',
        texte: 'Contre la lame basale, la spermatogonie souche (2n) se divise par mitose : une fille reste souche, l’autre s’engage.' },
      { label: 'Spermatogonie engagée', types: ['spermatogonie'], choix: 'centre',
        texte: 'Elle se divise encore par mitose, ses filles restant reliées par des ponts de cytoplasme, et prépare l’entrée en méiose.' },
      { label: 'Méiose I', types: ['spermatocyte1'], choix: 'centre',
        texte: 'Le spermatocyte I franchit la barrière formée par les cellules de Sertoli. Sa longue prophase I apparie les chromosomes homologues et les fait échanger des morceaux (crossing-over).' },
      { label: 'Méiose II', types: ['spermatocyte2'], choix: 'centre',
        texte: 'Le spermatocyte II (n) ne garde qu’un chromosome de chaque paire ; il se divise vite, en séparant les chromatides sœurs.' },
      { label: 'Spermatide, puis spermatozoïde', types: ['spermatide'], choix: 'haut',
        texte: 'La spermatide haploïde ne se divise plus : elle se transforme (noyau compacté par les protamines, acrosome, flagelle) puis est libérée dans la lumière du tube.' },
    ],
  },
  bronche: {
    titre: 'La paroi des bronches se répare depuis le bas : une cellule basale monte et choisit un métier.',
    sens: 'De la base vers la lumière',
    etapes: [
      { label: 'Cellule basale', types: ['basale'], choix: 'bas',
        texte: 'Les cellules basales (KRT5, TP63) sont les souches de la paroi : elles se divisent pour remplacer une cellule perdue.' },
      { label: 'En montée', types: ['immature'], choix: 'centre',
        texte: 'Une fille quitte la base et monte vers la lumière en se spécialisant.' },
      { label: 'Club', types: ['club'], choix: 'haut',
        texte: 'Elle peut devenir cellule club, qui sécrète des protéines protectrices et peut elle-même donner une cellule ciliée.' },
      { label: 'Ciliée ou caliciforme', types: ['ciliee', 'caliciforme'], choix: 'haut',
        texte: 'La cellule caliciforme sécrète le mucus qui piège les poussières ; les cellules ciliées le poussent vers la gorge en battant de leurs cils.' },
    ],
  },
  moelle: {
    titre: 'Une cellule souche rare donne, par étapes, toutes les cellules du sang, qui passent ensuite dans le vaisseau.',
    sens: 'De la niche au vaisseau',
    etapes: [
      { label: 'Cellule souche (HSC)', types: ['hsc'], choix: 'centre',
        texte: 'Dans sa niche, près des vaisseaux, la cellule souche du sang se divise rarement ; elle se maintient et alimente tout le reste.' },
      { label: 'Progéniteur multipotent', types: ['mpp'], choix: 'centre',
        texte: 'Sa fille multipotente se divise davantage et commence à choisir une lignée.' },
      { label: 'Globules rouges', types: ['proerythroblaste', 'erythroblaste', 'reticulocyte'], choix: 'centre',
        texte: 'Lignée rouge : le proérythroblaste se charge d’hémoglobine, rapetisse, puis l’érythroblaste expulse son noyau ; le réticulocyte obtenu passe dans le sang.' },
      { label: 'Globules blancs et plaquettes', types: ['myeloblaste', 'promyelocyte', 'myelocyte', 'neutrophile', 'megacaryocyte', 'proB', 'preB', 'bImmature'], choix: 'centre',
        texte: 'D’autres lignées donnent les neutrophiles (myéloblaste → neutrophile), les lymphocytes B (pro-B → B immature) ou le mégacaryocyte, géant, qui découpe les plaquettes.' },
      { label: 'Vers le sang', types: ['reticulocyte', 'neutrophile'], choix: 'haut',
        texte: 'Les cellules mûres traversent la paroi du capillaire sinusoïde et partent dans la circulation.' },
    ],
  },
  os: {
    titre: 'Une unité de remodelage creuse l’os vieux et le remplace par un ostéon neuf : résorption devant, formation derrière.',
    sens: 'Le front avance vers la droite',
    etapes: [
      { label: 'Ostéoclastes', types: ['osteoclaste'], choix: 'droite',
        texte: 'Devant, des ostéoclastes géants, nés de la fusion de précurseurs venus du sang, creusent un tunnel : ils acidifient la surface pour dissoudre le minéral et digèrent le collagène (cathepsine K).' },
      { label: 'Précurseurs', types: ['preosteoclaste'], choix: 'centre',
        texte: 'Le vaisseau qui suit le tunnel apporte des précurseurs ; RANKL, fabriqué surtout par les ostéocytes, les fait fusionner en nouveaux ostéoclastes.' },
      { label: 'Ostéoblastes', types: ['osteoblaste'], choix: 'centre',
        texte: 'Derrière une courte zone d’inversion, les ostéoblastes tapissent la paroi et déposent l’ostéoïde (collagène de type I), qui se minéralise ensuite. Le tunnel se referme en lamelles concentriques.' },
      { label: 'Ostéocytes', types: ['osteocyte'], choix: 'gauche',
        texte: 'Certains ostéoblastes se laissent emmurer : devenus ostéocytes, ils restent reliés par leurs canalicules et sentent les contraintes. Les autres s’aplatissent en cellules bordantes ; il ne reste qu’un canal central : un ostéon neuf.' },
    ],
  },
  meristeme: {
    titre: 'À la pointe de la racine, un réservoir de cellules fabrique la racine qui s’allonge derrière lui.',
    sens: 'De la pointe vers les cellules mûres',
    etapes: [
      { label: 'Centre quiescent', types: ['quiescent'], choix: 'centre',
        texte: 'Un petit groupe de cellules qui se divisent rarement : il garde autour de lui les cellules initiales, qui elles se divisent et fabriquent tous les tissus.' },
      { label: 'Coiffe', types: ['columelle', 'coiffe'], choix: 'bas',
        texte: 'Vers le bas, la coiffe protège la pointe ; la columelle sent la gravité (grains d’amidon qui sédimentent). Ses cellules externes se détachent dans le sol.' },
      { label: 'Zone de division', types: ['cortex', 'endoderme', 'pericycle'], choix: 'bas',
        texte: 'Vers le haut, les filles des initiales se divisent encore, en files bien rangées : épiderme, cortex, endoderme, péricycle, futur tissu conducteur.' },
      { label: 'Élongation, puis différenciation', types: ['epiderme_poil', 'vaisseau', 'xyleme'], choix: 'haut',
        texte: 'Plus haut, les cellules s’allongent puis prennent leur forme finale : poils absorbants, vaisseaux du xylème (cellules mortes, à paroi lignifiée). Ce n’est pas la cellule qui monte : c’est la pointe qui s’éloigne d’elle en poussant.' },
    ],
    sources: [
      { titre: 'van den Berg et al. 1997 : le centre quiescent empêche les cellules voisines de se différencier', doi: '10.1038/36856' },
      { titre: 'Mendocilla Sato et al. 2015 : la columelle perçoit la gravité par ses amyloplastes qui sédimentent', doi: '10.1093/jxb/eru515' },
    ],
  },
  stomates: {
    titre: 'Un stomate naît sur place, au bout d’une courte suite de divisions dans l’épiderme de la feuille.',
    etapes: [
      { label: 'Protoderme', types: ['protoderme'], choix: 'centre',
        texte: 'Les cellules de l’épiderme jeune se divisent sans se spécialiser encore.' },
      { label: 'Précurseur', types: ['precurseur'], choix: 'centre',
        texte: 'L’une se divise de façon inégale ; la petite cellule deviendra la mère du stomate. Chez Arabidopsis, le modèle le plus étudié, elle peut recommencer plusieurs fois. Chez les monocotylédones comme le lis, les stomates naissent plutôt en files, au bout d’une seule division inégale.' },
      { label: 'Mère de stomate', types: ['gmc'], choix: 'centre',
        texte: 'Elle devient cellule mère de stomate et se divise une seule fois, en deux moitiés égales.' },
      { label: 'Cellules de garde', types: ['garde'], choix: 'centre',
        texte: 'Les deux filles deviennent cellules de garde : en gonflant ou en se vidant d’eau, elles ouvrent ou ferment le pore. Chez les graminées, deux cellules annexes s’y ajoutent et rendent le stomate plus réactif.' },
    ],
    sources: [
      { titre: 'Raissig et al. 2017 : chez les graminées, MUTE recrute aussi des cellules annexes', doi: '10.1126/science.aal3254' },
    ],
  },
  sporogene: {
    titre: 'Dans l’anthère, une cellule mère fait sa méiose et donne quatre grains de pollen.',
    etapes: [
      { label: 'Cellule mère', types: ['mere'], choix: 'centre',
        texte: 'La cellule mère des microspores (2n) entre en méiose, nourrie par le tapis qui tapisse la loge.' },
      { label: 'Dyade (méiose I)', types: ['dyade'], choix: 'centre',
        texte: 'La méiose I sépare les chromosomes homologues : deux cellules.' },
      { label: 'Tétrade (méiose II)', types: ['tetrade'], choix: 'centre',
        texte: 'La méiose II sépare les chromatides : quatre cellules haploïdes, encore enfermées ensemble.' },
      { label: 'Microspore', types: ['microspore'], choix: 'centre',
        texte: 'Les quatre se libèrent ; chaque microspore construit sa paroi épaisse.' },
      { label: 'Grain de pollen', types: ['vegetative', 'generative'], choix: 'centre',
        texte: 'Une mitose inégale donne une grande cellule végétative (le futur tube pollinique) et une petite cellule générative (les futurs gamètes mâles).' },
    ],
  },
  xyleme: {
    titre: 'Le procambium fabrique les deux tuyaux de la plante : le xylème monte l’eau, le phloème descend les sucres.',
    etapes: [
      { label: 'Procambium', types: ['procambium'], choix: 'centre',
        texte: 'Des cellules allongées qui se divisent et fabriquent, de part et d’autre, xylème et phloème.' },
      { label: 'Protoxylème, puis métaxylème', types: ['protoxyleme', 'metaxyleme'], choix: 'centre',
        texte: 'Le xylème mûrit en mourant : la cellule dépose une paroi de lignine, se vide, et devient un tube creux qui conduit l’eau.' },
      { label: 'Tube criblé et cellule compagne', types: ['tube', 'compagne'], choix: 'centre',
        texte: 'Côté phloème, le tube criblé reste vivant mais perd son noyau ; sa cellule compagne, sœur issue de la même division, le fait vivre.' },
      { label: 'Fibres', types: ['fibre'], choix: 'centre',
        texte: 'Des fibres à paroi épaisse tiennent le faisceau.' },
    ],
  },
  muscle: {
    titre: 'Un muscle abîmé se répare grâce aux cellules satellites qui dormaient contre ses fibres.',
    etapes: [
      { label: 'La lésion', types: ['necrose'], choix: 'centre',
        texte: 'Un segment de fibre est abîmé et meurt.' },
      { label: 'Nettoyage', types: ['macrophage'], choix: 'centre',
        texte: 'Les macrophages arrivent, dévorent les débris et libèrent les signaux qui réveillent les cellules satellites.' },
      { label: 'Réveil des satellites', types: ['satellite', 'activee'], choix: 'centre',
        texte: 'Les cellules satellites (PAX7), collées sous la membrane de la fibre, sortent du repos.' },
      { label: 'Myoblastes', types: ['myoblaste', 'myocyte'], choix: 'centre',
        texte: 'Leurs filles se multiplient (myoblastes), puis s’arrêtent et deviennent des myocytes prêts à fusionner.' },
      { label: 'Fusion', types: ['myotube'], choix: 'centre',
        texte: 'Les myocytes fusionnent entre eux ou avec la fibre : le myotube, avec ses noyaux encore au centre, comble la lésion.' },
    ],
  },
  cortex: {
    titre: 'Les neurones du cortex ne se renouvellent pas. Une lignée, elle, continue toute la vie : celle qui fabrique la myéline.',
    etapes: [
      { label: 'Neurones : ils ne se divisent plus', types: ['pyramidal', 'interneurone'], choix: 'centre',
        texte: 'Les neurones pyramidaux (excitateurs) et les interneurones (inhibiteurs) sont là depuis la naissance. Une décharge (éclair jaune) part du corps et file le long de l’axone.' },
      { label: 'Précurseur (OPC)', types: ['opc'], choix: 'centre',
        texte: 'Le précurseur d’oligodendrocyte (PDGFRA, OLIG2) est la seule cellule du cortex adulte qui se divise régulièrement. Après une division, une fille reste précurseur.' },
      { label: 'Pré-myélinisant', types: ['premyel', 'opc'], choix: 'centre',
        texte: 'L’autre fille sort du cycle, éteint PDGFRA et lance ses prolongements à la recherche d’axones à gainer.' },
      { label: 'Oligodendrocyte', types: ['oligo'], choix: 'centre',
        texte: 'Il enroule des gaines de myéline (MBP, PLP1) autour de segments de plusieurs axones et laisse entre elles des nœuds de Ranvier.' },
      { label: 'Ce que ça change', types: ['pyramidal'], choix: 'haut',
        texte: 'Sur un axone gainé, l’influx saute d’un nœud à l’autre et va beaucoup plus vite : compare les étincelles sur les axones avec et sans gaine.' },
      { label: 'Les gardiens', types: ['astrocyte', 'microglie'], choix: 'centre',
        texte: 'Autour, les astrocytes posent leurs pieds sur le capillaire et recyclent le glutamate ; la microglie palpe sans cesse le tissu et élimine les débris.' },
    ],
  },
  myocarde: {
    titre: 'Chaque battement suit le même chemin électrique, du nœud sinusal aux ventricules.',
    sens: 'Le chemin de l’influx',
    etapes: [
      { label: 'Nœud sinusal', types: ['sinusal'], choix: 'centre',
        texte: 'Ses cellules se dépolarisent toutes seules, à leur rythme : c’est le pacemaker.' },
      { label: 'Oreillettes', types: ['auriculaire'], choix: 'centre',
        texte: 'L’influx se propage aux oreillettes, qui se contractent les premières.' },
      { label: 'Nœud auriculo-ventriculaire', types: ['nav'], choix: 'centre',
        texte: 'Le nœud AV conduit lentement : ce retard laisse aux ventricules le temps de se remplir.' },
      { label: 'Réseau de Purkinje', types: ['purkinje'], choix: 'centre',
        texte: 'Les fibres de Purkinje, très rapides, distribuent l’influx dans tout le ventricule.' },
      { label: 'Ventricules', types: ['ventriculaire'], choix: 'centre',
        texte: 'Les cardiomyocytes, reliés par leurs disques intercalaires, se contractent presque ensemble et chassent le sang.' },
    ],
  },
  tubulaire: {
    titre: 'Le filtrat suit le néphron d’un bout à l’autre et devient l’urine en chemin.',
    sens: 'Le sens du filtrat',
    etapes: [
      { label: 'Filtration', types: ['podocyte'], choix: 'centre',
        texte: 'Dans le glomérule, les pieds des podocytes forment le filtre : l’eau et les petites molécules passent, les cellules et les grosses protéines restent dans le sang.' },
      { label: 'Tubule proximal', types: ['pt'], choix: 'centre',
        texte: 'Sa bordure en brosse reprend la plus grande partie de l’eau, du sodium et tout le glucose.' },
      { label: 'Anse de Henle', types: ['fin', 'tal'], choix: 'centre',
        texte: 'La branche fine laisse sortir l’eau, la branche large pompe le sel sans l’eau : c’est ce qui permet de concentrer l’urine.' },
      { label: 'Tube distal', types: ['dct'], choix: 'centre',
        texte: 'Il ajuste le sel et le calcium.' },
      { label: 'Canal collecteur', types: ['principale', 'intercalaire'], choix: 'centre',
        texte: 'Les cellules principales reprennent l’eau à la demande (hormone antidiurétique) ; les intercalaires règlent l’acidité. Ce qui reste est l’urine.' },
    ],
  },
  hymenium: {
    titre: 'Sur la lame du champignon, une cellule à deux noyaux fusionne ses noyaux, fait sa méiose et lance quatre spores.',
    sens: 'Du cœur de la lame vers l’air',
    etapes: [
      { label: 'Trame', types: ['trame'], choix: 'centre',
        texte: 'Au cœur de la lame, des hyphes allongées portent l’ensemble.' },
      { label: 'Sous-hyménium', types: ['soushymenium'], choix: 'centre',
        texte: 'De petites cellules donnent naissance aux basides.' },
      { label: 'Jeune baside (n + n)', types: ['basidiole'], choix: 'centre',
        texte: 'Elle porte deux noyaux, un de chaque parent, encore séparés.' },
      { label: 'Baside : fusion puis méiose', types: ['baside'], choix: 'centre',
        texte: 'Les deux noyaux fusionnent (2n), puis la méiose donne quatre noyaux, qui partent chacun dans une spore au bout d’un stérigmate.' },
      { label: 'Spores lancées', types: ['spore'], choix: 'centre',
        texte: 'Une goutte d’eau (goutte de Buller) se forme à la base de la spore et la projette entre les lames, d’où elle tombe.' },
    ],
    sources: [
      { titre: 'Pringle et al. 2005 : la goutte de Buller lance la spore', doi: '10.3852/mycologia.97.4.866' },
    ],
  },
  hyphe: {
    titre: 'Un champignon pousse par la pointe de ses filaments, jamais par le milieu.',
    sens: 'La croissance, par la pointe',
    etapes: [
      { label: 'Spore', types: ['spore'], choix: 'centre',
        texte: 'La spore germe et sort un premier filament.' },
      { label: 'Pointe', types: ['apex'], choix: 'centre',
        texte: 'Toute la croissance se fait à la pointe : des vésicules y apportent de quoi construire la paroi.' },
      { label: 'Compartiments', types: ['compartiment'], choix: 'centre',
        texte: 'Derrière la pointe, des cloisons percées (septa) découpent le filament en compartiments qui laissent passer le cytoplasme.' },
      { label: 'Ancien', types: ['vacuolise'], choix: 'centre',
        texte: 'Loin de la pointe, les vieux compartiments se remplissent de vacuoles ; le cytoplasme est parti vers l’avant.' },
    ],
  },
  arbuscule: {
    titre: 'Le champignon entre dans la racine et bâtit, dans une cellule, un arbre minuscule où se font les échanges.',
    sens: 'Du sol vers le cortex',
    etapes: [
      { label: 'Spore', types: ['spore'], choix: 'centre',
        texte: 'Dans le sol, une spore du champignon germe vers la racine.' },
      { label: 'Hyphopode', types: ['hyphopode'], choix: 'centre',
        texte: 'L’hyphe s’aplatit contre l’épiderme et s’y accroche.' },
      { label: 'Traversée', types: ['epiderme_ppa'], choix: 'centre',
        texte: 'La cellule de l’épiderme prépare elle-même le passage du champignon à travers elle.' },
      { label: 'Arbuscule', types: ['cortex_arb'], choix: 'centre',
        texte: 'Dans une cellule du cortex, l’hyphe se ramifie en arbuscule : le phosphate va à la plante, les sucres et lipides au champignon.' },
      { label: 'Effondrement', types: ['cortex_post'], choix: 'centre',
        texte: 'Après quelques jours, l’arbuscule s’effondre et la cellule se remet ; un autre pousse ailleurs.' },
    ],
    sources: [
      { titre: 'Brundrett et Tedersoo 2018 : 72 % des plantes vasculaires forment des mycorhizes à arbuscules', doi: '10.1111/nph.14976' },
    ],
  },
  biofilm: {
    titre: 'Dans un biofilm, des bactéries génétiquement identiques se partagent les rôles.',
    etapes: [
      { label: 'Mobiles', types: ['mobile'], choix: 'centre',
        texte: 'Certaines nagent grâce à leurs flagelles.' },
      { label: 'Fabricantes de matrice', types: ['matrice'], choix: 'centre',
        texte: 'D’autres restent en chaînes et sécrètent la matrice qui tient la colonie.' },
      { label: 'Cannibales', types: ['cannibale'], choix: 'centre',
        texte: 'Quand la nourriture manque, certaines tuent leurs sœurs pour se nourrir et retarder la sporulation.' },
      { label: 'Sporulation', types: ['sporulante', 'prespore', 'spore'], choix: 'centre',
        texte: 'En dernier recours, une cellule mère enveloppe une préspore, qui devient une spore très résistante.' },
    ],
    sources: [
      { titre: 'González-Pastor et al. 2003 : le cannibalisme retarde la sporulation', doi: '10.1126/science.1086462' },
    ],
  },
  coli: {
    titre: 'Une colonie d’E. coli : des cellules qui se coupent en deux, et qui s’échangent des gènes.',
    etapes: [
      { label: 'Scission', types: ['croissance'], choix: 'centre',
        texte: 'La bactérie s’allonge, copie son ADN, puis un anneau la coupe en deux.' },
      { label: 'Conjugaison', types: ['donneuse', 'transconjugante'], choix: 'centre',
        texte: 'Une donneuse passe une copie d’un plasmide à une receveuse : un gène de résistance peut voyager ainsi.' },
      { label: 'Persistantes', types: ['persistante'], choix: 'centre',
        texte: 'Quelques cellules dorment : un antibiotique qui tue les cellules en croissance les épargne.' },
      { label: 'Nageuses', types: ['nageuse'], choix: 'centre',
        texte: 'D’autres partent à la nage coloniser plus loin.' },
    ],
    sources: [
      { titre: 'Lederberg et Tatum 1946 : recombinaison génétique chez E. coli (conjugaison)', doi: '10.1038/158558a0' },
    ],
  },
  levure: {
    titre: 'La levure se reproduit par bourgeonnement ; affamée, une diploïde fait sa méiose.',
    etapes: [
      { label: 'Fille', types: ['fille'], choix: 'centre',
        texte: 'Neuve et plus petite, elle doit grandir avant de bourgeonner.' },
      { label: 'Bourgeon', types: ['bourgeon'], choix: 'centre',
        texte: 'Un bourgeon grossit sur la mère et reçoit un noyau par une mitose qui se fait sans défaire l’enveloppe du noyau.' },
      { label: 'Mère', types: ['mere'], choix: 'centre',
        texte: 'Chaque bourgeon laisse une cicatrice de chitine sur la mère : on peut compter son âge.' },
      { label: 'Asque', types: ['asque'], choix: 'centre',
        texte: 'Une cellule diploïde affamée fait sa méiose et garde ses quatre spores dans sa paroi.' },
    ],
  },
}

// Les aires sensorielles du néocortex racontent la même lignée ; leur premier pas ajoute les neurones étoilés de la couche IV.
const cortexSensoriel: Parcours = {
  ...PARCOURS.cortex,
  etapes: PARCOURS.cortex.etapes.map((e, i) => i === 0 ? {
    ...e, types: [...e.types, 'etoile'],
    texte: 'Pyramidaux (excitateurs), interneurones (inhibiteurs) et, en couche IV, petits neurones étoilés qui reçoivent le thalamus : tous sont là depuis la naissance. Une décharge (éclair jaune) part du corps et file le long de l’axone.',
  } : e),
}
PARCOURS['cortex-somesthesique'] = cortexSensoriel
PARCOURS['cortex-auditif'] = cortexSensoriel
PARCOURS['cortex-visuel'] = cortexSensoriel

PARCOURS.cervelet = {
  titre: 'Ce qui entre par les grains et les fibres grimpantes ne ressort que par les cellules de Purkinje, et sous forme de frein.',
  etapes: [
    { label: 'Fibres moussues', types: ['grain'], choix: 'bas',
      texte: 'Les messages du corps et du cortex (relayés par la moelle et le pont) arrivent par les fibres moussues, qui se terminent en rosettes parmi les grains.' },
    { label: 'Grains', types: ['grain'], choix: 'centre',
      texte: 'Les grains sont les neurones les plus nombreux de l’encéphale. Leur axone monte vers la surface et s’y divise en T : ce sont les fibres parallèles, qui courent le long de la lamelle.' },
    { label: 'Cellules de Purkinje', types: ['purkinje'], choix: 'centre',
      texte: 'Chaque fibre parallèle traverse les arbres plats de nombreuses cellules de Purkinje, et chaque cellule de Purkinje en reçoit une multitude : de petits pics simples, en continu.' },
    { label: 'Fibre grimpante', types: ['purkinje'], choix: 'centre',
      texte: 'Une seule fibre grimpante, venue de l’olive inférieure, s’enroule sur chaque arbre. Quand elle décharge, toute la cellule s’embrase : le pic complexe. C’est le signal qui corrige et fait apprendre.' },
    { label: 'Les freins', types: ['panier', 'golgi'], choix: 'centre',
      texte: 'Les cellules en panier et étoilées freinent les cellules de Purkinje ; les cellules de Golgi freinent les grains. La glie de Bergmann tend ses fibres jusqu’à la surface.' },
    { label: 'La seule sortie', types: ['purkinje'], choix: 'bas',
      texte: 'L’axone de Purkinje est la seule sortie du cortex cérébelleux, et il inhibe (GABA) les noyaux profonds. Le cervelet ne commande pas les gestes : il les ajuste.' },
  ],
  sources: [
    { titre: 'Ransdell & Nerbonne 2018 : les cellules de Purkinje, seule sortie du cortex cérébelleux, inhibent les noyaux profonds', doi: '10.1007/s00018-018-2868-y' },
    { titre: 'Azevedo et al. 2009 : 86 milliards de neurones, dont 19 % seulement dans le cortex cérébral', doi: '10.1002/cne.21974' },
  ],
}

PARCOURS.hippocampe = {
  titre: 'Un circuit à sens unique : du cortex entorhinal au gyrus denté, puis CA3, CA1 et le subiculum.',
  etapes: [
    { label: 'Voie perforante', types: ['grain'], choix: 'gauche',
      texte: 'Le cortex entorhinal, la porte de l’hippocampe, envoie ses axones à travers le subiculum jusqu’aux dendrites des grains du gyrus denté : c’est la voie perforante.' },
    { label: 'Gyrus denté', types: ['grain'], choix: 'centre',
      texte: 'Les grains, serrés en V, répondent rarement : ils séparent des souvenirs proches en motifs bien distincts. Leurs axones, les fibres moussues, gagnent CA3.' },
    { label: 'CA3', types: ['ca3'], choix: 'droite',
      texte: 'Les pyramidaux de CA3 se recontactent entre eux : un réseau qui peut compléter un souvenir à partir d’un fragment.' },
    { label: 'CA1', types: ['ca1'], choix: 'haut',
      texte: 'Les collatérales de Schaffer portent le message de CA3 à CA1. C’est sur ces synapses qu’a été décrite la potentialisation à long terme, un modèle de la mémoire.' },
    { label: 'Sortie', types: ['ca1'], choix: 'gauche',
      texte: 'CA1 sort par le subiculum, qui renvoie vers le cortex entorhinal : la boucle se referme sur le cortex.' },
    { label: 'Nouveaux grains ?', types: ['souche', 'jeune'], choix: 'centre',
      texte: 'Sous la couche des grains, une niche de cellules souches fabrique de nouveaux grains chez le rongeur. Chez l’humain adulte, c’est débattu : les résultats dépendent de la façon dont les cerveaux donnés sont préparés.' },
  ],
  sources: [
    { titre: 'Sorrells et al. 2018 : jeunes neurones indétectables dans le gyrus denté de l’adulte', doi: '10.1038/nature25975' },
    { titre: 'Moreno-Jiménez et al. 2021 : neurogenèse jusqu’au grand âge, si les tissus sont bien préparés', doi: '10.1523/JNEUROSCI.0675-20.2020' },
    { titre: 'Tosoni et al. 2023 : le séquençage cellule unique ne tranche pas encore', doi: '10.1016/j.neuron.2023.03.010' },
  ],
}

PARCOURS.blanche = {
  titre: 'Des câbles gainés, et une glie qui entretient leurs gaines toute la vie.',
  etapes: [
    { label: 'Oligodendrocytes en files', types: ['oligo'], choix: 'centre',
      texte: 'Entre les faisceaux d’axones, les oligodendrocytes s’alignent en files. Ici, presque aucun corps de neurone : la substance blanche, ce sont des câbles.' },
    { label: 'Une cellule, plusieurs gaines', types: ['oligo'], choix: 'gauche',
      texte: 'Chaque oligodendrocyte enroule sa membrane autour de segments de plusieurs axones à la fois. C’est cette myéline, riche en lipides, qui donne la couleur blanche.' },
    { label: 'Nœuds de Ranvier', types: ['oligo'], choix: 'droite',
      texte: 'Entre deux gaines, un nœud de Ranvier. L’influx saute de nœud en nœud : regarde-le filer sur les axones gainés.' },
    { label: 'Une gaine perdue', types: ['microglie'], choix: 'centre',
      texte: 'Quand une gaine est détruite, l’influx ralentit sur le segment nu. La microglie accourt et nettoie les débris de myéline.' },
    { label: 'Les précurseurs réparent', types: ['opc', 'premyel'], choix: 'centre',
      texte: 'Un précurseur se divise ; une fille devient oligodendrocyte et regaine l’axone, avec une gaine plus fine. Dans la sclérose en plaques, cette réparation finit par échouer.' },
    { label: 'Astrocytes fibreux', types: ['astrocyte'], choix: 'centre',
      texte: 'Les astrocytes de la substance blanche ont de longs prolongements, qui courent entre les faisceaux et touchent les nœuds de Ranvier.' },
  ],
}

PARCOURS.tronc = {
  titre: 'Pas de couches ici : des noyaux de neurones mêlés aux faisceaux qui relient le cerveau à la moelle.',
  etapes: [
    { label: 'Le faisceau corticospinal', types: ['oligo'], choix: 'bas',
      texte: 'Dans les pédoncules descendent les axones du cortex moteur, vers la moelle : la commande des mouvements volontaires passe par ici.' },
    { label: 'Le noyau oculomoteur', types: ['moto'], choix: 'centre',
      texte: 'Sous l’aqueduc, les motoneurones du nerf III commandent la plupart des muscles qui bougent l’œil. Leurs axones sortent en avant, entre les deux pédoncules.' },
    { label: 'La formation réticulée', types: ['reticule'], choix: 'centre',
      texte: 'Des neurones épars aux longues dendrites, qui reçoivent un peu de tout et règlent la vigilance : veille, sommeil, attention.' },
    { label: 'La substance noire', types: ['dopamine'], choix: 'centre',
      texte: 'Une bande sombre : ses neurones fabriquent la dopamine et se chargent de neuromélanine. Ils battent seuls, lentement, et envoient la dopamine au striatum.' },
    { label: 'Quand elle disparaît', types: ['dopamine'], choix: 'gauche',
      texte: 'Dans la maladie de Parkinson, ces neurones meurent peu à peu ; la substance noire pâlit et le striatum manque de dopamine : les gestes ralentissent.' },
  ],
  sources: [
    { titre: 'Chinta & Andersen 2005 : les neurones à dopamine de la substance noire, et leur perte dans la maladie de Parkinson', doi: '10.1016/j.biocel.2004.09.009' },
  ],
}
