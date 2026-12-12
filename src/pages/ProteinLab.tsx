import { Fleche } from '@/components/V3Shell'
import { useMemo } from 'react'
import { Stage3D } from '@/components/Stage3D'
import { DnaHelix } from '@/components/DnaHelix'
import { ProteinMesh } from '@/components/ProteinMesh'
import { Advance, Caveat, Choice, Label, Legend, Note, Panel } from '@/components/ui'
import { useCellKit } from '@/store'
import {
  AA_COLORS,
  AA_CLASS_LABELS,
  AA_NAMES,
  AA_SHORT,
  BASE_COLORS,
  COMPLEMENT,
  PRESET_SEQUENCES,
  RNA_COMPLEMENT,
  SS_COLORS,
  foldProtein,
  gcContent,
  templateStrand,
  toMrna,
  translate,
  translateCodon,
} from '@/lib/genetics'

const STAGES = [
  { n: 1, label: 'ADN', where: 'Noyau · double hélice' },
  { n: 2, label: 'Transcription', where: 'Noyau → ARNm' },
  { n: 3, label: 'Traduction', where: 'Cytoplasme · ribosome' },
  { n: 4, label: 'Repliement', where: 'Protéine 3D' },
] as const

const ZOOM = [
  ['Cellule', '×1 000'],
  ['Noyau', '×5 000'],
  ['Chromatine', '×200 000'],
  ['Double hélice', '×2 000 000'],
  ['Ribosome', '×1 000 000'],
  ['Protéine', '×10 000 000'],
]

function BaseChip({ letter, dim = false }: { letter: string; dim?: boolean }) {
  return (
    <span
      className="grid h-6 w-[22px] place-items-center rounded font-mono text-[12px]"
      style={{ background: `${BASE_COLORS[letter] ?? '#ccc'}33`, opacity: dim ? 0.45 : 1 }}
    >
      {letter}
    </span>
  )
}

