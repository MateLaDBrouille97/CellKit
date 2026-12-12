import { ArchetypeC } from '@/components/ArchetypeC'
import { anticorps, insuline, virus } from '@/lib/pages/keylock'

/** Les trois pages clé-serrure : des variantes de forme présentées à une cible. */
export const Insuline = () => <ArchetypeC page={insuline} />
export const Anticorps = () => <ArchetypeC page={anticorps} />
export const Virus = () => <ArchetypeC page={virus} />
