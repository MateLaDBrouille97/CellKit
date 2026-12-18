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
import { Tube, Sphere, Globule, Cellule, Molecule, Etiquette, Bandeau, OmbreSol } from '@/components/d2/kit'
import { Fourche3D, horlogeFourche } from '@/components/Fourche3D'
import { Transcription3D } from '@/components/fonction/Transcription3D'
import { Traduction3D } from '@/components/fonction/Traduction3D'
import { GolgiMoleculaire3D } from '@/components/fonction/GolgiMoleculaire3D'
import { horlogeMol } from '@/components/fonction/KitMolecules'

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
const ROUGE = '#C8453A'
const BLEU = '#2F7FC1'
const JAUNE = '#E2B23A'
const VERT = '#4E9A4E'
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
/** Un point le long d'une ligne brisée, s entre 0 et 1. */
function surChemin(pts: [number, number][], s: number): [number, number] {
  const L: number[] = [0]
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const d = clamp(s) * L[L.length - 1]
  let i = 1
  while (i < L.length - 1 && L[i] < d) i++
  const f = (d - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1])
  return [lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)]
}
const poly = (pts: [number, number][]) => pts.map((q) => q.join(',')).join(' ')
function Sec({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="mt-4 border-t border-hairline pt-3">
      <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{titre}</div>
      <div className="text-[12.5px] leading-snug text-ink-soft">{children}</div>
    </div>
  )
}
function Legende({ items }: { items: [string, string][] }) {
  return (
    <g fontSize="12" fill="#4A514E">
      {items.map(([c, l], i) => (
        <g key={l} transform={`translate(20 ${400 + i * 20})`}>
          <circle cx="5" cy="-4" r="5" fill={c} /><text x="16" y="0">{l}</text>
        </g>
      ))}
    </g>
  )
}

// ------------------------------------------------------------------ 1 · le battement du cœur

// ------------------------------------------------------------------ 2 · les échanges gazeux

function VueEchanges({ etape, p, t, paroi }: VueProps & { paroi?: boolean }) {
  const inspire = etape === 0 ? p : etape === 4 ? 1 - p : 1
  // la paroi : cellules plates (type I), une cellule à surfactant (type II)
  const plates = [20, 140, 260, 380, 500, 620]
  return (
    <svg viewBox={paroi ? '12 176 776 236' : '0 0 800 520'} className={paroi ? 'h-auto w-full' : 'h-full w-full'} role="img" aria-label={`Une alvéole et son capillaire, étape ${etape + 1} : oxygène vers le sang, CO₂ vers l’air.`}>
      <defs>
        <linearGradient id="ech-air" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F3F8FC" /><stop offset="1" stopColor="#CFE1F0" /></linearGradient>
        <linearGradient id="ech-plasma" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#E9C4C8" /><stop offset="1" stopColor="#F6D3CE" /></linearGradient>
        <marker id="fl" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill={INK} /></marker>
      </defs>
      {!paroi && <>
      {/* 1 · le fait : on respire */}
      <Bandeau x={20} y={20}>1 · LE FAIT : RESPIRER</Bandeau>
      <g transform={`translate(100 74) scale(${0.9 + 0.12 * inspire}) translate(-100 -74)`}>
        <Tube d="M100 30 V52 M100 52 C92 60 82 64 74 72 M100 52 C108 60 118 64 126 72" couleur="#D9B3A8" largeur={7} />
        <path d="M70 68 C46 74 42 112 54 124 C66 134 88 130 94 120 C98 104 92 80 70 68 Z" fill="#E59A8E" stroke={INK} strokeWidth="2" />
        <path d="M130 68 C154 74 158 112 146 124 C134 134 112 130 106 120 C102 104 108 80 130 68 Z" fill="#E59A8E" stroke={INK} strokeWidth="2" />
      </g>
      <path d={`M40 ${142 - 8 * inspire} Q100 ${126 - 8 * inspire} 160 ${142 - 8 * inspire}`} fill="none" stroke="#C0553E" strokeWidth="5" strokeLinecap="round" />
      <text x="190" y="66" fontSize="14" fill={INK}>{etape === 4 ? 'Expiration : le diaphragme remonte, l’air vicié ressort.' : 'Inspiration : le diaphragme descend, l’air entre'}</text>
      <text x="190" y="86" fontSize="14" fill={INK}>{etape === 4 ? 'Le sang repart chargé d’oxygène.' : 'jusqu’aux alvéoles ; le cœur droit y envoie le sang.'}</text>
      {(etape === 0 || etape === 4) && <path d={etape === 0 ? 'M100 2 L100 24' : 'M100 24 L100 2'} stroke={INK} strokeWidth="2.5" markerEnd="url(#fl)" />}
      </>}
      {/* 2 · la paroi alvéole-capillaire */}
      <Bandeau x={20} y={168}>2 · LA PAROI ALVÉOLE-CAPILLAIRE, MOINS D’UN MICROMÈTRE</Bandeau>
      <rect data-brut x="16" y="178" width="768" height="104" rx="10" fill="url(#ech-air)" />
      {!paroi && <text x="30" y="202" fontSize="15" fontWeight="600" fill="#2C4A7A">air alvéolaire</text>}
      {!paroi && <text x="30" y="220" fontFamily="'Spline Sans Mono', monospace" fontSize="12" fill="#2C4A7A">O₂ ≈ 100 mmHg · CO₂ ≈ 40</text>}
      {plates.map((x, i) => i === 3
        ? <Cellule key={i} x={x + 60} y={290} w={70} h={34} couleur="#EBC7BE" noyau="milieu" motif="grains" r={10} />
        : <g key={i} data-brut>
            <path d={`M${x} 284 C${x + 30} 276 ${x + 90} 276 ${x + 120} 284 L${x + 120} 294 C${x + 90} 298 ${x + 30} 298 ${x} 294 Z`} fill="#E7BDB3" stroke="#B98F86" strokeWidth="0.8" />
            <ellipse cx={x + 60} cy={287} rx="16" ry="4.5" fill="#7B5EA7" />
          </g>)}
      <rect data-brut x="16" y="298" width="768" height="3" fill="#B98F86" />
      {[16, 176, 336, 496, 656].map((x) => <path key={x} data-brut d={`M${x} 301 C${x + 30} 305 ${x + 130} 305 ${x + 160} 301 L${x + 160} 308 L${x} 308 Z`} fill="#E3B6AE" stroke="#B98F86" strokeWidth="0.6" />)}
      <rect data-brut x="16" y="308" width="768" height="104" rx="10" fill="url(#ech-plasma)" />
      {Array.from({ length: 8 }, (_, i) => {
        const s = (t * 0.06 + i / 8) % 1
        // le globule se charge d'oxygène en avançant, et vite : l'équilibre est atteint tôt
        const charge = etape >= 2 ? clamp(s * 3) : etape >= 1 ? clamp(s * 1.2) : 0
        const r = Math.round(lerp(0x7e, 0xc6, charge)), g = Math.round(lerp(0x2f, 0x2a, charge)), b = Math.round(lerp(0x4e, 0x22, charge))
        return <Globule key={i} x={30 + s * 740} y={350 + (i % 2) * 26} angle={(i % 3 - 1) * 8} couleur={`#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`} />
      })}
      {etape >= 1 && Array.from({ length: 5 }, (_, i) => {
        const f = (t * 0.5 + i / 5) % 1
        return <Molecule key={'o' + i} x={120 + i * 130} y={lerp(236, 352, f)} type="o2" />
      })}
      {etape >= 3 && Array.from({ length: 4 }, (_, i) => {
        const f = (t * 0.45 + i / 4) % 1
        return <Molecule key={'c' + i} x={185 + i * 150} y={lerp(352, 236, f)} type="co2" />
      })}
      {!paroi && <Etiquette x={470} y={290} tx={520} ty={240}>pneumocyte II : surfactant</Etiquette>}
      {!paroi && <Etiquette x={680} y={287} tx={700} ty={258}>cellule plate (I)</Etiquette>}
      {!paroi && <text x="30" y="402" fontSize="15" fontWeight="600" fill="#7A1E12">sang du capillaire →</text>}
      {!paroi && <>
      {/* 3 · la preuve : l'O₂ du sang le long du capillaire */}
      <Bandeau x={20} y={436}>3 · LA PREUVE : L’O₂ DU SANG LE LONG DU CAPILLAIRE</Bandeau>
      <rect data-brut x="16" y="446" width="768" height="70" rx="10" fill="#FBFAF7" stroke="rgba(21,26,26,0.15)" />
      <line x1="60" y1="462" x2="770" y2="462" stroke="#3E7CB1" strokeDasharray="4 4" />
      <text x="690" y="458" fontSize="12" fill="#2C4A7A">air : 100</text>
      <Tube d="M60 506 C120 490 170 466 250 463 C360 462 560 462 770 462" couleur="#C62A22" largeur={6} opacite={etape >= 1 ? 1 : 0.3} />
      <text x="66" y="500" fontSize="12" fill={INK}>entrée ≈ 40 mmHg</text>
      <text x="280" y="488" fontSize="12.5" fill={INK}>équilibre atteint tôt, au repos</text>
      </>}
    </svg>
  )
}

// ------------------------------------------------------------------ 3 · le néphron

