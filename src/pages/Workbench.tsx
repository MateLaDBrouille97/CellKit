import { Fleche } from '@/components/V3Shell'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Stage3D } from '@/components/Stage3D'
import { CellScene } from '@/components/CellScene'
import { EnergyChart } from '@/components/EnergyChart'
import { Bench, Under } from '@/components/Bench'
import {
  COLORS,
  Caveat,
  KitHeading,
  Label,
  Measure,
  Num,
  Probe,
  RailSection,
} from '@/components/ui'
import { entry as catalogEntry } from '@/lib/catalog'
import { useCellKit } from '@/store'
import {
  ALL_PARTS,
  PARTS,
  PHASES,
  PHENOMENA,
  PHENOMENON_ORDER,
  buildTrack,
  describeRun,
  energyProfile,
  estimateSurvival,
} from '@/lib/cellCycle'


export function Workbench() {
  const meta = catalogEntry('cellule')
  const {
    placed, pullPart, pushPart,
    cycleT, setCycleT, playing, setPlaying, hasRun, setHasRun,
    bet, setBet, result, setResult,
    journal, addJournalEntry, clearJournal, runNo,
    discovered, discover,
  } = useCellKit()

  const track = useMemo(() => buildTrack(placed), [placed])
  const survival = useMemo(() => estimateSurvival(placed), [placed])
  const total = track.entries.length
  const t = Math.min(cycleT, total)
  const index = Math.min(Math.floor(t), total - 1)
  const phaseEntry = track.entries[index]
  const running = hasRun && t < total
  const done = hasRun && t >= total
  const halted = done && track.outcome.kind === 'stop'
  const [closeUp, setCloseUp] = useState(true)
  const energy = useMemo(() => energyProfile(track, hasRun ? t : null), [track, t, hasRun])

  // Une seule inscription au carnet par essai.
  const recorded = useRef(false)
  useEffect(() => {
    recorded.current = false
  }, [placed, hasRun])

  const finish = useCallback(() => {
    if (recorded.current) return
    recorded.current = true
    const { config, outcome, kind } = describeRun(placed, track)
    addJournalEntry({ n: runNo, config, outcome, kind })
    const removed = ALL_PARTS.filter((p) => !placed.includes(p))
    const fresh = removed
      .map((p) => PHENOMENA[p])
      .find((ph) => ph && !discovered.includes(ph.id))
    if (fresh) discover(fresh.id)
    setResult({ kind, phase: track.outcome.phase, bet, newPhenomenon: fresh?.id ?? null })
  }, [placed, track, runNo, bet, discovered, addJournalEntry, discover, setResult])

  // L'horloge du cycle tourne dans la boucle de rendu, pas ici : un setInterval
  // à 60 ms ne donnait que 16,7 positions par seconde pour 60 images affichées,
  // et le cargo tenait 3,6 images à chaque place avant de sauter à la suivante.
  const clock = useRef(0)
  useEffect(() => {
    if (!playing) clock.current = Math.min(cycleT, total)
  }, [playing, cycleT, total])

  const onFinish = useCallback(() => {
    setCycleT(total)
    setPlaying(false)
    finish()
  }, [total, setCycleT, setPlaying, finish])

  const togglePlay = () => {
    if (done) {
      clock.current = 0
      setCycleT(0)
      setResult(null)
      recorded.current = false
    }
    setHasRun(true)
    setPlaying(!playing || done)
  }

  const inside = ALL_PARTS.filter((p) => placed.includes(p))
  const outside = ALL_PARTS.filter((p) => !placed.includes(p))
  const betOk = result && result.bet !== null && result.bet === result.phase
  const betMiss = result && result.bet !== null && result.bet !== result.phase
  const newPhenomenon = result?.newPhenomenon
    ? Object.values(PHENOMENA).find((p) => p && p.id === result.newPhenomenon)
    : null
  const proteinsOpen = placed.includes('nucleus') && placed.includes('ribosomes')

  return (
    <Bench
      left={
        <>
          <KitHeading
            eyebrow={`Kit ${meta.num} · ${meta.category} · essai ${runNo}`}
            title="Retire une pièce"
            lede="Elle tourne. Enlève ce que tu veux, parie sur ce qui va se passer, puis lance."
          />

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium">
              En place <Num className="text-[12px] text-ink-faint">{inside.length}/8</Num>
            </span>
            <div className="flex flex-col gap-1.5">
              {inside.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => pullPart(id)}
                  className="control"
                >
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ background: PARTS[id].color }}
                  />
                  <span className="flex-1 text-[13px]">{PARTS[id].label}</span>
                  <Num className="text-[11px] text-ink-faint">retirer</Num>
                </button>
              ))}
            </div>
          </div>

          {outside.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-hairline pt-4">
              <Label>Sur la table</Label>
              <div className="flex flex-col gap-1.5">
                {outside.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => pushPart(id)}
                    className="control border-dashed"
                  >
                    <span
                      aria-hidden
                      className="h-2.5 w-2.5 shrink-0 rounded-sm opacity-45"
                      style={{ background: PARTS[id].color }}
                    />
                    <span className="flex-1 text-[13px] text-ink-muted">{PARTS[id].label}</span>
                    <Num className="text-[11px] text-ink-faint">remettre</Num>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-auto flex flex-col gap-1 border-t border-hairline pt-4">
            <Label>Durée de vie estimée</Label>
            <span className="text-[21px] font-semibold leading-[1.12] tracking-[-0.02em]">
              {survival.duration}
            </span>
            <span className="text-[12px] leading-[1.45] text-ink-muted">{survival.why}</span>
          </div>
        </>
      }
      scene={
        <div className="relative flex min-h-[420px] flex-1 bg-canvas">
          <Stage3D className="flex-1" fit={!hasRun}>
            <CellScene
              placed={placed}
              track={track}
              clock={clock}
              index={index}
              playing={playing}
              running={running}
              halted={halted}
              onProgress={setCycleT}
              onFinish={onFinish}
              closeUp={closeUp}
            />
          </Stage3D>

          <span className="absolute left-[18px] top-4 text-[12px] text-ink-muted">
            {inside.length} compartiments
            {running && phaseEntry ? ` · ${phaseEntry.phase.n}` : ''}
          </span>

          <button
            type="button"
            onClick={() => setCloseUp((v) => !v)}
            aria-pressed={closeUp}
            className="absolute right-[122px] top-3.5 flex min-h-[40px] items-center rounded-[3px] px-3 text-[12.5px]"
            style={{
              border: '1px solid rgba(21,26,26,0.2)',
              background: closeUp ? '#E2DFD6' : '#FBFAF7',
              color: closeUp ? '#151A1A' : '#6B716E',
            }}
          >
            Gros plan
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Mettre en pause' : 'Lancer le cycle'}
            className="absolute right-[18px] top-3.5 flex min-h-[40px] items-center gap-2 rounded-[3px] px-4 text-[13.5px] font-semibold"
            style={
              playing
                ? { border: '1px solid rgba(21,26,26,0.2)', background: '#FBFAF7' }
                : { border: 'none', background: COLORS.accent, color: '#FBFAF7' }
            }
          >
            {playing ? 'Pause' : done ? 'Relancer' : 'Lancer'}
          </button>

          {hasRun && phaseEntry && (
            <div
              className="pointer-events-none absolute inset-x-[18px] bottom-4 flex items-start gap-3.5 border-l-2 bg-panel px-4 py-3"
              style={{ borderColor: halted ? COLORS.accent : COLORS.ink }}
            >
              <Label className="shrink-0 pt-0.5">
                {halted ? 'Arrêt' : running ? phaseEntry.phase.label : 'Fin du cycle'}
              </Label>
              <span className="flex flex-col gap-1.5">
                <p className="m-0 text-[13.5px] leading-[1.5]">{phaseEntry.text}</p>
                {running && phaseEntry.status === 'ok' && (
                  <span className="flex items-start gap-2 border-t border-hairline pt-1.5">
                    <Label className="shrink-0 pt-0.5">Membrane</Label>
                    <span className="text-[12.5px] leading-[1.45] text-ink-soft">
                      {phaseEntry.phase.membraneEvent}
                    </span>
                  </span>
                )}
              </span>
            </div>
          )}
        </div>
      }
      under={
        <Under
          title={hasRun ? 'Déroulé de cet essai' : 'Clique la phase où tu penses que ça va s’arrêter'}
          note={`${PHASES.length} phases`}
        >
          <div className="flex gap-px overflow-x-auto bg-hairline">
            {PHASES.map((phase, i) => {
              const e = track.entries[i]
              const stopped = halted && i === track.outcome.phase
              const detour = done && track.outcome.kind === 'detour' && i === track.outcome.phase
              const now = running && i === index
              const passed = hasRun && i < index
              const isBet = !hasRun && bet === i
              const mark = stopped
                ? 'arrêt'
                : detour
                  ? 'détour'
                  : hasRun && e?.status === 'skip'
                    ? 'sauté'
                    : isBet
                      ? 'ton pari'
                      : phase.place
              return (
                <button
                  key={phase.n}
                  type="button"
                  onClick={() => !hasRun && setBet(i)}
                  aria-pressed={isBet}
                  className="flex min-h-[58px] min-w-[124px] flex-1 flex-col items-start gap-0.5 px-2.5 py-2 text-left"
                  style={{
                    background: now ? COLORS.ink : stopped ? '#F2CFC2' : isBet ? '#F6E6C8' : passed ? '#E3EDE7' : '#FBFAF7',
                    color: now ? '#FBFAF7' : COLORS.ink,
                    boxShadow: stopped
                      ? `inset 0 -2px 0 ${COLORS.accent}`
                      : isBet
                        ? `inset 0 -2px 0 ${COLORS.warn}`
                        : undefined,
                  }}
                >
                  <Num className="text-[10px] opacity-75">
                    {phase.n} · {mark}
                  </Num>
                  <span className="text-[12.5px] font-medium leading-tight">{phase.label}</span>
                </button>
              )
            })}
          </div>
        </Under>
      }
      right={
        <>
          {hasRun && (
            <RailSection title="Facture énergétique" first>
              <EnergyChart profile={energy} at={running ? t : null} running={running} />
              <p className="mt-2 mb-0 text-[12px] leading-[1.5] text-ink-muted">
                La pente de chaque segment est le coût de sa phase. Survole une phase pour son détail.
              </p>
              <div className="mt-3 flex flex-col gap-1.5 border-t border-hairline pt-3">
                <span className="text-[12px] text-success">Ce que le retour rend</span>
                {energy.recovered.map((r) => (
                  <div key={r.text} className="flex items-start gap-2">
                    <span aria-hidden className="mt-[5px] h-2 w-2 flex-none rounded-[2px]"
                      style={{ background: r.reached ? '#1F5C4A' : 'rgba(21,26,26,0.18)' }} />
                    <span className="text-[12.5px] leading-[1.4]"
                      style={{ color: r.reached ? '#151A1A' : '#8A908D' }}>{r.text}</span>
                  </div>
                ))}
              </div>
            </RailSection>
          )}

          <RailSection title={!hasRun ? 'Ton pari' : betOk ? 'Pari juste' : betMiss ? 'Pari raté' : 'Résultat'} first={!hasRun}>
            {!hasRun ? (
              <>
                <p className="m-0 text-[14px] leading-[1.55]">
                  {placed.length === ALL_PARTS.length
                    ? 'Cellule complète : le cycle ira sans doute au bout. Retire une pièce, puis dis où ça devrait coincer.'
                    : 'Clique sur la phase où tu penses que le cycle va buter, puis lance.'}
                </p>
                {bet !== null && (
                  <p className="mt-2 mb-0 text-[13px] text-ink-soft">
                    Tu paries sur <strong>{PHASES[bet].label}</strong>.
                  </p>
                )}
              </>
            ) : done && result ? (
              <>
                <span className="text-[21px] font-semibold leading-[1.12] tracking-[-0.02em]">
                  {result.kind === 'stop'
                    ? `Arrêt en ${PHASES[result.phase].label.toLowerCase()}`
                    : result.kind === 'detour'
                      ? 'Détour cytosolique'
                      : 'Cycle complet'}
                </span>
                <p className="mt-1.5 mb-0 text-[13px] leading-[1.5] text-ink-soft">
                  {betOk
                    ? 'Tu avais vu juste. Retire autre chose et recommence.'
                    : betMiss
                      ? `Tu pariais sur « ${PHASES[result.bet!].label} ». La phase qui casse n’est pas toujours celle qu’on croit.`
                      : 'Relance avec une autre pièce en moins pour comparer.'}
                </p>
              </>
            ) : (
              <p className="m-0 text-[14px] leading-[1.55] text-ink-soft">Lecture en cours…</p>
            )}
          </RailSection>

          {newPhenomenon && (
            <RailSection title="Tu viens de reproduire">
              <span className="text-[19px] font-semibold leading-[1.15] tracking-[-0.02em]">
                {newPhenomenon.title}
              </span>
              <p className="mt-1.5 mb-0 text-[13px] leading-[1.5] text-ink-soft">
                {newPhenomenon.text}
              </p>
            </RailSection>
          )}

          <RailSection title="Carnet d’observation">
            {journal.length === 0 ? (
              <p className="m-0 text-[13px] leading-[1.5] text-ink-muted">
                Vide. Chaque lecture y laisse une ligne — c’est en les comparant que les règles
                apparaissent.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {journal.map((item, i) => (
                  <div key={i} className="flex items-start gap-2.5 border-b border-hairline pb-2">
                    <Num className="w-5 shrink-0 pt-0.5 text-[11px] text-ink-faint">{item.n}</Num>
                    <span className="flex flex-col gap-0.5">
                      <span className="text-[12.5px] font-medium">{item.config}</span>
                      <span
                        className="text-[12px] leading-[1.4]"
                        style={{
                          color:
                            item.kind === 'stop'
                              ? COLORS.accent
                              : item.kind === 'detour'
                                ? COLORS.warn
                                : COLORS.success,
                        }}
                      >
                        {item.outcome}
                      </span>
                    </span>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={clearJournal}
                  className="control !min-h-[36px] self-start !px-2.5 !py-1.5 text-[12px]"
                >
                  Effacer le carnet
                </button>
              </div>
            )}
          </RailSection>

          <RailSection title="Phénomènes trouvés">
            <div className="mb-2">
              <Measure
                label="Reproduits"
                value={`${discovered.length} / ${PHENOMENON_ORDER.length}`}
              />
            </div>
            <div className="flex flex-col gap-2.5">
              {PHENOMENON_ORDER.map((id) => {
                const found = discovered.includes(id)
                const info = Object.values(PHENOMENA).find((p) => p && p.id === id)
                return (
                  <Probe key={id} text={found ? (info?.title ?? '') : 'à découvrir'} done={found} />
                )
              })}
            </div>
          </RailSection>

          <Link
            to={proteinsOpen ? '/proteines' : '/demonter'}
            className="control mt-2 justify-center no-underline"
            style={
              proteinsOpen
                ? { borderColor: COLORS.ink, background: COLORS.ink, color: '#FBFAF7' }
                : { color: COLORS.muted }
            }
          >
            {proteinsOpen
              ? <span className="inline-flex items-center gap-1.5">Ouvrir l’atelier protéique<Fleche taille="s" /></span>
              : 'Atelier protéique — il faut noyau et ribosomes'}
          </Link>

          <Caveat>
            Ordres de grandeur réels : réplication ≈ 1–2 kb/min par fourche, transcription ≈ 1,5–4
            kb/min, traduction ≈ 2–6 acides aminés/s. L’animation est ralentie et schématique.
          </Caveat>
        </>
      }
    />
  )
}
