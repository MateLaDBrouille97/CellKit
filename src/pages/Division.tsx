import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Stage3D } from '@/components/Stage3D'
import { DivisionScene } from '@/components/DivisionScene'
import { Go, V3Beats, V3Frame, V3Header, V3Vitesse } from '@/components/V3Shell'
import { BandeauRecit, BlocRail, Fond, Rail, Scene } from '@/components/Gabarit'
import { billFor, phasesOf, sceneFor, sci, type Kingdom, type Mode } from '@/lib/division'

/**
 * La division comme un récit (planche « Division-v2 ») : les phases
 * s'enchaînent seules, avec une pause plus longue sur ce qui décide.
 * En prométaphase, un compteur suit l'accrochage des kinétochores ; en
 * métaphase, on peut décrocher un chromosome : le point de contrôle du
 * fuseau retient alors l'anaphase, comme dans la cellule
 * (Hayward et al. 2019, doi:10.1002/1873-3468.13591).
 */

const virgule = (v: number) => v.toFixed(1).replace('.', ',')

/** La facture en cumulé. Deux régimes, et la bande ambre dit lequel est quoi. */
function Bill({ mode, index }: { mode: Mode; index: number }) {
  const bill = useMemo(() => billFor(mode), [mode])
  const list = phasesOf(mode)
  const W = 312, H = 170, L = 38, R = 8, T = 12, PH = 120
  const PW = W - L - R
  const band = PW / bill.costs.length
  const top = bill.total * 1.04
  const x = (k: number) => L + k * band
  const y = (v: number) => T + PH - (v / top) * PH
  let line = `M${L} ${y(0)}`
  bill.cumulative.forEach((v, k) => { line += `L${x(k + 1).toFixed(1)} ${y(v).toFixed(1)}` })
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2.5 block w-full max-w-[420px]" role="img"
      aria-label={`Facture cumulée : la phase S représente ${virgule(100 - bill.mShare)} % du total.`}>
      <rect x={x(1) + 2} y={T} width={PW - band - 2} height={PH} fill="#A8761F" opacity={0.1} />
      {[0, 0.25, 0.5, 0.75].map((f) => (
        <g key={f}>
          <line x1={L} x2={W - R} y1={T + PH - f * PH} y2={T + PH - f * PH} stroke="rgb(21 26 26 / 0.12)" strokeWidth={1} />
          <text x={L - 6} y={T + PH - f * PH + 3} textAnchor="end" fontSize={8.5} fill="#8A908D" className="font-mono">{f === 0 ? '0' : `${Math.round((f * bill.total) / 1e9)}G`}</text>
        </g>
      ))}
      <path d={`${line}L${x(bill.costs.length).toFixed(1)} ${y(0)}Z`} fill="#4F3F7A" opacity={0.1} />
      <path d={line} fill="none" stroke="#4F3F7A" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(index + 1)} cy={y(bill.cumulative[index])} r={4} fill="#D4542A" />
      <text x={(x(1) + x(bill.costs.length)) / 2} y={T + PH - 6} textAnchor="middle" fontSize={8.5} fill="#A8761F">division · {virgule(bill.mShare)} %</text>
      {list.map((p, k) => (
        <text key={p.n} x={x(k) + band / 2} y={H - 8} textAnchor="middle" fontSize={8} fill={k === index ? '#151A1A' : '#8A908D'} className="font-mono">{p.n}</text>
      ))}
    </svg>
  )
}

