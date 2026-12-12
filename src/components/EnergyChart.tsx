import { useState } from 'react'
import type { EnergyProfile } from '@/lib/cellCycle'

/**
 * La facture en cumulé : l'axe porte le total dépensé, et la pente de chaque
 * segment est le coût de sa phase. C'est la seule forme qui tienne, parce que
 * la réplication coûte deux mille fois la livraison : en barres, les petites
 * phases disparaissent. En cumulé, le plat de la fin est justement la leçon.
 */

const SURFACE = '#F4F2EC'
const SERIES = '#4F3F7A'
const PLAYHEAD = '#D4542A'
const RETURN = '#1F5C4A'
const GRID = 'rgb(21 26 26 / 0.12)'

const W = 320, H = 182
const L = 40, R = 8, T = 14, B = 26
const PW = W - L - R, PH = H - T - B

const fr = (n: number) => n.toLocaleString('fr-FR')

export function EnergyChart({
  profile,
  at,
  running,
}: {
  profile: EnergyProfile
  /** Position dans le déroulé, ou null si rien n'est en cours. */
  at: number | null
  running: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  const pts = profile.points
  if (!pts.length) return null

  // L'échelle monte jusqu'au plafond du cycle complet, pour que deux essais
  // se comparent : une configuration mutilée doit se voir courte.
  const top = Math.ceil(profile.total / 4000) * 4000
  const band = PW / pts.length
  const x = (i: number) => L + i * band
  const y = (v: number) => T + PH - (v / top) * PH

  // Le tracé : un segment par phase, dont la pente est son coût.
  const curve = pts.map((p, i) => `L${x(i + 1).toFixed(1)} ${y(p.cumulative).toFixed(1)}`).join('')
  const line = `M${L} ${y(0)}${curve}`
  const area = `${line}L${x(pts.length).toFixed(1)} ${y(0)}Z`

  const firstBack = pts.findIndex((p) => p.phase.energy.rec)
  const ticks = Array.from({ length: top / 4000 + 1 }, (_, k) => k * 4000)

  // Le curseur suit la courbe pendant la lecture.
  let head: { cx: number; cy: number } | null = null
  if (at !== null && running) {
    const i = Math.min(Math.floor(at), pts.length - 1)
    const local = Math.min(1, Math.max(0, at - i))
    const base = i === 0 ? 0 : pts[i - 1].cumulative
    head = { cx: x(i + local), cy: y(base + (pts[i].cumulative - base) * local) }
  }

  const shown = hover !== null ? pts[hover] : null

  const last = pts[pts.length - 1].cumulative

  return (
    <div className="relative">
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-[19px] leading-none text-ink">{fr(profile.spent)}<span className="ml-1 text-[11.5px] text-ink-muted">ATP dépensés</span></span>
        <span className="font-mono text-[11px] text-ink-faint tabular-nums">sur {fr(last)}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
        aria-label={`Facture énergétique cumulée du cycle : ${fr(profile.spent)} ATP dépensés sur ${fr(profile.total)}.`}>
        {/* la jambe de retour, signalée par sa bande */}
        {firstBack >= 0 && (
          <>
            <rect x={x(firstBack) + 2} y={T} width={x(pts.length) - x(firstBack) - 2} height={PH}
              fill={RETURN} opacity={0.12} />
            <rect x={x(firstBack)} y={T} width={2} height={PH} fill={SURFACE} />
          </>
        )}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
            <text x={L - 7} y={y(t) + 3.4} textAnchor="end" fontSize={8.5} fill="#8A908D"
              style={{ fontVariantNumeric: 'tabular-nums' }}>
              {t >= 1000 ? t / 1000 + 'K' : '0'}
            </text>
          </g>
        ))}

        <path d={area} fill={SERIES} opacity={0.1} />
        <path d={line} fill="none" stroke={SERIES} strokeWidth={2}
          strokeLinejoin="round" strokeLinecap="round" />

        {firstBack >= 0 && (
          <text x={(x(firstBack) + x(pts.length)) / 2} y={T + PH - 7} textAnchor="middle"
            fontSize={8.5} fill={RETURN}>retour · {profile.backShare} %</text>
        )}

        {head && (
          <>
            <circle cx={head.cx} cy={head.cy} r={6} fill={SURFACE} />
            <circle cx={head.cx} cy={head.cy} r={4} fill={PLAYHEAD} />
          </>
        )}

        {pts.map((p, i) => (
          <text key={p.phase.n} x={x(i) + band / 2} y={H - 9} textAnchor="middle" fontSize={8}
            fill={hover === i ? '#151A1A' : p.atp === 0 ? '#B6BAB7' : '#8A908D'}
            style={{ fontVariantNumeric: 'tabular-nums' }}>{p.phase.n}</text>
        ))}

        {/* cibles de survol : toute la hauteur du tracé, bien au-delà de 24 px */}
        {pts.map((p, i) => (
          <rect key={p.phase.n} x={x(i)} y={T} width={band} height={PH + B - 6} fill="transparent"
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
        ))}
        {hover !== null && (
          <line x1={x(hover) + band / 2} x2={x(hover) + band / 2} y1={T} y2={T + PH}
            stroke={GRID} strokeWidth={1} />
        )}
      </svg>

      {shown && (
        <div className="pointer-events-none absolute left-0 right-0 top-0 bg-panel px-2 py-1.5"
          style={{ boxShadow: '0 1px 0 var(--color-hairline)' }}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[11.5px] text-ink">{shown.phase.n} · {shown.phase.label}</span>
            <span className="font-mono text-[11px] text-ink-soft tabular-nums">
              {shown.atp === 0 ? 'non parcourue' : fr(shown.atp) + ' ATP'}
            </span>
          </div>
          {shown.atp > 0 && (
            <div className="text-[11px] leading-snug text-ink-faint">{shown.phase.energy.unit}</div>
          )}
        </div>
      )}
    </div>
  )
}
