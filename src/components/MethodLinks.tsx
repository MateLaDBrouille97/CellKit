import type { Method } from '@/lib/methods'

/**
 * « Comment le voir ? » — le pont entre un élément du vivant et les gestes qui
 * le révèlent. Le bloc ne s'affiche que s'il y a vraiment une méthode à
 * proposer : une rubrique vide vaut moins que pas de rubrique.
 */
export function MethodLinks({ methods, dense = false }: { methods: Method[]; dense?: boolean }) {
  if (!methods.length) return null
  return (
    <div className="mt-4 border-t border-hairline pt-3.5">
      <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
        Comment le voir ?
      </div>
      {methods.map((m) => (
        <a key={m.key} href={`/methode/${m.key}`}
          className="-mx-1.5 mb-1 block rounded-[2px] px-1.5 py-1.5 hover:bg-well">
          <div className="text-[12.5px] font-medium leading-snug text-ink">{m.name}</div>
          {!dense && (
            <div className="mt-0.5 text-[11.5px] leading-snug text-ink-muted">{m.lede}</div>
          )}
        </a>
      ))}
    </div>
  )
}
