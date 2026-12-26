import { Stage3D } from '@/components/Stage3D'
import { Amorce } from '@/components/cortex/Cortex3D'
import { useCompact } from '@/components/V3Shell'
import type { Organ } from '@/lib/descent'
import { Bande, Jauge } from './Infarctus4'
import { OrganeLese, TissuPatho, type Pilote } from './PathoScene'
import { TissuBronche, TissuColon, TissuEstomac, TissuPeau, TissuReinClair } from './TissusOrganes'
import type { ReglageGenerique } from './reglagesGeneriques'
import { tissuMicrobe } from './TissusNouveaux'
import { organeMalade, tissuMalade } from './Maladies3D'

/**
 * Les pathologies humaines « génériques » sur le gabarit en 4 bandes : ce que
 * vit la personne (et ses courbes), l'organe en 3D avec ses lésions, le tissu
 * en 3D, le mécanisme cellulaire. Les scènes 3D sont celles de PathoScene,
 * chacune dans son cadre ; les textes s'appuient sur les sources de
 * reglagesGeneriques.ts. Les jauges sont qualitatives.
 */

interface J { nom: string; note?: string; niveaux: string[]; valeurs: number[]; mauvais: (k: number) => boolean }
interface Profil {
  vecu: string[]
  courbes: [string, string]
  jauges: J[]
  cellule: string[]
  acteurs: [string, string][]
  tissu: string
}
const j = (nom: string, niveaux: string[], valeurs: number[], seuil = 0, note?: string): J => ({ nom, niveaux, valeurs, mauvais: (k) => k > seuil, note })