const NEPHRON: [number, number][] = [[150, 130], [200, 110], [240, 150], [280, 110], [320, 150], [340, 200], [340, 420], [380, 420], [380, 260], [420, 230], [460, 260], [500, 220], [540, 200], [560, 200], [560, 500]]
const SEGMENTS = [[0, 1], [0, 5], [5, 7], [7, 12], [12, 15]] // indices de NEPHRON pour chaque étape
const EPITHELIUMS: { titre: string; note: string; w: number; h: number; couleur: string; motif?: 'mito' | 'grains'; bordure?: boolean }[] = [
  { titre: 'barrière de filtration', note: 'endothélium troué + podocytes', w: 34, h: 14, couleur: '#E9C9BC' },
  { titre: 'tubule proximal', note: 'bordure en brosse, très riche en mitochondries', w: 34, h: 52, couleur: '#E7B9A6', motif: 'mito', bordure: true },
  { titre: 'anse : fine, puis large', note: 'fine : l’eau sort · large : le sel sort, pas l’eau', w: 36, h: 12, couleur: '#EED3C8' },
  { titre: 'tubule distal', note: 'cubique, sans bordure en brosse', w: 34, h: 34, couleur: '#E3B3A1', motif: 'mito' },
  { titre: 'tube collecteur', note: 'principales : eau sous ADH · bleues : acide', w: 34, h: 38, couleur: '#F0DCCF', motif: 'grains' },
]
function coupe(txt: string, n: number): string[] {
  const out: string[] = []
  for (const m of txt.split(' ')) {
    if (out.length && (out[out.length - 1] + ' ' + m).length <= n) out[out.length - 1] += ' ' + m
    else out.push(m)
  }
  return out
}
function VueNephron({ etape, t }: VueProps) {
  const seg = SEGMENTS[Math.min(etape, 4)]
  const ep = EPITHELIUMS[Math.min(etape, 4)]
  const chemin = 'M' + NEPHRON.map(([x, y]) => `${x} ${y}`).join(' L')
  const actif = 'M' + NEPHRON.slice(seg[0], seg[1] + 1).map(([x, y]) => `${x} ${y}`).join(' L')
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Un néphron déroulé, étape ${etape + 1} sur 5 : filtration puis réabsorption le long du tubule.`}>
      <rect x="0" y="40" width="800" height="230" fill="#F3DDD3" /><rect x="0" y="270" width="800" height="250" fill="#E8C4B6" />
      <g fontFamily="'Spline Sans Mono', monospace" fontSize="11" fill="#4A514E"><text x="600" y="290">MÉDULLA</text><text x="600" y="264">CORTEX ↑</text></g>
      {/* les vaisseaux */}
      <Tube d="M40 130 L112 130" couleur={ROUGE} largeur={9} />
      <Tube d="M128 158 L80 214" couleur="#A2342B" largeur={7} />
      {/* capsule de Bowman et glomérule */}
      <path d="M175 130 C175 90 140 74 120 76 C86 80 80 124 90 150 C104 184 150 192 175 168" fill="#FBFAF7" stroke={INK} strokeWidth="2.5" />
      {[[118, 118], [134, 110], [148, 124], [126, 136], [142, 142], [114, 146], [132, 154]].map(([x, y], i) => <Sphere key={i} x={x} y={y} r={9} couleur={i % 2 ? '#C9473C' : '#B23A30'} />)}
      {/* le tubule */}
      <Tube d={chemin} couleur="#F2DCBF" largeur={16} />
      {etape > 0 && <Tube d={actif} couleur={CORAIL} largeur={7} opacite={0.8} />}
      {etape === 0 && <circle cx="132" cy="128" r="36" fill="none" stroke={CORAIL} strokeWidth="3" strokeDasharray="5 4" />}
      {/* le filtrat qui avance dans le tube */}
      {Array.from({ length: 14 }, (_, i) => {
        const s = (t * 0.06 + i / 14) % 1
        const [x, y] = surChemin(NEPHRON, s)
        return <Sphere key={i} x={x} y={y} r={3.4} couleur={s < 0.3 ? JAUNE : s < 0.75 ? '#9DBB8A' : '#C9A227'} contour={false} />
      })}
      {/* ce qui est repris, selon l'étape */}
      {etape === 1 && [0, 1, 2, 3].map((k) => { const f = (t * 0.9 + k / 4) % 1; return <Molecule key={k} x={200 + k * 34} y={130 + f * 70} type="glucose" /> })}
      {etape === 2 && [0, 1, 2].map((k) => { const f = (t * 0.9 + k / 3) % 1; return <Sphere key={k} x={330 - f * 60} y={300 + k * 40} r={4.5} couleur={BLEU} /> })}
      {etape === 3 && [0, 1, 2].map((k) => { const f = (t * 0.9 + k / 3) % 1; return <Sphere key={'s' + k} x={420 + k * 30} y={240 - f * 60} r={4} couleur="#8A908D" /> })}
      {etape === 4 && [0, 1, 2].map((k) => { const f = (t * 0.9 + k / 3) % 1; return <Sphere key={k} x={550 - f * 70} y={340 + k * 50} r={4.5} couleur={BLEU} /> })}
      {etape === 4 && [0, 1].map((k) => { const f = (t * 0.7 + k / 2) % 1; return <Sphere key={'u' + k} x={550 - f * 50} y={420 + k * 40} r={5} couleur="#C9A227" /> })}
      {etape === 2 && [0, 1, 2].map((k) => { const f = (t * 0.9 + k / 3) % 1; return <Sphere key={'n' + k} x={390 + f * 60} y={300 + k * 40} r={4} couleur="#8A908D" /> })}
      <g fontSize="13" fill={INK}>
        <text x="40" y="70" fontWeight="700">glomérule · capsule de Bowman</text>
        <text x="210" y="96">tubule proximal</text><text x="220" y="470">anse de Henle</text>
        <text x="468" y="190">tubule distal</text><text x="580" y="380">tube collecteur</text>
        <text x="30" y="242" fill="#A2342B">artérioles</text>
      </g>
      {/* l'épithélium du segment en cours, en coupe */}
      <g transform="translate(600 56)">
        <rect data-brut width="186" height="188" rx="10" fill="#FBFAF7" stroke={CORAIL} strokeWidth="1.5" />
        <text x="12" y="20" fontFamily="'Spline Sans Mono', monospace" fontSize="10.5" fill="#4A514E">LA PAROI, EN COUPE</text>
        <text x="12" y="40" fontSize="13.5" fontWeight="700" fill={INK}>{ep.titre}</text>
        {coupe(ep.note, 28).map((l, i) => <text key={i} x="12" y={164 + i * 14} fontSize="11" fill="#4A514E">{l}</text>)}
        <text x="12" y="62" fontSize="10.5" fill="#2C4A7A">lumière (filtrat)</text>
        {etape === 2 && [0, 1, 2, 3].map((k) => (
          <Cellule key={'large' + k} x={34 + k * 40} y={88} w={36} h={26} couleur="#E3B3A1" motif="mito" noyau="milieu" r={5} />
        ))}
        {[0, 1, 2, 3].map((k) => (
          <g key={k}>
            <Cellule x={34 + k * (ep.w + 4)} y={etape === 2 ? 128 : 110} w={ep.w} h={ep.h} couleur={etape === 4 && k === 2 ? '#B9CDE6' : ep.couleur} motif={ep.motif} noyau={ep.h > 20 ? 'bas' : 'milieu'} r={ep.h > 20 ? 6 : 4} />
            {ep.bordure && Array.from({ length: 7 }, (_, j) => <line key={j} x1={34 + k * (ep.w + 4) - ep.w / 2 + 4 + j * 4.3} y1={110 - ep.h / 2} x2={34 + k * (ep.w + 4) - ep.w / 2 + 4 + j * 4.3} y2={110 - ep.h / 2 - 7} stroke="#B07A66" strokeWidth="1.4" strokeLinecap="round" />)}
          </g>
        ))}
        {etape === 0 && [0, 1, 2].map((k) => <Sphere key={k} x={46 + k * 42} y={132} r={5} couleur="#C9473C" />)}
        <line x1="12" y1={(etape === 2 ? 128 : 110) + ep.h / 2 + 4} x2="174" y2={(etape === 2 ? 128 : 110) + ep.h / 2 + 4} stroke="#A68A7C" strokeWidth="2" />
        <text x="12" y="150" fontSize="10.5" fill="#7A1E12" textAnchor="start">{etape === 0 ? 'sang du glomérule' : 'côté sang'}</text>
      </g>
      <Legende items={[[JAUNE, 'glucose, repris tôt'], [BLEU, 'eau'], ['#8A908D', 'sels'], ['#C9A227', 'urée']]} />
    </svg>
  )
}

// ------------------------------------------------------------------ 4 · le lobule hépatique

/** Le lobule, et où il se trouve : foie → coupe → lobule (planche R2 Foie-lobule-v2). */
/** L'intestin entier, la loupe sur l'intestin grêle. */
const IntestinOrgane = () => (
  <Vue3D><Organe3D url="/models/organes/intestin.glb" etiquette="intestin grêle" loupe={(b) => new Vector3(b.min.x + (b.max.x - b.min.x) * 0.55, b.min.y + (b.max.y - b.min.y) * 0.42, b.max.z)} /></Vue3D>
)

function ChaineNephron(v: VueProps) {
  return (
    <Chaine actif={v.etape === 1 ? 2 : 1} niveaux={[
      { titre: '1 · Le rein', legende: '≈ 12 cm ; environ un million de néphrons', contenu: (
        <Vue3D><Organe3D url="/models/organes/rein.glb" garder={['O_rein_Kidneyr', 'A_artere_Right', 'V_veine_Right']} etiquette="un néphron"
          loupe={(b) => new Vector3(b.min.x + (b.max.x - b.min.x) * 0.38, b.min.y + (b.max.y - b.min.y) * 0.62, b.max.z)} /></Vue3D>
      ) },
      { titre: '2 · Un néphron', facteur: '× 10', legende: 'filtrer d’abord, puis reprendre presque tout', contenu: <Illustre><VueNephron {...v} /></Illustre> },
      { titre: '3 · Une cellule du tubule proximal', facteur: '× 1 000', legende: 'c’est elle qui reprend le glucose', contenu: <Illustre><CelluleProximale t={v.t} /></Illustre> },
    ]} />
  )
}

function ChaineVillosite(v: VueProps) {
  return (
    <Chaine actif={v.etape === 2 ? 2 : 1} niveaux={[
      { titre: '1 · L’intestin', legende: '≈ 6 m d’intestin grêle', contenu: <IntestinOrgane /> },
      { titre: '2 · Villosités et cryptes', facteur: '× 1 000', legende: 'la paroi se renouvelle en 3 à 5 jours', contenu: <Illustre><VueVillosite {...v} /></Illustre> },
      { titre: '3 · Un entérocyte', facteur: '× 50', legende: 'la cellule qui absorbe', contenu: <Illustre><Enterocyte t={v.t} option={v.option} /></Illustre> },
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
        <Illustre><VueLobule {...v} /></Illustre>
      </Maillon>
    </div>
  )
}

function VueLobule({ etape, p, t, option }: VueProps) {
  const cx = 330, cy = 230, R = 200
  const coins = Array.from({ length: 6 }, (_, i) => [cx + R * Math.cos((60 * i - 90) * Math.PI / 180), cy + R * Math.sin((60 * i - 90) * Math.PI / 180)] as [number, number])
  const ureeEtape = Math.max(0, Math.min(3, etape - 2))
  const boites = [['NH₃ + CO₂', 'ammoniac'], ['cycle de l’urée', 'mitochondrie'], ['urée', 'peu toxique'], ['sang → rein', 'urine']]
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Lobule hépatique, étape ${etape + 1} : le sang va des coins vers la veine centrale, la bile en sens inverse ; l’ammoniac devient urée.`}>
      <defs><radialGradient id="zone"><stop offset="0" stopColor="#D79A85" /><stop offset="1" stopColor="#F6E4DC" /></radialGradient></defs>
      <polygon points={poly(coins)} fill="url(#zone)" stroke={INK} strokeWidth="2" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (30 * i) * Math.PI / 180
        return Array.from({ length: 7 }, (_, k) => {
          const r = 34 + k * 24
          return <Cellule key={`${i}-${k}`} x={cx + r * Math.cos(a)} y={cy + r * Math.sin(a)} w={20} h={15} r={4} angle={30 * i} couleur={option === 2 && k < 3 ? '#A7A19B' : k < 2 ? '#C98E7B' : k < 5 ? '#DDA796' : '#EBC2B2'} noyau={option === 2 && k < 3 ? false : 'milieu'} />
        })
      })}
      <Sphere x={cx} y={cy} r={20} couleur="#4A6FA8" />
      {coins.map(([x, y], i) => <g key={i}><Sphere x={x - 9} y={y} r={8} couleur={VIOLET} /><Sphere x={x + 7} y={y - 7} r={5.5} couleur={ROUGE} /><Sphere x={x + 7} y={y + 8} r={5} couleur="#7FA36A" /></g>)}
      {(etape <= 1 || option === 0) && coins.map(([x, y], i) => [0, 1].map((k) => {
        const f = (t * 0.35 + k / 2 + i * 0.1) % 1
        return <Sphere key={`b${i}${k}`} x={lerp(x, cx, f)} y={lerp(y, cy, f)} r={5} couleur={i % 2 ? VIOLET : ROUGE} />
      }))}
      {(etape === 5 || option === 1) && coins.map(([x, y], i) => {
        const f = (t * 0.35 + i * 0.15) % 1
        const a = Math.atan2(y - cy, x - cx) + 0.22
        return <Sphere key={`g${i}`} x={cx + (R - 10) * f * Math.cos(a)} y={cy + (R - 10) * f * Math.sin(a)} r={5} couleur="#4E8A3A" />
      })}
      <g fontSize="13" fill={INK}>
        <text x={cx + 26} y={cy + 5}>veine centrale</text>
        <text x={coins[1][0] + 14} y={coins[1][1] - 10}>triade portale</text>
        <text x="560" y="80">zone 1 · riche en O₂</text><text x="560" y="98">zone 3 · près du centre</text>
        {option === 2 && <text x="560" y="124" fill="#8E3522" fontWeight="700">gris : zone 3, nécrose (paracétamol en excès)</text>}
      </g>
      <g transform="translate(20 440)">
        {boites.map(([a, b], i) => (
          <g key={a} transform={`translate(${i * 190} 0)`}>
            <rect width="160" height="54" fill={etape >= 2 && i <= ureeEtape ? '#F4E2C8' : '#FBFAF7'} stroke={etape >= 2 && i === ureeEtape ? CORAIL : INK} strokeWidth={i === ureeEtape && etape >= 2 ? 2.5 : 1} />
            <text x="10" y="22" fontSize="13" fontWeight="700" fill={INK}>{a}</text>
            <text x="10" y="40" fontSize="11.5" fill="#4A514E">{b}</text>
            {i < 3 && <path d="M164 27 L186 27" stroke={INK} strokeWidth="1.6" />}
          </g>
        ))}
        {etape >= 2 && etape <= 4 && <circle cx={ureeEtape * 190 + 80 + p * 60} cy="-12" r="7" fill="#C9A227" stroke={INK} />}
      </g>
    </svg>
  )
}

