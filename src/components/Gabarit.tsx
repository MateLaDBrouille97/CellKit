import { useState, type ReactNode } from 'react'

/**
 * Le gabarit v3 des pages qui racontent (planche R3 · 2) : une seule colonne
 * de texte avec le repère « tu es ici », la scène sur 75 % de la largeur, et
 * le bandeau du récit (l'étape dite une fois, en grand ; la frise ; « Comprendre »).
 * Partagé par les pages Fonction, Cortex et Pathologie.
 */

const CORAIL = '#D4542A'
export const SCENE = { left: 332, right: 16, top: 84, bottom: 190 } as const

/** La scène : à placer en premier dans le cadre (après le fond). */
export function Scene({ children, libre = false }: { children: ReactNode; libre?: boolean }) {
  return (
    <div data-v3="scene" className={`absolute z-10 ${libre ? 'v3-libre' : ''}`} style={SCENE}>
      {children}
    </div>
  )
}

/** Le fond de page, caché sur téléphone (sinon il prend la place de la scène). */
export function Fond() {
  return <div className="absolute inset-0 max-[1023px]:hidden" style={{ background: 'var(--ck-scene, #FBFAF7)' }} />
}

export function Repere({ img, alt, texte }: { img: string; alt: string; texte: string }) {
  return (
    <figure className="flex items-center gap-3 border border-hairline bg-[#F3EDE7] px-2.5 py-2">
      <img src={`${import.meta.env.BASE_URL}thumbs/${img}.webp`} alt={alt} className="h-[104px] w-[84px] flex-none object-contain" />
      <figcaption className="flex flex-col gap-1">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-muted">Tu es ici</span>
        <span className="text-[12.5px] leading-snug text-ink-soft">{texte}</span>
      </figcaption>
    </figure>
  )
}

/** La colonne unique : fil d'Ariane, titre, chapeau, puis ce que la page y met ; les sources en pied. */
export function Rail({ fil, actif, titre, chapo, children, sources }: {
  fil: string[]; actif?: number; titre: ReactNode; chapo?: ReactNode; children?: ReactNode; sources?: ReactNode
}) {
  const ici = actif ?? fil.length - 2
  return (
    <aside data-v3="panel" data-side="left"
      className="absolute z-20 flex flex-col gap-3.5 overflow-auto rounded-[3px] border border-hairline bg-[rgba(244,242,236,0.96)] px-5 pb-4 pt-5 shadow-[0_2px_12px_rgba(21,26,26,0.08)]"
      style={{ left: 16, top: 84, width: 300, bottom: 22 }}>
      <nav aria-label="Où l’on est" className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px]">
        {fil.map((n, i) => (
          <span key={n + i} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden className="text-ink-faint">›</span>}
            <span className={i === ici ? 'border-b-2 border-accent font-semibold text-ink' : 'text-ink-muted'}>{n}</span>
          </span>
        ))}
      </nav>
      <h1 className="text-[33px] font-bold leading-[1.02] tracking-[-0.035em] text-ink">{titre}</h1>
      {chapo && <p className="text-[14.5px] leading-normal text-ink-soft">{chapo}</p>}
      {children}
      {sources && <p className="mt-auto border-t border-hairline pt-2.5 font-mono text-[10.5px] leading-relaxed text-ink-faint">{sources}</p>}
    </aside>
  )
}

/** Un bloc titré de la colonne. */
export function BlocRail({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-hairline pt-3">
      <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{titre}</div>
      {children}
    </div>
  )
}

/**
 * Le bandeau du récit. `comprendre` s'affiche en aperçu (son premier bloc) et
 * se déplie au-dessus du bandeau ; `frise` porte les titres courts ; `commandes`
 * se pose à droite de la frise ; `sous` (facultatif) se glisse sous la frise.
 */
