import { useRetiens } from '@/lib/chemin'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Go, V3Legende, V3Frame, V3Header, V3Panel, V3Strip, V3Suite, V3Vitesse, Fleche } from '@/components/V3Shell'
import { DUREES, facteurVitesse, useVitesse } from '@/lib/vitesse'
import { Stage3D } from '@/components/Stage3D'
import { Foie3D, type ModeFoie } from '@/components/patho/Foie3D'
import { Masculin3D, TubeSeminifere } from '@/components/repro/Masculin3D'
import { PathoScene } from '@/components/patho/PathoScene'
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
  scene: ModeFoie | 'azf' | 'klinefelter' | 'tumeur' | 'prostate' | 'gen'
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
  const org = organOf(organe)
  useRetiens({ organe, ...(pa?.appareil ? { appareil: pa.appareil } : {}) })
  const cle = `${organe}/${i}`
  const generique: ReglageGenerique | undefined = REGLAGES_GENERIQUES[cle]
  const reglage = (REGLAGES[cle] ?? (generique ? { ...generique, scene: 'gen' } : undefined)) as Reglage | undefined

  const [val, setVal] = useState(reglage?.depart ?? 0)
  const [on, setOn] = useState<Record<string, boolean>>({})
  // à l'arrivée, l'évolution se joue toute seule : du tissu sain à la maladie,
  // avec une pause à chaque repère pour lire ce qui change et pourquoi
  const [joue, setJoue] = useState(false)
  const pause = useRef(0)
  const stadeRef = useRef(0)
  useEffect(() => {
    setOn(reglage?.scene === 'steatose' ? { metabo: true } : {})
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
  return (
    <V3Frame>
      <div className="absolute inset-0">
        {reglage ? (
          <Stage3D fit={false} controls background="#FBFAF7" className="h-full w-full" maxDistance={16}>
            {generique && org
              ? <group scale={1.08}><PathoScene organe={org} v={stadeRef} mode={generique.mode} variante={generique.variante} on={on} lesion={generique.lesion} taille={generique.taille} macro={generique.macro} /></group>
              : organe === 'foie'
              ? <group position={[-0.9, 0, 0]} scale={0.85}><Foie3D v={stadeRef} mode={reglage.scene as ModeFoie} /></group>
              : <SceneMasculin scene={reglage.scene} stade={stade} on={on} v={stadeRef} />}
          </Stage3D>
        ) : null}
        {reglage && (
          <V3Legende couleur={etape === 0 ? '#1E6B57' : '#B4472F'}
            tete={etape === 0 ? `Point de départ · ${reglage.reperes[0]}` : `Étape ${etape} / ${reglage.reperes.length - 1} · ${reglage.reperes[etape]}`}
            actions={(
              <>
                <button type="button" className="pointer-events-auto rounded-[2px] border border-ink bg-ink px-2.5 py-[5px] text-[12px] leading-none text-canvas"
                  onClick={() => { if (val >= reglage.max) { setVal(reglage.min); pause.current = 0 } setJoue((x) => !x) }}>{joue ? 'Pause' : val >= reglage.max ? 'Revoir ▸' : 'Lancer ▸'}</button>
                <V3Vitesse />
                {reglage.reperes.map((r, k) => (
                  <button key={k} type="button" aria-current={k === etape ? 'step' : undefined} onClick={() => { setJoue(false); pause.current = 0; setVal(reperesVal[k]) }}
                    className={`pointer-events-auto rounded-[2px] border px-2.5 py-[5px] text-[12px] leading-none transition-colors ${k === etape ? 'border-accent bg-accent text-canvas' : 'border-hairline-strong bg-canvas text-accent'}`}>{r}</button>
                ))}
              </>
            )}>
            {reglage.phrase(stade, on)}
          </V3Legende>
        )}
        {reglage ? null : (
          <div className="flex h-full w-full items-center justify-center" style={{ background: 'var(--ck-scene, #FBFAF7)' }}>
            <div className="max-w-[420px] rounded-[3px] border border-dashed border-hairline-strong px-6 py-5 text-center">
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Scène 3D en construction</div>
              <p className="mt-2 text-[13px] leading-snug text-ink-soft">Le texte de cette pathologie est en place ; sa scène 3D arrive dans les prochaines livraisons.</p>
            </div>
          </div>
        )}
      </div>

      <V3Header active="Organe" meta={<span className="font-mono text-[12px] text-ink-muted">{org?.name} · pathologie {i + 1} / {liste.length}</span>} />

      <V3Panel side="left" width={340}>
        <div className="font-mono text-[11.5px] uppercase tracking-[0.06em] text-[#B4472F]">{org?.name} · pathologie</div>
        <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">{pa.nom}</h1>
        {reglage && reglage.scene === 'steatose' && (
          <div className="mt-2 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">stade : {STADES[Math.min(4, Math.floor(stade + 0.0001))]}</div>
        )}
        <div className="mt-3 flex flex-col gap-2 text-[13px] leading-snug text-ink-soft">
          <div><span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted">Organe · </span>{pa.macro}</div>
          <div><span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted">Cellule · </span>{pa.cellule}</div>
          <div><span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted">Gènes · </span><span className="font-mono text-[12px] text-[#1E6B57]">{pa.genes}</span></div>
        </div>
        {reglage && <p className="mt-3 border-t border-hairline pt-3 text-[13px] leading-snug text-ink">{reglage.phrase(stade, on)}</p>}
        {reglage && organe === 'foie' && <p className="mt-2 text-[11.5px] text-ink-muted">Dans la scène : à gauche sain, à droite malade ; en haut l’organe, en bas l’hépatocyte.</p>}
        {generique && <p className="mt-2 text-[11.5px] text-ink-muted">Dans la scène : à gauche l’organe{generique.lesion ? ' et ses lésions' : ''}, à droite le tissu vivant. Schéma : cellules grossies, proportions compressées.</p>}
        {reglage && !generique && organe === 'gonades' && <p className="mt-2 text-[11.5px] text-ink-muted">Dans la scène : à gauche l’organe, à droite le tube séminifère en coupe.</p>}
        {ATELIERS_DE_LA_PATHOLOGIE[cle] && (
          <div className="mt-3 border-t border-hairline pt-2.5">
            <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted">Pour comprendre le mécanisme</div>
            {ATELIERS_DE_LA_PATHOLOGIE[cle].map((l) => <Link key={l.to} to={l.to} className="mt-1 flex items-center gap-1.5 text-[12.5px] text-accent">{l.label}<Fleche taille="s" /></Link>)}
          </div>
        )}
        {org && tissuesOf(org)[0] && (
          <Link to={route.tissu(organe === 'gonades' && pa.appareil === 'feminin' ? 'ovaire' : tissuesOf(org)[0].key)} className="mt-3 flex items-center gap-1.5 text-[12.5px] text-accent">Comparer au tissu sain<Fleche taille="s" /></Link>
        )}
        <div className="mt-4">
          <Go to={route.organe(organe)} dir="up" label={org?.name ?? 'Organe'}
            className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">Remonter à l’organe</Go>
        </div>
      </V3Panel>

      <V3Panel side="right" width={330}>
        {reglage ? (
          <>
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{reglage.nom}</span>
              <span className="font-mono text-[14px] text-ink">{reglage.lit(val)}</span>
            </div>
            <input type="range" min={reglage.min} max={reglage.max} step={(reglage.max - reglage.min) / 200} value={val} aria-label={reglage.nom}
              onChange={(e) => { setJoue(false); setVal(+e.target.value) }} className="mt-2 w-full accent-[#B4472F]" />
            <div className="flex justify-between text-[10.5px] text-ink-muted">{reglage.reperes.map((r, k) => <span key={k} className={k === etape ? 'font-medium text-accent' : ''}>{r}</span>)}</div>
            <button type="button" onClick={() => { if (val >= reglage.max) { setVal(reglage.min); pause.current = 0 } setJoue((x) => !x) }}
              className="mt-2 rounded-[2px] border border-ink bg-ink px-3 py-[7px] text-[12.5px] text-canvas">{joue ? 'Pause' : val >= reglage.max ? 'Revoir du sain au malade' : 'Reprendre'}</button>
            {reglage.facteurs.length > 0 && <div className="mt-3 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{reglage.facteurs.length > 1 ? 'Facteurs' : 'Facteur ou traitement'}</div>}
            <div className="mt-1.5 flex flex-col gap-1">
              {reglage.facteurs.map((f) => (
                <label key={f.id} className="flex items-center gap-2 text-[12.5px] text-ink">
                  <input type="checkbox" checked={!!on[f.id]} onChange={(e) => setOn((o) => ({ ...o, [f.id]: e.target.checked }))} className="accent-[#B4472F]" />
                  {f.label}
                </label>
              ))}
            </div>
            {reglage.avertissement && <p className="mt-3 rounded-[2px] bg-[#F6E4DD] px-3 py-2 text-[11.5px] leading-snug text-[#8E3522]">{reglage.avertissement}</p>}
            <div className="mt-3 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Sources</div>
            {reglage.sources.map((so) => (
              <a key={so.doi} href={`https://doi.org/${so.doi}`} target="_blank" rel="noreferrer" className="mt-1 block text-[11.5px] leading-snug text-accent">{so.titre}</a>
            ))}
          </>
        ) : (
          <>
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Interactions prévues</div>
            {pa.gestes.map((g) => <p key={g} className="mt-1.5 text-[12.5px] leading-snug text-ink-soft"><b className="text-ink">{GESTES[g].nom}</b> : {GESTES[g].note}</p>)}
            <p className="mt-3 rounded-[2px] bg-well px-3 py-2 text-[11.5px] leading-snug text-ink-muted">Repères de manuel, en cours de vérification dans OMIM, NCBI Gene et PubMed.</p>
          </>
        )}
      </V3Panel>

      {liste.length > 1 && (
        <V3Suite rang={i + 1} total={liste.length}
          prec={i > 0 ? { label: liste[i - 1].nom, onGo: () => go(`/pathologie/${organe}/${i - 1}`, { dir: 'side', label: liste[i - 1].nom }) } : undefined}
          suiv={i < liste.length - 1 ? { label: liste[i + 1].nom, onGo: () => go(`/pathologie/${organe}/${i + 1}`, { dir: 'side', label: liste[i + 1].nom }) } : undefined} />
      )}
      <V3Strip grow min={130} items={liste.map((p, k) => ({
        key: p.nom, n: String(k + 1).padStart(2, '0'), label: p.nom, sub: p.genes, on: k === i,
        under: REGLAGES[`${organe}/${k}`] || REGLAGES_GENERIQUES[`${organe}/${k}`] ? '#1E6B57' : '#C98A12',
        onPick: () => go(`/pathologie/${organe}/${k}`, { dir: 'side', label: p.nom }),
      }))} />
    </V3Frame>
  )
}
