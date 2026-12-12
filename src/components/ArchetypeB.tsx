import { useEffect, useRef, useState } from 'react'
import { entry } from '@/lib/catalog'
import { initialState, plot, view, type BPage, type BState } from '@/lib/archetypeB'
import { Bench, Scene, Shots, Trace, Transport, Under } from '@/components/Bench'
import { COLORS, Caveat, KitHeading, Measure, Probe, RailSection, Slider } from '@/components/ui'

const BOX = { w: 900, low: 160, high: 26 }

export function ArchetypeB({ page }: { page: BPage }) {
  const meta = entry(page.id)
  const [s, setS] = useState<BState>(() => initialState(page))
  const playing = useRef(s.playing)
  playing.current = s.playing

  // Horloge : un pas toutes les 55 ms.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (playing.current) setS((prev) => ({ ...prev, t: prev.t + 1 }))
    }, 55)
    return () => window.clearInterval(timer)
  }, [])

  // Changer de page remet l'établi à zéro.
  useEffect(() => {
    setS(initialState(page))
  }, [page])

  const v = view(page, s)
  const { points, marks } = plot(page, s, v, BOX)

  return (
    <Bench
      left={
        <>
          <KitHeading
            eyebrow={`Kit ${meta.num} · ${meta.category}`}
            title={meta.title}
            lede={page.lede}
          />

          {page.knobs.map((k, i) => (
            <div key={k.label} className="flex flex-col gap-2">
              <Slider
                label={k.label}
                value={i === 0 ? s.a : s.b}
                onChange={(val) =>
                  setS((prev) => (i === 0 ? { ...prev, a: val } : { ...prev, b: val }))
                }
                max={k.max}
                step={k.step}
                unit={` ${k.unit}`}
                mark={k.mark}
              />
              <span className="text-[12px] leading-[1.4] text-ink-muted">
                {k.note(i === 0 ? s.a : s.b)}
              </span>
            </div>
          ))}

          <Shots
            shots={page.shots}
            fired={v.has}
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
          tag={page.sceneTag(v)}
          readout={`${page.unitLabel} ${Math.round(v.now)} %`}
          readoutHot={v.now > 60}
        >
          {meta.image && (
            <img
              src={meta.image}
              alt={meta.alt}
              className="max-h-[82%] max-w-[86%] object-contain transition-transform duration-500"
              style={{ transform: `scale(${(0.9 + v.now / 400).toFixed(3)})` }}
            />
          )}
        </Scene>
      }
      under={
        <Under
          title={page.traceLabel}
          note={`t = ${(s.t * page.tick).toFixed(1)} ${page.timeUnit} · ${Math.round(v.now)} % · cible ${Math.round(v.target)} %`}
        >
          <Trace
            points={points}
            marks={marks}
            axis={page.axis}
            ariaLabel={`${page.traceLabel} : ${Math.round(v.now)} pour cent`}
          />
        </Under>
      }
      right={
        <>
          <RailSection title="Ce que montre le tracé" first>
            <p className="m-0 text-[14px] leading-[1.55]">{page.reading(v)}</p>
          </RailSection>

          <RailSection title="Mesures">
            <div className="flex flex-col gap-3">
              {page.stats.map((st) => (
                <Measure key={st.label} label={st.label} value={st.value(v)} />
              ))}
            </div>
          </RailSection>

          <RailSection title="À vérifier toi-même">
            <div className="flex flex-col gap-2.5">
              {page.probes.map((p) => (
                <Probe key={p.text} text={p.text} done={p.done(v)} />
              ))}
            </div>
          </RailSection>

          <Caveat>{page.caveat}</Caveat>
        </>
      }
    />
  )
}

export { COLORS }
