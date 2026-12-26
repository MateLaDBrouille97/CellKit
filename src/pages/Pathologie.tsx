import { Illustre } from '@/components/d2/Illustre'
import { useRetiens } from '@/lib/chemin'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Go, V3Frame, V3Header, V3Vitesse, Fleche } from '@/components/V3Shell'
import { BandeauRecit, BlocRail, Fond, Rail, Repere, Scene } from '@/components/Gabarit'
import { REPERE_ORGANE } from '@/lib/recit'
import { DUREES, facteurVitesse, useVitesse } from '@/lib/vitesse'
import { Stage3D } from '@/components/Stage3D'
import { Foie3D, type ModeFoie } from '@/components/patho/Foie3D'
import { Masculin3D, TubeSeminifere } from '@/components/repro/Masculin3D'
import { PathoScene } from '@/components/patho/PathoScene'
import { PathoSvg } from '@/components/patho/PathoSvg'
import { Arythmie3D } from '@/components/patho/Arythmie3D'
import { Infarctus4, lireTemps, minutesDe } from '@/components/patho/Infarctus4'
import { Coeliaque4 } from '@/components/patho/Coeliaque4'
import { Feminin4 } from '@/components/patho/Feminin4'
import { Masculin4, type SceneMasculine } from '@/components/patho/Masculin4'
import { Vegetal4, type VarianteVegetale } from '@/components/patho/Vegetal4'
import { Generique4, PROFILS_GENERIQUES } from '@/components/patho/Generique4'
import type { VarianteFeminin } from '@/components/patho/Feminin3D'
import { Sep3D } from '@/components/patho/Sep3D'
import { REGLAGES_GENERIQUES, type ReglageGenerique } from '@/components/patho/reglagesGeneriques'
import { useGo } from '@/lib/transition'
import { organOf, route, tissuesOf } from '@/lib/descent'
import { GESTES, PATHOLOGIES } from '@/lib/planches'
import { ATELIERS_DE_LA_PATHOLOGIE } from '@/lib/ateliers'

/**
 * Une pathologie, à l'échelle de l'organe puis de la cellule, avec ses gènes.
 * On y arrive depuis l'onglet Pathologies d'un organe.
 */

interface Facteur { id: string; label: string; poids: number }
interface Reglage {
  scene: ModeFoie | 'azf' | 'klinefelter' | 'tumeur' | 'prostate' | 'gen' | 'sep' | 'arythmie' | 'infarctus' | 'coeliaque'
  nom: string; min: number; max: number; depart: number; reperes: string[]
  lit: (v: number) => string
  /** Le stade (0 à 4) que montre la scène, d'après la valeur du curseur et les interrupteurs. */
  stade: (v: number, on: Record<string, boolean>) => number
  facteurs: Facteur[]
  phrase: (stade: number, on: Record<string, boolean>) => string
  avertissement?: string
  sources: { titre: string; doi: string }[]
}

const STADES = ['Sain', 'Stéatose (MASLD)', 'Inflammation (MASH)', 'Fibrose', 'Cirrhose']

