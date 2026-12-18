/**
 * Ce dont chaque organe est fait, couche par couche, et qui vit dans chaque
 * tissu.
 *
 * Un organe n'est pas un tissu : c'est un empilement d'épithélium, de tissu
 * conjonctif, de muscle et de nerfs. Chaque couche porte ses types
 * cellulaires, et chaque type se reconnaît à quelques gènes qu'il exprime —
 * ceux qu'on marque sur une coupe pour le repérer (marqueurs usuels des
 * atlas, dont le Human Protein Atlas pour l'humain).
 */

export type TissueKind = 'épithélium' | 'conjonctif' | 'muscle' | 'nerveux' | 'vasculaire' |
  'méristème' | 'protecteur' | 'parenchyme' | 'conducteur' | 'reproducteur'

export interface Layer {
  name: string
  kind: TissueKind
  cells: string
  /** Lien vers la page du tissu, quand elle existe. */
  tissue?: string
}

export interface CellTypeInfo {
  name: string
  /** Gènes marqueurs → protéines. */
  markers: string
  role: string
}

/** L'ovaire, de dehors en dedans : montré quand l'appareil féminin est choisi. */
export const OVAIRE_LAYERS: Layer[] = [
  { name: 'Épithélium de surface', kind: 'épithélium', cells: 'Une couche de cellules cubiques qui recouvre l’ovaire' },
  { name: 'Albuginée de l’ovaire', kind: 'conjonctif', cells: 'Fibroblastes, collagène dense sous la surface' },
  { name: 'Cortex', kind: 'conjonctif', tissue: 'ovaire', cells: 'Follicules à tous les stades : ovocyte entouré de cellules de la granulosa et de la thèque, corps jaune après l’ovulation' },
  { name: 'Médulla', kind: 'conjonctif', cells: 'Tissu lâche, gros vaisseaux, nerfs' },
]
export const OVAIRE_DIFF = 'Ovogonie → ovocyte I, bloqué en prophase de méiose I dès la vie fœtale → à chaque cycle, un follicule reprend la méiose et l’ovocyte II est libéré à l’ovulation ; la méiose ne s’achève qu’à la fécondation.'