// ------------------------------------------------------------------ 5 · la jonction neuromusculaire

function VueJonction({ etape, p, option }: VueProps) {
  const axone: [number, number][] = [[110, 120], [200, 150], [260, 210], [300, 260]]
  const branches: [number, number][][] = [[[300, 260], [330, 200]], [[300, 260], [330, 320]], [[300, 260], [330, 440]]]
  const fibresUnite = [200, 320, 440]
  const contracte = etape === 4 || (etape === 3 && p > 0.6)
  const typeCouleur = ['#A84A3A', '#D9917D', '#F0D7CA'][option] ?? CORAIL
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Unité motrice et plaque motrice, étape ${etape + 1} sur 6.`}>
      <rect x="20" y="40" width="160" height="200" rx="14" fill="#EEE7DA" stroke={INK} />
      <text x="32" y="62" fontSize="11" fontFamily="'Spline Sans Mono', monospace" fill="#4A514E">MOELLE ÉPINIÈRE</text>
      <polygon points="110,104 132,138 88,138" fill={JAUNE} stroke={INK} />
      <polyline points={poly(axone)} fill="none" stroke={JAUNE} strokeWidth="5" />
      {branches.map((b, i) => <polyline key={i} points={poly(b)} fill="none" stroke={JAUNE} strokeWidth="4" />)}
      {[140, 200, 260, 320, 380, 440, 500].map((y) => {
        const dansUnite = fibresUnite.includes(y)
        const sx = dansUnite && contracte ? 0.92 : 1
        return (
          <g key={y} transform={`translate(330 ${y}) scale(${sx} 1)`}>
            <rect x="0" y="-18" width="440" height="36" rx="16" fill={dansUnite ? (option >= 0 ? typeCouleur : CORAIL) : '#D9D2C8'} stroke={INK} strokeWidth="1.2" />
            {Array.from({ length: 36 }, (_, k) => <line key={k} x1={14 + k * 12} y1="-15" x2={14 + k * 12} y2="15" stroke="#151A1A" strokeOpacity="0.12" strokeWidth="2" />)}
            <rect data-brut x="10" y="-14" width="420" height="7" rx="3.5" fill="#FFFFFF" opacity="0.35" />
            {dansUnite && etape === 3 && <circle cx={p * 440} cy="0" r="9" fill="#FBFAF7" opacity="0.9" />}
          </g>
        )
      })}
      {fibresUnite.map((y) => <ellipse key={y} cx="334" cy={y} rx="8" ry="6" fill={JAUNE} stroke={INK} />)}
      {etape === 0 && (() => { const [x, y] = surChemin([...axone, [330, 320]], p); return <circle cx={x} cy={y} r="8" fill={CORAIL} /> })()}
      {/* plaque motrice agrandie */}
      <g transform="translate(20 270)">
        <circle cx="140" cy="120" r="120" fill="#FBFAF7" stroke={INK} />
        <path d="M60 50 C80 30 200 30 220 50 C236 86 220 104 140 108 C60 104 44 86 60 50 Z" fill="#F4E2C8" stroke={INK} />
        {[[90, 66], [120, 82], [150, 64], [180, 84], [130, 96]].map(([x, y], i) => (
          <g key={i}><circle cx={x} cy={etape === 1 && i < 3 ? y + p * 16 : y} r="9" fill="#FBFAF7" stroke={INK} /><circle cx={x} cy={etape === 1 && i < 3 ? y + p * 16 : y} r="3" fill={BLEU} /></g>
        ))}
        <path d="M30 140 L60 140 L66 160 L78 140 L100 140 L106 166 L118 140 L140 140 L146 168 L158 140 L180 140 L186 166 L198 140 L220 140 L226 160 L236 140 L250 140 L250 230 L30 230 Z" fill={etape >= 2 ? '#F08A62' : CORAIL} stroke={INK} opacity="0.9" />
        {[56, 96, 136, 176, 216].map((x) => <rect key={x} x={x} y="136" width="6" height="8" fill={etape >= 2 && etape <= 4 ? VERT : VIOLET} />)}
        {etape >= 1 && etape <= 3 && [0, 1, 2, 3, 4].map((k) => <circle key={k} cx={64 + k * 40} cy={112 + (etape === 1 ? p : 1) * 20} r="2.5" fill={BLEU} />)}
        <g fontSize="11.5" fill={INK}><text x="66" y="24">bouton terminal · ACh</text><text x="40" y="214" fill="#FBFAF7">plaque motrice</text></g>
      </g>
      <g fontSize="13" fill={INK}>
        <text x="350" y="100" fontWeight="700">Une unité motrice : un neurone, toutes ses fibres</text>
        <text x="350" y="540" fill="#6B716E">fibres grises : un autre motoneurone</text>
      </g>
    </svg>
  )
}

// ------------------------------------------------------------------ 6 · la villosité

function VueVillosite({ t, etape, option }: VueProps) {
  const villi = [120, 340, 560]
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label="Trois villosités et leurs cryptes : les cellules naissent au fond, montent, absorbent puis tombent au sommet.">
      {villi.map((x0) => {
        const chemin: [number, number][] = [[x0 + 20, 470], [x0, 420], [x0, 120], [x0 + 60, 60], [x0 + 120, 120], [x0 + 120, 420], [x0 + 100, 470]]
        return (
          <g key={x0}>
            <path d={`M${x0} 420 L${x0} 120 C${x0} 60 ${x0 + 120} 60 ${x0 + 120} 120 L${x0 + 120} 420`} fill="#F7E6DD" stroke="#C99A88" strokeWidth="1.5" />
            <path d={`M${x0 + 10} 420 L${x0 + 10} 480 C${x0 + 10} 520 ${x0 - 60} 520 ${x0 - 60} 480 L${x0 - 60} 420`} fill="#EBDDF3" stroke="#B49BCC" strokeWidth="1.2" />
            <Tube d={`M${x0 + 30} 410 C${x0 + 24} 300 ${x0 + 36} 180 ${x0 + 40} 110 C${x0 + 60} 90 ${x0 + 84} 110 ${x0 + 88} 150 C${x0 + 92} 260 ${x0 + 94} 360 ${x0 + 92} 410`} couleur="#C9352B" largeur={6} />
            <Tube d={`M${x0 + 60} 410 L${x0 + 60} 118`} couleur="#E7C35A" largeur={11} />
            {/* les cellules qui montent le long du bord */}
            {Array.from({ length: 16 }, (_, i) => {
              const s = (t * 0.03 + i / 16) % 1
              const [x, y] = surChemin(chemin, s)
              const fin = s > 0.92
              return <g key={i} opacity={fin ? (1 - s) * 12 : 1}><Cellule x={x} y={y} w={20} h={22} r={6} couleur={i % 5 === 2 ? '#F3EEE6' : '#E9A893'} motif={i % 5 === 2 ? 'mucus' : undefined} noyau="milieu" /></g>
            })}
            {etape >= 2 && option < 0 && [0, 1, 2].map((k) => { const f = (t * 0.6 + k / 3) % 1; return <Molecule key={k} x={x0 + 12 + f * 30} y={180 + k * 70} type="glucose" /> })}
            {etape >= 2 && option < 0 && [0, 1].map((k) => { const f = (t * 0.5 + k / 2) % 1; return <Molecule key={'g' + k} x={x0 + 108 - f * 46} y={220 + k * 90} type="lipide" /> })}
          </g>
        )
      })}
      {villi.map((x0) => <g key={'c' + x0}>
        <g opacity={0.6 + 0.4 * Math.sin(t * 3 + x0)}><Sphere x={x0 - 30} y={496} r={9} couleur={VERT} /></g>
        <Sphere x={x0 - 48} y={484} r={8} couleur={JAUNE} /><Sphere x={x0 - 12} y={484} r={8} couleur={JAUNE} />
      </g>)}
      {/* un nutriment choisi : son trajet, de l'intestin au sang ou à la lymphe (villosité du milieu) */}
      {option >= 0 && (() => {
        const x0 = 340, gras = option === 2
        return (
          <g>
            {gras ? <Tube d={`M${x0 + 60} 410 L${x0 + 60} 118`} couleur="#F2C94C" largeur={15} />
              : <Tube d={`M${x0 + 30} 410 C${x0 + 24} 300 ${x0 + 36} 180 ${x0 + 40} 110`} couleur="#E0413A" largeur={9} />}
            {[0, 1, 2, 3].map((k) => {
              const f = (t * 0.35 + k / 4) % 1
              // dehors → dans l'entérocyte → dans le vaisseau, qui descend
              const x = f < 0.35 ? x0 - 40 + (f / 0.35) * 46 : f < 0.6 ? x0 + 6 + ((f - 0.35) / 0.25) * (gras ? 54 : 24) : gras ? x0 + 60 : x0 + 30
              const y = f < 0.6 ? 170 + k * 36 : 170 + k * 36 + (f - 0.6) * 520
              return <Molecule key={'n' + k} x={x} y={Math.min(420, y)} type={gras ? 'lipide' : option === 0 ? 'glucose' : 'aa'} />
            })}
            <g fontSize="12" fill={INK} fontWeight="600">
              <text x={x0 - 150} y="150">{gras ? 'graisses → chylomicrons' : option === 0 ? 'SGLT1 : entre avec le Na⁺' : 'transporteurs d’acides aminés'}</text>
              <text x={x0 - 150} y="168" fontWeight="400" fill="#4A514E">côté intestin</text>
              {!gras && <><text x={x0 + 140} y="440">{option === 0 ? 'GLUT2 : sort côté sang' : 'sortie côté sang'}</text><text x={x0 + 140} y="458" fontWeight="400" fill="#4A514E">→ capillaire → veine porte → foie</text></>}
              {gras && <><text x={x0 + 140} y="440">chylifère : trop gros pour le sang</text><text x={x0 + 140} y="458" fontWeight="400" fill="#4A514E">→ lymphe, puis le sang plus loin</text></>}
            </g>
          </g>
        )
      })()}
      <g fontSize="13" fill={INK}>
        <text x="300" y="36" fontWeight="700">au sommet, les vieilles cellules tombent</text>
        <text x="690" y="300">capillaires :</text><text x="690" y="316">sucres,</text><text x="690" y="332">acides aminés</text>
        <text x="690" y="200">chylifère :</text><text x="690" y="216">graisses</text>
      </g>
      <Legende items={[[VERT, 'cellule souche (fond de crypte)'], [JAUNE, 'cellule de Paneth'], ['#EBC3B4', 'entérocyte'], ['#FBFAF7', 'cellule caliciforme']]} />
    </svg>
  )
}

// ------------------------------------------------------------------ l'estomac : la glande gastrique (planche R2 « Estomac-glande »)

function VueGlande({ etape, t, option }: VueProps) {
  const antre = option === 1
  // de haut en bas : fossette (mucus), isthme (souches), collet et corps (pariétales, endocrines), base (principales)
  const rangs = Array.from({ length: 11 }, (_, k) => 70 + k * 36)
  const type = (k: number): 'mucus' | 'souche' | 'parietale' | 'endocrine' | 'principale' | 'g' => {
    if (k <= 2) return 'mucus'
    if (k === 3) return 'souche'
    if (antre) return k === 6 || k === 8 ? 'g' : 'mucus'
    if (k === 6) return 'endocrine'
    if (k >= 9) return 'principale'
    return 'parietale'
  }
  const zone = (k: number) => (etape === 0 && k <= 2) || (etape === 1 && k === 3) || (etape === 2 && (type(k) === 'parietale')) || (etape === 3 && type(k) === 'principale') || (etape === 4 && (type(k) === 'parietale' || type(k) === 'endocrine' || type(k) === 'g'))
  const cellule = (k: number, cote: number) => {
    const ty = type(k)
    const x = 230 + cote * 28, y = rangs[k]
    const coul = { mucus: '#F3EEE6', souche: '#9BC98B', parietale: '#E58C74', endocrine: '#E2C26B', principale: '#9FA8D6', g: '#E2C26B' }[ty]
    const on = zone(k)
    return (
      <g key={`${k}-${cote}`} opacity={on || etape === 4 && false ? 1 : 0.55}>
        {ty === 'parietale'
          ? <path d={`M${230 + cote * 52} ${y - 17} L${230 + cote * 9} ${y} L${230 + cote * 52} ${y + 17} Q${230 + cote * 58} ${y} ${230 + cote * 52} ${y - 17} Z`} fill={coul} stroke="#8E3522" strokeWidth={on ? 2 : 1} />
          : <Cellule x={x} y={y} w={36} h={33} r={8} couleur={coul} motif={ty === 'mucus' ? 'mucus' : ty === 'principale' ? 'grains' : undefined} noyau={ty === 'mucus' ? 'bas' : 'milieu'} />}
      </g>
    )
  }
  const pompe = (t * 1.2) % 1
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Une glande gastrique ${antre ? 'de l’antre' : 'du corps'}, de la surface au fond, et une cellule pariétale agrandie qui pompe les protons.`}>
      {/* la lumière, acide, et le gel de mucus */}
      <rect x="0" y="0" width="460" height="40" fill="#F4E6A9" />
      <text x="12" y="25" fontSize="13" fill="#7A5A00" fontWeight="700">lumière de l’estomac · pH 1 à 2</text>
      <rect x="0" y="40" width="460" height="18" fill="#E6EEF3" stroke={etape === 0 ? CORAIL : 'none'} strokeWidth="2" />
      <text x="300" y="53" fontSize="11.5" fill="#2C4A7A">gel de mucus + bicarbonate</text>
      {/* le tube de la glande */}
      <path d="M176 58 L176 470 Q230 520 284 470 L284 58" fill="#F6E4DC" stroke="#C99A88" strokeWidth="1.5" />
      <path d="M224 58 L224 452 Q230 462 236 452 L236 58" fill="#FBF6EF" />
      {rangs.map((_, k) => [-1, 1].map((cote) => cellule(k, cote)))}
      {etape === 2 && !antre && Array.from({ length: 8 }, (_, i) => { const f = (t * 0.8 + i / 8) % 1; return <circle key={i} cx={230 + (i % 2 ? 6 : -6)} cy={300 - f * 250} r="3.5" fill={CORAIL} /> })}
      {etape === 3 && !antre && Array.from({ length: 5 }, (_, i) => { const f = (t * 0.6 + i / 5) % 1; return <rect key={i} x={226} y={440 - f * 380} width="8" height="8" fill="#6B76B8" transform={`rotate(45 230 ${444 - f * 380})`} /> })}
      <g fontSize="12.5" fill={INK}>
        <text x="300" y="100" fontWeight={etape === 0 ? 700 : 400}>fossette : cellules à mucus</text>
        <text x="300" y="182" fontWeight={etape === 1 ? 700 : 400}>isthme : cellules souches</text>
        {!antre && <text x="300" y="262" fontWeight={etape === 2 ? 700 : 400}>pariétales : acide, facteur intrinsèque</text>}
        {!antre && <text x="300" y="290" fontWeight={etape === 4 ? 700 : 400}>endocrine : hormones locales</text>}
        {!antre && <text x="300" y="420" fontWeight={etape === 3 ? 700 : 400}>principales : pepsinogène</text>}
        {antre && <text x="300" y="290" fontWeight={700}>cellules G : gastrine ; presque pas d’acide</text>}
      </g>
      {/* la cellule pariétale, agrandie */}
      <g transform="translate(500 70)" opacity={antre ? 0.35 : 1}>
        <rect data-brut width="285" height="250" rx="10" fill="#FBFAF7" stroke={etape === 2 ? CORAIL : '#C9BFB4'} strokeWidth="1.5" />
        <text x="14" y="22" fontFamily="'Spline Sans Mono', monospace" fontSize="10.5" fill="#4A514E">ZOOM · PARIÉTALE</text>
        <Cellule x={142} y={140} w={220} h={170} r={30} couleur="#F0B5A2" noyau={false} />
        <Sphere x={142} y={180} r={24} couleur="#8E4A3A" />
        {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx={60 + (i % 6) * 34} cy={i < 6 ? 92 : 208} rx="13" ry="6" fill="#C9702D" stroke="#8E4A10" strokeWidth="0.8" transform={`rotate(${i * 25} ${60 + (i % 6) * 34} ${i < 6 ? 92 : 208})`} />)}
        <path d="M142 56 L142 150" stroke="#8E3522" strokeWidth="10" strokeLinecap="round" />
        <path d="M142 56 L142 150" stroke="#F4E6A9" strokeWidth="6" strokeLinecap="round" />
        {[0, 1, 2].map((k) => <g key={k}><rect x="133" y={78 + k * 26} width="18" height="10" rx="3" fill="#3E6FB0" /><circle cx={142 - (pompe * 26) + (k ? 0 : 0)} cy={70 + k * 26 - pompe * 10} r="3.5" fill={CORAIL} /></g>)}
        <g fontSize="11.5" fill={INK}>
          <text x="152" y="70">H⁺ sort dans la lumière</text>
          <text x="152" y="128">pompe H⁺/K⁺</text>
          <text x="14" y="238">bourrée de mitochondries : pomper coûte cher</text>
        </g>
      </g>
      {/* qui commande l'acide */}
      <g transform="translate(500 340)">
        <rect data-brut width="285" height="130" rx="10" fill="#FBFAF7" stroke={etape === 4 ? CORAIL : '#C9BFB4'} strokeWidth="1.5" />
        <text x="14" y="22" fontFamily="'Spline Sans Mono', monospace" fontSize="10.5" fill="#4A514E">QUI COMMANDE ?</text>
        <g fontSize="12.5">
          <text x="14" y="50" fill="#2F6B3A" fontWeight="700">plus :</text><text x="60" y="50" fill={INK}>nerf vague (acétylcholine),</text>
          <text x="60" y="68" fill={INK}>gastrine, histamine</text>
          <text x="14" y="98" fill="#A1301C" fontWeight="700">moins :</text><text x="70" y="98" fill={INK}>somatostatine</text>
        </g>
      </g>
      <Legende items={[['#F3EEE6', 'mucus'], ['#9BC98B', 'souches'], ['#E58C74', 'pariétales'], ['#9FA8D6', 'principales'], ['#E2C26B', 'endocrines']]} />
    </svg>
  )
}