const REGLAGES: Record<string, Reglage> = {
  'cerveau/3': {
    scene: 'sep', nom: 'Évolution', min: 0, max: 3, depart: 0, reperes: ['sain', 'première poussée', 'rémission', 'forme progressive'],
    lit: (v) => ['sain', 'première poussée', 'rémission', 'forme progressive'][Math.min(3, Math.round(v))], stade: (v) => v,
    facteurs: [],
    phrase: (s) => s < 0.5 ? 'Cerveau sain : la myéline isole les axones, l’influx saute d’un nœud de Ranvier au suivant.'
      : s < 1.5 ? 'Première poussée : des lymphocytes franchissent la barrière hémato-encéphalique et, avec les macrophages, détruisent la myéline. Une plaque apparaît, souvent autour des ventricules. L’influx ralentit ou se bloque : selon l’endroit, la vision, la sensibilité ou la marche sont touchées.'
      : s < 2.5 ? 'Rémission : l’inflammation retombe, des oligodendrocytes refont une myéline plus fine, les symptômes reculent. Mais de nouvelles plaques apparaissent ailleurs, parfois sans symptôme.'
      : 'Forme progressive : les axones eux-mêmes meurent, le cerveau s’atrophie et le handicap s’accumule, même sans nouvelle poussée.',
    avertissement: 'Modèle illustratif : la maladie évolue très différemment d’une personne à l’autre, et les traitements actuels réduisent nettement les poussées.',
    sources: [
      { titre: 'Reich, Lucchinetti & Calabresi 2018 : sclérose en plaques, inflammation, démyélinisation et neurodégénérescence', doi: '10.1056/NEJMra1401483' },
      { titre: 'Nave & Werner 2014 : la myéline, conduction saltatoire et soutien des axones', doi: '10.1146/annurev-cellbio-100913-013101' },
    ],
  },
  'intestin/2': {
    scene: 'coeliaque', nom: 'Exposition au gluten', min: 0, max: 3, depart: 0,
    reperes: ['sain', 'gluten', 'atrophie partielle', 'atrophie totale'],
    lit: (v) => ['sain', 'gluten', 'atrophie partielle', 'atrophie totale'][Math.min(3, Math.round(v))],
    stade: (v) => v,
    facteurs: [{ id: 'regime', label: 'Régime sans gluten', poids: 0 }],
    phrase: (s, on) => {
      if (on.regime) return 'Sans gluten, la réaction s’éteint : les anticorps disparaissent en quelques mois et les villosités repoussent. Le régime est à vie.'
      if (s < 0.5) return 'De hautes villosités multiplient la surface d’absorption de l’intestin grêle.'
      if (s < 1.5) return 'Chez les porteurs de HLA-DQ2 ou DQ8, des fragments du gluten passent l’épithélium et activent des lymphocytes T.'
      if (s < 2.5) return 'L’inflammation raccourcit les villosités et allonge les cryptes, surtout dans le duodénum et le jéjunum.'
      return 'Les villosités ont presque disparu : l’intestin absorbe mal le fer, les graisses, les vitamines.'
    },
    sources: [
      { titre: 'Sollid et al. 1989 : la maladie cœliaque associée à un hétérodimère HLA-DQ (DQ2)', doi: '10.1084/jem.169.1.345' },
      { titre: 'Molberg et al. 1998 : la transglutaminase modifie les peptides du gluten reconnus par les lymphocytes T', doi: '10.1038/nm0698-713' },
      { titre: 'Dieterich et al. 1997 : la transglutaminase tissulaire, cible des anticorps de la maladie cœliaque', doi: '10.1038/nm0797-797' },
      { titre: 'Lindfors et al. 2019 : revue, diagnostic et régime sans gluten', doi: '10.1038/s41572-018-0054-z' },
    ],
  },
  'coeur/0': {
    scene: 'infarctus', nom: 'Temps depuis l’occlusion', min: 0, max: 6, depart: 0,
    reperes: ['avant', 'occlusion', '40 min', '3 h', '6 h', '24 h', '3 semaines'],
    lit: lireTemps, stade: (v) => v,
    facteurs: [{ id: 'reperf', label: 'Déboucher l’artère maintenant (angioplastie)', poids: 0 }],
    phrase: (s, on) => {
      const m = minutesDe(s)
      if (on.reperf && m >= 0) return 'L’artère est débouchée : le sang revient. Le muscle déjà mort le reste, mais toute la zone pâle encore vivante est sauvée. Plus on débouche tôt, plus on en sauve.'
      if (m < 0) return 'Les coronaires nourrissent le muscle du cœur. Dans l’une d’elles, une plaque de cholestérol s’est formée au fil des années.'
      if (m < 20) return 'La plaque se rompt et un caillot bouche l’artère. En aval, le muscle n’a plus d’oxygène : il pâlit et se contracte mal, mais il est encore vivant.'
      if (m < 120) return 'Au bout d’une vingtaine de minutes, les premières cellules meurent, d’abord près de l’endocarde, la couche la plus éloignée des artères.'
      if (m < 300) return 'Le front de mort avance vers l’épicarde, heure après heure. La zone encore pâle peut toujours être sauvée si l’on débouche l’artère.'
      if (m < 1000) return 'Après six heures, la plus grande partie de la zone est morte. La troponine monte dans le sang.'
      if (m < 10000) return 'Un jour plus tard, presque toute la zone est morte. Des globules blancs arrivent et nettoient les cellules mortes.'
      return 'En quelques semaines, une cicatrice de collagène remplace le muscle. Elle tient la paroi mais ne se contracte pas : le cœur pompe moins bien.'
    },
    avertissement: 'Douleur dans la poitrine qui dure : appelle les secours (911 au Canada, 15 en France, 112 en Europe). Chaque minute compte.',
    sources: [
      { titre: 'Reimer & Jennings 1977 : le front d’onde de la mort cellulaire, de l’endocarde vers l’épicarde', doi: '10.1161/01.cir.56.5.786' },
      { titre: 'Thygesen et al. 2018 : quatrième définition universelle de l’infarctus (troponine)', doi: '10.1016/j.jacc.2018.08.1038' },
      { titre: 'Frangogiannis 2014 : inflammation, réparation et cicatrice après l’infarctus', doi: '10.1038/nrcardio.2014.28' },
      { titre: 'Cohen et al. 2006 : variants de PCSK9, LDL-cholestérol plus bas et moins de maladie coronaire', doi: '10.1056/NEJMoa054013' },
    ],
  },
  'coeur/3': {
    scene: 'arythmie', nom: 'Évolution', min: 0, max: 3, depart: 0, reperes: ['rythme normal', 'cicatrice', 'tachycardie', 'fibrillation'],
    lit: (v) => ['rythme normal', 'cicatrice d’infarctus', 'tachycardie ventriculaire', 'fibrillation ventriculaire'][Math.min(3, Math.round(v))], stade: (v) => v,
    facteurs: [{ id: 'choc', label: 'Choc de défibrillation', poids: 0 }],
    phrase: (s, on) => on.choc && s >= 2.5 ? 'Le choc électrique dépolarise toutes les cellules en même temps : les petites ondes s’éteignent et le nœud sinusal peut reprendre la main.'
      : s < 0.5 ? 'Rythme normal : l’onde part du nœud sinusal et traverse les ventricules d’un bloc, de cellule en cellule.'
      : s < 1.5 ? 'Après un infarctus, une cicatrice remplace le muscle mort. Elle ne conduit pas l’électricité, et autour d’elle les jonctions communicantes sont mal réparties : l’onde ralentit par endroits.'
      : s < 2.5 ? 'Tachycardie ventriculaire : l’onde contourne la cicatrice et revient sur un tissu déjà réexcitable. Elle tourne en boucle (réentrée) : les ventricules battent très vite et se remplissent mal.'
      : 'Fibrillation ventriculaire : l’onde éclate en dizaines de petites ondes désordonnées. Les ventricules tremblent sans pomper : c’est un arrêt cardiaque.',
    avertissement: 'Une fibrillation ventriculaire est un arrêt cardiaque : appeler les secours, masser le cœur et utiliser un défibrillateur le plus vite possible.',
    sources: [
      { titre: 'Nagpal et al. 2024 : mécanismes des arythmies (réentrée, automaticité, activité déclenchée)', doi: '10.7759/cureus.66549' },
      { titre: 'Nogami et al. 2023 : le réseau de Purkinje dans le déclenchement et l’entretien de la fibrillation ventriculaire', doi: '10.1016/j.jacep.2023.05.040' },
      { titre: 'Adesse et al. 2011 : les jonctions communicantes coordonnent la propagation de l’onde', doi: '10.1016/B978-0-12-385895-5.00003-7' },
    ],
  },
  'gonades/5': {
    scene: 'azf', nom: 'Région du Y délétée', min: 0, max: 3, depart: 0, reperes: ['aucune', 'AZFc', 'AZFb', 'AZFa'],
    lit: (v) => ['aucune', 'AZFc', 'AZFb', 'AZFa'][Math.round(v)], stade: (v) => v,
    facteurs: [],
    phrase: (s) => s < 0.5 ? 'Tube séminifère sain : la lignée va de la spermatogonie, contre la paroi, jusqu’aux spermatozoïdes dans la lumière.'
      : s < 1.5 ? 'Microdélétion AZFc, la plus fréquente : la spermatogenèse va loin mais produit peu de spermatozoïdes, parfois aucun (repère de manuel).'
      : s < 2.5 ? 'Microdélétion AZFb : la lignée s’arrête au stade de spermatocyte ; aucun spermatozoïde (repère de manuel).'
      : 'Microdélétion AZFa : plus aucune cellule germinale ; le tube ne contient que des cellules de Sertoli (repère de manuel).',
    sources: [{ titre: 'Vogt et al. 1996 : trois régions AZF sur le Y, chacune active à une phase différente de la spermatogenèse', doi: '10.1093/hmg/5.7.933' }],
  },
  'gonades/6': {
    scene: 'klinefelter', nom: 'Âge', min: 0, max: 30, depart: 0, reperes: ['naissance', 'puberté', '30 ans'],
    lit: (a) => `${Math.round(a)} ans`, stade: (a) => a < 11 ? 0.3 : Math.min(3, (a - 11) / 4),
    facteurs: [],
    phrase: (s) => s < 1 ? 'Caryotype 47,XXY : un chromosome X en plus. Dans l’enfance, peu de signes.'
      : s < 2.5 ? 'À la puberté, les tubes séminifères se fibrosent et perdent leurs cellules germinales ; les testicules restent petits et fermes.'
      : 'À l’âge adulte, les tubes sont fibrosés ; la production de spermatozoïdes est très réduite ou absente, la testostérone souvent basse.',
    sources: [],
  },
  'gonades/7': {
    scene: 'tumeur', nom: 'Mois', min: 0, max: 12, depart: 0, reperes: ['0', '6', '12 mois'],
    lit: (m) => `${Math.round(m)} mois`, stade: (m) => Math.min(4, m / 3),
    facteurs: [],
    phrase: (s) => s < 1 ? 'Des cellules germinales restées immatures, nées pendant la vie fœtale, persistent dans les tubes.'
      : s < 3 ? 'Elles prolifèrent : une masse dure apparaît dans le testicule, souvent sans douleur. L’autopalpation la fait découvrir tôt.'
      : 'La masse grossit. Ces cancers, fréquents chez l’homme jeune, se soignent très bien quand ils sont pris tôt.',
    sources: [],
  },
  'gonades/8': {
    scene: 'prostate', nom: 'Années', min: 0, max: 20, depart: 0, reperes: ['0', '10', '20 ans'],
    lit: (a) => `${Math.round(a)} ans`, stade: (a) => Math.min(4, a / 5),
    facteurs: [],
    phrase: (s) => s < 1 ? 'Dans une glande saine, la croissance des cellules dépend des androgènes.'
      : s < 3 ? 'Un nodule se forme : dans une grande partie des cancers, une fusion entre le gène TMPRSS2, contrôlé par les androgènes, et un gène ERG ou ETV1 fait proliférer les cellules.'
      : 'Le nodule grossit ; il évolue le plus souvent lentement. Bloquer le signal des androgènes est l’un des traitements.',
    sources: [{ titre: 'Tomlins et al. 2005 : fusion récurrente de TMPRSS2 avec ERG ou ETV1 dans le cancer de la prostate', doi: '10.1126/science.1117679' }],
  },
  'foie/0': {
    scene: 'steatose', nom: 'Années', min: 0, max: 30, depart: 0, reperes: ['0', '10', '20', '30 ans'],
    lit: (a) => `${Math.round(a)} ans`,
    facteurs: [
      { id: 'metabo', label: 'Surpoids, diabète de type 2', poids: 0.07 },
      { id: 'alcool', label: 'Alcool', poids: 0.06 },
      { id: 'pnpla3', label: 'Variant PNPLA3 I148M', poids: 0.04 },
    ],
    stade: (a, on) => {
      const vitesse = (on.metabo ? 0.07 : 0) + (on.alcool ? 0.06 : 0) + (on.pnpla3 ? 0.04 : 0)
      return Math.min(4, a * vitesse)
    },
    phrase: (s, on) => {
      if (!on.metabo && !on.alcool && !on.pnpla3) return 'Sans facteur de risque, le foie reste sain sur ce modèle. Allume un facteur pour voir la maladie avancer.'
      if (s < 0.15) return 'Foie sain : des hépatocytes en travées autour des capillaires, presque sans gouttelettes de graisse.'
      if (s < 1) return 'La graisse commence à s’accumuler dans les hépatocytes, sans symptôme.'
      if (s < 2) return 'Stéatose : plus de 5 % des hépatocytes sont chargés de graisse ; la grosse gouttelette repousse le noyau. Ce stade peut régresser si les facteurs disparaissent.'
      if (s < 3) return 'Inflammation (stéatohépatite) : des hépatocytes souffrent et meurent, les cellules immunitaires arrivent ; les cellules étoilées s’activent.'
      if (s < 3.7) return 'Fibrose : les cellules étoilées activées fabriquent du collagène, des cloisons se forment entre les lobules.'
      return 'Cirrhose : le foie est découpé en nodules de régénération entourés de fibrose ; il devient dur et fonctionne mal. Le risque de cancer du foie augmente.'
    },
    avertissement: 'Modèle illustratif : la vitesse de progression varie énormément d’une personne à l’autre ; ce curseur ne prédit rien pour un individu.',
    sources: [
      { titre: 'Romeo et al. 2008 : le variant PNPLA3 I148M augmente la graisse du foie', doi: '10.1038/ng.257' },
      { titre: 'Rinella et al. 2023 : nouvelle nomenclature, MASLD et MASH remplacent NAFLD et NASH', doi: '10.1016/j.jhep.2023.06.003' },
    ],
  },
  'foie/1': {
    scene: 'fer', nom: 'Années', min: 0, max: 50, depart: 0, reperes: ['0', '20', '40', '50 ans'],
    lit: (a) => `${Math.round(a)} ans`,
    facteurs: [{ id: 'saignees', label: 'Traitement : saignées régulières', poids: 0 }],
    stade: (a, on) => Math.min(on.saignees ? 0.6 : 4, a / 12.5),
    phrase: (s, on) => on.saignees
      ? 'Les saignées retirent régulièrement du fer : la surcharge ne s’installe pas. Dépisté tôt, ce traitement évite les lésions.'
      : s < 0.15 ? 'Foie sain : l’intestin n’absorbe que le fer dont le corps a besoin (l’hepcidine fait le frein).'
      : s < 1 ? 'Le fer de l’alimentation est absorbé en excès, chaque jour un peu plus que nécessaire.'
      : s < 3 ? 'Le fer s’accumule dans les hépatocytes sous forme de grains bruns (ferritine, hémosidérine).'
      : 'La surcharge abîme le foie (fibrose, puis cirrhose possible) et d’autres organes : pancréas, cœur, articulations.',
    sources: [{ titre: 'Feder et al. 1996 : le gène HFE (alors appelé HLA-H) muté dans l’hémochromatose héréditaire', doi: '10.1038/ng0896-399' }],
  },
  'foie/2': {
    scene: 'paracetamol', nom: 'Dose prise', min: 0, max: 4, depart: 0, reperes: ['aucune', 'dose normale', 'excès', 'surdosage'],
    lit: (d) => d < 0.5 ? 'aucune' : d < 1.6 ? 'dose normale' : d < 2.6 ? 'excès' : 'surdosage',
    facteurs: [{ id: 'nac', label: 'Antidote : N-acétylcystéine, donnée à temps', poids: 0 }],
    stade: (d, on) => (on.nac ? Math.min(d, 2.2) : d),
    phrase: (s, on) => s < 0.5 ? 'Foie sain, sans paracétamol : les hépatocytes ont leur réserve de glutathion pleine.'
      : s < 1.6 ? 'À dose normale, la plus grande partie est inactivée et éliminée ; une petite part devient NAPQI, un métabolite toxique aussitôt neutralisé par le glutathion.'
      : s < 2.6 ? 'En excès, la part transformée en NAPQI augmente et le glutathion de l’hépatocyte s’épuise.'
      : on.nac ? 'La N-acétylcystéine reconstitue le glutathion : donnée tôt, elle évite la nécrose.'
      : 'Sans glutathion, le NAPQI se fixe aux protéines de la mitochondrie : l’hépatocyte meurt. La nécrose part du centre des lobules.',
    avertissement: 'Scène pédagogique sur le mécanisme, pas un guide de dose. En cas de prise excessive, appeler sans attendre de symptômes le centre antipoison ou les urgences (911 au Canada, 15 ou 112 en France).',
    sources: [{ titre: 'Jaeschke et al. 2021 : mécanisme de la toxicité du paracétamol (NAPQI, glutathion, mitochondrie)', doi: '10.1016/j.apsb.2021.09.023' }],
  },
}

