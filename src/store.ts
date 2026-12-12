import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_CONDITIONS, PRESET_SEQUENCES, sanitizeDna, type FoldConditions } from '@/lib/genetics'
import { ALL_PARTS, type OutcomeKind, type PartId } from '@/lib/cellCycle'

export type Medium = 'iso' | 'hypo' | 'hyper'
export type Stress = 'none' | 'glucose' | 'starve' | 'virus'

export interface JournalEntry {
  n: number
  config: string
  outcome: string
  kind: OutcomeKind
}

export interface RunResult {
  kind: OutcomeKind
  phase: number
  bet: number | null
  newPhenomenon: string | null
}

interface CellKitState {
  /** Établi : la cellule démarre complète, on en retire des pièces. */
  placed: PartId[]
  pullPart: (id: PartId) => void
  pushPart: (id: PartId) => void

  cycleT: number
  setCycleT: (t: number) => void
  playing: boolean
  setPlaying: (p: boolean) => void
  hasRun: boolean
  setHasRun: (r: boolean) => void

  bet: number | null
  setBet: (b: number | null) => void
  result: RunResult | null
  setResult: (r: RunResult | null) => void

  runNo: number
  journal: JournalEntry[]
  addJournalEntry: (entry: JournalEntry) => void
  clearJournal: () => void

  discovered: string[]
  discover: (id: string) => void

  /** Atelier protéines. */
  sequence: string
  setSequence: (seq: string) => void
  stage: 1 | 2 | 3 | 4
  setStage: (stage: 1 | 2 | 3 | 4) => void
  ribosome: number
  setRibosome: (n: number) => void
  conditions: FoldConditions
  setCondition: <K extends keyof FoldConditions>(key: K, value: FoldConditions[K]) => void

  /** Chambre de culture. */
  medium: Medium
  setMedium: (m: Medium) => void
  stress: Stress
  setStress: (s: Stress) => void

  /** Kits : un choix par groupe de réglages, indexé par id de kit. */
  kitChoices: Record<string, number[]>
  setKitChoice: (kitId: string, groupIndex: number, optionIndex: number) => void
  resetKit: (kitId: string, defaults: number[]) => void
}

/** Remet le cycle à zéro dès qu'on touche au montage. */
const RESET_RUN = { cycleT: 0, playing: false, hasRun: false, result: null }

export const useCellKit = create<CellKitState>()(
  persist(
    (set) => ({
      placed: ALL_PARTS.slice(),
      pullPart: (id) =>
        set((s) => ({ placed: s.placed.filter((p) => p !== id), ...RESET_RUN })),
      pushPart: (id) =>
        set((s) => ({
          placed: ALL_PARTS.filter((p) => s.placed.includes(p) || p === id),
          ...RESET_RUN,
        })),

      cycleT: 0,
      setCycleT: (cycleT) => set({ cycleT }),
      playing: false,
      setPlaying: (playing) => set({ playing }),
      hasRun: false,
      setHasRun: (hasRun) => set({ hasRun }),

      bet: null,
      setBet: (bet) => set({ bet }),
      result: null,
      setResult: (result) => set({ result }),

      runNo: 1,
      journal: [],
      addJournalEntry: (entry) =>
        set((s) => ({ journal: [entry, ...s.journal].slice(0, 6), runNo: s.runNo + 1 })),
      clearJournal: () => set({ journal: [], runNo: 1 }),

      discovered: [],
      discover: (id) =>
        set((s) => (s.discovered.includes(id) ? s : { discovered: [...s.discovered, id] })),

      sequence: PRESET_SEQUENCES[2].seq,
      setSequence: (seq) => set({ sequence: sanitizeDna(seq), ribosome: 0 }),
      stage: 1,
      setStage: (stage) => set({ stage }),
      ribosome: 0,
      setRibosome: (n) => set({ ribosome: Math.max(0, n) }),
      conditions: DEFAULT_CONDITIONS,
      setCondition: (key, value) => set((s) => ({ conditions: { ...s.conditions, [key]: value } })),

      medium: 'hypo',
      setMedium: (medium) => set({ medium }),
      stress: 'none',
      setStress: (stress) => set({ stress }),

      kitChoices: {},
      setKitChoice: (kitId, groupIndex, optionIndex) =>
        set((s) => {
          const current = s.kitChoices[kitId] ?? [0, 0, 0]
          const next = [...current]
          next[groupIndex] = optionIndex
          return { kitChoices: { ...s.kitChoices, [kitId]: next } }
        }),
      resetKit: (kitId, defaults) =>
        set((s) => ({ kitChoices: { ...s.kitChoices, [kitId]: [...defaults] } })),
    }),
    {
      name: 'cellkit-state',
      version: 2,
      // l'état d'une lecture en cours ne survit pas au rechargement
      partialize: (s) => ({
        placed: s.placed, journal: s.journal, runNo: s.runNo, discovered: s.discovered,
        sequence: s.sequence, conditions: s.conditions, medium: s.medium, stress: s.stress,
        kitChoices: s.kitChoices,
      }),
    },
  ),
)