export const PROFILS_GENERIQUES: Record<string, Profil> = {
  /* ------------------------------------------------ peau */
  'peau/0': {
    vecu: [
      'Une peau normale, avec ses grains de beauté habituels.',
      'Une tache pigmentée change : elle s’élargit, ses bords deviennent irréguliers, sa couleur inégale.',
      'La lésion s’épaissit, peut saigner. Son épaisseur décide du pronostic : c’est pourquoi on l’enlève tôt.',
      'Des métastases à distance : ganglions, poumon, foie, cerveau. Les traitements ciblés (anti-BRAF) et l’immunothérapie ont transformé ce stade.',
    ],
    courbes: ['cellules tumorales', 'peau saine'],
    jauges: [j('Épaisseur', ['aucune', 'fine', 'épaisse', 'épaisse'], [0.02, 0.2, 0.7, 0.9]), j('Étendue', ['aucune', 'locale', 'locale', 'à distance'], [0.02, 0.25, 0.45, 0.95])],
    cellule: [
      'Les mélanocytes de la couche basale transfèrent leur pigment aux kératinocytes voisins.',
      'BRAF muté (souvent V600E) envoie sans arrêt le signal « divise-toi » par la voie des MAP kinases.',
      'Les cellules franchissent la membrane basale et descendent dans le derme.',
      'Elles gagnent les vaisseaux lymphatiques et sanguins et colonisent d’autres organes.',
    ],
    acteurs: [['#3B2A24', 'mélanocytes malins'], ['#EBC9B4', 'kératinocytes'], ['#C0392B', 'vaisseaux'], ['#E3B53E', 'BRAF muté']],
    tissu: 'l’épiderme et le derme',
  },
  'peau/1': {
    vecu: [
      'Une peau normale.',
      'Une poussée : des plaques rouges apparaissent, souvent aux coudes, aux genoux, au cuir chevelu.',
      'Les plaques se couvrent de squames blanches et démangent parfois.',
      'Des plaques épaisses et étendues ; une atteinte des articulations est possible. Ce n’est pas contagieux.',
    ],
    courbes: ['inflammation', 'peau normale'],
    jauges: [j('Épaisseur de l’épiderme', ['normale', 'un peu plus', 'épaisse', 'très épaisse'], [0.25, 0.45, 0.75, 0.95]), j('Renouvellement', ['≈ 1 mois', 'accéléré', 'quelques jours', 'quelques jours'], [0.2, 0.5, 0.9, 0.95])],
    cellule: [
      'Les kératinocytes naissent dans la couche basale et montent en environ un mois jusqu’à la surface.',
      'Des lymphocytes T activés gagnent le derme et libèrent des messagers inflammatoires (axe IL-23 / IL-17).',
      'Stimulés, les kératinocytes se divisent beaucoup plus vite : l’épiderme s’épaissit.',
      'Les cellules arrivent en surface sans avoir fini leur maturation : elles forment des squames.',
    ],
    acteurs: [['#EBC9B4', 'kératinocytes'], ['#6A4C93', 'lymphocytes T'], ['#E3B53E', 'IL-17, IL-23'], ['#C0392B', 'vaisseaux dilatés']],
    tissu: 'l’épiderme et le derme',
  },
  'peau/2': {
    vecu: [
      'Une peau normale, souvent exposée au soleil (visage, cou).',
      'Rien ou presque : une petite zone un peu brillante.',
      'Un petit nodule rose et perlé, aux fins vaisseaux visibles, grandit lentement.',
      'Il peut s’ulcérer et abîmer les tissus autour, mais donne très rarement des métastases. On l’enlève.',
    ],
    courbes: ['cellules tumorales', 'peau saine'],
    jauges: [j('Taille', ['aucune', 'minuscule', 'petite', 'plus grande'], [0.02, 0.1, 0.4, 0.7]), j('Métastases', ['aucune', 'aucune', 'aucune', 'très rares'], [0.02, 0.02, 0.02, 0.08], 4)],
    cellule: [
      'Les cellules de la couche basale se divisent à la demande ; la voie Hedgehog est freinée par PTCH1.',
      'PTCH1 inactivé : la voie Hedgehog reste allumée.',
      'Des nids de cellules basales bourgeonnent vers le derme.',
      'Le nodule grossit et détruit localement, en restant sur place.',
    ],
    acteurs: [['#A9785E', 'cellules basales'], ['#EBC9B4', 'kératinocytes'], ['#E3B53E', 'voie Hedgehog'], ['#C0392B', 'vaisseaux']],
    tissu: 'l’épiderme et le derme',
  },
  /* ------------------------------------------------ cerveau */
  'cerveau/0': {
    vecu: [
      'Une mémoire normale.',
      'Aucun symptôme : la maladie commence en silence, des années avant.',
      'Des oublis récents, des mots qui manquent, de la difficulté à s’orienter.',
      'La personne perd son autonomie : elle ne reconnaît plus toujours ses proches et a besoin d’aide au quotidien.',
    ],
    courbes: ['plaques et tau', 'mémoire'],
    jauges: [j('Mémoire', ['normale', 'normale', 'touchée', 'très touchée'], [1, 0.95, 0.55, 0.15], 1), j('Autonomie', ['complète', 'complète', 'presque complète', 'perdue'], [1, 1, 0.75, 0.2], 1)],
    cellule: [
      'Les neurones communiquent par leurs synapses.',
      'Le peptide amyloïde β s’agrège hors des neurones en plaques.',
      'La protéine tau se détache des microtubules et forme des enchevêtrements dans les neurones ; les synapses se perdent.',
      'Les neurones meurent : le cerveau s’atrophie, d’abord l’hippocampe.',
    ],
    acteurs: [['#E3B53E', 'plaques amyloïdes'], ['#6A4C93', 'tau'], ['#E9C7B2', 'neurones'], ['#3E7CB1', 'synapses']],
    tissu: 'le cortex',
  },
  'cerveau/1': {
    vecu: [
      'Des gestes normaux.',
      'Parfois rien, ou des signes discrets : odorat diminué, constipation, sommeil agité.',
      'Lenteur, raideur, tremblement au repos, d’un seul côté d’abord.',
      'Marche à petits pas, chutes, parfois des troubles de la pensée. Les traitements compensent la dopamine manquante.',
    ],
    courbes: ['neurones perdus', 'dopamine'],
    jauges: [j('Neurones à dopamine', ['intacts', 'un peu moins', 'environ la moitié', 'très peu'], [1, 0.75, 0.5, 0.2], 0), j('Mouvement', ['normal', 'normal', 'ralenti', 'difficile'], [1, 0.95, 0.55, 0.25], 1)],
    cellule: [
      'Dans la substance noire, des neurones pigmentés fabriquent la dopamine qui fluidifie les mouvements.',
      'L’α-synucléine s’agrège en corps de Lewy dans ces neurones.',
      'Quand environ la moitié a disparu, les symptômes moteurs apparaissent.',
      'La perte continue et gagne d’autres régions du cerveau.',
    ],
    acteurs: [['#2E2320', 'neurones pigmentés'], ['#D46A8C', 'corps de Lewy'], ['#E3B53E', 'dopamine'], ['#E9C7B2', 'autres neurones']],
    tissu: 'la substance noire',
  },
  'cerveau/2': {
    vecu: ['Une vie normale entre les crises.', 'Parfois des signes avant-coureurs, une sensation étrange (aura).', 'La crise : perte de contact ou convulsions, puis une grande fatigue. On protège la tête, on ne met rien dans la bouche.'],
    courbes: ['excitabilité', 'contrôle'],
    jauges: [j('Activité électrique', ['normale', 'instable', 'synchrone'], [0.3, 0.6, 1], 0), j('Conscience', ['normale', 'normale', 'altérée'], [1, 0.95, 0.2], 1)],
    cellule: [
      'Un équilibre : des neurones excitateurs, des neurones inhibiteurs qui les freinent.',
      'Un canal ionique mal réglé (sodium SCN1A, potassium KCNQ2) rend le réseau trop excitable.',
      'Les neurones déchargent ensemble, de plus en plus vite : c’est la crise.',
    ],
    acteurs: [['#E9C7B2', 'neurones'], ['#E3B53E', 'décharges'], ['#3E7CB1', 'canaux sodium'], ['#6A4C93', 'canaux potassium']],
    tissu: 'un réseau de neurones',
  },
  /* ------------------------------------------------ cœur */
  'coeur/1': {
    vecu: [
      'Un cœur normal.',
      'Souvent rien : beaucoup de porteurs n’ont aucun symptôme, parfois toute leur vie.',
      'Essoufflement à l’effort, douleurs thoraciques, malaises.',
      'Un risque de troubles du rythme, parfois de mort subite chez le jeune sportif : c’est pourquoi on dépiste la famille.',
    ],
    courbes: ['épaisseur de la paroi', 'remplissage'],
    jauges: [j('Paroi du ventricule', ['normale', 'normale', 'épaissie', 'très épaissie'], [0.3, 0.35, 0.75, 0.95]), j('Risque de troubles du rythme', ['faible', 'faible', 'augmenté', 'élevé'], [0.05, 0.1, 0.5, 0.85], 1)],
    cellule: [
      'Les cellules du cœur se contractent grâce au sarcomère, où la myosine tire sur l’actine.',
      'Une mutation d’un gène du sarcomère (MYH7, MYBPC3) est présente.',
      'Les cellules grossissent, la paroi s’épaissit et se remplit mal.',
      'Les fibres se désorganisent et de la fibrose s’installe.',
    ],
    acteurs: [['#C9545C', 'cellules du cœur'], ['#E3B53E', 'sarcomères'], ['#E9E1D3', 'fibrose'], ['#3E7CB1', 'MYH7, MYBPC3']],
    tissu: 'le muscle cardiaque',
  },
  'coeur/2': {
    vecu: ['Un cœur normal.', 'Souvent rien ; parfois des malaises ou des pertes de connaissance brèves.', 'Des troubles du rythme soudains, déclenchés par l’effort, une émotion, certains médicaments ou un bruit brusque.'],
    courbes: ['durée du QT', 'sécurité'],
    jauges: [j('Intervalle QT', ['normal', 'allongé', 'très allongé'], [0.35, 0.65, 0.95], 0), j('Risque de troubles du rythme', ['faible', 'augmenté', 'élevé'], [0.05, 0.4, 0.85], 0)],
    cellule: [
      'Le courant potassique ramène la cellule au repos après chaque battement.',
      'Un canal potassique défaillant (KCNQ1, KCNH2) laisse sortir moins d’ions : la cellule reste « allumée » plus longtemps.',
      'Une nouvelle excitation peut partir trop tôt et déclencher une arythmie.',
    ],
    acteurs: [['#C9545C', 'cellules du cœur'], ['#6A4C93', 'canaux potassium'], ['#3E7CB1', 'ions potassium'], ['#E3B53E', 'onde électrique']],
    tissu: 'la membrane des cellules du cœur',
  },
  /* ------------------------------------------------ poumon */
  'poumon/0': {
    vecu: [
      'Une respiration normale.',
      'Dès l’enfance : une toux grasse, un mucus épais ; aussi la digestion (pancréas) et la sueur salée.',
      'Les bronches s’encombrent ; il faut une kinésithérapie respiratoire chaque jour.',
      'Des infections à répétition abîment les bronches. Les modulateurs de CFTR ont beaucoup changé l’évolution.',
    ],
    courbes: ['mucus', 'souffle'],
    jauges: [j('Mucus', ['fluide', 'épais', 'très épais', 'infecté'], [0.1, 0.55, 0.8, 0.95]), j('Souffle', ['normal', 'un peu gêné', 'gêné', 'réduit'], [1, 0.8, 0.55, 0.3], 1)],
    cellule: [
      'Le canal CFTR fait sortir le chlorure ; l’eau suit et hydrate le mucus, que les cils évacuent.',
      'CFTR absent ou mal replié (F508del) : le chlorure ne sort plus, le mucus se déshydrate.',
      'Le mucus épais colle aux cils, qui battent de plus en plus mal.',
      'Les bactéries s’installent dans ce mucus : infections, inflammation, bronches abîmées.',
    ],
    acteurs: [['#3E7CB1', 'canal CFTR'], ['#2F9E5A', 'ions chlorure'], ['#E3D9A6', 'mucus'], ['#8A6A50', 'bactéries']],
    tissu: 'l’épithélium des bronches',
  },
  'poumon/1': {
    vecu: [
      'Une respiration normale.',
      'Une toux et des crachats le matin, chez un fumeur.',
      'L’essoufflement apparaît à l’effort, puis pour des efforts de plus en plus petits.',
      'Essoufflé au moindre effort ; parfois de l’oxygène à la maison. Arrêter le tabac ralentit la maladie.',
    ],
    courbes: ['destruction des alvéoles', 'souffle'],
    jauges: [j('Surface d’échange', ['normale', 'normale', 'réduite', 'très réduite'], [1, 0.95, 0.55, 0.25], 1), j('Essoufflement', ['aucun', 'léger', 'à l’effort', 'au repos'], [0.02, 0.2, 0.6, 0.95])],
    cellule: [
      'Des alvéoles fines, séparées par des cloisons élastiques, où passe l’oxygène.',
      'La fumée attire des neutrophiles ; leur élastase digère les cloisons. L’α1-antitrypsine la freine normalement.',
      'Les cloisons cèdent : les alvéoles fusionnent en grandes poches.',
      'Le poumon distendu piège l’air ; la surface d’échange chute.',
    ],
    acteurs: [['#E9A9A0', 'cloisons alvéolaires'], ['#6A4C93', 'neutrophiles'], ['#E3B53E', 'élastase'], ['#3E7CB1', 'α1-antitrypsine']],
    tissu: 'les alvéoles',
  },
  'poumon/2': {
    vecu: [
      'Une respiration normale.',
      'Souvent aucun symptôme au début.',
      'Une toux qui dure, du sang dans les crachats, un essoufflement, une perte de poids.',
      'Des métastases (os, cerveau, foie). Les tumeurs EGFR ou ALK répondent souvent à des traitements ciblés.',
    ],
    courbes: ['cellules tumorales', 'poumon sain'],
    jauges: [j('Taille de la tumeur', ['aucune', 'petite', 'grosse', 'grosse'], [0.02, 0.2, 0.7, 0.85]), j('Étendue', ['aucune', 'locale', 'voisinage', 'à distance'], [0.02, 0.2, 0.5, 0.95])],
    cellule: [
      'L’épithélium des bronches se renouvelle sous contrôle.',
      'Une cellule gagne un moteur de croissance : mutation d’EGFR, de KRAS, ou fusion EML4-ALK.',
      'La tumeur grossit et envahit le tissu voisin.',
      'Des cellules partent par les vaisseaux.',
    ],
    acteurs: [['#B4472F', 'cellules tumorales'], ['#E9C7B2', 'épithélium sain'], ['#E3B53E', 'EGFR, ALK'], ['#C0392B', 'vaisseaux']],
    tissu: 'l’épithélium des bronches',
  },
  /* ------------------------------------------------ intestin */
  'intestin/0': {
    vecu: [
      'Une digestion normale.',
      'Rien encore, ou des troubles vagues.',
      'Poussées de diarrhée, douleurs du ventre, fatigue, amaigrissement.',
      'Des complications : rétrécissements, fistules. La maladie alterne poussées et rémissions.',
    ],
    courbes: ['inflammation', 'paroi saine'],
    jauges: [j('Inflammation', ['aucune', 'légère', 'forte', 'profonde'], [0.02, 0.25, 0.7, 0.95]), j('Poussées', ['aucune', 'rares', 'fréquentes', 'fréquentes'], [0.02, 0.2, 0.7, 0.8], 1)],
    cellule: [
      'L’épithélium et le mucus tiennent les bactéries de l’intestin à distance.',
      'Des variants de NOD2 modifient la reconnaissance des bactéries ; la barrière se fragilise.',
      'Les bactéries passent, les cellules immunitaires affluent : inflammation, ulcères.',
      'Des granulomes se forment ; l’inflammation touche toute l’épaisseur de la paroi, par segments.',
    ],
    acteurs: [['#E9C7B2', 'épithélium'], ['#2F9E5A', 'bactéries'], ['#6A4C93', 'cellules immunitaires'], ['#E3B53E', 'NOD2']],
    tissu: 'la paroi de l’intestin',
  },
  'intestin/1': {
    vecu: [
      'Une digestion normale.',
      'Rien : un petit polype ne se sent pas. Le dépistage le trouve.',
      'Toujours souvent rien ; parfois du sang dans les selles.',
      'Troubles du transit, sang, fatigue (anémie). Pris tôt, il guérit très souvent.',
    ],
    courbes: ['mutations accumulées', 'paroi saine'],
    jauges: [j('Lésion', ['aucune', 'petit polype', 'gros polype', 'cancer'], [0.02, 0.2, 0.5, 0.95]), j('Symptômes', ['aucun', 'aucun', 'parfois', 'oui'], [0.02, 0.02, 0.3, 0.8], 1)],
    cellule: [
      'Dans chaque crypte, des cellules souches se renouvellent sous contrôle de la voie WNT.',
      'APC perdu : la crypte prolifère, un petit polype (adénome) apparaît.',
      'KRAS activé : le polype grossit.',
      'TP53 perdu : la tumeur franchit la paroi et devient un cancer, qui peut essaimer.',
    ],
    acteurs: [['#B4472F', 'cellules tumorales'], ['#E9C7B2', 'cryptes saines'], ['#E3B53E', 'APC, KRAS, TP53'], ['#C0392B', 'vaisseaux']],
    tissu: 'les cryptes du côlon',
  },
  /* ------------------------------------------------ estomac */
  'estomac/0': {
    vecu: [
      'Une digestion normale.',
      'Souvent rien : beaucoup de personnes portent la bactérie sans le savoir.',
      'Brûlures ou douleurs d’estomac, surtout à jeun.',
      'Un ulcère : douleurs, parfois un saignement. Un traitement contre la bactérie le fait cicatriser et réduit les récidives.',
    ],
    courbes: ['bactéries et inflammation', 'protection'],
    jauges: [j('Couche de mucus', ['intacte', 'intacte', 'amincie', 'percée'], [1, 0.9, 0.5, 0.1], 1), j('Douleur', ['aucune', 'aucune', 'gêne', 'forte'], [0.02, 0.05, 0.45, 0.85], 1)],
    cellule: [
      'Une couche de mucus et de bicarbonate protège l’épithélium de l’acide.',
      'Helicobacter pylori s’installe sous le mucus ; son uréase neutralise l’acide autour d’elle.',
      'L’inflammation chronique amincit la protection (gastrite).',
      'L’acide atteint la paroi : un cratère se creuse.',
    ],
    acteurs: [['#E3D9A6', 'mucus'], ['#8A6A50', 'H. pylori'], ['#6A4C93', 'cellules immunitaires'], ['#C0392B', 'acide']],
    tissu: 'la muqueuse de l’estomac',
  },
  'estomac/1': {
    vecu: [
      'Une digestion normale.',
      'Rien : les premiers foyers sont microscopiques.',
      'Des signes tardifs et vagues : manque d’appétit, perte de poids.',
      'L’estomac devient rigide. Chez les porteurs de la mutation, une surveillance ou une chirurgie préventive est discutée.',
    ],
    courbes: ['cellules dispersées', 'souplesse de la paroi'],
    jauges: [j('Masse visible', ['aucune', 'aucune', 'aucune', 'paroi épaissie'], [0.02, 0.02, 0.05, 0.7], 2, 'les cellules s’égaillent sans faire de masse'), j('Souplesse', ['normale', 'normale', 'réduite', 'rigide'], [1, 0.95, 0.6, 0.15], 1)],
    cellule: [
      'L’E-cadhérine (gène CDH1) colle les cellules de l’épithélium entre elles.',
      'Une mutation héréditaire de CDH1, puis une seconde altération : de petits foyers de cellules isolées apparaissent.',
      'Sans colle, les cellules s’égaillent une à une dans la paroi.',
      'La paroi s’épaissit et se rigidifie.',
    ],
    acteurs: [['#B4472F', 'cellules isolées'], ['#E9C7B2', 'épithélium'], ['#E3B53E', 'E-cadhérine'], ['#E9E1D3', 'fibrose']],
    tissu: 'la muqueuse de l’estomac',
  },
  /* ------------------------------------------------ rein */
  'rein/0': {
    vecu: ['Rien pendant l’enfance.', 'Vers 30 ans : parfois de l’hypertension, des douleurs du flanc, du sang dans les urines.', 'Les reins, énormes, ne filtrent plus assez : dialyse ou greffe, souvent vers 50-60 ans.'],
    courbes: ['volume des kystes', 'filtration'],
    jauges: [j('Taille des reins', ['normale', 'augmentée', 'très augmentée'], [0.3, 0.6, 0.95], 0), j('Filtration', ['normale', 'souvent normale', 'insuffisante'], [1, 0.85, 0.2], 1)],
    cellule: [
      'Les cellules des tubules contrôlent leur forme grâce aux polycystines (PKD1, PKD2) de leur cil primaire.',
      'Les cellules tubulaires prolifèrent et sécrètent du liquide : des kystes se forment et grossissent.',
      'Des milliers de kystes écrasent le tissu sain.',
    ],
    acteurs: [['#E9C7B2', 'tubules'], ['#BFD9E8', 'kystes'], ['#E3B53E', 'PKD1, PKD2'], ['#E9E1D3', 'fibrose']],
    tissu: 'les tubules du rein',
  },
  'rein/1': {
    vecu: [
      'Un diabète mal équilibré, sans symptôme rénal.',
      'Toujours rien de ressenti ; on trouve un peu d’albumine dans les urines.',
      'Plus d’albumine, une tension qui monte ; la filtration commence à baisser.',
      'Insuffisance rénale, parfois jusqu’à la dialyse. Contrôler glycémie et tension ralentit l’évolution.',
    ],
    courbes: ['lésions du glomérule', 'filtration'],
    jauges: [j('Albumine dans l’urine', ['aucune', 'un peu', 'beaucoup', 'beaucoup'], [0.02, 0.3, 0.7, 0.85]), j('Filtration', ['normale', 'augmentée', 'baisse', 'insuffisante'], [0.8, 1, 0.5, 0.15], 1)],
    cellule: [
      'Le glomérule filtre le sang ; les podocytes retiennent les protéines.',
      'L’hyperglycémie chronique fait filtrer davantage (hyperfiltration) : le glomérule grossit.',
      'La matrice s’accumule, des podocytes se perdent : l’albumine fuit dans l’urine.',
      'Le glomérule se sclérose ; la fibrose gagne.',
    ],
    acteurs: [['#E9A9A0', 'glomérule'], ['#6A4C93', 'podocytes'], ['#D46A8C', 'matrice'], ['#E3B53E', 'albumine']],
    tissu: 'un glomérule',
  },
  'rein/2': {
    vecu: [
      'Des reins normaux.',
      'Rien : la tumeur est découverte souvent par hasard, sur une échographie.',
      'Parfois du sang dans les urines, une douleur du flanc, une masse.',
      'Des métastases (poumon, os). Les traitements anti-angiogéniques et l’immunothérapie visent cette tumeur.',
    ],
    courbes: ['cellules tumorales', 'rein sain'],
    jauges: [j('Tumeur', ['aucune', 'microscopique', 'masse', 'masse'], [0.02, 0.1, 0.6, 0.8]), j('Étendue', ['aucune', 'locale', 'locale', 'à distance'], [0.02, 0.1, 0.4, 0.95])],
    cellule: [
      'La protéine VHL fait détruire HIF quand il y a de l’oxygène.',
      'VHL perdu : HIF s’accumule, la cellule se croit en manque d’oxygène.',
      'Elle fabrique des vaisseaux (VEGF) et stocke lipides et glycogène : des cellules claires.',
      'Des cellules partent par les vaisseaux.',
    ],
    acteurs: [['#E8D38A', 'cellules claires'], ['#C0392B', 'vaisseaux'], ['#E3B53E', 'HIF'], ['#E9C7B2', 'tubules sains']],
    tissu: 'le tissu rénal',
  },
  /* ------------------------------------------------ muscle */
  'quadriceps/0': {
    vecu: ['Un garçon qui paraît normal à la naissance.', 'Vers 3 à 7 ans : chutes, difficulté à se relever et à monter les escaliers, mollets gros.', 'La marche se perd ; le cœur et la respiration sont touchés. Les soins ont nettement allongé l’espérance de vie.'],
    courbes: ['fibres détruites', 'force'],
    jauges: [j('Force', ['normale', 'diminuée', 'très diminuée'], [1, 0.55, 0.15], 0), j('Muscle remplacé', ['non', 'un peu', 'beaucoup'], [0.02, 0.35, 0.85], 0, 'par de la graisse et de la fibrose')],
    cellule: [
      'La dystrophine relie l’intérieur de la fibre à sa membrane et la protège pendant la contraction.',
      'Sans dystrophine (gène DMD, sur le chromosome X), la membrane se déchire ; les fibres meurent plus vite qu’elles ne sont réparées.',
      'Graisse et fibrose remplacent le muscle.',
    ],
    acteurs: [['#C9545C', 'fibres musculaires'], ['#E3B53E', 'graisse'], ['#E9E1D3', 'fibrose'], ['#3E7CB1', 'dystrophine']],
    tissu: 'le muscle',
  },
  'quadriceps/1': {
    vecu: ['Une force normale.', 'Une fatigue anormale à l’effort répété : paupières qui tombent, vision double, en fin de journée.', 'Une faiblesse qui s’aggrave au cours de la journée ; parfois la déglutition ou la respiration. Les traitements sont efficaces.'],
    courbes: ['auto-anticorps', 'récepteurs disponibles'],
    jauges: [j('Récepteurs', ['nombreux', 'moins', 'peu'], [1, 0.6, 0.3], 0), j('Fatigabilité', ['normale', 'augmentée', 'forte'], [0.1, 0.55, 0.9], 0)],
    cellule: [
      'À la jonction, le nerf libère l’acétylcholine, que captent les récepteurs du muscle.',
      'Des auto-anticorps se fixent sur les récepteurs et les font disparaître.',
      'Moins de récepteurs : le muscle répond de moins en moins à l’effort répété.',
    ],
    acteurs: [['#3E7CB1', 'auto-anticorps'], ['#E3B53E', 'acétylcholine'], ['#2F9E5A', 'récepteurs'], ['#C9545C', 'muscle']],
    tissu: 'la jonction nerf-muscle',
  },
  /* ------------------------------------------------ moelle osseuse */
  'sternum/0': {
    vecu: ['Un sang normal.', 'Souvent découverte sur une prise de sang : beaucoup de globules blancs ; fatigue, rate grosse.', 'Sans traitement, la maladie s’accélère. Avec les inhibiteurs de BCR-ABL, la plupart des patients vivent presque normalement.'],
    courbes: ['globules blancs', 'sang normal'],
    jauges: [j('Globules blancs', ['normaux', 'très nombreux', 'envahissants'], [0.3, 0.8, 0.95], 0), j('Rate', ['normale', 'grosse', 'très grosse'], [0.3, 0.65, 0.9], 0)],
    cellule: [
      'La moelle fabrique les cellules du sang en proportions réglées.',
      'La translocation 9;22 (chromosome de Philadelphie) crée la fusion BCR-ABL1, une kinase toujours active : la lignée myéloïde prolifère.',
      'Les cellules immatures prennent le dessus.',
    ],
    acteurs: [['#8E6AB8', 'globules blancs'], ['#C0392B', 'globules rouges'], ['#E3B53E', 'BCR-ABL1'], ['#E9C7B2', 'moelle']],
    tissu: 'la moelle et le sang',
  },
  'sternum/1': {
    vecu: ['Porteur d’un seul allèle : aucun symptôme, une protection contre le paludisme.', 'Malade (deux allèles) : anémie, fatigue, infections.', 'Crises douloureuses quand les vaisseaux se bouchent ; risque d’atteinte des poumons, du cerveau. Les traitements et la greffe ont progressé.'],
    courbes: ['globules en faucille', 'oxygène livré'],
    jauges: [j('Anémie', ['aucune', 'présente', 'présente'], [0.02, 0.6, 0.7], 0), j('Douleur', ['aucune', 'par moments', 'crise'], [0.02, 0.35, 0.95], 0)],
    cellule: [
      'Une seule lettre change dans le gène HBB : l’hémoglobine S.',
      'Quand l’oxygène baisse, l’hémoglobine S polymérise : le globule se déforme en faucille et se rigidifie.',
      'Les faucilles bouchent les petits vaisseaux et sont détruites trop vite.',
    ],
    acteurs: [['#C0392B', 'globules rouges'], ['#8E2A2A', 'faucilles'], ['#3E7CB1', 'oxygène'], ['#E3B53E', 'hémoglobine S']],
    tissu: 'le sang dans un capillaire',
  },
  /* ------------------------------------------------ pancréas */
  'pancreas/0': {
    vecu: ['Aucun symptôme.', 'Toujours aucun symptôme : seuls des auto-anticorps dans le sang trahissent l’attaque.', 'La glycémie commence à monter après les repas.', 'Soif, urines abondantes, amaigrissement, fatigue ; sans insuline, risque d’acidocétose. L’insuline à vie remplace celle qui manque.'],
    courbes: ['auto-immunité', 'cellules β restantes'],
    jauges: [j('Glycémie', ['normale', 'normale', 'élevée après repas', 'très élevée'], [0.2, 0.22, 0.6, 0.95], 1), j('Cellules β', ['toutes', 'presque toutes', 'en baisse', 'presque plus'], [0.95, 0.85, 0.45, 0.08], 1)],
    cellule: ['Les cellules β mesurent la glycémie et libèrent l’insuline en conséquence.', 'Le système immunitaire produit des auto-anticorps contre des protéines de la cellule β.', 'Des lymphocytes T reconnaissent ces protéines et tuent les cellules β (insulite).', 'Les cellules α et δ survivent, mais sans β l’îlot ne règle plus le sucre.'],
    acteurs: [['#3E9B5A', 'cellules β'], ['#E07A3F', 'cellules α'], ['#4F7FC0', 'cellules δ'], ['#2D3E8C', 'lymphocytes T']],
    tissu: 'un îlot de Langerhans',
  },
  'pancreas/1': {
    vecu: ['Aucun symptôme.', 'Toujours rien de ressenti : la résistance à l’insuline est silencieuse.', 'Une glycémie à jeun un peu haute à la prise de sang.', 'Un diabète installé : soif, fatigue, et à long terme les yeux, les reins, les nerfs, les artères. Bien contrôlé, on évite l’essentiel.'],
    courbes: ['résistance à l’insuline', 'réserve des cellules β'],
    jauges: [j('Glycémie à jeun', ['normale', 'normale', 'un peu haute', 'élevée'], [0.2, 0.25, 0.55, 0.85], 1), j('Insuline sécrétée', ['normale', 'en hausse', 'très haute', 'en baisse'], [0.4, 0.65, 0.9, 0.35], 2)],
    cellule: ['Les cellules β libèrent l’insuline quand la glycémie monte.', 'Le muscle, le foie et la graisse répondent moins bien à l’insuline.', 'Les cellules β compensent en produisant plus ; l’amyloïde (IAPP) se dépose entre elles.', 'Épuisées, elles diminuent : la sécrétion ne suit plus.'],
    acteurs: [['#3E9B5A', 'cellules β'], ['#E07A3F', 'cellules α'], ['#E6B9C9', 'amyloïde'], ['#2F7B49', 'insuline']],
    tissu: 'un îlot de Langerhans',
  },
  'pancreas/2': {
    vecu: ['Aucun symptôme.', 'Toujours aucun symptôme : la lésion précurseur est microscopique.', 'Des signes tardifs et vagues : douleur dans le dos, amaigrissement, parfois une jaunisse si la tumeur comprime le canal de la bile.', 'Des métastases au foie ou au péritoine. La chirurgie n’est possible que tôt ; c’est un des cancers les plus graves.'],
    courbes: ['cellules tumorales', 'tissu sain'],
    jauges: [j('Taille', ['aucune', 'microscopique', 'masse', 'masse'], [0.02, 0.12, 0.6, 0.8]), j('Étendue', ['aucune', 'locale', 'locale', 'à distance'], [0.02, 0.15, 0.45, 0.95])],
    cellule: ['Les cellules des canaux pancréatiques se renouvellent lentement.', 'KRAS muté envoie sans arrêt le signal de division.', 'CDKN2A, TP53 et SMAD4 tombent à leur tour : plus de frein, plus de contrôle de l’ADN.', 'Les cellules envahissent les nerfs et les vaisseaux et partent à distance.'],
    acteurs: [['#B4472F', 'cellules tumorales'], ['#EBC9B4', 'cellules des canaux'], ['#E3B53E', 'KRAS muté'], ['#C0392B', 'vaisseaux']],
    tissu: 'les canaux du pancréas',
  },
  /* ------------------------------------------------ vaisseaux */
  'vaisseaux/0': {
    vecu: ['Aucun symptôme.', 'Aucun symptôme : les premières stries lipidiques peuvent apparaître tôt dans la vie.', 'Une artère rétrécie peut donner une douleur à l’effort (poitrine, mollets).', 'Si une plaque se rompt : infarctus ou AVC, une urgence. Arrêt du tabac, baisse du LDL et de la tension réduisent le risque.'],
    courbes: ['plaque', 'lumière de l’artère'],
    jauges: [j('Lumière de l’artère', ['ouverte', 'ouverte', 'rétrécie', 'bouchée'], [0.05, 0.12, 0.6, 0.95], 1), j('Inflammation', ['aucune', 'faible', 'présente', 'forte'], [0.02, 0.3, 0.6, 0.9])],
    cellule: ['L’endothélium tapisse la lumière ; les cellules musculaires lisses forment la média.', 'Des LDL traversent l’endothélium et restent piégées dans l’intima, où elles s’oxydent.', 'Les macrophages les avalent et deviennent des cellules spumeuses ; une chape fibreuse se forme.', 'La chape s’amincit et se rompt : plaquettes et fibrine forment un caillot.'],
    acteurs: [['#F2C14E', 'LDL'], ['#F0D27A', 'cellules spumeuses'], ['#B5524A', 'muscle lisse'], ['#6E1616', 'caillot']],
    tissu: 'la paroi d’une artère',
  },
  'vaisseaux/1': {
    vecu: ['Aucun symptôme.', 'Aucun symptôme.', 'Le plus souvent rien : l’anévrisme est découvert par une échographie ou un scanner.', 'Une rupture donne une douleur brutale du ventre ou du dos : urgence vitale. D’où le dépistage et la surveillance.'],
    courbes: ['diamètre de l’aorte', 'solidité de la paroi'],
    jauges: [j('Diamètre', ['normal', 'normal', 'dilaté', 'très dilaté'], [0.2, 0.25, 0.6, 0.92], 1), j('Paroi', ['solide', 'solide', 'amincie', 'fragile'], [0.1, 0.2, 0.6, 0.92], 1)],
    cellule: ['Les lames d’élastine et les cellules musculaires lisses tiennent la pression.', 'Des macrophages s’installent dans la paroi et libèrent des protéases (MMP).', 'Les lames d’élastine se fragmentent, des cellules musculaires lisses meurent.', 'La paroi, amincie, cède peu à peu sous la pression.'],
    acteurs: [['#F3E3A8', 'élastine'], ['#B5524A', 'muscle lisse'], ['#7A5FA8', 'macrophages']],
    tissu: 'la paroi de l’aorte',
  },
  /* ------------------------------------------------ bactéries, champignons */
  'colonie/0': {
    vecu: ['Une infection banale, traitée par un antibiotique courant.', 'Le traitement marche… en partie : la fièvre revient.', 'L’antibiogramme montre une bactérie résistante ; il faut un antibiotique de réserve.', 'Si plus rien n’agit, l’infection devient difficile à soigner. D’où le bon usage des antibiotiques et l’hygiène des mains.'],
    courbes: ['bactéries résistantes', 'bactéries sensibles'],
    jauges: [j('Antibiotique', ['absent', 'présent', 'présent', 'présent'], [0.02, 0.8, 0.8, 0.8], 5), j('Part résistante', ['rare', 'rare', 'majoritaire', 'partout'], [0.05, 0.15, 0.7, 0.95], 1)],
    cellule: ['Le plasmide est une petite boucle d’ADN, en plus du chromosome.', 'Il porte le gène d’une enzyme qui casse l’antibiotique.', 'Seules les porteuses survivent et se divisent.', 'Par conjugaison, le plasmide passe à une voisine, d’une autre espèce parfois.'],
    acteurs: [['#2FAE5B', 'porteuses du plasmide'], ['#8FA39A', 'E. coli sensibles'], ['#7C5AA6', 'Klebsiella'], ['#E05A47', 'antibiotique']],
    tissu: 'une colonie sur gélose',
  },
  'colonie/1': {
    vecu: ['Aucun symptôme.', 'Brûlures en urinant, envies fréquentes.', 'Les symptômes s’installent ; sans traitement, l’infection peut monter vers le rein (fièvre, douleur du dos).', 'L’antibiotique guérit le plus souvent ; les récidives sont fréquentes.'],
    courbes: ['bactéries dans la vessie', 'urothélium intact'],
    jauges: [j('Bactéries', ['aucune', 'en surface', 'dans les cellules', 'en baisse'], [0.02, 0.4, 0.8, 0.45], 0), j('Inflammation', ['aucune', 'faible', 'forte', 'forte'], [0.02, 0.3, 0.75, 0.85])],
    cellule: ['Les cellules en ombrelle rendent la vessie étanche.', 'L’adhésine FimH, au bout des fimbriae, se fixe à leur surface.', 'La bactérie entre et forme une communauté à l’intérieur de la cellule.', 'Les cellules infectées se détachent et partent avec l’urine ; les neutrophiles arrivent.'],
    acteurs: [['#6E8C5A', 'E. coli'], ['#EFCFC2', 'cellules en ombrelle'], ['#F2E6F2', 'neutrophiles']],
    tissu: 'la paroi de la vessie',
  },
  'biofilm/0': {
    vecu: ['Un cathéter posé, sans souci.', 'Toujours rien : les premières bactéries s’installent.', 'Fièvre ; l’antibiotique fait baisser mais ne guérit pas.', 'L’infection revient sans cesse tant que le dispositif reste en place.'],
    courbes: ['biofilm', 'efficacité de l’antibiotique'],
    jauges: [j('Biofilm', ['aucun', 'fin', 'épais', 'épais'], [0.02, 0.3, 0.8, 0.9]), j('Antibiotique', ['absent', 'absent', 'présent', 'présent'], [0.02, 0.02, 0.8, 0.8], 5)],
    cellule: ['Les protéines de l’hôte se déposent sur le plastique.', 'Les bactéries s’y fixent et sécrètent leur matrice.', 'La matrice ralentit l’antibiotique ; des cellules dormantes y survivent.', 'Des grappes se détachent et ensemencent le sang.'],
    acteurs: [['#4E8C5A', 'bactéries'], ['#9CC79A', 'matrice'], ['#F2C14E', 'persistantes'], ['#E05A47', 'antibiotique']],
    tissu: 'la surface d’un cathéter',
  },
  'levure/0': {
    vecu: ['Aucun symptôme : Candida vit là sans gêner.', 'Des démangeaisons, des plaques blanches qui se détachent.', 'Brûlures, muqueuse rouge et douloureuse.', 'Le traitement antifongique guérit ; chez une personne très immunodéprimée, l’infection peut passer dans le sang.'],
    courbes: ['filaments', 'épithélium intact'],
    jauges: [j('Forme', ['levure', 'filaments', 'filaments', 'filaments'], [0.1, 0.5, 0.8, 0.8], 0), j('Dégâts', ['aucun', 'faibles', 'nets', 'nets'], [0.02, 0.3, 0.7, 0.75])],
    cellule: ['La levure se divise par bourgeonnement à la surface.', 'Elle passe en hyphe : un long filament.', 'À la pointe, elle sécrète la candidalysine (gène ECE1), qui perce les membranes.', 'Les cellules lésées donnent l’alarme ; les neutrophiles accourent.'],
    acteurs: [['#F5F0D8', 'Candida albicans'], ['#D9534F', 'candidalysine'], ['#EFD3C4', 'cellules épithéliales'], ['#F2E6F2', 'neutrophiles']],
    tissu: 'un épithélium de muqueuse',
  },
  'mycelium/0': {
    vecu: ['Rien : chacun respire ces spores tous les jours.', 'Toujours rien : l’immunité les élimine.', 'Chez une personne très immunodéprimée : fièvre, toux, douleur thoracique.', 'L’infection peut gagner d’autres organes ; les antifongiques et le retour de l’immunité décident de l’issue.'],
    courbes: ['filaments', 'défenses'],
    jauges: [j('Défenses', ['normales', 'normales', 'effondrées', 'effondrées'], [0.85, 0.85, 0.15, 0.1], 1), j('Invasion', ['aucune', 'aucune', 'alvéoles', 'vaisseaux'], [0.02, 0.05, 0.55, 0.95], 1)],
    cellule: ['Les conidies, 2 à 3 µm, descendent jusqu’aux alvéoles.', 'Les macrophages alvéolaires les avalent et les détruisent.', 'Sans défenses, elles germent en hyphes ramifiés.', 'Les hyphes traversent la paroi et entrent dans les capillaires.'],
    acteurs: [['#7E8F5A', 'conidies'], ['#8FA36A', 'hyphes'], ['#E9DCC8', 'macrophages'], ['#C0392B', 'capillaire']],
    tissu: 'des alvéoles pulmonaires',
  },
  'carpophore/0': {
    vecu: ['Un plat de champignons cueillis.', 'Plusieurs heures sans rien, puis vomissements et diarrhée.', 'Une accalmie trompeuse ; les enzymes du foie montent.', 'Insuffisance du foie : urgence, parfois greffe. Au moindre doute, appeler le centre antipoison.'],
    courbes: ['toxine dans le foie', 'hépatocytes vivants'],
    jauges: [j('Foie', ['normal', 'normal', 'atteint', 'défaillant'], [0.05, 0.1, 0.6, 0.95], 1), j('Symptômes', ['aucun', 'digestifs', 'accalmie', 'graves'], [0.02, 0.6, 0.35, 0.95], 0)],
    cellule: ['L’hépatocyte transcrit sans cesse ses gènes en ARN messager.', 'L’α-amanitine entre dans l’hépatocyte.', 'Elle se fixe à l’ARN polymérase II et bloque la transcription.', 'Sans nouvelles protéines, la cellule meurt ; la nécrose s’étend.'],
    acteurs: [['#E58A1F', 'α-amanitine'], ['#C98B6B', 'hépatocytes'], ['#5B3F7E', 'noyaux'], ['#3E5C9A', 'veine centrale']],
    tissu: 'un lobule du foie',
  },
}