/** Scènes de l'appareil masculin : l'organe à gauche, la coupe du tube séminifère à droite. */
function SceneMasculin({ scene, stade, v }: { scene: Reglage['scene']; stade: number; on?: Record<string, boolean>; v: { current: number } }) {
  const tubeJours = { current: 64 }
  const arret = scene === 'azf' ? [5, 3, 1, 0][Math.min(3, Math.round(stade))] : 5
  const fibrose = scene === 'klinefelter' ? Math.min(1, stade / 3) : 0
  void v
  return (
    <group position={[-0.6, 0, 0]}>
      <group position={scene === 'prostate' ? [-0.2, -0.3, 0] : [-2.4, 0.4, 0]} scale={scene === 'prostate' ? 1.6 : 1.15}>
        <Masculin3D petit={scene === 'klinefelter' && stade > 1.5} masse={scene === 'tumeur' ? Math.min(1, stade / 4) : 0}
          nodule={scene === 'prostate' ? Math.min(1, stade / 4) : 0} fibrose={fibrose} />
      </group>
      {scene !== 'prostate' && (
        <group position={[2.4, 0.2, 0]} scale={0.95}>
          <TubeSeminifere v={tubeJours} arret={scene === 'tumeur' ? 1 : arret} fibrose={fibrose} titres={false} />
        </group>
      )}
    </group>
  )
}

