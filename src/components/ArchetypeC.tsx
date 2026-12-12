import { useEffect, useState } from 'react'
import { entry } from '@/lib/catalog'
import { view, type CPage } from '@/lib/archetypeC'
import { Bench, Scene, Under } from '@/components/Bench'
import {
  Bar,
  COLORS,
  Caveat,
  KitHeading,
  Label,
  Measure,
  Num,
  Outcome,
  Probe,
  RailSection,
  levelColor,
} from '@/components/ui'

export function ArchetypeC({ page }: { page: CPage }) {
  const meta = entry(page.id)
  const [c, setC] = useState<number[]>(() => page.defaults.slice())

  // Changer de page reprend les choix par défaut de la nouvelle.
  useEffect(() => {
    setC(page.defaults.slice())
  }, [page])

  const v = view(page, c)
  const pick = (gi: number, oi: number) => setC((prev) => prev.map((x, i) => (i === gi ? oi : x)))

  return (
    <Bench
      left={
        <>
          <KitHeading
            eyebrow={`Kit ${meta.num} · ${meta.category}`}
            title={meta.title}
            lede={page.lede}
          />

          {page.groups.map((g, gi) => (
            <div key={g.label} className="flex flex-col gap-2">
              <span className="text-[13px] font-medium">{g.label}</span>
              <div className="flex flex-col gap-1.5">
                {g.options.map((o, oi) => {
                  const on = c[gi] === oi
                  return (
                    <button
                      key={o.label}
                      type="button"
                      className="control"
                      aria-pressed={on}
                      style={on ? { borderColor: o.color } : undefined}
                      onClick={() => pick(gi, oi)}
                    >
                      <span
                        aria-hidden
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ background: on ? o.color : 'rgba(21,26,26,0.18)' }}
                      />
                      <span className="flex-1 text-[13px]">{o.label}</span>
                      <Num className="text-[11.5px]" style={{ color: on ? o.color : COLORS.faint }}>
                        {o.score} %
                      </Num>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}

          <Outcome
            tag={v.bound ? 'Emboîtement' : 'Pas d’emboîtement'}
            text={page.verdict(v)}
            color={v.bound ? COLORS.success : COLORS.accent}
          />
        </>
      }
      scene={
        <Scene tag={page.sceneTag(v)} readout={`affinité ${v.aff} %`} readoutHot={v.bound}>
          <img
            src={meta.image!}
            alt={meta.alt}
            className="max-h-[80%] max-w-[84%] object-contain transition-transform duration-500"
            style={{
              // L'emboîtement se voit : la pièce se rapproche de sa cible.
              transform: `scale(${(0.86 + v.aff / 320).toFixed(3)})`,
              opacity: v.bound ? 1 : 0.78,
            }}
          />
        </Scene>
      }
      under={
        <Under title={page.fitLabel} note={`seuil d’emboîtement ${page.threshold} %`}>
          <div className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between">
                <span className="text-[12.5px]">
                  {page.probeName} contre {page.targetName}
                </span>
                <Num className="text-[13px]" style={{ color: levelColor(v.aff) }}>
                  {v.aff} %
                </Num>
              </div>
              <Bar value={v.aff} />
            </div>
            {/* Les trois contributions côte à côte : leur produit fait l'affinité. */}
            <div className="flex flex-wrap gap-5">
              {v.contrib.map((k) => (
                <div key={k.label} className="flex min-w-[150px] flex-1 flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <Label>{k.label}</Label>
                    <Num className="text-[12px]" style={{ color: k.color }}>
                      {k.score} %
                    </Num>
                  </div>
                  <Bar value={k.score} color={k.color} />
                </div>
              ))}
            </div>
            <p className="m-0 text-[12px] leading-[1.45] text-ink-faint">
              Les trois se multiplient : un seul mauvais choix suffit à faire tomber l’ensemble.
            </p>
          </div>
        </Under>
      }
      right={
        <>
          <RailSection title="Ce qui se passe" first>
            <p className="m-0 text-[14px] leading-[1.55]">{page.reading(v)}</p>
          </RailSection>

          <RailSection title="Mesures">
            <div className="flex flex-col gap-3">
              <Measure label="Affinité" value={`${v.aff} %`} color={levelColor(v.aff)} />
              <Measure
                label="Seuil"
                value={`${page.threshold} %`}
              />
              <Measure
                label="Maillon le plus faible"
                value={
                  v.contrib.reduce((lo, k) => (k.score < lo.score ? k : lo), v.contrib[0]).label
                }
              />
              <Measure
                label="Issue"
                value={v.bound ? 'liaison établie' : 'pas de liaison'}
                color={v.bound ? COLORS.success : COLORS.accent}
              />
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
