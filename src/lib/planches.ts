/**
 * Les planches « reproduction » et « pathologies ».
 *
 * Chaque planche descend l'échelle comme le reste de l'application : l'organe
 * en 3D, puis la cellule, puis les gènes. Les gènes cités sont des repères de
 * manuel : `verifie` passe à true quand la référence (PubMed, NCBI Gene, OMIM,
 * UniProt, TAIR) est confirmée et citée dans `sources`. Une planche sans scène
 * 3D construite le dit (`scene3d: false`) au lieu de montrer un décor.
 */

export type Appareil = 'feminin' | 'masculin'
export type Geste = 'P' | 'M' | 'U' | 'F' | 'E' | 'T'

export const GESTES: Record<Geste, { nom: string; note: string }> = {
  P: { nom: 'Progression', note: 'un curseur fait avancer la maladie ; l’organe, la cellule et les gènes suivent' },
  M: { nom: 'Miroir', note: 'sain et malade côte à côte, séparation déplaçable' },
  U: { nom: 'Mutation', note: 'toucher un gène, choisir la variante, voir la protéine puis la cellule changer' },
  F: { nom: 'Facteurs', note: 'des interrupteurs (tabac, alcool, âge…) qui accélèrent ou freinent' },
  E: { nom: 'Enquête', note: 'partir d’un symptôme, choisir où prélever, regarder au microscope' },
  T: { nom: 'Traitement', note: 'déposer la molécule sur sa cible et voir l’effet remonter' },
}

export interface Planche {
  id: string
  code: string
  /** La planche a été réunie avec une autre page : on y va directement. */
  vers?: string
  titre: string
  lieu: string
  /** L'organe d'où l'on y accède (clé de descent.ts). */
  organe: string
  appareil?: Appareil | 'les deux'
  onglet: 'Cycle' | 'Reproduction' | 'Développement' | 'Pathologies' | 'Sexualités' | 'Trajet'
  lede: string
  etapes: string[]
  genes: string
  geste: string
  scene3d: boolean
  verifie: boolean
  sources?: { titre: string; doi?: string; pmid?: string }[]
}