export function Pathologie() {
  const { organe = 'foie', n = '0' } = useParams()
  const go = useGo()
  const liste = PATHOLOGIES[organe] ?? []
  const i = Math.min(liste.length - 1, Math.max(0, Number(n) || 0))
  const pa = liste[i]
  // les gonades : on ne mélange pas les pathologies féminines et masculines
  const voisines = liste.map((x, k) => ({ x, k })).filter(({ x }) => !pa?.appareil || x.appareil === pa.appareil)
  const rang = voisines.findIndex(({ k }) => k === i)
  const org = organOf(organe)
  useRetiens({ organe, ...(pa?.appareil ? { appareil: pa.appareil } : {}) })
  const cle = `${organe}/${i}`
  const generique: ReglageGenerique | undefined = REGLAGES_GENERIQUES[cle]
  const reglage = (REGLAGES[cle] ?? (generique ? { ...generique, scene: 'gen' } : undefined)) as Reglage | undefined

  const [val, setVal] = useState(reglage?.depart ?? 0)
  const [on, setOn] = useState<Record<string, boolean>>({})
  // l'infarctus : le moment où l'on a débouché l'artère (le curseur à cet instant)
  const [reperfU, setReperfU] = useState<number | null>(null)
  // à l'arrivée, l'évolution se joue toute seule : du tissu sain à la maladie,
  // avec une pause à chaque repère pour lire ce qui change et pourquoi
  const [joue, setJoue] = useState(false)
  const pause = useRef(0)
  const stadeRef = useRef(0)
  useEffect(() => {
    setOn(reglage?.scene === 'steatose' ? { metabo: true } : {})
    setReperfU(null)
    setVal(reglage?.min ?? 0)
    pause.current = 0
    setJoue(!!reglage)
  }, [cle])
  const stade = reglage ? reglage.stade(val, on) : 0
  useEffect(() => { stadeRef.current = stade }, [stade])
  const reperesVal = reglage ? reglage.reperes.map((_, k) => reglage.min + (reglage.max - reglage.min) * k / Math.max(1, reglage.reperes.length - 1)) : []
  const etape = reglage ? reperesVal.reduce((acc, r, k) => (val >= r - 1e-6 ? k : acc), 0) : 0
  const vitesse = useVitesse()
  useEffect(() => {
    if (!joue || !reglage) return
    // ≈ 22 s du sain au stade avancé en vitesse normale, et 3 s d'arrêt sur chaque repère
    const f = facteurVitesse(vitesse)
    const pas = (reglage.max - reglage.min) / (DUREES.pathologie * f * 20)
    const arret = Math.round(DUREES.pause * f * 20)
    const t = setInterval(() => {
      if (pause.current > 0) { pause.current -= 1; return }
      setVal((x) => {
        const y = Math.min(reglage.max, x + pas)
        if (reperesVal.some((r) => x < r && y >= r)) pause.current = arret
        if (y >= reglage.max) setJoue(false)
        return y
      })
    }, 50)
    return () => clearInterval(t)
  }, [joue, cle, vitesse])

  if (!pa) return null
  const aller = (k: number) => { if (!reglage) return; setJoue(false); pause.current = 0; setVal(reperesVal[k]) }
  const rep = REPERE_ORGANE[organe]
  const bandes = !!generique && !!org && !!PROFILS_GENERIQUES[cle]
  const masculin = !!reglage && ['azf', 'klinefelter', 'tumeur', 'prostate'].includes(reglage.scene as string)
  const scene2D = reglage && (reglage.scene === 'sep' || reglage.scene === 'arythmie')
  return (
    <V3Frame>
      <Fond />
      <Scene libre={reglage?.scene === 'arythmie' || reglage?.scene === 'sep' || reglage?.scene === 'infarctus' || reglage?.scene === 'coeliaque' || generique?.mode === 'feminin' || generique?.mode === 'vegetal' || masculin || bandes}>
        {masculin && reglage ? (
          <Masculin4 scene={reglage.scene as SceneMasculine} x={val} s={stade} etape={etape} min={reglage.min} max={reglage.max} reperes={reglage.reperes} />
        ) : generique && org && PROFILS_GENERIQUES[cle] ? (
          <Generique4 cle={cle} organe={org} g={generique} etape={etape} s={stade} v={stadeRef} on={on} />
        ) : generique?.mode === 'vegetal' ? (
          <Vegetal4 variante={generique.variante as VarianteVegetale} etape={etape} s={stade} on={on} />
        ) : generique?.mode === 'feminin' ? (
          <Feminin4 variante={generique.variante as VarianteFeminin} etape={etape} s={stade} v={stadeRef} />
        ) : reglage?.scene === 'coeliaque' ? (
          <Coeliaque4 s={val} regime={!!on.regime} />
        ) : reglage?.scene === 'infarctus' ? (
          <Infarctus4 u={val} reperfU={on.reperf ? reperfU : null} />
        ) : reglage?.scene === 'sep' ? (
          <Sep3D stade={stade} />
        ) : reglage?.scene === 'arythmie' ? (
          <Arythmie3D stade={stade} choc={!!on.choc} ecg={<Illustre><PathoSvg scene="arythmie" stade={stade} on={on} /></Illustre>} />
        ) : scene2D ? (
          <Illustre><PathoSvg scene={reglage!.scene as 'sep' | 'arythmie'} stade={stade} on={on} /></Illustre>
        ) : reglage ? (
          <Stage3D fit={false} controls background="#FBFAF7" className="h-full w-full" maxDistance={16}>
            {generique && org
              ? <group scale={1.08}><PathoScene organe={org} v={stadeRef} mode={generique.mode} variante={generique.variante} on={on} lesion={generique.lesion} taille={generique.taille} macro={generique.macro} /></group>
              : organe === 'foie'
              ? <group position={[-0.9, 0, 0]} scale={0.85}><Foie3D v={stadeRef} mode={reglage.scene as ModeFoie} /></group>
              : <group><SceneMasculin scene={reglage.scene} stade={stade} on={on} v={stadeRef} /></group>}
          </Stage3D>
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <div className="max-w-[420px] rounded-[3px] border border-dashed border-hairline-strong px-6 py-5 text-center">
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Scène 3D en construction</div>
              <p className="mt-2 text-[13px] leading-snug text-ink-soft">Le texte de cette pathologie est en place ; sa scène 3D arrive dans les prochaines livraisons.</p>
            </div>
          </div>
        )}
        {reglage && reglage.scene !== 'arythmie' && reglage.scene !== 'sep' && reglage.scene !== 'infarctus' && reglage.scene !== 'coeliaque' && generique?.mode !== 'feminin' && generique?.mode !== 'vegetal' && !masculin && !bandes && (
          <div className="pointer-events-none absolute left-2 top-2 rounded-[2px] bg-[rgba(251,250,247,0.9)] px-2 py-1 font-mono text-[11px] text-ink-muted">
            {organe === 'foie' ? 'à gauche sain, à droite malade ; en haut l’organe, en bas l’hépatocyte'
              : generique ? `à gauche l’organe${generique.lesion ? ' et ses lésions' : ''}, à droite le tissu vivant · cellules grossies`
              : organe === 'gonades' ? 'à gauche l’organe, à droite le tube séminifère en coupe'
              : scene2D ? 'à gauche l’organe, à droite le tissu, au même instant' : ''}
          </div>
        )}
      </Scene>

      <V3Header active="Organe" meta={<span className="font-mono text-[12px] text-ink-muted">{org?.name} · <span>pathologie</span> {rang + 1} / {voisines.length}</span>} />

      <Rail fil={['Organisme', org?.name ?? organe, 'Pathologie']} actif={2} titre={pa.nom}
        sources={reglage ? reglage.sources.map((so, k) => <span key={so.doi}>{k > 0 ? ' · ' : ''}<a href={`https://doi.org/${so.doi}`} target="_blank" rel="noreferrer" className="underline">{so.titre}</a></span>) : undefined}>
        <dl className="flex flex-col gap-1.5 text-[13px] leading-snug text-ink-soft">
          <div><dt className="inline font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted">Organe · </dt><dd className="inline">{pa.macro}</dd></div>
          <div><dt className="inline font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted">Cellule · </dt><dd className="inline">{pa.cellule}</dd></div>
          <div><dt className="inline font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted">Gènes · </dt><dd className="inline font-mono text-[12px] text-[#1E6B57]">{pa.genes}</dd></div>
        </dl>
        {rep && <Repere img={rep.img} alt={`Repère : ${org?.name ?? organe}`} texte={rep.texte} />}
        {reglage && reglage.scene === 'steatose' && (
          <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">stade : {STADES[Math.min(4, Math.floor(stade + 0.0001))]}</div>
        )}
        {reglage && reglage.facteurs.length > 0 && (
          <BlocRail titre={reglage.facteurs.length > 1 ? 'Facteurs' : 'Facteur ou traitement'}>
            {reglage.facteurs.map((f) => (
              <label key={f.id} className="flex items-center gap-2 text-[12.5px] text-ink">
                <input type="checkbox" checked={!!on[f.id]} onChange={(e) => { const c = e.target.checked; setOn((o) => ({ ...o, [f.id]: c })); if (f.id === 'reperf') setReperfU(c ? Math.max(val, 1) : null) }} className="accent-[#B4472F]" />
                {f.label}
              </label>
            ))}
          </BlocRail>
        )}
        {reglage?.avertissement && <p className="rounded-[2px] bg-[#F6E4DD] px-3 py-2 text-[11.5px] leading-snug text-[#8E3522]">{reglage.avertissement}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Go to={route.organe(organe) + (pa?.appareil ? `?appareil=${pa.appareil}` : '')} dir="up" label={org?.name ?? 'Organe'}
            className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">Remonter à l’organe</Go>
          {org && tissuesOf(org)[0] && (
            <Link to={route.tissu(organe === 'gonades' && pa.appareil === 'feminin' ? 'ovaire' : tissuesOf(org)[0].key)} className="flex items-center gap-1.5 text-[12.5px] text-accent">Comparer au tissu sain<Fleche taille="s" /></Link>
          )}
        </div>
        {ATELIERS_DE_LA_PATHOLOGIE[cle] && (
          <BlocRail titre="Pour comprendre le mécanisme">
            {ATELIERS_DE_LA_PATHOLOGIE[cle].map((l) => <Link key={l.to} to={l.to} className="flex items-center gap-1.5 text-[12.5px] text-accent">{l.label}<Fleche taille="s" /></Link>)}
          </BlocRail>
        )}
        {voisines.length > 1 && (
          <BlocRail titre={pa.appareil ? `Les ${voisines.length} pathologies des gonades ${pa.appareil === 'feminin' ? 'féminines' : 'masculines'}` : `Les ${voisines.length} pathologies de l’organe`}>
            <ul className="flex flex-col gap-[2px]">
              {voisines.map(({ x, k }, r) => (
                <li key={x.nom}>
                  <button type="button" onClick={() => go(`/pathologie/${organe}/${k}`, { dir: 'side', label: x.nom })} aria-current={k === i ? 'page' : undefined}
                    className={`flex w-full items-center gap-2 rounded-[2px] px-1.5 py-[4px] text-left text-[12.5px] ${k === i ? 'bg-[rgba(212,84,42,0.10)] font-medium text-ink' : 'text-ink-soft hover:text-ink'}`}>
                    <span className="font-mono text-[10.5px] text-ink-muted">{String(r + 1).padStart(2, '0')}</span>{x.nom}
                    <span aria-hidden className="ml-auto h-1.5 w-1.5 flex-none rounded-full" style={{ background: REGLAGES[`${organe}/${k}`] || REGLAGES_GENERIQUES[`${organe}/${k}`] ? '#1E6B57' : '#C98A12' }} />
                  </button>
                </li>
              ))}
            </ul>
          </BlocRail>
        )}
      </Rail>

      {reglage ? (
        <BandeauRecit key={cle} numero={String(etape + 1).padStart(2, '0')} phrase={reglage.phrase(stade, on)}
          titreComprendre="Comprendre · ce que l’on voit"
          comprendre={<>
            <div><p className="text-[12.5px] leading-snug text-ink-soft">{etape === 0 ? `Point de départ : ${reglage.reperes[0]}.` : `Étape ${etape} sur ${reglage.reperes.length - 1} : ${reglage.reperes[etape]}.`} {pa.cellule.charAt(0).toUpperCase() + pa.cellule.slice(1)}.</p></div>
            <div className="mt-3 border-t border-hairline pt-3 text-[12.5px] leading-snug text-ink-soft"><b className="text-ink">Dans l’organe · </b>{pa.macro}.</div>
          </>}
          frise={reglage.reperes.map((r) => ({ court: r }))} etape={etape} aller={aller}
          commandes={<>
            <button type="button" className="rounded-[2px] border border-ink bg-ink px-3 py-[5px] text-[12px] text-canvas"
              onClick={() => { if (val >= reglage.max) { setVal(reglage.min); pause.current = 0 } setJoue((x) => !x) }}>{joue ? 'Pause' : val >= reglage.max ? 'Revoir ▸' : 'Lancer ▸'}</button>
            <label className="flex items-center gap-2 text-[11.5px] text-ink-muted">
              <span className="sr-only">{reglage.nom}</span>
              <input type="range" min={reglage.min} max={reglage.max} step={(reglage.max - reglage.min) / 200} value={val} aria-label={reglage.nom}
                onChange={(e) => { setJoue(false); setVal(+e.target.value) }} className="w-[120px] accent-[#B4472F] max-[1023px]:w-[100px]" />
              <span className="w-[90px] truncate font-mono text-[11.5px] text-ink">{reglage.lit(val)}</span>
            </label>
            <V3Vitesse />
          </>} />
      ) : (
        <BandeauRecit key={cle} numero="—" phrase="Le texte de cette pathologie est en place ; sa scène arrive dans une prochaine livraison."
          titreComprendre="Interactions prévues"
          comprendre={<>
            <div><p className="text-[12.5px] leading-snug text-ink-soft">{pa.gestes.map((g) => GESTES[g].nom).join(' · ')}</p></div>
            {pa.gestes.map((g) => <p key={g} className="mt-1.5 text-[12.5px] leading-snug text-ink-soft"><b className="text-ink">{GESTES[g].nom}</b> : {GESTES[g].note}</p>)}
            <p className="mt-3 rounded-[2px] bg-well px-3 py-2 text-[11.5px] leading-snug text-ink-muted">Repères de manuel, en cours de vérification dans OMIM, NCBI Gene et PubMed.</p>
          </>}
          frise={[{ court: 'Sain' }, { court: 'Malade' }]} etape={0} aller={() => {}} />
      )}
    </V3Frame>
  )
}
