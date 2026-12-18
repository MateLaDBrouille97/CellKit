import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Stage3D } from '@/components/Stage3D'
import { LabScene } from '@/components/LabScene'
import type { GesteEtat } from '@/components/lab/Scenes'
import { PaillassePipette } from '@/components/lab/PipetteReelle'
import { GESTES_MAINS, GesteReel } from '@/components/lab/Gestes'
import { ExempleGel, ExempleLecture } from '@/components/lab/Exemples'
import { PipetteGame } from '@/components/PipetteGame'
import { CellSim, type SimView } from '@/components/CellSim'
import { SIM_VIEWS } from '@/components/SimDecor'
import { SIMS } from '@/sim'
import type { SimModel } from '@/sim/engine'
import { V3Bar, V3Frame, V3Header, V3Panel, V3Pill, V3Strip, type StripItem, Fleche } from '@/components/V3Shell'
import { METHOD_BY_KEY } from '@/lib/methods'

/**
 * Une méthode, étape par étape.
 *
 * La scène montre le geste ; le panneau de gauche dit ce qu'on fait, ce qui
 * décide de la réussite, et ce qui rate le plus souvent. La dernière étape
 * quitte la paillasse : elle montre le tissu lui-même, coloré comme il
 * apparaîtrait sous l'objectif. C'est le seul endroit de l'application où la
 * simulation se regarde comme une préparation, pas comme un schéma.
 */