export const REPRODUCTION: Planche[] = [
  {
    id: 'ovocytes', code: 'H1', titre: 'Former les ovocytes', lieu: 'ovaire → ovocyte', organe: 'gonades', appareil: 'feminin', onglet: 'Reproduction',
    lede: 'Les ovocytes entrent en méiose avant la naissance et s’y arrêtent ; la méiose reprend à l’ovulation et ne s’achève qu’à la fécondation.',
    etapes: ['Cellules germinales dans l’ovaire fœtal', 'Méiose arrêtée en prophase I', 'Un follicule par cycle reprend la course', 'Expulsion en métaphase II, achevée si fécondation'],
    genes: 'FIGLA · NOBOX · GDF9 · BMP15 · ZP2 / ZP3', geste: 'Curseur d’âge : la réserve d’ovocytes fond, un follicule par cycle va au bout.',
    scene3d: true, verifie: false,
    sources: [{ titre: 'Wallace et Kelsey 2010 : la réserve ovarienne de la conception à la ménopause', doi: '10.1371/journal.pone.0008772' }],
  },
  {
    id: 'fecondation', code: 'H2', titre: 'Fécondation', lieu: 'trompe', organe: 'gonades', appareil: 'les deux', onglet: 'Reproduction',
    lede: 'Le spermatozoïde traverse les cellules du follicule et la zone pellucide ; les membranes fusionnent, l’ovocyte bloque les autres et achève sa méiose : deux pronucléi.',
    etapes: ['Traverser la corona radiata', 'Se lier à la zone pellucide', 'Fusion des membranes', 'Blocage de la polyspermie, deux pronucléi'],
    genes: 'IZUMO1 (spermatozoïde) · JUNO, gène IZUMO1R (ovocyte) · CD9 · ZP2', geste: 'Faire avancer la fécondation : un spermatozoïde traverse et fusionne ; la zone durcit et bloque les autres.',
    scene3d: true, verifie: false,
    sources: [{ titre: 'Klinovska et al. 2014, la fusion des gamètes (IZUMO1, JUNO, CD9)', doi: '10.3390/ijms150610652' }],
  },
  {
    id: 'divisions', code: 'H3', titre: 'Premières divisions', lieu: 'zygote → blastocyste', organe: 'gonades', appareil: 'feminin', onglet: 'Reproduction',
    lede: 'Deux cellules, puis quatre, huit : le génome de l’embryon s’allume. Morula, puis blastocyste avec sa masse cellulaire interne.',
    etapes: ['Zygote', '2, 4, 8 cellules', 'Morula', 'Blastocyste'],
    genes: 'activation du génome embryonnaire, entre 4 et 8 cellules chez l’humain', geste: 'Défiler de J0 à J6 : 2, 4, 8 cellules, morula, blastocyste, éclosion.',
    scene3d: true, verifie: false,
    sources: [{ titre: 'Braude et al. 1988, Nature : l’expression des gènes humains commence entre 4 et 8 cellules', doi: '10.1038/332459a0' }],
  },
  {
    id: 'differenciation', code: 'H9', titre: 'De l’embryon aux organes', lieu: 'trois feuillets → organes', organe: 'gonades', appareil: 'les deux', onglet: 'Développement',
    lede: 'À la 3e semaine, des cellules de l’épiblaste plongent par la ligne primitive : c’est la gastrulation. Trois feuillets en sortent, et chacun fournit ses organes pendant les semaines suivantes.',
    etapes: ['S1-S2 : la masse cellulaire interne devient un disque à deux couches', 'S3 : gastrulation, la ligne primitive fait plonger des cellules qui forment le mésoderme et l’endoderme définitif', 'S4 : le tube neural se ferme dans l’ectoderme, le cœur commence à battre', 'S4-S6 : plicature, le disque se replie en un embryon en forme de C (tête, somites, bourgeons des membres)', 'S6-S8 : les cellules progénitrices de chaque ébauche s’engagent vers leurs tissus ; à 8 semaines tous les organes sont ébauchés', 'Cliquer un organe pour y descendre'],
    genes: 'NODAL · WNT3 · BMP4 (gastrulation) · T/TBXT (mésoderme) · SOX17, FOXA2 (endoderme) · SOX2 (ectoderme neural)', geste: 'Curseur de 1 à 8 semaines ; les cellules bougent en continu. Les organes apparaissent quand leur ébauche se forme, et s’ouvrent d’un clic.',
    scene3d: true, verifie: true,
    sources: [
      { titre: 'Tyser et al. 2021 : un embryon humain en gastrulation, 16 à 19 jours, cellule par cellule', doi: '10.1038/s41586-021-04158-y' },
      { titre: 'Tam et Loebel 2007 : gènes et mouvements de la gastrulation', doi: '10.1038/nrg2084' },
    ],
  },
  {
    id: 'xx-xy', code: 'H4', titre: 'XX ou XY : devenir ovaire ou testicule', lieu: 'gonade bipotente', organe: 'gonades', appareil: 'les deux', onglet: 'Développement',
    lede: 'Jusqu’à environ six semaines, la gonade est la même chez tous les embryons. Sur le chromosome Y, SRY s’allume brièvement et, avec SF1, active SOX9 : les cellules de soutien deviennent des cellules de Sertoli, la gonade un testicule. Sans SRY, WNT4, RSPO1 et FOXL2 maintiennent la voie ovarienne.',
    etapes: ['Gonade bipotente, la même chez XX et XY', 'XY : SRY puis SOX9, cellules de Sertoli', 'XX : WNT4, RSPO1, FOXL2', 'AMH fait régresser les canaux de Müller chez XY'],
    genes: 'SRY · SOX9 · SF1 (NR5A1) · AMH · WNT4 · RSPO1 · FOXL2', geste: 'Interrupteur SRY et curseur du temps (semaines) : la gonade bascule, les canaux régressent.',
    scene3d: true, verifie: false,
    sources: [
      { titre: 'Knower et al. 2011 : SRY et SF1 activent SOX9 dans la gonade humaine', doi: '10.1371/journal.pone.0017751' },
      { titre: 'Martins da Silva et al. 2004 : ovaire fœtal humain, prolifération des ovogonies avant la formation des follicules (14-21 sem.)', doi: '10.1016/j.ydbio.2003.10.030' },
    ],
  },
  {
    id: 'implantation', code: 'H5', titre: 'Le trajet et l’implantation de l’embryon', lieu: 'trompe → utérus', organe: 'gonades', appareil: 'feminin', onglet: 'Reproduction',
    lede: 'L’embryon descend la trompe pendant ses premières divisions, éclot de sa zone pellucide et s’implante dans l’endomètre, environ une semaine après la fécondation.',
    etapes: ['Descente dans la trompe', 'Éclosion hors de la zone pellucide', 'Accolement à l’endomètre', 'Le trophoblaste sécrète l’hCG'],
    genes: 'hCG (trophoblaste)', geste: 'Faire descendre l’embryon ; s’il s’arrête en route, la planche montre une grossesse extra-utérine.',
    scene3d: true, verifie: false,
    sources: [{ titre: 'Wilcox et al. 1999 : implantation 8 à 10 jours après l’ovulation', doi: '10.1056/NEJM199906103402304' }],
  },
  {
    id: 'cycle', code: 'H6', titre: 'Le cycle menstruel', lieu: 'ovaire + endomètre', organe: 'gonades', appareil: 'feminin', onglet: 'Cycle',
    lede: 'Un curseur, deux organes qui bougent ensemble : dans l’ovaire, un follicule grossit puis libère l’ovocyte au pic de LH ; dans l’utérus, l’endomètre s’épaissit, se prépare, puis se desquame si rien ne s’implante.',
    etapes: ['J1 à J5 : règles, l’endomètre se desquame', 'Phase folliculaire : le follicule dominant grossit, l’œstradiol monte', 'J14 environ : pic de LH, ovulation', 'Phase lutéale : le corps jaune sécrète la progestérone'],
    genes: 'FSHR · LHCGR · CYP19A1 · ESR1 · PGR', geste: 'Curseur J1 → J28 : hormones, follicule et endomètre bougent ensemble ; interrupteur « foyers d’endométriose ».',
    sources: [{ titre: 'Wilcox et al. 1995 : la fenêtre fertile se termine le jour de l’ovulation', doi: '10.1056/NEJM199512073332301' }, { titre: 'Croxatto 2002 : transport des gamètes et de l’embryon dans la trompe', doi: '10.1016/s1472-6483(10)61935-9' }],
    scene3d: true, verifie: false,
  },
  {
    id: 'endometriose', code: 'H7', titre: 'Endométriose', lieu: 'hors de l’utérus', organe: 'gonades', appareil: 'feminin', onglet: 'Pathologies',
    lede: 'Du tissu de type endométrial s’implante hors de l’utérus. Il répond au même cycle : il s’épaissit et saigne, mais là où le sang ne peut pas s’écouler, d’où l’inflammation et la douleur.',
    etapes: ['Ce qu’on voit en cœlioscopie : foyers sur le péritoine, kystes de l’ovaire', 'Les foyers suivent le cycle', 'Inflammation chronique autour des foyers', 'Dans la cellule : production locale d’œstradiol, réponse à la progestérone diminuée'],
    genes: 'WNT4 · VEZT · GREB1 (GWAS) · PGR · CYP19A1', geste: 'Afficher les foyers et les suivre au cycle (dans la planche du cycle).',
    scene3d: true, verifie: false,
  },
  {
    id: 'doliprane', code: 'T1', titre: 'Le trajet d’un Doliprane', lieu: 'intestin → foie → rein', organe: 'foie', onglet: 'Trajet',
    lede: 'Un comprimé de paracétamol suivi molécule par molécule : absorbé par l’intestin, il circule dans le sang, agit dans le cerveau et se fait transformer par le foie avant de partir dans les urines, en quelques heures.',
    etapes: ['Le comprimé se dissout ; l’intestin grêle fait passer le paracétamol dans le sang', 'Il circule et atteint le cerveau, où une petite partie devient AM404', 'Dans le foie, la plus grande part est conjuguée : glucuronide (UGT) ou sulfate (SULT)', 'Une petite part est oxydée en NAPQI par CYP2E1 ; le glutathion la neutralise aussitôt', 'Le rein élimine ces formes dans les urines'],
    genes: 'UGT1A1 · UGT1A6 · UGT1A9 · SULT1A1 · CYP2E1 · glutathion (GST) · FAAH (cerveau)', geste: 'Curseur de 0 à 12 heures : chaque bille est une molécule, sa couleur dit ce qu’elle est devenue. À gauche, son trajet dans le corps entier (estomac, intestin, sang, foie, reins) ; à droite, ce qui se passe dans les cellules.',
    scene3d: true, verifie: true,
    sources: [
      { titre: 'Mazaleuskaya et al. 2015 : voies du paracétamol à dose thérapeutique et toxique (PharmGKB)', doi: '10.1097/FPC.0000000000000150' },
      { titre: 'Högestätt et al. 2005 : conversion en AM404 par FAAH dans le système nerveux', doi: '10.1074/jbc.M501489200' },
    ],
  },
  {
    id: 'vaccin', code: 'T2', titre: 'Le trajet d’un vaccin à ARN messager', lieu: 'muscle → ganglion → sang', organe: 'quadriceps', onglet: 'Trajet',
    lede: 'Une injection dans le muscle : des nanoparticules lipidiques livrent un ARN messager aux cellules, qui fabriquent quelques jours la protéine Spike. Le système immunitaire l’apprend dans le ganglion voisin et produit des anticorps.',
    etapes: ['Injection : les nanoparticules lipidiques entrent dans les cellules du muscle et les cellules immunitaires', 'Les ribosomes lisent l’ARNm et fabriquent Spike ; l’ARNm est ensuite dégradé', 'Des cellules dendritiques portent des fragments de Spike jusqu’au ganglion', 'Dans le centre germinatif, les lymphocytes B sélectionnés se multiplient', 'Les plasmocytes sécrètent les anticorps ; le rappel amplifie et prolonge la réponse'],
    genes: 'ARNm codant Spike (nucléosides modifiés) · CMH I et II · BCL6 (centre germinatif) · AICDA (hypermutation)', geste: 'Curseur de 0 à 42 jours, avec ou sans deuxième dose à J21. À gauche, le corps entier : injection dans le deltoïde, ganglion de l’aisselle qui grossit, moelle osseuse où s’installent les plasmocytes. À droite, les mêmes étapes à l’échelle des cellules.',
    scene3d: true, verifie: true,
    sources: [
      { titre: 'Kim et al. 2022 : plasmocytes à longue vie dans la moelle osseuse, six mois après', doi: '10.1038/s41586-022-04527-1' },
      { titre: 'Pardi et al. 2018 : les vaccins à ARNm, principe et mécanismes', doi: '10.1038/nrd.2017.243' },
      { titre: 'Turner et al. 2021 : centres germinatifs persistants après un vaccin à ARNm', doi: '10.1038/s41586-021-03738-2' },
    ],
  },
  {
    id: 'spermatogenese', code: 'H8', titre: 'La spermatogenèse', lieu: 'tube séminifère', organe: 'gonades', appareil: 'masculin', onglet: 'Reproduction',
    lede: 'Dans la paroi des tubes séminifères, des spermatogonies se divisent, entrent en méiose et deviennent des spermatozoïdes, en montant de la base vers la lumière du tube. Le trajet complet prend environ 64 jours.',
    etapes: ['Spermatogonie (2n) contre la paroi', 'Spermatocyte I : entrée en méiose', 'Spermatocytes II, puis spermatides (n)', 'Spermatides qui s’allongent : noyau compacté, flagelle', 'Spermatozoïdes libérés dans la lumière, puis maturation dans l’épididyme'],
    genes: 'SRY (développement) · AZFa, AZFb, AZFc (chromosome Y) · récepteur des androgènes AR · FSHR', geste: 'Curseur de 0 à 64 jours : une cohorte de cellules monte de la paroi vers la lumière en mûrissant.',
    scene3d: true, verifie: false,
    sources: [{ titre: 'Heller et Clermont 1963 : la spermatogenèse humaine dure environ 64 jours', doi: '10.1126/science.140.3563.184' }],
  },
  {
    id: 'pollen', code: 'V1', titre: 'Fabriquer le pollen', lieu: 'anthère', organe: 'fleur', onglet: 'Reproduction',
    lede: 'Dans l’anthère, chaque cellule mère passe par la méiose et donne quatre microspores ; une mitose produit ensuite la cellule végétative et la cellule générative. Chez le lis, le grain est libéré à deux cellules : la générative se divise en deux gamètes dans le tube pollinique.',
    etapes: ['Cellule mère du pollen', 'Méiose : 4 microspores', 'Mitose : cellule végétative et cellule générative', 'Grain de pollen libéré'],
    genes: 'Arabidopsis : SPL/NZZ (cellule mère), DMC1 (méiose), DUO1 (cellule générative) — voir le tissu sporogène', geste: 'Ouvrir l’anthère et compter les noyaux à chaque division.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'McCormick 2004 : le développement du gamétophyte mâle (pollen à deux ou trois cellules)', doi: '10.1105/tpc.016659' }],
  },
  {
    id: 'sac-embryonnaire', code: 'V2', titre: 'Le gamète femelle', lieu: 'ovule', organe: 'fleur', onglet: 'Reproduction',
    lede: 'Chez la plupart des plantes, une seule des quatre mégaspores survit et trois mitoses donnent un sac de 7 cellules et 8 noyaux. Le lis fait autrement : ses quatre noyaux restent ensemble, trois fusionnent, et son sac mêle noyaux n et 3n.',
    etapes: ['Méiose de la cellule mère', 'Lis : les 4 noyaux restent dans une cellule ; ailleurs : 3 mégaspores dégénèrent', 'Lis : 3 noyaux fusionnent (3n)', 'Mitoses', 'Sac à 7 cellules et 8 noyaux'],
    genes: 'Arabidopsis : la cellule mère et la mégaspore (SPL/NZZ, DMC1)', geste: 'Choisir la mégaspore qui survit, lancer les trois mitoses, placer les huit noyaux.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'Yadegari et Drews 2004 : le développement du gamétophyte femelle (type Polygonum, majoritaire)', doi: '10.1105/tpc.016014' }, { titre: 'Lim et al. 2003 : le lis a un sac embryonnaire tétrasporique, de type Fritillaria', doi: '10.1007/s00122-002-1070-6' }],
  },
  {
    id: 'double-fecondation', code: 'V3', vers: '/fonction/fecondation', titre: 'Double fécondation', lieu: 'pistil', organe: 'fleur', onglet: 'Reproduction',
    lede: 'Le tube pollinique livre deux gamètes : l’un féconde l’oosphère et donne l’embryon, l’autre la cellule centrale et donne l’albumen.',
    etapes: ['Pollinisation : le grain sur le stigmate', 'Le tube pollinique pousse dans le style', 'Arrivée à l’ovule', 'Deux fécondations : embryon et albumen'],
    genes: 'Arabidopsis : LURE (attraction par les synergides), GCS1/HAP2 (fusion des gamètes)', geste: 'Polliniser : déposer le grain, suivre le tube pollinique jusqu’à l’ovule.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'Dresselhaus et al. 2016 : les mécanismes de la fécondation chez les plantes à fleurs', doi: '10.1016/j.cub.2015.12.032' }, { titre: 'Park et al. 2000 : l’adhésion du tube pollinique du lis à la matrice du style', doi: '10.1105/tpc.12.1.151' }],
  },
  {
    id: 'fruit', code: 'V4', titre: 'Du pistil au fruit', lieu: 'fleur → fruit', organe: 'fleur', onglet: 'Reproduction',
    lede: 'L’ovaire devient le fruit, les ovules deviennent les graines ; les graines en formation produisent des hormones qui font grossir le fruit. Chez le lis, c’est une capsule sèche qui s’ouvre en trois.',
    etapes: ['Fleur fécondée', 'Chute des tépales', 'L’ovaire grossit en capsule', 'Capsule ouverte en trois valves, graines plates'],
    genes: 'hormones : auxine, gibbérellines', geste: 'Curseur fleur → fruit mûr ; retirer des graines et voir le fruit grossir moins.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'de Jong, Mariani et Vriezen 2009 : auxine et gibbérellines dans la nouaison (tomate)', doi: '10.1093/jxb/erp094' }],
  },
  {
    id: 'sexualites', code: 'S1', titre: 'Sexuée ou asexuée, et les types de sexualité', lieu: 'comparaison', organe: 'fleur', onglet: 'Sexualités',
    lede: 'Le clone va vite et garde ce qui marche ; la fécondation brasse les allèles. Le lis fait les deux : des graines, et des bulbes, caïeux et bulbilles. Bactérie, levure, fraisier, pomme de terre, pissenlit, maïs, kiwi : chaque mode a son prix.',
    etapes: ['Asexuée : scissiparité, bourgeonnement, stolons, tubercules, bulbes et bulbilles (lis), apomixie', 'Hermaphrodite : la plupart des fleurs', 'Monoïque : maïs ; dioïque : kiwi, ginkgo', 'Auto-incompatibilité : une fleur qui refuse son propre pollen'],
    genes: '—', geste: 'Choisir une espèce : la planche montre son mode et ce qu’il change pour la descendance.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'Yang et al. 2017 : formation des bulbilles chez le lis tigré', doi: '10.3389/fpls.2017.01508' }, { titre: 'Koltunow et Grossniklaus 2003 : l’apomixie', doi: '10.1146/annurev.arplant.54.110901.160842' }, { titre: 'Takayama et Isogai 2005 : l’auto-incompatibilité chez les plantes', doi: '10.1146/annurev.arplant.56.032604.144249' }, { titre: 'Akagi et al. 2019 : deux gènes du chromosome Y déterminent le sexe du kiwi', doi: '10.1038/s41477-019-0489-6' }],
  },
  /* ------------------------------------------------------------ bactéries */
  {
    id: 'division-bacterienne', code: 'B1', titre: 'La division d’une bactérie', lieu: 'E. coli', organe: 'colonie', onglet: 'Reproduction',
    lede: 'Une bactérie ne fait ni mitose ni méiose : elle copie son chromosome circulaire, s’allonge, sépare les deux copies et se coupe en deux au milieu, sous un anneau de protéine FtsZ.',
    etapes: ['Une bactérie juste née', 'Réplication du chromosome depuis oriC', 'Les deux copies se séparent', 'L’anneau FtsZ se forme au milieu', 'Deux cellules filles identiques'],
    genes: 'ftsZ · minC, minD, minE · dnaA (origine oriC)', geste: 'Curseur d’étape : suivre la copie du chromosome puis la constriction de l’anneau.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'Bi et Lutkenhaus 1991 : FtsZ forme un anneau au futur site de division chez E. coli', doi: '10.1038/354161a0' }, { titre: 'Cooper et Helmstetter 1968 : réplication du chromosome et cycle de division d’E. coli', doi: '10.1016/0022-2836(68)90425-7' }],
  },
  {
    id: 'conjugaison', code: 'B2', titre: 'La conjugaison : passer un plasmide', lieu: 'E. coli', organe: 'colonie', onglet: 'Reproduction',
    lede: 'Sans reproduction sexuée, les bactéries échangent quand même des gènes. Par la conjugaison, une donneuse passe à une voisine une copie d’un plasmide, par exemple porteur d’une résistance aux antibiotiques.',
    etapes: ['Une donneuse (plasmide F) et une receveuse', 'Le pilus sexuel accroche la receveuse', 'Le pilus se rétracte : contact', 'Un seul brin du plasmide passe', 'Les deux cellules ont le plasmide'],
    genes: 'gènes tra du plasmide F · traI (relaxase) · oriT', geste: 'Curseur d’étape : suivre le brin d’ADN de la donneuse à la receveuse.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'Virolle et al. 2020 : le transfert de plasmides par conjugaison chez les bactéries Gram négatif', doi: '10.3390/genes11111239' }],
  },
  {
    id: 'biofilm-formation', code: 'B3', titre: 'Construire un biofilm', lieu: 'surface', organe: 'biofilm', onglet: 'Reproduction',
    lede: 'La plupart des bactéries ne vivent pas seules en nageant : elles se fixent, se multiplient et s’enferment dans une matrice qu’elles fabriquent. Ce biofilm les protège, puis libère des cellules qui vont s’installer ailleurs.',
    etapes: ['Des bactéries libres', 'Adhésion à la surface', 'Une microcolonie', 'La matrice les enferme', 'Dispersion'],
    genes: 'B. subtilis : epsA–O (polysaccharide) · tasA (fibres) · bslA (couche hydrophobe)', geste: 'Curseur d’étape : de la cellule libre au biofilm mûr, puis la dispersion.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'Flemming et Wingender 2010 : la matrice du biofilm', doi: '10.1038/nrmicro2415' }, { titre: 'Vlamakis et al. 2013 : le biofilm de Bacillus subtilis', doi: '10.1038/nrmicro2960' }],
  },
  /* ------------------------------------------------------------ champignons */
  {
    id: 'bourgeonnement', code: 'F1', titre: 'Le bourgeonnement de la levure', lieu: 'Saccharomyces cerevisiae', organe: 'levure', onglet: 'Reproduction',
    lede: 'La levure se multiplie sans se couper en deux moitiés égales : un bourgeon pousse sur la mère, reçoit un noyau, puis se détache. La mère garde une cicatrice à chaque fois et ne bourgeonne qu’un nombre limité de fois.',
    etapes: ['La cellule mère', 'Un bourgeon pousse', 'Mitose à travers le col', 'La fille se détache', 'Cicatrices de bourgeonnement'],
    genes: 'CDC28 (Cdk1) · CDC42 (polarité) · septines CDC3, CDC10, CDC11, CDC12', geste: 'Curseur d’étape : un cycle de bourgeonnement, puis les cicatrices qui s’accumulent.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'Mortimer et Johnston 1959 : la durée de vie des cellules de levure', doi: '10.1038/1831751a0' }],
  },
  {
    id: 'spores-champignon', code: 'F2', titre: 'Les spores du champignon', lieu: 'lames du chapeau', organe: 'carpophore', onglet: 'Reproduction',
    lede: 'Le chapeau n’est que l’organe qui fabrique les spores. Sur ses lames, des basides font la méiose, portent quatre spores et les catapultent grâce à une goutte d’eau.',
    etapes: ['Les lames sous le chapeau', 'Fusion des deux noyaux dans la baside', 'Méiose : quatre noyaux', 'Quatre spores sur leurs stérigmates', 'Envol des spores'],
    genes: 'gènes du type sexuel (MAT) · gènes de méiose (SPO11, DMC1)', geste: 'Curseur d’étape : de la baside à la spore catapultée.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'Fischer et al. 2010 : jusqu’où et à quelle vitesse volent les spores (goutte de Buller)', doi: '10.1016/j.funbio.2010.06.002' }],
  },
  {
    id: 'croissance-hyphe', code: 'F3', vers: '/fonction/hyphe', titre: 'Le mycélium pousse par la pointe', lieu: 'sol', organe: 'mycelium', onglet: 'Reproduction',
    lede: 'Une spore germe en un filament, l’hyphe, qui ne grandit que par sa pointe. En se ramifiant et en fusionnant, les hyphes tissent le mycélium, le vrai corps du champignon.',
    etapes: ['Une spore', 'Germination', 'Croissance par la pointe', 'Cloisons et ramifications', 'Un réseau : le mycélium'],
    genes: 'chitine synthases (CHS) · myosines et kinésines du transport polarisé', geste: 'Curseur d’étape : de la spore au réseau, avec un zoom sur la pointe.',
    scene3d: true, verifie: true,
    sources: [{ titre: 'Riquelme 2013 : la croissance par la pointe des champignons filamenteux', doi: '10.1146/annurev-micro-092412-155652' }],
  },
]

