import { ArchetypeB } from '@/components/ArchetypeB'
import { bacterie } from '@/lib/pages/bacterie'
import { chloroplaste } from '@/lib/pages/chloroplaste'
import { chromosome } from '@/lib/pages/chromosome'
import { membrane } from '@/lib/pages/membrane'
import { mitochondrie } from '@/lib/pages/mitochondrie'
import { petase } from '@/lib/pages/petase'

/** Les six pages qui partagent exactement le même modèle : deux réglages,
 *  trois injections, un palier qui se déplace. */
export const Mitochondrie = () => <ArchetypeB page={mitochondrie} />
export const Chloroplaste = () => <ArchetypeB page={chloroplaste} />
export const Membrane = () => <ArchetypeB page={membrane} />
export const Bacterie = () => <ArchetypeB page={bacterie} />
export const Chromosome = () => <ArchetypeB page={chromosome} />
export const Petase = () => <ArchetypeB page={petase} />
