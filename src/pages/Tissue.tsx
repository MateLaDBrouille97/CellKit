import { FONCTIONS_DE_TISSU } from '@/lib/fonctions'
import { LiensFonctions } from '@/components/LiensFonctions'
import { useRetiens } from '@/lib/chemin'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Go, V3Bar, V3Frame, V3Header, V3Ladder, V3Panel, V3Pill, V3Strip, Fleche } from '@/components/V3Shell'
import { MethodLinks } from '@/components/MethodLinks'
import { methodsForTissue } from '@/lib/methods'
import { Stage3D } from '@/components/Stage3D'
import { LiveTissue } from '@/components/Live'
import { HoverLens, type LensContent } from '@/components/HoverLens'
import { cellLens, tissueLens } from '@/components/lenses'
import { useGo } from '@/lib/transition'
import { CHROMO_LEGEND, CellSim, type SimView } from '@/components/CellSim'
import { CellCard } from '@/components/CellCard'
import { GutDecor, SIM_VIEWS, SkinDecor } from '@/components/SimDecor'
import { CortexTissuDecor } from '@/components/cortex/CortexTissuDecor'
import { CerveletDecor } from '@/components/cortex/CerveletDecor'
import { HippocampeDecor } from '@/components/cortex/HippocampeDecor'
import { BlancheDecor } from '@/components/cortex/BlancheDecor'
import { TroncDecor } from '@/components/cortex/TroncDecor'
import { AIRES, type Aire } from '@/sim/cortex'
import { SIMS } from '@/sim'
import { PATHOLOGIES, pathologiesOf } from '@/lib/planches'
import { CortexOvarien, phraseOvaire } from '@/components/repro/Ovaire3D'
import { FlowArrow } from '@/components/FlowArrow'
import { PARCOURS } from '@/lib/parcours'
import { ParcoursSim } from '@/components/Parcours3D'
import { RecitLegende, useRecit } from '@/components/Recit'
import { ETAPES_OVAIRE, etapeOvaire } from '@/components/repro/Ovaire3D'

/** La phase qu'on lit sur une cellule en division, dans les noms de la page Division. */
function phaseAt(c: SimCell, plant: boolean): { mode: 'mitose' | 'meiose' | 'scission'; phase: string } {
  const m = c.mitosis!
  const t = m.t
  if (m.kind === 'scission') return { mode: 'scission', phase: 'Scission' }
  if (m.kind === 'meiose1') return { mode: 'meiose', phase: t < 0.4 ? 'Prophase I' : t < 0.47 ? 'Métaphase I' : t < 0.75 ? 'Anaphase I' : 'Cytodiérèse I' }
  if (m.kind === 'meiose2') return { mode: 'meiose', phase: t < 0.45 ? 'Métaphase II' : t < 0.75 ? 'Anaphase II' : 'Cytodiérèse II' }
  void plant
  return { mode: 'mitose', phase: t < 0.18 ? 'Prophase' : t < 0.4 ? 'Prométaphase' : t < 0.47 ? 'Métaphase' : t < 0.72 ? 'Anaphase' : t < 0.88 ? 'Télophase' : 'Cytodiérèse' }
}
import type { SimCell } from '@/sim/engine'
import { TISSUE_TYPES } from '@/lib/anatomy'
import { DivisionScene } from '@/components/DivisionScene'
import { phasesOf, sceneFor, type Kingdom } from '@/lib/division'
import {
  CELLS, cellOfKind, kindOfKingdom, ladderRows, organOf, route, thumbTissue, tissueOf, tissuesOf,
} from '@/lib/descent'

/**
 * Niveau 03 : le tissu, les cellules tenues ensemble.
 *
 * C'est ici que vit la mitose, et non au niveau de la cellule : une cellule
 * seule ne se renouvelle pas, c'est le tissu qui se renouvelle — et seulement
 * là où ses voisines laissent la place.
 */

