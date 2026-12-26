import { Component, type ReactNode } from 'react'

/**
 * Le filet de l'application : sans lui, une seule erreur (un modèle qui n'arrive
 * pas, un morceau de code d'une ancienne version) vide toute la page.
 */

const lire = () => { try { return Number(sessionStorage.getItem('ck-recharge') ?? 0) } catch { return Date.now() } }
const noter = () => { try { sessionStorage.setItem('ck-recharge', String(Date.now())); return true } catch { return false } }

/** Une nouvelle version est en ligne et l'ancienne page demande un fichier disparu : on recharge, une seule fois par minute. */
export function surveillerVersion() {
  window.addEventListener('vite:preloadError', (e) => {
    if (Date.now() - lire() < 60_000 || !noter()) return
    e.preventDefault(); window.location.reload()
  })
}

export class Secours extends Component<{ lieu: string; children: ReactNode }, { erreur: Error | null }> {
  state = { erreur: null as Error | null }
  static getDerivedStateFromError(erreur: Error) { return { erreur } }
  componentDidUpdate(avant: { lieu: string }) { if (avant.lieu !== this.props.lieu && this.state.erreur) this.setState({ erreur: null }) }
  render() {
    const { erreur } = this.state
    if (!erreur) return this.props.children
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6" role="alert">
        <div className="max-w-[460px] rounded-[3px] border border-hairline-strong bg-[#FBFAF7] px-6 py-5">
          <h1 className="text-[20px] font-bold text-ink">Cette page n’a pas pu s’afficher</h1>
          <p className="mt-2 text-[13.5px] leading-normal text-ink-soft">Un fichier n’est pas arrivé, ou une nouvelle version vient d’être mise en ligne. Recharger suffit le plus souvent.</p>
          <p className="mt-3 break-words rounded-[2px] bg-well px-3 py-2 font-mono text-[11.5px] text-ink-muted">{erreur.message}</p>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => window.location.reload()} className="rounded-[2px] border border-ink bg-ink px-3 py-[6px] text-[13px] text-canvas">Recharger la page</button>
            <a href="/" className="rounded-[2px] border border-hairline-strong px-3 py-[6px] text-[13px] text-ink">Retour à l’accueil</a>
          </div>
        </div>
      </div>
    )
  }
}
