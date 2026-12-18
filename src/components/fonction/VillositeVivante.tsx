import { useMemo } from 'react'
import { Stage3D } from '@/components/Stage3D'
import { CellSim } from '@/components/CellSim'
import { GutDecor, SIM_VIEWS } from '@/components/SimDecor'
import { ParcoursSim } from '@/components/Parcours3D'
import { PARCOURS } from '@/lib/parcours'
import { SIMS } from '@/sim'

/**
 * Villosité et cryptes en 3D : la même coupe vivante que la page Tissu
 * (épithélium intestinal). Chaque cellule est simulée : elle naît au fond de la
 * crypte, monte, se différencie, puis tombe au sommet. Le parcours suit une
 * cellule à la fois, selon l'étape de la page.
 */
const ETAPE_VERS_PARCOURS = [0, 1, 3, 4]

export function VillositeVivante({ etape, joue = true }: { etape: number; joue?: boolean }) {
  const sim = useMemo(() => SIMS.intestin(), [])
  const view = sim.view ?? SIM_VIEWS.intestin
  const parcours = PARCOURS.intestin
  const actif = ETAPE_VERS_PARCOURS[etape] ?? 0
  return (
    <Stage3D fit={false} controls maxDistance={900} shadows={false} className="h-full w-full">
      <CellSim model={sim} view={view} gene={null} playing={joue} speed={2.5} focus={etape === 3 ? null : parcours.etapes[actif].types}>
        <ParcoursSim model={sim} parcours={parcours} actif={actif} onChoisir={() => {}} />
        <GutDecor />
      </CellSim>
    </Stage3D>
  )
}