// ------------------------------------------------------------------ 7 · la moelle fabrique le sang

const FEUILLES = [
  { x: 60, y: 380, c: ROUGE, l: 'Globule rouge', b: 0 }, { x: 160, y: 380, c: '#E2CFE6', l: 'Plaquettes', b: 0 },
  { x: 260, y: 380, c: '#F4E2C8', l: 'Granulocyte', b: 0 }, { x: 360, y: 380, c: '#E7D6C9', l: 'Monocyte', b: 0 },
  { x: 480, y: 380, c: '#BFD0E6', l: 'Lymphocyte B', b: 1 }, { x: 600, y: 380, c: '#BFD0E6', l: 'Précurseur T', b: 1 }, { x: 720, y: 380, c: '#BFD0E6', l: 'Cellule NK', b: 1 },
]
const CIBLE_ETAPE = [-1, -1, 0, 1, 2, 5]
/** Chaque cellule du sang avec sa vraie forme, pour qu'on les reconnaisse au microscope ensuite. */
function CelluleSang({ x, y, l, r = 28, vive = true }: { x: number; y: number; l: string; r?: number; vive?: boolean }) {
  const k = r / 28
  if (l === 'Globule rouge') return <Globule x={x} y={y} echelle={1.25 * k} couleur={vive ? '#C62A22' : '#A9A39A'} />
  if (l === 'Plaquettes') return <g>{[[-14, -6], [8, -10], [-4, 10], [14, 8]].map(([dx, dy], i) => <ellipse key={i} cx={x + dx * k} cy={y + dy * k} rx={7 * k} ry={4.5 * k} fill="#D8C2E2" stroke="#8E6FA3" strokeWidth="1" />)}</g>
  const cyto = l === 'Granulocyte' ? '#F4E2C8' : l === 'Monocyte' ? '#E7D6C9' : l === 'Cellule souche' ? '#E9A893' : '#C9D7EC'
  return (
    <g>
      <Sphere x={x} y={y} r={r} couleur={cyto} />
      {l === 'Granulocyte' && <g data-brut>{[-10, 0, 10].map((dx, i) => <Sphere key={i} x={x + dx * k} y={y + (i === 1 ? -6 : 3) * k} r={7 * k} couleur="#6E4FA0" reflet={false} />)}
        {Array.from({ length: 10 }, (_, i) => <circle key={'g' + i} cx={x + 18 * k * Math.cos(i * 0.63)} cy={y + 16 * k * Math.sin(i * 0.63)} r={1.6 * k} fill="#C0782E" />)}</g>}
      {l === 'Monocyte' && <path data-brut d={`M${x - 14 * k} ${y - 4 * k} C${x - 14 * k} ${y - 16 * k} ${x + 14 * k} ${y - 16 * k} ${x + 14 * k} ${y - 4 * k} C${x + 14 * k} ${y + 8 * k} ${x + 4 * k} ${y + 4 * k} ${x} ${y + 2 * k} C${x - 4 * k} ${y + 4 * k} ${x - 14 * k} ${y + 8 * k} ${x - 14 * k} ${y - 4 * k} Z`} fill="#7B5EA7" stroke="#5B437E" />}
      {(l.startsWith('Lymphocyte') || l === 'Précurseur T' || l === 'Cellule NK' || l.startsWith('Progéniteur') || l === 'Cellule souche') &&
        <Sphere x={x + 2 * k} y={y + 1 * k} r={(l.startsWith('Progéniteur') || l === 'Cellule souche' ? 15 : 19) * k} couleur="#6E4FA0" />}
      {l === 'Cellule NK' && Array.from({ length: 6 }, (_, i) => <circle key={i} cx={x + 22 * k * Math.cos(i)} cy={y + 20 * k * Math.sin(i)} r={2 * k} fill="#B8431F" />)}
    </g>
  )
}