export function MethodPage() {
  const { key = '' } = useParams()
  const method = METHOD_BY_KEY[key]
  const [i, setI] = useState(0)
  const [score, setScore] = useState<number | null>(null)
  // ce que la personne est en train de faire, quand l'étape se fait à la main
  const [geste, setGeste] = useState<GesteEtat | null>(null)
  // le résultat qu'on regarde : le bon, ou l'un des ratés
  const [variante, setVariante] = useState('ok')

  // ?etape=3 ouvre directement la troisième étape : un lien peut viser un geste
  const [recherche] = useSearchParams()
  const capture = recherche.get('capture') === '1'
  useEffect(() => {
    const e = Number(recherche.get('etape') ?? 1)
    setI(Number.isFinite(e) && e >= 1 ? Math.min(e - 1, (method?.steps.length ?? 1) - 1) : 0)
    setScore(null)
  }, [key])
  useEffect(() => { setVariante('ok'); setGeste(null) }, [i])

  const step = method?.steps[Math.min(i, method.steps.length - 1)]
  const dernier = !!method && i >= method.steps.length - 1
  const resultat = step?.scene === 'resultat' ? method?.result : undefined
  // au microscope, on finit par regarder dans l'oculaire : la même préparation, amenée en fondu
  const oculaire = step?.scene === 'microscope' ? method?.result : undefined
  // le gel et la plaque : après le geste, ce qu'on lit (un exemple annoté)
  const exemple = step?.scene === 'gel' || step?.scene === 'lecteur' ? step.scene : null
  const [phase, setPhase] = useState<'geste' | 'approche' | 'vue'>('geste')
  useEffect(() => {
    setPhase('geste')
    if (!oculaire && !exemple) return
    // le gel se lit une fois la lumière baissée ; la plaque, une fois le tiroir rentré
    const debut = oculaire ? 5200 : exemple === 'gel' ? 8000 : 9000
    const a = setTimeout(() => setPhase('approche'), debut)
    const b = setTimeout(() => setPhase('vue'), debut + 2200)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [i, key, !!oculaire, exemple])

  // le tissu n'est construit que si on arrive à l'étape d'observation (ou au microscope, en avance)
  const observe = resultat ?? oculaire
  const [sim, setSim] = useState<SimModel | null>(null)
  useEffect(() => {
    if (!observe) { setSim(null); return }
    const build = SIMS[observe.sim]
    setSim(build ? build() : null)
  }, [observe?.sim, observe])

  const view: SimView | null = sim ? (sim.view ?? SIM_VIEWS[observe?.sim ?? ''] ?? null) : null

  const items: StripItem[] = useMemo(() => (method?.steps ?? []).map((s, k) => ({
    key: s.title + k,
    n: `0${k + 1}`,
    label: s.title,
    sub: s.interactive ? 'à faire soi-même' : s.scene === 'resultat' ? 'au microscope' : undefined,
    under: k === method!.steps.length - 1 ? '#2BA88A' : undefined,
    on: k === i,
    onPick: () => setI(k),
  })), [method, i])

  if (!method) {
    return (
      <V3Frame>
        <V3Header active="Méthodes" />
        <V3Panel side="left">
          <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">Méthode inconnue</h1>
          <p className="mt-2 text-[13px] text-ink-soft">
            Cette adresse ne correspond à aucune méthode. La liste est sur la page Méthodes.
          </p>
          <a href="/methodes" className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-accent">Revenir aux méthodes<Fleche taille="s" /></a>
        </V3Panel>
      </V3Frame>
    )
  }

  // la scène seule, pour les vignettes : ?capture=1
  const scene = (
      <div className="absolute inset-0">
        {resultat && sim && view ? (
          <>
            <Stage3D key={'obs-' + resultat.sim} fit={false} controls maxDistance={900}
              shadows={false} background={resultat.stain === 'if-muscle' ? '#0A0E10' : '#FBFAF7'}
              className="h-full w-full">
              <CellSim model={sim} view={view} gene={null} stain={resultat.stain} />
            </Stage3D>
            {/* le champ de l'oculaire : on regarde par un tube, pas par une fenêtre */}
            <div aria-hidden className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 50% 48%, rgba(0,0,0,0) 46%, rgba(${
                  resultat.stain === 'if-muscle' ? '0,0,0' : '28,24,18'
                },0.42) 72%, rgba(0,0,0,0.72) 100%)`,
              }} />
          </>
        ) : oculaire && step ? (
          <>
            {/* le geste, puis la caméra qui s'approche de l'oculaire (zoom et léger flou) */}
            <div className="absolute inset-0" style={{
              transformOrigin: '47% 8%',
              transform: phase === 'geste' ? 'scale(1)' : 'scale(2.6)',
              filter: phase === 'geste' ? 'none' : 'blur(3px)',
              opacity: phase === 'vue' ? 0 : 1,
              transition: 'transform 2.2s cubic-bezier(.65,0,.35,1), filter 2.2s ease, opacity .8s ease 1.6s',
            }}>
              <GesteReel key={step.scene + i} scene={step.scene} params={step.params} />
            </div>
            {/* ce qu'on voit : le champ s'ouvre comme un iris, depuis l'oculaire jusqu'au cercle de vision */}
            {sim && view && (
              <div className="absolute inset-0" style={{
                clipPath: phase === 'geste' ? 'circle(0% at 47% 8%)' : 'circle(78% at 50% 48%)',
                opacity: phase === 'geste' ? 0 : 1,
                transition: 'clip-path 1.9s cubic-bezier(.65,0,.35,1) .5s, opacity .9s ease .5s',
                pointerEvents: phase === 'vue' ? 'auto' : 'none',
              }}>
                <Stage3D key={'oc-' + oculaire.sim} fit={false} controls maxDistance={900}
                  shadows={false} background={oculaire.stain === 'if-muscle' ? '#0A0E10' : '#FBFAF7'}
                  className="h-full w-full">
                  <CellSim model={sim} view={view} gene={null} stain={oculaire.stain} />
                </Stage3D>
                <div aria-hidden className="pointer-events-none absolute inset-0"
                  style={{ background: `radial-gradient(circle at 50% 48%, rgba(0,0,0,0) 44%, rgba(0,0,0,0.55) 70%, rgba(0,0,0,0.9) 100%)` }} />
              </div>
            )}
            {phase === 'vue' && (
              <div className="pointer-events-auto absolute left-1/2 top-[86px] -translate-x-1/2 rounded-full border border-white/20 bg-black/45 px-3 py-1.5 text-[12px] text-white/90 backdrop-blur">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-white/60">Dans l’oculaire</span>
                <button onClick={() => setPhase('geste')} className="ml-3 underline decoration-white/40 underline-offset-2 hover:text-white">
                  revoir le geste
                </button>
              </div>
            )}
          </>
        ) : exemple && step ? (
          <>
            <div className="absolute inset-0" style={{
              transformOrigin: '50% 45%',
              transform: phase === 'geste' ? 'scale(1)' : 'scale(1.7)',
              filter: phase === 'geste' ? 'none' : 'blur(6px)',
              opacity: phase === 'geste' ? 1 : 0.35,
              transition: 'transform 2.2s cubic-bezier(.65,0,.35,1), filter 2.2s ease, opacity 1.6s ease .4s',
            }}>
              <GesteReel key={step.scene + i} scene={step.scene}
                params={step.variantes ? { ...step.params, variante } : step.params} />
            </div>
            <div className="pointer-events-none absolute inset-0 flex items-start justify-center pt-[84px]" style={{
              opacity: phase === 'geste' ? 0 : 1,
              transform: phase === 'geste' ? 'scale(.94) translateY(12px)' : 'none',
              transition: 'opacity 1.1s ease 1s, transform 1.4s cubic-bezier(.2,.7,.2,1) 1s',
            }}>
              <div className="pointer-events-auto w-[min(600px,46vw)] rounded-[3px] border border-hairline bg-[#FBFAF7]/95 p-4 shadow-[0_20px_60px_rgba(20,24,22,.16)] backdrop-blur">
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                    {exemple === 'gel' ? 'Ce qu’on lit sur le gel' : 'Ce que donne le lecteur'}
                  </span>
                  <button onClick={() => setPhase('geste')} className="text-[12px] text-ink-soft underline decoration-hairline underline-offset-2 hover:text-ink">
                    revoir le geste
                  </button>
                </div>
                <div className={exemple === 'gel' ? 'mt-2 aspect-[640/445]' : 'mt-2 aspect-[600/330]'}>
                  {exemple === 'gel' ? <ExempleGel variante={variante} /> : <ExempleLecture />}
                </div>
              </div>
            </div>
          </>
        ) : step && GESTES_MAINS.has(step.scene) ? (
          // les gestes de paillasse : à l'échelle réelle, avec les mains de l'opérateur
          <GesteReel key={step.scene + i} scene={step.scene}
            params={step.variantes ? { ...step.params, variante } : step.params} />
        ) : step?.scene === 'pipette' ? (
          // le pipetage a sa propre paillasse, à l'échelle réelle, vue de l'opérateur
          // tant qu'on n'a pas commencé, le geste se joue en démonstration ;
          // dès la première décision, c'est la personne qui tient la pipette
          <PaillassePipette manuel={step.interactive === 'pipette' && geste && geste.manche !== 'calibre' ? geste : null} />
        ) : (
          <Stage3D key={step?.scene ?? 'lame'} fit margin={1.3} controls background="#F6F4EE"
            className="h-full w-full">
            <LabScene scene={step?.scene ?? 'lame'} geste={geste}
              params={step?.variantes ? { ...step.params, variante } : step?.params} />
          </Stage3D>
        )}
      </div>
  )
  if (capture) return <div className="fixed inset-0 bg-[#F6F4EE]">{scene}</div>

  return (
    <V3Frame>
      {scene}

      <V3Header
        active="Méthodes"
        meta={<span className="font-mono text-[12px] text-ink-muted">{method.family}</span>}
      />

      <V3Panel side="left">
        <div className="flex items-baseline justify-between font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink-muted">
          <span className="truncate">{method.name}</span>
          <span className="flex-none">0{i + 1} / 0{method.steps.length}</span>
        </div>
        <h1 className="mt-2 text-[27px] font-bold leading-[1.08] tracking-[-0.03em] text-ink">{step!.title}</h1>
        <p className="mt-2 text-[13.5px] leading-normal text-ink-soft">{step!.text}</p>
        {step!.duree && (
          <div className="mt-2.5 inline-flex items-baseline gap-1.5 rounded-full border border-hairline px-2.5 py-1 text-[11.5px] text-ink-soft">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted">En vrai</span>
            <span className="normal-case">{step!.duree}</span>
            <span className="text-ink-muted">· animation accélérée</span>
          </div>
        )}

        {step!.cle && (
          <div className="mt-3.5 border-t border-hairline pt-3">
            <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.08em] text-success">Ce qui décide</div>
            <p className="text-[12.5px] leading-normal text-ink-soft">{step!.cle}</p>
          </div>
        )}
        {step!.piege && (
          <div className="mt-3 border-t border-hairline pt-3">
            <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.08em]" style={{ color: '#A8761F' }}>
              L’erreur fréquente
            </div>
            <p className="text-[12.5px] leading-normal text-ink-soft">{step!.piege}</p>
          </div>
        )}

        {step!.variantes && (
          <div className="mt-3.5 border-t border-hairline pt-3">
            <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
              Ce qu’on peut obtenir
            </div>
            <div className="flex flex-wrap gap-1.5">
              {step!.variantes.map((v) => (
                <button key={v.key} type="button" onClick={() => setVariante(v.key)}
                  className="rounded-[2px] px-2 py-[5px] text-[11.5px] text-ink"
                  style={{
                    border: `1px solid rgba(21,26,26,${variante === v.key ? 0.4 : 0.16})`,
                    background: variante === v.key ? 'var(--color-well)' : 'var(--color-canvas)',
                    fontWeight: variante === v.key ? 600 : 400,
                  }}>
                  {v.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[12.5px] leading-normal text-ink-soft">
              {(step!.variantes.find((v) => v.key === variante) ?? step!.variantes[0]).effet}
            </p>
          </div>
        )}

        {resultat && (
          <div className="mt-3 border-t border-hairline pt-3">
            <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Lecture</div>
            <p className="text-[12.5px] leading-normal text-ink-soft">{resultat.text}</p>
            <a href={`/tissu/${resultat.sim}`} className="mt-2 inline-block text-[12.5px] text-accent">
              Voir ce tissu sans coloration <Fleche taille="s" />
            </a>
          </div>
        )}
        {resultat && method?.photo && (
          <figure className="mt-3 border-t border-hairline pt-3">
            <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#B8431F]">Le vrai résultat</div>
            <img src={method.photo.src} alt={method.photo.legende} loading="lazy" className="w-full rounded-[2px] border border-hairline" />
            <figcaption className="mt-1.5 text-[11.5px] leading-snug text-ink-soft">
              {method.photo.legende}
              <span className="mt-1 block font-mono text-[10px] text-ink-faint">
                <a href={method.photo.lien} target="_blank" rel="noreferrer" className="underline">{method.photo.auteur}</a> · {method.photo.licence}
              </span>
            </figcaption>
          </figure>
        )}
      </V3Panel>

      <V3Panel side="right" width={352}>
        {step!.interactive === 'pipette' ? (
          <>
            <PipetteGame onDone={setScore} onEtat={(e) => setGeste(e as GesteEtat)} />
            {score !== null && (
              <p className="mt-3 border-t border-hairline pt-3 text-[11.5px] leading-normal text-ink-faint">
                Un écart de quelques pour cent sur un volume ne se voit jamais sur le tube. Il se voit sur la
                courbe, sur le témoin, sur la conclusion.
              </p>
            )}
          </>
        ) : (
          <>
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Le principe</div>
            <p className="mt-1.5 text-[13px] leading-normal text-ink-soft">{method.principe}</p>

            <div className="mt-4 border-t border-hairline pt-3.5">
              <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Ce qu’on révèle</div>
              <p className="text-[12.5px] leading-normal text-ink-soft">{method.reveals}</p>
            </div>

            <div className="mt-4 border-t border-hairline pt-3.5">
              <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Cadre</div>
              {method.cadre.map((c) => (
                <div key={c} className="mb-1.5 flex gap-2">
                  <span aria-hidden className="mt-[6px] h-[5px] w-[5px] flex-none rounded-full bg-[rgba(21,26,26,0.3)]" />
                  <span className="text-[12px] leading-snug text-ink-muted">{c}</span>
                </div>
              ))}
              <p className="mt-1.5 text-[11.5px] leading-normal text-ink-faint">
                Ces pages montrent la logique d’une méthode, pas son mode opératoire : une manipulation réelle
                se fait avec le protocole de son laboratoire et un encadrement.
              </p>
            </div>

            {method.atelier && (
              <a href={method.atelier.to}
                className="mt-3.5 block border-t border-hairline pt-3.5 text-[12.5px] text-accent">
                {method.atelier.label} <Fleche taille="s" />
              </a>
            )}

            {method.refs && (
              <div className="mt-3.5 border-t border-hairline pt-3.5">
                <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Sources</div>
                {method.refs.map((r) => (
                  <a key={r.url} href={r.url} target="_blank" rel="noreferrer"
                    className="mb-1 block text-[11.5px] leading-snug text-accent">{r.label}</a>
                ))}
              </div>
            )}
          </>
        )}
      </V3Panel>

      <V3Bar>
        <V3Pill onClick={() => setI(Math.max(0, i - 1))} on={false}><span className="inline-flex items-center gap-2"><Fleche sens="gauche" taille="s" />Précédent</span></V3Pill>
        {dernier
          ? <V3Pill tone="go" onClick={() => setI(0)}>Reprendre au début</V3Pill>
          : <V3Pill tone="go" onClick={() => setI(i + 1)}><span className="inline-flex items-center gap-2">Étape suivante<Fleche taille="s" /></span></V3Pill>}
      </V3Bar>

      <V3Strip items={items} grow min={128} />
    </V3Frame>
  )
}
