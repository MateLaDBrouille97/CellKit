import { useEffect, useRef, useState } from 'react'
import { entry } from '@/lib/catalog'
import { KitVivant } from '@/components/kits/KitVivant'
import { Bench, Scene, Shots, Trace, Transport, Under } from '@/components/Bench'
import { COLORS, Caveat, KitHeading, Measure, Probe, RailSection, Slider } from '@/components/ui'

/** Le neurone garde une logique propre à l'intérieur de l'archétype B : son
 *  tracé est un train de potentiels, pas un palier qui se déplace. Ce sont les
 *  coordonnées du tracé, en pixels, qui portent le modèle — repos, seuil, pic. */
const W = 900
const SPAN = 220
const REST = 152
const THRESH = 120
const PEAK = 26

const DRUGS = [
  { id: 'ttx', label: 'Bloqueur des canaux Na⁺', color: '#C0542F' },
  { id: 'k', label: 'Ralentisseur des canaux K⁺', color: '#B07A1F' },
  { id: 'syn', label: 'Antagoniste des récepteurs', color: '#4F3F7A' },
]

interface State {
  stim: number
  myel: number
  playing: boolean
  t: number
  events: { id: string; t: number }[]
}

const INITIAL: State = { stim: 85, myel: 100, playing: true, t: 0, events: [] }

