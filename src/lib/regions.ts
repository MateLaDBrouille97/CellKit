/**
 * Les régions d'un organe, chacune avec sa couleur : au survol, la région se
 * colore dans la scène 3D et un aperçu de son tissu apparaît ; au clic, on
 * descend au tissu. Puis la vascularisation de l'organe et son bilan
 * énergétique, partagé par tous les organes.
 *
 * Sources : Azevedo et al. 2009 (nombre de neurones), Raichle & Gusnard 2002
 * (part de l'énergie du cerveau), Wang et al. 2010 (kcal par kg d'organe).
 */

export interface RegionOrgane {
  key: string
  label: string
  couleur: string
  /** Préfixes des pièces du modèle 3D qui forment la région. */
  noms: string[]
  role: string
  /** Ses artères (et ses veines si utile). */
  vaisseaux: string
  /** Le tissu où l'on descend en cliquant, s'il a déjà sa page. */
  tissu?: string
  /** Ce que montre l'aperçu au survol. */
  apercu: string
}

const C = 'O_cortex_'

export const REGIONS: Record<string, RegionOrgane[]> = {
  cerveau: [
    {
      key: 'frontal', label: 'Lobe frontal', couleur: '#D4542A', tissu: 'cortex',
      noms: [`${C}Superior frontal`, `${C}Middle frontal`, `${C}Opercular part`, `${C}Triangular part`, `${C}Orbital`,
        `${C}Straight gyrus`, `${C}Transverse frontopolar`, `${C}Precentral`, `${C}Paracentral`],
      role: 'En avant du sillon central. Le gyrus précentral commande les muscles volontaires ; l’aire de Broca, à gauche chez la plupart des gens, sert à produire le langage ; le cortex préfrontal planifie et décide.',
      vaisseaux: 'Artères cérébrales antérieure (face interne) et moyenne (face externe).',
      apercu: 'Cortex moteur : 6 couches, neurones pyramidaux géants (cellules de Betz) en couche V',
    },
    {
      key: 'parietal', label: 'Lobe pariétal', couleur: '#5E86C2', tissu: 'cortex-somesthesique',
      noms: [`${C}Postcentral`, `${C}Superior parietal`, `${C}Supramarginal`, `${C}Angular`, `${C}Precuneus`],
      role: 'Juste derrière le sillon central. Le gyrus postcentral reçoit le toucher et la position du corps ; le reste situe le corps dans l’espace et guide l’attention.',
      vaisseaux: 'Artères cérébrales moyenne et antérieure.',
      apercu: 'Cortex sensoriel : couche IV épaisse, qui reçoit les messages du thalamus',
    },
    {
      key: 'temporal', label: 'Lobe temporal', couleur: '#D9A520', tissu: 'cortex-auditif',
      noms: [`${C}Superior temporal`, `${C}Middle temporal`, `${C}Inferior temporal`, `${C}Temporal pole`, `${C}Transverse temporal`,
        `${C}Lateral occipitotemporal`, `${C}Medial occipitotemporal`],
      role: 'Sous la scissure latérale. Il entend (gyrus temporaux transverses), comprend le langage (aire de Wernicke, à gauche chez la plupart), reconnaît les visages et, sur sa face interne, participe à la mémoire.',
      vaisseaux: 'Artère cérébrale moyenne ; face interne : artère cérébrale postérieure.',
      apercu: 'Cortex auditif : couche IV épaisse, qui reçoit le corps géniculé médian',
    },
    {
      key: 'occipital', label: 'Lobe occipital', couleur: '#8B6FB8', tissu: 'cortex-visuel',
      noms: [`${C}Cuneus`, `${C}Lingual`, `${C}Occipital pole`, `${C}Superior occipital`, `${C}Lateral occipital`, `${C}Inferior occipital`],
      role: 'À l’arrière. Le cortex visuel primaire borde la scissure calcarine, sur la face interne ; les aires voisines analysent formes, couleurs et mouvements.',
      vaisseaux: 'Artère cérébrale postérieure.',
      apercu: 'Cortex visuel : une couche IV si épaisse qu’on la voit à l’œil nu (strie de Gennari)',
    },
    {
      key: 'insula', label: 'Insula', couleur: '#D27C98', tissu: 'cortex',
      noms: [`${C}Insula`, `${C}Circular sulcus of insula`],
      role: 'Cachée au fond de la scissure latérale. Elle perçoit l’intérieur du corps (faim, douleur, battements du cœur), le goût, et colore les émotions.',
      vaisseaux: 'Branches de l’artère cérébrale moyenne.',
      apercu: 'Cortex profond, replié sous les lobes frontal et temporal',
    },
    {
      key: 'cingulaire', label: 'Gyrus cingulaire', couleur: '#3E8F84', tissu: 'cortex',
      noms: [`${C}Cingulate`],
      role: 'Sur la face interne, au-dessus du corps calleux. Il fait partie du système limbique : émotions, motivation, détection des erreurs.',
      vaisseaux: 'Artère cérébrale antérieure.',
      apercu: 'Cortex limbique, sur la face interne des hémisphères',
    },
    {
      key: 'cervelet', label: 'Cervelet', couleur: '#6E9A4E', tissu: 'cervelet',
      noms: ['O_cervelet_'],
      role: 'Sous l’arrière du cerveau. Il coordonne et ajuste les mouvements, tient l’équilibre et apprend les gestes. Il contient à lui seul environ 80 % des neurones de l’encéphale.',
      vaisseaux: 'Artères cérébelleuses, issues des artères vertébrales et basilaire.',
      apercu: 'Cortex cérébelleux : 3 couches, cellules de Purkinje en ligne',
    },
    {
      key: 'tronc', label: 'Tronc cérébral', couleur: '#8A908D', tissu: 'tronc',
      noms: ['O_tronc_'],
      role: 'Relie le cerveau à la moelle épinière. Il règle la respiration, le rythme cardiaque et la vigilance, et donne naissance à la plupart des nerfs crâniens.',
      vaisseaux: 'Artère basilaire et artères vertébrales.',
      apercu: 'Noyaux de neurones (substance noire, nerf III) et faisceaux d’axones mêlés',
    },
    {
      key: 'blanche', label: 'Substance blanche', couleur: '#D8CBA8', tissu: 'blanche',
      noms: ['O_blanche_'],
      role: 'Sous le cortex : des axones gainés de myéline qui relient les régions entre elles. La myéline, riche en lipides, lui donne sa couleur.',
      vaisseaux: 'Artères perforantes, longues et fines.',
      apercu: 'Axones myélinisés en faisceaux, oligodendrocytes en files',
    },
  ],
  coeur: [
    {
      key: 'vd', label: 'Ventricule droit', couleur: '#5E86C2', tissu: 'myocarde', noms: ['O_myocarde_Right ventricle'],
      role: 'Envoie le sang pauvre en oxygène vers les poumons, à basse pression : sa paroi est plus mince que celle du gauche.',
      vaisseaux: 'Surtout l’artère coronaire droite.', apercu: 'Myocarde : cardiomyocytes reliés bout à bout par les disques intercalaires',
    },
    {
      key: 'vg', label: 'Ventricule gauche', couleur: '#D4542A', tissu: 'myocarde', noms: ['O_myocarde_Left ventricle'],
      role: 'Envoie le sang oxygéné dans tout le corps par l’aorte. C’est la paroi la plus épaisse du cœur.',
      vaisseaux: 'Artères interventriculaire antérieure et circonflexe (coronaire gauche).', apercu: 'Myocarde épais : l’onde électrique passe de cellule en cellule',
    },
    {
      key: 'od', label: 'Oreillette droite', couleur: '#8FB0D9', tissu: 'myocarde', noms: ['O_myocarde_Right atrium'],
      role: 'Reçoit le sang des veines caves. Le nœud sinusal, dans sa paroi, donne le départ de chaque battement.',
      vaisseaux: 'Artère coronaire droite, qui irrigue aussi le nœud sinusal chez la plupart des gens.', apercu: 'Myocarde auriculaire et nœud sinusal, le stimulateur naturel',
    },
    {
      key: 'og', label: 'Oreillette gauche', couleur: '#E9A08A', tissu: 'myocarde', noms: ['O_myocarde_Left atrium'],
      role: 'Reçoit le sang oxygéné des quatre veines pulmonaires et le pousse dans le ventricule gauche.',
      vaisseaux: 'Artère circonflexe.', apercu: 'Myocarde auriculaire, plus fin que celui des ventricules',
    },
    {
      key: 'coronaires', label: 'Artères coronaires', couleur: '#C8453A',
      noms: ['A_artere_Left coronary', 'A_artere_Right coronary', 'A_artere_Anterior interventricular', 'A_artere_Circumflex'],
      role: 'Elles nourrissent le muscle cardiaque lui-même. Si l’une se bouche, la zone qu’elle irrigue manque d’oxygène : c’est l’infarctus.',
      vaisseaux: 'Elles naissent de l’aorte, juste au-dessus de la valve aortique.', apercu: 'Artères : trois tuniques, muscle lisse au milieu (tissu en préparation)',
    },
    {
      key: 'aorte', label: 'Aorte et ses branches', couleur: '#A2342B',
      noms: ['A_artere_Ascending aorta', 'A_artere_Aortic arch', 'A_artere_Brachiocephalic', 'A_artere_Left common carotid', 'A_artere_Left subclavian'],
      role: 'La plus grosse artère du corps. Sa paroi élastique amortit chaque éjection et garde le sang en mouvement entre deux battements.',
      vaisseaux: 'Elle part du ventricule gauche ; la crosse donne les artères de la tête et des bras.', apercu: 'Paroi riche en fibres élastiques (tissu en préparation)',
    },
    {
      key: 'pulmonaire', label: 'Tronc pulmonaire', couleur: '#4A6FA8', noms: ['V_art_pulm_'],
      role: 'Une artère qui transporte du sang pauvre en oxygène, du ventricule droit vers les poumons. On la colore en bleu pour la couleur du sang qu’elle porte.',
      vaisseaux: 'Il se divise en artères pulmonaires droite et gauche.', apercu: 'Artère à basse pression (tissu en préparation)',
    },
    {
      key: 'veines', label: 'Veines', couleur: '#2F5389',
      noms: ['V_veine_Coronary sinus', 'V_veine_Great cardiac', 'V_veine_Middle cardiac', 'V_veine_Inferior vena cava', 'V_veine_Superior vena cava', 'A_veine_pulm_'],
      role: 'Les veines caves et les veines cardiaques ramènent le sang à l’oreillette droite. Les veines pulmonaires, elles, apportent du sang oxygéné à l’oreillette gauche.',
      vaisseaux: 'Sinus coronaire → oreillette droite ; veines pulmonaires → oreillette gauche.', apercu: 'Paroi veineuse fine (tissu en préparation)',
    },
  ],
  poumon: [
    { key: 'sd', label: 'Lobe supérieur droit', couleur: '#E9A08A', tissu: 'alveole', noms: ['O_poumon_Superior lobe of right lung'],
      role: 'Au sommet du poumon droit. Comme chaque lobe, il a sa propre bronche et ses propres vaisseaux.', vaisseaux: 'Branches de l’artère pulmonaire droite ; artères bronchiques.', apercu: 'Alvéoles : la barrière air-sang la plus fine du corps' },
    { key: 'md', label: 'Lobe moyen droit', couleur: '#D27C98', tissu: 'alveole', noms: ['O_poumon_Middle lobe of right lung'],
      role: 'Seul le poumon droit en a un. Il se loge contre le cœur, à l’avant.', vaisseaux: 'Branches de l’artère pulmonaire droite.', apercu: 'Alvéoles et capillaires' },
    { key: 'id', label: 'Lobe inférieur droit', couleur: '#D4542A', tissu: 'alveole', noms: ['O_poumon_Inferior lobe of right lung'],
      role: 'Le plus grand lobe. Il repose sur le diaphragme et reçoit beaucoup de sang, attiré vers le bas par la gravité.', vaisseaux: 'Branches de l’artère pulmonaire droite.', apercu: 'Alvéoles : environ 480 millions dans les deux poumons' },
    { key: 'sg', label: 'Lobe supérieur gauche', couleur: '#8B6FB8', tissu: 'alveole', noms: ['O_poumon_Superior lobe of left lung'],
      role: 'Il porte la lingula et l’incisure cardiaque, l’échancrure où se loge le cœur.', vaisseaux: 'Branches de l’artère pulmonaire gauche.', apercu: 'Alvéoles et capillaires' },
    { key: 'ig', label: 'Lobe inférieur gauche', couleur: '#5E86C2', tissu: 'alveole', noms: ['O_poumon_Inferior lobe of left lung'],
      role: 'La base du poumon gauche, sur le diaphragme.', vaisseaux: 'Branches de l’artère pulmonaire gauche.', apercu: 'Alvéoles et capillaires' },
    { key: 'bronches', label: 'Trachée et bronches', couleur: '#D9A520', tissu: 'bronche', noms: ['C_cartilage_'],
      role: 'Des tubes renforcés d’anneaux de cartilage. Leur paroi est tapissée de cils qui remontent le mucus et les poussières.', vaisseaux: 'Artères bronchiques, issues de l’aorte.', apercu: 'Épithélium cilié et cellules à mucus' },
  ],
  rein: [
    { key: 'rein', label: 'Reins', couleur: '#D4542A', tissu: 'tubulaire', noms: ['O_rein_'],
      role: 'Chacun contient environ un million de néphrons qui filtrent le sang puis reprennent l’eau, le glucose et les sels utiles.', vaisseaux: 'Artère rénale, issue de l’aorte.', apercu: 'Tubules rénaux : des cellules bourrées de mitochondries pour transporter' },
    { key: 'surrenale', label: 'Glandes surrénales', couleur: '#D9A520', noms: ['O_surrenale_'],
      role: 'Posées sur chaque rein, mais indépendantes de lui : elles fabriquent le cortisol, l’aldostérone et l’adrénaline.', vaisseaux: 'Trois artères surrénales par glande.', apercu: 'Glande endocrine (tissu en préparation)' },
    { key: 'arteres', label: 'Artères rénales', couleur: '#C8453A', noms: ['A_artere_'],
      role: 'Courtes et larges : les reins reçoivent environ un cinquième du sang pompé par le cœur au repos.', vaisseaux: 'Elles partent directement de l’aorte.', apercu: 'Artères (tissu en préparation)' },
    { key: 'veines', label: 'Veines rénales', couleur: '#2F5389', noms: ['V_veine_'],
      role: 'Elles ramènent le sang filtré vers la veine cave inférieure.', vaisseaux: 'Vers la veine cave inférieure.', apercu: 'Veines (tissu en préparation)' },
    { key: 'ureteres', label: 'Uretères', couleur: '#E2C56A', noms: ['C_ureter_'],
      role: 'Ils conduisent l’urine vers la vessie par des vagues de contraction, pas seulement par la gravité.', vaisseaux: 'Petites branches des artères voisines.', apercu: 'Épithélium urinaire étanche (tissu en préparation)' },
  ],
  foie: [
    { key: 'foie', label: 'Foie', couleur: '#D4542A', tissu: 'hepatique', noms: ['O_foie_'],
      role: 'Fait de milliers de lobules. Il stocke le sucre, fabrique les protéines du sang, transforme l’ammoniac en urée et produit la bile.', vaisseaux: 'Double arrivée : veine porte et artère hépatique.', apercu: 'Lobule hépatique : travées d’hépatocytes autour d’une veine centrale' },
    { key: 'vesicule', label: 'Vésicule biliaire', couleur: '#7FA36A', noms: ['G_vesicule_'],
      role: 'Elle stocke et concentre la bile entre les repas, puis la vide dans l’intestin quand on mange des graisses.', vaisseaux: 'Artère cystique, branche de l’artère hépatique.', apercu: 'Épithélium qui concentre la bile (tissu en préparation)' },
    { key: 'porte', label: 'Veine porte', couleur: '#7B5EA7', noms: ['V_porte_'],
      role: 'Elle apporte au foie le sang de l’intestin et de la rate, chargé de nutriments et d’ammoniac : environ les trois quarts du sang du foie.', vaisseaux: 'Formée par les veines mésentériques et splénique.', apercu: 'Veine (tissu en préparation)' },
    { key: 'arteres', label: 'Artères hépatiques', couleur: '#C8453A', noms: ['A_artere_'],
      role: 'Elles apportent le sang riche en oxygène.', vaisseaux: 'Branches du tronc cœliaque, issu de l’aorte.', apercu: 'Artère (tissu en préparation)' },
  ],
  intestin: [
    { key: 'duodenum', label: 'Duodénum', couleur: '#D9A520', tissu: 'intestin', noms: ['O_grele_Duodenum'],
      role: 'Le premier segment : il reçoit le bol de l’estomac, la bile et le suc pancréatique, et la digestion chimique s’y achève.', vaisseaux: 'Artères pancréatico-duodénales.', apercu: 'Villosités et cryptes' },
    { key: 'jejunum', label: 'Jéjunum', couleur: '#D4542A', tissu: 'intestin', noms: ['O_grele_Jejunum'],
      role: 'L’essentiel de l’absorption des sucres, des acides aminés et des graisses.', vaisseaux: 'Artère mésentérique supérieure.', apercu: 'Villosités hautes : la surface d’absorption maximale' },
    { key: 'colon', label: 'Côlon', couleur: '#8B6FB8', tissu: 'intestin', noms: ['O_colon_'],
      role: 'Il récupère l’eau et les sels, et héberge l’essentiel du microbiote.', vaisseaux: 'Artères mésentériques supérieure et inférieure.', apercu: 'Pas de villosités : des cryptes riches en cellules à mucus' },
    { key: 'appendice', label: 'Appendice', couleur: '#3E8F84', noms: ['O_appendice_'],
      role: 'Un petit diverticule riche en tissu lymphoïde.', vaisseaux: 'Artère appendiculaire.', apercu: 'Tissu lymphoïde (tissu en préparation)' },
  ],
  quadriceps: [
    { key: 'droit', label: 'Droit fémoral', couleur: '#D4542A', tissu: 'muscle', noms: ['O_muscle_Rectus femoris'],
      role: 'Le seul des quatre qui croise aussi la hanche : il étend le genou et fléchit la cuisse.', vaisseaux: 'Artère circonflexe fémorale latérale.', apercu: 'Fibres musculaires striées, plusieurs noyaux en bordure' },
    { key: 'vl', label: 'Vaste latéral', couleur: '#5E86C2', tissu: 'muscle', noms: ['O_muscle_Vastus lateralis'],
      role: 'Le plus gros des quatre, sur le côté de la cuisse. C’est là qu’on fait le plus souvent les biopsies musculaires.', vaisseaux: 'Artère circonflexe fémorale latérale.', apercu: 'Mélange de fibres lentes et rapides' },
    { key: 'vm', label: 'Vaste médial', couleur: '#8B6FB8', tissu: 'muscle', noms: ['O_muscle_Vastus medialis'],
      role: 'À l’intérieur, au-dessus du genou : il stabilise la rotule.', vaisseaux: 'Artère fémorale.', apercu: 'Fibres musculaires striées' },
    { key: 'vi', label: 'Vaste intermédiaire', couleur: '#D9A520', tissu: 'muscle', noms: ['O_muscle_Vastus intermedius'],
      role: 'Caché sous le droit fémoral, contre le fémur.', vaisseaux: 'Artère fémorale profonde.', apercu: 'Fibres musculaires striées' },
    { key: 'tendon', label: 'Tendon et ligament patellaire', couleur: '#D8CBA8', noms: ['C_tendon_'],
      role: 'Les quatre muscles se rejoignent sur la rotule, puis le ligament patellaire tire sur le tibia.', vaisseaux: 'Peu vascularisé : il cicatrise lentement.', apercu: 'Collagène aligné (tissu en préparation)' },
    { key: 'os', label: 'Fémur et rotule', couleur: '#B9B2A2', noms: ['O_os_'],
      role: 'Le fémur, le plus long os du corps ; la rotule, un os pris dans le tendon qui améliore le bras de levier.', vaisseaux: 'Artères nourricières de l’os.', apercu: 'Tissu osseux (voir le niveau tissu des os du bras)' },
  ],
}

