import { useEffect, useState } from 'react'
import { V3Legende, V3Vitesse, Fleche } from '@/components/V3Shell'
import { DUREES, facteurVitesse, useVitesse } from '@/lib/vitesse'

/**
 * Le récit d'une scène : une étape à la fois, à son rythme ou à la main.
 * -1 : la vue d'ensemble (toutes les pastilles, rien d'éteint).
 */
export function useRecit(n: number, cle: string, pasImpose?: number) {
  // le temps de lire chaque étape : 11 s en vitesse normale, réglable (lente / rapide)
  const vitesse = useVitesse()
  const pas = pasImpose ?? DUREES.recit * 1000 * facteurVitesse(vitesse)
  const [etape, setEtape] = useState(-1)
  const [raconte, setRaconte] = useState(false)
  useEffect(() => { setEtape(-1); setRaconte(false) }, [cle])
  useEffect(() => {
    if (!raconte) return
    const id = window.setTimeout(() => {
      if (etape >= n - 1) { setRaconte(false); return }
      setEtape((e) => e + 1)
    }, etape < 0 ? 300 : pas)
    return () => window.clearTimeout(id)
  }, [raconte, etape, n, pas])
  return {
    etape, raconte,
    choisir: (i: number) => { setRaconte(false); setEtape(i) },
    lancer: () => { if (etape >= n - 1) setEtape(-1); setRaconte(true) },
    arreter: () => setRaconte(false),
    ensemble: () => { setRaconte(false); setEtape(-1) },
  }
}

const BTN = 'pointer-events-auto rounded-[2px] border px-2.5 py-[5px] text-[12px] leading-none'

export function RecitLegende({ titre, etapes, recit, entete = 'Le parcours', courante = -1, prefixe }: {
  titre: string
  etapes: { label: string; texte: string }[]
  recit: ReturnType<typeof useRecit>
  entete?: string
  /** Sans étape choisie, celle que la scène montre d'elle-même (l'ovaire, au jour du cycle). */
  courante?: number
  prefixe?: string
}) {
  const { etape, raconte } = recit
  const n = etapes.length
  const e = etape >= 0 ? etapes[etape] : null
  if (!e && courante >= 0) {
    const c = etapes[courante]
    return (
      <V3Legende couleur="#1E6B57" tete={`${prefixe ? prefixe + ' · ' : ''}étape ${courante + 1} / ${n} · ${c.label}`}
        actions={(
          <>
            <button type="button" className={`${BTN} border-ink bg-ink text-canvas`} onClick={recit.lancer}>Raconter depuis le début ▸</button>
            <span className="mx-0.5 h-4 w-px bg-hairline-strong" />
            {etapes.map((x, i) => (
              <button key={i} type="button" title={x.label} onClick={() => recit.choisir(i)} className={`${BTN} min-w-[26px] font-mono`}
                style={{ borderColor: i === courante ? '#1E6B57' : 'rgba(21,26,26,0.2)', background: i === courante ? '#1E6B57' : 'var(--color-canvas)', color: i === courante ? '#FBFAF7' : '#B4472F' }}>
                {i + 1}
              </button>
            ))}
          </>
        )}>
        {c.texte}
      </V3Legende>
    )
  }
  return (
    <V3Legende
      couleur={e ? '#B4472F' : '#1E6B57'}
      tete={e ? `${entete} · étape ${etape + 1} / ${n} · ${e.label}` : `${entete} · ${n} étapes`}
      actions={(
        <>
          {e && (
            <button type="button" className={`${BTN} border-hairline-strong bg-canvas text-ink`} disabled={etape <= 0}
              onClick={() => recit.choisir(Math.max(0, etape - 1))} aria-label="Étape précédente"><Fleche sens="gauche" /></button>
          )}
          <button type="button" className={`${BTN} border-ink bg-ink text-canvas`}
            onClick={() => (raconte ? recit.arreter() : recit.lancer())}>
            {raconte ? 'Pause' : e ? 'Continuer' : 'Raconter ▸'}
          </button>
          {e && (
            <button type="button" className={`${BTN} border-hairline-strong bg-canvas text-ink`} disabled={etape >= n - 1}
              onClick={() => recit.choisir(Math.min(n - 1, etape + 1))} aria-label="Étape suivante"><Fleche /></button>
          )}
          <span className="mx-0.5 h-4 w-px bg-hairline-strong" />
          {etapes.map((x, i) => (
            <button key={i} type="button" title={x.label} onClick={() => recit.choisir(i)}
              className={`${BTN} min-w-[26px] font-mono`}
              style={{ borderColor: i === etape ? '#B4472F' : 'rgba(21,26,26,0.2)', background: i === etape ? '#B4472F' : 'var(--color-canvas)', color: i === etape ? '#FBFAF7' : '#B4472F' }}>
              {i + 1}
            </button>
          ))}
          {e && (
            <button type="button" className={`${BTN} border-hairline-strong bg-canvas text-ink-muted`} onClick={recit.ensemble}>Tout voir</button>
          )}
          <V3Vitesse />
        </>
      )}>
      {e ? e.texte : titre}
    </V3Legende>
  )
}
