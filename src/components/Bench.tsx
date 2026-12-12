import type { ReactNode } from 'react'
import { COLORS, Num } from '@/components/ui'

/** La coque commune aux quatre archétypes : grille 12 colonnes, trois zones
 *  séparées par un filet vertical, et jamais de carte. */
export function Bench({
  left,
  scene,
  under,
  right,
}: {
  left: ReactNode
  scene: ReactNode
  /** Le tracé, la frise ou l'alignement, juste sous la scène. */
  under?: ReactNode
  right: ReactNode
}) {
  return (
    <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
      <aside className="rail border-hairline lg:col-span-3 lg:border-r">{left}</aside>
      <main className="flex flex-col border-hairline lg:col-span-6 lg:border-r">
        {scene}
        {under}
      </main>
      <aside className="flex flex-col px-[22px] py-[26px] lg:col-span-3">{right}</aside>
    </div>
  )
}

/** Le canevas : la surface la plus claire de l'écran, avec deux relevés aux coins. */
export function Scene({
  tag,
  readout,
  readoutHot,
  children,
  minHeight = 340,
}: {
  tag: string
  readout?: string
  readoutHot?: boolean
  children: ReactNode
  minHeight?: number
}) {
  return (
    <div
      className="relative grid flex-1 place-items-center overflow-hidden bg-canvas"
      style={{ minHeight }}
    >
      {children}
      <span className="absolute left-[18px] top-4 text-[12px] text-ink-muted">{tag}</span>
      {readout && (
        <Num
          className="absolute right-[18px] top-4 text-[13px]"
          style={{ color: readoutHot ? COLORS.accent : COLORS.muted }}
        >
          {readout}
        </Num>
      )}
    </div>
  )
}

/** Le bandeau sous la scène, qui porte le tracé ou l'alignement. */
export function Under({
  title,
  note,
  children,
}: {
  title: string
  note?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2.5 border-t border-hairline bg-panel px-5 pb-[18px] pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium">{title}</span>
        {note && <Num className="text-[11.5px] text-ink-muted">{note}</Num>}
      </div>
      {children}
    </div>
  )
}

/** Les deux boutons de lecture, en bas du rail gauche. */
export function Transport({
  playing,
  onToggle,
  onReset,
}: {
  playing: boolean
  onToggle: () => void
  onReset: () => void
}) {
  return (
    <div className="mt-auto flex gap-2">
      <button
        type="button"
        className="min-h-[44px] flex-[2] rounded-[3px] text-[13.5px] font-semibold"
        style={
          playing
            ? { border: '1px solid rgba(21,26,26,0.2)', background: 'transparent' }
            : { border: 'none', background: COLORS.accent, color: '#FBFAF7' }
        }
        onClick={onToggle}
      >
        {playing ? 'Pause' : 'Reprendre'}
      </button>
      <button
        type="button"
        className="min-h-[44px] flex-1 rounded-[3px] border border-hairline-strong bg-transparent text-[13.5px]"
        onClick={onReset}
      >
        Effacer
      </button>
    </div>
  )
}

/** Boutons d'injection : un point de couleur, le nom, l'état. Une fois tiré,
 *  le bouton reste marqué — on ne revient pas en arrière sur une injection. */
export function Shots({
  shots,
  fired,
  onFire,
}: {
  shots: { id: string; label: string; color: string }[]
  fired: (id: string) => boolean
  onFire: (id: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-medium">Injecter pendant la lecture</span>
      {shots.map((d) => {
        const done = fired(d.id)
        return (
          <button
            key={d.id}
            type="button"
            className="control"
            data-active={done}
            style={done ? { borderColor: d.color } : undefined}
            onClick={() => onFire(d.id)}
            disabled={done}
          >
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: d.color }} />
            <span className="flex-1 text-[13px]">{d.label}</span>
            <Num className="text-[11px] text-ink-faint">{done ? 'injecté' : 'injecter'}</Num>
          </button>
        )
      })}
    </div>
  )
}

export interface TraceMark {
  id: string
  x: number
  tx: number
  color: string
  label: string
}

/** Le tracé : une ligne vermillon, un axe en filet, les injections en pointillé. */
export function Trace({
  points,
  marks,
  axis,
  width = 900,
  ariaLabel,
}: {
  points: string
  marks: TraceMark[]
  axis: [string, string, string]
  width?: number
  ariaLabel: string
}) {
  return (
    <svg viewBox={`0 0 ${width} 190`} role="img" aria-label={ariaLabel} className="h-[190px] w-full">
      <line x1="0" y1="160" x2={width} y2="160" stroke="rgba(21,26,26,0.18)" />
      <line x1="0" y1="92" x2={width} y2="92" stroke="rgba(21,26,26,0.1)" strokeDasharray="4 5" />
      {axis.map((t, i) => (
        <text
          key={`${t}-${i}`}
          x="6"
          y={[157, 88, 26][i]}
          fontFamily="'Spline Sans Mono', monospace"
          fontSize="11"
          fill={COLORS.faint}
        >
          {t}
        </text>
      ))}
      <polyline
        points={points}
        fill="none"
        stroke={COLORS.accent}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {marks.map((mk) => (
        <g key={mk.id}>
          <line
            x1={mk.x}
            y1="10"
            x2={mk.x}
            y2="178"
            stroke={mk.color}
            strokeWidth="1.5"
            strokeDasharray="3 4"
          />
          <text x={mk.tx} y="22" fontFamily="Archivo, sans-serif" fontSize="11" fill={mk.color}>
            {mk.label}
          </text>
        </g>
      ))}
    </svg>
  )
}