export const ORGAN_LAYERS: Record<string, Layer[]> = {
  peau: [
    { name: 'Épiderme', kind: 'épithélium', tissue: 'peau', cells: 'Kératinocytes (basaux → cornéocytes), mélanocytes, cellules de Langerhans, cellules de Merkel' },
    { name: 'Derme', kind: 'conjonctif', cells: 'Fibroblastes, mastocytes, macrophages ; capillaires, terminaisons nerveuses, follicules' },
    { name: 'Hypoderme', kind: 'conjonctif', cells: 'Adipocytes en lobules, vaisseaux' },
  ],
  cerveau: [
    { name: 'Cortex (substance grise)', kind: 'nerveux', tissue: 'cortex', cells: 'Neurones pyramidaux et interneurones en 6 couches, astrocytes, microglie' },
    { name: 'Substance blanche', kind: 'nerveux', cells: 'Axones myélinisés, oligodendrocytes, astrocytes' },
    { name: 'Barrière hémato-encéphalique', kind: 'vasculaire', tissue: 'bhe', cells: 'Cellules endothéliales soudées, péricytes, pieds astrocytaires' },
    { name: 'Méninges', kind: 'conjonctif', cells: 'Fibroblastes méningés, vaisseaux' },
  ],
  coeur: [
    { name: 'Endocarde', kind: 'épithélium', cells: 'Endothélium qui tapisse les cavités et les valves' },
    { name: 'Myocarde', kind: 'muscle', tissue: 'myocarde', cells: 'Cardiomyocytes auriculaires et ventriculaires, fibroblastes, capillaires' },
    { name: 'Tissu nodal', kind: 'muscle', cells: 'Cellules pacemaker du nœud sinusal, cellules de conduction (Purkinje)' },
    { name: 'Épicarde', kind: 'épithélium', cells: 'Mésothélium, graisse, artères coronaires' },
  ],
  poumon: [
    { name: 'Épithélium bronchique', kind: 'épithélium', tissue: 'bronche', cells: 'Cellules ciliées, cellules club, caliciformes, basales (souches), neuroendocrines' },
    { name: 'Épithélium alvéolaire', kind: 'épithélium', tissue: 'alveole', cells: 'Pneumocytes I et II, macrophages alvéolaires' },
    { name: 'Interstitium et capillaires', kind: 'vasculaire', cells: 'Cellules endothéliales, fibroblastes' },
    { name: 'Plèvre', kind: 'épithélium', cells: 'Mésothélium' },
  ],
  intestin: [
    { name: 'Épithélium (muqueuse)', kind: 'épithélium', tissue: 'intestin', cells: 'Souches LGR5, entérocytes, caliciformes, Paneth, entéroendocrines, cellules en touffe, cellules M' },
    { name: 'Chorion et musculaire muqueuse', kind: 'conjonctif', cells: 'Lymphocytes, plasmocytes, macrophages ; capillaires, chylifère ; fines fibres lisses' },
    { name: 'Sous-muqueuse', kind: 'conjonctif', cells: 'Fibroblastes, vaisseaux, plexus nerveux de Meissner' },
    { name: 'Musculeuse', kind: 'muscle', tissue: 'intestin-muscle', cells: 'Myocytes lisses circulaires et longitudinaux, cellules de Cajal, plexus d’Auerbach' },
    { name: 'Séreuse', kind: 'épithélium', cells: 'Mésothélium' },
  ],
  foie: [
    { name: 'Travées d’hépatocytes', kind: 'épithélium', tissue: 'hepatique', cells: 'Hépatocytes, zonés entre l’espace porte et la veine centrale' },
    { name: 'Sinusoïdes', kind: 'vasculaire', cells: 'Endothélium fenêtré, cellules de Kupffer, cellules étoilées (Ito)' },
    { name: 'Espace porte', kind: 'conjonctif', cells: 'Veine porte, artère hépatique, canal biliaire (cholangiocytes)' },
    { name: 'Capsule de Glisson', kind: 'conjonctif', cells: 'Fibroblastes, mésothélium' },
  ],
  rein: [
    { name: 'Glomérule', kind: 'épithélium', cells: 'Podocytes, cellules mésangiales, endothélium fenêtré' },
    { name: 'Tubule proximal', kind: 'épithélium', tissue: 'tubulaire', cells: 'Cellules à bordure en brosse et mitochondries basales' },
    { name: 'Anse de Henlé, tubule distal', kind: 'épithélium', cells: 'Cellules cubiques, transport d’ions' },
    { name: 'Canal collecteur', kind: 'épithélium', cells: 'Cellules principales (eau), cellules intercalaires (acide)' },
    { name: 'Interstitium', kind: 'conjonctif', cells: 'Fibroblastes, capillaires péritubulaires' },
  ],
  estomac: [
    { name: 'Muqueuse fundique', kind: 'épithélium', tissue: 'gastrique', cells: 'Cellules à mucus, du collet, pariétales, principales, entéroendocrines (G, ECL)' },
    { name: 'Sous-muqueuse', kind: 'conjonctif', cells: 'Fibroblastes, vaisseaux, plexus de Meissner' },
    { name: 'Musculeuse (3 couches)', kind: 'muscle', cells: 'Myocytes lisses obliques, circulaires, longitudinaux' },
    { name: 'Séreuse', kind: 'épithélium', cells: 'Mésothélium' },
  ],
  pancreas: [
    { name: 'Capsule', kind: 'conjonctif', cells: 'Fine couche de tissu conjonctif qui sépare les lobules' },
    { name: 'Acini (pancréas exocrine)', kind: 'épithélium', cells: 'Cellules acineuses chargées de grains de zymogène (trypsinogène, amylase, lipase) ; cellules centro-acineuses' },
    { name: 'Canaux pancréatiques', kind: 'épithélium', cells: 'Cellules canalaires qui ajoutent le bicarbonate ; le canal principal rejoint le duodénum' },
    { name: 'Îlots de Langerhans', kind: 'épithélium', cells: 'Cellules β (insuline), α (glucagon), δ (somatostatine), mélangées chez l’humain le long des capillaires' },
  ],
  vaisseaux: [
    { name: 'Adventice', kind: 'conjonctif', cells: 'Fibroblastes, collagène, petits vaisseaux de la paroi (vasa vasorum), nerfs' },
    { name: 'Média', kind: 'muscle', cells: 'Cellules musculaires lisses en couches, lames élastiques ; épaisse dans les artères, mince dans les veines' },
    { name: 'Intima', kind: 'vasculaire', cells: 'Endothélium (une seule couche de cellules plates) posé sur sa lame basale ; seule tunique des capillaires' },
  ],
  gonades: [
    { name: 'Tube séminifère', kind: 'épithélium', tissue: 'germinal', cells: 'Cellules de Sertoli, spermatogonies, spermatocytes, spermatides' },
    { name: 'Interstitium', kind: 'conjonctif', cells: 'Cellules de Leydig (testostérone), vaisseaux, macrophages' },
    { name: 'Albuginée', kind: 'conjonctif', cells: 'Fibroblastes, cellules myoïdes autour des tubes' },
  ],
  quadriceps: [
    { name: 'Épimysium et fascia lata', kind: 'conjonctif', cells: 'Fibroblastes, collagène : la gaine du muscle entier' },
    { name: 'Faisceaux de fibres', kind: 'muscle', tissue: 'muscle', cells: 'Fibres lentes (I) et rapides (IIa, IIx) en mosaïque, cellules satellites, capillaires' },
    { name: 'Jonctions neuromusculaires', kind: 'nerveux', cells: 'Terminaisons des motoneurones, cellules de Schwann terminales' },
    { name: 'Tendon quadricipital et rotulien', kind: 'conjonctif', cells: 'Ténocytes (SCX, TNMD) alignés le long du collagène' },
  ],
  sternum: [
    { name: 'Périoste', kind: 'conjonctif', cells: 'Fibroblastes, ostéoprogéniteurs, vaisseaux et nerfs' },
    { name: 'Os cortical (fin)', kind: 'conjonctif', tissue: 'os', cells: 'Ostéocytes dans leurs lacunes, ostéoblastes, ostéoclastes' },
    { name: 'Os spongieux et moelle rouge', kind: 'conjonctif', tissue: 'moelle', cells: 'Cellules souches hématopoïétiques, lignées rouge, granuleuse, mégacaryocytaire, lymphoïde B ; macrophages, cellules réticulaires CAR, adipocytes' },
    { name: 'Cartilages costaux', kind: 'conjonctif', cells: 'Chondrocytes hyalins (COL2A1, ACAN)' },
  ],
  bras: [
    { name: 'Périoste', kind: 'conjonctif', cells: 'Couche fibreuse (fibroblastes, collagène) ; couche profonde d’ostéoprogéniteurs qui épaissit l’os' },
    { name: 'Os cortical de la diaphyse', kind: 'conjonctif', tissue: 'os', cells: 'Ostéons : ostéocytes dans leurs lacunes autour d’un canal à vaisseau ; ostéoblastes et ostéoclastes qui remodèlent' },
    { name: 'Cavité médullaire', kind: 'conjonctif', cells: 'Moelle jaune chez l’adulte : surtout des adipocytes, quelques cellules souches' },
    { name: 'Os spongieux des épiphyses', kind: 'conjonctif', tissue: 'moelle', cells: 'Travées osseuses orientées selon les contraintes ; entre elles, de la moelle rouge à l’extrémité haute de l’humérus' },
    { name: 'Cartilage articulaire', kind: 'conjonctif', cells: 'Chondrocytes hyalins (COL2A1, ACAN), sans vaisseaux : nourris par le liquide de l’articulation' },
    { name: 'Cartilage de croissance', kind: 'conjonctif', cells: 'Chez l’enfant : chondrocytes en colonnes (SOX9), qui grossissent (COL10A1) puis sont remplacés par de l’os ; chez l’adulte, il n’en reste qu’une ligne' },
  ],
  biofilm: [
    { name: 'Surface : structures aériennes', kind: 'protecteur', cells: 'Cellules qui sporulent, spores mûres ; surface hydrophobe (BslA)' },
    { name: 'Cœur du biofilm', kind: 'conjonctif', tissue: 'biofilm', cells: 'Chaînes de cellules productrices de matrice (TasA, exopolysaccharides), cannibales' },
    { name: 'Base, contre la gélose', kind: 'épithélium', cells: 'Cellules mobiles à flagelles, cellules qui se divisent' },
  ],
  colonie: [
    { name: 'Bord de la colonie', kind: 'épithélium', tissue: 'coli', cells: 'Cellules en croissance active, divisions toutes les ~20 min' },
    { name: 'Centre', kind: 'conjonctif', cells: 'Cellules plus lentes, privées de nutriments ; quelques persistantes' },
  ],
  carpophore: [
    { name: 'Revêtement du chapeau (piléipellis)', kind: 'protecteur', cells: 'Hyphes couchées, pigmentées' },
    { name: 'Chair (trame)', kind: 'conjonctif', cells: 'Hyphes gonflées et entremêlées : un pseudo-tissu, pas des cellules soudées' },
    { name: 'Lames et hyménium', kind: 'reproducteur', tissue: 'hymenium', cells: 'Basides (méiose), basidioles, cystides ; spores brunes' },
    { name: 'Pied et anneau', kind: 'conducteur', cells: 'Hyphes parallèles ; l’anneau est le reste du voile qui fermait les lames' },
  ],
  mycelium: [
    { name: 'Front de croissance', kind: 'méristème', tissue: 'hyphe', cells: 'Pointes d’hyphes et leur Spitzenkörper ; branches sous l’apex' },
    { name: 'Réseau ancien', kind: 'conducteur', cells: 'Hyphes vidées, cordons mycéliens qui transportent l’eau et les nutriments' },
  ],
  levure: [
    { name: 'Population', kind: 'épithélium', tissue: 'levure', cells: 'Mères (cicatrices de bourgeonnement), filles, quelques asques à quatre spores' },
  ],
  mycorhize: [
    { name: 'Mycélium extraradical', kind: 'conducteur', cells: 'Hyphes qui explorent le sol, spores' },
    { name: 'Épiderme de la racine', kind: 'protecteur', cells: 'Hyphopode du champignon à sa surface ; appareil de prépénétration' },
    { name: 'Cortex colonisé', kind: 'parenchyme', tissue: 'arbuscule', cells: 'Hyphes entre les cellules ; arbuscules dans les cellules internes ; vésicules' },
    { name: 'Endoderme et cylindre central', kind: 'conducteur', cells: 'Jamais colonisés : le champignon s’arrête au cortex' },
  ],
  fleur: [
    { name: 'Tépales', kind: 'protecteur', cells: 'Épiderme à cellules coniques (pigments, nectar à la base), mésophylle' },
    { name: 'Anthère', kind: 'reproducteur', tissue: 'sporogene', cells: 'Épiderme, endothécium, assise moyenne, tapis, cellules mères des microspores' },
    { name: 'Pistil', kind: 'reproducteur', cells: 'Papilles du stigmate, tissu de transmission du style, ovules (nucelle, mégasporocyte)' },
  ],
  feuille: [
    { name: 'Épiderme', kind: 'protecteur', tissue: 'stomates', cells: 'Cellules de revêtement, cellules de garde des stomates, cuticule' },
    { name: 'Mésophylle', kind: 'parenchyme', tissue: 'parenchyme', cells: 'Cellules palissadiques et lacuneuses, bourrées de chloroplastes' },
    { name: 'Nervures', kind: 'conducteur', cells: 'Xylème, phloème, gaine du faisceau' },
  ],
  tige: [
    { name: 'Épiderme', kind: 'protecteur', cells: 'Cellules de revêtement, cuticule, quelques stomates' },
    { name: 'Parenchyme fondamental', kind: 'parenchyme', cells: 'Cellules de réserve, sclérenchyme de soutien' },
    { name: 'Faisceaux conducteurs (dispersés)', kind: 'conducteur', tissue: 'xyleme', cells: 'Éléments de vaisseau, fibres, tubes criblés, cellules compagnes' },
  ],
  racine: [
    { name: 'Pointe (méristème et coiffe)', kind: 'méristème', tissue: 'meristeme', cells: 'Centre quiescent, cellules initiales, columelle, coiffe latérale' },
    { name: 'Épiderme', kind: 'protecteur', cells: 'Cellules à poil absorbant et cellules sans poil' },
    { name: 'Cortex et endoderme', kind: 'parenchyme', cells: 'Parenchyme cortical ; endoderme à bande de Caspary' },
    { name: 'Cylindre central', kind: 'conducteur', cells: 'Péricycle, xylème, phloème' },
  ],
}

