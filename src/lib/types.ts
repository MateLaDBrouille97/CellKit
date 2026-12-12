export interface KitStep {
  title: string
  text: string
}

export interface KitPart {
  label: string
  color: string
}

export interface KitOption {
  label: string
  /** Explication affichée quand cette option est choisie. */
  note: string | null
  /** Variation appliquée aux trois indices, dans l'ordre de `metrics`. */
  effects: [number, number, number]
}

export interface KitGroup {
  label: string
  options: KitOption[]
}

export interface Kit {
  id: string
  num: string
  title: string
  category: string
  tagline: string
  intro: string
  /** Nom de la chambre d'essai. */
  chamber: string
  accent: string
  /** Modèle 3D servi depuis public/models. */
  model: string
  /** Rendu Blender de repli, servi depuis public/renders. */
  image: string
  alt: string
  steps: KitStep[]
  parts: KitPart[]
  groups: KitGroup[]
  /** Option choisie au départ dans chaque groupe. */
  defaults: [number, number, number]
  metrics: [string, string, string]
  base: [number, number, number]
  /** Verdicts pour un score élevé, moyen, bas. */
  verdicts: [string, string, string]
  /** Indice de `metrics` qui décide du verdict. */
  scoreIndex: number
  /** Note affichée quand aucune option choisie n'en porte. */
  fallback: string
}

export interface KitOutcome {
  values: [number, number, number]
  score: number
  verdict: string
  level: 'good' | 'warn' | 'bad'
  note: string
}

export function evaluateKit(kit: Kit, choices: number[]): KitOutcome {
  const values = [...kit.base] as [number, number, number]
  const notes: string[] = []
  kit.groups.forEach((group, gi) => {
    const option = group.options[choices[gi] ?? 0]
    if (!option) return
    option.effects.forEach((delta, i) => {
      values[i] = Math.max(2, Math.min(100, values[i] + delta))
    })
    if (option.note) notes.push(option.note)
  })
  const score = values[kit.scoreIndex]
  const level: KitOutcome['level'] = score >= 70 ? 'good' : score >= 40 ? 'warn' : 'bad'
  const verdict = kit.verdicts[level === 'good' ? 0 : level === 'warn' ? 1 : 2]
  return {
    values,
    score,
    verdict,
    level,
    note: notes.length ? notes[notes.length - 1] : kit.fallback,
  }
}
