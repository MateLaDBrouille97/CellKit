import { useEffect, useRef, useState } from 'react'

/**
 * Le pipetage, fait à la main.
 *
 * On ne choisit pas une phrase : on règle la molette en glissant, on plonge le
 * cône à la profondeur qu'on veut, on maintient le piston aussi vite ou aussi
 * lentement qu'on veut. Le volume obtenu sort de ces gestes — et c'est lui, pas
 * une note, qui dit si le geste était bon.
 *
 * Le modèle est simple mais honnête : un cône sec retient un film de liquide,
 * une immersion trop profonde en ramène à l'extérieur, une immersion trop
 * superficielle aspire de l'air, un piston relâché trop vite fait une bulle, et
 * distribuer sans toucher la paroi laisse une goutte dans le cône.
 */

export type Etat = {
  calibre: 'P2' | 'P20' | 'P200' | 'P1000'
  reglage: number
  coneNeuf: boolean
  prehumide: boolean
  profondeur: number
  vitesse: number
  bulle: boolean
  contreParoi: boolean
  secondCran: boolean
  /** Le volume effectivement prélevé puis distribué, en microlitres. */
  volume: number
}

const CIBLE = 18
const PLAGES: Record<Etat['calibre'], [number, number]> = {
  P2: [0.1, 2], P20: [2, 20], P200: [20, 200], P1000: [100, 1000],
}

/** Ce que les gestes font au volume réellement délivré. */
function calcule(e: Omit<Etat, 'volume'>): { volume: number; causes: { texte: string; ecart: number }[] } {
  const causes: { texte: string; ecart: number }[] = []
  let v = e.reglage

  const [min, max] = PLAGES[e.calibre]
  if (e.reglage < min) {
    // hors plage basse : la pipette n'est plus fidèle du tout
    const faute = v * 0.09
    causes.push({ texte: `${e.reglage} µL est sous la plage de la ${e.calibre} : l’erreur de justesse explose.`, ecart: -faute })
    v -= faute
  } else if (e.reglage < min + (max - min) * 0.12) {
    const faute = v * 0.03
    causes.push({ texte: `En bas de plage, la ${e.calibre} perd en fidélité.`, ecart: -faute })
    v -= faute
  }

  if (!e.coneNeuf) causes.push({ texte: 'Cône réutilisé : le volume tient, mais l’échantillon précédent est entré dans celui-ci.', ecart: 0 })
  if (!e.prehumide) {
    const film = Math.min(0.6, e.reglage * 0.025)
    causes.push({ texte: 'Cône sec : un film reste accroché à la paroi au premier prélèvement.', ecart: -film })
    v -= film
  }
  if (e.profondeur > 6) {
    const dehors = (e.profondeur - 6) * 0.11
    causes.push({ texte: 'Cône trop enfoncé : du liquide est resté sur sa face externe et part avec le reste.', ecart: +dehors })
    v += dehors
  } else if (e.profondeur < 1.5) {
    const air = (1.5 - e.profondeur) * 1.6
    causes.push({ texte: 'Cône à peine immergé : de l’air est entré avec le liquide.', ecart: -air })
    v -= air
  }
  if (e.bulle) {
    causes.push({ texte: 'Piston relâché trop vite : une bulle s’est formée dans le cône.', ecart: -1.1 })
    v -= 1.1
  }
  if (!e.contreParoi) {
    causes.push({ texte: 'Distribué dans le vide : une goutte est restée pendue au cône.', ecart: -0.7 })
    v -= 0.7
  }
  if (!e.secondCran) {
    causes.push({ texte: 'Arrêté au premier cran : le volume mort du cône n’a pas été chassé.', ecart: -0.45 })
    v -= 0.45
  }
  return { volume: Math.max(0, v), causes }
}

/* ------------------------------------------------------------------ manches */

type Manche = 'calibre' | 'reglage' | 'cone' | 'prehumide' | 'plonge' | 'piston' | 'distribue'
const ORDRE: Manche[] = ['calibre', 'reglage', 'cone', 'prehumide', 'plonge', 'piston', 'distribue']

