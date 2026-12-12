import { useEffect, useRef } from 'react'
import type { SimCell, SimModel } from '@/sim/engine'

/** La fiche d'une cellule survolée : son type, ses gènes allumés, leurs protéines. */
export function CellCard({ model, cell }: { model: SimModel; cell: SimCell | null }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const el = ref.current
      if (!el) return
      const left = e.clientX + 320 > window.innerWidth ? e.clientX - 316 : e.clientX + 24
      const top = Math.min(e.clientY + 16, window.innerHeight - 260)
      el.style.transform = `translate(${left}px, ${top}px)`
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])
  const type = cell ? model.types[cell.type] : null
  const on = cell
    ? model.genes.map((g) => ({ g, e: cell.expr[g.key] ?? 0 })).filter((x) => x.e > 0.15).sort((a, b) => b.e - a.e)
    : []
  return (
    <div ref={ref} className="pointer-events-none fixed left-0 top-0 z-[60] w-[292px]"
      style={{ visibility: cell ? 'visible' : 'hidden' }}>
      {cell && type && (
        <div className="rounded-[3px] border border-hairline bg-[rgba(251,250,247,0.97)] px-3.5 py-3 shadow-[0_4px_18px_rgba(21,26,26,0.14)]">
          <div className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-full" style={{ background: type.color }} />
            <span className="text-[14px] font-semibold text-ink">{type.label}</span>
            {cell.mitosis && <span className="ml-auto font-mono text-[10.5px] text-accent">en division</span>}
          </div>
          <p className="mt-1.5 text-[12px] leading-snug text-ink-soft">{model.describe(cell)}</p>
          <div className="mt-2 border-t border-hairline pt-2">
            <div className="mb-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted">Gènes allumés → protéines</div>
            {on.length === 0 && <div className="text-[11.5px] text-ink-faint">Aucun des marqueurs suivis.</div>}
            {on.map(({ g, e }) => (
              <div key={g.key} className="flex items-center gap-2 py-[2px]">
                <span className="w-[54px] font-mono text-[11px] text-ink">{g.key}</span>
                <span className="h-[5px] w-[54px] overflow-hidden rounded-full bg-well">
                  <span className="block h-full" style={{ width: `${Math.round(e * 100)}%`, background: g.color }} />
                </span>
                <span className="truncate text-[11px] text-ink-muted">{g.protein}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 text-[11px] text-accent">
            {cell.mitosis ? 'Clique : la mécanique de la mitose ↓' : 'Clique : descendre dans la cellule ↓'}
          </div>
        </div>
      )}
    </div>
  )
}
