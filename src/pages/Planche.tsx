import { useRetiens } from '@/lib/chemin'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ATELIERS_DE_LA_PLANCHE } from '@/lib/ateliers'
import { Go, useCompact, V3Frame, V3Header, V3Legende, V3Panel, V3Strip, V3Suite, V3Vitesse } from '@/components/V3Shell'
import { DUREES, facteurVitesse, useVitesse } from '@/lib/vitesse'
import { Titres } from '@/components/Parcours3D'
import { Stage3D } from '@/components/Stage3D'
import { Cycle3D, COULEURS, HORMONES, epaisseurEndometre } from '@/components/repro/Cycle3D'
import { CortexOvarien } from '@/components/repro/Ovaire3D'
import { Endometre3D } from '@/components/repro/Endometre3D'
import { SceneSexe, expressionSexe } from '@/components/repro/Scenes'
import { TubeSeminifere } from '@/components/repro/Masculin3D'
import { SceneBiofilm, SceneBourgeonnement, SceneConjugaison, SceneDivisionBacterie, SceneMycelium, SceneSporesChampignon } from '@/components/repro/PlanchesMicrobes'
import { SceneDoubleFecondationPistil, ScenePollenAnthere, SceneFruit, SceneSacOvule, SceneSexualite } from '@/components/repro/PlanchesVegetales'
import { SceneDivisionsVivante, SceneFecondationVivante } from '@/components/repro/Vivant'
import { FEUILLETS, ORGANES, SceneDifferenciation, type Feuillet } from '@/components/repro/Differenciation'
import { CorpsDoliprane, CorpsVaccin, LEGENDE_DOLIPRANE, LEGENDE_VACCIN, SceneDoliprane, SceneVaccin } from '@/components/trajets/Trajets'
import { SceneImplantation, SceneOvocytes, reserve } from '@/components/repro/Scenes2'
import { useGo } from '@/lib/transition'
import { organOf, route } from '@/lib/descent'
import { REPRODUCTION, plancheOf, planchesOf } from '@/lib/planches'

/**
 * Une planche « reproduction » : l'organe en 3D, ce qui se passe dans la
 * cellule, les gènes. On y arrive depuis l'organe (Gonades → appareil
 * féminin ou masculin, ou Fleur).
 */