/* ---------------------------------------------------------------- courbes */

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

function Courbes({ noms, s }: { noms: [string, string]; s: number }) {
  const W = 270, H = 70
  const X = (x: number) => 4 + (x / 4) * (W - 8)
  const Y = (y: number) => H - 4 - y * (H - 14)
  const f = [(x: number) => 0.04 + 0.9 * lisse(0.4, 3.8, x), (x: number) => 0.95 - 0.8 * lisse(1.4, 4, x)]
  const c = ['#B8431F', '#2F6B3A']
  const chemin = (g: (x: number) => number) => { let d = ''; for (let k = 0; k <= 100; k++) { const x = (k / 100) * 4; d += `${k ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(g(x)).toFixed(1)}` } return d }
  return (
    <svg width={W} height={H + 14} role="img" aria-label="Évolution de la maladie">
      <line x1={4} x2={W - 4} y1={H - 4} y2={H - 4} stroke="rgba(21,26,26,0.15)" />
      {noms.map((n, i) => <path key={n} d={chemin(f[i])} fill="none" stroke={c[i]} strokeWidth={1.6} />)}
      <line x1={X(s)} x2={X(s)} y1={2} y2={H - 4} stroke="#1B1F1D" strokeDasharray="2 3" />
      {noms.map((n, i) => <g key={n} transform={`translate(${4 + i * 135}, ${H + 9})`}><rect width={9} height={2} y={-3} fill={c[i]} /><text x={12} y={0} fontSize={9.5} fill="#4A524D">{n}</text></g>)}
    </svg>
  )
}