function VueSang({ etape, p, t }: VueProps) {
  const souche: [number, number] = [400, 92]
  const prog: [number, number][] = [[210, 240], [600, 240]]
  const cible = CIBLE_ETAPE[etape]
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Hématopoïèse, étape ${etape + 1} : de la cellule souche aux cellules du sang.`}>
      <defs><linearGradient id="sang-niche" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F6E5CC" /><stop offset="1" stopColor="#EFD4B4" /></linearGradient></defs>
      <rect data-brut x="16" y="16" width="768" height="150" rx="16" fill="url(#sang-niche)" />
      {Array.from({ length: 14 }, (_, i) => <ellipse key={i} cx={50 + i * 54} cy={i % 2 ? 140 : 40} rx="22" ry="7" fill="#E2BE95" opacity="0.7" />)}
      <Bandeau x={32} y={36}>MOELLE OSSEUSE · NICHE</Bandeau>
      <CelluleSang x={souche[0]} y={souche[1]} l="Cellule souche" r={etape === 0 ? 34 + 3 * Math.sin(t * 6) : 34} />
      {etape === 0 && <g opacity={0.4 + 0.6 * p}><CelluleSang x={souche[0] + 40 + p * 50} y={souche[1]} l="Cellule souche" r={24} /></g>}
      {prog.map(([x, y], i) => (
        <g key={i}>
          <Tube d={`M${souche[0]} ${souche[1] + 34} C${souche[0]} ${y - 60} ${x} ${y - 80} ${x} ${y - 30}`} couleur="#E8D9CC" largeur={etape === 1 ? 7 : 4} />
          <CelluleSang x={x} y={y} l={i ? 'Progéniteur lymphoïde' : 'Progéniteur myéloïde'} r={28} />
          <text x={i ? x + 40 : x - 40} y={y + 5} textAnchor={i ? 'start' : 'end'} fontSize="13.5" fontWeight="700" fill={INK}>{i ? 'Progéniteur lymphoïde' : 'Progéniteur myéloïde'}</text>
        </g>
      ))}
      {FEUILLES.map((f, i) => {
        const [px, py] = prog[f.b]
        const on = i === cible || (etape === 4 && (i === 2 || i === 3 || i === 4 || i === 6))
        const y = f.y + 30
        return (
          <g key={f.l}>
            <Tube d={`M${px} ${py + 30} C${px} ${py + 70} ${f.x} ${y - 70} ${f.x} ${y - 32}`} couleur={on ? '#F0B49F' : '#E8E2DA'} largeur={on ? 5 : 3} />
            {on && <circle cx={f.x} cy={y} r="36" fill="none" stroke={CORAIL} strokeWidth="2.5" />}
            <CelluleSang x={f.x} y={y} l={f.l} r={28} />
            <text x={f.x} y={y + 52} textAnchor="middle" fontSize="13" fontWeight={on ? 700 : 500} fill={INK}>{f.l}</text>
          </g>
        )
      })}
      {cible >= 0 && (() => {
        const f = FEUILLES[cible]
        const [x, y] = surChemin([souche, prog[f.b], [f.x, f.y + 30]], p)
        return <Sphere x={x} y={y} r={11} couleur={CORAIL} />
      })()}
      {etape === 5 && <text x="560" y="506" fontSize="14" fontWeight="700" fill="#B8431F">→ il quitte la moelle pour le thymus</text>}
    </svg>
  )
}

// ------------------------------------------------------------------ 8 · le thymus

const TRAJET: [number, number][] = [[400, 470], [210, 340], [300, 120], [540, 170], [460, 300], [640, 470]]
// les lymphocytes du cortex et de la médulla : positions fixes, tirées une fois
const THYMOCYTES = Array.from({ length: 150 }, (_, i) => {
  const a = i * 2.399, rr = Math.sqrt((i + 0.5) / 150)
  return { x: 400 + 300 * rr * Math.cos(a), y: 278 + 220 * rr * Math.sin(a), r: 5 + ((i * 7) % 4) }
}).filter((c) => ((c.x - 400) / 304) ** 2 + ((c.y - 278) / 228) ** 2 < 0.92)
const dansMedulla = (x: number, y: number) => ((x - 448) / 138) ** 2 + ((y - 318) / 126) ** 2 < 1

function VueThymus({ etape, p }: VueProps) {
  // trois thymocytes : l'un échoue à la sélection positive, un autre à la négative
  const pos = (k: number) => surChemin(TRAJET, clamp((etape + p) / 5 - k * 0.04))
  const vivant = (k: number) => !((k === 1 && etape >= 3) || (k === 2 && etape >= 4))
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Lobule du thymus, étape ${etape + 1} sur 5 : un lymphocyte T traverse le cortex puis la médulla.`}>
      <defs>
        <radialGradient id="thy-cortex" cx="0.38" cy="0.3" r="0.8"><stop offset="0" stopColor="#B7A2DC" /><stop offset="1" stopColor="#7E68B4" /></radialGradient>
        <radialGradient id="thy-medulla" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stopColor="#F4EEFA" /><stop offset="1" stopColor="#D9CDEB" /></radialGradient>
      </defs>
      <OmbreSol cx={400} cy={504} rx={300} ry={14} />
      <path data-brut d="M400 40 C580 40 700 160 708 280 C716 420 600 500 400 510 C200 500 84 420 92 280 C100 160 220 40 400 40 Z" fill="url(#thy-cortex)" stroke="#5E4A8C" strokeWidth="3" />
      <path data-brut d="M420 190 C520 190 580 250 584 320 C588 400 520 440 440 444 C360 440 310 390 314 320 C318 250 340 190 420 190 Z" fill="url(#thy-medulla)" stroke="#A895C8" strokeWidth="1.5" />
      {THYMOCYTES.map((c, i) => dansMedulla(c.x, c.y)
        ? (i % 3 === 0 ? <circle key={i} cx={c.x} cy={c.y} r={c.r * 0.8} fill="#A28CCB" opacity="0.8" /> : null)
        : <circle key={i} cx={c.x} cy={c.y} r={c.r} fill="#5B4791" opacity="0.85" />)}
      {[[470, 300], [400, 380]].map(([x, y], i) => (
        <g key={i} data-brut>{[16, 11, 6].map((r, j) => <circle key={j} cx={x} cy={y} r={r} fill={j % 2 ? '#F3D6A5' : '#E8C27E'} stroke="#B08A1E" strokeWidth="0.8" />)}</g>
      ))}
      <polyline points={poly(TRAJET)} fill="none" stroke="#FBFAF7" strokeWidth="2.4" strokeDasharray="6 5" />
      {[0, 1, 2].map((k) => {
        const [x, y] = pos(k)
        return vivant(k)
          ? <g key={k}><circle cx={x} cy={y} r="20" fill="none" stroke="#E3B53E" strokeWidth="2" opacity="0.8" /><Sphere x={x} y={y} r={14} couleur="#E3B53E" /></g>
          : <g key={k} opacity="0.55"><Sphere x={x} y={y} r={10} couleur="#8A908D" reflet={false} /><path d={`M${x - 6} ${y - 6} l12 12 M${x + 6} ${y - 6} l-12 12`} stroke={INK} strokeWidth="2" /></g>
      })}
      <g fontSize="14" fill={INK}>
        <text x="118" y="200" fill="#FBFAF7" fontWeight="700">cortex : sélection positive</text>
        <text x="370" y="250" fontWeight="700">médulla</text><text x="370" y="268" fontSize="12.5">sélection négative</text>
        <text x="330" y="500" fill="#FBFAF7">entrée par le sang</text><text x="600" y="500" fill="#FBFAF7">sortie</text>
        <text x="150" y="330" fill="#FBFAF7">double négatif</text><text x="230" y="100" fill="#FBFAF7">CD4⁺CD8⁺</text>
      </g>
      <Etiquette x={486} y={300} tx={600} ty={230}>corpuscule de Hassall</Etiquette>
    </svg>
  )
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
        <Illustre><VueEchanges {...v} paroi /></Illustre>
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
    Vue: VueJonction,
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
    Vue: (v) => <Estomac {...v} cadre={(n) => <Illustre>{n}</Illustre>} />,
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
    Vue: VueGlande,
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
    Vue: VueSang,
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
    Vue: VueThymus,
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
const VEG = '#6E9A4E'
const SUCRE = '#E9A66A'

// ------------------------------------------------------------------ les sèves