export function Planche() {
  const { id } = useParams()
  const go = useGo()
  const p = plancheOf(id) ?? REPRODUCTION[0]
  useRetiens({ organe: p.organe, ...(p.appareil && p.appareil !== 'les deux' ? { appareil: p.appareil } : {}) })
  const organe = organOf(p.organe)
  const appareil = p.appareil === 'masculin' ? 'masculin' : p.appareil === 'feminin' ? 'feminin' : undefined
  const freres = planchesOf(p.organe, appareil)
  const retour = route.organe(p.organe) + (appareil ? `?appareil=${appareil}` : '')

  // le jour du cycle : piloté par le curseur, lu à chaque image par la scène
  const [jour, setJour] = useState(14)
  const jourRef = useRef(14)
  const [lecture, setLecture] = useState(false)
  // ?foyers=1 : le cycle avec les foyers d'endométriose (lien depuis la page de la pathologie)
  const [params] = useSearchParams()
  const [foyers, setFoyers] = useState(p.id === 'endometriose' || params.get('foyers') === '1')
  useEffect(() => { jourRef.current = jour }, [jour])
  useEffect(() => { setFoyers(p.id === 'endometriose' || params.get('foyers') === '1') }, [p.id, params])
  const vitesse = useVitesse()
  useEffect(() => {
    if (!lecture) return
    // un cycle de 28 jours en 28 s en vitesse normale (un jour par seconde)
    const t = setInterval(() => setJour((j) => (j >= 28 ? 1 : +(j + 0.25).toFixed(2))), 250 * DUREES.cycle / 28 * facteurVitesse(vitesse))
    return () => clearInterval(t)
  }, [lecture, vitesse])
  const cycle = p.id === 'cycle' || p.id === 'endometriose'
  // les autres planches 3D : une valeur pilotée par un curseur, et parfois un interrupteur
  const reglage = REGLAGES[p.id]
  const [val, setVal] = useState(reglage?.depart ?? 0)
  const valRef = useRef(val)
  const [sry, setSry] = useState(true)
  useEffect(() => { setSry(reglage?.inter?.defaut ?? true) }, [p.id])
  const [joue, setJoue] = useState(false)
  // sur téléphone, le corps en haut et les cellules dessous, plutôt que côte à côte
  const compact = useCompact()
  // sur téléphone, une seule échelle à la fois (le corps, ou les cellules), au choix
  const [vueCell, setVueCell] = useState(false)
  const corpsPos: [number, number, number] = compact ? [0, 0.1, 0] : [-1.75, -0.1, 0]
  const corpsEch = compact ? 0.66 : 0.74
  const cellPos: [number, number, number] = compact ? [-0.3, 0.15, 0] : [1.3, 0.2, 0]
  const cellEch = compact ? 0.5 : 0.27
  const voirCorps = !compact || !vueCell, voirCell = !compact || vueCell
  const titresDeux = compact ? [] : [{ pos: [-1.75, -2.45, 0] as [number, number, number], titre: 'Dans le corps' }, { pos: [1.3, -1.45, 0] as [number, number, number], titre: 'À l’échelle des cellules' }]
  useEffect(() => { valRef.current = val }, [val])
  useEffect(() => { if (reglage) { setVal(reglage.depart); setJoue(false) } }, [p.id])
  // l'animation : environ 28 s en vitesse normale, et une pause de 3 s à chaque nouvelle étape,
  // le temps de lire la légende (avant, toute la planche passait en 8 s, sans s'arrêter)
  const pauseP = useRef(0)
  const etapeP = useRef(-1)
  useEffect(() => {
    if (!joue || !reglage) return
    const f = facteurVitesse(vitesse), tick = 50
    const pas = (reglage.max - reglage.min) / (DUREES.planche * f * 1000 / tick)
    const arret = Math.round(DUREES.pause * f * 1000 / tick)
    const premiere = (x: number) => { const e = reglage.etape(x, sry); return Array.isArray(e) ? (e[0] ?? -1) : e }
    etapeP.current = premiere(valRef.current)
    const t = setInterval(() => {
      if (pauseP.current > 0) { pauseP.current -= 1; return }
      const x = valRef.current
      const n = Math.min(reglage.max, x + pas)
      const e = premiere(n)
      if (e !== etapeP.current) { etapeP.current = e; pauseP.current = arret }
      valRef.current = n
      setVal(+n.toFixed(4))
      if (n >= reglage.max) setJoue(false)
    }, tick)
    return () => clearInterval(t)
  }, [joue, vitesse, sry])

  // l'étape (ou les étapes) que l'animation montre en ce moment, et le dernier repère franchi
  const enCours: number[] = cycle
    ? (p.id === 'cycle' ? [jour <= 5 ? 0 : jour < 13 ? 1 : jour < 16 ? 2 : 3] : [])
    : reglage ? [reglage.etape(val, sry)].flat() : []
  const repereActif = reglage && !cycle
    ? reglage.reperes.reduce((a, _r, i) => val + 1e-6 >= valRepere(reglage, i) ? i : a, 0)
    : -1

  return (
    <V3Frame>
      <div className="absolute inset-0">
        {cycle ? (
          <Stage3D fit={false} controls background="#FBFAF7" className="h-full w-full" maxDistance={18}>
            <group position={[-1.5, 0.75, 0]} scale={0.6}><Cycle3D jour={jourRef} foyers={foyers} /></group>
            {/* le même jour, un cran plus bas : le cortex de l'ovaire et l'endomètre */}
            <group position={[2.25, 1.45, 0]} scale={0.22}><CortexOvarien jour={jourRef} /></group>
            <group position={[2.25, -0.25, 0]} scale={0.34}><Endometre3D jour={jourRef} /></group>
            {/* ce que montre chaque partie de la scène, au même jour */}
            <Titres items={[
              { pos: [-1.5, -1.55, 0], titre: 'L’appareil génital', sous: 'utérus, trompes, ovaires' },
              { pos: [2.25, 2.25, 0], titre: 'Le cortex de l’ovaire', sous: 'en coupe, grossi' },
              { pos: [2.25, 0.62, 0], titre: 'L’endomètre', sous: 'la paroi de l’utérus, grossie' },
              ...(foyers ? [{ pos: [-2.75, 1.2, 0.3] as [number, number, number], titre: 'Foyers d’endométriose (rouge sombre)', sous: 'tissu proche de l’endomètre, hors de l’utérus' }] : []),
            ]} />
          </Stage3D>
        ) : reglage ? (
          <Stage3D fit={false} controls background="#FBFAF7" className="h-full w-full" maxDistance={14}>
            {/* un peu plus bas et plus petit : la légende du moment occupe le haut de la scène */}
            <group scale={1.22} position={[0, -0.45, 0]}>
              {p.id === 'xx-xy' && <SceneSexe v={valRef} sry={sry} />}
              {p.id === 'fecondation' && <SceneFecondationVivante v={valRef} />}
              {p.id === 'divisions' && <SceneDivisionsVivante v={valRef} />}
              {p.id === 'differenciation' && <group scale={0.7}><SceneDifferenciation v={valRef} onOrgane={(k) => go(route.organe(k), { dir: 'side', label: organOf(k)?.name ?? k })} /></group>}
              {p.id === 'ovocytes' && <SceneOvocytes v={valRef} />}
              {/* à gauche le corps entier (celui de l'accueil), à droite le même trajet à l'échelle des cellules */}
              {p.id === 'doliprane' && (<>
                {voirCorps && <group position={corpsPos} scale={corpsEch}><CorpsDoliprane v={valRef} /></group>}
                {voirCell && <group scale={cellEch} position={cellPos}><SceneDoliprane v={valRef} /></group>}
                <Titres items={titresDeux} />
              </>)}
              {p.id === 'vaccin' && (<>
                {voirCorps && <group position={corpsPos} scale={corpsEch}><CorpsVaccin v={valRef} rappel={sry} /></group>}
                {voirCell && <group scale={cellEch} position={cellPos}><SceneVaccin v={valRef} rappel={sry} /></group>}
                <Titres items={titresDeux} />
              </>)}
              {p.id === 'spermatogenese' && <group scale={0.85}><TubeSeminifere v={valRef} /></group>}
              {p.id === 'implantation' && <SceneImplantation v={valRef} egaree={sry} />}
              {p.id === 'pollen' && <ScenePollenAnthere v={valRef} />}
              {p.id === 'sac-embryonnaire' && <SceneSacOvule v={valRef} lis={sry} />}
              {p.id === 'double-fecondation' && <SceneDoubleFecondationPistil v={valRef} />}
              {p.id === 'fruit' && <SceneFruit v={valRef} graines={sry} />}
              {p.id === 'sexualites' && <SceneSexualite v={valRef} sexuee={sry} />}
              {p.id === 'division-bacterienne' && <SceneDivisionBacterie v={valRef} />}
              {p.id === 'conjugaison' && <SceneConjugaison v={valRef} />}
              {p.id === 'biofilm-formation' && <SceneBiofilm v={valRef} />}
              {p.id === 'bourgeonnement' && <SceneBourgeonnement v={valRef} />}
              {p.id === 'spores-champignon' && <SceneSporesChampignon v={valRef} />}
              {p.id === 'croissance-hyphe' && <SceneMycelium v={valRef} />}
            </group>
          </Stage3D>
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#FBFAF7]">
            <div className="max-w-[420px] rounded-[3px] border border-dashed border-hairline-strong px-6 py-5 text-center">
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Scène 3D en construction</div>
              <p className="mt-2 text-[13px] leading-snug text-ink-soft">
                Le texte et les étapes de cette planche sont en place ; la scène 3D interactive arrive dans les prochaines livraisons
                ({p.geste.charAt(0).toLowerCase() + p.geste.slice(1)})
              </p>
            </div>
          </div>
        )}
        {/* ce qui se passe, là où l'on regarde : la phrase du moment, et des repères pour y sauter */}
        {cycle && (
          <V3Legende couleur="#B4472F" tete={`Jour ${Math.round(jour)} du cycle`}
            actions={(
              <>
                <button type="button" className="pointer-events-auto rounded-[2px] border border-ink bg-ink px-2.5 py-[5px] text-[12px] leading-none text-canvas" onClick={() => setLecture((v) => !v)}>{lecture ? 'Pause' : 'Faire défiler ▸'}</button>
                <V3Vitesse />
                {([['règles', 2], ['folliculaire', 9], ['ovulation', 14], ['lutéale', 21]] as [string, number][]).map(([l, j], i) => {
                  const ici = i === (jour <= 5 ? 0 : jour < 13 ? 1 : jour < 16 ? 2 : 3)
                  return <button key={l} type="button" aria-current={ici ? 'step' : undefined} onClick={() => { setLecture(false); setJour(j) }}
                    className={`pointer-events-auto rounded-[2px] border px-2.5 py-[5px] text-[12px] leading-none transition-colors ${ici ? 'border-accent bg-accent text-canvas' : 'border-hairline-strong bg-canvas text-accent'}`}>{l}</button>
                })}
              </>
            )}>
            {phrase(jour)}
          </V3Legende>
        )}
        {reglage && !cycle && (
          <V3Legende couleur="#B4472F" tete={`${reglage.nom} · ${reglage.lit(val)}`}
            actions={(
              <>
                <button type="button" className="pointer-events-auto rounded-[2px] border border-ink bg-ink px-2.5 py-[5px] text-[12px] leading-none text-canvas"
                  onClick={() => { if (val >= reglage.max) setVal(reglage.min); setJoue((x) => !x) }}>{joue ? 'Pause' : 'Lancer ▸'}</button>
                <V3Vitesse />
                {compact && (p.id === 'doliprane' || p.id === 'vaccin') && (
                  <button type="button" className="pointer-events-auto rounded-[2px] border border-hairline-strong bg-canvas px-2.5 py-[5px] text-[12px] leading-none text-ink"
                    onClick={() => setVueCell((x) => !x)}>{vueCell ? 'Voir le corps' : 'Voir les cellules'}</button>
                )}
                {reglage.reperes.map((r, i) => (
                  <button key={r} type="button" aria-current={i === repereActif ? 'step' : undefined} onClick={() => { setJoue(false); setVal(valRepere(reglage, i)) }}
                    className={`pointer-events-auto rounded-[2px] border px-2.5 py-[5px] text-[12px] leading-none transition-colors ${i === repereActif ? 'border-accent bg-accent text-canvas' : 'border-hairline-strong bg-canvas text-accent'}`}>{r}</button>
                ))}
              </>
            )}>
            {reglage.phrase(val, sry)}
          </V3Legende>
        )}
      </div>

      <V3Header active="Organe"
        meta={<span className="font-mono text-[12px] text-ink-muted">{p.code} · {p.lieu}</span>} />

      <V3Panel side="left" width={340}>
        <div className="flex items-baseline justify-between font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink-muted">
          <span>{organe?.name ?? p.organe}{appareil ? (appareil === 'feminin' ? ' · ♀' : ' · ♂') : ''} · {p.onglet}</span>
          <span>{p.code}</span>
        </div>
        <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">{p.titre}</h1>
        <p className="mt-2 text-[13.5px] leading-normal text-ink-soft">{p.lede}</p>
        <ol className="mt-3 flex flex-col gap-1.5">
          {p.etapes.map((e, i) => (
            <li key={e} aria-current={enCours.includes(i) ? 'step' : undefined}
              className={`-mx-2 flex gap-2.5 rounded-[2px] border-l-2 px-2 py-0.5 text-[13px] leading-snug transition-colors duration-300 ${enCours.includes(i) ? 'border-accent bg-[rgba(180,71,47,0.08)] text-ink' : 'border-transparent text-ink-soft'}`}>
              <span className={`font-mono text-[11px] ${enCours.includes(i) ? 'text-accent' : 'text-ink-faint'}`}>{String(i + 1).padStart(2, '0')}</span>{e}
            </li>
          ))}
        </ol>
        <div className="mt-4 flex items-center gap-2">
          <Go to={retour} dir="up" label={organe?.name ?? 'Organe'}
            className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">
            Remonter à l’organe
          </Go>
        </div>
      </V3Panel>

      <V3Panel side="right" width={330}>
        {cycle && (
          <div className="mb-4">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Jour du cycle</span>
              <span className="font-mono text-[15px] text-ink">J{Math.round(jour)}</span>
            </div>
            <input type="range" min={1} max={28} step={0.25} value={jour} aria-label="Jour du cycle"
              onChange={(e) => { setLecture(false); setJour(+e.target.value) }} className="mt-2 w-full accent-[#B4472F]" />
            <div className="flex justify-between text-[10.5px] text-ink-muted"><span>règles</span><span>folliculaire</span><span>ovulation</span><span>lutéale</span></div>
            <Courbes jour={jour} />
            <div className="mt-2 flex items-center gap-2">
              <button type="button" onClick={() => setLecture((v) => !v)}
                className="rounded-[2px] border border-ink bg-ink px-3 py-[7px] text-[12.5px] text-canvas">
                {lecture ? 'Pause' : 'Faire défiler le cycle'}
              </button>
              <label className="flex items-center gap-1.5 text-[12.5px] text-ink">
                <input type="checkbox" checked={foyers} onChange={(e) => setFoyers(e.target.checked)} className="accent-[#7E1F2A]" />
                Foyers d’endométriose
              </label>
            </div>
          </div>
        )}
        {reglage && (
          <div className="mb-4">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{reglage.nom}</span>
              <span className="font-mono text-[14px] text-ink">{reglage.lit(val)}</span>
            </div>
            <input type="range" min={reglage.min} max={reglage.max} step={(reglage.max - reglage.min) / 200} value={val}
              aria-label={reglage.nom} onChange={(e) => { setJoue(false); setVal(+e.target.value) }} className="mt-2 w-full accent-[#B4472F]" />
            <div className="relative h-[15px] text-[10.5px] text-ink-muted">{reglage.reperes.map((r, i) => {
              const f = (valRepere(reglage, i) - reglage.min) / (reglage.max - reglage.min)
              return <span key={r} className={`absolute top-0 whitespace-nowrap ${i === repereActif ? 'font-medium text-accent' : ''}`}
                style={{ left: `${f * 100}%`, transform: `translateX(-${f * 100}%)` }}>{r}</span>
            })}</div>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" onClick={() => { if (val >= reglage.max) setVal(reglage.min); setJoue((x) => !x) }}
                className="rounded-[2px] border border-ink bg-ink px-3 py-[7px] text-[12.5px] text-canvas">{joue ? 'Pause' : 'Lancer'}</button>
              {reglage.inter && (
                <label className="flex items-center gap-1.5 text-[12.5px] text-ink">
                  <input type="checkbox" checked={sry} onChange={(e) => setSry(e.target.checked)} className="accent-[#3A8AD8]" />
                  {reglage.inter.label}
                </label>
              )}
            </div>
            {p.id === 'xx-xy' && <Expression t={val} sry={sry} />}
            {p.id === 'differenciation' && (
              <div className="mt-2 flex flex-col gap-1.5">
                {(Object.keys(FEUILLETS) as Feuillet[]).map((f) => (
                  <div key={f} className="text-[11.5px] leading-snug text-ink-soft">
                    <span className="mr-1.5 inline-block h-[10px] w-[10px] rounded-full align-middle" style={{ background: FEUILLETS[f].couleur }} />
                    <span className="font-medium text-ink">{FEUILLETS[f].nom}</span>{' → '}
                    {ORGANES.filter((o) => o.f === f).map((o, i) => (
                      <span key={o.key}>{i ? ', ' : ''}<button type="button" className="text-accent" title={o.note}
                        onClick={() => go(route.organe(o.key), { dir: 'side', label: o.nom })}>{o.nom.toLowerCase()}</button></span>
                    ))}
                  </div>
                ))}
                <p className="text-[11px] leading-snug text-ink-muted">La plupart des organes mêlent plusieurs feuillets : on range chacun par l’origine de son tissu principal.</p>
              </div>
            )}
            {(p.id === 'doliprane' || p.id === 'vaccin') && (
              <div className="mt-2 flex flex-col gap-1">
                {(p.id === 'doliprane' ? LEGENDE_DOLIPRANE : LEGENDE_VACCIN).map(([c, l]) => (
                  <div key={l} className="flex items-center gap-2 text-[11.5px] text-ink-soft">
                    <span className="inline-block h-[10px] w-[10px] rounded-full" style={{ background: c, border: '1px solid rgba(21,26,26,0.25)' }} />{l}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {ATELIERS_DE_LA_PLANCHE[p.id] && (
          <div className="mb-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Pour aller plus loin</div>
            {ATELIERS_DE_LA_PLANCHE[p.id].map((l) => <Link key={l.to} to={l.to} className="mt-1 block text-[12.5px] text-accent">{l.label} →</Link>)}
          </div>
        )}
        <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Gènes, dans la cellule</div>
        <p className="mt-1.5 font-mono text-[12.5px] text-[#1E6B57]">{p.genes}</p>
        <div className="mt-3 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Ce qu’on manipule</div>
        <p className="mt-1.5 text-[12.5px] leading-snug text-ink-soft">{p.geste}</p>
        {p.sources && (
          <div className="mt-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Sources</div>
            {p.sources.map((so) => (
              <a key={so.titre} href={so.doi ? `https://doi.org/${so.doi}` : `https://pubmed.ncbi.nlm.nih.gov/${so.pmid}/`} target="_blank" rel="noreferrer"
                className="mt-1 block text-[11.5px] leading-snug text-accent">{so.titre}</a>
            ))}
          </div>
        )}
        <p className="mt-3 rounded-[2px] bg-well px-3 py-2 text-[11.5px] leading-snug text-ink-muted">
          {p.verifie ? 'Références vérifiées.' : 'Repères de manuel, en cours de vérification dans PubMed, NCBI Gene, OMIM, UniProt et TAIR.'}
          {cycle && ' Courbes schématiques, sans unités ; cycle type de 28 jours. Dans la scène : à gauche l’appareil en coupe frontale, à droite le cortex de l’ovaire (en haut) et l’endomètre (en bas), au même jour.'}
        </p>
      </V3Panel>

      {freres.length > 1 && (() => {
        const k = freres.findIndex((f) => f.id === p.id)
        const vers = (f: typeof p) => ({ label: f.titre, onGo: () => go(`/planche/${f.id}`, { dir: 'side', label: f.titre }) })
        return <V3Suite rang={k + 1} total={freres.length} prec={k > 0 ? vers(freres[k - 1]) : undefined} suiv={k < freres.length - 1 ? vers(freres[k + 1]) : undefined} />
      })()}
      <V3Strip grow min={110} items={freres.map((f) => ({
        key: f.id, n: f.code, label: f.titre, sub: f.lieu, on: f.id === p.id,
        under: f.scene3d ? '#1E6B57' : '#C98A12',
        onPick: () => go(`/planche/${f.id}`, { dir: 'side', label: f.titre }),
      }))} />
    </V3Frame>
  )
}

function phrase(j: number) {
  if (j <= 5) return 'Règles : la couche superficielle de l’endomètre se desquame. Dans l’ovaire, une cohorte de follicules commence à grossir sous la FSH.'
  if (j < 13) return 'Phase folliculaire : un follicule dominant prend le dessus et sécrète l’œstradiol ; l’endomètre se reconstruit et s’épaissit.'
  if (j <= 15) return 'Ovulation : le pic de LH fait rompre le follicule ; l’ovocyte est capté par le pavillon de la trompe et gagne l’ampoule.'
  if (j <= 17) return 'Sans fécondation, l’ovocyte ne reste fécondable qu’environ un jour, puis dégénère dans la trompe : il n’atteint pas l’utérus. Fécondé, c’est l’embryon qui descend jusqu’à l’utérus (planche H5).'
  if (j <= 25) return 'Phase lutéale : le corps jaune sécrète la progestérone ; l’endomètre devient sécrétoire, prêt pour une implantation.'
  return 'Sans implantation, le corps jaune régresse, la progestérone chute : l’endomètre va se desquamer.'
}

function Courbes({ jour }: { jour: number }) {
  const W = 284, H = 92
  const x = (j: number) => 4 + ((j - 1) / 27) * (W - 8)
  const y = (v: number) => H - 6 - v * (H - 22)
  const chemin = (f: (j: number) => number) => {
    let d = ''
    for (let k = 0; k <= 108; k++) { const j = 1 + (k / 108) * 27; d += `${k ? 'L' : 'M'}${x(j).toFixed(1)} ${y(f(j)).toFixed(1)}` }
    return d
  }
  const e = (j: number) => 0.15 + 0.6 * epaisseurEndometre(j)
  return (
    <svg width={W} height={H + 18} className="mt-2" role="img" aria-label="Hormones et épaisseur de l’endomètre au fil du cycle">
      <path d={chemin(e) + `L${x(28)} ${H - 6}L${x(1)} ${H - 6}Z`} fill="#F4D6CB" opacity={0.7} />
      {Object.entries(HORMONES).map(([n, f]) => <path key={n} d={chemin(f)} fill="none" stroke={COULEURS[n]} strokeWidth={1.6} />)}
      <line x1={x(jour)} x2={x(jour)} y1={4} y2={H - 6} stroke="#1B1F1D" strokeDasharray="2 3" />
      {Object.keys(HORMONES).map((n, i) => (
        <g key={n} transform={`translate(${4 + i * 70}, ${H + 10})`}>
          <rect width={10} height={2} y={-3} fill={COULEURS[n]} />
          <text x={13} y={0} fontSize={10} fill="#4A524D">{n}</text>
        </g>
      ))}
    </svg>
  )
}

interface Reglage { inter?: { label: string; defaut: boolean }; nom: string; min: number; max: number; depart: number; reperes: string[]; lit: (v: number) => string; phrase: (v: number, sry: boolean) => string
  /** Les étapes (liste de gauche) en cours pour cette valeur : celles que l'animation est en train de montrer. */
  etape: (v: number, sry: boolean) => number | number[]
  /** La valeur de chaque repère quand ils ne sont pas régulièrement espacés (J21 doit tomber à 21). */
  valeurs?: number[] }

/** La valeur du repère i. */
const valRepere = (r: Reglage, i: number) => r.valeurs?.[i] ?? r.min + (i / Math.max(1, r.reperes.length - 1)) * (r.max - r.min)

const REGLAGES: Record<string, Reglage> = {
  'division-bacterienne': {
    nom: 'Étape', min: 0, max: 4, depart: 0, reperes: ['née', 'réplication', 'séparation', 'anneau FtsZ', 'deux cellules'],
    etape: (s) => s < 0.7 ? 0 : s < 1.9 ? 1 : s < 2.6 ? 2 : s < 3.85 ? 3 : 4,
    lit: (s) => ['née', 'réplication', 'séparation', 'anneau FtsZ', 'deux cellules'][Math.min(4, Math.floor(s + 0.001))],
    phrase: (s) => s < 0.7 ? 'Une E. coli juste née : un seul chromosome circulaire, replié dans le cytoplasme. Pas de noyau.'
      : s < 1.9 ? 'La réplication part d’une seule origine, oriC (en vert), et avance dans les deux sens autour du cercle ; la cellule s’allonge.'
      : s < 2.6 ? 'Les deux copies s’écartent, chacune vers une moitié de la cellule.'
      : s < 3.85 ? 'La protéine FtsZ s’assemble en anneau au milieu (Bi et Lutkenhaus 1991) ; les protéines Min, qui vont et viennent d’un pôle à l’autre, l’empêchent de se former près des pôles. L’anneau se resserre et la paroi se construit.'
      : 'Deux cellules filles identiques. En milieu riche, E. coli peut se diviser toutes les 20 minutes environ ; copier le chromosome prend plus longtemps (≈ 40 min), alors une nouvelle copie commence avant la fin de la précédente (Cooper et Helmstetter 1968).',
  },
  conjugaison: {
    nom: 'Étape', min: 0, max: 4, depart: 0, reperes: ['deux cellules', 'pilus', 'contact', 'transfert', 'deux donneuses'],
    etape: (s) => s < 0.7 ? 0 : s < 1.5 ? 1 : s < 2.5 ? 2 : s < 3.6 ? 3 : 4,
    lit: (s) => ['deux cellules', 'pilus', 'contact', 'transfert', 'deux donneuses'][Math.min(4, Math.floor(s + 0.001))],
    phrase: (s) => s < 0.7 ? 'Une donneuse porte le plasmide F (orange), un petit ADN circulaire en plus de son chromosome ; la receveuse n’en a pas.'
      : s < 1.5 ? 'La donneuse sort un pilus sexuel et accroche la receveuse.'
      : s < 2.5 ? 'Le pilus se rétracte et rapproche les deux cellules jusqu’au contact ; un pore s’ouvre entre elles.'
      : s < 3.6 ? 'Une enzyme, la relaxase, coupe un brin du plasmide et l’accompagne à travers le pore : un seul brin passe.'
      : 'Chaque cellule refait le brin complémentaire : la receveuse a le plasmide et devient donneuse à son tour. C’est ainsi que voyagent, entre autres, les résistances aux antibiotiques (Virolle et al. 2020).',
  },
  'biofilm-formation': {
    nom: 'Étape', min: 0, max: 4, depart: 0, reperes: ['libres', 'adhésion', 'microcolonie', 'matrice', 'dispersion'],
    etape: (s) => s < 1 ? 0 : s < 1.9 ? 1 : s < 2.8 ? 2 : s < 3.55 ? 3 : 4,
    lit: (s) => ['libres', 'adhésion', 'microcolonie', 'matrice', 'dispersion'][Math.min(4, Math.floor(s + 0.001))],
    phrase: (s) => s < 1 ? 'Des bactéries nagent librement.'
      : s < 1.9 ? 'Certaines se posent sur une surface et s’y fixent.'
      : s < 2.8 ? 'Elles se divisent sur place : des microcolonies.'
      : s < 3.55 ? 'Elles fabriquent une matrice de polysaccharides, de protéines et d’ADN qui les colle à la surface et les protège (Flemming et Wingender 2010).'
      : 'Des cellules se libèrent du sommet et repartent coloniser ailleurs : le cycle recommence.',
  },
  bourgeonnement: {
    nom: 'Étape', min: 0, max: 4, depart: 0, reperes: ['mère', 'bourgeon', 'mitose', 'séparation', 'cicatrices'],
    etape: (s) => s < 0.6 ? 0 : s < 2.1 ? 1 : s < 2.95 ? 2 : s < 3.6 ? 3 : 4,
    lit: (s) => ['mère', 'bourgeon', 'mitose', 'séparation', 'cicatrices'][Math.min(4, Math.floor(s + 0.001))],
    phrase: (s) => s < 0.6 ? 'Une levure de boulanger : un noyau, une grande vacuole, des mitochondries, une paroi épaisse.'
      : s < 2.1 ? 'Un bourgeon pousse en un point de la mère, marqué par un anneau de septines ; l’actine y envoie des vésicules qui construisent la paroi.'
      : s < 2.95 ? 'Le noyau s’étire à travers le col : chez la levure, la mitose se fait sans que l’enveloppe du noyau disparaisse.'
      : s < 3.6 ? 'Une cloison se forme au col ; la fille, plus petite que sa mère, se détache.'
      : 'Chaque fille laisse une cicatrice sur la mère. Une levure ne bourgeonne qu’un nombre limité de fois, quelques dizaines (Mortimer et Johnston 1959) : c’est un modèle du vieillissement.',
  },
  'spores-champignon': {
    nom: 'Étape', min: 0, max: 4, depart: 0, reperes: ['lames', 'fusion', 'méiose', 'spores', 'envol'],
    etape: (s) => s < 1 ? 0 : s < 2 ? 1 : s < 3 ? 2 : s < 3.6 ? 3 : 4,
    lit: (s) => ['lames', 'fusion', 'méiose', 'spores', 'envol'][Math.min(4, Math.floor(s + 0.001))],
    phrase: (s) => s < 1 ? 'Sous le chapeau, les lames sont tapissées de basides. Chacune contient deux noyaux, un de chaque parent, hérités du mycélium.'
      : s < 2 ? 'Les deux noyaux fusionnent : la baside devient la seule cellule diploïde du cycle.'
      : s < 3 ? 'La méiose donne quatre noyaux haploïdes, tous différents.'
      : s < 3.6 ? 'Quatre stérigmates poussent au sommet ; chaque noyau migre dans une spore.'
      : 'Une goutte d’eau, la goutte de Buller, gonfle à la base de la spore, fusionne avec une autre et la catapulte (Fischer et al. 2010). La spore tombe entre les lames et le vent l’emporte.',
  },
  'croissance-hyphe': {
    nom: 'Étape', min: 0, max: 4, depart: 0, reperes: ['spore', 'germination', 'pointe', 'ramifications', 'réseau'],
    etape: (s) => s < 1 ? 0 : s < 1.8 ? 1 : s < 2.4 ? 2 : s < 3.4 ? 3 : 4,
    lit: (s) => ['spore', 'germination', 'pointe', 'ramifications', 'réseau'][Math.min(4, Math.floor(s + 0.001))],
    phrase: (s) => s < 1 ? 'Une spore se pose sur un sol humide.'
      : s < 1.8 ? 'Elle germe : un tube sort, le premier filament, l’hyphe.'
      : s < 2.4 ? 'L’hyphe ne grandit que par sa pointe : des vésicules y convergent vers un centre organisateur, le Spitzenkörper, et livrent de quoi construire la paroi (Riquelme 2013).'
      : s < 3.4 ? 'Derrière la pointe, des cloisons percées (septums) se forment ; l’hyphe se ramifie.'
      : 'Des hyphes fusionnent entre elles : un réseau, le mycélium, qui explore le sol et partage ses ressources.',
  },
  differenciation: {
    nom: 'Semaines après la fécondation', min: 1, max: 8, depart: 1, reperes: ['S1', 'S3', 'S5', 'S8'],
    valeurs: [1, 3, 5, 8],
    etape: (s) => s < 2 ? 0 : s < 3.3 ? 1 : s < 4.2 ? 2 : s < 5.8 ? 3 : 4,
    lit: (s) => `S${s.toFixed(1)}`,
    phrase: (s) => s < 2 ? 'La masse cellulaire interne du blastocyste s’aplatit en un disque à deux couches : l’épiblaste dessus, l’hypoblaste dessous.'
      : s < 3.3 ? 'Gastrulation (3e semaine) : une ligne primitive se creuse dans l’épiblaste. Des cellules s’y engouffrent et s’étalent dessous : elles forment le mésoderme (rouge) et remplacent l’hypoblaste par l’endoderme définitif (jaune). Ce qui reste au-dessus devient l’ectoderme (bleu).'
      : s < 4.2 ? 'L’ectoderme se plie au centre et se ferme en tube neural, l’ébauche du cerveau et de la moelle épinière. Dans le mésoderme, le tube cardiaque commence à battre (vers le 22e jour).'
      : s < 5.8 ? 'Plicature : le disque plat se replie en tube, de la tête à la queue et sur les côtés. L’ectoderme enveloppe le tout, l’endoderme s’enroule en intestin primitif, le mésoderme se range en somites, cœur et bourgeons des membres. L’embryon prend sa forme en C.'
      : s < 7.4 ? 'Chaque groupe de cellules progénitrices s’engage vers ses tissus. Tube neural : cerveau et moelle. Ectoderme de surface : épiderme. Somites : muscles du dos et des membres, vertèbres, derme. Mésoderme latéral : cœur, sternum, os des membres. Mésoderme intermédiaire : reins, gonades. Intestin primitif : estomac, intestin, foie, poumons.'
      : 'Fin de la 8e semaine : tous les organes sont ébauchés, l’embryon mesure environ 3 cm. À partir de la 9e semaine, on parle de fœtus : les organes grandissent et mûrissent. Clique un organe pour y descendre.',
  },
  doliprane: {
    nom: 'Heures après la prise', min: 0, max: 12, depart: 0, reperes: ['0 h', '3 h', '6 h', '9 h', '12 h'],
    etape: (h) => h < 0.4 ? 0 : h < 1.5 ? 1 : h < 5 ? [2, 3] : 4,
    lit: (h) => `${h.toFixed(1)} h`,
    phrase: (h) => h < 0.4 ? 'Le comprimé se dissout dans l’estomac ; le paracétamol est surtout absorbé plus loin, dans l’intestin grêle.'
      : h < 1.5 ? 'Le paracétamol passe dans le sang et y monte rapidement. Il traverse jusqu’au cerveau, où l’enzyme FAAH en forme une petite quantité d’AM404, qui agit sur les récepteurs TRPV1 et le système cannabinoïde des voies de la douleur.'
      : h < 5 ? 'À chaque passage dans le foie, des molécules sont conjuguées : environ la moitié en glucuronide, un tiers en sulfate. Une petite part (5 à 10 %) devient du NAPQI, toxique, aussitôt neutralisé par le glutathion.'
      : 'Le rein élimine les formes conjuguées dans les urines. Après quelques heures, il reste peu de paracétamol dans le sang ; c’est pourquoi les prises sont espacées. Respecte la dose et l’intervalle indiqués sur la notice : au-delà, le glutathion s’épuise (voir la planche du foie, surdosage).',
  },
  vaccin: {
    inter: { label: 'Deuxième dose à J21', defaut: true },
    nom: 'Jours après l’injection', min: 0, max: 42, depart: 0, reperes: ['J0', 'J7', 'J14', 'J21', 'J28', 'J42'],
    valeurs: [0, 7, 14, 21, 28, 42],
    etape: (j) => j < 0.6 ? 0 : j < 2 ? 1 : j < 5 ? 2 : j < 14 ? 3 : 4,
    lit: (j) => j < 1 ? `${Math.round(j * 24)} h` : `J${Math.round(j)}`,
    phrase: (j, rappel) => j < 0.6 ? 'Les nanoparticules lipidiques fusionnent avec des cellules du muscle et des cellules immunitaires, et y libèrent l’ARN messager.'
      : j < 3 ? 'Les ribosomes lisent l’ARNm et fabriquent la protéine Spike. L’ARNm ne va pas dans le noyau ; il est dégradé en quelques jours. Des cellules dendritiques chargées de fragments de Spike partent vers le ganglion.'
      : j < 21 ? 'Dans le ganglion, les lymphocytes T auxiliaires aident les lymphocytes B qui reconnaissent Spike : un centre germinatif se forme, les meilleurs anticorps sont sélectionnés, les premiers plasmocytes les sécrètent.'
      : rappel ? 'Le rappel relance le centre germinatif. Les plasmocytes culminent environ une semaine après la deuxième dose, les anticorps montent nettement plus haut, et le centre germinatif persiste des semaines.'
      : 'Sans rappel, la première réponse retombe doucement ; des lymphocytes B mémoire restent prêts à répondre.',
  },
  'xx-xy': {
    inter: { label: 'SRY présent (chromosome Y)', defaut: true },
    nom: 'Âge de l’embryon', min: 5, max: 12, depart: 5, reperes: ['5 sem.', '7', '9', '12 sem.'],
    valeurs: [5, 7, 9, 12],
    etape: (t, sry) => t < 6 ? 0 : sry ? (t < 7.5 ? 1 : 3) : 2,
    lit: (v) => `${v.toFixed(1)} sem.`,
    phrase: (t, sry) => t < 6
      ? 'La gonade est encore bipotente : la même chez XX et XY, avec les deux paires de canaux (Wolff et Müller).'
      : sry
        ? (t < 7.5 ? 'SRY s’allume brièvement dans les cellules de soutien et, avec SF1, active SOX9 : elles deviennent des cellules de Sertoli.'
          : 'Les cordons testiculaires s’organisent ; l’AMH des cellules de Sertoli fait régresser les canaux de Müller, la testostérone maintient ceux de Wolff.')
        : (t < 8 ? 'Sans SRY, SOX9 ne monte pas ; WNT4 et RSPO1 tiennent la voie ovarienne.'
          : 'FOXL2 maintient l’identité ovarienne ; les ovogonies se multiplient en nids dans le cortex, et les premiers follicules ne se formeront qu’au 2e trimestre. Sans testostérone, les canaux de Wolff régressent ; ceux de Müller donneront trompes et utérus.'),
  },
  spermatogenese: {
    nom: 'Jours', min: 0, max: 64, depart: 0, reperes: ['J0', 'J16', 'J32', 'J48', 'J64'],
    etape: (j) => j < 16 ? 0 : j < 32 ? 1 : j < 48 ? 2 : j < 58 ? 3 : 4,
    lit: (j) => `J${Math.round(j)}`,
    phrase: (j) => j < 16 ? 'Spermatogonies contre la paroi du tube : elles se divisent par mitose, une partie reste en réserve, l’autre s’engage.'
      : j < 32 ? 'Spermatocytes I : la méiose commence, avec ses recombinaisons ; ces cellules sont protégées derrière la barrière formée par les cellules de Sertoli.'
      : j < 48 ? 'Fin de méiose : spermatocytes II puis spermatides haploïdes (n), plus petites et plus proches de la lumière.'
      : 'Les spermatides s’allongent, compactent leur noyau, forment le flagelle et sont libérées dans la lumière. Elles mûriront encore dans l’épididyme. Les cellules de Leydig, entre les tubes (orange), fabriquent la testostérone.',
  },
  ovocytes: {
    nom: 'Âge', min: -0.6, max: 51, depart: -0.35, reperes: ['avant la naissance', '15 ans', '30 ans', '51 ans'],
    valeurs: [-0.35, 15, 30, 51],
    etape: (a) => a < -0.3 ? 0 : a < 12 ? 1 : a < 50 ? [2, 3] : [],
    lit: (a) => a < 0 ? `${Math.round((a + 0.75) * 52)} sem. de grossesse` : `${Math.round(a)} ans`,
    phrase: (a) => {
      const r = Math.round(reserve(a) * 100)
      if (a < 0) return `Avant la naissance : la réserve atteint son maximum vers 18-22 semaines, environ 300 000 follicules par ovaire ; chaque ovocyte entre en méiose et s’arrête en prophase I. Ici : ${r} % du maximum.`
      if (a < 12) return `Enfance : la réserve fond déjà, sans ovulation (environ 295 000 follicules par ovaire à la naissance). Ici : ${r} % du maximum.`
      if (a < 50) return `Chaque cycle, un follicule va au bout et ovule ; bien d’autres dégénèrent. À 30 ans, environ 12 % de la réserve de départ ; à 40 ans, environ 3 % (Wallace et Kelsey 2010). Sur le schéma : ${r} %.`
      return 'Ménopause : il reste moins de 1 000 follicules par ovaire, vers 50-51 ans en moyenne.'
    },
  },
  implantation: {
    inter: { label: 'Bloqué dans la trompe (grossesse extra-utérine)', defaut: false },
    nom: 'Jours après l’ovulation', min: 0, max: 12, depart: 0, reperes: ['J0', 'J4', 'J8', 'J12'],
    etape: (j, egaree) => egaree && j > 2.5 ? 0 : j < 4 ? 0 : j < 6 ? 1 : j < 8 ? 2 : 3,
    lit: (j) => `J${j.toFixed(1)}`,
    phrase: (j, egaree) => egaree && j > 2.5
      ? 'L’embryon reste bloqué dans la trompe : il s’y implante à un endroit qui ne peut pas le porter. C’est une urgence médicale.'
      : j < 4 ? 'L’embryon descend la trompe en se divisant, poussé par les cils et les contractions de la paroi.'
      : j < 6 ? 'Il arrive dans l’utérus au stade de morula ou de blastocyste, puis éclot de sa zone pellucide.'
      : j < 8 ? 'Le blastocyste s’accole à l’endomètre, préparé par la progestérone.'
      : 'Le trophoblaste s’enfonce dans l’endomètre et sécrète l’hCG, que détectent les tests de grossesse. Dans la plupart des grossesses, l’implantation a lieu 8 à 10 jours après l’ovulation (Wilcox et al. 1999).',
  },
  pollen: {
    nom: 'Étape', min: 0, max: 4, depart: 0, reperes: ['cellule mère', 'méiose', 'microspores', 'grain', 'libéré'],
    etape: (s) => s < 1 ? 0 : s < 3 ? 1 : s < 3.4 ? 2 : 3,
    lit: (s) => ['cellule mère', 'méiose', 'microspores', 'grain', 'libéré'][Math.min(4, Math.floor(s + 0.001))],
    phrase: (s) => s < 1 ? 'Dans chaque sac pollinique de l’anthère, des cellules mères (2n) se préparent.'
      : s < 2 ? 'Méiose : chaque cellule mère donne une tétrade de quatre microspores haploïdes (n).'
      : s < 3 ? 'Les quatre microspores se séparent.'
      : s < 3.4 ? 'Une mitose asymétrique : une grande cellule végétative (qui fera le tube) et une petite cellule générative (qui donnera deux gamètes mâles).'
      : 'L’anthère s’ouvre : les grains de pollen sont libérés.',
  },
  'sac-embryonnaire': {
    inter: { label: 'Chez le lis (type Fritillaria)', defaut: true },
    nom: 'Étape', min: 0, max: 4, depart: 0, reperes: ['cellule mère', 'méiose', 'fusion / tri', 'mitoses', 'sac'],
    etape: (s, lis) => lis ? (s < 1 ? 0 : s < 2 ? [0, 1] : s < 2.6 ? 2 : s < 3.4 ? 3 : 4) : (s < 2 ? 0 : s < 3 ? 1 : s < 3.9 ? 3 : 4),
    lit: (s) => ['cellule mère', 'méiose', 'fusion / tri', 'mitoses', 'sac'][Math.min(4, Math.floor(s + 0.001))],
    phrase: (s, lis) => lis
      ? (s < 1 ? 'Dans l’ovule du lis, une cellule mère de la mégaspore (2n).'
        : s < 2 ? 'Méiose sans cloisons : les quatre noyaux haploïdes restent dans la même cellule. Un descend vers le micropyle, trois montent vers la chalaze.'
        : s < 2.6 ? 'Les trois noyaux du haut fusionnent : un seul noyau triploïde (3n, plus gros et plus sombre).'
        : s < 3.4 ? 'Deux mitoses : en bas des noyaux n, en haut des noyaux 3n.'
        : 'Le sac du lis : 7 cellules, 8 noyaux, mais pas tous pareils. Oosphère et synergides n ; un noyau polaire n et un 3n ; trois antipodes 3n. Après fécondation, l’albumen du lis est donc 5n.')
      : (s < 1 ? 'Dans l’ovule, une cellule mère de la mégaspore (2n).'
        : s < 2 ? 'La méiose donne quatre mégaspores haploïdes alignées.'
        : s < 3 ? 'Trois dégénèrent ; une seule survit, la plus éloignée du micropyle (type Polygonum, celui d’Arabidopsis et de la majorité des plantes à fleurs).'
        : s < 3.9 ? 'Trois mitoses sans division de la cellule : 2, puis 4, puis 8 noyaux.'
        : 'Le sac embryonnaire : 7 cellules, 8 noyaux, tous haploïdes. Au micropyle, l’oosphère (rouge) entre deux synergides (bleu) ; au centre, la cellule centrale à deux noyaux polaires (orange) ; en haut, trois antipodes.'),
  },
  'double-fecondation': {
    nom: 'Déroulement', min: 0, max: 1, depart: 0, reperes: ['pollinisation', 'tube', 'arrivée', 'fécondations'],
    valeurs: [0, 0.3, 0.78, 1],
    etape: (v) => v < 0.1 ? 0 : v < 0.7 ? 1 : v < 0.85 ? 2 : 3,
    lit: (v) => `${Math.round(v * 100)} %`,
    phrase: (v) => v < 0.1 ? 'Le grain de pollen se pose sur le stigmate et germe.'
      : v < 0.7 ? 'Plusieurs tubes polliniques font la course. Chez le lis, le style est creux : ils glissent le long de son canal, collés à une matrice sécrétée par ses cellules, et emportent les deux gamètes mâles.'
      : v < 0.85 ? 'Il entre dans l’ovule par le micropyle et libère les deux gamètes.'
      : 'Double fécondation : un gamète féconde l’oosphère (l’embryon, 2n), l’autre la cellule centrale (l’albumen, qui nourrira l’embryon). L’albumen est 3n chez la plupart des plantes, 5n chez le lis.',
  },
  fruit: {
    inter: { label: 'Les ovules ont été fécondés', defaut: true },
    nom: 'Étape', min: 0, max: 4, depart: 0, reperes: ['fleur', 'fécondée', 'tépales tombés', 'capsule', 'ouverte'],
    etape: (s, graines) => !graines && s > 1.5 ? [] : s < 1 ? 0 : s < 2 ? 1 : s < 3.4 ? 2 : 3,
    lit: (s) => ['fleur', 'fécondée', 'tépales tombés', 'capsule', 'ouverte'][Math.min(4, Math.floor(s + 0.001))],
    phrase: (s, graines) => !graines && s > 1.5
      ? 'Sans graines en formation, le pistil reçoit trop peu des hormones qui lancent la croissance du fruit (auxine, gibbérellines) : il reste petit et tombe.'
      : s < 1 ? 'La fleur de lis : six tépales, six étamines, et au centre le pistil.'
      : s < 2 ? 'Après la fécondation, les tépales fanent et tombent.'
      : s < 3.4 ? 'L’ovaire devient le fruit, les ovules deviennent les graines. Les graines en formation produisent des hormones (auxine, gibbérellines) qui font grossir le fruit.'
      : 'Chez le lis, le fruit est une capsule sèche : elle brunit puis s’ouvre en trois valves, et les graines plates, empilées, s’envolent.',
  },
  sexualites: {
    inter: { label: 'Reproduction sexuée', defaut: true },
    nom: 'Générations', min: 0, max: 3, depart: 1, reperes: ['0', '1', '2', '3'],
    etape: (_g, sexuee) => sexuee ? [1, 2, 3] : 0,
    lit: (g) => `${Math.round(g)}`,
    phrase: (_g, sexuee) => sexuee
      ? 'Sexuée : deux parents, des descendants tous différents (brassage des allèles). La fleur de lis est hermaphrodite ; le maïs porte des fleurs mâles et femelles sur le même pied (monoïque) ; le kiwi a des pieds mâles et des pieds femelles (dioïque). Beaucoup d’espèces refusent leur propre pollen (auto-incompatibilité).'
      : 'Asexuée : un seul parent, des descendants identiques (clones). Le lis aussi sait le faire : écailles et caïeux du bulbe, et bulbilles à l’aisselle des feuilles chez le lis tigré. Ailleurs : stolons du fraisier, tubercules de la pomme de terre, graines sans fécondation du pissenlit (apomixie), scissiparité des bactéries.',
  },
  fecondation: {
    nom: 'Déroulement', min: 0, max: 1, depart: 0, reperes: ['approche', 'zone', 'fusion', 'pronucléi'],
    valeurs: [0, 0.4, 0.7, 0.9],
    etape: (v) => v < 0.35 ? 0 : v < 0.66 ? 1 : v < 0.8 ? 2 : 3,
    lit: (v) => `${Math.round(v * 100)} %`,
    phrase: (v) => v < 0.35 ? 'Les spermatozoïdes traversent la corona radiata, les cellules du follicule restées autour de l’ovocyte.'
      : v < 0.66 ? 'Un spermatozoïde se lie à la zone pellucide et la traverse ; il rejoint la membrane de l’ovocyte.'
      : v < 0.8 ? 'Fusion : IZUMO1, à la surface du spermatozoïde, se lie à JUNO sur l’ovocyte. Les granules corticaux libèrent leur contenu, la zone durcit : les autres sont bloqués.'
      : 'L’ovocyte achève sa seconde division de méiose ; les deux pronucléi, maternel et paternel, se rapprochent.',
  },
  divisions: {
    nom: 'Jour après la fécondation', min: 0, max: 6, depart: 0, reperes: ['J0', 'J2', 'J4', 'J6'],
    etape: (j) => j < 1 ? 0 : j < 3.5 ? 1 : j < 4.5 ? 2 : 3,
    lit: (v) => `J${v.toFixed(1)}`,
    phrase: (j) => j < 1 ? 'Le zygote : une seule cellule, encore dans sa zone pellucide.'
      : j < 2.5 ? 'Les premières divisions partagent le cytoplasme sans grandir : les cellules sont de plus en plus petites.'
      : j < 3.5 ? 'Huit cellules : c’est entre 4 et 8 cellules que le génome de l’embryon commence à être transcrit chez l’humain.'
      : j < 4.5 ? 'La morula : une boule compacte d’une vingtaine de cellules.'
      : j < 5.6 ? 'Le blastocyste : une couche externe (le trophoblaste, futur placenta), une cavité, et la masse cellulaire interne qui donnera l’embryon.'
      : 'Le blastocyste éclot de sa zone pellucide : il peut maintenant s’implanter.',
  },
}

function Expression({ t, sry }: { t: number; sry: boolean }) {
  const e = expressionSexe(t, sry)
  return (
    <div className="mt-2 flex flex-col gap-1">
      {Object.entries(e).map(([g, x]) => (
        <div key={g} className="flex items-center gap-2">
          <span className="w-[52px] font-mono text-[11px] text-[#1E6B57]">{g}</span>
          <div className="h-[6px] flex-1 rounded-[1px] bg-[rgba(21,26,26,0.08)]">
            <div className="h-full rounded-[1px]" style={{ width: `${Math.round(x * 100)}%`, background: g === 'SRY' || g === 'SOX9' || g === 'AMH' ? '#3A8AD8' : '#B4472F' }} />
          </div>
        </div>
      ))}
      <span className="text-[10.5px] text-ink-faint">Niveaux relatifs, schématiques : l’ordre et le moment comptent, pas les valeurs.</span>
    </div>
  )
}