export function ProteinLab() {
  const { sequence, setSequence, stage, setStage, ribosome, setRibosome, conditions, setCondition } =
    useCellKit()

  const { protein, stopped, warning } = useMemo(() => translate(sequence), [sequence])
  const fold = useMemo(() => foldProtein(protein, conditions), [protein, conditions])
  const mrna = toMrna(sequence)
  const template = templateStrand(sequence)
  const codonCount = Math.floor(sequence.length / 3)
  const readPosition = Math.min(ribosome, protein.length)

  const codons = useMemo(
    () =>
      Array.from({ length: Math.min(codonCount, protein.length + 1) }, (_, i) => {
        const dna = sequence.slice(i * 3, i * 3 + 3)
        return { rna: toMrna(dna), aa: translateCodon(dna) }
      }),
    [sequence, codonCount, protein.length],
  )

  const current = codons[readPosition]
  const anticodon = current ? current.rna.split('').map((b) => RNA_COMPLEMENT[b]).join('') : '—'

  const zoomActive = stage === 3 ? 4 : stage === 4 ? 5 : 3

  return (
    <div className="flex flex-col gap-5 px-7 py-6">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-iris-soft px-4.5 py-3.5">
        <span className="flex flex-[1_1_420px] flex-col gap-1">
          <Label>Atelier réservé aux structures à noyau</Label>
          <span className="text-[13px] leading-relaxed text-ink-soft">
            Ici l’ADN est transcrit <strong>dans le noyau</strong>, l’ARNm en sort par un pore, puis il est
            traduit dans le cytoplasme. Les kits sans noyau — bactérie, virus, mitochondrie, chloroplaste —
            ont leur propre voie : transcription et traduction y sont couplées.
          </span>
        </span>
        <span className="flex flex-wrap gap-1.5">
          {['Cellule animale', 'Insuline', 'Anticorps', 'Neurone', 'CRISPR-Cas9'].map((h) => (
            <span key={h} className="rounded-full bg-white px-3 py-1.5 text-[12px] text-[#4f3f7a]">
              {h}
            </span>
          ))}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Label>Zoom</Label>
        {ZOOM.map(([label, mag], i) => (
          <div
            key={label}
            className="flex items-center gap-2 rounded-full border border-hairline-strong px-3 py-1.5 text-[13px]"
            style={{
              background: i === zoomActive ? 'var(--color-ink)' : i < zoomActive ? '#fff' : 'transparent',
              color: i === zoomActive ? 'var(--color-canvas)' : 'var(--color-ink)',
            }}
          >
            {label}
            <span className="font-mono text-[11px] opacity-75">{mag}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {STAGES.map((s) => (
          <button
            key={s.n}
            type="button"
            onClick={() => setStage(s.n)}
            aria-pressed={stage === s.n}
            className="pill min-h-14 flex-1 basis-[200px] justify-start gap-3 text-left"
          >
            <span className="font-mono text-[12px] opacity-80">{String(s.n).padStart(2, '0')}</span>
            <span className="flex flex-col">
              <span className="font-semibold">{s.label}</span>
              <span className="text-[12px] opacity-80">{s.where}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-5">
        <section className="relative flex min-h-[560px] min-w-0 flex-[999_1_600px] flex-col">
          {stage === 1 && (
            <Stage3D className="flex-1" autoRotate>
              <DnaHelix sequence={sequence} />
            </Stage3D>
          )}

          {stage === 2 && (
            <div className="flex flex-1 flex-col gap-5 border border-hairline bg-panel p-6">
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] text-ink-muted">Brin matrice 3′ → 5′, lu par l’ARN polymérase</span>
                <div className="flex flex-wrap gap-0.5">
                  {template.split('').map((b, i) => (
                    <span key={i} className={i % 3 === 2 ? 'mr-1.5' : ''}>
                      <BaseChip letter={b} dim />
                    </span>
                  ))}
                </div>
              </div>
              <div className="self-start rounded-[3px] bg-ink px-4 py-2.5 text-[13px] text-canvas">
                ARN polymérase II → synthèse 5′ → 3′
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] text-ink-muted">ARN messager 5′ → 3′ — U remplace T</span>
                <div className="flex flex-wrap items-center gap-0.5">
                  <span className="mr-1.5 rounded-full bg-sand px-2 py-1 text-[11px]">coiffe 5′</span>
                  {mrna.split('').map((b, i) => (
                    <span key={i} className={i % 3 === 2 ? 'mr-1.5' : ''}>
                      <BaseChip letter={b} />
                    </span>
                  ))}
                  <span className="ml-1.5 rounded-full bg-sand px-2 py-1 text-[11px]">queue poly-A</span>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-2 text-[13px]">
                {['Initiation', 'Élongation', 'Terminaison', 'Coiffe et poly-A', 'Export nucléaire'].map((s, i) => (
                  <span
                    key={s}
                    className="rounded-[2px] border border-hairline-strong px-3 py-2"
                    style={{ background: i === 4 ? 'var(--color-ink)' : '#fff', color: i === 4 ? 'var(--color-canvas)' : undefined }}
                  >
                    {i + 1} · {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {stage === 3 && (
            <div className="flex flex-1 flex-col gap-4">
              <div className="flex flex-wrap gap-1">
                {codons.map((c, i) => (
                  <div
                    key={i}
                    className="flex flex-col items-center gap-1 rounded-[2px] border p-1.5"
                    style={{
                      borderColor: i === readPosition ? 'var(--color-ink)' : 'var(--color-hairline-strong)',
                      background: i < readPosition ? '#DCE8DF' : '#fff',
                    }}
                  >
                    <span className="font-mono text-[13px] tracking-wider">{c.rna}</span>
                    <span className="text-[11px] text-ink-soft">{AA_SHORT[c.aa] ?? '—'}</span>
                  </div>
                ))}
              </div>
              <Stage3D className="min-h-[300px] flex-1" fit>
                <ProteinMesh protein={protein} fold={fold} visible={readPosition} showSidechains />
              </Stage3D>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="pill" onClick={() => setRibosome(Math.min(readPosition + 1, protein.length))}>
                  Codon suivant
                </button>
                <button type="button" className="pill" onClick={() => setRibosome(protein.length)}>
                  Tout traduire
                </button>
                <button type="button" className="pill" onClick={() => setRibosome(0)}>
                  Recommencer
                </button>
                <span className="ml-auto flex items-center gap-3 rounded-[3px] bg-ink px-4 py-2 text-[13px] text-canvas">
                  <span className="font-mono tracking-wider">{current?.rna ?? '—'}</span>
                  <span className="opacity-80">ARNt 3′-{anticodon}-5′</span>
                  <span className="text-[18px] font-semibold tracking-[-0.02em]">
                    {readPosition < protein.length ? AA_NAMES[protein[readPosition]] : stopped ? 'Codon stop' : 'Fin'}
                  </span>
                </span>
              </div>
            </div>
          )}

          {stage === 4 && (
            <Stage3D className="flex-1" autoRotate>
              <ProteinMesh protein={protein} fold={fold} />
            </Stage3D>
          )}

          {(stage === 1 || stage === 4) && (
            <Note tag={stage === 1 ? 'Double hélice B' : 'Repliement'}>
              {stage === 1
                ? `${sequence.length} paires de bases, 10 par tour, soit un tour complet tous les 3,4 nm.`
                : `${protein.length} résidus · ${fold.helixRatio} % hélice α · ${fold.strandRatio} % brin β · ${fold.bridges.length} pont(s) disulfure.`}
            </Note>
          )}
        </section>

        <aside className="flex max-w-[380px] flex-[1_1_320px] flex-col gap-3.5">
          {stage === 1 && (
            <Panel className="flex flex-col gap-3">
              <Label>Étape 01 · dans le noyau</Label>
              <h1 className="m-0 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">Ta séquence, ta protéine</h1>
              <p className="m-0 text-[13px] leading-relaxed text-ink-soft">
                Écris l’ADN que tu veux : la conformation du bout de la chaîne en découle, bases comprises.
              </p>
              <label htmlFor="seq" className="text-[12px] font-semibold">
                Brin codant 5′ → 3′ (A, T, G, C)
              </label>
              <textarea
                id="seq"
                rows={3}
                value={sequence}
                onChange={(e) => setSequence(e.target.value)}
                className="resize-y rounded-[3px] border border-hairline-strong bg-canvas px-3 py-2.5 font-mono text-[13px] tracking-wider"
              />
              <div className="flex flex-wrap gap-1.5">
                {PRESET_SEQUENCES.map((p) => (
                  <Choice key={p.label} label={p.label} active={sequence === p.seq} onClick={() => setSequence(p.seq)} />
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['Paires de bases', sequence.length],
                  ['Codons', codonCount],
                  ['GC', `${gcContent(sequence)} %`],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-[2px] bg-canvas p-2.5">
                    <div className="text-[11px] text-ink-muted">{label}</div>
                    <div className="text-[24px] font-semibold tracking-[-0.02em]">{value}</div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-0.5">
                {sequence.split('').map((b, i) => (
                  <span key={i} className={`flex flex-col gap-0.5 ${i % 3 === 2 ? 'mr-1.5' : ''}`}>
                    <BaseChip letter={b} />
                    <BaseChip letter={COMPLEMENT[b]} dim />
                  </span>
                ))}
              </div>
              {warning && (
                <p className="m-0 rounded-[2px] bg-[#F2CFC2] px-3 py-2.5 text-[13px] leading-snug">{warning}</p>
              )}
              <Advance onClick={() => setStage(2)}><span className="inline-flex items-center gap-2">Lancer la transcription<Fleche taille="s" /></span></Advance>
            </Panel>
          )}

          {stage === 2 && (
            <Panel className="flex flex-col gap-3">
              <Label>Étape 02 · noyau → cytoplasme</Label>
              <h2 className="m-0 text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink">Copier le message</h2>
              <p className="m-0 text-pretty leading-relaxed text-ink-soft">
                L’ARN polymérase ouvre la double hélice et lit le brin matrice. Elle assemble un ARN
                messager identique au brin codant, où l’uracile remplace la thymine. L’ARNm reçoit une
                coiffe et une queue poly-A, puis sort du noyau par un pore.
              </p>
              <Advance onClick={() => setStage(3)}><span className="inline-flex items-center gap-2">Envoyer au ribosome<Fleche taille="s" /></span></Advance>
            </Panel>
          )}

          {stage === 3 && (
            <Panel className="flex flex-col gap-3">
              <Label>Étape 03 · ribosome</Label>
              <h2 className="m-0 text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink">Lire les codons</h2>
              <p className="m-0 text-pretty leading-relaxed text-ink-soft">
                Le ribosome lit l’ARNm trois lettres à la fois. Pour chaque codon, un ARNt porteur du bon
                anticodon apporte son acide aminé. La lecture démarre sur AUG et s’arrête au premier codon stop.
              </p>
              <div className="rounded-[2px] bg-canvas p-3 text-[13px]">
                Protéine : <strong>{protein.length}</strong> acides aminés ·{' '}
                {stopped ? 'arrêt sur codon stop' : 'pas de codon stop'}
              </div>
              <Advance
                onClick={() => {
                  setRibosome(protein.length)
                  setStage(4)
                }}
              >
                <span className="inline-flex items-center gap-2">Replier la protéine<Fleche taille="s" /></span>
              </Advance>
            </Panel>
          )}

          {stage === 4 && (
            <>
              <Panel className="flex flex-col gap-3.5">
                <Label>Étape 04 · repliement</Label>
                <h2 className="m-0 text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink">Les critères du fold</h2>
                <div className="flex flex-col gap-1.5">
                  {([
                    ['hydrophobic', 'Effet hydrophobe', 'Les résidus hydrophobes se cachent au cœur'],
                    ['disulfide', 'Ponts disulfure', 'Les cystéines se lient deux à deux'],
                    ['chaperone', 'Chaperonne', 'Aide au repliement, limite l’agrégation'],
                  ] as const).map(([key, label, hint]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCondition(key, !conditions[key])}
                      aria-pressed={conditions[key]}
                      className="pill min-h-12 justify-between px-3 text-left"
                    >
                      <span className="flex flex-col">
                        <span className="font-medium">{label}</span>
                        <span className="text-[12px] opacity-80">{hint}</span>
                      </span>
                      <span className="font-mono text-[12px]">{conditions[key] ? 'ON' : 'OFF'}</span>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-4">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold">pH</span>
                    <div className="flex gap-1">
                      {[4, 7, 10].map((v) => (
                        <Choice key={v} label={String(v)} active={conditions.ph === v} onClick={() => setCondition('ph', v)} />
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold">Température</span>
                    <div className="flex gap-1">
                      {[37, 60].map((v) => (
                        <Choice
                          key={v}
                          label={`${v} °C`}
                          active={conditions.temperature === v}
                          onClick={() => setCondition('temperature', v)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </Panel>

              <div
                className="flex flex-col gap-1.5 rounded-[3px] p-5"
                style={{
                  background:
                    fold.verdictLevel === 'stable'
                      ? '#DCE8DF'
                      : fold.verdictLevel === 'fragile'
                        ? '#EFE3C8'
                        : '#f6d2c4',
                }}
              >
                <Label>Stabilité · ΔG fictif</Label>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-[36px] font-bold leading-none tracking-[-0.03em]">
                    {fold.deltaG.toFixed(1).replace('.', ',')}
                  </span>
                  <span className="text-[13px]">kcal/mol · {fold.verdict}</span>
                </div>
                <span className="text-[13px] leading-snug">
                  {protein.length} résidus · {fold.helixRatio} % hélice α · {fold.strandRatio} % brin β ·{' '}
                  {fold.hydrophobicCount} hydrophobes · {fold.bridges.length} pont(s) disulfure
                </span>
              </div>

              <Legend
                items={[
                  ...(Object.keys(AA_COLORS) as (keyof typeof AA_COLORS)[]).map((k) => ({
                    color: AA_COLORS[k],
                    label: AA_CLASS_LABELS[k],
                  })),
                  { color: SS_COLORS.H, label: 'hélice α', bar: true },
                  { color: SS_COLORS.E, label: 'brin β', bar: true },
                  { color: '#e0b23c', label: 'pont disulfure', bar: true },
                ]}
              />

              <Caveat>
                Modèle pédagogique : le repliement suit des règles simplifiées (propension
                hélice/feuillet, effondrement hydrophobe, ponts disulfure). Ce n’est pas une prédiction
                de structure réelle, et le ΔG est fictif.
              </Caveat>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