export interface Pathologie {
  nom: string
  macro: string
  cellule: string
  genes: string
  gestes: Geste[]
  appareil?: Appareil
}

/** Les pathologies par organe (clés de descent.ts). Repères à confirmer avant publication. */
export const PATHOLOGIES: Record<string, Pathologie[]> = {
  peau: [
    { nom: 'Mélanome', macro: 'tache pigmentée qui s’étend et s’épaissit', cellule: 'mélanocytes qui prolifèrent puis franchissent la membrane basale', genes: 'BRAF (V600E) · NRAS · CDKN2A', gestes: ['P', 'F', 'E'] },
    { nom: 'Psoriasis', macro: 'plaques rouges couvertes de squames', cellule: 'kératinocytes renouvelés en quelques jours au lieu d’environ quatre semaines ; lymphocytes T dans le derme', genes: 'HLA-C*06:02 · IL23R · axe IL-23 / IL-17', gestes: ['M', 'T'] },
    { nom: 'Carcinome basocellulaire', macro: 'nodule perlé, lent', cellule: 'cellules de la couche basale qui ne s’arrêtent plus de se diviser', genes: 'PTCH1 (voie Hedgehog)', gestes: ['U', 'F'] },
  ],
  cerveau: [
    { nom: 'Maladie d’Alzheimer', macro: 'hippocampe atrophié, sillons élargis', cellule: 'plaques amyloïdes hors des neurones, enchevêtrements de tau dedans, synapses perdues', genes: 'APP · PSEN1 · PSEN2 · APOE ε4 · MAPT', gestes: ['P', 'U'] },
    { nom: 'Maladie de Parkinson', macro: 'substance noire qui se décolore', cellule: 'neurones à dopamine qui meurent, corps de Lewy', genes: 'SNCA · LRRK2 · PRKN · GBA1', gestes: ['P', 'M'] },
    { nom: 'Épilepsie', macro: 'souvent rien de visible', cellule: 'décharges synchronisées ; relie la page Neurone et son couplage « trop fort »', genes: 'SCN1A (syndrome de Dravet) · KCNQ2', gestes: ['U', 'T'] },
    { nom: 'Sclérose en plaques', macro: 'plaques dans la substance blanche, autour des ventricules et sous le cortex ; plus tard, atrophie', cellule: 'lymphocytes et macrophages détruisent la myéline ; l’influx ralentit puis se bloque ; à terme, les axones meurent', genes: 'HLA-DRB1*15:01 et de nombreux variants à petit effet · facteurs d’environnement', gestes: ['U', 'T'] },
  ],
  coeur: [
    { nom: 'Infarctus du myocarde', macro: 'coronaire bouchée, zone pâle puis cicatrice', cellule: 'cardiomyocytes privés d’oxygène qui meurent, remplacés par de la fibrose', genes: 'LDLR · APOB · PCSK9 (cholestérol)', gestes: ['P', 'F', 'T'] },
    { nom: 'Cardiomyopathie hypertrophique', macro: 'paroi du ventricule gauche épaissie', cellule: 'cardiomyocytes désorganisés, sarcomères anormaux', genes: 'MYH7 · MYBPC3', gestes: ['U', 'M'] },
    { nom: 'Syndrome du QT long', macro: 'cœur d’aspect normal', cellule: 'repolarisation retardée ; l’ECG s’affiche en direct', genes: 'KCNQ1 · KCNH2 · SCN5A', gestes: ['U', 'E'] },
    { nom: 'Arythmie ventriculaire', macro: 'ventricules qui battent trop vite (tachycardie) ou tremblent sans pomper (fibrillation)', cellule: 'l’onde tourne autour d’une cicatrice (réentrée) ou des cellules s’activent seules', genes: 'le plus souvent acquise (cicatrice d’infarctus) · SCN5A (Brugada) · KCNQ1, KCNH2 (QT long)', gestes: ['U', 'T'] },
  ],
  poumon: [
    { nom: 'Mucoviscidose', macro: 'bronches encombrées de mucus épais', cellule: 'canal chlorure absent ou mal replié : le mucus se déshydrate', genes: 'CFTR (F508del)', gestes: ['U', 'T'] },
    { nom: 'BPCO et emphysème', macro: 'alvéoles détruites en grandes poches', cellule: 'une enzyme du neutrophile digère la paroi sans frein', genes: 'SERPINA1 (α1-antitrypsine) · tabac', gestes: ['F', 'P', 'M'] },
    { nom: 'Cancer bronchique', macro: 'masse dans une bronche', cellule: 'cellules épithéliales qui accumulent les mutations', genes: 'EGFR · KRAS · EML4-ALK · TP53', gestes: ['F', 'E', 'T'] },
  ],
  intestin: [
    { nom: 'Maladie de Crohn', macro: 'segments inflammés, ulcères, rétrécissements', cellule: 'barrière qui fuit et réponse excessive aux bactéries', genes: 'NOD2 · ATG16L1 · IL23R', gestes: ['M', 'U'] },
    { nom: 'Cancer colorectal', macro: 'polype qui grossit puis envahit la paroi', cellule: 'mutations accumulées dans la crypte, une à une', genes: 'APC → KRAS → TP53', gestes: ['P', 'U'] },
    { nom: 'Maladie cœliaque', macro: 'villosités aplaties', cellule: 'lymphocytes T activés par le gluten', genes: 'HLA-DQ2 · HLA-DQ8', gestes: ['F', 'M'] },
  ],
  estomac: [
    { nom: 'Ulcère gastrique', macro: 'cratère dans la muqueuse', cellule: 'Helicobacter pylori fragilise la couche de mucus', genes: 'bactérie : cagA · vacA · uréase', gestes: ['F', 'E', 'T'] },
    { nom: 'Cancer gastrique diffus héréditaire', macro: 'paroi épaissie et rigide', cellule: 'cellules qui ne collent plus entre elles', genes: 'CDH1 (E-cadhérine)', gestes: ['U', 'M'] },
  ],
  foie: [
    { nom: 'Stéatose → cirrhose', macro: 'foie jaune et gros, puis nodulaire et dur', cellule: 'gouttelettes de graisse, cellules étoilées activées, collagène', genes: 'PNPLA3 (I148M) · TM6SF2', gestes: ['P', 'F', 'M'] },
    { nom: 'Hémochromatose', macro: 'foie brun et chargé', cellule: 'fer accumulé dans l’hépatocyte', genes: 'HFE (C282Y)', gestes: ['U', 'T'] },
    { nom: 'Surdosage en paracétamol', macro: 'nécrose autour des veines centrales', cellule: 'le métabolite NAPQI épuise le glutathion', genes: 'CYP2E1 · glutathion', gestes: ['T', 'P'] },
  ],
  rein: [
    { nom: 'Polykystose rénale', macro: 'reins énormes, couverts de kystes', cellule: 'tubules qui se dilatent en kystes', genes: 'PKD1 · PKD2', gestes: ['P', 'U'] },
    { nom: 'Néphropathie diabétique', macro: 'reins d’abord gros, puis petits', cellule: 'podocytes abîmés, filtre qui fuit', genes: 'hyperglycémie chronique', gestes: ['F', 'P'] },
    { nom: 'Cancer du rein à cellules claires', macro: 'masse dans le cortex', cellule: 'la cellule se croit en manque d’oxygène', genes: 'VHL → HIF', gestes: ['U', 'M'] },
  ],
  gonades: [
    { nom: 'Endométriose', appareil: 'feminin', macro: 'foyers sur le péritoine, kystes de l’ovaire', cellule: 'cellules de type endométrial qui saignent au cycle, inflammation', genes: 'WNT4 · VEZT · GREB1 (GWAS) · PGR · CYP19A1', gestes: ['P', 'F', 'M'] },
    { nom: 'Syndrome des ovaires polykystiques', appareil: 'feminin', macro: 'ovaires avec de nombreux petits follicules', cellule: 'follicules arrêtés, excès d’androgènes', genes: 'DENND1A · LHCGR · FSHR · THADA (GWAS)', gestes: ['F', 'M'] },
    { nom: 'Fibrome utérin', appareil: 'feminin', macro: 'nodules dans le muscle utérin', cellule: 'cellules musculaires lisses qui prolifèrent', genes: 'MED12', gestes: ['P', 'M'] },
    { nom: 'Adénomyose', appareil: 'feminin', macro: 'utérus gros et globuleux, paroi épaissie', cellule: 'glandes et stroma de l’endomètre au cœur du myomètre', genes: 'KRAS (mutations somatiques) · PGR', gestes: ['P', 'M'] },
    { nom: 'Cancer de l’ovaire séreux de haut grade', appareil: 'feminin', macro: 'masse ovarienne, souvent partie de la trompe', cellule: 'part souvent de la frange de la trompe (STIC) ; réparation de l’ADN défaillante', genes: 'TP53 · BRCA1 · BRCA2 · PAX8 (lignée)', gestes: ['U', 'T'] },
    { nom: 'Infertilité par microdélétion du Y', appareil: 'masculin', macro: 'testicules d’aspect normal ou petits', cellule: 'spermatogenèse qui s’arrête', genes: 'régions AZF du chromosome Y', gestes: ['U', 'E'] },
    { nom: 'Syndrome de Klinefelter', appareil: 'masculin', macro: 'testicules petits et fermes', cellule: 'tubes séminifères fibrosés', genes: 'caryotype 47,XXY', gestes: ['U', 'M'] },
    { nom: 'Tumeur germinale du testicule', appareil: 'masculin', macro: 'masse dure', cellule: 'cellules germinales restées immatures', genes: 'isochromosome 12p · KIT', gestes: ['M', 'E'] },
    { nom: 'Cancer de la prostate', appareil: 'masculin', macro: 'nodule dans la glande', cellule: 'cellules qui dépendent des androgènes', genes: 'fusion TMPRSS2-ERG · AR', gestes: ['P', 'T'] },
  ],
  quadriceps: [
    { nom: 'Myopathie de Duchenne', macro: 'muscle remplacé par de la graisse', cellule: 'membrane qui se déchire à chaque contraction', genes: 'DMD (dystrophine)', gestes: ['U', 'P', 'T'] },
    { nom: 'Myasthénie', macro: 'muscle d’aspect normal, qui se fatigue', cellule: 'anticorps contre le récepteur de l’acétylcholine', genes: 'CHRNA1 (la cible) · auto-immunité', gestes: ['E', 'T'] },
  ],
  sternum: [
    { nom: 'Leucémie myéloïde chronique', macro: 'moelle envahie de globules blancs', cellule: 'translocation entre les chromosomes 9 et 22', genes: 'BCR-ABL1', gestes: ['U', 'T'] },
    { nom: 'Drépanocytose', macro: 'rate et os touchés par les occlusions', cellule: 'globules rouges qui se déforment en faucille quand l’oxygène baisse', genes: 'HBB (Glu6Val)', gestes: ['U', 'F'] },
  ],
  pancreas: [
    { nom: 'Diabète de type 1', macro: 'pancréas d’aspect normal, îlots vidés de leurs cellules β', cellule: 'lymphocytes T qui détruisent les cellules β (insulite)', genes: 'HLA-DR3/DR4-DQ8 · INS · PTPN22', gestes: ['P', 'T'] },
    { nom: 'Diabète de type 2', macro: 'souvent rien de visible ; îlots chargés d’amyloïde', cellule: 'tissus qui répondent mal à l’insuline, cellules β qui s’épuisent', genes: 'TCF7L2 et de nombreux variants à petit effet · surpoids, sédentarité', gestes: ['F', 'P'] },
    { nom: 'Adénocarcinome du pancréas', macro: 'masse dure, souvent dans la tête du pancréas', cellule: 'cellules des canaux qui accumulent les mutations', genes: 'KRAS · CDKN2A · TP53 · SMAD4', gestes: ['P', 'U'] },
  ],
  vaisseaux: [
    { nom: 'Athérosclérose', macro: 'plaques jaunes dans la paroi des grosses artères', cellule: 'LDL piégées dans l’intima, macrophages gorgés de lipides, chape fibreuse', genes: 'LDLR · APOB · PCSK9 · tabac, hypertension, diabète', gestes: ['P', 'F', 'T'] },
    { nom: 'Anévrisme de l’aorte abdominale', macro: 'aorte dilatée en poche', cellule: 'élastine dégradée, cellules musculaires lisses qui meurent', genes: 'tabac · sexe masculin · antécédents familiaux · âge', gestes: ['P', 'F'] },
  ],
  colonie: [
    { nom: 'Résistance aux antibiotiques', macro: 'colonies qui poussent malgré l’antibiotique', cellule: 'un plasmide porte une enzyme qui détruit l’antibiotique, et passe d’une bactérie à l’autre', genes: 'blaNDM-1 (carbapénémase) sur plasmide', gestes: ['P', 'T'] },
    { nom: 'Infection urinaire', macro: 'vessie enflammée', cellule: 'E. coli s’accroche à l’urothélium et y entre', genes: 'fimH (adhésine des fimbriae de type 1)', gestes: ['P', 'T'] },
  ],
  biofilm: [
    { nom: 'Infection sur cathéter', macro: 'un dispositif médical colonisé', cellule: 'bactéries protégées dans leur matrice, dont des cellules dormantes que l’antibiotique épargne', genes: 'Staphylococcus, Pseudomonas… · matrice d’exopolysaccharides', gestes: ['P', 'T'] },
  ],
  levure: [
    { nom: 'Candidose des muqueuses', macro: 'plaques blanches dans la bouche ou le vagin', cellule: 'la levure passe en filaments et abîme l’épithélium', genes: 'Candida albicans · ECE1 (candidalysine)', gestes: ['P', 'F'] },
  ],
  mycelium: [
    { nom: 'Aspergillose invasive', macro: 'nodules dans le poumon', cellule: 'des filaments qui traversent la paroi des alvéoles et entrent dans les vaisseaux', genes: 'Aspergillus fumigatus · immunité affaiblie', gestes: ['P', 'F'] },
  ],
  carpophore: [
    { nom: 'Intoxication par l’amanite phalloïde', macro: 'le foie, pas le champignon : nécrose qui part du centre des lobules', cellule: 'l’α-amanitine bloque l’ARN polymérase II', genes: 'toxine : α-amanitine · cible : POLR2A', gestes: ['P', 'T'] },
  ],
  feuille: [
    { nom: 'Mildiou', macro: 'taches brunes, duvet blanc sous la feuille', cellule: 'l’oomycète enfonce ses suçoirs dans les cellules du mésophylle', genes: 'Phytophthora infestans · gènes de résistance R', gestes: ['P', 'F'] },
    { nom: 'Mosaïque du tabac', macro: 'feuille marbrée', cellule: 'le virus passe de cellule en cellule par les plasmodesmes', genes: 'TMV · gène N du tabac (mort cellulaire locale)', gestes: ['U', 'M'] },
  ],
  tige: [
    { nom: 'Flétrissement bactérien', macro: 'la plante flétrit d’un coup', cellule: 'les vaisseaux du xylème se bouchent', genes: 'Ralstonia solanacearum', gestes: ['P', 'E'] },
  ],
  racine: [
    { nom: 'Galle du collet', macro: 'tumeur au collet', cellule: 'une bactérie insère son ADN dans le génome de la plante', genes: 'Agrobacterium tumefaciens · T-DNA (gènes d’auxine et de cytokinine)', gestes: ['U', 'P'] },
    { nom: 'Nématodes à galles', macro: 'renflements le long des racines', cellule: 'cellules géantes à plusieurs noyaux qui nourrissent le ver', genes: 'Meloidogyne', gestes: ['M', 'E'] },
  ],
  fleur: [
    { nom: 'Pourriture grise', macro: 'fleurs et fruits brunis, feutrage gris', cellule: 'un champignon tue les cellules pour s’en nourrir', genes: 'Botrytis cinerea', gestes: ['P', 'F'] },
  ],
}

