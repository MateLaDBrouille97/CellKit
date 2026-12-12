import { Fleche } from '@/components/V3Shell'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CATALOG, FILTERS } from '@/lib/catalog'
import { Label } from '@/components/ui'

export function Catalog() {
  const [filter, setFilter] = useState<string>('Tout')
  const shown = filter === 'Tout' ? CATALOG : CATALOG.filter((e) => e.category === filter)

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-end justify-between gap-6 px-8 pt-9 pb-6">
        <div className="max-w-[46ch]">
          <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">Douze pièces à mettre à l’épreuve</h1>
          <p className="mt-3 mb-0 text-[14.5px] leading-[1.55] text-ink-soft">
            Chaque page est un établi : on règle, on retire, on injecte, on écrit. Rien n’est
            expliqué d’avance — ce qui compte se voit en manipulant.
          </p>
        </div>
        <nav aria-label="Filtrer par catégorie" className="flex flex-wrap gap-5 text-[13.5px]">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={
                f === filter
                  ? 'font-semibold shadow-[inset_0_-2px_0_var(--color-accent)]'
                  : 'text-ink-muted hover:text-ink'
              }
            >
              {f}
            </button>
          ))}
        </nav>
      </div>

      {/* Grille continue : les cartes ne sont séparées que par un filet d'un pixel. */}
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-px border-t border-hairline bg-hairline p-0">
        {shown.map((e) => (
          <li key={e.id} className="bg-ground">
            <Link
              to={e.route}
              className="group flex h-full flex-col gap-0 text-ink no-underline transition-colors hover:bg-panel"
            >
              <div
                className="relative grid h-[172px] place-items-center overflow-hidden"
                style={{ background: e.tint }}
              >
                {e.image ? (
                  <img
                    src={e.image}
                    alt={e.alt}
                    loading="lazy"
                    className="max-h-[78%] max-w-[76%] object-contain"
                  />
                ) : (
                  <span aria-hidden className="text-[13px] text-ink-muted">
                    {e.alt}
                  </span>
                )}
                {e.lead && (
                  <span className="absolute inset-x-0 bottom-0 bg-accent px-3.5 py-1.5 text-[12px] font-medium text-[#FBFAF7]">
                    {e.lead}
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1.5 px-[18px] py-[18px]">
                <div className="flex items-baseline gap-2.5">
                  <Label>{e.num}</Label>
                  <Label>{e.category}</Label>
                </div>
                <h2 className="text-[20px]">{e.title}</h2>
                <p className="m-0 text-[13px] leading-[1.45] text-ink-soft">{e.tagline}</p>
                <span className="mt-auto flex items-center gap-1.5 pt-3 text-[13px] font-medium">
                  {e.verb}
                  <span aria-hidden className="transition-transform group-hover:translate-x-0.5">
                    <Fleche taille="s" />
                  </span>
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mx-8 mt-auto max-w-[70ch] border-t border-hairline py-5 text-[12px] leading-[1.5] text-ink-faint">
        Les simulations sont des caricatures calibrées sur des ordres de grandeur réels. Chaque page
        dit en pied où s’arrête son modèle.
      </p>
    </div>
  )
}
