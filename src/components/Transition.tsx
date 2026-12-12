import { Fleche } from '@/components/V3Shell'
import { useTransition } from '@/lib/transition'

/** Le voile de passage, posé au-dessus de toutes les pages. */
export function TransitionLayer() {
  const { phase, dir, x, y, label, scale, seq } = useTransition()
  if (phase === 'idle') return null
  const covering = phase === 'cover'
  return (
    <div
      key={seq + phase}
      aria-hidden
      className="pointer-events-auto fixed inset-0 z-[200] flex items-center justify-center"
      style={{
        background: '#F4F2EC',
        animation: covering
          ? `ck-iris 520ms cubic-bezier(.65,0,.35,1) forwards`
          : 'ck-fade 760ms cubic-bezier(.33,0,.2,1) forwards',
        ['--x' as string]: `${x}px`, ['--y' as string]: `${y}px`,
        ['--from' as string]: '0%', ['--to' as string]: '150%',
      }}
    >
      {label && (
        <div className="text-center" style={{ animation: 'ck-rise 480ms ease both' }}>
          <div className="font-mono text-[12px] uppercase tracking-[0.1em] text-ink-muted">
            {dir === 'up' ? <><Fleche sens="haut" taille="s" /> remonter</> : dir === 'down' ? <><Fleche sens="bas" taille="s" /> descendre</> : <Fleche taille="s" />}{scale ? ` · ${scale}` : ''}
          </div>
          <div className="mt-1.5 text-[30px] font-bold tracking-[-0.03em] text-ink">{label}</div>
        </div>
      )}
    </div>
  )
}
