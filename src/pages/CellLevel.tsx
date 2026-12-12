import { useRetiens } from '@/lib/chemin'
import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Go, V3Bar, V3Frame, V3Header, V3Ladder, V3Panel, V3Pill, V3Strip } from '@/components/V3Shell'
import { MethodLinks } from '@/components/MethodLinks'
import { methodsForCell } from '@/lib/methods'
import { Stage3D } from '@/components/Stage3D'
import { LiveCell } from '@/components/Live'
import { HoverLens } from '@/components/HoverLens'
import { moleculeLens } from '@/components/lenses'
import { ATELIER_DE_L_ELEMENT } from '@/lib/ateliers'
import { useGo } from '@/lib/transition'
import {
  CELL_DIR, CELL_ELEMENTS, CELL_FRAME, CELL_PROCESSES, CELLS, KINDS, ladderRows, route, thumbElement,
  type CellType, type Kind,
} from '@/lib/descent'

/** Sans noyau, la chaîne n'est pas la même : l'ARN est traduit pendant qu'on l'écrit. */
const BACT_PROCESSES = [
  { name: 'Transcription et traduction couplées', where: 'nucléoïde',
    note: 'Pas d’enveloppe entre l’ADN et les ribosomes : ils traduisent l’ARN avant même qu’il soit fini.', to: '/proteines' },
  { name: 'Respiration', where: 'membrane',
    note: 'La chaîne respiratoire et l’ATP synthase sont dans la membrane plasmique : la bactérie est sa propre mitochondrie.', to: '/bacterie' },
  { name: 'Sécrétion', where: 'enveloppe',
    note: 'Des machines traversent les deux membranes pour exporter des protéines, parfois des toxines.', to: '/bacterie' },
  { name: 'Échange de gènes', where: 'pili, plasmides',
    note: 'Une bactérie peut recevoir des gènes d’une voisine : c’est ainsi que les résistances aux antibiotiques se répandent.', to: '/bacterie' },
]

const TYPES: CellType[] = ['animale', 'vegetale', 'bacterienne', 'fongique']
const PILL: Record<CellType, string> = { animale: 'Animale', vegetale: 'Végétale', bacterienne: 'Bactérienne', fongique: 'Fongique' }

/**
 * Niveau 04 : la cellule, entre deux divisions.
 *
 * La division est montée d'un cran, au tissu. Ce qui reste ici, c'est ce que
 * la cellule fait toute sa vie : lire son ADN, fabriquer, trier, recycler.
 * La comparaison animale / végétale se fait sur ce qui est commun et ce qui
 * est propre, pas sur une liste à cocher.
 */

