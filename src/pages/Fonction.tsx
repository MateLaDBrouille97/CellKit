import { Illustre } from '@/components/d2/Illustre'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Go, V3Frame, V3Header, V3Vitesse } from '@/components/V3Shell'
import { useRetiens } from '@/lib/chemin'
import { organOf, route, tissueOf } from '@/lib/descent'
import { FONCTIONS, FONCTIONS_DE_ORGANE } from '@/lib/fonctions'
import { RECIT } from '@/lib/recit'
import { BandeauRecit, BlocRail, Fond, Rail, Repere, Scene } from '@/components/Gabarit'

/** Les pages dont la scène gère sa propre mise en page (3D, encarts) : pas de calque d'illustration autour. */
const PLEIN_CADRE = new Set(['battement', 'echanges', 'fecondation', 'asexuee', 'absorption', 'hyphe', 'mycorhize', 'jonction', 'glande', 'sang', 'thymus', 'stomates', 'seves', 'replication', 'transcription', 'traduction', 'gene', 'golgi', 'bacterie', 'lobule', 'transit', 'nephron', 'villosite', 'artere', 'estomac'])
import { facteurVitesse, useVitesse } from '@/lib/vitesse'


/** Le temps de l'animation, en secondes, à la vitesse choisie. */
function useHorloge(joue: boolean) {
  const vitesse = useVitesse()
  const [t, setT] = useState(0)
  const dernier = useRef<number | null>(null)
  useEffect(() => {
    if (!joue) { dernier.current = null; return }
    let id = 0
    const pas = (now: number) => {
      // l'écart se calcule ici, pas dans la fonction de mise à jour : React l'appelle plus tard,
      // quand « dernier » a déjà avancé, et l'horloge reculait sur les scènes lourdes
      if (dernier.current !== null) {
        const dt = Math.max(0, now - dernier.current) / 1000 / facteurVitesse(vitesse)
        setT((x) => x + dt)
      }
      dernier.current = now
      id = requestAnimationFrame(pas)
    }
    id = requestAnimationFrame(pas)
    return () => { cancelAnimationFrame(id); dernier.current = null }
  }, [joue, vitesse])
  return [t, setT] as const
}

/**
 * Un organe en action (niveau 4 de la lecture) : la scène animée, les étapes
 * cliquables, et ce que l'on voit expliqué à droite, avec ses sources.
 */