function VueSeves({ etape, t }: VueProps) {
  const xylemOn = etape <= 2
  const phloemOn = etape >= 3
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Montée de la sève brute dans le xylème et descente de la sève élaborée dans le phloème, étape ${etape + 1} sur 5.`}>
      {/* la plante entière */}
      <rect x="20" y="380" width="300" height="130" fill="#C9B79A" />
      <OmbreSol cx={170} cy={382} rx={70} ry={8} />
      <Tube d="M170 380 L170 120" couleur={VEG} largeur={18} />
      <path d="M170 160 C120 120 70 130 50 100 C90 80 140 100 170 150 Z" fill={VEG} stroke={INK} />
      <path d="M170 120 C220 70 270 80 300 60 C270 110 220 130 170 135 Z" fill={VEG} stroke={INK} />
      <path d="M170 380 C150 420 120 450 90 480 M170 380 C190 430 220 460 250 490 M170 390 L172 500" stroke="#8C6A3A" strokeWidth="5" fill="none" />
      <Tube d="M172 250 L192 250" couleur={VEG} largeur={4} /><Sphere x={202} y={252} r={16} couleur="#D4542A" />
      <path d="M166 380 L166 140" stroke={BLEU} strokeWidth="3" opacity={xylemOn ? 1 : 0.35} />
      <path d="M175 140 L175 380" stroke={SUCRE} strokeWidth="3" opacity={phloemOn ? 1 : 0.35} />
      {xylemOn && Array.from({ length: 8 }, (_, i) => { const f = (t * 0.25 + i / 8) % 1; return <Sphere key={i} x={166} y={380 - f * 240} r={3.5} couleur={BLEU} contour={false} /> })}
      {etape === 0 && [0, 1, 2].map((k) => { const f = (t * 0.6 + k / 3) % 1; return <circle key={'v' + k} cx={90 + k * 20} cy={110 - f * 50} r="4" fill="#9CC3E6" opacity={1 - f} /> })}
      {phloemOn && Array.from({ length: 7 }, (_, i) => { const f = (t * 0.2 + i / 7) % 1; return <Sphere key={'s' + i} x={175} y={140 + f * 240} r={3.5} couleur={SUCRE} contour={false} /> })}
      <g fontSize="12.5" fill={INK}>
        <text x="40" y="60">vapeur d’eau</text><text x="220" y="250">fruit</text><text x="30" y="470">racines</text>
        <text x="30" y="40" fontWeight="700">La plante entière</text>
      </g>
      {/* le faisceau, agrandi */}
      <text x="360" y="40" fontSize="13" fontWeight="700" fill={INK}>Faisceau conducteur, en long</text>
      <rect x="380" y="60" width="140" height="420" fill="#E6F0F7" stroke={INK} strokeWidth="1.5" />
      {Array.from({ length: 14 }, (_, k) => <line key={k} x1="380" y1={75 + k * 30} x2="520" y2={75 + k * 30} stroke="#5E86C2" strokeWidth="2" opacity="0.5" />)}
      {Array.from({ length: 4 }, (_, k) => <rect key={k} x="378" y={60 + k * 105} width="144" height="4" fill={INK} opacity="0.5" />)}
      {Array.from({ length: 18 }, (_, i) => { const f = (t * (xylemOn ? 0.18 : 0.06) + i / 18) % 1; return <g key={i} opacity={xylemOn ? 1 : 0.4}><Sphere x={400 + (i % 4) * 32} y={470 - f * 400} r={5} couleur={BLEU} /></g> })}
      {xylemOn && Array.from({ length: 4 }, (_, k) => <line key={'h' + k} x1={400 + k * 32} y1="90" x2={400 + k * 32} y2="460" stroke={BLEU} strokeWidth="1" opacity="0.25" />)}
      <rect x="560" y="60" width="100" height="420" fill="#FBEBDD" stroke={INK} strokeWidth="1.5" />
      {Array.from({ length: 5 }, (_, k) => <g key={k}><line x1="560" y1={60 + k * 84} x2="660" y2={60 + k * 84} stroke={INK} strokeWidth="3" strokeDasharray="6 4" /></g>)}
      <rect x="664" y="60" width="40" height="420" fill="#F4E2C8" stroke={INK} />
      {Array.from({ length: 5 }, (_, k) => <g key={k}><Cellule x={684} y={102 + k * 84} w={34} h={76} r={8} couleur="#F2D9B0" noyau="milieu" motif="mito" /></g>)}
      {Array.from({ length: 12 }, (_, i) => { const f = (t * (phloemOn ? 0.16 : 0.05) + i / 12) % 1; return <g key={'p' + i} opacity={phloemOn ? 1 : 0.4}><Sphere x={580 + (i % 3) * 30} y={70 + f * 400} r={5} couleur={SUCRE} /></g> })}
      {etape === 3 && [0, 1, 2].map((k) => { const f = (t * 0.7 + k / 3) % 1; return <circle key={'e' + k} cx={540 + f * 30} cy={110 + k * 20} r="4" fill={BLEU} /> })}
      <g fontSize="12.5" fill={INK}>
        <text x="380" y="500" fontWeight="700" fill="#2F5389">xylème · sève brute ↑</text><text x="380" y="516" fill="#4A514E">cellules mortes, lignifiées</text>
        <text x="560" y="500" fontWeight="700" fill="#A8582A">phloème · sucres ↓</text>
        <text x="708" y="100" fontSize="11">cellules compagnes</text>
        <text x="708" y="200" fontSize="11">plaques criblées</text>
      </g>
    </svg>
  )
}

// ------------------------------------------------------------------ la double fécondation

function VueFecondation({ etape, p }: VueProps) {
  const avance = clamp((etape + p) / 3)
  const tube: [number, number][] = [[200, 92], [204, 160], [198, 240], [206, 300], [214, 352]]
  const [tx, ty] = surChemin(tube, avance)
  const graine = etape === 5
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Fécondation d’une plante à fleurs, étape ${etape + 1} sur 6 : le tube pollinique livre deux spermatozoïdes à l’ovule.`}>
      {/* la fleur en coupe */}
      <path d="M200 380 L200 510" stroke={VEG} strokeWidth="12" />
      <path d="M150 380 C120 350 120 300 150 280 M250 380 C280 350 280 300 250 280" stroke={VEG} strokeWidth="6" fill="none" />
      <path d="M160 370 C70 350 20 240 40 140 C110 170 160 260 180 340 Z" fill={graine ? '#E8D8DC' : '#F2B8C6'} stroke={INK} opacity={graine ? 0.5 : 1} />
      <path d="M240 370 C330 350 380 240 360 140 C290 170 240 260 220 340 Z" fill={graine ? '#E8D8DC' : '#F2B8C6'} stroke={INK} opacity={graine ? 0.5 : 1} />
      <path d="M168 380 C150 340 150 320 160 300 C176 280 224 280 240 300 C250 320 250 340 232 380 Z" fill={graine ? '#D9A55A' : '#E9D7A8'} stroke={INK} strokeWidth="2" />
      <rect x="193" y="96" width="14" height="200" fill="#E9D7A8" stroke={INK} />
      <path d="M180 96 C180 78 220 78 220 96 C220 106 180 106 180 96 Z" fill="#D9B44A" stroke={INK} />
      <g stroke={INK} strokeWidth="1.6"><path d="M172 360 C150 300 130 230 120 180" /><path d="M228 360 C250 300 270 230 280 180" /></g>
      <ellipse cx="120" cy="170" rx="10" ry="18" fill={JAUNE} stroke={INK} /><ellipse cx="280" cy="170" rx="10" ry="18" fill={JAUNE} stroke={INK} />
      <ellipse cx="214" cy="350" rx="11" ry="15" fill="#F7EEE9" stroke={INK} /><ellipse cx="186" cy="345" rx="10" ry="14" fill="#F7EEE9" stroke={INK} />
      <circle cx="200" cy="88" r="7" fill={JAUNE} stroke={INK} />
      {etape >= 1 && etape <= 2 && <polyline points={poly(tube.slice(0, Math.max(2, Math.ceil(avance * tube.length))))} fill="none" stroke={CORAIL} strokeWidth="2.5" />}
      {etape >= 1 && etape <= 2 && <circle cx={tx} cy={ty} r="4" fill={CORAIL} />}
      {etape === 0 && <circle cx={200} cy={88} r={7 + 6 * p} fill="none" stroke={CORAIL} strokeWidth="2" />}
      <g fontSize="12.5" fill={INK}>
        <text x="230" y="84" fontWeight="700">stigmate</text><text x="214" y="200">style</text><text x="250" y="380">ovaire</text>
        <text x="20" y="130">pétale</text><text x="290" y="160">étamine</text>
        {graine && <text x="120" y="420" fontWeight="700" fill="#8C6A10">l’ovaire devient fruit</text>}
      </g>
      {/* le sac embryonnaire */}
      <text x="430" y="40" fontSize="13" fontWeight="700" fill={INK}>{graine ? 'La graine' : 'L’ovule et son sac embryonnaire'}</text>
      <path d="M590 60 C700 60 740 170 736 260 C732 380 670 470 590 470 C510 470 448 380 444 260 C440 170 480 60 590 60 Z" fill={graine ? '#D9B98A' : '#F2E6D6'} stroke={INK} strokeWidth="2" />
      <path d="M590 100 C670 100 690 180 688 260 C686 360 650 420 590 420 C530 420 494 360 492 260 C490 180 510 100 590 100 Z" fill={graine ? '#F4E2C8' : '#FBF5EC'} stroke={INK} />
      {!graine && <>
        {[[555, 120], [590, 112], [625, 120]].map(([x, y], i) => <Sphere key={i} x={x} y={y} r={13} couleur="#DDD8CE" />)}
        <Sphere x={590} y={250} r={etape >= 4 ? 40 : 34} couleur={etape >= 4 ? '#F7D9A0' : '#FBE6C6'} />
        <Sphere x={590} y={250} r={9} couleur={etape >= 4 ? CORAIL : '#C9A227'} />
        <ellipse cx="565" cy="380" rx="16" ry="22" fill="#E9D7A8" stroke={INK} /><ellipse cx="615" cy="380" rx="16" ry="22" fill="#E9D7A8" stroke={INK} opacity={etape >= 2 ? 0.4 : 1} />
        <Sphere x={590} y={340} r={20} couleur={etape >= 3 ? '#F28A9C' : '#F2B8C6'} />
        <Sphere x={590} y={340} r={6} couleur={etape >= 3 ? CORAIL : '#B8607A'} contour={false} />
        {etape === 2 && [0, 1].map((k) => <Sphere key={k} x={604 + k * 8} y={440 - p * 60} r={5} couleur={CORAIL} />)}
        {etape === 3 && <Sphere x={lerp(600, 590, p)} y={lerp(380, 340, p)} r={5} couleur={CORAIL} />}
        {etape === 4 && <Sphere x={lerp(608, 590, p)} y={lerp(370, 255, p)} r={5} couleur={CORAIL} />}
        <path d="M575 470 L590 440 L605 470" fill="none" stroke={INK} />
      </>}
      {graine && <>
        <path d="M560 300 C540 240 560 180 600 170 C640 180 650 240 630 300 C620 330 580 330 560 300 Z" fill="#9DBB8A" stroke={INK} />
        <text x="520" y="360" fontSize="12.5" fill={INK}>embryon (2n), entouré de l’albumen (3n)</text>
        <text x="520" y="378" fontSize="12.5" fill={INK}>et d’un tégument protecteur</text>
      </>}
      {!graine && <g fontSize="12" fill={INK}>
        <text x="650" y="124">antipodes</text><text x="636" y="250">cellule centrale</text><text x="616" y="344">oosphère</text>
        <text x="636" y="390">synergides</text><text x="540" y="496">micropyle</text>
      </g>}
    </svg>
  )
}

// ------------------------------------------------------------------ la reproduction asexuée