/** Un exemple de différenciation par organe : un gène, une protéine, une cellule. */
export const ORGAN_DIFF: Record<string, string> = {
  peau: 'KRT5/KRT14 à la base → KRT1/KRT10 en montant → involucrine, loricrine, filaggrine → cornéocyte sans noyau. Le gradient de calcium pousse le programme.',
  intestin: 'Une cellule souche LGR5, deux destins : Notch actif (HES1) → entérocyte ; Notch faible (ATOH1) → mucus (MUC2), hormones (chromogranine A), défense (lysozyme).',
  estomac: 'Même muqueuse, autres gènes : MUC5AC (mucus), ATP4A/ATP4B (pompe à acide des cellules pariétales), pepsinogène (cellules principales).',
  foie: 'Des hépatocytes identiques au départ se spécialisent selon leur place : CPS1 près de l’espace porte, glutamine synthétase et CYP2E1 près de la veine centrale (gradient de Wnt).',
  poumon: 'Dans la bronche, la basale (KRT5, TP63) → club (SCGB1A1) → ciliée (FOXJ1) ou caliciforme (MUC5AC). Dans l’alvéole, le pneumocyte II (SFTPC) donne le pneumocyte I (AGER).',
  rein: 'Néphrine (filtre du podocyte), mégaline (réabsorption proximale), uromoduline (anse), aquaporine 2 et UT-A (canal collecteur : eau et urée). L’urée vient du foie ; le rein la recycle pour concentrer l’urine.',
  coeur: 'Un même progéniteur NKX2-5 : HCN4 + TBX3 font le pacemaker et le nœud AV (lents) ; NPPA marque l’oreillette, MYL2 le ventricule. Chez l’adulte, presque plus de division.',
  cerveau: 'Chez l’adulte, seuls les précurseurs PDGFRA/OLIG2 se divisent encore : une fille devient oligodendrocyte (MBP) et gaine les axones. Les neurones (NeuN) ne se renouvellent pas.',
  gonades: 'Spermatogonie (ID4) → engagée (KIT) → spermatocyte (STRA8, SYCP3 : méiose I et II) → spermatide (PRM1). Chez la femme, l’ovocyte reste bloqué en prophase I jusqu’à l’ovulation.',
  quadriceps: 'Cellule satellite PAX7 → MYF5/MYOD1 (activée) → myogénine (myocyte) → fusion en myotube (MYH3) → fibre mûre, lente (MYH7) ou rapide (MYH2) selon le motoneurone qui la commande.',
  bras: 'Une cellule souche mésenchymateuse : RUNX2 puis SP7 (Osterix) → ostéoblaste (COL1A1) ; emmuré dans sa matrice, il devient ostéocyte (SOST). SOX9 → chondrocyte (COL2A1). L’ostéoclaste vient d’ailleurs : du sang, par fusion de monocytes sous M-CSF et RANKL.',
  sternum: 'Une souche CD34 → GATA1 (rouge, puis hémoglobine HBB et perte du noyau), CEBPA (neutrophile : MPO puis lactoferrine), ITGA2B (mégacaryocyte, plaquettes), PAX5 (lymphocyte B).',
  biofilm: 'Même génome, plusieurs destins selon le niveau de Spo0A phosphorylé : bas → mobile (SigD, hag) ; moyen → matrice (SinI lève SinR : tapA-sipW-tasA, eps) et cannibale ; haut → spore (SigF, SigE, SigG, SigK).',
  colonie: 'Peu de différenciation, mais de l’hétérogénéité : persistantes endormies (toxines-antitoxines comme HipA), donneuses de plasmide (pilus F), nageuses (FliC) et cellules collées (fimbriae).',
  carpophore: 'La baside : dicaryon (deux noyaux parentaux) → caryogamie (2n) → méiose (SPO11, DMC1) → stérigmates → spores ; hydrophobines à la surface.',
  mycelium: 'Pointe (chitine synthases, polarisome SPA2), cloison (septines), hyphes aériennes (hydrophobines) : une même hyphe change de programme le long de sa longueur.',
  levure: 'Mère et fille ne sont pas égales : la fille seule active ACE2 et la chitinase CTS1 pour se séparer ; affamée, une cellule diploïde active IME1 et entre en méiose.',
  mycorhize: 'Chez la plante : RAM1 → transporteur de phosphate PT4 et transporteur de lipides STR dans la cellule à arbuscule. Le champignon, lui, ne sait pas fabriquer ses acides gras : il dépend de la plante.',
  fleur: 'Dans l’anthère, le tapis (gènes DYT1, AMS) nourrit les cellules mères qui entrent en méiose.',
  feuille: 'Trois facteurs à la suite, SPCH → MUTE → FAMA, font d’une cellule d’épiderme les deux cellules de garde d’un stomate.',
  tige: 'Un même procambium : VND6/VND7 (paroi lignifiée, mort, vaisseau) ; division inégale → tube criblé qui perd son noyau (NAC45/86) et sa cellule compagne (SUC2).',
  racine: 'Même file, deux destins : GLABRA2 allumé, pas de poil ; éteint, un poil absorbant pousse. SCARECROW fait l’endoderme.',
}