export function Fonction() {
  const { key = '' } = useParams()
  const f = FONCTIONS[key]
  const organe = f ? organOf(f.organe) : undefined
  useRetiens(f ? { organe: f.organe, ...(f.tissu ? { tissu: f.tissu } : {}) } : {})
  const [joue, setJoue] = useState(true)
  const [t, setT] = useHorloge(joue)
  const [option, setOption] = useState(-1)
  // ?etape=2 : on arrive directement à une étape (depuis la carte d'un organite, par exemple)
  const [params] = useSearchParams()
  const etapeDemandee = Number(params.get('etape')) || 0
  // ?option=2 : on arrive avec une option choisie (la 2e du panneau de gauche)
  const optionDemandee = Number(params.get('option')) || 0
  useEffect(() => {
    setT(etapeDemandee > 0 ? (etapeDemandee - 1) * (FONCTIONS[key]?.duree ?? 2.4) + 0.001 : 0)
    setOption(optionDemandee > 0 ? optionDemandee - 1 : -1)
  }, [key, setT, etapeDemandee, optionDemandee])
  if (!f || !organe) return <Navigate to="/" replace />

  const n = f.etapes.length
  const duree = f.duree ?? 2.4
  const etape = Math.floor(t / duree) % n
  const p = (t % duree) / duree
  const aller = (k: number) => setT(((k + n) % n) * duree + 0.001)
  const tissu = f.tissu ? tissueOf(f.tissu) : undefined
  const freres = (FONCTIONS_DE_ORGANE[f.organe] ?? []).filter((k) => k !== f.key)
  const Vue = f.Vue

  const recit = RECIT[f.key]
  const courts = recit?.courts ?? f.etapes.map((_, i) => `Étape ${i + 1}`)
  const plein = PLEIN_CADRE.has(f.key)
  return (
    <V3Frame>
      <Fond />
      <Scene libre={plein}>
        {plein ? <Vue etape={etape} p={p} t={t} option={option} /> : <Illustre><Vue etape={etape} p={p} t={t} option={option} /></Illustre>}
      </Scene>

      <V3Header active={f.fil.startsWith('Molécule') ? 'Molécule' : f.fil.split(' · ').length > 2 && f.fil.endsWith('cellule') ? 'Cellule' : 'Tissu'}
        meta={<span className="font-mono text-[12px] text-ink-muted">{f.echelle}</span>} />

      <Rail fil={recit?.fil ?? f.fil.split(' · ')} titre={f.titre} chapo={f.chapo}
        sources={f.sources.map((s, i) => <span key={s.url}>{i > 0 ? ' · ' : ''}<a href={s.url} target="_blank" rel="noreferrer" className="underline">{s.label}</a></span>)}>
        {recit && <Repere img={`repere_${f.key}`} alt={`Repère : ${organe.name}`} texte={recit.repere} />}
        <div className="flex flex-wrap items-center gap-2">
          <Go to={tissu ? route.tissu(tissu.key) : route.organe(organe.key)} dir="up" label={tissu ? tissu.name : organe.name}
            className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">Remonter</Go>
          {f.suite && (
            <Go to={f.suite.to} dir="down" label={f.suite.label} className="rounded-[2px] border border-ink bg-ink px-4 py-[9px] text-[13.5px] font-medium text-canvas">{f.suite.label}</Go>
          )}
        </div>
        {f.options && (
          <BlocRail titre={f.options.titre}>
            <div className="flex flex-wrap gap-1.5">
              {f.options.choix.map((c, i) => (
                <button key={c} type="button" onClick={() => setOption(option === i ? -1 : i)}
                  className={`flex-1 whitespace-nowrap rounded-[2px] border px-2 py-[6px] text-[12.5px] ${option === i ? 'border-ink bg-ink text-canvas' : 'border-hairline-strong text-ink'}`}>{c}</button>
              ))}
            </div>
            {option >= 0 && <p className="text-[12px] leading-snug text-ink-soft">{f.options.textes[option]}</p>}
          </BlocRail>
        )}
        {freres.length > 0 && (
          <BlocRail titre="Voir aussi">
            {freres.map((k) => <Go key={k} to={`/fonction/${k}`} dir="down" label={FONCTIONS[k].titre} className="text-[13px] text-accent underline">{FONCTIONS[k].titre}</Go>)}
          </BlocRail>
        )}
      </Rail>

      <BandeauRecit key={f.key} numero={String(etape + 1).padStart(2, '0')} phrase={f.etapes[etape]}
        titreComprendre={`Comprendre · étape ${etape + 1}`} comprendre={f.droite(etape, option)} correction={f.correction}
        frise={courts.map((c, i) => ({ court: c, long: f.etapes[i] }))} etape={etape} aller={aller}
        commandes={<>
          <button type="button" aria-label="Étape précédente" onClick={() => aller(etape - 1)} className="rounded-[2px] border border-hairline-strong px-2 py-[5px] text-[12px]">←</button>
          <button type="button" onClick={() => setJoue((x) => !x)} className="rounded-[2px] border border-ink bg-ink px-3 py-[5px] text-[12px] text-canvas">{joue ? 'Pause' : 'Lancer'}</button>
          <button type="button" aria-label="Étape suivante" onClick={() => aller(etape + 1)} className="rounded-[2px] border border-hairline-strong px-2 py-[5px] text-[12px]">→</button>
          <V3Vitesse />
        </>} />
    </V3Frame>
  )
}