function VueAsexuee({ etape, p, t }: VueProps) {
  const pousse = (k: number) => (k < etape ? 1 : k === etape ? p : 0)
  // une scène par étape, en grand ; les trois autres attendent en vignettes à droite
  const cadre = (k: number, _x: number, _y: number, titre: string, corps: ReactNode) => {
    const actif = k === etape
    const rang = [0, 1, 2, 3].filter((i) => i !== etape).indexOf(k)
    const tr = actif ? 'translate(10px, 8px) scale(1.55)' : `translate(626px, ${8 + rang * 104}px) scale(0.43)`
    return (
      <g style={{ transform: tr, transition: 'transform 0.7s cubic-bezier(.4,0,.2,1)' }}>
        <rect width="380" height="200" fill="#FBFAF7" stroke={actif ? CORAIL : INK} strokeWidth={actif ? 1.6 : 2.2} />
        <text x="12" y="22" fontSize={actif ? 13.5 : 26} fontWeight="700" fill={INK}>{titre}</text>
        {corps}
      </g>
    )
  }
  const g0 = pousse(0), g1 = pousse(1), g2 = pousse(2), g3 = pousse(3)
  const mit = (t * 0.5) % 1
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label="Quatre façons de se reproduire sans fécondation, une à la fois en grand : stolon, tubercule, bouture, apomixie ; en bas, une mitose qui donne deux cellules identiques.">
      {cadre(0, 10, 10, 'Stolon · fraisier', <>
        <rect x="0" y="140" width="380" height="60" fill="#C9B79A" />
        <path d="M70 140 L70 90" stroke={VEG} strokeWidth="4" /><ellipse cx="60" cy="80" rx="24" ry="12" fill={VEG} /><ellipse cx="88" cy="90" rx="22" ry="11" fill={VEG} />
        <path d={`M70 140 C${120} ${128} ${170 + 100 * g0} ${128} ${170 + 120 * g0} 140`} stroke="#8CA34A" strokeWidth="3" fill="none" />
        {g0 > 0.6 && <><path d={`M${290} 140 L290 ${140 - 50 * (g0 - 0.6) / 0.4}`} stroke={VEG} strokeWidth="3" /><path d="M290 142 l-8 26 M290 142 l8 28" stroke="#8C6A3A" strokeWidth="1.5" opacity={(g0 - 0.6) / 0.4} /></>}
      </>)}
      {cadre(1, 410, 10, 'Tubercule · pomme de terre', <>
        <rect x="0" y="120" width="380" height="80" fill="#C9B79A" />
        <ellipse cx="190" cy="150" rx="50" ry="30" fill="#D9B98A" stroke={INK} />
        {[[160, 140], [210, 136], [196, 165]].map(([x, y], k) => <g key={k}><circle cx={x} cy={y} r="3" fill="#6E5A3A" />{g1 > 0.2 && <path d={`M${x} ${y} L${x + (k - 1) * 10} ${y - 70 * g1}`} stroke={VEG} strokeWidth="3" />}</g>)}
      </>)}
      {cadre(2, 10, 220, 'Bouture', <>
        <rect x="150" y="60" width="80" height="130" fill="#E6F0F2" stroke={INK} /><rect x="150" y="100" width="80" height="90" fill="#BFD7E0" />
        <path d="M190 170 L190 30" stroke={VEG} strokeWidth="5" /><ellipse cx="168" cy="40" rx="20" ry="9" fill={VEG} /><ellipse cx="212" cy="52" rx="20" ry="9" fill={VEG} />
        {[-1, 0, 1].map((k) => <path key={k} d={`M190 170 l${k * 22 * g2} ${20 * g2}`} stroke="#E6D6B4" strokeWidth="2" />)}
      </>)}
      {cadre(3, 410, 220, 'Apomixie · graine clonale', <>
        <path d="M190 40 C150 40 120 80 120 120 C120 160 150 190 190 190 C230 190 260 160 260 120 C260 80 230 40 190 40 Z" fill="#E9D7A8" stroke={INK} />
        <ellipse cx="190" cy="120" rx="34" ry="50" fill="#F7EEE9" stroke={INK} />
        <Sphere x={190} y={140} r={8 + 6 * g3} couleur="#F2B8C6" />
        <path d="M290 60 L250 100" stroke="#B3B7B5" strokeWidth="3" /><path d="M282 56 l16 16 M298 56 l-16 16" stroke={CORAIL} strokeWidth="3" />
        <text x="270" y="130" fontSize="12" fill={INK}>sans pollen</text>
      </>)}
      <g transform="translate(10 430)">
        <rect width="780" height="84" fill={INK} />
        <text x="16" y="24" fontSize="13" fontWeight="700" fill="#FBFAF7">Aucune fécondation : les nouvelles cellules naissent par mitose.</text>
        <text x="16" y="44" fontSize="12" fill="#D8D2C6">La plante fille a exactement l’ADN de la mère : c’est un clone.</text>
        <g transform="translate(560 42)">
          <ellipse cx={-20 * mit} cy="0" rx={26 - 4 * mit} ry="22" fill="#9DBB8A" stroke="#FBFAF7" />
          <ellipse cx={20 * mit} cy="0" rx={26 - 4 * mit} ry="22" fill="#9DBB8A" stroke="#FBFAF7" />
          <path d={`M${-20 * mit - 8} -4 q8 8 16 0`} stroke="#5A3F86" strokeWidth="3" fill="none" /><path d={`M${20 * mit - 8} -4 q8 8 16 0`} stroke="#5A3F86" strokeWidth="3" fill="none" />
        </g>
      </g>
    </svg>
  )
}

// ------------------------------------------------------------------ l'absorption racinaire

function VueAbsorption({ etape, p, t }: VueProps) {
  const cx = 470, cy = 260
  const anneau = (r: number, n: number, rw: number, col: string, st = '#8C7A5A') => Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n
    return <ellipse key={i} cx={cx + r * Math.cos(a)} cy={cy + r * Math.sin(a)} rx={rw} ry={rw * 0.8} fill={col} stroke={st} strokeWidth="0.8" transform={`rotate(${(a * 180) / Math.PI} ${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)})`} />
  })
  // le trajet d'une goutte : poil → cortex (entre les cellules) → endoderme (à travers) → xylème
  const trajet: [number, number][] = [[800, 260], [690, 260], [600, 262], [560, 262], [548, 262], [520, 262], [490, 262]]
  const s = clamp((etape + p) / 5)
  const [gx, gy] = surChemin(trajet, s)
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Coupe de racine, étape ${etape + 1} sur 5 : l’eau entre par les poils absorbants et doit traverser l’endoderme.`}>
      <circle cx={cx} cy={cy} r="210" fill="#EFE6D2" stroke={INK} strokeWidth="1.8" />
      {anneau(198, 50, 12, '#F6EFDD')}
      {anneau(160, 34, 18, '#F7F1E2')}
      {anneau(128, 28, 13, '#F7F1E2')}
      {anneau(96, 22, 12, etape >= 2 ? '#E8C98A' : '#E8D9AE', '#8C6A10')}
      {Array.from({ length: 22 }, (_, i) => { const a = (2 * Math.PI * (i + 0.5)) / 22; return <rect key={i} x={cx + 96 * Math.cos(a) - 3} y={cy + 96 * Math.sin(a) - 3} width="6" height="6" fill={etape >= 2 ? '#B8431F' : '#5A3A1A'} /> })}
      {anneau(76, 18, 8, '#F4E2C8')}
      <path d={`M${cx} ${cy - 62} L${cx + 16} ${cy - 16} L${cx + 62} ${cy} L${cx + 16} ${cy + 16} L${cx} ${cy + 62} L${cx - 16} ${cy + 16} L${cx - 62} ${cy} L${cx - 16} ${cy - 16} Z`} fill="#7FA6C9" stroke={INK} />
      {[[38, -38], [-38, -38], [38, 38], [-38, 38]].map(([dx, dy], i) => <Sphere key={i} x={cx + dx} y={cy + dy} r={11} couleur={SUCRE} />)}
      <path d={`M${cx + 210} ${cy} L${cx + 300} ${cy - 6}`} stroke="#8C7A5A" strokeWidth="6" strokeLinecap="round" />
      {Array.from({ length: 12 }, (_, i) => { const a = i * 0.52; return <line key={i} x1={cx + 208 * Math.cos(a)} y1={cy + 208 * Math.sin(a)} x2={cx + 238 * Math.cos(a)} y2={cy + 238 * Math.sin(a)} stroke="#4E3A2A" strokeWidth="1.4" /> })}
      {etape >= 1 && etape <= 3 && Array.from({ length: 5 }, (_, i) => {
        const f = (t * 0.4 + i / 5) % 1
        const stop = etape >= 2 ? 0.62 : 1
        const ff = Math.min(f, stop)
        return <circle key={i} cx={cx + 200 - ff * 120} cy={cy - 30 + i * 14} r="3.5" fill={BLEU} opacity={f > stop ? 0.4 : 0.85} strokeDasharray="2 2" />
      })}
      <Sphere x={gx} y={gy} r={7} couleur={BLEU} />
      <g fontSize="12.5" fill={INK}>
        <text x="20" y="40" fontWeight="700">Racine en coupe</text>
        <text x="20" y="80">épiderme et poils absorbants</text><text x="20" y="100">cortex</text>
        <text x="20" y="120" fill={etape >= 2 ? '#B8431F' : INK} fontWeight={etape >= 2 ? 700 : 400}>endoderme + bande de Caspary</text>
        <text x="20" y="140">péricycle</text>
        <text x="20" y="160" fill="#2F5389">xylème (étoile)</text><text x="20" y="180" fill="#A8582A">phloème</text>
        <text x="20" y="480" fill="#4A514E">goutte bleue : une molécule d’eau, du sol au xylème</text>
      </g>
    </svg>
  )
}

// ------------------------------------------------------------------ les stomates

function VueStomates({ etape, p, t }: VueProps) {
  const ouvert = etape === 0 ? 0.2 : etape === 1 ? 0.2 + 0.8 * p : etape === 4 ? 1 - p : 1
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Coupe de feuille et stomate, étape ${etape + 1} sur 5 : ouverture, entrée du CO₂, transpiration, fermeture.`}>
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
      {etape === 0 && [100, 300, 500, 700].map((x) => <path key={x} d={`M${x} 0 L${x} 36`} stroke={JAUNE} strokeWidth="4" />)}
      {etape >= 2 && etape <= 3 && Array.from({ length: 5 }, (_, i) => { const f = (t * 0.5 + i / 5) % 1; return <Molecule key={i} x={400 + (i - 2) * 30 * f} y={380 - f * 220} type="co2" /> })}
      {etape === 2 && Array.from({ length: 4 }, (_, i) => { const f = (t * 0.5 + i / 4) % 1; return <Molecule key={'o' + i} x={300 + i * 60} y={160 + f * 40} type="o2" /> })}
      {etape === 3 && Array.from({ length: 5 }, (_, i) => { const f = (t * 0.6 + i / 5) % 1; return <g key={'h' + i} opacity={1 - f * 0.6}><Sphere x={400 + (i - 2) * 12} y={320 + f * 120} r={4.5} couleur="#9CC3E6" /></g> })}
      {/* le stomate vu de dessus */}
      <g transform="translate(130 430)">
        <path d={`M${-50 - 6 * ouvert} 0 C${-50 - 6 * ouvert} -60 ${-4 - 8 * ouvert} -64 ${-4 - 8 * ouvert} 0 C${-4 - 8 * ouvert} 64 ${-50 - 6 * ouvert} 60 ${-50 - 6 * ouvert} 0 Z`} fill="#9DBB8A" stroke={INK} strokeWidth="1.5" />
        <path d={`M${50 + 6 * ouvert} 0 C${50 + 6 * ouvert} -60 ${4 + 8 * ouvert} -64 ${4 + 8 * ouvert} 0 C${4 + 8 * ouvert} 64 ${50 + 6 * ouvert} 60 ${50 + 6 * ouvert} 0 Z`} fill="#9DBB8A" stroke={INK} strokeWidth="1.5" />
        {(etape === 1 || etape === 4) && [0, 1, 2].map((k) => <Sphere key={k} x={(k - 1) * 30} y={etape === 1 ? -70 + 50 * p : -20 - 50 * p} r={5} couleur={VIOLET} />)}
        {[-1, 1].map((c) => [0, 1, 2, 3].map((j) => <Sphere key={`${c}${j}`} x={c * (26 + 6 * ouvert)} y={-36 + j * 24} r={4} couleur="#3F7A32" contour={false} />))}
      </g>
      <g fontSize="12.5" fill={INK}>
        <text x="240" y="400" fontWeight="700">Stomate vu de dessus</text>
        <text x="240" y="420">{ouvert > 0.6 ? 'ouvert : cellules de garde gonflées' : 'fermé : cellules de garde affaissées'}</text>
        <text x="240" y="440" fill="#5A3F86">violet : ions potassium (K⁺)</text>
        <text x="480" y="400" fill="#4A514E">gris : CO₂ qui entre</text><text x="480" y="420" fill="#3B6E2C">vert : O₂ produit</text><text x="480" y="440" fill="#2F5389">bleu clair : vapeur d’eau</text>
        <text x="600" y="66">épiderme</text><text x="600" y="140" fill="#FBFAF7" fontWeight="700">palissadique</text><text x="300" y="290">lacuneux · air</text>
      </g>
    </svg>
  )
}

// ------------------------------------------------------------------ la vie d'une bactérie


// ------------------------------------------------------------------ l'hyphe

