import type { CSSProperties, ReactNode } from 'react'

export const COLORS = {
  ink: '#151A1A',
  soft: '#4A514E',
  muted: '#6B716E',
  faint: '#8A908D',
  accent: '#D4542A',
  success: '#1F5C4A',
  warn: '#A8761F',
} as const

/** Vert au-dessus de 70, ambre au-dessus de 40, vermillon en dessous. */
export function levelColor(value: number): string {
  return value >= 70 ? COLORS.success : value >= 40 ? COLORS.warn : COLORS.accent
}

export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`label ${className}`}>{children}</span>
}

export function Num({
  children,
  className = '',
  style,
}: {
  children: ReactNode
  className?: string
  style?: CSSProperties
}) {
  return (
    <span className={`num ${className}`} style={style}>
      {children}
    </span>
  )
}

/** Titre du kit dans le rail gauche : numéro, nom, une phrase. */
export function KitHeading({ eyebrow, title, lede }: { eyebrow: string; title: string; lede: string }) {
  return (
    <div>
      <Label>{eyebrow}</Label>
      <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">{title}</h1>
      <p className="mt-2.5 mb-0 text-[13.5px] leading-[1.5] text-ink-soft">{lede}</p>
    </div>
  )
}

interface SliderProps {
  label: string
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
  /** Repère marqué sur l'échelle, en unités de la valeur (le seuil, par exemple). */
  mark?: { at: number; label: string }
}

/** Curseur avec sa valeur au-dessus : le contrôle est sous la grandeur qu'il règle. */
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  mark,
}: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100
  const markPct = mark ? ((mark.at - min) / (max - min)) * 100 : null
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between">
        <label className="text-[13px] font-medium">{label}</label>
        <Num className="text-[13px] text-ink-soft">
          {value}
          {unit}
        </Num>
      </div>
      <div className="relative">
        <input
          type="range"
          className="slider"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
        />
        {markPct !== null && (
          <>
            <span
              aria-hidden
              className="pointer-events-none absolute top-[6px] h-[10px] w-px bg-accent"
              style={{ left: `${markPct}%` }}
            />
            <span
              aria-hidden
              className="pointer-events-none absolute top-[18px] -translate-x-1/2 text-[10px] text-accent"
              style={{ left: `${markPct}%` }}
            >
              {mark!.label}
            </span>
          </>
        )}
      </div>
      {markPct !== null && <span className="h-3" aria-hidden />}
      <span className="sr-only">{`${pct.toFixed(0)} %`}</span>
    </div>
  )
}

/** Bouton d'intervention : un libellé, une explication courte, un état. */
export function Toggle({
  label,
  hint,
  state,
  active,
  onClick,
  disabled,
}: {
  label: string
  hint?: string
  state?: string
  active: boolean
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button type="button" className="control" aria-pressed={active} onClick={onClick} disabled={disabled}>
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="text-[13px]">{label}</span>
        {hint && <span className="text-[11.5px] text-ink-muted">{hint}</span>}
      </span>
      {state && <Num className="text-[11px] text-ink-faint">{state}</Num>}
    </button>
  )
}

/** Choix exclusif dans un petit groupe (les variantes d'une page clé-serrure). */
export function Segmented({
  options,
  value,
  onChange,
}: {
  options: string[]
  value: number
  onChange: (i: number) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt, i) => (
        <button
          key={opt}
          type="button"
          className="control !min-h-[38px] !px-[11px] !py-[7px] text-[12.5px]"
          data-active={i === value}
          onClick={() => onChange(i)}
        >
          {opt}
        </button>
      ))}
    </div>
  )
}

/** Barre de mesure : pas de coins arrondis, pas de dégradé, 6 px de haut. */
export function Bar({ value, color }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 w-full bg-well">
      <div
        className="h-full transition-[width] duration-500"
        style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color ?? levelColor(value) }}
      />
    </div>
  )
}

export function Measure({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2.5">
      <span className="text-[13px] text-ink-soft">{label}</span>
      <Num className="text-[14px]" style={{ color: color ?? COLORS.ink }}>
        {value}
      </Num>
    </div>
  )
}

/** Case à cocher non cliquable : elle se coche quand la manipulation a été faite. */
export function Probe({ text, done }: { text: string; done: boolean }) {
  return (
    <div className="flex items-start gap-2.5">
      <span
        aria-hidden
        className="mt-1 h-[11px] w-[11px] shrink-0 rounded-[2px] border-[1.5px]"
        style={{
          borderColor: done ? COLORS.success : 'rgba(21,26,26,0.25)',
          background: done ? COLORS.success : 'transparent',
        }}
      />
      <span
        className="text-[13px] leading-[1.45]"
        style={{ color: done ? COLORS.ink : COLORS.muted }}
      >
        {text}
      </span>
      <span className="sr-only">{done ? '(vérifié)' : '(pas encore vérifié)'}</span>
    </div>
  )
}

/** Verdict en bas du rail gauche : un intitulé coloré, une phrase en gros. */
export function Outcome({ tag, text, color }: { tag: string; text: string; color: string }) {
  return (
    <div className="mt-auto border-t border-hairline pt-4">
      <div className="mb-1 text-[12px]" style={{ color }}>
        {tag}
      </div>
      <div className="text-[21px] font-semibold leading-[1.12] tracking-[-0.02em]">{text}</div>
    </div>
  )
}

/** Section du rail droit, séparée par un filet et non par une carte. */
export function RailSection({
  title,
  children,
  first = false,
}: {
  title: string
  children: ReactNode
  first?: boolean
}) {
  return (
    <section className={first ? 'pb-[18px]' : 'border-t border-hairline py-[18px]'}>
      <Label className="mb-[7px] block">{title}</Label>
      {children}
    </section>
  )
}

/** Ligne d'ordres de grandeur réels, en pied de page : où s'arrête le modèle. */
export function Caveat({ children }: { children: ReactNode }) {
  return <p className="mt-auto mb-0 pt-4 text-[12px] leading-[1.5] text-ink-faint">{children}</p>
}

export function Legend({ items }: { items: { color: string; label: string; bar?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-3 text-[12px]">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block"
            style={{
              background: item.color,
              width: item.bar === false ? 8 : 14,
              height: item.bar === false ? 8 : 3,
              borderRadius: item.bar === false ? 9999 : 0,
            }}
          />
          {item.label}
        </span>
      ))}
    </div>
  )
}

/** Un panneau : un aplat et un filet, jamais une carte à ombre. */
export function Panel({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-[3px] border border-hairline bg-panel p-4 ${className}`}>
      {children}
    </section>
  )
}

/** Choix court dans une rangée : les variantes, un pH, une température. */
export function Choice({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className="control !min-h-[38px] !px-[11px] !py-[7px] text-[12.5px]"
      aria-pressed={active}
      onClick={onClick}
    >
      {label}
    </button>
  )
}

/** Note sous une figure : un filet vertical à gauche, pas de pastille. */
export function Note({ tag, children }: { tag: string; children: ReactNode }) {
  return (
    <div
      className="flex items-start gap-3.5 border-l-2 bg-panel px-4 py-3"
      style={{ borderColor: COLORS.ink }}
    >
      <Label className="shrink-0 pt-0.5">{tag}</Label>
      <p className="m-0 text-[13.5px] leading-[1.5]">{children}</p>
    </div>
  )
}

/** Bouton d'avancement d'une étape. */
export function Advance({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      className="min-h-[44px] rounded-[3px] border-none px-4 text-[13.5px] font-semibold"
      style={{ background: COLORS.ink, color: '#FBFAF7' }}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