export function BandeauRecit({ numero, phrase, comprendre, correction, frise, etape, aller, commandes, titreComprendre }: {
  numero: string; phrase: ReactNode; comprendre?: ReactNode; correction?: ReactNode
  frise: { court: string; long?: string }[]; etape: number; aller: (k: number) => void; commandes?: ReactNode; titreComprendre?: string
}) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <>
      {ouvert && (comprendre || correction) && (
        <div role="dialog" aria-label="Comprendre ce qu’on voit"
          className="absolute z-40 overflow-auto rounded-[3px] border border-hairline bg-canvas px-5 pb-4 pt-3 shadow-[0_8px_30px_rgba(21,26,26,0.16)] max-[1023px]:relative max-[1023px]:order-[5]"
          style={{ right: 16, bottom: 196, width: 440, maxHeight: 'calc(100% - 300px)' }}>
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#B8431F]">{titreComprendre ?? 'Comprendre'}</span>
            <button type="button" onClick={() => setOuvert(false)} aria-label="Fermer" className="px-2 text-[18px] leading-none text-ink-muted">×</button>
          </div>
          {comprendre}
          {correction && (
            <div className="mt-4 border-l-[3px] border-accent bg-[rgba(212,84,42,0.08)] px-3 py-2 text-[12.5px] leading-snug text-ink">
              <b className="font-semibold">Idée reçue corrigée · </b>{correction}
            </div>
          )}
        </div>
      )}
      <section data-v3="strip" aria-label="Le récit"
        className="absolute z-30 flex flex-col gap-3 rounded-[3px] border border-hairline bg-[rgba(251,250,247,0.97)] px-[22px] pb-3 pt-3.5 shadow-[0_2px_12px_rgba(21,26,26,0.08)]"
        style={{ left: 332, right: 16, bottom: 22, height: 156 }}>
        <div className="flex min-h-0 flex-1 items-start gap-5 max-[639px]:flex-col max-[639px]:gap-2">
          <span aria-hidden className="text-[46px] font-light leading-[0.9] tracking-[-0.04em] text-accent tabular-nums">{numero}</span>
          <p aria-live="polite" className={`flex-[1.4] leading-[1.35] tracking-[-0.01em] text-ink ${typeof phrase === 'string' && phrase.length > 150 ? 'text-[16px]' : 'text-[19px]'}`}>{phrase}</p>
          {(comprendre || correction) && (
            <div className="flex flex-1 flex-col gap-1 self-stretch border-l border-hairline pl-4 max-[639px]:border-l-0 max-[639px]:pl-0">
              <button type="button" onClick={() => setOuvert((x) => !x)} aria-expanded={ouvert}
                className="w-fit font-mono text-[11px] uppercase tracking-[0.1em] text-[#B8431F] hover:underline">Comprendre {ouvert ? '▴' : '▾'}{correction ? ' · idée reçue' : ''}</button>
              <div className="ck-apercu line-clamp-3 text-[12.5px] leading-[1.45] text-ink-soft">{comprendre}</div>
            </div>
          )}
        </div>
        <div className="flex items-end gap-2.5 max-[1023px]:flex-wrap">
          <ol className="flex min-w-0 flex-1 gap-2.5 max-[1023px]:basis-full max-[1023px]:overflow-x-auto max-[1023px]:pb-1">
            {frise.map((c, i) => (
              <li key={i} className="flex-1 max-[1023px]:min-w-[92px]">
                <button type="button" onClick={() => aller(i)} title={c.long} className="flex w-full flex-col gap-1.5 text-left">
                  <span className="h-1 w-full rounded-full" style={{ background: i === etape ? CORAIL : i < etape ? '#E8A58C' : 'rgba(21,26,26,0.14)' }} />
                  <span className={`truncate text-[12px] ${i === etape ? 'font-semibold text-ink' : 'text-ink-muted'}`}>
                    <span className="font-mono text-[10.5px]" style={{ color: i === etape ? '#B8431F' : '#9A9F9C' }}>{String(i + 1).padStart(2, '0')}</span> {c.court}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {commandes && <div className="ml-3 flex flex-none items-center gap-1.5 max-[1023px]:mx-auto max-[1023px]:flex-wrap max-[1023px]:justify-center">{commandes}</div>}
        </div>
      </section>
    </>
  )
}
