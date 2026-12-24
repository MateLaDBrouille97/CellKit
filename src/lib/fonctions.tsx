import type { ReactNode } from 'react'
import { Stage3D } from '@/components/Stage3D'
import { Battement } from '@/components/fonction/Battement'
import { Echanges } from '@/components/fonction/Echanges'
import { Bacterie3D } from '@/components/fonction/Bacterie3D'
import { Fleche, Maillon, Organe3D, Vue3D, Chaine } from '@/components/fonction/Reperage'
import { IntestinFlux, SegmentOuvert, Villosites3D } from '@/components/fonction/TransitPlus'
import { ReinArtere } from '@/components/fonction/ReinArtere'
import { Estomac } from '@/components/fonction/Estomac'
import { GeneProteine3D } from '@/components/fonction/GeneProteine'
import { CelluleProximale, CellulesTransit, Enterocyte } from '@/components/fonction/Cellules'
import { Link } from 'react-router-dom'
import { Vector3 } from 'three'
import { Illustre } from '@/components/d2/Illustre'
import { Sphere, Cellule, Molecule, OmbreSol } from '@/components/d2/kit'
import { Fourche3D, horlogeFourche } from '@/components/Fourche3D'
import { Transcription3D } from '@/components/fonction/Transcription3D'
import { Traduction3D } from '@/components/fonction/Traduction3D'
import { GolgiMoleculaire3D } from '@/components/fonction/GolgiMoleculaire3D'
import { FabriqueDuSang, GlandeGastrique, JonctionMotrice, LobuleHepatique, ThymusLobule } from '@/components/fonction/CorpsHumain3D'
import { DoubleFecondation, HyphePointe, MarcheDesRacines, RacineCoupe, SansFleurPage } from '@/components/fonction/Plantes3D'
import { horlogeMol } from '@/components/fonction/KitMolecules'
import { COULEURS_NEPHRON, Nephron3D } from '@/components/fonction/Rein3D'
import { VillositeVivante } from '@/components/fonction/VillositeVivante'
import { FaisceauVivant, VuePlanteSeves } from '@/components/fonction/Seves3D'

/**
 * Les organes en action : une scène animée en étapes, synchronisée avec le
 * panneau de lecture (et, pour le cœur, avec le potentiel d'action et l'ECG).
 * Chaque fonction cite ses sources, vérifiées dans PubMed.
 */

export interface VueProps { etape: number; p: number; t: number; option: number }
export interface Source { label: string; url: string }
export interface Fonction {
  key: string
  organe: string
  tissu?: string
  fil: string
  titre: string
  chapo: string
  echelle: string
  etapes: string[]
  duree?: number
  Vue: (p: VueProps) => ReactNode
  traces?: (etape: number, p: number) => ReactNode
  options?: { titre: string; choix: string[]; textes: string[] }
  droite: (etape: number, option: number) => ReactNode
  sources: Source[]
  suite?: { to: string; label: string }
  correction?: string
}

const INK = '#151A1A'
const CORAIL = '#D4542A'
const JAUNE = '#E2B23A'
const VIOLET = '#7B5EA7'

const doi = (label: string, d: string): Source => ({ label, url: d.startsWith('http') ? d : `https://doi.org/${d}` })
const S = {
  adesse: doi('Adesse et al. 2011', '10.1016/B978-0-12-385895-5.00003-7'),
  yu: doi('Yu & Sheng 2011', 'https://pubmed.ncbi.nlm.nih.gov/22193455/'),
  weibel: doi('Weibel 2017', '10.1007/s00441-016-2541-4'),
  ochs: doi('Ochs et al. 2004', '10.1164/rccm.200308-1107OC'),
  bankir: doi('Bankir & Yang 2012', '10.1038/ki.2012.67'),
  benmoshe: doi('Ben-Moshe & Itzkovitz 2019', '10.1038/s41575-019-0134-x'),
  paris: doi('Paris & Henderson 2022', '10.1002/hep.32408'),
  matoori: doi('Matoori & Leroux 2015', '10.1016/j.addr.2015.04.009'),
  engel: doi('Engel et al. 2015', '10.1016/S1474-4422(14)70201-7'),
  schiaffino: doi('Schiaffino & Reggiani 2011', '10.1152/physrev.00031.2010'),
  barker: doi('Barker 2014', '10.1038/nrm3721'),
  orkin: doi('Orkin & Zon 2008', '10.1016/j.cell.2008.01.025'),
  klein: doi('Klein et al. 2014', '10.1038/nri3667'),
}

// ------------------------------------------------------------------ outils

const lerp = (a: number, b: number, f: number) => a + (b - a) * f
const clamp = (x: number) => Math.max(0, Math.min(1, x))
function Sec({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="mt-4 border-t border-hairline pt-3">
      <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{titre}</div>
      <div className="text-[12.5px] leading-snug text-ink-soft">{children}</div>
    </div>
  )
}

// ------------------------------------------------------------------ 1 · le battement du cœur

// ------------------------------------------------------------------ 2 · les échanges gazeux

