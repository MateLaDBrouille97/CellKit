import { useState } from 'react'
import { entry } from '@/lib/catalog'
import {
  CUT_THRESHOLD,
  PRESETS,
  outcome,
  reading,
  view,
  type CrisprState,
} from '@/lib/crispr'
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
  Toggle,
  levelColor,
} from '@/components/ui'

export function Crispr() {
  const meta = entry('crispr')
  const [s, setS] = useState<CrisprState>({ guide: '', pam: true, template: true })
  const v = view(s)
  const out = outcome(v)

  return (
    <Bench
      left={
        <>
          <KitHeading
            eyebrow={`Kit ${meta.num} · ${meta.category}`}
            title={meta.title}
            lede="Écris les vingt lettres du guide. La Cas9 ira là où il l’emmène — si elle y trouve de quoi s’ancrer."
          />

          <div className="flex flex-col gap-2">
            <label htmlFor="guide" className="text-[13px] font-medium">
              ARN guide · 5′ → 3′
            </label>
            <textarea
              id="guide"
              rows={3}
              value={s.guide}
              placeholder="Tape A, C, G, T…"
              onChange={(e) => setS((prev) => ({ ...prev, guide: e.target.value }))}
              className="resize-y rounded-[3px] border border-hairline-strong bg-canvas px-[11px] py-2.5 font-mono text-[13.5px] tracking-[1.5px]"
              spellCheck={false}
            />
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="control !min-h-[38px] !px-[11px] !py-[7px] text-[12.5px]"
                  data-active={v.guide === p.guide}
                  onClick={() => setS((prev) => ({ ...prev, guide: p.guide }))}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium">Conditions</span>
            <Toggle
              label="Motif PAM présent"
              hint="Court motif que la Cas9 doit trouver à côté de la cible"
              state={s.pam ? 'oui' : 'non'}
              active={s.pam}
              onClick={() => setS((prev) => ({ ...prev, pam: !prev.pam }))}
            />
            <Toggle
              label="Modèle de réparation fourni"
              hint="Sans lui, la cellule recolle au jugé"
              state={s.template ? 'oui' : 'non'}
              active={s.template}
              onClick={() => setS((prev) => ({ ...prev, template: !prev.template }))}
            />
          </div>

          <Outcome
            tag={out.tag}
            text={out.text}
            color={v.cuts ? (v.offCuts ? COLORS.warn : COLORS.success) : COLORS.accent}
          />
        </>
      }
      scene={
        <Scene
          tag={
            !s.pam
              ? 'Pas de PAM : la Cas9 ne s’ancre pas'
              : v.cuts
                ? 'Double brin coupé'
                : 'Cas9 en recherche le long de l’ADN'
          }
          readout={`accord ${v.score} %`}
          readoutHot={v.cuts}
        >
          <img
            src={meta.image!}
            alt={meta.alt}
            className="max-h-[80%] max-w-[84%] object-contain"
            style={{ opacity: s.pam ? 1 : 0.7 }}
          />
        </Scene>
      }
      under={
        <Under
          title="Appariement sur le site visé"
          note={`${v.on.seedMiss} dans le germe · ${v.on.distalMiss} plus loin`}
        >
          <div className="flex flex-col gap-4">
            {/* Alignement base à base : le germe est marqué sous les douze
                bases voisines du PAM. */}
            <div className="flex flex-wrap items-end gap-px">
              {v.on.bases.map((b, i) => (
                <span key={i} className="flex flex-col items-center">
                  <span
                    className="grid h-[30px] w-[26px] place-items-center font-mono text-[13px]"
                    style={{
                      background: b.ok ? (b.seed ? '#CFE3D8' : '#E3EDE7') : '#F2CFC2',
                      color: b.ok ? COLORS.ink : '#9A3A18',
                    }}
                  >
                    {b.guide}
                  </span>
                  <span className="grid h-[24px] w-[26px] place-items-center bg-[#EDEAE1] font-mono text-[13px] text-ink-soft">
                    {b.target}
                  </span>
                  <span
                    className="font-mono text-[9px]"
                    style={{ color: b.seed ? COLORS.success : 'transparent' }}
                  >
                    germe
                  </span>
                </span>
              ))}
              <span className="ml-2 flex flex-col items-center">
                <span
                  className="grid h-[30px] w-[58px] place-items-center font-mono text-[12px]"
                  style={{
                    background: s.pam ? '#F6E6C8' : '#F2CFC2',
                    color: s.pam ? '#6B4E14' : '#9A3A18',
                  }}
                >
                  {s.pam ? '…TGG' : '…TAC'}
                </span>
                <span className="font-mono text-[9px] text-ink-faint">PAM</span>
              </span>
            </div>

            <div className="flex flex-wrap gap-5">
              <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
                <Label>Site visé</Label>
                <Bar value={v.score} color={levelColor(v.score)} />
              </div>
              <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
                <Label>Site ressemblant ailleurs dans le génome</Label>
                <Bar
                  value={v.offScore}
                  color={v.offScore >= CUT_THRESHOLD ? COLORS.accent : '#A0A6A3'}
                />
              </div>
            </div>
          </div>
        </Under>
      }
      right={
        <>
          <RailSection title="Ce qui se passe" first>
            <p className="m-0 text-[14px] leading-[1.55]">{reading(v)}</p>
          </RailSection>

          <RailSection title="Mesures">
            <div className="flex flex-col gap-3">
              <Measure
                label="Erreurs dans le germe"
                value={`${v.on.seedMiss} / 12`}
                color={v.on.seedMiss ? COLORS.accent : COLORS.success}
              />
              <Measure
                label="Erreurs plus loin"
                value={`${v.on.distalMiss} / 8`}
                color={v.on.distalMiss ? COLORS.warn : COLORS.success}
              />
              <Measure
                label="Risque hors cible"
                value={v.offScore >= CUT_THRESHOLD ? 'élevé' : v.offScore >= 40 ? 'modéré' : 'faible'}
                color={v.offScore >= CUT_THRESHOLD ? COLORS.accent : COLORS.success}
              />
              <Measure
                label="Réparation"
                value={s.template ? 'sur modèle' : 'au jugé'}
                color={s.template ? COLORS.success : COLORS.warn}
              />
              <Measure label="Longueur du guide" value={`${v.length} / 20 nt`} />
            </div>
          </RailSection>

          <RailSection title="À vérifier toi-même">
            <div className="flex flex-col gap-2.5">
              <Probe text="Un guide parfait ne coupe rien sans PAM." done={!s.pam} />
              <Probe
                text="Les erreurs dans le germe font tout échouer."
                done={v.on.seedMiss > 0 && v.length === 20}
              />
              <Probe
                text="Les erreurs loin du PAM sont tolérées — y compris ailleurs."
                done={v.on.distalMiss > 0 && v.offScore >= CUT_THRESHOLD}
              />
              <Probe text="Sans modèle, la réparation perd des bases." done={!s.template} />
            </div>
          </RailSection>

          <Caveat>
            Les douze bases voisines du PAM forment la région germe : c’est là que les erreurs
            comptent. Plus loin, elles sont souvent tolérées — d’où les coupures hors cible.
          </Caveat>
        </>
      }
    />
  )
}

export { Num }