export const TISSUE_TYPES: Record<string, CellTypeInfo[]> = {
  'intestin-muscle': [
    { name: 'Myocyte lisse', markers: 'ACTA2 (α-actine lisse), DES (desmine), MYH11', role: 'Se contracte en fuseau ; couplé à ses voisins par des jonctions communicantes' },
    { name: 'Cellule interstitielle de Cajal', markers: 'KIT, ANO1', role: 'Donne le rythme de l’onde lente' },
    { name: 'Neurone du plexus d’Auerbach', markers: 'ELAVL4 (HuD), NOS1', role: 'Commande la péristaltique' },
  ],
  amas: [
    { name: 'Cellule proliférante (bord)', markers: 'MKI67 (Ki-67)', role: 'Se divise tant que l’oxygène arrive' },
    { name: 'Cellule hypoxique', markers: 'HIF1A → CA9 (anhydrase carbonique IX)', role: 'Survit au ralenti, appelle des vaisseaux (VEGFA)' },
    { name: 'Cœur nécrotique', markers: '—', role: 'Cellules mortes faute d’oxygène' },
  ],
  cortex: [
    { name: 'Neurone pyramidal', markers: 'SLC17A7 (VGLUT1), RBFOX3 (NeuN)', role: 'Excitateur, glutamate ; projette loin' },
    { name: 'Interneurone', markers: 'GAD1, PVALB ou SST', role: 'Inhibiteur, GABA ; règle le réseau local' },
    { name: 'Astrocyte', markers: 'GFAP, AQP4', role: 'Nourrit, recapte le glutamate, tient la barrière' },
    { name: 'Oligodendrocyte', markers: 'MBP, PLP1', role: 'Fabrique la myéline' },
    { name: 'Microglie', markers: 'AIF1 (IBA1), CX3CR1', role: 'Immunité du cerveau, élague les synapses' },
  ],
  bhe: [
    { name: 'Cellule endothéliale cérébrale', markers: 'CLDN5 (claudine 5), SLC2A1 (GLUT1)', role: 'Soudée à ses voisines ; fait entrer le glucose' },
    { name: 'Péricyte', markers: 'PDGFRB', role: 'Enlace le capillaire, maintient la barrière' },
    { name: 'Pied astrocytaire', markers: 'AQP4 (aquaporine 4)', role: 'Couvre le vaisseau, règle l’eau' },
  ],
  myocarde: [
    { name: 'Cardiomyocyte ventriculaire', markers: 'MYL2, TNNT2 (troponine T)', role: 'Contraction ; quasi plus de division chez l’adulte' },
    { name: 'Cardiomyocyte auriculaire', markers: 'NPPA (peptide natriurétique), MYL7', role: 'Contraction ; hormone qui règle le volume' },
    { name: 'Cellule pacemaker', markers: 'HCN4', role: 'Dépolarisation spontanée : le rythme' },
    { name: 'Fibroblaste cardiaque', markers: 'DCN, TCF21', role: 'Charpente ; cicatrice après infarctus' },
  ],
  alveole: [
    { name: 'Pneumocyte I', markers: 'AGER, HOPX', role: 'Voile de moins d’1 µm : les échanges gazeux' },
    { name: 'Pneumocyte II', markers: 'SFTPC, ABCA3', role: 'Surfactant ; progéniteur qui remplace les type I' },
    { name: 'Macrophage alvéolaire', markers: 'MARCO', role: 'Nettoie les particules inhalées' },
    { name: 'Cellule endothéliale capillaire', markers: 'CA4, PECAM1', role: 'Côté sang de la barrière' },
  ],
  hepatique: [
    { name: 'Hépatocyte périportal', markers: 'CPS1, PCK1', role: 'Néoglucogenèse, cycle de l’urée' },
    { name: 'Hépatocyte central', markers: 'GLUL (glutamine synthétase), CYP2E1', role: 'Détoxication, captage de l’ammoniac restant' },
    { name: 'Cellule de Kupffer', markers: 'CD5L, MARCO', role: 'Macrophage du sinusoïde' },
    { name: 'Cellule étoilée (Ito)', markers: 'PDGFRB, LRAT', role: 'Stocke la vitamine A ; fibrose quand elle s’active' },
    { name: 'Cellule endothéliale sinusoïdale', markers: 'STAB2, LYVE1', role: 'Paroi fenêtrée, laisse passer le plasma' },
    { name: 'Cholangiocyte', markers: 'KRT19, KRT7', role: 'Tapisse les canaux biliaires' },
  ],
  tubulaire: [
    { name: 'Cellule du tubule proximal', markers: 'LRP2 (mégaline), SLC34A1', role: 'Réabsorbe l’essentiel du filtrat' },
    { name: 'Podocyte (glomérule)', markers: 'NPHS1 (néphrine), NPHS2 (podocine)', role: 'Fentes de filtration' },
    { name: 'Cellule principale', markers: 'AQP2 (aquaporine 2)', role: 'Réabsorbe l’eau sous l’effet de l’ADH' },
    { name: 'Cellule intercalaire', markers: 'ATP6V1B1', role: 'Équilibre acide-base' },
  ],
  gastrique: [
    { name: 'Cellule à mucus de surface', markers: 'MUC5AC, TFF1', role: 'Tapis de mucus contre l’acide' },
    { name: 'Cellule du collet', markers: 'MUC6', role: 'Mucus ; zone de renouvellement' },
    { name: 'Cellule pariétale', markers: 'ATP4A/ATP4B (pompe H⁺/K⁺), CBLIF', role: 'Acide chlorhydrique, facteur intrinsèque' },
    { name: 'Cellule principale', markers: 'PGC (pepsinogène), LIPF', role: 'Enzymes de digestion' },
    { name: 'Cellule G', markers: 'GAST (gastrine)', role: 'Hormone qui commande l’acide' },
    { name: 'Cellule ECL', markers: 'HDC (histidine décarboxylase)', role: 'Histamine' },
  ],
  germinal: [
    { name: 'Cellule de Sertoli', markers: 'SOX9, AMH', role: 'Nourrit la lignée, ferme la barrière' },
    { name: 'Spermatogonie', markers: 'UTF1, ID4', role: 'Souche, à la base du tube' },
    { name: 'Spermatocyte', markers: 'SYCP3', role: 'En méiose' },
    { name: 'Spermatide', markers: 'PRM1, PRM2 (protamines)', role: 'Compacte son ADN, devient spermatozoïde' },
    { name: 'Cellule de Leydig (interstitium)', markers: 'STAR, CYP17A1', role: 'Fabrique la testostérone' },
  ],
  ovaire: [
    { name: 'Ovocyte', markers: 'GDF9, BMP15, ZP2, ZP3', role: 'La cellule germinale, bloquée en méiose I jusqu’à l’ovulation' },
    { name: 'Cellule de la granulosa', markers: 'FOXL2, FSHR, CYP19A1 (aromatase)', role: 'Nourrit l’ovocyte, transforme les androgènes en œstradiol' },
    { name: 'Cellule de la thèque', markers: 'LHCGR, CYP17A1', role: 'Fabrique les androgènes sous l’effet de la LH' },
    { name: 'Cellule lutéale (corps jaune)', markers: 'STAR, HSD3B2', role: 'Fabrique la progestérone après l’ovulation' },
  ],
  parenchyme: [
    { name: 'Cellule palissadique', markers: 'RBCS (Rubisco), LHCB', role: 'Photosynthèse, sous la lumière' },
    { name: 'Cellule lacuneuse', markers: 'RBCS', role: 'Photosynthèse, échanges avec l’air' },
    { name: 'Cellule de garde', markers: 'FAMA (après SPCH, MUTE)', role: 'Ouvre et ferme le stomate' },
    { name: 'Cellule de revêtement', markers: '—', role: 'Épiderme imperméable, cuticule' },
  ],
  xyleme: [
    { name: 'Élément de vaisseau', markers: 'VND7 → lignine, protéases de mort', role: 'Tube mort qui conduit l’eau' },
    { name: 'Fibre', markers: 'NST1, NST3', role: 'Paroi épaisse, soutien' },
    { name: 'Tube criblé', markers: 'APL (identité phloème)', role: 'Vivant sans noyau : conduit les sucres' },
    { name: 'Cellule compagne', markers: 'SUC2', role: 'Charge les sucres, fait vivre le tube criblé' },
    { name: 'Parenchyme xylémien', markers: '—', role: 'Vivant, réserve et échanges' },
  ],
  sporogene: [
    { name: 'Cellule mère des microspores', markers: 'SPL/NZZ (destin), ASY1, DMC1 (méiose)', role: 'Fait la méiose : 4 microspores' },
    { name: 'Tapis', markers: 'DYT1, AMS', role: 'Nourrit les cellules mères, puis meurt' },
    { name: 'Endothécium', markers: 'MYB26', role: 'Bandes fibreuses : l’anthère s’ouvre en séchant' },
    { name: 'Épiderme de l’anthère', markers: '—', role: 'Protection' },
  ],
}

