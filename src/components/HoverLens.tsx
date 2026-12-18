import { SansEtiquettes } from '@/components/cortex/Cortex3D'
import { useEffect, useRef, type ReactNode } from 'react'
import { Stage3D } from '@/components/Stage3D'

/**
 * La loupe : ce qu'il y a un cran plus bas que l'élément survolé.
 *
 * Elle suit le curseur sans re-rendre la page (on la déplace à la main), et
 * son canevas reste monté d'un survol à l'autre : on change seulement ce qu'il
 * montre, sans rouvrir un contexte WebGL à chaque fois.
 */
export interface LensContent {
  key: string
  title: string
  sub?: string
  hint?: string
  /** Scène 3D du niveau suivant. Absente : la loupe le dit. */
  scene?: ReactNode
  /** À défaut de scène, une image du niveau suivant. */
  img?: string
  /** Recadrer la caméra sur la scène (tissus, cellules). */
  fit?: boolean
  /** Couper les étiquettes de la scène : trop petites dans la loupe. */
  sansNoms?: boolean
}

export function HoverLens({ content }: { content: LensContent | null }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const el = ref.current
      if (!el) return
      const w = window.innerWidth, h = window.innerHeight
      const left = e.clientX + 280 > w ? e.clientX - 276 : e.clientX + 34
      const top = Math.min(Math.max(e.clientY - 130, 80), h - 400)
      el.style.transform = `translate(${left}px, ${top}px)`
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])

  return (
    <div ref={ref} className="pointer-events-none fixed left-0 top-0 z-[60]"
      style={{ visibility: content ? 'visible' : 'hidden', willChange: 'transform' }}>
      <div className="relative h-[236px] w-[236px] overflow-hidden rounded-full"
        style={{
          border: '2px solid #D4542A',
          boxShadow: '0 6px 24px rgba(21,26,26,0.22), inset 0 0 0 6px rgba(251,250,247,0.9)',
          background: '#FBFAF7',
          transform: content ? 'scale(1)' : 'scale(0.6)',
          transition: 'transform 180ms ease',
        }}>
        <Stage3D key={content?.fit ? 'fit' : 'free'} fit={!!content?.fit} controls={false} shadows={false} background="#FBFAF7" className="h-full w-full">
          <SansEtiquettes.Provider value={!!content?.sansNoms}>{content?.scene ?? null}</SansEtiquettes.Provider>
        </Stage3D>
        {content && !content.scene && content.img && (
          <img src={content.img} alt="" className="absolute inset-0 h-full w-full object-contain p-6" />
        )}
        {content && !content.scene && !content.img && (
          <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-[12px] text-ink-muted">
            Pas encore de pièce 3D à ce niveau.
          </div>
        )}
      </div>
      {content && (
        <div className="mx-auto mt-2.5 w-[236px] rounded-[2px] border border-hairline bg-[rgba(244,242,236,0.97)] px-3 py-2 text-center shadow-[0_2px_10px_rgba(21,26,26,0.08)]">
          <div className="text-[14.5px] font-semibold text-ink">{content.title}</div>
          {content.sub && <div className="font-mono text-[11px] text-ink-muted">{content.sub}</div>}
          {content.hint && <div className="mt-1 text-[11.5px] text-accent">{content.hint}</div>}
        </div>
      )}
    </div>
  )
}
