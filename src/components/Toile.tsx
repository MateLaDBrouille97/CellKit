import { Component, useCallback, useState, type ReactNode } from 'react'
import { Canvas, type CanvasProps, type RootState } from '@react-three/fiber'

/**
 * Le canevas de toutes les scènes 3D. Si le navigateur refuse la 3D, ou la
 * perd en route (plantage de la carte graphique), seul ce cadre est touché :
 * il dit quoi faire, et le texte de la page reste lisible.
 */

let ouverte = false
/** Le navigateur sait-il ouvrir une scène 3D ? Un échec n'est pas retenu : « Réessayer » refait l'essai. */
function troisD() {
  if (ouverte) return true
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return (ouverte = true)
  } catch { return false }
}

class Garde extends Component<{ repli: ReactNode; children: ReactNode }, { refus: boolean; autre: Error | null }> {
  state = { refus: false, autre: null as Error | null }
  static getDerivedStateFromError(e: Error) { return /webgl/i.test(e?.message ?? '') ? { refus: true } : { autre: e } }
  render() {
    // une autre erreur (un modèle absent) remonte au filet de l'application
    if (this.state.autre) throw this.state.autre
    return this.state.refus ? this.props.repli : this.props.children
  }
}

function SansTroisD({ relancer }: { relancer: () => void }) {
  return (
    <div className="flex h-full min-h-[180px] w-full items-center justify-center overflow-auto p-4" role="alert">
      <div className="max-w-[380px] rounded-[3px] border border-hairline-strong bg-[#FBFAF7] px-4 py-3 text-ink">
        <b className="text-[14px]">La 3D est coupée dans ce navigateur</b>
        <p className="mt-1.5 text-[12.5px] leading-snug text-ink-soft">Le reste de la page fonctionne. Pour la remettre en marche :</p>
        <ol className="mt-1.5 list-decimal pl-4 text-[12.5px] leading-snug text-ink-soft">
          <li>Ferme toutes les fenêtres du navigateur, puis rouvre-le.</li>
          <li>Dans ses réglages, active l’accélération matérielle (ou graphique).</li>
        </ol>
        <button type="button" onClick={relancer} className="mt-2.5 rounded-[2px] border border-ink bg-ink px-3 py-[5px] text-[12px] text-canvas">Réessayer</button>
      </div>
    </div>
  )
}

export function Toile({ onCreated, ...props }: CanvasProps) {
  const [essai, setEssai] = useState(0)
  const [perdue, setPerdue] = useState(false)
  const cree = useCallback((s: RootState) => {
    const c = s.gl.domElement
    // en quittant la page, le canevas rend son contexte exprès : il n'est alors plus à l'écran
    c.addEventListener('webglcontextlost', () => { if (c.isConnected) setPerdue(true) })
    onCreated?.(s)
  }, [onCreated])
  const relancer = () => { ouverte = false; setPerdue(false); setEssai((n) => n + 1) }
  const repli = <SansTroisD relancer={relancer} />
  if (perdue || !troisD()) return repli
  return <Garde key={essai} repli={repli}><Canvas onCreated={cree} {...props} /></Garde>
}