const TITRES: Record<Manche, string> = {
  calibre: 'Choisis la pipette',
  reglage: 'Règle le volume',
  cone: 'Monte un cône',
  prehumide: 'Avant le prélèvement',
  plonge: 'Plonge le cône',
  piston: 'Aspire',
  distribue: 'Distribue',
}

/** Une molette qu'on tourne en glissant verticalement. */
function Molette({ valeur, min, max, pas, onChange }: {
  valeur: number; min: number; max: number; pas: number; onChange: (v: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; v: number } | null>(null)

  useEffect(() => {
    const bouge = (ev: PointerEvent) => {
      if (!drag.current) return
      const dy = drag.current.y - ev.clientY
      const brut = drag.current.v + (dy / 2.2) * pas
      onChange(Math.max(min, Math.min(max, Math.round(brut / pas) * pas)))
    }
    const lache = () => { drag.current = null }
    window.addEventListener('pointermove', bouge)
    window.addEventListener('pointerup', lache)
    return () => { window.removeEventListener('pointermove', bouge); window.removeEventListener('pointerup', lache) }
  }, [min, max, pas, onChange])

  const chiffres = String(Math.round(valeur / pas) * pas).padStart(3, '0').slice(-3)
  return (
    <div ref={ref}
      onPointerDown={(e) => { drag.current = { y: e.clientY, v: valeur }; e.currentTarget.setPointerCapture(e.pointerId) }}
      className="mt-2 flex cursor-ns-resize select-none items-stretch gap-1 rounded-[3px] border border-hairline-strong bg-well p-1.5"
      title="Glisse vers le haut ou vers le bas">
      {chiffres.split('').map((c, i) => (
        <div key={i} className="flex-1 rounded-[2px] bg-canvas py-2 text-center font-mono text-[22px] font-bold text-ink">
          {c}
        </div>
      ))}
      <div className="flex flex-col justify-center pl-1 pr-0.5 text-[10px] leading-tight text-ink-faint">
        <span>▲</span><span>▼</span>
      </div>
    </div>
  )
}

/** Une réglette de profondeur : la surface du liquide est le zéro. */
function Profondeur({ valeur, onChange }: { valeur: number; onChange: (v: number) => void }) {
  return (
    <div className="mt-2">
      <input type="range" min={0} max={12} step={0.5} value={valeur}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--color-success)]" />
      <div className="mt-1 flex justify-between font-mono text-[10.5px] text-ink-faint">
        <span>surface</span><span>{valeur} mm</span><span>fond du tube</span>
      </div>
    </div>
  )
}

/** Le piston : on maintient, et la vitesse de relâchement est mesurée. */
function Piston({ onFini }: { onFini: (vitesse: number) => void }) {
  const [enfonce, setEnfonce] = useState(false)
  const [niveau, setNiveau] = useState(0)
  const depart = useRef(0)

  useEffect(() => {
    if (!enfonce) return
    const id = setInterval(() => setNiveau((n) => Math.min(1, n + 0.045)), 30)
    return () => clearInterval(id)
  }, [enfonce])

  const relache = () => {
    if (!enfonce) return
    const duree = (performance.now() - depart.current) / 1000
    setEnfonce(false)
    // le liquide monte pendant qu'on relâche : trop vite, il cavite
    onFini(niveau / Math.max(0.2, duree))
    setNiveau(0)
  }

  return (
    <div className="mt-2">
      <button type="button"
        onPointerDown={() => { depart.current = performance.now(); setEnfonce(true) }}
        onPointerUp={relache} onPointerLeave={relache}
        className="w-full rounded-[3px] border border-hairline-strong px-3 py-3 text-[13px] font-medium text-ink"
        style={{ background: enfonce ? 'var(--color-well)' : 'var(--color-canvas)' }}>
        {enfonce ? 'Relâche doucement…' : 'Maintiens pour aspirer'}
      </button>
      <div className="mt-1.5 h-[5px] overflow-hidden rounded-full bg-[rgba(21,26,26,0.1)]">
        <div className="h-full bg-[var(--color-success)] transition-[width] duration-75"
          style={{ width: `${niveau * 100}%` }} />
      </div>
      <p className="mt-1 text-[11.5px] leading-snug text-ink-faint">
        Le liquide monte tant que tu maintiens. Relâche lentement : d’un coup, il cavite et fait une bulle.
      </p>
    </div>
  )
}

