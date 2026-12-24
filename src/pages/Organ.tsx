import { retiensRegne } from '@/lib/chemin'
import { useRetiens } from '@/lib/chemin'
import { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Go, V3Bar, V3Frame, V3Header, V3Ladder, V3Panel, V3Pill, V3Strip, V3Dessus } from '@/components/V3Shell'
import { MethodLinks } from '@/components/MethodLinks'
import { methodsForOrgan } from '@/lib/methods'
import { HoverLens, type LensContent } from '@/components/HoverLens'
import { tissueLens } from '@/components/lenses'
import { useGo } from '@/lib/transition'
import { Stage3D } from '@/components/Stage3D'
import { Body3D } from '@/components/Body3D'
import { Organ3D } from '@/components/Organ3D'
import { FlowArrow } from '@/components/FlowArrow'
import { KINDS, isolated, ladderRows, organOf, organsOf, route, thumbOrgan, tissueOf, tissuesOf, type Kind } from '@/lib/descent'
import { ORGAN_DIFF, ORGAN_LAYERS, ORGAN_PARTIES, OVAIRE_DIFF, OVAIRE_LAYERS } from '@/lib/anatomy'
import { Cycle3D } from '@/components/repro/Cycle3D'
import { AppareilMasculin } from '@/components/repro/AppareilMasculin'
import { BlocPeau, Pancreas3D, Vaisseaux3D } from '@/components/organes/Organes3D'
import { CycleLoupeAuto, OvaireLoupeAuto } from '@/components/repro/Endometre3D'
import { FecondationLoupeAuto, SpermatoLoupeAuto } from '@/components/repro/loupesRepro'
import { GESTES, PATHOLOGIES, pathologiesOf, planchesOf, type Appareil } from '@/lib/planches'
import { ENERGIE, KCAL_MAX, REGIONS, VASCULARISATION, type RegionOrgane } from '@/lib/regions'
import { FONCTIONS_DE_ORGANE } from '@/lib/fonctions'
import { LiensFonctions } from '@/components/LiensFonctions'

/**
 * Niveau 02 : l'organe, sorti du corps.
 *
 * Ce niveau manquait. On passait du corps entier à un tissu, sans voir que
 * l'organe en contient plusieurs — et c'est justement ce qu'on choisit ici.
 */
/** L'appareil féminin vu à l'ovulation, tel qu'il apparaît au niveau organe. */
/** Les phases du cycle, pour l'étiquette du jour. */
const phaseDuJour = (j: number) => j <= 5 ? 'règles' : j < 13.5 ? 'phase folliculaire' : j < 15 ? 'ovulation' : 'phase lutéale'

