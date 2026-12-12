import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Stage3D } from '@/components/Stage3D'
import { DivisionScene } from '@/components/DivisionScene'
import {
  V3Bar, V3Beats, V3Legende, V3Frame, V3Header, V3Panel, V3Pill, V3Strip, V3Vitesse, Fleche,
} from '@/components/V3Shell'
import {
  billFor, phasesOf, sceneFor, sci, type Kingdom, type Mode,
} from '@/lib/division'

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
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2.5 block w-full" role="img"
      aria-label={`Facture cumulée : la phase S représente ${(100 - bill.mShare).toFixed(1)} % du total.`}>
      {/* La division : tout ce qui se voit au microscope tient dans cette bande. */}
      <rect x={x(1) + 2} y={T} width={PW - band - 2} height={PH} fill="#A8761F" opacity={0.1} />
      <rect x={x(1)} y={T} width={2} height={PH} fill="#F4F2EC" />
      {[0, 0.25, 0.5, 0.75].map((f) => (
        <g key={f}>
          <line x1={L} x2={W - R} y1={T + PH - f * PH} y2={T + PH - f * PH}
            stroke="rgb(21 26 26 / 0.12)" strokeWidth={1} />
          <text x={L - 6} y={T + PH - f * PH + 3} textAnchor="end" fontSize={8.5} fill="#8A908D"
            className="font-mono">{f === 0 ? '0' : `${Math.round((f * bill.total) / 1e9)}G`}</text>
        </g>
      ))}
      <path d={`${line}L${x(bill.costs.length).toFixed(1)} ${y(0)}Z`} fill="#4F3F7A" opacity={0.1} />
      <path d={line} fill="none" stroke="#4F3F7A" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(index + 1)} cy={y(bill.cumulative[index])} r={6} fill="#F4F2EC" />
      <circle cx={x(index + 1)} cy={y(bill.cumulative[index])} r={4} fill="#D4542A" />
      <text x={(x(1) + x(bill.costs.length)) / 2} y={T + PH - 6} textAnchor="middle" fontSize={8.5} fill="#A8761F">
        division · {bill.mShare.toFixed(1)} %
      </text>
      {list.map((p, k) => (
        <text key={p.n} x={x(k) + band / 2} y={H - 8} textAnchor="middle" fontSize={8}
          fill={k === index ? '#151A1A' : '#8A908D'} className="font-mono">{p.n}</text>
      ))}
    </svg>
  )
}