/** Le récit de la mitose : une phrase par phase, au présent. */
const RECIT_MITOSE: Record<string, string> = {
  'Réplication': 'D’abord, en phase S, invisible au microscope : la cellule copie tout son ADN. C’est l’étape la plus chère.',
  'Prophase': 'L’ADN se condense : environ deux mètres de fil deviennent des bâtonnets, 46 chez l’humain.',
  'Prométaphase': 'L’enveloppe du noyau se défait, et le fuseau pêche les chromosomes un à un.',
  'Métaphase': 'Suspense : tous sont alignés, et le point de contrôle attend le tout dernier accrochage.',
  'Anaphase': 'Clac : les chromatides sœurs se séparent toutes en même temps et filent vers les pôles.',
  'Télophase': 'Deux noyaux se reforment autour de deux jeux identiques de chromosomes.',
  'Cytodiérèse': 'Un anneau contractile étrangle la cellule en deux.',
}
/** Le temps qu'on laisse au spectateur après chaque phase, en secondes : plus long là où ça décide. */
const PAUSE: Record<string, number> = { 'Métaphase': 2.5, 'Anaphase': 1.2, 'Prométaphase': 1.2 }

export function Division() {
  // on peut arriver d'un tissu, sur la cellule qu'on a cliquée : ?mode=…&regne=…&phase=…
  const [params] = useSearchParams()
  const m0: Mode = params.get('mode') === 'meiose' ? 'meiose' : 'mitose'
  const [mode, setMode] = useState<Mode>(m0)
  const [kingdom, setKingdom] = useState<Kingdom>(params.get('regne') === 'vegetal' ? 'vegetal' : 'animal')
  const [index, setIndex] = useState(() => Math.max(0, phasesOf(m0).findIndex((p) => p.name === params.get('phase'))))
  const [joue, setJoue] = useState(true)
  const [decroche, setDecroche] = useState(false)
  const [acc, setAcc] = useState<[number, number]>([0, 1])
  const [live, setLive] = useState('')
  const [temps, setTemps] = useState(0)
  const [bloque, setBloque] = useState(false)

  const list = phasesOf(mode)
  const i = Math.min(index, list.length - 1)
  const phase = list[i]
  const scene = useMemo(() => sceneFor(phase, kingdom), [phase, kingdom])
  const bill = useMemo(() => billFor(mode), [mode])
  const mitose = mode === 'mitose'
  const controle = mitose && (phase.name === 'Prométaphase' || phase.name === 'Métaphase')

  // le point de contrôle : on ne passe pas de la métaphase à l'anaphase tant qu'un chromosome est décroché
  const aller = (k: number) => {
    const n = (k + list.length) % list.length
    if (mitose && decroche && list[n]?.name === 'Anaphase' && phase.name === 'Métaphase') { setBloque(true); return }
    setBloque(false); setIndex(n)
  }
  const choisirMode = (m: Mode) => { setMode(m); setIndex(0); setDecroche(false); setBloque(false) }
  useEffect(() => { if (phase.name !== 'Métaphase') setDecroche(false) }, [phase.name])

  // le récit guidé : quand la phase a fini de se jouer, on passe à la suivante après une pause
  const minuteur = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(minuteur.current), [])
  const finDePhase = () => {
    if (!joue) return
    if (mitose && decroche && phase.name === 'Métaphase') { setBloque(true); return }
    window.clearTimeout(minuteur.current)
    minuteur.current = window.setTimeout(() => {
      setIndex((k) => (k + 1 < list.length ? k + 1 : k))
      if (i + 1 >= list.length) setJoue(false)
    }, (PAUSE[phase.name] ?? 0.6) * 1000)
  }
  useEffect(() => { window.clearTimeout(minuteur.current) }, [i, mode, kingdom])

  const phrase = mitose ? (phase.name === 'Cytodiérèse' && kingdom === 'vegetal'
    ? 'Une plaque cellulaire se construit du centre vers la paroi et sépare les deux cellules.'
    : RECIT_MITOSE[phase.name] ?? phase.lede) : phase.lede

  return (
    <V3Frame>
      <Fond />
      <Scene>
        <Stage3D fit={false} controls background="#FBFAF7" className="h-full w-full">
          <DivisionScene key={mode + kingdom} scene={scene} kingdom={kingdom} onLabel={setLive} temps={phase.beats.length} onTemps={setTemps}
            decroche={decroche ? 2 : -1} onAccroches={(n, t) => setAcc([n, t])} onFin={finDePhase} />
        </Stage3D>
        <div className="pointer-events-none absolute left-2 top-1 max-w-[70%] font-mono text-[11px] text-ink-muted">{live}</div>
        <div className="pointer-events-none absolute bottom-2 left-2 font-mono text-[10.5px] text-ink-faint">rose / bleu : chromosomes de chaque parent · kinétochore rouge : libre, vert : accroché</div>
        {controle && (
          <div className="absolute right-2 top-2 z-10 w-[236px] border bg-[rgba(251,250,247,0.96)] px-3 py-2.5 shadow-[0_2px_10px_rgba(21,26,26,0.06)]"
            style={{ borderColor: acc[0] < acc[1] ? '#D4542A' : '#3FA27A' }}>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.1em]" style={{ color: acc[0] < acc[1] ? '#B8431F' : '#2E7D5B' }}>Point de contrôle</div>
            <div className="mt-0.5 text-[24px] font-bold leading-none text-ink">{acc[0]} / {acc[1]}</div>
            <div className="mt-1 text-[12px] leading-snug text-ink-soft">chromosomes accrochés <span className="text-ink-muted">(ici {acc[1]} ; 46 chez l’humain)</span></div>
            <div className="mt-1 text-[12px] font-medium" style={{ color: acc[0] < acc[1] ? '#B8431F' : '#2E7D5B' }}>
              {acc[0] < acc[1] ? 'l’anaphase attend le dernier' : 'feu vert : l’anaphase peut partir'}
            </div>
            {phase.name === 'Métaphase' && (
              <button type="button" onClick={() => { setDecroche((d) => !d); setBloque(false) }}
                className={`pointer-events-auto mt-2 w-full rounded-[2px] border px-2 py-1.5 text-[12px] ${decroche ? 'border-ink bg-ink text-canvas' : 'border-[#D4542A] text-[#B8431F]'}`}>
                {decroche ? 'Raccrocher le chromosome' : 'Décroche un chromosome'}
              </button>
            )}
          </div>
        )}
        {bloque && (
          <div role="status" className="absolute bottom-8 right-2 z-10 max-w-[340px] border border-[#D4542A] bg-[rgba(251,250,247,0.97)] px-3 py-2 text-[12.5px] leading-snug text-ink">
            <b className="text-[#B8431F]">Bloqué.</b> Un kinétochore libre émet le signal d’attente : tant qu’il n’est pas accroché, la séparation ne part pas. Raccroche-le pour continuer.
          </div>
        )}
      </Scene>

      <V3Header active="Division" meta={<span className="font-mono text-[12px] text-ink-muted">
        échelle 04 · {kingdom === 'vegetal' ? 'méristème racinaire' : mitose ? 'crypte intestinale' : 'gonade'}</span>} />

      <Rail fil={['Cellule', 'Division', mitose ? 'Mitose' : 'Méiose', phase.name]} actif={3} titre={phase.name} chapo={phase.lede}
        sources={<>
          <a href="https://doi.org/10.1002/1873-3468.13591" target="_blank" rel="noreferrer" className="underline">Hayward et al. 2019</a>{' · '}
          <a href="https://doi.org/10.1016/j.semcdb.2021.05.016" target="_blank" rel="noreferrer" className="underline">Barisic et al. 2021</a>{' · '}
          <a href="https://doi.org/10.1038/nrm2832" target="_blank" rel="noreferrer" className="underline">Walczak et al. 2010</a>
        </>}>
        <div className="flex flex-wrap gap-1.5">
          {(['mitose', 'meiose'] as Mode[]).map((m) => (
            <button key={m} type="button" onClick={() => choisirMode(m)} aria-pressed={mode === m}
              className={`rounded-[2px] border px-3 py-[6px] text-[12.5px] ${mode === m ? 'border-ink bg-ink text-canvas' : 'border-hairline-strong text-ink'}`}>{m === 'mitose' ? 'Mitose' : 'Méiose'}</button>
          ))}
          <span aria-hidden className="mx-0.5 w-px bg-hairline" />
          {(['animal', 'vegetal'] as Kingdom[]).map((k) => (
            <button key={k} type="button" onClick={() => setKingdom(k)} aria-pressed={kingdom === k}
              className={`rounded-[2px] border px-3 py-[6px] text-[12.5px] ${kingdom === k ? 'border-ink bg-ink text-canvas' : 'border-hairline-strong text-ink'}`}>{k === 'animal' ? 'Animal' : 'Végétal'}</button>
          ))}
        </div>
        <BlocRail titre="Ce qui se passe">
          <V3Beats beats={phase.beats} actif={temps} />
        </BlocRail>
        <BlocRail titre="Issue">
          <div className="text-[17px] font-semibold leading-tight tracking-[-0.02em] text-ink">{phase.outcome}</div>
          <p className="text-[12px] leading-normal text-ink-muted">{scene.cytokinesis && kingdom === 'vegetal'
            ? 'La plaque cellulaire se construit du centre vers la paroi ; le sillon animal se resserre de la paroi vers le centre.'
            : phase.outcomeNote}</p>
        </BlocRail>
        <BlocRail titre="Liens">
          <div className="flex flex-col gap-1">
            <Go to="/fonction/replication" dir="down" label="La réplication de l’ADN" className="text-[12.5px] text-accent">La réplication de l’ADN →</Go>
            <Go to="/molecule?niveau=4" dir="down" label="Le chromosome" className="text-[12.5px] text-accent">Le chromosome en détail →</Go>
            <Go to="/planche/divisions" dir="side" label="Les premières divisions" className="text-[12.5px] text-accent">Les premières divisions de l’embryon →</Go>
            <Go to="/developpement" dir="side" label="Du zygote au fœtus" className="text-[12.5px] text-accent">Du zygote au fœtus →</Go>
            <Go to="/planche/spermatogenese" dir="side" label="La méiose dans le testicule" className="text-[12.5px] text-accent">La méiose dans le testicule →</Go>
          </div>
        </BlocRail>
      </Rail>

      <BandeauRecit key={mode + kingdom} numero={String(i + 1).padStart(2, '0')} phrase={phrase}
        titreComprendre="Comprendre · ce que coûte une division"
        comprendre={<>
          <p className="text-[12.5px] leading-snug text-ink-soft">La phase S pèse {virgule(100 - bill.mShare)} % de la facture, environ {sci(bill.total)} ATP pour le cycle. Tout ce qui se voit au microscope tient dans les {virgule(bill.mShare)} % restants : la partie spectaculaire est bon marché.</p>
          <Bill mode={mode} index={i} />
          <p className="mt-2 text-[11.5px] leading-normal text-ink-muted">La part de la phase S est étayée (6 milliards de paires de bases à copier) ; la répartition entre les autres phases est modélisée, pas mesurée : d’où le fond ambre. Dans des cellules humaines filmées, de la rupture de l’enveloppe à l’anaphase, compter de l’ordre d’une demi-heure à trois quarts d’heure ; l’anaphase ne dure que quelques minutes.</p>
        </>}
        frise={list.map((p) => ({ court: p.name.replace('Prométaphase', 'Prométa.').replace('Cytodiérèse', 'Cytodiér.'), long: mitose ? RECIT_MITOSE[p.name] ?? p.lede : p.lede }))}
        etape={i} aller={aller}
        commandes={<>
          <button type="button" aria-label="Phase précédente" onClick={() => aller(i - 1)} className="rounded-[2px] border border-hairline-strong px-2 py-[5px] text-[12px]">←</button>
          <button type="button" onClick={() => setJoue((x) => !x)} className="rounded-[2px] border border-ink bg-ink px-3 py-[5px] text-[12px] text-canvas">{joue ? 'Pause' : 'Raconter'}</button>
          <button type="button" aria-label="Phase suivante" onClick={() => aller(i + 1)} className="rounded-[2px] border border-hairline-strong px-2 py-[5px] text-[12px]">→</button>
          <V3Vitesse />
        </>} />
    </V3Frame>
  )
}