/** Les tissus refaits pour leur organe ; les autres gardent la scène générique. */
function tissuPropre(cle: string, v: Pilote, on: Record<string, boolean>) {
  switch (cle) {
    case 'peau/0': return <TissuPeau v={v} variante="melanome" />
    case 'peau/1': return <TissuPeau v={v} variante="psoriasis" />
    case 'peau/2': return <TissuPeau v={v} variante="basal" />
    case 'intestin/0': return <TissuColon v={v} variante="crohn" />
    case 'intestin/1': return <TissuColon v={v} variante="colorectal" />
    case 'estomac/0': return <TissuEstomac v={v} variante="ulcere" on={on} />
    case 'estomac/1': return <TissuEstomac v={v} variante="diffus" on={on} />
    case 'poumon/0': return <TissuBronche v={v} variante="muco" on={on} />
    case 'poumon/2': return <TissuBronche v={v} variante="cancer" on={on} />
    case 'rein/2': return <TissuReinClair v={v} />
    default: return tissuMicrobe(cle, v)
  }
}

export function Generique4({ cle, organe, g, etape, s, v, on }: { cle: string; organe: Organ; g: ReglageGenerique; etape: number; s: number; v: Pilote; on: Record<string, boolean> }) {
  const P = PROFILS_GENERIQUES[cle]
  const compact = useCompact()
  const n = P.vecu.length
  const k = Math.max(0, Math.min(n - 1, etape))
  const organe3d = organeMalade(cle, { v, s, on }), tissu3d = tissuMalade(cle, { v, s, on })
  return (
    <div className="flex h-full w-full flex-col gap-2 max-[1023px]:h-auto">
      <Bande n="1" titre="Le corps : ce que vit la personne" className="flex-none">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="w-[240px] flex-none text-[13px] font-medium leading-snug text-ink">{P.vecu[k]}</p>
          <Courbes noms={P.courbes} s={s} />
          {P.jauges.map((J) => {
            const i = Math.min(J.niveaux.length - 1, k)
            return <Jauge key={J.nom} nom={J.nom} val={J.niveaux[i]} k={J.valeurs[i]} couleur={J.mauvais(i) ? '#B8431F' : '#2F6B3A'} note={J.note} />
          })}
        </div>
      </Bande>
      <div className="flex min-h-0 flex-1 gap-2 max-[1023px]:flex-col">
        <Bande n="2" titre={<><span>{'L’organe'}</span>{' · '}<span>{cle === 'carpophore/0' ? 'le foie, atteint par le champignon' : organe.name}</span></>} className="flex-1 max-[1023px]:h-[320px] max-[1023px]:flex-none">
          {organe3d ? <div className="relative h-full w-full">{organe3d}</div> : (
            <Stage3D className="h-full w-full" shadows={false} fit={false} camera={compact ? [0, 0.3, 6.2] : [0, 0.3, 4.4]} maxDistance={30}>
              <Amorce /><OrganeLese organe={organe} v={v} couleur={g.lesion} taille={g.taille ?? (() => 1)} macro={g.macro} />
            </Stage3D>
          )}
        </Bande>
        <Bande n="3" titre={<><span>{'Le tissu'}</span>{' · '}<span>{P.tissu}</span></>} className="flex-1 max-[1023px]:h-[320px] max-[1023px]:flex-none">
          {tissu3d ? <div className="relative h-full w-full">{tissu3d}</div> : (
            <Stage3D className="h-full w-full" shadows={false} fit={false} camera={compact ? [0, 0.4, 7.8] : [0, 0.4, 6.0]} maxDistance={30}>
              <Amorce /><group rotation={[0.25, -0.35, 0]}>{tissuPropre(cle, v, on) ?? <TissuPatho v={v} mode={g.mode} variante={g.variante} on={on} lesion={g.lesion} />}</group>
            </Stage3D>
          )}
        </Bande>
      </div>
      <Bande n="4" titre="La cellule : le mécanisme" className="flex-none">
        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] leading-snug text-ink">{P.cellule[Math.min(P.cellule.length - 1, k)]}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-muted">
            {P.acteurs.map(([c, nom]) => <span key={nom}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: c }} />{nom}</span>)}
          </div>
        </div>
      </Bande>
    </div>
  )
}