export const VASCULARISATION: Record<string, { arteres: string; veines: string }> = {
  pancreas: {
    arteres: 'Artères pancréatico-duodénales (tronc cœliaque et mésentérique supérieure) et branches de l’artère splénique.',
    veines: 'Vers la veine splénique et la veine mésentérique supérieure, donc vers la veine porte : l’insuline passe d’abord par le foie.',
  },
  cerveau: {
    arteres: 'Carotides internes → artères cérébrales antérieures et moyennes ; artères vertébrales → basilaire → cérébrales postérieures. Le polygone de Willis les relie à la base du cerveau.',
    veines: 'Veines cérébrales → sinus veineux de la dure-mère → veines jugulaires internes.',
  },
  coeur: {
    arteres: 'Les coronaires droite et gauche naissent de l’aorte ; la gauche se divise en interventriculaire antérieure et circonflexe. Elles se remplissent surtout pendant la diastole, quand le muscle se relâche.',
    veines: 'Grande, moyenne et petite veines cardiaques → sinus coronaire → oreillette droite.',
  },
  poumon: {
    arteres: 'Deux circulations : les artères pulmonaires (sang pauvre en O₂, à oxygéner) et les artères bronchiques (sang oxygéné, pour nourrir bronches et tissus).',
    veines: 'Quatre veines pulmonaires ramènent le sang oxygéné à l’oreillette gauche.',
  },
  rein: {
    arteres: 'Artère rénale → artères interlobaires → arquées → artérioles afférentes → glomérule → artériole efférente → capillaires autour des tubules.',
    veines: 'Veines arquées → interlobaires → veine rénale → veine cave inférieure.',
  },
  foie: {
    arteres: 'Artère hépatique (sang oxygéné) et veine porte (sang de l’intestin) se rejoignent dans les sinusoïdes de chaque lobule.',
    veines: 'Veines centrales → veines hépatiques → veine cave inférieure.',
  },
  intestin: {
    arteres: 'Artère mésentérique supérieure (grêle, début du côlon) et inférieure (fin du côlon), en arcades jusqu’aux villosités.',
    veines: 'Veines mésentériques → veine porte → foie : tout ce qui est absorbé passe d’abord par le foie.',
  },
  quadriceps: {
    arteres: 'Artère fémorale et ses branches, surtout la circonflexe fémorale latérale ; un réseau de capillaires entoure chaque fibre.',
    veines: 'Veines profondes satellites des artères → veine fémorale. La contraction musculaire les comprime et pousse le sang vers le cœur.',
  },
}