export function Tissue() {
  const { key } = useParams()
  const go = useGo()
  const tissue = tissueOf(key) ?? tissueOf('intestin')!
  const [lens, setLens] = useState<LensContent | null>(null)
  const [playing, setPlaying] = useState(true)
  useEffect(() => setLens(null), [key])
  const organ = organOf(tissue.organ)!
  useRetiens({ organe: organ.key, tissu: tissue.key, ...(tissue.key === 'ovaire' ? { appareil: 'feminin' } : tissue.key === 'germinal' ? { appareil: 'masculin' } : {}) })
  const kind = kindOfKingdom(tissue.kingdom)
  const siblings = tissuesOf(organ).some((x) => x.key === tissue.key) ? tissuesOf(organ) : [...tissuesOf(organ), tissue]
  // la page de division ne connaît que mitose et méiose, chez l'animal et le végétal
  const classic = (tissue.kingdom === 'animal' || tissue.kingdom === 'vegetal') && tissue.division && tissue.division !== 'scission'
  const realm: Kingdom = tissue.kingdom === 'vegetal' ? 'vegetal' : 'animal'
  const phases = classic ? phasesOf(tissue.division as 'mitose' | 'meiose') : []
  const [index, setIndex] = useState(0)
  // dans l'ovaire, la méiose suit le cycle : bloquée en prophase I, reprise au pic de LH, arrêtée en métaphase II
  const [indexManuel, setIndexManuel] = useState(false)
  const indexOvaire = (j: number) => (j < 13.6 ? 1 : j < 13.9 ? 2 : j < 14.15 ? 3 : j < 14.4 ? 4 : 5)
  const phase = phases[Math.min(index, Math.max(phases.length - 1, 0))]
  const scene = useMemo(() => (phase ? sceneFor(phase, realm) : null), [phase, realm])
  const cellType = cellOfKind(kind)
  // Tissu simulé : un modèle neuf par tissu, gardé tant qu'on reste dessus.
  const sim = useMemo(() => (tissue.sim ? SIMS[tissue.sim]() : null), [tissue.sim])
  const view: SimView | null = sim ? (sim.view ?? SIM_VIEWS[tissue.sim!] ?? null) : null
  const [gene, setGene] = useState<string | null>(null)
  const [speed, setSpeed] = useState(1)
  const [hovered, setHovered] = useState<SimCell | null>(null)
  const [divCard, setDivCard] = useState<{ cell: SimCell; x: number; y: number; mode: 'mitose' | 'meiose' | 'scission'; phase: string } | null>(null)
  useEffect(() => setDivCard(null), [tissue.key])
  // le cortex ovarien : un jour du cycle, piloté par un curseur, et qui défile seul par défaut
  const ovaire = tissue.key === 'ovaire'
  const [jour, setJour] = useState(3)
  const jourRef = useRef(3)
  const [cycleJoue, setCycleJoue] = useState(true)
  useEffect(() => { jourRef.current = jour }, [jour])
  useEffect(() => {
    if (!ovaire || !cycleJoue) return
    const id = window.setInterval(() => setJour((j) => (j >= 28 ? 1 : +(j + 0.1).toFixed(2))), 100)
    return () => window.clearInterval(id)
  }, [ovaire, cycleJoue])
  useEffect(() => { if (ovaire && !indexManuel) setIndex(indexOvaire(jour)) }, [ovaire, jour, indexManuel])
  useEffect(() => setIndexManuel(false), [tissue.key])
  // le parcours du tissu : son histoire, étape par étape, racontée dans la scène
  const parcours = tissue.sim ? PARCOURS[tissue.sim] : undefined
  const recit = useRecit(ovaire ? ETAPES_OVAIRE.length : parcours?.etapes.length ?? 0, tissue.key)
  // l'ovaire : l'étape se lit sur le jour du cycle ; choisir une étape amène le cycle au bon jour
  const etapeO = ovaire ? (recit.etape >= 0 ? recit.etape : etapeOvaire(jour)) : -1
  // le jour glisse jusqu'à celui de l'étape choisie : on voit le follicule changer, on ne saute pas
  const [cible, setCible] = useState<number | null>(null)
  useEffect(() => {
    if (!ovaire || recit.etape < 0) return
    setCycleJoue(false)
    setCible(ETAPES_OVAIRE[recit.etape].jour)
  }, [ovaire, recit.etape])
  useEffect(() => {
    if (cible == null) return
    const id = window.setInterval(() => setJour((j) => {
      const d = cible - j
      if (Math.abs(d) < 0.15) { setCible(null); return cible }
      return +(j + Math.sign(d) * Math.min(Math.abs(d), 0.6)).toFixed(2)
    }), 40)
    return () => window.clearInterval(id)
  }, [cible])
  const [, setTick] = useState(0)
  useEffect(() => { setGene(null); setHovered(null) }, [tissue.sim])
  useEffect(() => {
    if (!sim) return
    const id = window.setInterval(() => setTick((x) => x + 1), 1000)
    return () => window.clearInterval(id)
  }, [sim])
  const counts: Record<string, number> = {}
  let dividing = 0
  let meiosis = 0
  for (const c of sim?.cells ?? []) {
    counts[c.type] = (counts[c.type] ?? 0) + 1
    if (c.mitosis) dividing++
    if (c.mitosis?.kind && c.mitosis.kind !== 'mitose') meiosis++
  }
  // Survoler le tissu montre une de ses cellules, un cran plus bas.
  const overTissue = {
    onPointerOver: () => setLens(cellLens(cellType)),
    onPointerOut: () => setLens(null),
    onClick: (e: { nativeEvent: MouseEvent; delta: number }) => {
      if (e.delta > 4) return
      go(route.cellule(cellType), { dir: 'down', label: CELLS[cellType].label,
        scale: CELLS[cellType].size, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY })
    },
  }

  return (
    <V3Frame>
      <div className="absolute inset-0">
        {ovaire ? (
          <Stage3D key="ovaire" fit={false} controls maxDistance={16} background="#FBFAF7" className="h-full w-full">
            <group scale={0.95} position={[0, 0.3, 0]} {...overTissue}><CortexOvarien jour={jourRef} etape={etapeO} onEtape={recit.choisir} /></group>
          </Stage3D>
        ) : sim && view ? (
          <Stage3D key={'sim-' + tissue.key} fit={false} controls maxDistance={900} shadows={false} background="#FBFAF7" className="h-full w-full">
            {/* le cortex se lit en volume, comme le bloc à six couches : on le voit de trois quarts */}
            <group rotation={tissue.sim?.startsWith('cortex') || tissue.sim === 'cervelet' ? [0.12, -0.5, 0] : tissue.sim === 'hippocampe' ? [0.1, -0.32, 0] : tissue.sim === 'blanche' || tissue.sim === 'tronc' ? [0.15, -0.55, 0] : [0, 0, 0]}>
            <CellSim model={sim} view={view} gene={gene} playing={playing} speed={speed}
              focus={parcours && recit.etape >= 0 ? parcours.etapes[recit.etape].types : null}
              onHover={setHovered}
              onPick={(c, p) => {
                // une cellule en division : on propose la page dédiée, à la bonne phase
                if (c.mitosis) { setDivCard({ cell: c, x: p.x, y: p.y, ...phaseAt(c, tissue.kingdom === 'vegetal') }); return }
                go(route.cellule(cellType), { dir: 'down', label: sim.types[c.type]?.label ?? 'Cellule', scale: CELLS[cellType].size, x: p.x, y: p.y })
              }}>
              {parcours && <ParcoursSim key={tissue.key} model={sim} parcours={parcours} actif={recit.etape} onChoisir={recit.choisir} />}
              {tissue.sim === 'peau' && <SkinDecor />}
              {tissue.sim === 'intestin' && <GutDecor />}
              {tissue.sim === 'cervelet' && <CerveletDecor model={sim} gene={gene} />}
              {tissue.sim === 'hippocampe' && <HippocampeDecor model={sim} gene={gene} />}
              {tissue.sim === 'blanche' && <BlancheDecor model={sim} />}
              {tissue.sim === 'tronc' && <TroncDecor />}
              {tissue.sim?.startsWith('cortex') && <CortexTissuDecor model={sim} gene={gene} aire={tissue.sim === 'cortex' ? 'moteur' : tissue.sim.slice(7) as Aire} />}
              {tissue.sim === 'xyleme' && (
                <>
                  {/* Le sens des sèves, au niveau des cellules qui les portent */}
                  <FlowArrow from={[-1.6, 6, 6]} to={[-1.6, 52, 6]} color="#2F7FD1" side={1} radius={0.8}
                    label="Xylème ↑" sub="sève brute : racines → feuilles et fleur" />
                  <FlowArrow from={[-14.5, 54, 6]} to={[-14.5, 8, 6]} color="#C98A12" side={-1} radius={0.8}
                    label="Phloème ↓" sub="sucres : feuilles → racines, bulbe" />
                </>
              )}
            </CellSim>
            </group>
          </Stage3D>
        ) : tissue.model ? (
          <Stage3D key={tissue.key} fit margin={1.55} controls background="#FBFAF7" className="h-full w-full">
            <group {...overTissue}>
              <LiveTissue tissue={tissue} playing={playing} />
            </group>
          </Stage3D>
        ) : (
          <div className="flex h-full w-full items-center justify-center"
            style={{ background: 'var(--ck-scene, radial-gradient(circle at 50% 45%, #FBFAF7, #E8E4DB))' }}>
            <p className="max-w-[340px] text-center text-[13.5px] leading-normal text-ink-muted">
              La coupe 3D de ce tissu reste à modéliser. Le texte et la division, eux, sont en place.
            </p>
          </div>
        )}
        {ovaire && (
          <RecitLegende entete="Le développement d’un follicule" recit={recit} etapes={ETAPES_OVAIRE}
            courante={etapeO} prefixe={`J${Math.round(jour)} · développement d’un follicule`}
            titre="Suis les numéros : un follicule part de la réserve sous la surface, s’enfonce en grandissant, remonte pour libérer l’ovocyte, puis devient corps jaune." />
        )}
        {!ovaire && parcours && sim && (
          <RecitLegende recit={recit} etapes={parcours.etapes} titre={parcours.titre} />
        )}
      </div>

      <V3Header active="Tissu"
        meta={<span className="font-mono text-[12px] text-ink-muted">échelle 03 · {tissue.size}</span>} />

      <V3Panel side="left" width={316}>
        <div className="flex items-baseline justify-between font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink-muted">
          <span>{organ.name} · tissu</span>
          <span>{tissue.renewal}</span>
        </div>
        <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">{tissue.name}</h1>
        <p className="mt-2 text-[13.5px] leading-normal text-ink-soft">{tissue.lede}</p>
        <div className="mt-3.5 flex items-center gap-2">
          <Go to={route.organe(organ.key)} dir="up" label={organ.name} scale={organ.size}
            className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">
            Remonter
          </Go>
          <Go to={route.cellule(cellType)} dir="down" label={CELLS[cellType].label}
            scale={CELLS[cellType].size}
            onMouseEnter={() => setLens(cellLens(cellType))} onMouseLeave={() => setLens(null)}
            className="rounded-[2px] border border-ink bg-ink px-4 py-[9px] text-[13.5px] font-medium text-canvas">
            Vers la cellule
          </Go>
        </div>

        <LiensFonctions cles={FONCTIONS_DE_TISSU[tissue.key] ?? []} />
        {tissue.sim?.startsWith('cortex') && (
          <div className="mt-[16px] border-t border-hairline pt-[13px]">
            <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Même plan, autres épaisseurs</div>
            <p className="mb-2 text-[11.5px] leading-snug text-ink-muted">La couche IV (en bleu) reçoit le thalamus ; la couche V (en corail) envoie vers la moelle.</p>
            <div className="grid grid-cols-4 gap-1.5">
              {(Object.entries(AIRES) as [Aire, (typeof AIRES)[Aire]][]).map(([a, d]) => {
                const cle = a === 'moteur' ? 'cortex' : 'cortex-' + a
                const ici = tissue.key === cle
                return (
                  <Go key={a} to={route.tissu(cle)} dir="side" label={d.nom}
                    className={`flex flex-col items-center gap-1 rounded-[2px] border px-1 pb-1.5 pt-1 ${ici ? 'border-ink bg-well' : 'border-hairline bg-canvas hover:bg-well'}`}>
                    <div className="flex h-[64px] w-[26px] flex-col overflow-hidden rounded-[1px] border border-hairline-strong" aria-hidden>
                      {d.h.map((f, i) => (
                        <div key={i} style={{ flexGrow: f, background: i === 3 ? '#9DB4E8' : i === 4 ? '#EFA98C' : i % 2 ? '#F1DCD0' : '#F8EEE8', borderTop: i ? '1px solid rgba(21,26,26,0.12)' : undefined }} />
                      ))}
                    </div>
                    <span className={`text-center text-[10.5px] leading-tight ${ici ? 'font-semibold text-ink' : 'text-ink-soft'}`}>{d.nom.replace('Cortex ', '')}</span>
                  </Go>
                )
              })}
            </div>
          </div>
        )}
        {organ.key === 'cerveau' && (
          <div className="mt-[14px] border-t border-hairline pt-[12px]">
            <Go to="/neurones" dir="down" label="Les types de neurones" className="flex items-center justify-between rounded-[2px] border border-hairline bg-canvas px-3 py-2 hover:bg-well">
              <span><span className="block text-[13px] font-medium text-ink">Les types de neurones</span><span className="block text-[11px] text-ink-muted">onze formes, chacune là où elle vit</span></span>
              <span aria-hidden className="text-ink-muted">↓</span>
            </Go>
          </div>
        )}
        {tissue.key === 'cortex' && (
          <div className="mt-[16px] border-t border-hairline pt-[13px]">
            <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Le cortex moteur, de près</div>
            <div className="flex flex-col gap-1.5">
              {([['couches', 'Les six couches', 'types cellulaires, cellules de Betz'], ['neurone', 'Un neurone agrandi', 'dendrites, myéline, nœuds de Ranvier'], ['synapse', 'La synapse en action', 'six étapes, potentiels synchronisés']] as const).map(([v, l, sub]) => (
                <Go key={v} to={`/cortex?vue=${v}`} dir="down" label={l}
                  className="block rounded-[2px] border border-hairline bg-canvas px-3 py-2 hover:bg-well" style={{ borderLeft: '3px solid #D4542A' }}>
                  <div className="text-[13px] font-medium text-ink">{l}</div>
                  <div className="text-[11px] text-ink-muted">{sub}</div>
                </Go>
              ))}
            </div>
          </div>
        )}
        <div className="mt-[18px] border-t border-hairline pt-[15px]">
          <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Le voisinage</div>
          <p className="text-[12.5px] leading-normal text-ink-soft">{tissue.neighbour}</p>
        </div>

        {tissue.life && (
          <div className="mt-[14px] border-t border-hairline pt-[13px]">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
              <span>En mouvement</span>
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: playing ? '#1F5C4A' : '#A8761F' }} />
            </div>
            <p className="text-[12px] leading-normal text-ink-soft">{tissue.life}</p>
          </div>
        )}

        {/* ce qui peut mal tourner dans cet organe : la porte vers les pathologies */}
        {pathologiesOf(organ.key).length > 0 && (
          <div className="mt-[14px] border-t border-hairline pt-[12px]">
            <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#B4472F]">Quand ça tourne mal</div>
            {pathologiesOf(organ.key, tissue.key === 'ovaire' ? 'feminin' : tissue.key === 'germinal' ? 'masculin' : undefined).map((pa) => (
              <Link key={pa.nom} className="mt-0.5 block text-[12.5px] text-accent"
                to={`/pathologie/${organ.key}/${(PATHOLOGIES[organ.key] ?? []).indexOf(pa)}`}>{pa.nom} <Fleche taille="s" /></Link>
            ))}
          </div>
        )}
        {/* les méthodes du tissu : on cherche sur sa clé et sur sa simulation */}
        <MethodLinks methods={[
          ...methodsForTissue(tissue.key),
          ...(tissue.sim && tissue.sim !== tissue.key ? methodsForTissue(tissue.sim) : []),
        ].filter((m, i, l) => l.findIndex((x) => x.key === m.key) === i)} dense />
        <V3Ladder at={2} rows={ladderRows(kind, { organ: organ.key, tissue: tissue.key })} />
      </V3Panel>

      <V3Panel side="right" width={360}>
        {ovaire && (
          <div className="mb-4 border-b border-hairline pb-4">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Jour du cycle</span>
              <span className="font-mono text-[15px] text-ink">J{Math.round(jour)}</span>
            </div>
            <input type="range" min={1} max={28} step={0.1} value={jour} aria-label="Jour du cycle"
              onChange={(e) => { setCycleJoue(false); setCible(null); recit.ensemble(); setIndexManuel(false); setJour(+e.target.value) }} className="mt-2 w-full accent-[#B4472F]" />
            <div className="flex justify-between text-[10.5px] text-ink-muted"><span>règles</span><span>folliculaire</span><span>ovulation</span><span>lutéale</span></div>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" onClick={() => { recit.ensemble(); setCible(null); setCycleJoue((x) => !x) }}
                className="whitespace-nowrap rounded-[2px] border border-ink bg-ink px-3 py-[7px] text-[12.5px] text-canvas">{cycleJoue ? 'Pause' : 'Faire défiler'}</button>
              <Link to="/planche/cycle" className="inline-flex items-center gap-1.5 text-[12px] text-accent">Le cycle avec l’endomètre et les hormones<Fleche taille="s" /></Link>
            </div>
            <p className="mt-2 text-[12px] leading-snug text-ink-soft">{phraseOvaire(jour)}</p>
          </div>
        )}
        {sim ? (
          <>
            <div className="flex items-baseline justify-between font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
              <span>Types cellulaires</span><span>{sim.cells.length} cellules</span>
            </div>
            <div className="mt-2 flex flex-col gap-[5px]">
              {Object.entries(sim.types).map(([k, ty]) => (
                <div key={k} className="flex items-start gap-2">
                  <span className="mt-[3px] inline-block h-[11px] w-[11px] flex-none rounded-full" style={{ background: ty.color }} />
                  <div className="flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[12.5px] font-medium text-ink">{ty.label}</span>
                      <span className="font-mono text-[10.5px] text-ink-faint">{counts[k] ?? 0}</span>
                    </div>
                    <div className="text-[11px] leading-snug text-ink-muted">{ty.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            {(sim.particleLegend?.length || tissue.division === 'meiose') ? (
              <div className="mt-[12px] flex flex-col gap-[3px] border-t border-hairline pt-[10px]">
                {[...(sim.particleLegend ?? []), ...(tissue.division === 'meiose' ? CHROMO_LEGEND : [])].map((p) => (
                  <div key={p.label} className="flex items-center gap-2 text-[11px] text-ink-soft">
                    <span className="inline-block h-[9px] w-[9px] flex-none rounded-full" style={{ background: p.color }} />
                    {p.label}
                  </div>
                ))}
              </div>
            ) : null}

            {sim.note && (
              <p className="mt-[10px] rounded-[2px] bg-well px-2.5 py-2 text-[11.5px] leading-snug text-ink-soft">{sim.note}</p>
            )}

            <div className="mt-[14px] border-t border-hairline pt-[12px]">
              <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                Colorer par gène
              </div>
              <div className="flex flex-wrap gap-1">
                <button type="button" onClick={() => setGene(null)}
                  className="rounded-[2px] px-2 py-[4px] text-[11.5px]"
                  style={{ border: `1px solid rgba(21,26,26,${gene === null ? 0.45 : 0.15})`, background: gene === null ? 'var(--color-well)' : 'var(--color-canvas)' }}>
                  Par type
                </button>
                {sim.genes.map((g) => (
                  <button key={g.key} type="button" onClick={() => setGene(g.key)} title={`${g.protein} · ${g.where}`}
                    className="rounded-[2px] px-2 py-[4px] font-mono text-[11px]"
                    style={{
                      border: `1px solid ${gene === g.key ? g.color : 'rgba(21,26,26,0.15)'}`,
                      background: gene === g.key ? 'var(--color-well)' : 'var(--color-canvas)',
                      color: gene === g.key ? g.color : 'var(--color-ink)',
                    }}>
                    {g.key}
                  </button>
                ))}
              </div>
              {gene && (() => {
                const g = sim.genes.find((x) => x.key === gene)!
                return (
                  <p className="mt-1.5 text-[11.5px] leading-snug text-ink-soft">
                    <b style={{ color: g.color }}>{g.key}</b> → {g.protein}. Attendu : {g.where.toLowerCase()}.
                    Les cellules s’allument à proportion de leur expression, comme sur une coupe marquée.
                  </p>
                )
              })()}
            </div>

            <div className="mt-[14px] border-t border-hairline pt-[12px]">
              <div className="mb-1 flex items-baseline justify-between font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                <span>Divisions</span><span style={{ color: dividing ? '#D4542A' : undefined }}>{dividing} en cours{meiosis ? ` · ${meiosis} en méiose` : ''}</span>
              </div>
              <p className="text-[11.5px] leading-snug text-ink-soft">
                {tissue.division === 'meiose'
                  ? 'En méiose I, les homologues (rose maternel, bleu paternel) s’apparient, échangent un bout, puis se séparent ; en méiose II, ce sont les chromatides sœurs. '
                  : ''}
                {tissue.division === 'scission'
                  ? 'Pas de mitose : l’ADN se réplique et se sépare pendant que la cellule s’allonge ; un anneau (FtsZ, en jaune) se resserre au milieu et coupe la cellule en deux.'
                  : sim.plant
                  ? 'Une cellule qui se divise montre ses chromosomes ; la paroi l’empêche de s’étrangler : une cloison pousse au milieu.'
                  : 'Une cellule qui se divise s’arrondit, aligne ses chromosomes, les sépare, puis s’étrangle.'}
                {' '}Clique dessus pour la mécanique.
              </p>
              <p className="mt-1 font-mono text-[10.5px] text-ink-faint">{sim.clock}</p>
            </div>
          </>
        ) : phase && scene ? (
          <>
            <div className="flex items-baseline justify-between font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
              <span>{tissue.division === 'meiose' ? 'Méiose dans ce tissu' : 'Mitose dans ce tissu'}</span>
              <span>{phase.n}</span>
            </div>
            <div className="mt-2.5 h-[210px] overflow-hidden rounded-[2px] border border-hairline">
              <Suspense fallback={null}>
                <Stage3D fit={false} controls={false} shadows={false} background="#FBFAF7" className="h-full w-full">
                  <DivisionScene scene={scene} kingdom={realm} />
                </Stage3D>
              </Suspense>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1">
              {phases.map((p, i) => (
                <button key={p.n + p.name} type="button" onClick={() => { setIndex(i); setIndexManuel(true) }}
                  className="rounded-[2px] px-2 py-[5px] text-[11.5px]"
                  style={{
                    border: `1px solid rgba(21,26,26,${i === index ? 0.4 : 0.15})`,
                    background: i === index ? 'var(--color-well)' : 'var(--color-canvas)',
                    fontWeight: i === index ? 600 : 400,
                  }}>
                  {p.name}
                </button>
              ))}
            </div>
            {ovaire && (
              <p className="mt-2 rounded-[2px] bg-well px-2.5 py-2 text-[11.5px] leading-snug text-ink-soft">
                Dans l’ovaire adulte, la réplication et le début de la prophase I ont eu lieu avant la naissance. La phase affichée suit le jour du cycle :
                prophase I bloquée jusqu’au pic de LH, fin de la méiose I, puis arrêt en métaphase II jusqu’à une éventuelle fécondation.
                {indexManuel && <button type="button" className="ml-1 text-accent" onClick={() => setIndexManuel(false)}>Suivre le cycle</button>}
              </p>
            )}
            <p className="mt-2 text-[12.5px] leading-normal text-ink-soft">{phase.lede}</p>
            <Link to="/division" className="mt-1.5 inline-block text-[12px] text-accent">
              Ouvrir la division en grand <Fleche taille="s" />
            </Link>
          </>
        ) : (
          <>
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Division</div>
            <p className="mt-2 text-[13px] leading-normal text-ink-soft">
              Ce tissu ne se divise pas, ou presque. Ce n’est pas un manque de la page : c’est la réponse.
              Ses cellules durent toute la vie, ou meurent pour servir.
            </p>
          </>
        )}

        {!sim && TISSUE_TYPES[tissue.key] && (
          <div className="mt-[16px] border-t border-hairline pt-[13px]">
            <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Types cellulaires · marqueurs</div>
            <div className="flex flex-col gap-[7px]">
              {TISSUE_TYPES[tissue.key].map((ct) => (
                <div key={ct.name}>
                  <div className="text-[12.5px] font-medium text-ink">{ct.name}</div>
                  <div className="font-mono text-[10.5px] text-[#4F3F7A]">{ct.markers}</div>
                  <div className="text-[11px] leading-snug text-ink-muted">{ct.role}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-[18px] border-t border-hairline pt-[15px]">
          <div className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Sur place</div>
          <div className="flex flex-col gap-2">
            {tissue.facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-hairline pb-1.5">
                <span className="text-[12.5px] text-ink-muted">{k}</span>
                <span className="text-right text-[12.5px] text-ink">{v}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-[16px] border-t border-hairline pt-[14px]">
          <div className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Épreuves</div>
          <div className="flex flex-col gap-[7px]">
            {tissue.tests.map((t) => {
              const inner = (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-medium text-ink">{t.name}</span>
                    {!t.to && <span className="font-mono text-[10.5px] text-[#A8761F]">à construire</span>}
                  </div>
                  <div className="mt-[3px] text-[11.5px] leading-snug text-ink-muted">{t.note}</div>
                </>
              )
              const cls = 'block rounded-[2px] border border-hairline px-3 py-2.5'
              const style = {
                borderLeft: `3px solid ${t.to ? '#D4542A' : 'rgba(21,26,26,0.2)'}`,
                background: t.to ? 'var(--color-canvas)' : 'var(--color-ground)',
              }
              return t.to
                ? <Link key={t.name} to={t.to} className={cls} style={style}>{inner}</Link>
                : <div key={t.name} className={cls} style={style}>{inner}</div>
            })}
          </div>
        </div>
              {(tissue.refs || parcours?.sources) && (
          <div className="mt-[14px] border-t border-hairline pt-[12px]">
            <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Vérifié sur</div>
            <ul className="flex flex-col gap-1">
              {(tissue.refs ?? []).map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noreferrer" className="text-[11.5px] leading-snug text-ink-muted underline decoration-hairline-strong underline-offset-2 hover:text-ink">
                    {r.label}
                  </a>
                </li>
              ))}
              {(parcours?.sources ?? []).map((r) => (
                <li key={r.doi}>
                  <a href={`https://doi.org/${r.doi}`} target="_blank" rel="noreferrer" className="text-[11.5px] leading-snug text-ink-muted underline decoration-hairline-strong underline-offset-2 hover:text-ink">
                    {r.titre}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </V3Panel>

      <V3Bar>
        <V3Pill on={playing} onClick={() => setPlaying(true)}>Vivant</V3Pill>
        <V3Pill on={!playing} onClick={() => setPlaying(false)}>Pause</V3Pill>
        {sim && (
          <>
            <span className="mx-1 h-5 w-px bg-hairline" />
            {[0.5, 1, 3].map((v) => (
              <V3Pill key={v} on={speed === v} onClick={() => setSpeed(v)}>×{v}</V3Pill>
            ))}
          </>
        )}
      </V3Bar>

      {sim && <CellCard model={sim} cell={hovered} />}
      {divCard && (
        <div className="absolute z-40 w-[300px] rounded-[2px] border border-hairline-strong bg-canvas p-3.5 shadow-[0_6px_24px_rgba(21,26,26,0.16)]"
          style={{ left: Math.min(divCard.x + 14, window.innerWidth - 320), top: Math.min(divCard.y - 20, window.innerHeight - 220) }}>
          <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-accent">
            {divCard.mode === 'scission' ? 'Scission binaire' : divCard.mode === 'meiose' ? 'Méiose en cours' : 'Mitose en cours'}
          </div>
          <div className="mt-1 text-[17px] font-semibold leading-tight text-ink">
            {divCard.mode === 'scission' ? 'Pas de mitose chez une bactérie' : divCard.phase}
          </div>
          <p className="mt-1.5 text-[12px] leading-snug text-ink-soft">
            {divCard.mode === 'scission'
              ? 'L’ADN est copié et séparé pendant que la cellule s’allonge, puis l’anneau FtsZ la coupe en deux. Pas de chromosomes condensés, pas de fuseau.'
              : `${sim?.types[divCard.cell.type]?.label ?? 'Cette cellule'} est en ${divCard.phase.toLowerCase()}. La page dédiée montre toutes les phases en 3D : fuseau, kinétochores, enveloppe du noyau${divCard.mode === 'meiose' ? ', appariement et crossing-over' : ''}.`}
          </p>
          <div className="mt-3 flex gap-2">
            {divCard.mode !== 'scission' && (
              <button type="button" className="rounded-[2px] border border-ink bg-ink px-3 py-[7px] text-[12.5px] font-medium text-canvas"
                onClick={() => go(`/division?mode=${divCard.mode}&regne=${tissue.kingdom === 'vegetal' ? 'vegetal' : 'animal'}&phase=${encodeURIComponent(divCard.phase)}`,
                  { dir: 'down', label: divCard.phase, scale: 'chromosomes', x: divCard.x, y: divCard.y })}>
                Voir {divCard.mode === 'meiose' ? 'la méiose' : 'la mitose'}, phase par phase <Fleche taille="s" />
              </button>
            )}
            <button type="button" className="rounded-[2px] border border-hairline-strong px-3 py-[7px] text-[12.5px] text-ink" onClick={() => setDivCard(null)}>
              Rester
            </button>
          </div>
        </div>
      )}

      <HoverLens content={lens} />

      <V3Strip grow min={120} items={siblings.map((t, i) => ({
        key: t.key, n: String(i + 1).padStart(2, '0'), label: t.name, img: thumbTissue(t.key),
        sub: t.division ? `${t.division === 'meiose' ? 'méiose' : t.division === 'scission' ? 'scission' : 'mitose'} · ${t.renewal}` : 'ne se divise pas',
        under: t.model ? '#1F5C4A' : '#A8761F',
        on: t.key === tissue.key,
        onHover: (on) => setLens(on && t.key !== tissue.key ? tissueLens(t, 'Clique pour voir ce tissu') : null),
        onPick: () => { setIndex(0); go(route.tissu(t.key), { dir: 'side', label: t.name, scale: t.size }) },
      }))} />
    </V3Frame>
  )
}