export function Division() {
  // on peut arriver d'un tissu, sur la cellule qu'on a cliquée : ?mode=…&regne=…&phase=…
  const [params] = useSearchParams()
  const m0: Mode = params.get('mode') === 'meiose' ? 'meiose' : 'mitose'
  const [mode, setMode] = useState<Mode>(m0)
  const [kingdom, setKingdom] = useState<Kingdom>(params.get('regne') === 'vegetal' ? 'vegetal' : 'animal')
  const [index, setIndex] = useState(() => Math.max(0, phasesOf(m0).findIndex((p) => p.name === params.get('phase'))))

  const list = phasesOf(mode)
  const i = Math.min(index, list.length - 1)
  const phase = list[i]
  const scene = useMemo(() => sceneFor(phase, kingdom), [phase, kingdom])
  const bill = useMemo(() => billFor(mode), [mode])

  const [live, setLive] = useState('')
  const [temps, setTemps] = useState(0)
  const pick = (m: Mode) => { setMode(m); setIndex(0) }

  return (
    <V3Frame>
      <div className="absolute inset-0">
        <Stage3D fit={false} controls background="#FBFAF7" className="h-full w-full">
          <DivisionScene scene={scene} kingdom={kingdom} onLabel={setLive} temps={phase.beats.length} onTemps={setTemps} />
        </Stage3D>
        {/* ce que la scène montre à l'instant : sous-étape, structure */}
        <V3Legende couleur="#6B716E" tete="En ce moment" actions={<><span className="font-mono text-[10px] text-ink-faint">rose / bleu : chromosomes de chaque parent · kinétochore rouge : non attaché, vert : attaché</span><V3Vitesse /></>}>
          {live}
        </V3Legende>
      </div>

      <V3Header
        active="Division"
        meta={
          <span className="font-mono text-[12px] text-ink-muted">
            échelle 04 · {kingdom === 'vegetal' ? 'méristème racinaire' : mode === 'mitose' ? 'crypte intestinale' : 'gonade'}
          </span>
        }
      />

      <V3Panel side="left">
        <div className="flex items-baseline justify-between font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink-muted">
          <span>{mode === 'mitose' ? 'Mitose' : 'Méiose'}</span>
          <span>{phase.n} / 0{list.length}</span>
        </div>
        <h1 className="mt-2 text-[27px] font-bold leading-[1.05] tracking-[-0.03em] text-ink">{phase.name}</h1>
        <p className="mt-2 text-[13.5px] leading-normal text-ink-soft">{phase.lede}</p>

        <div className="mt-4 border-t border-hairline pt-3.5">
          <div className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Ce qui se passe</div>
          <V3Beats beats={phase.beats} actif={temps} />
        </div>

        <div className="mt-4 border-t border-hairline pt-3.5">
          <div className="mb-1 text-[12px] text-ink-muted">Issue</div>
          <div className="text-[20px] font-semibold leading-tight tracking-[-0.02em] text-ink">{phase.outcome}</div>
          <p className="mt-1.5 text-[12.5px] leading-normal text-ink-muted">
            {scene.cytokinesis && kingdom === 'vegetal'
              ? 'La plaque cellulaire se construit du centre vers la paroi ; le sillon animal se resserre de la paroi vers le centre. Sens inverse, mécanisme sans rapport.'
              : phase.outcomeNote}
          </p>
        </div>

        <div className="mt-4 border-t border-hairline pt-3">
          <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Dans le vivant</div>
          {([['/chromosome', 'Le chromosome en détail'], ['/planche/divisions', 'Les premières divisions de l’embryon'], ['/planche/spermatogenese', 'La méiose dans le testicule'], ['/planche/ovocytes', 'La méiose dans l’ovaire'], ['/planche/pollen', 'La méiose dans l’anthère du lis']] as [string, string][]).map(([to, l]) => (
            <Link key={to} to={to} className="mt-1 flex items-center gap-1.5 text-[12.5px] text-accent">{l}<Fleche taille="s" /></Link>
          ))}
        </div>
      </V3Panel>

      <V3Panel side="right" width={356}>
        <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Facture de la division</div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-[25px] font-semibold leading-none text-ink">{sci(bill.total)}</span>
          <span className="text-[11.5px] text-ink-muted">ATP pour le cycle entier</span>
        </div>

        <Bill mode={mode} index={i} />

        <p className="mt-2 text-[12px] leading-normal text-ink-soft">
          La phase S pèse {(100 - bill.mShare).toFixed(1)} % du total. Tout ce qui se voit au microscope —
          condensation, fuseau, séparation — tient dans les {bill.mShare.toFixed(1)} % restants. C’est le
          même enseignement que le cycle sécrétoire : la partie spectaculaire est bon marché.
        </p>

        <div className="mt-3.5 flex flex-col gap-0.5 border-t border-hairline pt-3.5">
          {list.map((p, k) => (
            <div key={p.n} className="flex justify-between gap-2.5 rounded-[2px] px-[7px] py-1.5"
              style={{ background: k === i ? 'var(--color-well)' : 'transparent' }}>
              <span className="text-[12.5px]" style={{ color: k === i ? '#151A1A' : '#4A514E', fontWeight: k === i ? 600 : 400 }}>
                {p.n} · {p.name}
              </span>
              <span className="font-mono text-[11.5px]" style={{ color: k === 0 ? '#4F3F7A' : '#A8761F' }}>
                {sci(bill.costs[k])}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-3 border-t border-hairline pt-3 text-[11.5px] leading-normal text-ink-soft">
          Durées : dans des cellules humaines HeLa filmées, de la rupture de l’enveloppe à l’anaphase, compter de l’ordre
          d’une demi-heure à trois quarts d’heure ; l’anaphase elle-même ne dure que quelques minutes. La prophase I d’un
          spermatocyte humain dure, elle, des jours. Représentation d’après{' '}
          <a className="text-accent" href="https://doi.org/10.1038/nrm2832" target="_blank" rel="noreferrer">Walczak et al. 2010</a>,{' '}
          <a className="text-accent" href="https://doi.org/10.1016/j.devcel.2004.06.006" target="_blank" rel="noreferrer">Meraldi et al. 2004</a>,{' '}
          <a className="text-accent" href="https://doi.org/10.1002/wdev.186" target="_blank" rel="noreferrer">Lipka et al. 2015</a>,{' '}
          <a className="text-accent" href="https://doi.org/10.1146/annurev.cellbio.19.111301.155141" target="_blank" rel="noreferrer">Page &amp; Hawley 2004</a>.
        </p>
        <p className="mt-3 border-t border-hairline pt-3 text-[11.5px] leading-normal text-ink-faint">
          La phase S est étayée : 6 milliards de paires de bases diploïdes, soit 1,2 × 10¹⁰ nucléotides à
          2 ATP la liaison, plus les amorces et la ligature. Le total de la division, environ 10⁸ ATP, repose
          sur une source faible, et sa répartition entre phases est modélisée, pas mesurée — c’est pourquoi
          elle est sur fond ambre.
          {mode === 'meiose' &&
            ` En méiose, cette facture donne ${bill.cells} cellules au lieu de 2 : la réplication revient deux fois moins cher par cellule produite.`}
        </p>
      </V3Panel>

      <V3Bar>
        <V3Pill on={mode === 'mitose'} onClick={() => pick('mitose')}>Mitose</V3Pill>
        <V3Pill on={mode === 'meiose'} onClick={() => pick('meiose')}>Méiose</V3Pill>
        <span aria-hidden className="mx-1 h-[22px] w-px bg-hairline" />
        <V3Pill on={kingdom === 'animal'} onClick={() => setKingdom('animal')}>Animal</V3Pill>
        <V3Pill on={kingdom === 'vegetal'} onClick={() => setKingdom('vegetal')}>Végétal</V3Pill>
        <span aria-hidden className="mx-1 h-[22px] w-px bg-hairline" />
        <V3Pill onClick={() => setIndex(Math.max(0, i - 1))}><span className="flex h-[16px] items-center" aria-label="Phase précédente"><Fleche sens="gauche" taille="s" /></span></V3Pill>
        <V3Pill tone="go" onClick={() => setIndex(Math.min(list.length - 1, i + 1))}><span className="inline-flex items-center gap-2 whitespace-nowrap"><span className="max-[1439px]:hidden">Phase suivante</span><span className="min-[1440px]:hidden">Suivante</span><Fleche taille="s" /></span></V3Pill>
        <span aria-hidden className="mx-1 h-[22px] w-px bg-hairline" />
      </V3Bar>

      <V3Strip
        grow
        items={list.map((p, k) => ({
          key: p.n,
          n: p.n,
          label: p.name,
          under: k === 0 ? '#4F3F7A' : '#A8761F',
          on: k === i,
          onPick: () => setIndex(k),
        }))}
      />
    </V3Frame>
  )
}