function VueHyphe({ etape, p, t }: VueProps) {
  const pousse = (t * 6) % 120
  const bout = 600 + pousse
  const H = 66 // demi-épaisseur dessinée : l'hyphe remplit la scène
  const c = 250
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Hyphe en coupe, étape ${etape + 1} sur 5 : les vésicules vont vers la pointe, s’y regroupent et fusionnent ; l’hyphe avance.`}>
      <defs>
        <linearGradient id="hy-paroi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FBF6EC" /><stop offset="0.5" stopColor="#F1E5CF" /><stop offset="1" stopColor="#DCCAA8" /></linearGradient>
        <radialGradient id="hy-pointe" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#F4A07E" stopOpacity="0.8" /><stop offset="1" stopColor="#F4A07E" stopOpacity="0" /></radialGradient>
      </defs>
      <OmbreSol cx={(20 + bout) / 2} cy={c + H + 22} rx={(bout - 20) / 2} ry={10} />
      <path data-brut d={`M10 ${c - H} L${bout - 60} ${c - H} C${bout - 10} ${c - H} ${bout + 30} ${c - 30} ${bout + 30} ${c} C${bout + 30} ${c + 30} ${bout - 10} ${c + H} ${bout - 60} ${c + H} L10 ${c + H} Z`} fill="url(#hy-paroi)" stroke="#A88B5A" strokeWidth="4" />
      <path data-brut d={`M20 ${c - H + 10} L${bout - 70} ${c - H + 10}`} stroke="#FFFFFF" strokeWidth="5" opacity="0.6" strokeLinecap="round" />
      {[170, 360].map((x) => <g key={x} stroke="#A88B5A" strokeWidth="4"><line x1={x} y1={c - H} x2={x} y2={c - 10} /><line x1={x} y1={c + 10} x2={x} y2={c + H} /></g>)}
      <g stroke={VIOLET} strokeWidth="2" opacity={etape === 1 ? 1 : 0.45}>{[-26, -9, 9, 26].map((dy) => <line key={dy} x1="20" y1={c + dy} x2={bout - 40} y2={c + dy} />)}</g>
      {[80, 270, 470].map((x) => <Sphere key={x} x={x} y={c + 20} r={18} couleur="#6E4FA0" />)}
      {[120, 310, 520].map((x, i) => <ellipse key={i} cx={x} cy={c - 34} rx="20" ry="8" fill="#9FC2A6" stroke="#5E8A66" />)}
      {Array.from({ length: 18 }, (_, i) => {
        const f = (t * 0.25 + i / 18) % 1
        const x = lerp(200, bout - 30, etape >= 1 ? f : 0.1 + i * 0.02)
        return <Sphere key={i} x={x} y={c - 30 + (i % 5) * 15} r={i % 2 ? 4.5 : 6.5} couleur={JAUNE} />
      })}
      <circle data-brut cx={bout - 8} cy={c} r={44} fill="url(#hy-pointe)" opacity={etape === 2 ? 1 : 0.6} />
      {Array.from({ length: 12 }, (_, i) => <Sphere key={'s' + i} x={bout - 8 + 13 * Math.cos(i * 0.52)} y={c + 13 * Math.sin(i * 0.52)} r={3.5} couleur={CORAIL} reflet={false} />)}
      {etape === 3 && [0, 1, 2].map((k) => <circle key={k} cx={bout + 18 + p * 12} cy={c - 18 + k * 18} r="5" fill={CORAIL} opacity={1 - p} />)}
      {etape === 4 && <path d={`M330 ${c + H} C330 ${c + H + 30} 326 ${c + H + 40 + 80 * p} 320 ${c + H + 50 + 100 * p} L360 ${c + H + 50 + 100 * p} C362 ${c + H + 40 + 80 * p} 364 ${c + H + 30} 366 ${c + H}`} fill="#F1E5CF" stroke="#A88B5A" strokeWidth="3" />}
      <g fontSize="14" fill={INK}>
        <text x={bout - 150} y={c - H - 30} fontWeight="700" fill="#B8431F">Spitzenkörper</text>
        <text x="130" y={c - H - 14}>septum à pore</text><text x="60" y={c + H + 44}>noyaux</text>
        <text x="420" y={c + H + 44} fill="#5A3F86">microtubules et actine : les rails</text>
        <text x="420" y={c + H + 64} fill="#8C6A10">vésicules : enzymes de la paroi</text>
        <text x="20" y={c - H - 14} fill="#6B716E">paroi de chitine</text>
        <text x="20" y="44" fontSize="16" fontWeight="700">L’hyphe pousse seulement par sa pointe</text>
        <text x="20" y="66" fill="#4A514E">+ {Math.round(pousse)} µm<tspan> depuis le début (accéléré)</tspan></text>
      </g>
    </svg>
  )
}

// ------------------------------------------------------------------ la mycorhize

/** Un arbuscule : le champignon se ramifie en buisson dans une cellule de la racine, sans percer sa membrane. */
function Arbuscule({ x, y, croissance }: { x: number; y: number; croissance: number }) {
  const g = Math.max(0.001, croissance)
  return (
    <g transform={`translate(${x} ${y}) scale(${g})`}>
      <Tube d="M0 48 L0 8" couleur="#C9A66B" largeur={6} />
      {[-1, 1].map((sx) => (
        <g key={sx}>
          <Tube d={`M0 14 C${sx * 10} 6 ${sx * 18} 0 ${sx * 22} -10`} couleur="#C9A66B" largeur={4.5} />
          <Tube d={`M${sx * 22} -10 C${sx * 26} -18 ${sx * 34} -20 ${sx * 38} -28 M${sx * 22} -10 C${sx * 18} -20 ${sx * 18} -28 ${sx * 14} -36`} couleur="#D8B97E" largeur={3} />
          <Tube d={`M0 8 C${sx * 4} -6 ${sx * 6} -16 ${sx * 4} -30`} couleur="#D8B97E" largeur={3} />
        </g>
      ))}
    </g>
  )
}

function VueMycorhize({ etape, t }: VueProps) {
  const cellules = [0, 1, 2, 3].flatMap((c) => [0, 1].map((r) => ({ x: 280 + c * 124, y: 60 + r * 136, c, r })))
  return (
    <svg viewBox="0 0 800 520" className="h-full w-full" role="img" aria-label={`Mycorhize à arbuscules, étape ${etape + 1} sur 5 : le champignon livre phosphore et azote, la plante paie en carbone.`}>
      <defs>
        <linearGradient id="myc-sol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E2D3B4" /><stop offset="1" stopColor="#C8B38A" /></linearGradient>
        <linearGradient id="myc-racine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F7EFDF" /><stop offset="1" stopColor="#E8DAC0" /></linearGradient>
      </defs>
      <rect data-brut x="0" y="0" width="800" height="520" fill="url(#myc-sol)" />
      {Array.from({ length: 26 }, (_, i) => <ellipse key={i} data-brut cx={(i * 97) % 240 + 10} cy={(i * 53) % 470 + 30} rx={4 + (i % 4) * 2} ry={3 + (i % 3)} fill="#A8916A" opacity="0.5" />)}
      <OmbreSol cx={520} cy={348} rx={250} ry={10} />
      <rect data-brut x="260" y="40" width="520" height="300" rx="24" fill="url(#myc-racine)" stroke="#A88B5A" strokeWidth="3" />
      {cellules.map(({ x, y, c, r }) => (
        <g key={`${c}${r}`}>
          <rect data-brut x={x} y={y} width="114" height="126" rx="14" fill="#FBF6EA" stroke="#C4AE85" strokeWidth="1.5" />
          <rect data-brut x={x + 4} y={y + 4} width="38" height="118" rx="12" fill="#FFFFFF" opacity="0.4" />
          <Sphere x={x + 84} y={y + 96} r={10} couleur="#7B5EA7" />
        </g>
      ))}
      <Arbuscule x={337} y={130} croissance={etape >= 1 ? 1 : 0.15} />
      <Arbuscule x={585} y={266} croissance={etape >= 1 ? 1 : 0.15} />
      {[[40, 420, 220, 300], [60, 300, 260, 200], [120, 480, 300, 330], [20, 200, 260, 120]].map(([x1, y1, x2, y2], i) => (
        <Tube key={i} d={`M${x1} ${y1} C${(x1 + x2) / 2} ${y1 - 40} ${(x1 + x2) / 2} ${y2 + 40} ${x2} ${y2}`} couleur="#C9A66B" largeur={5} />
      ))}
      <g opacity={etape >= 1 ? 1 : 0.3}><Tube d="M260 200 C300 190 320 180 337 170" couleur="#C9A66B" largeur={5} /></g>
      {etape >= 2 && Array.from({ length: 6 }, (_, i) => { const f = (t * 0.3 + i / 6) % 1; return <Sphere key={i} x={lerp(40, 337, f)} y={lerp(420, 140, f)} r={6} couleur={BLEU} /> })}
      {etape >= 3 && Array.from({ length: 6 }, (_, i) => { const f = (t * 0.3 + i / 6) % 1; return <Sphere key={'c' + i} x={lerp(585, 120, f)} y={lerp(266, 480, f)} r={6} couleur={SUCRE} /> })}
      {etape === 4 && <text x="280" y="384" fontSize="14" fontWeight="700" fill="#B8431F">la plante règle le débit selon ses besoins</text>}
      <g fontSize="14" fill={INK}>
        <text x="280" y="30" fontWeight="700">Cortex de la racine</text>
        <text x="20" y="40" fontWeight="700">Le sol</text>
        <text x="20" y="60" fill="#4A514E" fontSize="13">les hyphes vont bien plus loin</text>
        <text x="20" y="77" fill="#4A514E" fontSize="13">que la racine</text>
        <text x="20" y="500" fill="#2F5389">bleu : phosphore, azote → plante</text>
        <text x="320" y="500" fill="#A8582A">orange : carbone de la photosynthèse → champignon</text>
      </g>
      <Etiquette x={345} y={112} tx={420} ty={30}>arbuscule</Etiquette>
    </svg>
  )
}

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
    Vue: VueSeves,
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
    Vue: VueFecondation,
    droite: () => (
      <>
        <Sec titre="Propre aux plantes à fleurs">Chez les animaux, un seul spermatozoïde féconde un seul ovule. Ici, deux fécondations ont lieu dans le même ovule.</Sec>
        <Sec titre="L’albumen">Issu de la cellule centrale, la plus grande cellule du sac embryonnaire, il nourrit l’embryon. Dans les céréales, c’est l’essentiel de ce que nous mangeons.</Sec>
      </>
    ),
    sources: [SV.adhikari, SV.liyang], suite: { to: '/fonction/asexuee', label: 'Et sans fécondation ? →' },
  },
  asexuee: {
    key: 'asexuee', organe: 'tige', fil: 'Végétal · plante entière', titre: 'Se reproduire sans fleur',
    chapo: 'Un morceau de la plante mère suffit à en faire une nouvelle, par simples mitoses.',
    echelle: 'échelle 01 · plusieurs semaines, accéléré', duree: 3,
    etapes: ['Stolon : une tige court au sol et s’enracine plus loin.', 'Tubercule : chaque « œil » d’une pomme de terre donne une nouvelle plante.',
      'Bouture : un fragment de tige fait pousser des racines.', 'Apomixie : une graine se forme sans fécondation ; l’embryon est un clone de la mère.'],
    Vue: VueAsexuee,
    droite: () => (
      <>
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
    Vue: VueAbsorption,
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
    Vue: VueStomates,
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
    Vue: VueHyphe,
    droite: () => (
      <>
        <Sec titre="Le gouvernail">La position du Spitzenkörper décide où les vésicules fusionnent, donc dans quelle direction l’hyphe pousse.</Sec>
        <Sec titre="Pas toutes pareilles">Les grosses et les petites vésicules ne portent pas les mêmes enzymes ; elles se rangent en couches dans le Spitzenkörper.</Sec>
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
    Vue: VueMycorhize,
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