export function Neurone() {
  const meta = entry('neurone')
  const [s, setS] = useState<State>(INITIAL)
  const playing = useRef(s.playing)
  playing.current = s.playing

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (playing.current) setS((prev) => ({ ...prev, t: prev.t + 1 }))
    }, 55)
    return () => window.clearInterval(timer)
  }, [])

  const has = (id: string) => s.events.some((e) => e.id === id)
  const blocked = has('ttx')
  const slowed = has('k')
  const noSyn = has('syn')
  const supra = s.stim >= 60 && !blocked

  // Période entre deux potentiels : plus le stimulus est fort, plus ils se
  // rapprochent — mais l'amplitude, elle, ne change pas.
  const period = supra ? Math.max(14, 56 - (s.stim - 60) * 0.34) * (slowed ? 1.8 : 1) : 0

  const vmAt = (k: number) => {
    const ev = s.events.filter((e) => e.t <= k)
    if (ev.some((e) => e.id === 'ttx')) return REST
    if (s.stim < 60) return REST - (s.stim / 60) * (REST - THRESH) * 0.75
    const slow = ev.some((e) => e.id === 'k')
    const per = Math.max(14, 56 - (s.stim - 60) * 0.34) * (slow ? 1.8 : 1)
    const ph = k % per
    const width = slow ? 9 : 5
    if (ph < width) {
      const u = ph / width
      return REST + (PEAK - REST) * Math.sin(u * Math.PI) * (slow ? 0.92 : 1)
    }
    if (ph < width + 5) return REST + 10 * ((ph - width) / 5)
    return REST
  }

  const t0 = Math.max(0, s.t - SPAN)
  const pts: string[] = []
  for (let k = t0; k <= s.t; k++) pts.push(`${(((k - t0) / SPAN) * W).toFixed(1)},${vmAt(k).toFixed(1)}`)

  const vmNow = vmAt(s.t)
  const mv = Math.round(-70 + ((REST - vmNow) / (REST - PEAK)) * 110)
  const spikes = supra ? Math.floor(s.t / period) : 0
  const rate = supra ? Math.round(2500 / period) : 0
  // Conduction : de 0,5 à 100 m/s selon la myéline, en puissance et non en droite.
  const speed = (0.5 * Math.pow(200, s.myel / 100)).toFixed(1)

  const marks = s.events
    .filter((e) => e.t >= t0)
    .map((e) => {
      const d = DRUGS.find((x) => x.id === e.id)!
      const x = ((e.t - t0) / SPAN) * W
      return { id: e.id, x, tx: Math.min(W - 160, x + 6), color: d.color, label: d.label }
    })

  const reading = blocked
    ? "Le bloqueur empêche les canaux sodium de s'ouvrir : la membrane reste au repos, quelle que soit la force du stimulus. C'est le principe des anesthésiques locaux."
    : !supra
      ? "Sous le seuil, la membrane se dépolarise un peu puis revient au repos. Rien ne part : il n'y a pas de demi-potentiel d'action."
      : slowed
        ? 'Les canaux potassium se referment plus lentement : chaque potentiel dure plus longtemps, donc il y en a moins par seconde.'
        : noSyn
          ? "Les potentiels continuent d'arriver au bout de l'axone, mais la cellule d'en face ne répond plus : le message s'arrête au dernier maillon."
          : 'Au-dessus du seuil, les potentiels se succèdent. Monte encore le stimulus : regarde bien s’ils grandissent, ou seulement s’ils se rapprochent.'

  return (
    <Bench
      left={
        <>
          <KitHeading
            eyebrow={`Kit ${meta.num} · ${meta.category}`}
            title={meta.title}
            lede="Monte le stimulus jusqu’au seuil, puis dépasse-le largement. Compare la hauteur des pics et leur espacement."
          />

          <Slider
            label="Stimulus"
            value={s.stim}
            onChange={(v) => setS((prev) => ({ ...prev, stim: v }))}
            max={160}
            step={5}
            unit=" pA"
            mark={{ at: 60, label: 'seuil' }}
          />

          <div className="flex flex-col gap-2">
            <Slider
              label="Myéline"
              value={s.myel}
              onChange={(v) => setS((prev) => ({ ...prev, myel: v }))}
              step={10}
              unit=" %"
            />
            <span className="text-[12px] leading-[1.4] text-ink-muted">
              {s.myel >= 80
                ? 'Gaine intacte : le signal saute de nœud en nœud.'
                : s.myel >= 30
                  ? 'Gaine abîmée : le courant fuit entre les nœuds.'
                  : 'Axone nu : conduction lente et peu fiable.'}
            </span>
          </div>

          <Shots
            shots={DRUGS}
            fired={has}
            onFire={(id) =>
              setS((prev) =>
                prev.events.some((e) => e.id === id)
                  ? prev
                  : { ...prev, events: [...prev.events, { id, t: prev.t }] },
              )
            }
          />

          <Transport
            playing={s.playing}
            onToggle={() => setS((prev) => ({ ...prev, playing: !prev.playing }))}
            onReset={() => setS((prev) => ({ ...prev, t: 0, events: [], playing: true }))}
          />
        </>
      }
      scene={
        <Scene
          tag={
            blocked
              ? 'Conduction bloquée'
              : supra
                ? 'Potentiels en route le long de l’axone'
                : 'Membrane au repos'
          }
          readout={`Vm ${mv} mV`}
          readoutHot={mv > -40}
        >
          <KitVivant id="neurone" vue={{ periode: period, myeline: s.myel, recepteurs: !noSyn, joue: s.playing }} />
        </Scene>
      }
      under={
        <Under
          title="Potentiel de membrane"
          note={`t = ${(s.t * 0.4).toFixed(1)} ms · ${spikes} potentiel(s) · ${rate} Hz`}
        >
          <Trace
            points={pts.join(' ')}
            marks={marks}
            axis={['−70 mV', '−55', '+40']}
            ariaLabel={`Tracé du potentiel de membrane, ${spikes} potentiels`}
          />
        </Under>
      }
      right={
        <>
          <RailSection title="Ce que montre le tracé" first>
            <p className="m-0 text-[14px] leading-[1.55]">{reading}</p>
          </RailSection>

          <RailSection title="Mesures">
            <div className="flex flex-col gap-3">
              <Measure label="Repos" value="−70 mV" />
              <Measure label="Seuil" value="−55 mV" />
              <Measure
                label="Amplitude du pic"
                value={supra ? '110 mV' : '—'}
                color={supra ? COLORS.ink : COLORS.muted}
              />
              <Measure label="Fréquence" value={supra ? `${rate} Hz` : '0 Hz'} />
              <Measure label="Vitesse de conduction" value={`${speed} m/s`} />
            </div>
          </RailSection>

          <RailSection title="À vérifier toi-même">
            <div className="flex flex-col gap-2.5">
              <Probe
                text="Au-dessus du seuil, un stimulus plus fort donne des potentiels plus rapprochés, pas plus hauts."
                done={s.stim > 110}
              />
              <Probe text="Sous 60 pA, il ne se passe rien du tout." done={s.stim < 60} />
              <Probe
                text="Avec le bloqueur sodium, la force du stimulus ne change plus rien."
                done={blocked}
              />
              <Probe text="Sans myéline, la vitesse tombe sous 5 m/s." done={s.myel <= 40} />
            </div>
          </RailSection>

          <Caveat>
            Amplitude et seuil sont ceux d’un neurone typique. La vitesse va de moins d’un mètre
            par seconde sur un axone nu à une centaine sur un gros axone myélinisé.
          </Caveat>
        </>
      }
    />
  )
}
