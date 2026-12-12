import { useState } from 'react'
import { V3Frame, V3Header, V3Panel } from '@/components/V3Shell'
import { ATELIERS, METHODS, type Family, type Method } from '@/lib/methods'

const FAMILLES: Family[] = ['Histologie', 'Microbiologie', 'Biologie moléculaire', 'Immunologie', 'Génome']

/** La vignette d'une méthode : un rendu de son geste le plus parlant, fait depuis la vraie scène. */
const vignette = (m: Method) => `/thumbs/methode_${m.key}.webp`

/**
 * La page des méthodes : à côté de la descente d'échelle, l'autre entrée de
 * l'application. La descente dit ce qu'il y a ; les méthodes disent comment on
 * le sait.
 */
export function Methods() {
  const [over, setOver] = useState<Method | null>(null)
  const montree = over ?? METHODS[0]

  return (
    <V3Frame>
      {/* au centre : le geste de la méthode survolée, en fondu enchaîné */}
      <div style={{ background: 'var(--ck-scene, #F6F4EE)' }} className="absolute inset-0 flex items-center justify-center pl-[400px] pr-[358px]">
        <figure className="relative aspect-[3/2] w-full max-w-[760px]">
          {METHODS.map((m) => (
            <img key={m.key} src={vignette(m)} alt="" loading="lazy"
              className="absolute inset-0 h-full w-full rounded-[3px] object-cover shadow-[0_18px_50px_rgba(20,24,22,.14)] transition-[opacity,transform] duration-700 ease-out"
              style={{ opacity: m.key === montree.key ? 1 : 0, transform: m.key === montree.key ? 'scale(1)' : 'scale(1.015)' }} />
          ))}
          <figcaption className="absolute bottom-0 left-0 right-0 flex items-end justify-between rounded-b-[3px] bg-gradient-to-t from-black/45 to-transparent px-4 pb-3 pt-10 text-white">
            <span className="text-[15px] font-semibold tracking-[-0.01em]">{montree.name}</span>
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/80">
              {montree.family} · {montree.steps.length} étapes
            </span>
          </figcaption>
        </figure>
      </div>

      <V3Header active="Méthodes" meta={<span className="font-mono text-[12px] text-ink-muted">la paillasse</span>} />

      <V3Panel side="left" width={372}>
        <div className="font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink-muted">Méthodes</div>
        <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">
          Comment on le voit
        </h1>
        <p className="mt-2 text-[13.5px] leading-normal text-ink-soft">
          Rien de ce que montre la descente ne se voit à l’œil nu. Chaque niveau a ses gestes : couper, colorer,
          marquer, amplifier, doser. Ces pages suivent la logique de ces gestes — ce qu’on fait, ce qui décide
          de la réussite, et ce qu’on finit par observer.
        </p>

        {FAMILLES.map((f) => {
          const liste = METHODS.filter((m) => m.family === f)
          if (!liste.length) return null
          return (
            <div key={f} className="mt-4 border-t border-hairline pt-3.5">
              <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{f}</div>
              {liste.map((m) => (
                <a key={m.key} href={`/methode/${m.key}`}
                  onMouseEnter={() => setOver(m)} onMouseLeave={() => setOver(null)}
                  className="-mx-1.5 mb-1 flex gap-2.5 rounded-[2px] px-1.5 py-1.5 hover:bg-well">
                  <img src={vignette(m)} alt="" loading="lazy" className="mt-0.5 h-[38px] w-[57px] flex-none rounded-[2px] object-cover" />
                  <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13.5px] font-medium text-ink">{m.name}</span>
                    <span className="flex-none font-mono text-[10.5px] text-ink-faint">
                      {m.steps.length} étapes
                    </span>
                  </div>
                  <div className="mt-0.5 text-[12px] leading-snug text-ink-muted">{m.lede}</div>
                  </div>
                </a>
              ))}
            </div>
          )
        })}
      </V3Panel>

      <V3Panel side="right" width={330}>
        {over ? (
          <>
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Ce qu’on révèle</div>
            <p className="mt-1.5 text-[13px] leading-normal text-ink-soft">{over.reveals}</p>
            {(over.organs.length > 0 || over.tissues.length > 0) && (
              <div className="mt-3.5 border-t border-hairline pt-3">
                <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                  Sur quoi
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[...over.organs, ...over.tissues].map((t) => (
                    <span key={t} className="rounded-[2px] border border-hairline px-1.5 py-[3px] text-[11.5px] text-ink-soft">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Les ateliers</div>
            <p className="mt-1.5 text-[12.5px] leading-normal text-ink-soft">
              Les manipulations déjà présentes dans l’application, où l’on fait plutôt qu’on ne regarde.
            </p>
            <div className="mt-3 border-t border-hairline pt-3">
              {ATELIERS.map((a) => (
                <a key={a.to} href={a.to} className="-mx-1.5 mb-1 block rounded-[2px] px-1.5 py-1.5 hover:bg-well">
                  <div className="text-[13px] font-medium text-ink">{a.label}</div>
                  <div className="mt-0.5 text-[11.5px] leading-snug text-ink-muted">{a.note}</div>
                </a>
              ))}
            </div>
            <p className="mt-3 border-t border-hairline pt-3 text-[11.5px] leading-normal text-ink-faint">
              Survolez une méthode : la paillasse change, et ce panneau dit ce qu’elle permet de voir.
            </p>
          </>
        )}
      </V3Panel>
    </V3Frame>
  )
}