/** La paroi alvéole-capillaire : le rendu Blender (outils/blender/dessins.py), et par-dessus les gaz et les globules. */
function ParoiAirSang({ etape, t }: VueProps) {
  return (
    <svg viewBox="12 176 776 236" className="h-auto w-full" role="img" aria-label={`Une alvéole et son capillaire, étape ${etape + 1} : oxygène vers le sang, CO₂ vers l’air.`}>
      <defs><linearGradient id="ech-air" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F3F8FC" /><stop offset="1" stopColor="#CFE1F0" /></linearGradient></defs>
      <rect data-brut x="12" y="176" width="776" height="116" rx="8" fill="url(#ech-air)" />
      <image href="/images/dessins/paroi_air_sang.webp" x="12" y="256" width="776" height="156" />
      {Array.from({ length: 8 }, (_, i) => {
        const s = (t * 0.06 + i / 8) % 1
        // le globule se charge d'oxygène en avançant, et vite : l'équilibre est atteint tôt
        const charge = etape >= 2 ? clamp(s * 3) : etape >= 1 ? clamp(s * 1.2) : 0
        const x = 30 + s * 740, y = 344 + (i % 2) * 32
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${(i % 3 - 1) * 12})`}>
            <image href="/images/dessins/globule_sombre.webp" x="-27" y="-20" width="54" height="40" />
            <image href="/images/dessins/globule_rouge.webp" x="-27" y="-20" width="54" height="40" opacity={charge} />
          </g>
        )
      })}
      {etape >= 1 && Array.from({ length: 5 }, (_, i) => <Molecule key={'o' + i} x={120 + i * 130} y={lerp(210, 344, (t * 0.5 + i / 5) % 1)} type="o2" />)}
      {etape >= 3 && Array.from({ length: 4 }, (_, i) => <Molecule key={'c' + i} x={185 + i * 150} y={lerp(344, 210, (t * 0.45 + i / 4) % 1)} type="co2" />)}
    </svg>
  )
}

// ------------------------------------------------------------------ 3 · le néphron

const EPITHELIUMS: { titre: string; note: string; w: number; h: number; couleur: string; motif?: 'mito' | 'grains'; bordure?: boolean }[] = [
  { titre: 'barrière de filtration', note: 'endothélium troué + podocytes', w: 34, h: 14, couleur: '#E9C9BC' },
  { titre: 'tubule proximal', note: 'bordure en brosse, très riche en mitochondries', w: 34, h: 52, couleur: '#E7B9A6', motif: 'mito', bordure: true },
  { titre: 'anse : fine, puis large', note: 'fine : l’eau sort · large : le sel sort, pas l’eau', w: 36, h: 12, couleur: '#EED3C8' },
  { titre: 'tubule distal', note: 'cubique, sans bordure en brosse', w: 34, h: 34, couleur: '#E3B3A1', motif: 'mito' },
  { titre: 'tube collecteur', note: 'principales : eau sous ADH · bleues : acide', w: 34, h: 38, couleur: '#F0DCCF', motif: 'grains' },
]
// ------------------------------------------------------------------ 4 · le lobule hépatique

/** Le lobule, et où il se trouve : foie → coupe → lobule (planche R2 Foie-lobule-v2). */
/** L'intestin entier, la loupe sur l'intestin grêle. */
const IntestinOrgane = () => (
  <Vue3D><Organe3D url="/models/organes/intestin.glb" etiquette="intestin grêle" loupe={(b) => new Vector3(b.min.x + (b.max.x - b.min.x) * 0.55, b.min.y + (b.max.y - b.min.y) * 0.42, b.max.z)} /></Vue3D>
)

/** La légende du néphron 3D : ce que portent les couleurs, et ce qui sort à cette étape. */
function LegendeNephron({ etape }: { etape: number }) {
  const C = COULEURS_NEPHRON
  const items: [string, string][] = [[C.glucose, 'glucose'], [C.eau, 'eau'], [C.sels, 'sels (Na⁺, Cl⁻)'], [C.uree, 'urée'], [C.filtrat, 'filtrat en route']]
  const sort = ['le plasma passe dans la capsule', 'repris : glucose, eau, sels', 'eau (branche fine) puis sels (branche large)', 'repris : sels', 'repris : eau (ADH) et un peu d’urée'][Math.min(etape, 4)]
  return (
    <div className="pointer-events-none absolute bottom-2 left-2 flex max-w-[230px] flex-col gap-[3px] rounded-[3px] border border-hairline bg-[rgba(251,250,247,0.92)] px-2.5 py-2">
      <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">Légende</div>
      {items.map(([c, t]) => (
        <div key={t} className="flex items-center gap-2 text-[11.5px] text-ink"><span className="inline-block h-[9px] w-[9px] flex-none rounded-full" style={{ background: c }} />{t}</div>
      ))}
      <div className="flex items-center gap-2 text-[11.5px] text-ink"><span className="inline-block h-[6px] w-[16px] flex-none rounded-full bg-[#E58A62]" />segment de l’étape</div>
      <div className="mt-1 border-t border-hairline pt-1 text-[11.5px] leading-snug text-ink-soft">{sort}</div>
    </div>
  )
}

function ChaineNephron(v: VueProps) {
  return (
    <Chaine actif={v.etape === 1 ? 2 : 1} poids={[0.5, 1.6, v.etape === 1 ? 1.15 : 0.9]} niveaux={[
      { titre: '1 · Le rein', legende: '≈ 12 cm ; environ un million de néphrons', contenu: (
        <Vue3D><Organe3D url="/models/organes/rein.glb" garder={['O_rein_Kidneyr', 'A_artere_Right', 'V_veine_Right']} etiquette="un néphron"
          loupe={(b) => new Vector3(b.min.x + (b.max.x - b.min.x) * 0.38, b.min.y + (b.max.y - b.min.y) * 0.62, b.max.z)} /></Vue3D>
      ) },
      { titre: '2 · Un néphron', facteur: '× 10', legende: 'filtrer d’abord, puis reprendre presque tout', hauteurMobile: 560, contenu: (
        <div className="relative h-full w-full">
          <Stage3D className="h-full w-full" shadows={false} margin={0.94} camera={[0.3, 0.4, 12]} controls maxDistance={40}><Nephron3D etape={v.etape} /></Stage3D>
          <LegendeNephron etape={v.etape} />
          <div className="pointer-events-none absolute right-2 top-2 max-w-[190px] rounded-[3px] border border-accent bg-[rgba(251,250,247,0.92)] px-2.5 py-1.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">La paroi, ici</div>
            <div className="text-[12.5px] font-semibold text-ink">{EPITHELIUMS[Math.min(v.etape, 4)].titre}</div>
            <div className="text-[11.5px] leading-snug text-ink-soft">{EPITHELIUMS[Math.min(v.etape, 4)].note}</div>
          </div>
        </div>
      ) },
      { titre: '3 · Une cellule du tubule proximal', facteur: '× 1 000', legende: 'c’est elle qui reprend le glucose', hauteurMobile: 470, contenu: <div className="h-full max-[1023px]:pt-10"><Illustre><CelluleProximale t={v.t} /></Illustre></div> },
    ]} />
  )
}

function ChaineVillosite(v: VueProps) {
  return (
    <Chaine actif={v.etape === 2 ? 2 : 1} poids={[0.55, 1.45, v.etape === 2 ? 1.25 : 0.95]} niveaux={[
      { titre: '1 · L’intestin', legende: '≈ 6 m d’intestin grêle', contenu: <IntestinOrgane /> },
      { titre: '2 · Villosités et cryptes', facteur: '× 1 000', legende: 'chaque cellule naît au fond de la crypte et monte jusqu’au sommet : 3 à 5 jours', hauteurMobile: 440, contenu: <VillositeVivante etape={v.etape} /> },
      { titre: '3 · Un entérocyte', facteur: '× 50', legende: 'la cellule qui absorbe', hauteurMobile: 470, contenu: <div className="h-full max-[1023px]:pt-10"><Illustre><Enterocyte t={v.t} option={v.option} /></Illustre></div> },
    ]} />
  )
}

function ChaineTransit(v: VueProps) {
  return (
    <Chaine actif={v.etape >= 3 ? 2 : 1} poids={[0.55, 1.6, 1.05]} niveaux={[
      { titre: '1 · L’intestin', legende: 'en rouge, le trajet : duodénum → grêle → côlon', contenu: <Vue3D><IntestinFlux t={v.t} /></Vue3D> },
      { titre: '2 · Dedans', facteur: '× 10', legende: 'en haut, les villosités absorbent ; en bas, le muscle pousse le contenu', hauteurMobile: 480, contenu: (
        <div className="flex h-full flex-col gap-1">
          <div className="relative min-h-[150px] flex-1">
            <Stage3D className="h-full w-full" shadows={false} fit={false} camera={[1.5, 4.6, 8.4]} maxDistance={24}><group position={[0, -1.2, 0]}><Villosites3D t={v.t} /></group></Stage3D>
            <span className="pointer-events-none absolute bottom-1 left-2 rounded-[2px] bg-[rgba(251,250,247,0.9)] px-1.5 py-0.5 text-[11.5px] font-medium text-ink">la muqueuse, vue de près</span>
          </div>
          <div className="relative min-h-[150px] flex-1 border-t border-hairline">
            <Stage3D className="h-full w-full" shadows={false} fit={false} camera={[0, 1.2, 8.2]} maxDistance={24}><group position={[0, 0.45, 0]}><SegmentOuvert etape={v.etape} t={v.t} /></group></Stage3D>
            <span className="pointer-events-none absolute bottom-1 left-2 rounded-[2px] bg-[rgba(251,250,247,0.9)] px-1.5 py-0.5 text-[11.5px] font-medium text-ink">un segment ouvert : la vague de muscle pousse le bol</span>
          </div>
        </div>
      ) },
      { titre: '3 · Les cellules qui poussent', facteur: '× 100', legende: 'muscle lisse, cellules de Cajal, neurones', hauteurMobile: 620, contenu: <div className="h-full pt-9"><Illustre><CellulesTransit t={v.t} etape={v.etape} /></Illustre></div> },
    ]} />
  )
}

const LobuleEnScene = (v: VueProps) => { horlogeMol.t = v.t; horlogeMol.p = v.p; horlogeMol.etape = v.etape; return <LobuleHepatique etape={v.etape} option={v.option} /> }

function ChaineFoie(v: VueProps) {
  const hex = (cx: number, cy: number, R: number) => Array.from({ length: 6 }, (_, i) => `${cx + R * Math.cos((60 * i - 90) * Math.PI / 180)},${cy + R * Math.sin((60 * i - 90) * Math.PI / 180)}`).join(' ')
  const cases: [number, number][] = []
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) cases.push([30 + c * 34 + (r % 2) * 17, 26 + r * 30])
  return (
    <div className="flex h-full w-full gap-2 max-[1023px]:flex-col">
      <div className="flex w-[240px] flex-none flex-col gap-2 max-[1023px]:w-auto max-[1023px]:flex-row">
        <Maillon titre="1 · Le foie" legende="≈ 1,5 kg, sous les côtes à droite" style={{ flex: 1.2 }}>
          <Vue3D><Organe3D url="/models/organes/foie.glb" etiquette="ici" loupe={(b) => new Vector3(b.min.x + (b.max.x - b.min.x) * 0.3, b.min.y + (b.max.y - b.min.y) * 0.55, b.max.z)} /></Vue3D>
        </Maillon>
        <Maillon titre="2 · Une coupe" legende="des lobules en hexagones, ≈ 1 mm" style={{ flex: 1 }}>
          <svg viewBox="0 0 220 170" className="h-full w-full" role="img" aria-label="Coupe du foie : des lobules hexagonaux, l’un d’eux entouré.">
            {cases.map(([x, y], i) => <g key={i}><polygon points={hex(x, y, 17)} fill={i === 12 ? '#E8A58C' : '#EBC6B8'} stroke={i === 12 ? CORAIL : '#C99A88'} strokeWidth={i === 12 ? 2.5 : 1} /><circle cx={x} cy={y} r="2.6" fill="#4A6FA8" /></g>)}
          </svg>
        </Maillon>
      </div>
      <Fleche facteur="× 50" />
      <Maillon titre="3 · Ce lobule, agrandi" actif style={{ flex: 1 }}>
        <LobuleEnScene {...v} />
      </Maillon>
    </div>
  )
}

/** Pages 3D du corps humain : la page donne le temps, la scène le lit image par image. */
const enScene = (V: (p: { etape: number; option: number }) => ReactNode) => function VueEnScene({ etape, p, t, option }: VueProps) {
  horlogeMol.t = t; horlogeMol.p = p; horlogeMol.etape = etape
  return <V etape={etape} option={option} />
}

// ------------------------------------------------------------------ le registre

export const FONCTIONS: Record<string, Fonction> = {
  battement: {
    key: 'battement', organe: 'coeur', tissu: 'myocarde', fil: 'Cœur · myocarde · cellule', titre: 'Le battement',
    chapo: 'Chaque battement part d’un petit groupe de cellules, puis l’onde électrique gagne tout le muscle, de cellule en cellule.',
    echelle: 'échelle 02 → 04 · un battement ralenti',
    etapes: ['Le nœud sinusal s’active tout seul : c’est le stimulateur.', 'L’onde gagne les oreillettes, qui se contractent.',
      'Le nœud auriculo-ventriculaire la retient un instant : les ventricules finissent de se remplir.',
      'Le faisceau de His et le réseau de Purkinje la distribuent jusqu’à la pointe.',
      'Les cardiomyocytes ventriculaires se passent l’onde par leurs jonctions communicantes et se contractent ensemble.',
      'Les cellules se repolarisent : le muscle se relâche et le cœur se remplit à nouveau.'],
    duree: 2.2, Vue: Battement,
    droite: (e) => (
      <>
        <Sec titre="Un seul muscle électrique">Les cardiomyocytes sont reliés bout à bout par les disques intercalaires. Leurs jonctions communicantes laissent passer les ions : l’excitation se propage de cellule en cellule, et le cœur se contracte d’un bloc.</Sec>
        <Sec titre="La connexine 43">Dans les ventricules, la principale protéine de ces jonctions est la connexine 43, concentrée aux disques intercalaires. Quand elle est mal répartie, l’onde ralentit par endroits : un terrain pour les arythmies.</Sec>
        <Sec titre={e === 2 ? 'Pourquoi cette pause' : 'Sur l’ECG'}>{e === 2 ? 'Les cellules du nœud AV conduisent lentement. Ce délai laisse aux oreillettes le temps de vider leur sang dans les ventricules.' : 'L’onde P correspond aux oreillettes, le complexe QRS aux ventricules, l’onde T à leur repolarisation.'}</Sec>
      </>
    ),
    sources: [S.adesse, S.yu], suite: { to: '/pathologie/coeur/3', label: 'Quand le rythme s’emballe →' },
  },
  echanges: {
    key: 'echanges', organe: 'poumon', tissu: 'alveole', fil: 'Poumon · alvéole · cellule', titre: 'L’échange gazeux',
    chapo: 'Dans chaque alvéole, l’oxygène passe de l’air au sang et le CO₂ fait le chemin inverse, par simple diffusion.',
    echelle: 'échelle 04 · ≈ 0,2 mm', duree: 2.6,
    etapes: ['Inspiration : l’air frais arrive dans l’alvéole.', 'L’O₂ traverse la barrière air-sang.', 'Il se fixe à l’hémoglobine des globules rouges.',
      'Le CO₂ du sang passe dans l’alvéole.', 'Expiration : l’air chargé de CO₂ ressort.'],
    Vue: (v) => <Echanges {...v} paroi={
      <div className="flex flex-col gap-1">
        <div className="flex justify-between text-[12px] text-[#2C4A7A]"><b className="font-semibold">air de l’alvéole</b><span className="font-mono text-[11px]">O₂ ≈ 100 mmHg · CO₂ ≈ 40</span></div>
        <Illustre><ParoiAirSang {...v} /></Illustre>
        <div className="flex justify-between text-[12px]"><b className="font-semibold text-[#7A1E12]">sang du capillaire →</b><span className="text-ink-soft">cellules plates (I) · au milieu, un pneumocyte II (surfactant)</span></div>
      </div>
    } />,
    options: { titre: 'Conditions', choix: ['Effort', 'Altitude', 'Fibrose'], textes: [
      'À l’effort, le sang traverse le capillaire bien plus vite. Chez la plupart des gens, l’équilibre est encore atteint ; chez certains athlètes, à l’effort intense, il ne l’est plus tout à fait.',
      'À 3 800 m, l’air contient moins d’O₂ : l’écart de pression qui le pousse vers le sang est plus faible. Le sang se charge plus lentement et plafonne plus bas.',
      'Dans une fibrose, la paroi s’épaissit : l’O₂ la traverse plus lentement. Au repos, l’équilibre arrive tard ; à l’effort, il peut ne plus être atteint.',
    ] },
    droite: () => (
      <>
        <Sec titre="Pourquoi ça marche">L’O₂ est plus concentré dans l’air que dans le sang qui arrive : il diffuse vers le sang. Pour le CO₂, c’est l’inverse. Aucune pompe, aucun transporteur.</Sec>
        <Sec titre="Une surface immense">Environ 480 millions d’alvéoles. La barrière air-sang est très mince et très étendue, avec très peu de matière cellulaire : c’est elle qui fixe la capacité maximale d’échange.</Sec>
      </>
    ),
    correction: 'La capsule de Bowman n’est pas dans le poumon : elle est dans le rein, où elle recueille le filtrat. Dans le poumon, l’échange se fait à travers la barrière alvéolo-capillaire.',
    sources: [S.weibel, S.ochs, doi('Powers & Williams 1987', '10.2165/00007256-198704010-00005'), doi('Moinard et al. 2004', '10.1016/s0761-8425(04)71477-1')],
  },
  nephron: {
    key: 'nephron', organe: 'rein', tissu: 'tubulaire', fil: 'Rein · néphron · cellule', titre: 'Le néphron',
    chapo: 'D’abord tout filtrer, ensuite reprendre presque tout : ce qui reste devient l’urine.',
    echelle: 'échelle 03 · ≈ 4 cm déroulé', duree: 2.8,
    etapes: ['Filtration : le glomérule pousse plasma et petites molécules dans la capsule de Bowman.', 'Le tubule proximal reprend le glucose, l’eau et la plupart des sels.',
      'L’anse de Henle : l’eau sort dans la branche descendante, les sels dans la montante. Un gradient de sel se crée dans la médulla.',
      'Le tubule distal ajuste les sels, sous le contrôle des hormones.', 'Le tube collecteur règle l’eau ; l’urée y est en partie reprise et aide à concentrer l’urine.'],
    Vue: ChaineNephron,
    droite: (e) => (
      <>
        {e === 1 && <Sec titre="Le glucose">Chaque jour, les reins filtrent environ 160 g de glucose, et le tubule proximal le reprend presque entièrement, surtout grâce au transporteur SGLT2. Les médicaments du diabète qui bloquent SGLT2 laissent donc partir du glucose dans l’urine.</Sec>}
        {e === 1 && <Sec titre="Du gène à l’effet">SGLT2 est une protéine : son gène est lu dans le noyau, la protéine est fabriquée par le réticulum, triée par le Golgi, puis posée dans la bordure en brosse. <Link to="/fonction/gene" className="text-accent underline">Voir du gène à la protéine →</Link></Sec>}
        <Sec titre="L’urée">C’est la principale molécule dissoute dans l’urine : elle peut y être environ 100 fois plus concentrée que dans le plasma. Son recyclage dans la médulla aide le rein à concentrer l’urine.</Sec>
        <Sec titre={e === 0 ? 'Le filtre' : 'Un travail qui coûte'}>{e === 0 ? 'Les cellules sanguines et les grosses protéines restent dans le sang ; l’eau, les sels, le glucose et l’urée passent.' : 'Reprendre ce qui a été filtré demande des pompes et beaucoup d’ATP : par kilo, le rein dépense autant que le cœur.'}</Sec>
      </>
    ),
    correction: 'L’urée n’est pas produite par le rein mais par le foie (cycle de l’urée). Le rein la filtre, la recycle en partie et l’élimine.',
    sources: [S.bankir, doi('Vallon 2017', '10.1007/s00125-016-4157-3')],
  },
  lobule: {
    key: 'lobule', organe: 'foie', tissu: 'hepatique', fil: 'Foie · lobule · cellule', titre: 'Le lobule hépatique',
    chapo: 'Un hexagone : le sang entre par les coins, traverse les travées d’hépatocytes et ressort par la veine centrale.',
    echelle: 'échelle 03 · ≈ 1 mm', duree: 2.4,
    etapes: ['Le sang arrive aux coins : veine porte (de l’intestin) et artère hépatique (oxygène).', 'Il coule vers le centre dans les sinusoïdes, le long des hépatocytes.',
      'L’hépatocyte capte l’ammoniac, toxique, venu surtout de l’intestin.', 'Le cycle de l’urée le transforme, entre mitochondrie et cytoplasme.',
      'L’urée, peu toxique, repart dans le sang vers le rein.', 'La bile, fabriquée par les hépatocytes, coule en sens inverse, vers les canaux des coins.'],
    Vue: (v) => <ChaineFoie {...v} />,
    options: { titre: 'Suivre', choix: ['Le sang', 'La bile', 'Paracétamol'], textes: [
      'Le sang entre par les coins (veine porte et artère hépatique) et sort par la veine centrale.',
      'La bile coule en sens inverse : des hépatocytes vers les canaux biliaires des coins.',
      'En excès, le paracétamol est transformé en un métabolite toxique surtout dans la zone 3, près de la veine centrale : c’est là que les hépatocytes meurent en premier.',
    ] },
    droite: () => (
      <>
        <Sec titre="Zonation">Le long du trajet du sang, l’oxygène et les nutriments diminuent : les hépatocytes de la zone 1 et de la zone 3 ne font pas le même travail. Environ la moitié de leurs gènes varient selon la zone (mesuré chez la souris).</Sec>
        <Sec titre="Deux voies contre l’ammoniac">Le cycle de l’urée, et la fabrication de glutamine. Quand le foie ne suit plus, l’ammoniac s’accumule et atteint le cerveau.</Sec>
      </>
    ),
    sources: [S.benmoshe, S.paris, S.matoori], suite: { to: '/fonction/nephron', label: 'Le rein élimine l’urée →' },
  },
  jonction: {
    key: 'jonction', organe: 'quadriceps', tissu: 'muscle', fil: 'Muscle · fibre · cellule', titre: 'Du nerf à la fibre',
    chapo: 'Chaque fibre reçoit son ordre d’un motoneurone, à la plaque motrice. Les fibres ne se passent pas le message entre elles.',
    echelle: 'échelle 04 · ≈ 50 µm', duree: 2.2,
    etapes: ['Le potentiel d’action descend le motoneurone.', 'Le bouton terminal libère l’acétylcholine (ACh).', 'L’ACh ouvre les récepteurs nicotiniques de la plaque motrice.',
      'La fibre se dépolarise : un potentiel d’action court le long de sa membrane.', 'Le Ca²⁺ est libéré : actine et myosine glissent, la fibre se raccourcit.', 'L’ACh est détruite : la fibre se relâche.'],
    Vue: enScene(JonctionMotrice),
    options: { titre: 'Type de fibre', choix: ['Type I', 'Type IIa', 'Type IIx'], textes: [
      'Lente et oxydative : beaucoup de mitochondries, très endurante. Abondante dans les muscles qui tiennent la posture.',
      'Rapide et oxydative : un compromis entre force et endurance.',
      'Rapide et glycolytique : la plus forte, mais elle se fatigue vite.'] },
    droite: () => (
      <>
        <Sec titre="Doser la force">Le système nerveux recrute plus ou moins d’unités motrices et règle leur fréquence de décharge.</Sec>
        <Sec titre="Les fibres changent">Leurs proportions varient selon le muscle et la personne, et l’activité nerveuse, comme l’entraînement, peut les modifier.</Sec>
      </>
    ),
    correction: 'Les fibres squelettiques ne se transmettent pas l’influx entre elles : chacune est commandée par son motoneurone. Ce sont les cellules du cœur qui sont reliées électriquement.',
    sources: [S.engel, S.schiaffino],
  },
  villosite: {
    key: 'villosite', organe: 'intestin', tissu: 'intestin', fil: 'Intestin · villosité · cellule', titre: 'Villosités et cryptes',
    chapo: 'Des doigts tapissés de cellules qui absorbent. Au fond des cryptes, les cellules souches les remplacent sans cesse.',
    echelle: 'échelle 03 · ≈ 1 mm', duree: 3,
    etapes: ['La cellule souche se divise au fond de la crypte, protégée par les cellules de Paneth.', 'Ses filles se différencient en montant le long de la villosité.',
      'Au sommet, les entérocytes absorbent : sucres et acides aminés vers les capillaires, graisses vers le chylifère.', 'Les vieilles cellules meurent et tombent dans la lumière de l’intestin.'],
    Vue: ChaineVillosite,
    options: { titre: 'Nutriment', choix: ['Glucose', 'Acides aminés', 'Graisses'], textes: [
      'Le glucose entre dans l’entérocyte avec le sodium (SGLT1), en sort côté sang (GLUT2), puis rejoint le foie par la veine porte.',
      'Les acides aminés suivent le même principe, avec d’autres transporteurs : du côté intestin vers le capillaire.',
      'Les graisses repartent en chylomicrons, trop gros pour le capillaire : ils passent dans le chylifère, un vaisseau lymphatique.',
    ] },
    droite: () => (
      <>
        <Sec titre="Peu de cellules souches">Une petite population au fond de chaque crypte suffit à renouveler et réparer toute la paroi, pendant toute la vie.</Sec>
        <Sec titre="En laboratoire">Ces cellules souches peuvent former des mini-intestins (organoïdes) en culture.</Sec>
        <Sec titre="Du gène à l’effet">Le transporteur SGLT1 est fabriqué dans l’entérocyte même : gène lu dans le noyau, protéine faite par le réticulum, triée par le Golgi, posée dans la bordure en brosse. <Link to="/fonction/gene" className="text-accent underline">Voir du gène à la protéine →</Link></Sec>
      </>
    ),
    sources: [S.barker, doi('Koepsell 2020', '10.1007/s00424-020-02439-5')],
  },
  artere: {
    key: 'artere', organe: 'rein', fil: 'Rein · artère rénale · organe', titre: 'L’artère rénale',
    chapo: 'Comment le sang arrive au filtre : de l’aorte jusqu’au glomérule, l’arbre artériel se divise à chaque étage.',
    echelle: 'échelle 02 · ≈ 150 g, rein droit', duree: 2.6,
    etapes: ['L’artère rénale quitte l’aorte et entre dans le rein par le hile.', 'Elle se divise en artères segmentaires, une par région du rein.',
      'Les interlobaires montent entre les pyramides de la médulla.', 'Les arquées courent en arc, à la frontière entre médulla et cortex.',
      'Les interlobulaires montent dans le cortex, vers les néphrons.', 'Une artériole afférente entre dans le glomérule, l’efférente en sort : entre les deux, le plasma est filtré.'],
    Vue: (v) => <ReinArtere {...v} cadre={(n) => <Illustre>{n}</Illustre>} />,
    droite: (e) => (
      <>
        <Sec titre={e >= 5 ? 'Pourquoi deux artérioles' : 'Un arbre, des étages'}>{e >= 5
          ? 'Le glomérule est un capillaire placé entre deux artérioles. En resserrant l’une ou l’autre, le rein règle la pression dans le filtre, donc le débit de filtration, presque quelle que soit la tension.'
          : 'À chaque étage, l’artère se divise et s’amincit ; les arquées font le tour de la médulla et nourrissent les interlobulaires qui montent dans le cortex.'}</Sec>
        <Sec titre="Néphron par néphron">Ce réglage se fait néphron par néphron, et l’architecture de l’arbre relie les néphrons voisins entre eux.</Sec>
      </>
    ),
    sources: [doi('Marsh et al. 2019', '10.1152/ajprenal.00484.2018'), S.bankir],
    suite: { to: '/fonction/nephron', label: 'Le néphron filtre puis reprend →' },
  },
  estomac: {
    key: 'estomac', organe: 'estomac', fil: 'Estomac · organe', titre: 'L’estomac',
    chapo: 'Il stocke le repas, le broie, l’acidifie, puis le relâche petit à petit dans l’intestin.',
    echelle: 'échelle 02 · 1 à 1,5 L', duree: 3,
    etapes: ['Le fundus se relâche : il accueille le repas sans que la pression monte.', 'Dans le corps, les glandes versent l’acide et la pepsine sur le contenu.',
      'Des ondes de contraction partent du corps vers l’antre et poussent le contenu.', 'Contre le pylore presque fermé, la plus grande part repart en arrière : ce va-et-vient broie.',
      'Seule une petite part, réduite en bouillie (le chyme), passe à chaque onde dans le duodénum.'],
    Vue: (v) => <Estomac {...v} />,
    droite: (e) => (
      <>
        <Sec titre={e <= 1 ? 'Stocker sans monter en pression' : e <= 3 ? 'Broyer par le va-et-vient' : 'Doser la sortie'}>{e <= 1
          ? 'Le fundus se détend à mesure que le repas arrive : la pression reste basse, on ne se sent pas plein tout de suite.'
          : e <= 3
            ? 'Les ondes poussent le contenu contre un pylore presque fermé, qui en renvoie la plus grande part : c’est ce va-et-vient qui broie, plus que la force des contractions.'
            : 'Seules les particules de 1 à 2 mm environ franchissent le pylore. Quand le duodénum reçoit du gras ou de l’acide, des hormones (CCK, sécrétine) et des nerfs ralentissent la vidange.'}</Sec>
        <Sec titre="Vascularisation">Le tronc cœliaque donne les artères gastriques gauche et droite, les gastro-omentales et les gastriques courtes.</Sec>
      </>
    ),
    sources: [doi('Schubert 2009', '10.1097/MOG.0b013e328331b62a'), doi('Maurer 2020', '10.1016/j.gtc.2020.04.006')],
    suite: { to: '/fonction/glande', label: 'La glande gastrique →' },
  },
  glande: {
    key: 'glande', organe: 'estomac', fil: 'Estomac · glande · tissu', titre: 'La glande gastrique',
    chapo: 'Des millions de petits tubes plongés dans la muqueuse. Chacun fabrique l’acide, l’enzyme et le mucus qui protège la paroi.',
    echelle: 'échelle 03 · ≈ 0,5 mm', duree: 2.8,
    etapes: ['En surface, les cellules à mucus étalent un gel épais chargé de bicarbonate : il tamponne l’acide contre la paroi.',
      'Dans l’isthme, des cellules souches renouvellent l’épithélium de surface en quelques jours.',
      'Les cellules pariétales pompent les protons : le contenu descend à pH 1 à 2. Elles fabriquent aussi le facteur intrinsèque, indispensable à la vitamine B12.',
      'Au fond, les cellules principales libèrent le pepsinogène, que l’acide active en pepsine : elle commence à couper les protéines.',
      'Le nerf vague, la gastrine et l’histamine poussent les pariétales à sécréter ; la somatostatine les freine.'],
    Vue: enScene(GlandeGastrique),
    options: { titre: 'Glande', choix: ['Corps', 'Antre'], textes: [
      'Dans le corps de l’estomac, les glandes sont riches en cellules pariétales (acide) et principales (pepsinogène).',
      'Dans l’antre, les glandes sécrètent surtout du mucus et de la gastrine (cellules G), et presque pas d’acide.',
    ] },
    droite: (e) => (
      <>
        <Sec titre="Le fait biologique">L’acide tue la plupart des microbes avalés et déplie les protéines ; la pepsine commence à les couper. La paroi tient parce que le mucus la protège et qu’elle se renouvelle vite.</Sec>
        {e >= 2 && <Sec titre="Pathologies liées">Quand cette protection cède, la paroi s’abîme : c’est l’ulcère. Une inflammation chronique (souvent Helicobacter pylori) peut faire disparaître les pariétales.</Sec>}
      </>
    ),
    sources: [doi('Schubert 2009', '10.1097/MOG.0b013e328331b62a'), doi('Goldenring & Mills 2022', '10.1053/j.gastro.2021.10.036')],
  },
  transit: {
    key: 'transit', organe: 'intestin', fil: 'Intestin · transit · paroi', titre: 'Le transit',
    chapo: 'Avant les cellules, le fait : le contenu avance d’un bout à l’autre et se mélange aux sucs, pendant que la paroi en absorbe les nutriments.',
    echelle: 'échelle 02 · ≈ 6 m d’intestin grêle', duree: 3.2,
    etapes: ['Une vague se forme : juste derrière le bol, le muscle de la paroi se contracte.', 'Devant le bol, le muscle se relâche : poussé par la vague, le contenu avance.',
      'Segmentation : des anneaux se contractent tour à tour et brassent le contenu sur place, avec les sucs digestifs.',
      'Deux couches de muscle : le circulaire rétrécit le tube, le longitudinal le raccourcit.',
      'Le rythme : les cellules de Cajal battent la mesure ; le plexus nerveux déclenche et oriente les contractions.'],
    Vue: ChaineTransit,
    droite: (e) => (
      <>
        <Sec titre={e === 2 ? 'Brasser' : e >= 3 ? 'Qui donne le rythme' : 'Avancer'}>{e === 2 ? 'La segmentation mélange le contenu aux sucs et le met au contact de la paroi : c’est elle qui permet d’absorber.'
          : e >= 3 ? 'Les cellules interstitielles de Cajal produisent des ondes électriques lentes qui rythment le muscle ; les neurones du plexus déclenchent et orientent la plupart des contractions. Plusieurs systèmes se recouvrent : le transit tient même si l’un d’eux faiblit.'
          : 'Le péristaltisme contracte derrière et relâche devant : le contenu avance toujours dans le même sens, de la bouche vers l’anus.'}</Sec>
        <Sec titre="Qui pousse ?">{'Le muscle, pas les villosités. Elles ne battent pas comme des cils : elles absorbent, et se raccourcissent ou ondulent un peu. Ce sont les deux couches de muscle lisse, rythmées par les cellules de Cajal et commandées par les neurones, qui font avancer le contenu.'}</Sec>
        <Sec titre="Et ensuite">Au contact de la paroi, les villosités absorbent les nutriments : c’est la page suivante.</Sec>
      </>
    ),
    sources: [doi('Huizinga & Lammers 2009', '10.1152/ajpgi.90380.2008'), doi('Costa et al. 2021', '10.1016/j.autneu.2021.102854'), S.barker],
    suite: { to: '/fonction/villosite', label: 'Les villosités absorbent →' },
  },
  sang: {
    key: 'sang', organe: 'bras', fil: 'Moelle osseuse · cellules', titre: 'La fabrique du sang',
    chapo: 'Toutes les cellules du sang descendent de quelques cellules souches, logées dans la moelle des os.',
    echelle: 'échelle 04 · ≈ 10 µm', duree: 2.6,
    etapes: ['La cellule souche se divise : une fille reste souche, l’autre s’engage.', 'Elle choisit une famille : myéloïde ou lymphoïde.',
      'Lignée rouge : le globule rouge perd son noyau et se remplit d’hémoglobine.', 'Le mégacaryocyte se fragmente en plaquettes, pour la coagulation.',
      'Les globules blancs : granulocytes et monocytes attaquent, les lymphocytes B fabriquent les anticorps, les NK tuent les cellules anormales.',
      'Le précurseur T quitte la moelle : il mûrira dans le thymus.'],
    Vue: enScene(FabriqueDuSang),
    droite: () => (
      <>
        <Sec titre="Où">Chez l’adulte, les cellules souches du sang vivent en petit nombre dans une niche de la moelle osseuse.</Sec>
        <Sec titre="Comment elles choisissent">Des facteurs de transcription programment chaque lignée ; les échanges avec les cellules voisines de la niche comptent aussi.</Sec>
      </>
    ),
    correction: 'Les lymphocytes T naissent dans la moelle mais mûrissent dans le thymus.',
    sources: [S.orkin], suite: { to: '/fonction/thymus', label: 'Suivre le lymphocyte T au thymus →' },
  },
  thymus: {
    key: 'thymus', organe: 'bras', fil: 'Thymus · lobule · tissu', titre: 'L’école des lymphocytes T',
    chapo: 'Les précurseurs arrivent de la moelle. Le thymus garde ceux qui reconnaissent le soi sans l’attaquer.',
    echelle: 'échelle 03 · ≈ 2 mm', duree: 2.6,
    etapes: ['Les précurseurs entrent par les vaisseaux.', 'Dans le cortex, ils expriment à la fois CD4 et CD8.',
      'Sélection positive : ceux qui reconnaissent les molécules du CMH survivent ; les autres meurent.',
      'Sélection négative : dans la médulla, ceux qui réagissent trop fort contre le soi sont éliminés.', 'Ils sortent, devenus CD4 auxiliaires, CD8 cytotoxiques ou T régulateurs.'],
    Vue: enScene(ThymusLobule),
    droite: () => (
      <>
        <Sec titre="Trois métiers"><b className="font-medium text-ink">CD4 auxiliaire</b> : coordonne, aide les lymphocytes B. <b className="font-medium text-ink">CD8 cytotoxique</b> : tue les cellules infectées. <b className="font-medium text-ink">T régulateur</b> : freine les réponses contre soi.</Sec>
        <Sec titre="Chaque cellule enseigne une partie du soi">Les cellules présentatrices du thymus ne montrent pas toutes les mêmes fragments de protéines, et ce que le lymphocyte y a vu influence encore son comportement ensuite.</Sec>
      </>
    ),
    sources: [S.klein],
  },
}

/** Les fonctions à proposer depuis une page d'organe ou de tissu. */
export const FONCTIONS_DE_ORGANE: Record<string, string[]> = {
  coeur: ['battement'], poumon: ['echanges'], rein: ['artere', 'nephron'], estomac: ['estomac', 'glande'], foie: ['lobule'], quadriceps: ['jonction'], intestin: ['transit', 'villosite'], bras: ['sang', 'thymus'],
}
export const FONCTIONS_DE_TISSU: Record<string, string[]> = {
  myocarde: ['battement'], alveole: ['echanges'], tubulaire: ['nephron'], hepatique: ['lobule'], muscle: ['jonction'], intestin: ['villosite'],
}

// ================================================================== phase 4 : plantes, bactéries, champignons

const SV = {
  wei: doi('Wei, Steudle & Tyree 1999', '10.1016/s1360-1385(99)01466-1'),
  knoblauch: doi('Knoblauch et al. 2016', '10.7554/eLife.15341'),
  adhikari: doi('Adhikari et al. 2020', '10.1007/s11103-020-00987-z'),
  liyang: doi('Li & Yang 2020', '10.3389/fpls.2020.590307'),
  xu: doi('Xu et al. 2022', '10.1093/hr/uhac150'),
  geldner: doi('Geldner 2013', '10.1146/annurev-arplant-050312-120050'),
  robbins: doi('Robbins et al. 2014', '10.1104/pp.114.244871'),
  zoulias: doi('Zoulias et al. 2018', '10.1042/BCJ20170413'),
  daloso: doi('Daloso et al. 2017', '10.1111/nph.14823'),
  mahone: doi('Mahone & Goley 2020', '10.1242/jcs.237057'),
  virolle: doi('Virolle et al. 2020', '10.3390/genes11111239'),
  flemming: doi('Flemming & Wingender 2010', '10.1038/nrmicro2415'),
  riley: doi('Riley et al. 2020', '10.15698/mic2021.01.739'),
  egan: doi('Egan et al. 2020', '10.1038/s41579-020-0366-3'),
  riq13: doi('Riquelme 2013', '10.1146/annurev-micro-092412-155652'),
  riq18: doi('Riquelme et al. 2018', '10.1128/MMBR.00068-17'),
  shi: doi('Shi et al. 2023', '10.1146/annurev-arplant-061722-090342'),
}

// ------------------------------------------------------------------ les sèves

/** Les deux sèves : la plante entière (le lis de départ), puis le faisceau, cellule par cellule. */
function ChaineSeves(v: VueProps) {
  return (
    <div className="flex h-full w-full gap-2 max-[1023px]:flex-col">
      <Maillon titre="1 · La plante entière" legende="bleu : sève brute, monte · or : sève élaborée, va vers ce qui consomme" className="min-h-[380px]" style={{ flex: 0.85 }}>
        <VuePlanteSeves etape={v.etape} />
      </Maillon>
      <Fleche facteur="× 2 000" />
      <Maillon titre="2 · Le faisceau, en long" legende="la planche Xylème : les cellules se forment, l’eau monte, le sucre descend" actif className="min-h-[380px]" style={{ flex: 1.35 }}>
        <FaisceauVivant etape={v.etape} />
      </Maillon>
    </div>
  )
}

// ------------------------------------------------------------------ la double fécondation


// ------------------------------------------------------------------ la reproduction asexuée


// ------------------------------------------------------------------ l'absorption racinaire


// ------------------------------------------------------------------ les stomates

/**
 * Les stomates en deux temps : à gauche la feuille réelle en 3D, avec l'endroit
 * montré (la face inférieure) ; à droite le fonctionnement, dessiné en bloc
 * comme une tranche de feuille vue par-dessous : la coupe en façade, la face
 * inférieure couverte de stomates, la tranche sur le côté.
 */
function ChaineStomates(v: VueProps) {
  return (
    <div className="flex h-full w-full gap-2 max-[1023px]:flex-col">
      <Maillon titre="1 · La feuille" legende="les stomates sont surtout sur la face inférieure" className="min-h-[260px]" style={{ flex: 0.8 }}>
        <Vue3D><Organe3D url={PLANTE_GLB} garder={['Feuille_4']} etiquette="face inférieure · stomates" angle={0.3}
          loupe={(b) => new Vector3(b.min.x + (b.max.x - b.min.x) * 0.5, b.min.y + (b.max.y - b.min.y) * 0.45, b.min.z + (b.max.z - b.min.z) * 0.5)} /></Vue3D>
      </Maillon>
      <Fleche facteur="× 300" />
      <Maillon titre="2 · Une tranche de feuille, puis un stomate" actif className="min-h-[360px]" style={{ flex: 1.5 }}>
        <Illustre><VueStomates {...v} /></Illustre>
      </Maillon>
    </div>
  )
}

const PLANTE_GLB = '/models/plant/plante.glb'
/** Le bloc : la coupe en façade (réduite), la face inférieure et la tranche en perspective cavalière. */
const BLOC = { sx: 0.68, sy: 0.88, x0: 40, kx: 0.5, ky: 0.32, prof: 210 }

function VueStomates({ etape, p, t }: VueProps) {
  const ouvert = etape === 0 ? 0.2 : etape === 1 ? 0.2 + 0.8 * p : etape === 4 ? 1 - p : 1
  const { sx, sy, x0, kx, ky, prof } = BLOC
  const droite = x0 + 780 * sx            // bord droit de la façade
  const bas = 334 * sy                    // bord inférieur de la façade
  const xStomate = x0 + 400 * sx          // le stomate coupé, au bord de la face inférieure
  // les stomates de la face inférieure, en coordonnées (x le long de la coupe, z en profondeur)
  const stomates: [number, number][] = [[xStomate, 14], [110, 60], [200, 130], [330, 95], [430, 170], [520, 55], [250, 30], [470, 110], [140, 175], [370, 190]]
  const garde = (x: number, z: number, k: number, fort: boolean) => {
    const o = 2 + 4.5 * ouvert
    return (
      <g key={k}>
        <ellipse cx={x - o - 5} cy={z} rx="6.5" ry="11" fill={fort ? '#86AE70' : '#A3C28E'} stroke="#5E8A4E" strokeWidth="0.8" />
        <ellipse cx={x + o + 5} cy={z} rx="6.5" ry="11" fill={fort ? '#86AE70' : '#A3C28E'} stroke="#5E8A4E" strokeWidth="0.8" />
        <ellipse cx={x} cy={z} rx={Math.max(0.6, o * 0.9)} ry={7 * (0.4 + 0.6 * ouvert)} fill="#2F3B2A" opacity="0.75" />
      </g>
    )
  }
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Tranche de feuille vue par-dessous et stomate, étape ${etape + 1} sur 5 : ouverture, entrée du CO₂, transpiration, fermeture.`}>
      <OmbreSol cx={x0 + 390 * sx + 60} cy={bas + prof * ky + 22} rx={330} ry={12} />
      {/* la face inférieure de la feuille : épiderme, nervures parallèles, stomates */}
      <g transform={`matrix(1 0 ${kx} ${ky} 0 ${bas})`}>
        <rect x={x0} y="0" width={780 * sx} height={prof} fill="#DCE7C8" stroke="#8FA87A" strokeWidth="1" />
        {Array.from({ length: 14 }, (_, i) => <line key={'l' + i} x1={x0 + i * 38} y1="0" x2={x0 + i * 38} y2={prof} stroke="#B8CBA0" strokeWidth="0.8" />)}
        {Array.from({ length: 9 }, (_, j) => <line key={'c' + j} x1={x0} y1={j * 24} x2={droite} y2={j * 24} stroke="#B8CBA0" strokeWidth="0.8" />)}
        {[78, 158].map((z) => <rect key={z} x={x0} y={z} width={780 * sx} height="12" fill="#C7D8AE" opacity="0.9" />)}
        {stomates.map(([x, z], i) => garde(x, z, i, i === 0))}
        <ellipse cx={xStomate} cy={14} rx="26" ry="20" fill="none" stroke={CORAIL} strokeWidth="2" strokeDasharray="4 3" />
      </g>
      {/* la tranche : les mêmes couches, vues de côté */}
      <g transform={`matrix(${kx} ${ky} 0 1 ${droite} 0)`}>
        <rect x="0" y={40 * sy} width={prof} height={30 * sy} fill="#EEF2DE" stroke="#8FA87A" strokeWidth="0.8" />
        <rect x="0" y={70 * sy} width={prof} height={116 * sy} fill="#7FAE68" stroke="#5E8A4E" strokeWidth="0.8" />
        <rect x="0" y={186 * sy} width={prof} height={120 * sy} fill="#D5E3BF" stroke="#8FA87A" strokeWidth="0.8" />
        <rect x="0" y={306 * sy} width={prof} height={28 * sy} fill="#EEF2DE" stroke="#8FA87A" strokeWidth="0.8" />
      </g>
      {/* la coupe, en façade */}
      <g transform={`translate(${x0} 0) scale(${sx} ${sy}) translate(-20 0)`}>
        <rect x="20" y="40" width="760" height="8" fill="#E2E8C8" stroke={INK} strokeWidth="0.8" />
        {Array.from({ length: 19 }, (_, i) => <rect key={i} x={20 + i * 40} y="48" width="40" height="22" fill="#F4F6E9" stroke={INK} strokeWidth="0.8" />)}
        {Array.from({ length: 25 }, (_, i) => (
          <g key={i}><Cellule x={37 + i * 30.4} y={127} w={26} h={110} r={10} couleur="#A9C796" noyau={false} />
            {Array.from({ length: 5 }, (_, j) => <Sphere key={j} x={31 + i * 30.4 + (j % 2) * 12} y={86 + j * 20} r={4.2} couleur={etape >= 2 && etape <= 3 ? '#2E6B22' : '#3F7A32'} contour={false} />)}</g>
        ))}
        <rect x="20" y="186" width="760" height="120" fill="#F7F8EE" />
        {[[60, 220], [140, 250], [230, 214], [520, 230], [620, 260], [700, 220], [100, 286], [600, 290]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="26" ry="18" fill="#B9D0A4" stroke={INK} strokeWidth="0.8" />)}
        {Array.from({ length: 19 }, (_, i) => (i === 9 ? null : <rect key={i} x={20 + i * 40} y="306" width="40" height="22" fill="#F4F6E9" stroke={INK} strokeWidth="0.8" />))}
        <path d={`M380 306 C380 ${330} ${400 - 14 * ouvert} 330 ${400 - 14 * ouvert} 306 Z`} fill="#9DBB8A" stroke={INK} />
        <path d={`M420 306 C420 330 ${400 + 14 * ouvert} 330 ${400 + 14 * ouvert} 306 Z`} fill="#9DBB8A" stroke={INK} />
        <rect x="20" y="328" width="760" height="6" fill="#E2E8C8" stroke={INK} strokeWidth="0.8" />
        {etape === 0 && [100, 300, 500, 700].map((x) => <path key={x} d={`M${x} 0 L${x} 36`} stroke={JAUNE} strokeWidth="5" />)}
        {etape >= 2 && etape <= 3 && Array.from({ length: 5 }, (_, i) => { const f = (t * 0.5 + i / 5) % 1; return <Molecule key={i} x={400 + (i - 2) * 30 * f} y={400 - f * 240} type="co2" /> })}
        {etape === 2 && Array.from({ length: 4 }, (_, i) => { const f = (t * 0.5 + i / 4) % 1; return <Molecule key={'o' + i} x={300 + i * 60} y={160 + f * 40} type="o2" /> })}
        {etape === 3 && Array.from({ length: 5 }, (_, i) => { const f = (t * 0.6 + i / 5) % 1; return <g key={'h' + i} opacity={1 - f * 0.6}><Sphere x={400 + (i - 2) * 12} y={320 + f * 120} r={5} couleur="#9CC3E6" /></g> })}
      </g>
      <g fontSize="12.5" fill={INK}>
        <text x={droite + 14} y={44}>épiderme du dessus</text>
        <text x={droite + 30} y={130} fill="#2C4F22" fontWeight="700">palissadique</text>
        <text x={droite + 62} y={232}>lacuneux · air</text>
        <text x={droite + 92} y={318}>épiderme du dessous</text>
        <text x={x0 + 4} y={bas + prof * ky + 18} fill="#4A514E">face inférieure, vue par-dessous : couverte de stomates</text>
      </g>
      {/* le stomate entouré, vu de dessous et agrandi */}
      <path d={`M${xStomate + 12} ${bas + 20} C ${xStomate + 120} ${bas + 40} 640 ${bas + 60} 660 ${bas + 92}`} fill="none" stroke={CORAIL} strokeWidth="1.4" strokeDasharray="4 3" />
      <g transform={`translate(680 ${bas + 146}) scale(0.78)`}>
        <ellipse cx="0" cy="6" rx="80" ry="74" fill="#E4EDD5" stroke="#B8CBA0" />
        <path d={`M${-50 - 6 * ouvert} 0 C${-50 - 6 * ouvert} -60 ${-4 - 8 * ouvert} -64 ${-4 - 8 * ouvert} 0 C${-4 - 8 * ouvert} 64 ${-50 - 6 * ouvert} 60 ${-50 - 6 * ouvert} 0 Z`} fill="#9DBB8A" stroke={INK} strokeWidth="1.5" />
        <path d={`M${50 + 6 * ouvert} 0 C${50 + 6 * ouvert} -60 ${4 + 8 * ouvert} -64 ${4 + 8 * ouvert} 0 C${4 + 8 * ouvert} 64 ${50 + 6 * ouvert} 60 ${50 + 6 * ouvert} 0 Z`} fill="#9DBB8A" stroke={INK} strokeWidth="1.5" />
        {(etape === 1 || etape === 4) && [0, 1, 2].map((k) => <Sphere key={k} x={(k - 1) * 30} y={etape === 1 ? -70 + 50 * p : -20 - 50 * p} r={5} couleur={VIOLET} />)}
        {[-1, 1].map((c) => [0, 1, 2, 3].map((j) => <Sphere key={`${c}${j}`} x={c * (26 + 6 * ouvert)} y={-36 + j * 24} r={4} couleur="#3F7A32" contour={false} />))}
      </g>
      <g fontSize="12.5" fill={INK}>
        <text x="40" y="440" fontWeight="700">Le stomate entouré, agrandi</text>
        <text x="40" y="460">{ouvert > 0.6 ? 'ouvert : cellules de garde gonflées' : 'fermé : cellules de garde affaissées'}</text>
        <text x="40" y="480" fill="#5A3F86">violet : ions potassium (K⁺)</text>
        <text x="330" y="440" fill="#4A514E">gris : CO₂ qui entre</text><text x="330" y="460" fill="#3B6E2C">vert : O₂ produit</text><text x="330" y="480" fill="#2F5389">bleu clair : vapeur d’eau</text>
      </g>
    </svg>
  )
}

// ------------------------------------------------------------------ la vie d'une bactérie


// ------------------------------------------------------------------ l'hyphe


// ------------------------------------------------------------------ la mycorhize

/** Un arbuscule : le champignon se ramifie en buisson dans une cellule de la racine, sans percer sa membrane. */


// ------------------------------------------------------------------ registre phase 4

Object.assign(FONCTIONS, {
  seves: {
    key: 'seves', organe: 'tige', tissu: 'xyleme', fil: 'Végétal · tige · faisceau', titre: 'Les deux sèves',
    chapo: 'L’eau monte par le xylème, tirée d’en haut. Les sucres descendent par le phloème, poussés par la pression.',
    echelle: 'échelle 01 → 03 · accéléré', duree: 2.6,
    etapes: ['Transpiration : l’eau s’évapore par les stomates des feuilles.', 'Cela tire sur la colonne d’eau du xylème (tension) ; les molécules d’eau restent liées entre elles (cohésion).',
      'L’eau et les sels montent depuis les racines, sans que la plante dépense d’énergie pour les pousser.',
      'Dans la feuille, les sucres sont chargés dans le phloème ; l’eau suit par osmose et la pression monte.',
      'Cette pression pousse la sève élaborée vers les organes qui consomment : racines, fruits, bourgeons.'],
    Vue: ChaineSeves,
    droite: (e: number) => (
      <>
        <Sec titre={e <= 2 ? 'Cohésion-tension' : 'Le flux de pression (Münch)'}>{e <= 2 ? 'La force vient d’en haut : l’évaporation dans les feuilles met la colonne d’eau sous tension, et la cohésion des molécules d’eau la fait monter jusqu’au sommet des arbres.' : 'Les sucres entrent dans le phloème de la feuille, l’eau suit et crée une pression ; elle chute là où les sucres sont consommés. Des mesures directes sur des plantes entières soutiennent ce modèle.'}</Sec>
        <Sec titre="Deux tissus très différents">Le xylème conduit dans des cellules mortes aux parois renforcées de lignine. Le phloème conduit dans des tubes criblés vivants, entretenus par leurs cellules compagnes.</Sec>
      </>
    ),
    sources: [SV.wei, SV.knoblauch],
  },
  fecondation: {
    key: 'fecondation', organe: 'fleur', tissu: 'sporogene', fil: 'Végétal · fleur · ovule', titre: 'La double fécondation',
    chapo: 'Le pollen pousse un tube jusqu’à l’ovule et y livre deux spermatozoïdes. Chacun féconde une cellule différente.',
    echelle: 'échelle 02 → 04 · ralenti', duree: 2.6,
    etapes: ['Le grain de pollen se pose sur le stigmate et germe.', 'Le tube pollinique descend le style, guidé jusqu’à l’ovule.',
      'Il entre par le micropyle et libère ses deux spermatozoïdes, qui ne nagent pas : le tube les transporte.',
      'Un spermatozoïde féconde l’oosphère : c’est le zygote, futur embryon (2n).',
      'L’autre féconde la cellule centrale : elle donnera l’albumen, la réserve de la graine (3n).',
      'L’ovule devient graine, l’ovaire devient fruit.'],
    Vue: enScene(DoubleFecondation),
    droite: () => (
      <>
        <Sec titre="Propre aux plantes à fleurs">Chez les animaux, un seul spermatozoïde féconde un seul ovule. Ici, deux fécondations ont lieu dans le même ovule.</Sec>
        <Sec titre="L’albumen">Issu de la cellule centrale, la plus grande cellule du sac embryonnaire, il nourrit l’embryon. Dans les céréales, c’est l’essentiel de ce que nous mangeons. Il est 3n chez la plupart des plantes, 5n chez le lis.</Sec>
        <Sec titre="Chez le lis">Le style est creux : plusieurs tubes y font la course, collés à une matrice sécrétée par ses cellules.</Sec>
        <Sec titre="Gènes">LURE : le signal des synergides qui attire le tube (Arabidopsis). GCS1/HAP2 : la fusion des gamètes.</Sec>
        <Sec titre="Avant, après"><Link to="/planche/sac-embryonnaire" className="text-accent underline">Le gamète femelle</Link>, puis <Link to="/planche/fruit" className="text-accent underline">du pistil au fruit</Link>.</Sec>
      </>
    ),
    sources: [SV.adhikari, SV.liyang, doi('Dresselhaus et al. 2016', '10.1016/j.cub.2015.12.032'), doi('Park et al. 2000', '10.1105/tpc.12.1.151')], suite: { to: '/fonction/asexuee', label: 'Et sans fécondation ? →' },
  },
  asexuee: {
    key: 'asexuee', organe: 'tige', fil: 'Végétal · plante entière', titre: 'Se reproduire sans fleur',
    chapo: 'Un morceau de la plante mère suffit à en faire une nouvelle, par simples mitoses.',
    echelle: 'échelle 01 · plusieurs semaines, accéléré', duree: 3,
    etapes: ['Stolon : une tige court au sol et s’enracine plus loin.', 'Tubercule : chaque « œil » d’une pomme de terre donne une nouvelle plante.',
      'Bouture : un fragment de tige fait pousser des racines.', 'Apomixie : une graine se forme sans fécondation ; l’embryon est un clone de la mère.'],
    Vue: enScene(SansFleurPage),
    droite: () => (
      <>
        <Sec titre="La mitose">Une cellule se divise en deux cellules identiques : <Link to="/division?mode=mitose" className="text-accent underline">voir la mitose</Link>.</Sec>
        <Sec titre="Ce qui change">Sexuée : les gènes des deux parents se mélangent, chaque graine est unique. Asexuée : la fille a les mêmes gènes que la mère.</Sec>
        <Sec titre="Utile en agriculture">L’apomixie existe naturellement chez plus de 400 espèces ; l’introduire dans les cultures permettrait de fixer une variété intéressante.</Sec>
        <Sec titre="Le revers">Tous les clones partagent les mêmes faiblesses : un même pathogène peut tous les atteindre.</Sec>
      </>
    ),
    correction: 'Il n’y a pas de fécondation dans la reproduction asexuée : ni pollen, ni oosphère fécondée. Même l’apomixie produit sa graine sans fécondation de l’oosphère.',
    sources: [SV.xu], suite: { to: '/fonction/fecondation', label: '← Comparer : la double fécondation' },
  },
  absorption: {
    key: 'absorption', organe: 'racine', tissu: 'meristeme', fil: 'Végétal · racine · tissu', titre: 'Absorber et filtrer',
    chapo: 'La racine absorbe l’eau et les sels par ses poils, puis les filtre à l’endoderme avant de les envoyer vers la tige.',
    echelle: 'échelle 03 · ≈ 1 mm', duree: 2.6,
    etapes: ['Les poils absorbants multiplient la surface au contact du sol.', 'L’eau et les sels avancent dans le cortex, entre les cellules ou à travers elles.',
      'À l’endoderme, la bande de Caspary bloque le passage entre les cellules.', 'Tout doit traverser une cellule vivante : la plante choisit ce qui entre.',
      'L’eau et les sels arrivent au xylème et montent vers la tige.'],
    Vue: enScene(RacineCoupe),
    droite: () => (
      <>
        <Sec titre="Une barrière très ancienne">Les racines des fougères et des plantes à fleurs ont un endoderme à bande de Caspary depuis environ 400 millions d’années. Il protège aussi des pathogènes du sol.</Sec>
        <Sec titre="Un centre de communication">Hormones et vagues de calcium passent par l’endoderme, qui intervient aussi dans la symbiose avec les champignons.</Sec>
      </>
    ),
    sources: [SV.geldner, SV.robbins], suite: { to: '/fonction/mycorhize', label: 'Les champignons des racines →' },
  },
  stomates: {
    key: 'stomates', organe: 'feuille', tissu: 'stomates', fil: 'Végétal · feuille · tissu', titre: 'Respirer par les stomates',
    chapo: 'Ouvrir les stomates fait entrer le CO₂ de la photosynthèse, mais laisse sortir l’eau. La plante règle ce compromis en permanence.',
    echelle: 'échelle 03 · ≈ 0,3 mm', duree: 2.6,
    etapes: ['La lumière atteint les chloroplastes du parenchyme palissadique.', 'Les cellules de garde accumulent du potassium : l’eau entre, elles gonflent et le pore s’ouvre.',
      'Le CO₂ entre et rejoint les chloroplastes ; la photosynthèse fabrique des sucres et libère de l’O₂.', 'En même temps, la vapeur d’eau sort : c’est la transpiration.',
      'En cas de sécheresse, le potassium ressort, les cellules s’affaissent et le pore se ferme.'],
    Vue: ChaineStomates,
    droite: () => (
      <>
        <Sec titre="Le moteur : l’osmose">Le potassium, accompagné du malate, s’accumule dans la vacuole des cellules de garde ; l’eau suit et les fait gonfler. Sa sortie referme le pore.</Sec>
        <Sec titre="Combien de stomates">Leur densité est fixée pendant la croissance de la feuille, selon l’environnement, par une chaîne de signaux entre cellules.</Sec>
      </>
    ),
    sources: [SV.daloso, SV.zoulias], suite: { to: '/fonction/seves', label: 'Où va l’eau qui sort ? Les sèves →' },
  },
  bacterie: {
    key: 'bacterie', organe: 'biofilm', tissu: 'biofilm', fil: 'Bactérie · cellule', titre: 'La vie d’une bactérie',
    chapo: 'Se diviser, échanger des gènes, vivre en communauté, résister en dormant : quatre fonctions, quatre animations.',
    echelle: 'échelle 04 · µm · accéléré', duree: 3,
    etapes: ['Division binaire : l’anneau FtsZ se forme au milieu et la cellule se coupe en deux clones.', 'Conjugaison : un plasmide passe d’une cellule à l’autre par contact direct.',
      'Biofilm : collées à une surface, les cellules fabriquent leur matrice.', 'Sporulation : une forme dormante, très résistante, qui attend son heure.'],
    Vue: Bacterie3D,
    droite: (e: number) => (
      <>
        <Sec titre={['La paroi', 'Pas une reproduction', 'La matrice', 'Se réveiller'][e]}>{[
          'Le filet de peptidoglycane qui entoure la cellule est agrandi puis refermé au milieu par les enzymes que l’anneau FtsZ rassemble.',
          'La conjugaison ne crée pas de nouvelle cellule : elle fait circuler des gènes, dont ceux de la résistance aux antibiotiques, surtout dans les biofilms.',
          'Sucres, protéines, ADN et lipides : la matrice tient la communauté et garde ses enzymes près des cellules, comme un système digestif externe.',
          'Une spore sent le retour de conditions favorables et redevient une cellule active.'][e]}</Sec>
      </>
    ),
    sources: [SV.mahone, SV.egan, SV.virolle, SV.flemming, SV.riley],
  },
  hyphe: {
    key: 'hyphe', organe: 'mycelium', tissu: 'hyphe', fil: 'Champignon · hyphe · cellule', titre: 'Pousser par la pointe',
    chapo: 'Un tube qui ne grandit que par son extrémité. Tout le matériel de construction y est livré en continu.',
    echelle: 'échelle 04 · ≈ 10 µm de large', duree: 2.6,
    etapes: ['Des vésicules chargées d’enzymes de paroi sont fabriquées.', 'Elles roulent vers la pointe sur les microtubules et l’actine.',
      'Elles s’accumulent au Spitzenkörper, le centre de tri de l’apex.', 'Elles fusionnent avec la membrane : la paroi de chitine s’étend.',
      'Derrière la pointe, une branche part : le réseau du mycélium s’étend.'],
    Vue: enScene(HyphePointe),
    droite: () => (
      <>
        <Sec titre="Le gouvernail">La position du Spitzenkörper décide où les vésicules fusionnent, donc dans quelle direction l’hyphe pousse.</Sec>
        <Sec titre="Pas toutes pareilles">Les grosses et les petites vésicules ne portent pas les mêmes enzymes ; elles se rangent en couches dans le Spitzenkörper.</Sec>
        <Sec titre="De la spore au mycélium">Une spore germe en un filament. En se ramifiant et en fusionnant, les hyphes tissent le mycélium, le vrai corps du champignon : il explore le sol et partage ses ressources.</Sec>
        <Sec titre="Gènes">Chitine synthases (CHS), myosines et kinésines du transport vers la pointe.</Sec>
      </>
    ),
    sources: [SV.riq13, SV.riq18], suite: { to: '/fonction/mycorhize', label: 'Le mycélium et les racines →' },
  },
  mycorhize: {
    key: 'mycorhize', organe: 'mycorhize', tissu: 'arbuscule', fil: 'Champignon · racine · symbiose', titre: 'Le marché des racines',
    chapo: 'Le champignon prolonge la racine dans le sol. Il livre phosphore et azote ; la plante paie en carbone.',
    echelle: 'échelle 03 · ≈ 0,2 mm', duree: 2.6,
    etapes: ['Les hyphes explorent le sol bien au-delà des racines.', 'Elles entrent dans la racine et forment, dans les cellules du cortex, des arbuscules très ramifiés.',
      'Le champignon livre le phosphore et l’azote du sol.', 'La plante lui donne du carbone issu de sa photosynthèse.',
      'La plante règle l’échange selon ses besoins : elle freine la symbiose quand elle a assez de nutriments.'],
    Vue: enScene(MarcheDesRacines),
    droite: () => (
      <>
        <Sec titre="Un marché régulé">La plante ajuste localement et à distance la colonisation selon son état nutritif : une symbiose « de marché » qui reste stable.</Sec>
        <Sec titre="À l’échelle de l’écosystème">Ces échanges pèsent sur le cycle du carbone du sol et la santé des plantes ; on les étudie comme biofertilisants.</Sec>
      </>
    ),
    sources: [SV.shi],
  },
} as Record<string, Fonction>)

Object.assign(FONCTIONS_DE_ORGANE, {
  tige: ['seves', 'asexuee'], fleur: ['fecondation', 'asexuee'], racine: ['absorption'], feuille: ['stomates'],
  biofilm: ['bacterie'], colonie: ['bacterie'], mycelium: ['hyphe', 'mycorhize'], carpophore: ['hyphe'], mycorhize: ['mycorhize'],
})
Object.assign(FONCTIONS_DE_TISSU, {
  xyleme: ['seves'], sporogene: ['fecondation'], meristeme: ['absorption'], stomates: ['stomates'], parenchyme: ['stomates'],
  biofilm: ['bacterie'], coli: ['bacterie'], hyphe: ['hyphe'], arbuscule: ['mycorhize'],
})

// ================================================================== phase 5 : la réplication de l'ADN, en 3D

function VueReplication({ etape, t, option }: VueProps) {
  horlogeFourche.t = t
  horlogeFourche.etape = etape
  horlogeFourche.bacterie = option === 1
  return (
    <Stage3D fit={false} controls className="h-full w-full" maxDistance={30}>
      <Fourche3D etape={etape} bacterie={option === 1} />
    </Stage3D>
  )
}

FONCTIONS.gene = {
  key: 'gene', organe: 'intestin', tissu: 'intestin', fil: 'Molécule · noyau puis cytoplasme', titre: 'Du gène à la protéine',
  chapo: 'La réplication copie tout l’ADN, introns compris. Les introns ne comptent qu’au moment de lire un gène : on les recopie, puis on les retire.',
  echelle: 'échelle 05 · ≈ 10 nm · très ralenti', duree: 4,
  etapes: [
    'Transcription : l’ARN polymérase II avance sur le gène et le recopie en ARN pré-messager, exons et introns compris.',
    'Épissage : le spliceosome découpe chaque intron en boucle, un lasso, et soude les exons bout à bout.',
    'Maturation : une coiffe à l’avant, une queue poly-A à l’arrière. L’ARN messager sort du noyau par un pore.',
    'Traduction : un ribosome lit l’ARN messager trois lettres à la fois ; les ARN de transfert apportent les acides aminés, qui s’enchaînent.',
  ],
  Vue: ({ etape, p, option }) => <GeneProteine3D etape={etape} p={p} option={option} />,
  options: { titre: 'Exon 3', choix: ['Garder', 'Sauter'], textes: [
    'Les quatre exons sont gardés : la protéine contient les quatre parties, dans l’ordre.',
    'L’exon 3 part avec les introns qui l’entourent : l’ARN messager est plus court, et la protéine n’a pas la partie corail. C’est l’épissage alternatif.',
  ] },
  droite: (e) => (
    <>
      <Sec titre="En gros plan">Chaque étape, au niveau des molécules : <Link to="/fonction/transcription" className="text-accent underline">la transcription</Link>, <Link to="/fonction/traduction" className="text-accent underline">la traduction</Link>, puis <Link to="/fonction/golgi" className="text-accent underline">la maturation dans le Golgi</Link>.</Sec>
      <Sec titre={e <= 1 ? 'Exons et introns' : e === 2 ? 'Pourquoi la coiffe et la queue' : 'Le code'}>{e <= 1
        ? 'Les exons portent la recette ; les introns sont des passages recopiés puis retirés. Un gène humain compte en moyenne huit exons et sept introns.'
        : e === 2
          ? 'La coiffe et la queue poly-A protègent l’ARN messager, l’aident à sortir du noyau et à être reconnu par le ribosome.'
          : 'Chaque groupe de trois lettres, un codon, désigne un acide aminé. La chaîne se replie ensuite en protéine : ici, la couleur de chaque partie vient de son exon.'}</Sec>
      <Sec titre="Un gène, plusieurs protéines">Selon les exons gardés, un même gène donne plusieurs ARN messagers : en moyenne trois ou plus chez l’humain. Essaie l’option « Sauter ».</Sec>
      <Sec titre="Dans l’intestin">Un entérocyte lit sans cesse le gène du transporteur SGLT1 : la protéine, une fois faite, est triée par le Golgi et posée dans la membrane, où elle absorbe le glucose.</Sec>
    </>
  ),
  sources: [
    doi('Wilkinson et al. 2020', '10.1146/annurev-biochem-091719-064225'),
    doi('Lee & Rio 2015', '10.1146/annurev-biochem-060614-034316'),
  ],
  suite: { to: '/fonction/replication', label: 'La réplication de l’ADN →' },
}

FONCTIONS.replication = {
  key: 'replication', organe: 'intestin', tissu: 'intestin', fil: 'Molécule · ADN · fourche de réplication', titre: 'La réplication de l’ADN',
  chapo: 'Avant chaque division, la cellule copie ses deux brins à la fois. Une machine de plus de vingt protéines, le réplisome, ouvre la double hélice et la recopie.',
  echelle: 'échelle 05 · ≈ 50 nm · très ralenti', duree: 3,
  etapes: [
    'L’hélicase CMG ouvre la double hélice en avançant le long d’un seul brin ; l’hélice parentale se déroule en entrant.',
    'Les protéines RPA recouvrent l’ADN simple brin pour le protéger.',
    'Brin avancé : l’ADN polymérase ε le copie en continu, dans le sens où la fourche s’ouvre.',
    'Brin retardé : la primase (polymérase α) pose une courte amorce d’ARN (en rouge).',
    'L’ADN polymérase δ allonge l’amorce dans le sens opposé à la fourche : c’est un fragment d’Okazaki.',
    'Arrivée au fragment précédent : son amorce est déplacée en rabat, coupée, puis la ligase soude les deux fragments.',
  ],
  Vue: VueReplication,
  options: { titre: 'Organisme', choix: ['Eucaryote', 'Bactérie'], textes: [
    'Chez les eucaryotes, les fragments d’Okazaki sont courts : leur longueur suit l’espacement des nucléosomes.',
    'Chez les bactéries, ils mesurent environ 1 200 nucléotides. Les noms changent : l’hélicase DnaB, la primase DnaG, la polymérase III sur les deux brins, la protéine SSB à la place de la RPA ; la polymérase I retire les amorces avant la ligase.',
  ] },
  droite: () => (
    <>
      <Sec titre="Pourquoi deux façons de copier">Les polymérases ne savent allonger un brin que dans un seul sens. Sur un brin, elles suivent la fourche ; sur l’autre, elles doivent repartir à chaque fois : d’où les fragments.</Sec>
      <Sec titre="Le réplisome eucaryote">Une hélicase CMG de 11 sous-unités, la polymérase α avec sa primase, la polymérase ε (brin avancé), la polymérase δ (brin retardé), l’anneau PCNA qui les tient sur l’ADN, et la RPA qui protège le simple brin.</Sec>
      <Sec titre="À l’échelle">1 unité de la scène = 1 nm. La double hélice fait 2 nm de large et un tour tous les 3,4 nm. Les couleurs des barreaux sont les quatre bases : A, T, G, C.</Sec>
    </>
  ),
  sources: [
    doi('Zhang & O’Donnell 2016', '10.1016/bs.enz.2016.03.004'),
    doi('Balakrishnan & Bambara 2013', '10.1101/cshperspect.a010173'),
    doi('O’Donnell, Langston & Stillman 2013', '10.1101/cshperspect.a010108'),
  ],
  suite: { to: '/fonction/transcription', label: 'La transcription →' },
}

// ================================================================== au niveau moléculaire : transcription, traduction, Golgi

function VueTranscription({ etape, p, t, option }: VueProps) {
  horlogeMol.t = t; horlogeMol.p = p; horlogeMol.etape = etape
  return (
    <Stage3D fit={false} controls className="h-full w-full" maxDistance={30} camera={[0, 0.4, 11]}>
      <Transcription3D etape={etape} bacterie={option === 1} />
    </Stage3D>
  )
}

FONCTIONS.transcription = {
  key: 'transcription', organe: 'intestin', tissu: 'intestin', fil: 'Molécule · noyau · ARN polymérase II', titre: 'La transcription',
  chapo: 'Un gène est copié en ARN. L’ARN polymérase II ouvre l’ADN sur une courte bulle, lit un brin et assemble l’ARN lettre par lettre ; l’ADN se referme derrière elle.',
  echelle: 'échelle 05 · ≈ 30 nm · très ralenti', duree: 3,
  etapes: [
    'Le promoteur : la protéine TBP se pose sur la boîte TATA, les facteurs généraux s’assemblent et l’ARN polymérase II s’installe.',
    'Ouverture : la double hélice s’ouvre sur une douzaine de paires, une bulle ; le brin du bas sert de modèle.',
    'Départ : les premiers nucléotides s’enchaînent. La queue de la polymérase est phosphorylée et la polymérase quitte le promoteur.',
    'Élongation : l’ADN entre dans la pince ; l’ARN neuf reste apparié au brin modèle sur neuf paires, puis sort par un canal.',
    'Coiffe : dès que l’ARN dépasse de la polymérase, des enzymes posent une coiffe sur son bout avant.',
    'Fin : après le signal AAUAAA, l’ARN est coupé et reçoit une queue poly-A ; la polymérase se détache un peu plus loin.',
  ],
  Vue: VueTranscription,
  options: { titre: 'Organisme', choix: ['Eucaryote', 'Bactérie'], textes: [
    'Chez les eucaryotes, trois ARN polymérases se partagent les gènes ; la II lit ceux des protéines. L’ARN reçoit une coiffe et une queue, puis il est épissé avant de sortir du noyau.',
    'Chez les bactéries, une seule ARN polymérase, guidée vers le promoteur par un facteur σ qui la quitte au départ. Pas de coiffe, pas de queue : la fin vient souvent d’une épingle que forme l’ARN lui-même, et les ribosomes lisent l’ARN pendant qu’il sort.',
  ] },
  droite: (e) => (
    <>
      <Sec titre={e <= 1 ? 'Un brin modèle' : e <= 3 ? 'Ce que montre la structure' : 'Protéger le message'}>{e <= 1
        ? 'La polymérase lit le brin modèle et fabrique un ARN qui a la séquence de l’autre brin, avec U à la place de T.'
        : e <= 3
          ? 'Dans la polymérase en train de copier, l’ARN neuf reste apparié à l’ADN sur neuf paires, et les nucléotides entrent par un pore sous le site actif.'
          : 'La coiffe et la queue poly-A protègent l’ARN messager, l’aident à sortir du noyau et à être reconnu par le ribosome.'}</Sec>
      <Sec titre="La suite">L’ARN pré-messager contient encore ses introns : <Link to="/fonction/gene?etape=2" className="text-accent underline">l’épissage</Link> les retire, puis <Link to="/fonction/traduction" className="text-accent underline">la traduction</Link> lit le message.</Sec>
      <Sec titre="Dans l’intestin">Le gène de SGLT1 est lu sans cesse dans l’entérocyte : chacune de ses copies sera traduite sur le réticulum.</Sec>
    </>
  ),
  sources: [
    doi('Gnatt et al. 2001', '10.1126/science.1059495'),
    doi('Ramanathan, Robb & Chan 2016', '10.1093/nar/gkw551'),
    doi('Proudfoot 2011', '10.1101/gad.17268411'),
  ],
  suite: { to: '/fonction/traduction', label: 'La traduction →' },
}

function VueTraduction({ etape, p, t, option }: VueProps) {
  horlogeMol.t = t; horlogeMol.p = p; horlogeMol.etape = etape
  return (
    <Stage3D fit={false} controls className="h-full w-full" maxDistance={30} camera={[0, 0.6, 11]}>
      <Traduction3D etape={etape} reticulum={option === 1} />
    </Stage3D>
  )
}

FONCTIONS.traduction = {
  key: 'traduction', organe: 'intestin', tissu: 'intestin', fil: 'Molécule · ribosome · réticulum', titre: 'La traduction',
  chapo: 'Le ribosome lit l’ARN messager trois lettres à la fois. À chaque codon, un ARN de transfert apporte l’acide aminé correspondant, et la chaîne s’allonge d’un maillon.',
  echelle: 'échelle 05 · ≈ 25 nm · très ralenti', duree: 3,
  etapes: [
    'Départ : la petite sous-unité, chargée de l’ARNt de la méthionine, se pose près de la coiffe et glisse le long de l’ARN.',
    'Codon AUG : elle s’arrête au premier AUG ; la grande sous-unité la rejoint. L’ARNt de départ est au site P.',
    'Un ARNt chargé, guidé par un facteur d’élongation, entre au site A si son anticodon s’apparie au codon.',
    'Liaison peptidique : au cœur de la grande sous-unité, la chaîne passe de l’ARNt du site P à l’acide aminé du site A.',
    'Le ribosome avance d’un codon : l’ARNt vide part par le site E, celui qui porte la chaîne passe au site P.',
    'Codon stop : aucun ARNt ne le lit. Un facteur de libération entre au site A, la protéine est relâchée et le ribosome se sépare.',
  ],
  Vue: VueTraduction,
  options: { titre: 'Protéine', choix: ['Reste dans le cytoplasme', 'Part au Golgi'], textes: [
    'Sans signal particulier, la chaîne sort du tunnel dans le cytoplasme et s’y replie : c’est le cas des enzymes du cytoplasme.',
    'Si le début de la chaîne porte un signal, la particule SRP le reconnaît dès sa sortie du tunnel et amène le ribosome sur la membrane du réticulum : la chaîne entre par un canal, le translocon. De là, elle partira vers le Golgi. C’est le chemin de SGLT1.',
  ] },
  droite: (e) => (
    <>
      <Sec titre={e <= 1 ? 'Trouver le départ' : e === 3 ? 'Un ribozyme' : 'Trois sites'}>{e <= 1
        ? 'Chez les eucaryotes, la petite sous-unité examine chaque triplet depuis la coiffe, jusqu’à trouver l’AUG qui s’apparie à l’ARNt de la méthionine.'
        : e === 3
          ? 'Le site qui soude les acides aminés est fait d’ARN, pas de protéine : le ribosome est un ribozyme. Ses protéines le tiennent en forme.'
          : 'A pour l’ARNt qui arrive, P pour celui qui tient la chaîne, E pour celui qui sort. Le cycle se répète à chaque codon.'}</Sec>
      <Sec titre="La suite">Une protéine faite sur le réticulum, comme SGLT1, est ensuite <Link to="/fonction/golgi" className="text-accent underline">mûrie dans le Golgi</Link>. Le message vient de <Link to="/fonction/transcription" className="text-accent underline">la transcription</Link>.</Sec>
      <Sec titre="À l’échelle">Un ribosome mesure environ 25 nm. Dans la scène, les codons sont un peu écartés pour qu’on puisse les lire.</Sec>
    </>
  ),
  sources: [
    doi('Hinnebusch 2014', '10.1146/annurev-biochem-060713-035802'),
    doi('Nissen et al. 2000', '10.1126/science.289.5481.920'),
    doi('Akopian et al. 2013', '10.1146/annurev-biochem-072711-164732'),
  ],
  suite: { to: '/fonction/golgi', label: 'La maturation dans le Golgi →' },
}

function VueGolgi({ etape, p, t, option }: VueProps) {
  horlogeMol.t = t; horlogeMol.p = p; horlogeMol.etape = etape
  return (
    <Stage3D fit={false} controls className="h-full w-full" maxDistance={30} camera={[0, 0.6, 11]}>
      <GolgiMoleculaire3D etape={etape} option={Math.max(0, option)} />
    </Stage3D>
  )
}

FONCTIONS.golgi = {
  key: 'golgi', organe: 'intestin', tissu: 'intestin', fil: 'Molécule · Golgi · glycoprotéine', titre: 'La maturation dans le Golgi',
  chapo: 'Une protéine arrive du réticulum avec un bouquet de sucres posé en bloc. De citerne en citerne, des enzymes en retirent, en ajoutent, et lui donnent son adresse.',
  echelle: 'échelle 05 · ≈ 20 nm · ralenti', duree: 3.5,
  etapes: [
    'Dans le réticulum, l’OST pose en bloc un bouquet de 14 sucres sur une asparagine, dans un site N-X-S/T de la chaîne qui entre.',
    'Les glucosidases retirent les trois glucoses. La calnexine retient la protéine tant qu’elle n’est pas bien repliée.',
    'Golgi cis : des mannosidases taillent le bouquet.',
    'Les enzymes du lysosome reçoivent une étiquette : un mannose-6-phosphate.',
    'Golgi médian et trans : des enzymes accrochées à la membrane ajoutent les sucres un à un (GlcNAc, galactose, acide sialique, fucose).',
    'Réseau trans : chaque protéine part dans une vésicule vers son adresse. La proinsuline est coupée dans son grain de sécrétion.',
  ],
  Vue: VueGolgi,
  options: { titre: 'Protéine suivie', choix: ['SGLT1', 'Enzyme du lysosome', 'Proinsuline'], textes: [
    'SGLT1, le transporteur du glucose de l’intestin : son bouquet est taillé puis complété en sucres « complexes » ; il part vers la membrane de la bordure en brosse.',
    'Une enzyme du lysosome garde un bouquet riche en mannose, qui reçoit l’étiquette mannose-6-phosphate ; un récepteur la reconnaît et l’envoie vers le lysosome. Sans étiquette, elle partirait dehors.',
    'La proinsuline n’a pas de site N-X-S/T : elle traverse sans bouquet de sucres. Son tour vient à la sortie, quand des enzymes la coupent dans le grain de sécrétion de la cellule β : l’insuline d’un côté, le peptide C de l’autre.',
  ] },
  droite: (e) => (
    <>
      <Sec titre={e <= 1 ? 'Des sucres, pas de l’ADN' : e === 3 ? 'Une adresse par protéine' : 'Un même départ'}>{e <= 1
        ? 'Le Golgi travaille sur des protéines déjà fabriquées. L’ADN reste dans le noyau, et l’ARN mûrit aussi dans le noyau : le Golgi ne touche ni à l’un ni à l’autre.'
        : e === 3
          ? 'Vers la membrane (transporteurs, récepteurs), vers le lysosome (enzymes), ou dehors (hormones, enzymes digestives). Une erreur d’adresse livre la protéine au mauvais endroit.'
          : 'Toutes les glycoprotéines reçoivent le même bouquet dans le réticulum ; ce que le Golgi en fait dépend de la protéine et de la cellule.'}</Sec>
      <Sec titre="Les couleurs des sucres">Bleu foncé : GlcNAc · vert : mannose · bleu clair : glucose · jaune : galactose · violet : acide sialique · rouge : fucose · orange : phosphate.</Sec>
      <Sec titre="Le Golgi entier">Dans <Link to="/cellule" className="text-accent underline">la cellule</Link>, survole le Golgi : on y voit ses citernes, les vésicules et les trois routes de sortie.</Sec>
    </>
  ),
  sources: [
    doi('Aebi 2013', '10.1016/j.bbamcr.2013.04.001'),
    doi('Braulke & Bonifacino 2009', '10.1016/j.bbamcr.2008.10.016'),
    doi('Steiner 2011', '10.1007/978-1-61779-204-5_1'),
  ],
  suite: { to: '/membrane', label: 'La membrane, où beaucoup arrivent →' },
}