export function CellLevel() {
  const [params, setParams] = useSearchParams()
  const type: CellType = (TYPES as string[]).includes(params.get('type') ?? '') ? params.get('type') as CellType : 'animale'
  useRetiens({ cellule: type })
  const kind: Kind = (Object.keys(KINDS) as Kind[]).find((k) => KINDS[k].cell === type) ?? 'humain'
  const meta = CELLS[type]
  const els = CELL_ELEMENTS[type]
  // ?focus=noyau : on arrive depuis un atelier qui dit « remonter au noyau »
  const [focus, setFocus] = useState<string | null>(params.get('focus'))
  const [over, setOver] = useState<string | null>(null)
  const [playing, setPlaying] = useState(true)
  const go = useGo()
  const el = els.find((e) => e.key === focus) ?? null
  const files = [...CELL_FRAME[type], ...els.map((e) => e.file)]
  const focusFile = el?.file
  const dimmed = useCallback((f: string) => {
    if (type === 'vegetale' && f === 'membrane') return true          // voile : elle n'est pas coupée
    return !!focusFile && f !== focusFile && f !== 'membrane' && f !== 'paroi'
  }, [type, focusFile])
  const overEl = els.find((e) => e.file === over || e.key === over) ?? null
  const lens = overEl ? moleculeLens(overEl) : null
  // un organite ouvre son propre atelier ; à défaut, le niveau Molécule
  const toMolecule = (x?: number, y?: number, label = 'Molécule', cle?: string) => {
    const at = cle ? ATELIER_DE_L_ELEMENT[cle] : undefined
    go(at?.to ?? route.molecule, { dir: 'down', label: at?.label ?? label, scale: '10 nm', x, y })
  }
  const atelierFocus = el ? ATELIER_DE_L_ELEMENT[el.key] : undefined

  const swap = (t: CellType) => { setFocus(null); setParams({ type: t }) }
  const commun = els.filter((e) => e.scope === 'deux')
  const propre = els.filter((e) => e.scope === 'propre')

  return (
    <V3Frame>
      <div className="absolute inset-0">
        <Stage3D key={type} fit margin={1.35} controls background="#FBFAF7" className="h-full w-full">
          <LiveCell type={type} files={files} dir={CELL_DIR[type]} dimmed={dimmed} playing={playing}
            onHover={setOver}
            onPick={(f, p) => {
              const e = els.find((x) => x.file === f)
              toMolecule(p.x, p.y, e?.molecule?.label ?? e?.label, e?.key)
            }} />
        </Stage3D>
      </div>

      <V3Header active="Cellule"
        meta={<span className="font-mono text-[12px] text-ink-muted">échelle 04 · {meta.size}</span>} />

      <V3Panel side="left" width={316}>
        <div className="font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink-muted">
          {meta.label}
        </div>
        <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">
          {el ? el.label : meta.title}
        </h1>
        <p className="mt-2 text-[13.5px] leading-normal text-ink-soft">
          {el ? el.note : meta.lede}
        </p>
        <div className="mt-3.5 flex items-center gap-2">
          <Go to={route.tissu(meta.up.tissue)} dir="up"
            label={meta.up.label}
            className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">
            Remonter
          </Go>
          <Go to={atelierFocus?.to ?? route.molecule} dir="down" label={atelierFocus?.label ?? 'Molécule'} scale="10 nm"
            className="rounded-[2px] border border-ink bg-ink px-4 py-[9px] text-[13.5px] font-medium text-canvas">
            {atelierFocus ? `Atelier : ${atelierFocus.label}` : 'Vers la molécule'}
          </Go>
        </div>
        {type === 'animale' && !el && (
          <Go to="/demonter" dir="down" label="Démonter la cellule" className="mt-2 inline-block text-[12.5px] text-accent">
            Démonter cette cellule, compartiment par compartiment →
          </Go>
        )}
        <div className="mt-[14px] border-t border-hairline pt-[13px]">
          <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">En mouvement</div>
          <p className="text-[12px] leading-normal text-ink-soft">
            {meta.motion}
          </p>
          <p className="mt-1.5 text-[11px] leading-snug text-ink-faint">
            Survole un organite : la loupe montre sa molécule. Clique : son atelier s’ouvre (noyau → chromosome, mitochondrie, membrane…).
          </p>
        </div>
        <MethodLinks methods={methodsForCell(type)} dense />
        <V3Ladder at={3} rows={ladderRows(kind)} />
      </V3Panel>

      <V3Panel side="right" width={348}>
        <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Ce qui s’y joue</div>
        <div className="mt-2.5 flex flex-col gap-[7px]">
          {(type === 'bacterienne' ? BACT_PROCESSES : CELL_PROCESSES).map((p) => (
            <Go key={p.name} to={p.to} dir="down" label={p.name} scale="10 nm"
              className="block rounded-[2px] border border-hairline bg-canvas px-3 py-2.5 transition-colors hover:bg-well"
              style={{ borderLeft: '3px solid #D4542A' }}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13.5px] font-medium text-ink">{p.name}</span>
                <span className="font-mono text-[11px] text-ink-faint">{p.where}</span>
              </div>
              <div className="mt-[3px] text-[11.5px] leading-snug text-ink-muted">{p.note}</div>
            </Go>
          ))}
        </div>
        {type === 'animale' || type === 'vegetale' ? (
          <Go to={`/division?mode=mitose&regne=${type === 'vegetale' ? 'vegetal' : 'animal'}&phase=Prophase`} dir="down" label="Mitose" scale="chromosomes"
            className="mt-3 block rounded-[2px] border border-ink bg-ink px-3 py-2.5 text-canvas">
            <div className="text-[13px] font-medium">Quand cette cellule se divise → la mitose, phase par phase</div>
            <div className="mt-0.5 text-[11.5px] text-[rgba(251,250,247,0.75)]">Fuseau, kinétochores, enveloppe du noyau, {type === 'vegetale' ? 'phragmoplaste' : 'anneau contractile'}, en 3D.</div>
          </Go>
        ) : (
          <p className="mt-3 text-[11.5px] leading-normal text-ink-faint">
            {type === 'bacterienne' ? 'Pas de mitose chez une bactérie : elle se coupe en deux (scission binaire), à voir dans la colonie.' : 'La levure fait une mitose fermée, dans le col du bourgeon : à voir au niveau de la population.'}
          </p>
        )}

        <div className="mt-[16px] border-t border-hairline pt-[14px]">
          <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
            {type === 'animale' ? 'Commun avec la cellule végétale' : 'Commun avec la cellule animale'} · {commun.length}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {commun.map((e) => (
              <button key={e.key} type="button" onClick={() => setFocus(focus === e.key ? null : e.key)}
                onMouseEnter={() => setOver(e.key)} onMouseLeave={() => setOver(null)}
                className="rounded-[2px] px-2.5 py-[5px] text-[12px]"
                style={{
                  border: `1px solid rgba(21,26,26,${focus === e.key ? 0.4 : 0.15})`,
                  background: focus === e.key ? 'var(--color-well)' : 'var(--color-canvas)',
                }}>{e.label}</button>
            ))}
          </div>
          <div className="mb-2 mt-3 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
            Propre à la {meta.label.toLowerCase()} · {propre.length}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {propre.map((e) => (
              <button key={e.key} type="button" onClick={() => setFocus(focus === e.key ? null : e.key)}
                onMouseEnter={() => setOver(e.key)} onMouseLeave={() => setOver(null)}
                className="rounded-[2px] px-2.5 py-[5px] text-[12px]"
                style={{
                  border: `1px solid ${focus === e.key ? '#D4542A' : 'rgba(212,84,42,0.35)'}`,
                  background: focus === e.key ? 'var(--color-well)' : 'var(--color-canvas)',
                }}>{e.label}</button>
            ))}
          </div>
        </div>
      </V3Panel>

      <V3Bar>
        {TYPES.map((t) => (
          <V3Pill key={t} on={type === t} onClick={() => swap(t)}>{PILL[t]}</V3Pill>
        ))}
        <span className="mx-1 h-5 w-px bg-hairline" />
        <V3Pill on={playing} onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Reprendre'}</V3Pill>
      </V3Bar>

      <HoverLens content={lens} />

      <V3Strip grow items={els.map((e, i) => ({
        key: e.key, n: String(i + 1).padStart(2, '0'), label: e.label, img: thumbElement(type, e.key),
        sub: e.scope === 'propre' ? 'propre' : 'commun',
        under: e.scope === 'propre' ? '#D4542A' : 'rgba(21,26,26,0.25)',
        on: e.key === focus,
        onHover: (on) => setOver(on ? e.key : null),
        onPick: () => setFocus(focus === e.key ? null : e.key),
      }))} />
    </V3Frame>
  )
}