export const plancheOf = (id?: string) => REPRODUCTION.find((p) => p.id === id)
/**
 * L'ordre de lecture des planches : celui du récit biologique (les gamètes, la fécondation, l'embryon
 * qui chemine et s'implante, puis le développement), pour que « suivante » mène à l'étape d'après.
 */
export const ORDRE_LECTURE = [
  'ovocytes', 'spermatogenese', 'fecondation', 'divisions', 'implantation', 'xx-xy', 'differenciation', 'cycle',
  'pollen', 'sac-embryonnaire', 'double-fecondation', 'fruit', 'sexualites', 'doliprane', 'vaccin',
  'division-bacterienne', 'conjugaison', 'biofilm-formation', 'bourgeonnement', 'spores-champignon', 'croissance-hyphe',
]
const rang = (id: string) => { const i = ORDRE_LECTURE.indexOf(id); return i < 0 ? 99 : i }
export const planchesOf = (organe: string, appareil?: Appareil) =>
  // l'endométriose n'est plus une planche : c'est une pathologie (même scène que le cycle, avec les foyers)
  REPRODUCTION.filter((p) => p.id !== 'endometriose' && p.organe === organe && (!appareil || !p.appareil || p.appareil === appareil || p.appareil === 'les deux'))
    .sort((a, b) => rang(a.id) - rang(b.id))
export const pathologiesOf = (organe: string, appareil?: Appareil) =>
  (PATHOLOGIES[organe] ?? []).filter((p) => !appareil || !p.appareil || p.appareil === appareil)
