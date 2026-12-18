import { Go } from '@/components/V3Shell'
import { FONCTIONS } from '@/lib/fonctions'

const CORAIL = '#D4542A'

/** Un lien vers chaque fonction d'un organe ou d'un tissu, pour les panneaux. */
export function LiensFonctions({ cles }: { cles: string[] }) {
  if (!cles.length) return null
  return (
    <div className="mt-[16px] border-t border-hairline pt-[13px]">
      <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">En action</div>
      <div className="flex flex-col gap-1.5">
        {cles.map((k) => (
          <Go key={k} to={`/fonction/${k}`} dir="down" label={FONCTIONS[k].titre}
            className="block rounded-[2px] border border-hairline bg-canvas px-3 py-2 hover:bg-well" style={{ borderLeft: `3px solid ${CORAIL}` }}>
            <div className="text-[13px] font-medium text-ink">{FONCTIONS[k].titre}</div>
            <div className="text-[11px] text-ink-muted">{FONCTIONS[k].etapes.length} étapes animées</div>
          </Go>
        ))}
      </div>
    </div>
  )
}
