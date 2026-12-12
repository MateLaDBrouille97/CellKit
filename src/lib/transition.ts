import { create } from 'zustand'
import { useNavigate } from 'react-router-dom'

/**
 * Passer d'un niveau à l'autre, en mouvement.
 *
 * Descendre, c'est plonger : un disque part du point cliqué et couvre la
 * page, on change de niveau dessous, puis la nouvelle scène arrive en
 * grossissant. Remonter, c'est l'inverse : la scène arrive en rétrécissant,
 * comme si l'on reculait. Le bandeau annonce où l'on va et à quelle échelle.
 */

export type Dir = 'down' | 'up' | 'side'

interface TransitionState {
  phase: 'idle' | 'cover' | 'reveal'
  dir: Dir
  x: number
  y: number
  label: string
  scale: string
  seq: number
  start: (p: { dir: Dir; x: number; y: number; label: string; scale: string }) => void
  set: (phase: TransitionState['phase']) => void
}

export const useTransition = create<TransitionState>((set) => ({
  phase: 'idle', dir: 'down', x: 0, y: 0, label: '', scale: '', seq: 0,
  start: (p) => set((s) => ({ ...p, phase: 'cover', seq: s.seq + 1 })),
  set: (phase) => set({ phase }),
}))

export const COVER_MS = 520
export const REVEAL_MS = 760

export interface GoOptions {
  dir: Dir
  label?: string
  scale?: string
  /** Point de départ du disque, en coordonnées d'écran. */
  x?: number
  y?: number
  /** Le geste choisi met plus de temps : l'organisme s'avance d'abord. */
  delay?: number
}

export function useGo() {
  const navigate = useNavigate()
  const start = useTransition((s) => s.start)
  const setPhase = useTransition((s) => s.set)
  return (to: string, o: GoOptions) => {
    const reduce = typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) { navigate(to); return }
    const run = () => {
      start({
        dir: o.dir, label: o.label ?? '', scale: o.scale ?? '',
        x: o.x ?? window.innerWidth / 2, y: o.y ?? window.innerHeight / 2,
      })
      window.setTimeout(() => {
        navigate(to)
        // on ne lève le voile qu'une fois la nouvelle page posée (deux images, et le temps qu'une scène 3D
        // se monte) : sinon le fondu se joue pendant le chargement et saccade
        const lever = () => {
          setPhase('reveal')
          window.setTimeout(() => setPhase('idle'), REVEAL_MS)
        }
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback
          if (ric) ric(lever, { timeout: 280 }); else window.setTimeout(lever, 120)
        }))
      }, COVER_MS)
    }
    if (o.delay) window.setTimeout(run, o.delay)
    else run()
  }
}