export interface Bilan { kcal: number; texte: string; sources: { label: string; url: string }[] }

const WANG = { label: 'Wang et al. 2010', url: 'https://doi.org/10.3945/ajcn.2010.29885' }

/** Dépense au repos, en kcal par kg d'organe et par jour (Wang et al. 2010). */
export const ENERGIE: Record<string, Bilan> = {
  cerveau: {
    kcal: 240,
    texte: 'Environ 2 % de la masse du corps, mais environ 20 % de l’énergie dépensée au repos.',
    sources: [{ label: 'Raichle & Gusnard 2002', url: 'https://doi.org/10.1073/pnas.172399499' }, WANG],
  },
  coeur: { kcal: 440, texte: 'Avec les reins, l’organe le plus gourmand par kilo : il ne s’arrête jamais.', sources: [WANG] },
  rein: { kcal: 440, texte: 'Filtrer puis reprendre presque tout ce qui a été filtré coûte cher : autant que le cœur, par kilo.', sources: [WANG] },
  foie: { kcal: 200, texte: 'Le centre chimique du corps : fabrication, stockage, détoxification.', sources: [WANG] },
  quadriceps: { kcal: 13, texte: 'Peu au repos, mais le muscle pèse lourd, et sa dépense se multiplie à l’effort.', sources: [WANG] },
}

/** Pour situer un organe : le plus gourmand (440) sert d'échelle. */
export const KCAL_MAX = 440