/**
 * Les parties d'un organe montrées dans la scène 3D, numérotées : ce que l'œil voit sur le
 * modèle (et non les couches microscopiques, qui ont leur page de tissu). `couche` renvoie à la
 * ligne correspondante de « Couches de l'organe », pour les faire s'allumer ensemble.
 * `noms` : préfixes des pièces du modèle 3D ; `frac` : où poser la pastille dans leur boîte.
 */
export interface PartieOrgane { label: string; noms: string[]; frac?: [number, number, number]; couche?: number; cote?: 1 | -1 }
export const ORGAN_PARTIES: Record<string, PartieOrgane[]> = {
  bras: [
    { label: 'Humérus', noms: ['O_os_Humerus'], frac: [0.5, 0.62, 0.5], couche: 1, cote: -1 },
    { label: 'Tête de l’humérus (épiphyse)', noms: ['O_os_Humerus'], frac: [0.5, 0.98, 0.5], couche: 3, cote: 1 },
    { label: 'Radius', noms: ['O_os_Radius'], frac: [0.5, 0.25, 0.5], couche: 1, cote: 1 },
    { label: 'Ulna', noms: ['O_os_Ulna'], frac: [0.5, 0.75, 0.5], couche: 1, cote: -1 },
  ],
  fleur: [
    { label: 'Tépales', noms: ['Fleur_petale', 'Fleur_sepale'], frac: [0.95, 0.45, 0.5], couche: 0 },
    { label: 'Étamines (anthères)', noms: ['Fleur_etamine'], frac: [0.1, 0.9, 0.5], couche: 1, cote: -1 },
    { label: 'Stigmate', noms: ['Fleur_pistil_stigmate'], couche: 2, cote: 1 },
    { label: 'Style', noms: ['Fleur_pistil_style'], couche: 2, cote: 1 },
    { label: 'Ovaire', noms: ['Fleur_pistil_ovaire'], couche: 2, cote: 1 },
  ],
  feuille: [
    { label: 'Épiderme, stomates', noms: ['Feuille_4'], frac: [0.88, 0.62, 0.5], couche: 0 },
    { label: 'Mésophylle (dans l’épaisseur)', noms: ['Feuille_4'], frac: [0.5, 0.35, 0.5], couche: 1, cote: -1 },
    { label: 'Nervures parallèles', noms: ['Feuille_4_nervure'], frac: [0.18, 0.5, 0.5], couche: 2 },
  ],
  tige: [
    { label: 'Épiderme', noms: ['Tige'], frac: [1, 0.93, 0.5], couche: 0, cote: -1 },
    { label: 'Dedans : parenchyme, faisceaux', noms: ['Tige'], frac: [0.5, 0.62, 0.5], couche: 2 },
    { label: 'Bulbe : écailles de réserve', noms: ['Tige_bulbe_ecaille'], frac: [0, 0.6, 0.5], cote: -1 },
    { label: 'Plateau', noms: ['Tige_bulbe_plateau'], frac: [0.5, 0, 0.5], cote: 1 },
  ],
  racine: [
    { label: 'Plateau du bulbe', noms: ['Racine'], frac: [0.5, 1, 0.5] },
    { label: 'Poils absorbants', noms: ['Racine'], frac: [0.25, 0.45, 0.5], couche: 1 },
    { label: 'Pointes : méristème, coiffe', noms: ['Racine'], frac: [0.5, 0.02, 0.5], couche: 0 },
  ],
  biofilm: [
    { label: 'Surface : spores', noms: ['Biofilm'], frac: [0.55, 1, 0.3], couche: 0, cote: 1 },
    { label: 'Cœur : matrice', noms: ['Biofilm'], frac: [0.3, 0.55, 0.6], couche: 1, cote: -1 },
    { label: 'Bord, base : mobiles', noms: ['Biofilm'], frac: [0.97, 0.15, 0.5], couche: 2, cote: -1 },
  ],
  colonie: [
    { label: 'Bord : croissance active', noms: ['Colonie_coli$'], frac: [1, 0.5, 0.5], couche: 0, cote: 1 },
    { label: 'Centre : ralenti', noms: ['Colonie_coli$'], frac: [0.4, 0.9, 0.5], couche: 1, cote: -1 },
  ],
  carpophore: [
    { label: 'Chapeau', noms: ['Chapeau'], frac: [0.5, 1, 0.5], couche: 0 },
    { label: 'Lames (hyménium)', noms: ['Chapeau_lamelles'], frac: [0.85, 0.2, 0.5], couche: 2, cote: 1 },
    { label: 'Anneau', noms: ['Pied_anneau'], couche: 3, cote: -1 },
    { label: 'Pied', noms: ['Pied$'], frac: [0.5, 0.3, 0.5], couche: 3, cote: 1 },
  ],
  mycelium: [
    { label: 'Front de croissance', noms: ['Mycelium'], frac: [0.95, 0.3, 0.5], couche: 0 },
    { label: 'Réseau ancien', noms: ['Mycelium'], frac: [0.4, 0.75, 0.5], couche: 1 },
  ],
  levure: [
    { label: 'Mère', noms: ['Levure$'], frac: [0.2, 0.5, 0.5], couche: 0, cote: -1 },
    { label: 'Bourgeon', noms: ['Levure_bourgeon'], frac: [0.85, 0.4, 0.5], couche: 0, cote: 1 },
    { label: 'Cicatrice (chitine)', noms: ['Levure_cicatrice'], couche: 0, cote: 1 },
  ],
  mycorhize: [
    { label: 'Mycélium du sol', noms: ['Mycorhize_externe'], frac: [0.15, 0.95, 0.5], couche: 0, cote: -1 },
    { label: 'Spores', noms: ['Mycorhize_spores'], frac: [0.8, 0.95, 0.5], couche: 0, cote: 1 },
    { label: 'Racine de l’hôte', noms: ['Racine_hote'], frac: [0.98, 0.5, 0.5], couche: 1, cote: 1 },
    { label: 'Hyphes dans le cortex', noms: ['Mycorhize_hyphes'], frac: [0.15, 0.5, 0.5], couche: 2, cote: -1 },
    { label: 'Arbuscules', noms: ['Mycorhize_arbuscules'], frac: [0.35, 0.9, 0.5], couche: 2, cote: -1 },
    { label: 'Vésicules', noms: ['Mycorhize_vesicules'], frac: [0.85, 0.05, 0.5], couche: 2, cote: 1 },
    { label: 'Cylindre central', noms: ['Racine_stele'], frac: [0.6, 0.7, 0.5], couche: 3, cote: 1 },
  ],
}