export function Organ() {
  const { key } = useParams()
  const go = useGo()
  const [params, setParams] = useSearchParams()
  const appareil = (params.get('appareil') as Appareil | null) ?? undefined
  const choisir = (a: Appareil) => setParams({ appareil: a })

  const organ = organOf(key) ?? organOf('intestin')!
  retiensRegne(organ.kind)
  useRetiens({ organe: organ.key, appareil })
  const [lens, setLens] = useState<LensContent | null>(null)
  // les parties nommées dans la scène (végétal, champignons, bactéries), reliées aux couches du panneau
  const [partie, setPartie] = useState(-1)
  // le cycle défile tout seul sur l'organe féminin ; on peut le mettre en pause
  const [jourF, setJourF] = useState(3)
  const jourRef = useRef(3)
  const [cycleJoue, setCycleJoue] = useState(true)
  useEffect(() => { jourRef.current = jourF }, [jourF])
  // vue anatomique (modèle réel) ou en coupe (schéma) pour l'appareil masculin
  const [coupeM, setCoupeM] = useState(false)
  // la peau et les vaisseaux : une coupe 3D par défaut, le corps entier en option
  const [corps, setCorps] = useState(false)
  useEffect(() => { setCorps(false) }, [key])
  useEffect(() => {
    if (!(params.get('appareil') === 'feminin' && cycleJoue)) return
    const id = window.setInterval(() => setJourF((j) => (j >= 28 ? 1 : +(j + 0.1).toFixed(2))), 100)
    return () => window.clearInterval(id)
  }, [params, cycleJoue])
  // les régions colorées (cerveau) : survol = couleur + aperçu du tissu, clic = descendre
  const regions = REGIONS[organ.key]
  const [regionI, setRegionI] = useState(-1)
  useEffect(() => { setLens(null); setRegionI(-1) }, [key])
  const lensRegion = (rg: RegionOrgane): LensContent => {
    const t = rg.tissu ? tissueOf(rg.tissu) : undefined
    return t ? { ...tissueLens(t, 'Clique pour descendre au tissu ↓'), key: 'region-' + rg.key, title: `${rg.label} · ${t.name.toLowerCase()}`, sub: rg.apercu }
      : { key: 'region-' + rg.key, title: rg.label, sub: rg.apercu, hint: 'Tissu en préparation' }
  }
  const survolRegion = (i: number) => {
    setRegionI(i)
    setLens(i >= 0 && regions ? lensRegion(regions[i]) : null)
  }
  const descendreRegion = (i: number, x?: number, y?: number) => {
    const rg = regions?.[i]
    const t = rg?.tissu ? tissueOf(rg.tissu) : undefined
    if (!rg || !t) return
    go(route.tissu(t.key), { dir: 'down', label: `${rg.label} · ${t.name}`, scale: t.size, x, y })
  }
  const region = regions && regionI >= 0 ? regions[regionI] : undefined
  const vascu = VASCULARISATION[organ.key]
  const bilan = ENERGIE[organ.key]
  const kind = organ.kind
  const siblings = organsOf(kind)
  const tissues = tissuesOf(organ)
  const human = kind === 'humain'
  // Survoler l'organe montre son tissu principal, un cran plus bas.
  const first = organ.key === 'gonades' && appareil === 'feminin' ? (tissues.find((t) => t.key === 'ovaire') ?? tissues[0]) : tissues[0]
  const overOrgan = {
    onPointerOver: () => first && setLens(tissueLens(first)),
    onPointerOut: () => setLens(null),
    onClick: (e: { nativeEvent: MouseEvent; delta: number }) => {
      if (!first || e.delta > 4) return
      go(route.tissu(first.key), { dir: 'down', label: first.name, scale: first.size,
        x: e.nativeEvent.clientX, y: e.nativeEvent.clientY })
    },
  }

  // l'appareil féminin : chaque partie a sa loupe
  const loupe = (l: LensContent, aller: string, label: string) => ({
    onPointerOver: () => setLens(l),
    onPointerOut: () => setLens(null),
    onClick: (e: { nativeEvent: MouseEvent; delta: number }) => {
      if (e.delta > 4) return
      go(aller, { dir: 'down', label, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY })
    },
  })
  const partiesF = {
    uterus: loupe({ key: 'cycle', title: 'Utérus : le cycle', sub: 'cortex ovarien en haut, endomètre en bas', hint: 'Clique pour la planche du cycle ↓', scene: <CycleLoupeAuto />, fit: true }, '/planche/cycle', 'Le cycle menstruel'),
    ovaire: loupe({ key: 'ovaire', title: 'Ovaire : cortex ovarien', sub: 'follicules, ovulation, corps jaune', hint: 'Clique pour descendre au tissu ↓', scene: <OvaireLoupeAuto />, fit: true }, route.tissu('ovaire'), 'Cortex ovarien'),
    trompe: loupe({ key: 'trompe', title: 'Trompe : la fécondation', sub: 'dans l’ampoule', hint: 'Clique pour la planche ↓', scene: <FecondationLoupeAuto />, fit: true }, '/planche/fecondation', 'Fécondation'),
  }
  const overMasculin = loupe({ key: 'testicule', title: 'Testicule : spermatogenèse', sub: 'un tube séminifère, ≈ 64 jours en boucle', hint: 'Clique pour descendre au tissu ↓', scene: <SpermatoLoupeAuto />, fit: true }, route.tissu('germinal'), 'Épithélium séminifère')

  return (
    <V3Frame>
      <div className="absolute inset-0">
        <Stage3D fit={false} controls background="#FBFAF7" className="h-full w-full">
          <group {...(regions || (organ.key === 'gonades' && appareil === 'feminin') ? {} : appareil === 'masculin' ? overMasculin : overOrgan)}>
            {organ.key === 'gonades' && appareil === 'feminin'
              ? <group position={[0, 0.55, 0]} scale={0.74}><Cycle3D jour={jourRef} foyers={false} parties={partiesF} /></group>
              : organ.key === 'gonades' && appareil === 'masculin'
              ? (coupeM ? <group position={[0, 1.0, 0]} scale={0.6}><AppareilMasculin noms /></group> : <Organ3D {...isolated(organ)} size={5.2} spin={0.18} />)
              : organ.key === 'peau' && !corps
              ? <group position={[0.2, 0.75, 0]} rotation={[-0.08, 0.55, 0]} scale={0.82}><BlocPeau /></group>
              : organ.key === 'vaisseaux' && !corps
              ? <group position={[-0.1, 0.65, 0]} rotation={[0.05, -0.3, 0]} scale={0.95}><Vaisseaux3D /></group>
              : organ.key === 'pancreas'
              ? <group position={[0.15, 0.6, 0]} rotation={[0.1, -0.25, 0]} scale={1.05}><Pancreas3D /></group>
              : organ.body || organ.key === 'vaisseaux'
              ? <Body3D sites={[]} />
              : regions
              ? <Organ3D {...isolated(organ)} size={5.2} spin={regionI >= 0 ? 0 : 0.05}
                  regions={regions} regionActive={regionI} onRegion={survolRegion}
                  onRegionClic={(i, e) => descendreRegion(i, e.nativeEvent.clientX, e.nativeEvent.clientY)} />
              : kind === 'bacterie'
                // une colonie est plate : on la regarde d'au-dessus
                ? <group rotation={[0.75, 0, 0]}><Organ3D {...isolated(organ)} size={5.6} spin={ORGAN_PARTIES[organ.key] ? 0.04 : 0.12} parties={ORGAN_PARTIES[organ.key]} actif={partie} onPartie={setPartie} /></group>
                : <Organ3D {...isolated(organ)} size={organ.key === 'bras' ? 4.4 : 5.2} spin={organ.key === 'tige' ? 0 : ORGAN_PARTIES[organ.key] ? 0.05 : 0.18}
                    parties={ORGAN_PARTIES[organ.key]} actif={partie} onPartie={setPartie} />}
          </group>
          {organ.key === 'tige' && (
            <>
              {/* Le sens des deux sèves, là où elles circulent : la tige. */}
              <FlowArrow from={[-0.55, -2.3, 0.3]} to={[-0.55, 2.3, 0.3]} color="#2F7FD1" side={-1} radius={0.09}
                label="Xylème ↑" sub="sève brute : racines → feuilles et fleur" />
              <FlowArrow from={[0.55, 0.9, 0.3]} to={[0.55, -2.3, 0.3]} color="#C98A12" side={1} radius={0.09}
                label="Phloème ↓" sub="sucres : feuilles → racines, bulbe" />
              <FlowArrow from={[0.55, 1.2, 0.3]} to={[0.55, 2.4, 0.3]} color="#C98A12" side={1} radius={0.09}
                label="Phloème ↑" sub="sucres : feuilles → fleur" />
            </>
          )}
        </Stage3D>
      </div>

      {organ.key === 'gonades' && appareil === 'feminin' && (
        <V3Dessus>
          <span className="font-mono text-[12px] text-ink">J{Math.round(jourF)}</span>
          <span className="text-[12px] text-ink-muted">{phaseDuJour(jourF)}</span>
          <input type="range" min={1} max={28} step={0.1} value={jourF} aria-label="Jour du cycle" className="w-[180px] accent-[#B4472F]"
            onChange={(e) => { setCycleJoue(false); setJourF(+e.target.value) }} />
          <button type="button" onClick={() => setCycleJoue((x) => !x)} className="rounded-[2px] border border-ink bg-ink px-2.5 py-[5px] text-[12px] text-canvas">{cycleJoue ? 'Pause' : 'Lire'}</button>
          <span className="text-[11px] text-ink-faint">Survole l’utérus, un ovaire ou une trompe</span>
        </V3Dessus>
      )}
      {(organ.key === 'peau' || organ.key === 'vaisseaux') && (
        <V3Dessus>
          {[['Vue en coupe', false], ['Le corps entier', true]].map(([l, c]) => (
            <button key={String(l)} type="button" onClick={() => setCorps(c as boolean)}
              className={`rounded-[2px] border px-2.5 py-[5px] text-[12px] ${corps === c ? 'border-ink bg-ink text-canvas' : 'border-hairline-strong text-ink'}`}>{l as string}</button>
          ))}
          <span className="text-[11px] text-ink-faint">{corps ? (organ.key === 'peau' ? 'la peau couvre tout le corps' : 'artères en rouge, veines en bleu') : organ.key === 'peau' ? 'épiderme, derme, hypoderme · le sang circule, la couche cornée desquame' : 'artère et veine ouvertes sur leurs tuniques, lit capillaire entre les deux'}</span>
        </V3Dessus>
      )}
      {organ.key === 'gonades' && appareil === 'masculin' && (
        <V3Dessus>
          {[['Vue anatomique', false], ['Vue en coupe', true]].map(([l, c]) => (
            <button key={String(l)} type="button" onClick={() => setCoupeM(c as boolean)}
              className={`rounded-[2px] border px-2.5 py-[5px] text-[12px] ${coupeM === c ? 'border-ink bg-ink text-canvas' : 'border-hairline-strong text-ink'}`}>{l as string}</button>
          ))}
          <span className="text-[11px] text-ink-faint">{coupeM ? 'testicule ouvert, épididyme, déférent, prostate' : 'testicules et épididymes · survole pour la spermatogenèse'}</span>
        </V3Dessus>
      )}
      <V3Header active="Organe"
        meta={<span className="font-mono text-[12px] text-ink-muted">échelle 02 · {organ.size}</span>} />

      <V3Panel side="left" width={316}>
        <div className="flex items-baseline justify-between font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink-muted">
          <span>{KINDS[kind].label} · {KINDS[kind].ladder[1].toLowerCase()}</span>
          <span>{organ.tissues.length} {KINDS[kind].ladder[2].toLowerCase()}{organ.tissues.length > 1 ? 's' : ''}</span>
        </div>
        <h1 className="mt-2 text-[27px] font-bold leading-[1.04] tracking-[-0.03em] text-ink">{organ.name}</h1>
        <p className="mt-2 text-[13.5px] leading-normal text-ink-soft">{organ.lede}</p>
        <div className="mt-3.5 flex items-center gap-2">
          <Go to={`${route.organisme}?regne=${kind}`} dir="up" label="Organisme"
            className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">
            Remonter
          </Go>
          {first && (
            <Go to={route.tissu(first.key)} dir="down" label={first.name} scale={first.size}
              onMouseEnter={() => setLens(tissueLens(first))} onMouseLeave={() => setLens(null)}
              className="rounded-[2px] border border-ink bg-ink px-4 py-[9px] text-[13.5px] font-medium text-canvas">
              Vers {kind === 'bacterie' ? 'la communauté' : kind === 'champignon' ? 'le pseudo-tissu' : 'le tissu'}
            </Go>
          )}
        </div>
        {regions && (
          <div className="mt-4 border-t border-hairline pt-3">
            <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Régions · survoler pour colorer</div>
            <ul className="flex flex-col gap-[3px]">
              {regions.map((rg, i) => (
                <li key={rg.key}>
                  <button type="button" onMouseEnter={() => survolRegion(i)} onMouseLeave={() => survolRegion(-1)}
                    onFocus={() => survolRegion(i)} onBlur={() => survolRegion(-1)}
                    onClick={(e) => descendreRegion(i, e.clientX, e.clientY)}
                    className="flex w-full items-center gap-2 rounded-[2px] border px-2 py-[5px] text-left text-[13px]"
                    style={{ borderColor: i === regionI ? rg.couleur : 'transparent', background: i === regionI ? 'var(--color-well)' : 'transparent' }}>
                    <span aria-hidden className="h-[11px] w-[11px] flex-none rounded-[2px]" style={{ background: rg.couleur }} />
                    <span className={i === regionI ? 'font-semibold text-ink' : 'text-ink'}>{rg.label}</span>
                    <span className="ml-auto text-[11px] text-ink-faint">{rg.tissu ? 'tissu ↓' : 'bientôt'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {(organ.key === 'gonades' || organ.key === 'fleur') && (organ.key === 'fleur' || appareil) && (
          <Go to={organ.key === 'fleur' ? '/division?mode=meiose&regne=vegetal' : '/division?mode=meiose'} dir="down" label="La méiose" scale="chromosomes"
            className="mt-3 block rounded-[2px] border border-ink bg-ink px-3 py-2.5 text-canvas">
            <div className="text-[13px] font-medium">La méiose, ici → phase par phase</div>
            <div className="mt-0.5 text-[11.5px] text-[rgba(251,250,247,0.75)]">{organ.key === 'fleur'
              ? 'Dans l’anthère et dans l’ovule : une réplication, deux divisions, quatre cellules à n chromosomes.'
              : appareil === 'feminin'
                ? 'Arrêtée avant la naissance, reprise à chaque cycle : un ovocyte et des globules polaires.'
                : 'En continu dès la puberté : une réplication, deux divisions, quatre spermatides.'}</div>
          </Go>
        )}
        {organ.key === 'gonades' && appareil === 'feminin' && (
          <Go to="/developpement" dir="down" label="Du zygote au fœtus" className="mt-2 inline-block text-[12.5px] text-accent">Après la fécondation : du zygote au fœtus →</Go>
        )}
        <LiensFonctions cles={FONCTIONS_DE_ORGANE[organ.key] ?? []} />
        {organ.key === 'gonades' && (
          <div className="mt-4 border-t border-hairline pt-3">
            <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Appareil</div>
            <div className="flex gap-2">
              {(['feminin', 'masculin'] as Appareil[]).map((a) => (
                <button key={a} type="button" onClick={() => choisir(a)}
                  className="flex-1 rounded-[2px] px-3 py-2 text-left text-[13px]"
                  style={{ border: `1px solid ${appareil === a ? (a === 'feminin' ? '#1E6B57' : '#B26A1E') : 'rgba(21,26,26,0.14)'}`, background: appareil === a ? 'var(--color-well)' : 'var(--color-canvas)' }}>
                  <span style={{ color: a === 'feminin' ? '#1E6B57' : '#B26A1E' }}>{a === 'feminin' ? '♀' : '♂'}</span>{' '}
                  <b className="font-semibold">{a === 'feminin' ? 'Féminin' : 'Masculin'}</b>
                  <div className="text-[11px] text-ink-muted">{a === 'feminin' ? 'ovaires, trompes, utérus' : 'testicules, épididymes, prostate'}</div>
                </button>
              ))}
            </div>
          </div>
        )}
        {planchesOf(organ.key, appareil).filter((q) => !q.vers).length > 0 && (organ.key !== 'gonades' || appareil) && (
          <div className="mt-4 border-t border-hairline pt-3">
            <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Reproduction · planches</div>
            <div className="flex flex-col gap-1.5">
              {planchesOf(organ.key, appareil).filter((q) => !q.vers).map((pl) => (
                <Go key={pl.id} to={`/planche/${pl.id}`} dir="down" label={pl.titre}
                  className="block rounded-[2px] border border-hairline bg-canvas px-3 py-2 transition-colors hover:bg-well"
                  style={{ borderLeft: `3px solid ${pl.scene3d ? '#1E6B57' : '#C98A12'}` }}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-medium text-ink">{pl.titre}</span>
                    <span className="font-mono text-[10px] text-ink-faint">{pl.code} · {pl.onglet}</span>
                  </div>
                  <div className="mt-[2px] text-[11px] text-ink-muted">{pl.scene3d ? 'en 3D, interactive' : 'texte en place · 3D en construction'}</div>
                </Go>
              ))}
            </div>
          </div>
        )}
        {pathologiesOf(organ.key, appareil).length > 0 && (
          <div className="mt-4 border-t border-hairline pt-3">
            <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#B4472F]">Pathologies</div>
            <div className="flex flex-col gap-1.5">
              {pathologiesOf(organ.key, appareil).map((pa, n, tout) => {
                // gonades sans appareil choisi : on range les pathologies sous « féminines » et « masculines »
                const groupe = organ.key === 'gonades' && !appareil && pa.appareil && pa.appareil !== tout[n - 1]?.appareil
                  ? <div key={`g-${pa.appareil}`} className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted">{pa.appareil === 'feminin' ? 'Gonades féminines' : 'Gonades masculines'}</div>
                  : null
                const lien = `/pathologie/${organ.key}/${(PATHOLOGIES[organ.key] ?? []).indexOf(pa)}`
                const en3d = true // toutes les pathologies ont maintenant leur scène 3D
                const corps = (
                  <>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[13px] font-medium text-ink">{pa.nom}</span>
                      <span className="flex gap-0.5">{pa.gestes.map((g) => (
                        <span key={g} title={GESTES[g].nom} className="rounded-[2px] bg-ink px-1 font-mono text-[9.5px] text-canvas">{g}</span>
                      ))}</span>
                    </div>
                    <div className="mt-[2px] text-[11px] leading-snug text-ink-muted">{pa.macro} · <span className="font-mono text-[10.5px] text-[#1E6B57]">{pa.genes}</span></div>
                    <div className="mt-[2px] text-[10.5px] text-ink-faint">{en3d ? 'en 3D, interactive' : 'texte en place · 3D en construction'}</div>
                  </>
                )
                const carte = <Go key={pa.nom} to={lien} dir="down" label={pa.nom} className="block rounded-[2px] border border-hairline bg-canvas px-3 py-2 hover:bg-well" style={{ borderLeft: `3px solid ${en3d ? '#B4472F' : 'rgba(180,71,47,0.35)'}` }}>{corps}</Go>
                return groupe ? [groupe, carte] : carte
              })}
            </div>
          </div>
        )}
        <MethodLinks methods={methodsForOrgan(organ.key)} />
        <V3Ladder at={1} rows={ladderRows(kind, { organ: organ.key })} />
      </V3Panel>

      <V3Panel side="right" width={348}>
        {regions && (
          <div className="mb-4 border-b border-hairline pb-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{region ? 'Survol' : 'Régions'}</div>
            {region ? (
              <>
                <div className="mt-1.5 flex items-center gap-2">
                  <span aria-hidden className="h-[12px] w-[12px] rounded-[2px]" style={{ background: region.couleur }} />
                  <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{region.label}</h2>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-snug text-ink-soft">{region.role}</p>
                <p className="mt-1.5 text-[12px] leading-snug text-ink-muted"><b className="font-medium text-[#A2342B]">Artères</b> · {region.vaisseaux}</p>
              </>
            ) : (
              <p className="mt-1.5 text-[12.5px] leading-snug text-ink-soft">Survole l’organe ou la liste : chaque région prend sa couleur, et son tissu apparaît en aperçu. Clique pour y descendre.</p>
            )}
          </div>
        )}
        {vascu && (
          <div className="mb-4 border-b border-hairline pb-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Vascularisation</div>
            <p className="mt-1.5 text-[12.5px] leading-snug text-ink-soft"><b className="font-medium text-[#A2342B]">Artères</b> · {vascu.arteres}</p>
            <p className="mt-1 text-[12.5px] leading-snug text-ink-soft"><b className="font-medium text-[#2F5389]">Veines</b> · {vascu.veines}</p>
          </div>
        )}
        {bilan && (
          <div className="mb-4 border-b border-hairline pb-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Bilan énergétique · au repos</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-[22px] font-bold tracking-[-0.02em] text-ink">{bilan.kcal}</span>
              <span className="text-[12px] text-ink-muted">kcal par kg d’organe et par jour</span>
            </div>
            <div aria-hidden className="mt-1 h-[5px] w-full rounded-full bg-hairline">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(3, (bilan.kcal / KCAL_MAX) * 100)}%` }} />
            </div>
            <p className="mt-1.5 text-[12px] leading-snug text-ink-soft">{bilan.texte}</p>
            <p className="mt-1 font-mono text-[10px] text-ink-faint">
              {bilan.sources.map((src, i) => <span key={src.url}>{i > 0 ? ' · ' : ''}<a href={src.url} target="_blank" rel="noreferrer" className="underline">{src.label}</a></span>)}
            </p>
          </div>
        )}
        <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Sur place</div>
        <div className="mt-2.5 flex flex-col gap-2.5">
          {organ.facts.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-hairline pb-2">
              <span className="text-[13px] text-ink-muted">{k}</span>
              <span className="text-right text-[13px] text-ink">{v}</span>
            </div>
          ))}
        </div>

        <div className="mt-[16px] border-t border-hairline pt-[13px]">
          <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
            Couches de l’organe · de dehors en dedans
          </div>
          {ORGAN_PARTIES[organ.key] && (
            <p className="mb-2 text-[11.5px] leading-snug text-ink-muted">Les numéros renvoient aux pastilles de la scène. Survole une couche pour l’allumer ; les couches microscopiques s’ouvrent sur leur tissu.</p>
          )}
          <div className="flex flex-col gap-[6px]">
            {(organ.key === 'gonades' && appareil === 'feminin' ? OVAIRE_LAYERS : ORGAN_LAYERS[organ.key] ?? []).map((l, li) => {
              const t = l.tissue ? tissueOf(l.tissue) : undefined
              // les numéros des parties de la scène qui montrent cette couche
              const nums = (ORGAN_PARTIES[organ.key] ?? []).map((pt, i) => (pt.couche === li ? i : -1)).filter((i) => i >= 0)
              const allume = { onMouseEnter: () => nums.length && setPartie(nums[0]), onMouseLeave: () => setPartie(-1) }
              const inner = (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-medium text-ink">
                      {nums.map((i) => <span key={i} className="mr-1 inline-grid h-[17px] min-w-[17px] place-items-center rounded-full border border-[#B4472F] px-[3px] align-[1px] font-mono text-[10px] text-[#B4472F]" style={partie === i ? { background: '#B4472F', color: '#FBFAF7' } : undefined}>{i + 1}</span>)}
                      {l.name}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-faint">{l.kind}</span>
                  </div>
                  <div className="mt-[2px] text-[11.5px] leading-snug text-ink-muted">{l.cells}</div>
                  {t && <div className="mt-1 text-[11px] text-accent">Voir ce tissu vivant ↓</div>}
                </>
              )
              const cls = 'block rounded-[2px] border border-hairline px-3 py-2'
              return t ? (
                <Go key={l.name} to={route.tissu(t.key)} dir="down" label={t.name} scale={t.size}
                  onMouseEnter={() => { setLens(tissueLens(t)); allume.onMouseEnter() }} onMouseLeave={() => { setLens(null); allume.onMouseLeave() }}
                  className={`${cls} bg-canvas transition-colors hover:bg-well`}
                  style={{ borderLeft: `3px solid ${t.division ? '#D4542A' : 'rgba(21,26,26,0.3)'}` }}>
                  {inner}
                </Go>
              ) : (
                <div key={l.name} {...allume} className={`${cls} bg-ground`} style={{ borderLeft: '3px solid rgba(21,26,26,0.12)' }}>{inner}</div>
              )
            })}
          </div>
          {(organ.key === 'gonades' && appareil === 'feminin' ? OVAIRE_DIFF : ORGAN_DIFF[organ.key]) && (
            <div className="mt-3 rounded-[2px] bg-well px-3 py-2.5">
              <div className="mb-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted">Différenciation</div>
              <p className="text-[12px] leading-snug text-ink-soft">{organ.key === 'gonades' && appareil === 'feminin' ? OVAIRE_DIFF : ORGAN_DIFF[organ.key]}</p>
            </div>
          )}
        </div>
      </V3Panel>

      <V3Bar>
        {([['humain', 'intestin'], ['vegetal', 'feuille'], ['champignon', 'carpophore'], ['bacterie', 'biofilm']] as [Kind, string][]).map(([k, o]) => (
          <V3Pill key={k} on={kind === k} onClick={() => go(route.organe(o), { dir: 'side', label: organOf(o)?.name ?? o })}>{KINDS[k].label}</V3Pill>
        ))}
      </V3Bar>

      {human && (organ.key === 'pancreas' || ((organ.key === 'peau' || organ.key === 'vaisseaux') && !corps)) && (
        <p className="v3-flux absolute left-4 z-30"
          style={{ bottom: 'calc(var(--v3-bas, 150px) + 7px)', margin: 0, whiteSpace: 'nowrap', font: '400 10px/1.5 "Spline Sans Mono", ui-monospace, monospace', color: '#8A908D', letterSpacing: '0.02em' }}>
          Modèle 3D procédural, CellKit · schéma, proportions simplifiées
        </p>
      )}
      {human && !(organ.key === 'pancreas' || ((organ.key === 'peau' || organ.key === 'vaisseaux') && !corps)) && (
        <p className="v3-flux absolute left-4 z-30"
          style={{
            bottom: 'calc(var(--v3-bas, 150px) + 7px)', margin: 0, whiteSpace: 'nowrap',
            font: '400 10px/1.5 "Spline Sans Mono", ui-monospace, monospace',
            color: '#8A908D', letterSpacing: '0.02em',
          }}>
          {organ.body || organ.key === 'vaisseaux' ? 'Corps : base MakeHuman, CC0 · ' : ''}Viscères :{' '}
          <a href="https://lifesciencedb.jp/bp3d/" target="_blank" rel="noreferrer" style={{ color: '#6B716E' }}>BodyParts3D</a>,
          CC-BY-SA 2.1 JP, via{' '}
          <a href="https://www.z-anatomy.com/" target="_blank" rel="noreferrer" style={{ color: '#6B716E' }}>Z-Anatomy</a>, CC-BY-SA 4.0
        </p>
      )}

      {organ.key === 'gonades' && !appareil && (
        <div className="absolute left-1/2 top-1/2 z-40 w-[min(440px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 rounded-[3px] border border-hairline bg-[rgba(244,242,236,0.97)] p-5 shadow-[0_8px_30px_rgba(21,26,26,0.14)]">
          <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Gonades · choisir l’appareil</div>
          <div className="mt-3 flex gap-3">
            {(['feminin', 'masculin'] as Appareil[]).map((a) => (
              <button key={a} type="button" onClick={() => choisir(a)}
                className="flex-1 rounded-[3px] border border-hairline-strong bg-canvas px-4 py-4 text-center hover:bg-well">
                <div className="text-[26px]" style={{ color: a === 'feminin' ? '#1E6B57' : '#B26A1E' }}>{a === 'feminin' ? '♀' : '♂'}</div>
                <div className="text-[14px] font-semibold text-ink">{a === 'feminin' ? 'Appareil féminin' : 'Appareil masculin'}</div>
                <div className="mt-1 text-[11.5px] text-ink-muted">{a === 'feminin' ? 'ovaires, trompes, utérus · cycle, reproduction, pathologies' : 'testicules, épididymes, prostate · spermatogenèse, pathologies'}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      <HoverLens content={lens} />

      <V3Strip grow min={96} items={siblings.map((o, i) => ({
        key: o.key, n: String(i + 1).padStart(2, '0'), label: o.name, sub: o.size, img: thumbOrgan(o.key),
        under: KINDS[kind].color,
        on: o.key === organ.key,
        onHover: (on) => {
          const t = tissuesOf(o)[0]
          setLens(on && t ? tissueLens(t, 'Son tissu principal · clique pour voir l’organe') : null)
        },
        onPick: () => go(route.organe(o.key), { dir: 'side', label: o.name, scale: o.size }),
      }))} />
    </V3Frame>
  )
}