/* -------------------------------------------------------------------- le jeu */

export function PipetteGame({ onDone, onEtat }: {
  onDone?: (ecart: number) => void
  /** L'état du geste, pour que la scène 3D le reflète en direct. */
  onEtat?: (e: Partial<Etat> & { manche: Manche }) => void
}) {
  const [i, setI] = useState(0)
  const [e, setE] = useState<Omit<Etat, 'volume'>>({
    calibre: 'P20', reglage: 18, coneNeuf: true, prehumide: true,
    profondeur: 3, vitesse: 1, bulle: false, contreParoi: true, secondCran: true,
  })
  const manche = ORDRE[Math.min(i, ORDRE.length - 1)]
  const fini = i >= ORDRE.length

  useEffect(() => { onEtat?.({ ...e, manche }) }, [e, manche, onEtat])

  const suivant = () => setI(i + 1)
  const maj = (p: Partial<typeof e>) => setE({ ...e, ...p })

  const { volume, causes } = calcule(e)
  const ecart = volume - CIBLE

  useEffect(() => { if (fini) onDone?.(ecart) }, [fini, ecart, onDone])

  if (fini) {
    const pct = (Math.abs(ecart) / CIBLE) * 100
    const juste = pct < 2
    return (
      <div>
        <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Volume délivré</div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-[32px] font-semibold leading-none text-ink">{volume.toFixed(2)}</span>
          <span className="text-[13px] text-ink-muted">µL sur {CIBLE} demandés</span>
        </div>
        <div className="mt-1 font-mono text-[12px]"
          style={{ color: juste ? 'var(--color-success)' : pct < 6 ? '#A8761F' : '#C8272D' }}>
          {ecart >= 0 ? '+' : '−'}{Math.abs(ecart).toFixed(2)} µL · {pct.toFixed(1)} %
        </div>

        <p className="mt-2.5 text-[12.5px] leading-normal text-ink-soft">
          {juste
            ? 'Rien à reprendre. Le volume délivré est celui affiché : c’est tout ce qu’on demande à un pipetage.'
            : pct < 6
              ? 'Un écart de quelques pour cent. Sur un tube, invisible. Sur une gamme ou un témoin, il décide du résultat.'
              : 'L’écart est trop grand pour une mesure. Et rien, sur la paillasse, ne l’aurait signalé.'}
        </p>

        {causes.length > 0 && (
          <div className="mt-3 border-t border-hairline pt-3">
            <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">D’où vient l’écart</div>
            {causes.map((c) => (
              <div key={c.texte} className="mb-1.5 flex gap-2">
                <span className="mt-[1px] flex-none font-mono text-[11px]"
                  style={{ color: c.ecart === 0 ? '#A8761F' : c.ecart < 0 ? '#C8272D' : '#1F6FB2', minWidth: 42 }}>
                  {c.ecart === 0 ? '—' : `${c.ecart > 0 ? '+' : '−'}${Math.abs(c.ecart).toFixed(2)}`}
                </span>
                <span className="text-[12px] leading-snug text-ink-soft">{c.texte}</span>
              </div>
            ))}
          </div>
        )}
        <button type="button" onClick={() => { setI(0); setE({ ...e, bulle: false }) }}
          className="mt-3 rounded-[2px] border border-hairline-strong px-3 py-1.5 text-[12.5px] text-ink">
          Refaire le geste
        </button>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-baseline justify-between font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
        <span>Pipetage · {CIBLE} <span className="normal-case">µL</span></span>
        <span>{i + 1} / {ORDRE.length}</span>
      </div>
      <h3 className="mt-2 text-[16.5px] font-semibold leading-snug tracking-[-0.01em] text-ink">{TITRES[manche]}</h3>

      {manche === 'calibre' && (
        <>
          <p className="mt-1 text-[12px] leading-normal text-ink-muted">
            Chaque pipette n’est fidèle que sur sa plage, et le moins en bas de celle-ci.
          </p>
          <div className="mt-2 flex flex-col gap-1.5">
            {(Object.keys(PLAGES) as Etat['calibre'][]).map((c) => (
              <button key={c} type="button" onClick={() => { maj({ calibre: c }); suivant() }}
                className="rounded-[2px] border border-hairline-strong px-2.5 py-2 text-left text-[12.5px] text-ink hover:bg-well">
                <span className="font-medium">{c}</span>
                <span className="ml-2 font-mono text-[11.5px] text-ink-muted">
                  {PLAGES[c][0]} – {PLAGES[c][1]} µL
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {manche === 'reglage' && (
        <>
          <p className="mt-1 text-[12px] leading-normal text-ink-muted">
            Glisse sur la molette jusqu’à {CIBLE} µL. Elle est graduée au dixième sur la {e.calibre}.
          </p>
          <Molette valeur={e.reglage} min={0} max={PLAGES[e.calibre][1]} pas={1}
            onChange={(v) => maj({ reglage: v })} />
          <button type="button" onClick={suivant}
            className="mt-2.5 rounded-[2px] border border-success bg-success px-3.5 py-1.5 text-[12.5px] font-medium text-canvas">
            Volume réglé
          </button>
        </>
      )}

      {manche === 'cone' && (
        <div className="mt-2 flex flex-col gap-1.5">
          {[
            { l: 'Un cône neuf, à filtre', v: true },
            { l: 'Un cône neuf, sans filtre', v: true },
            { l: 'Le cône précédent', v: false },
          ].map((o) => (
            <button key={o.l} type="button" onClick={() => { maj({ coneNeuf: o.v }); suivant() }}
              className="rounded-[2px] border border-hairline-strong px-2.5 py-2 text-left text-[12.5px] text-ink hover:bg-well">
              {o.l}
            </button>
          ))}
        </div>
      )}

      {manche === 'prehumide' && (
        <div className="mt-2 flex flex-col gap-1.5">
          {[
            { l: 'Aspirer et rejeter une fois, pour humidifier le cône', v: true },
            { l: 'Prélever directement', v: false },
          ].map((o) => (
            <button key={o.l} type="button" onClick={() => { maj({ prehumide: o.v }); suivant() }}
              className="rounded-[2px] border border-hairline-strong px-2.5 py-2 text-left text-[12.5px] text-ink hover:bg-well">
              {o.l}
            </button>
          ))}
        </div>
      )}

      {manche === 'plonge' && (
        <>
          <p className="mt-1 text-[12px] leading-normal text-ink-muted">
            Choisis la profondeur d’immersion sous la surface.
          </p>
          <Profondeur valeur={e.profondeur} onChange={(v) => maj({ profondeur: v })} />
          <button type="button" onClick={suivant}
            className="mt-2.5 rounded-[2px] border border-success bg-success px-3.5 py-1.5 text-[12.5px] font-medium text-canvas">
            Cône en place
          </button>
        </>
      )}

      {manche === 'piston' && (
        <Piston onFini={(vitesse) => { maj({ vitesse, bulle: vitesse > 2.2 }); suivant() }} />
      )}

      {manche === 'distribue' && (
        <div className="mt-2 flex flex-col gap-1.5">
          {[
            { l: 'Contre la paroi, puis second cran', paroi: true, cran: true },
            { l: 'Contre la paroi, premier cran seulement', paroi: true, cran: false },
            { l: 'Au milieu du tube, second cran', paroi: false, cran: true },
          ].map((o) => (
            <button key={o.l} type="button"
              onClick={() => { maj({ contreParoi: o.paroi, secondCran: o.cran }); suivant() }}
              className="rounded-[2px] border border-hairline-strong px-2.5 py-2 text-left text-[12.5px] text-ink hover:bg-well">
              {o.l}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 border-t border-hairline pt-2.5 font-mono text-[11px] text-ink-faint">
        {e.calibre} · {e.reglage} µL · {e.profondeur} mm{e.bulle ? ' · bulle' : ''}
      </div>
    </div>
  )
}
