import { adresses } from '@/lib/chemin'
import { Link } from 'react-router-dom'
import { Go, V3Frame, V3Header, V3Panel, Fleche } from '@/components/V3Shell'
import { ATELIERS_KITS, type Atelier } from '@/lib/ateliers'

/**
 * Niveau 05 : la molécule. Ce n'est pas un catalogue à plat : chaque atelier
 * est rangé là où il vit dans la cellule, avec le chemin pour y remonter et
 * les pages où il sert. On y arrive par « Vers la molécule » depuis une
 * cellule, ou en cliquant un organite (qui ouvre directement le sien).
 */
const LIEUX: { lieu: Atelier['lieu']; note: string }[] = [
  { lieu: 'Noyau', note: 'L’ADN, rangé en chromosomes, et l’outil qui le réécrit.' },
  { lieu: 'Ribosomes et réticulum', note: 'Là où l’ARN devient protéine, puis se replie.' },
  { lieu: 'Membrane', note: 'Les portes : pompes et canaux qui font passer les ions.' },
  { lieu: 'Organites', note: 'Les centrales d’énergie : respiration, photosynthèse.' },
  { lieu: 'Défense et microbes', note: 'Ce qui attaque la cellule, et ce qu’elle fabrique pour se défendre.' },
  { lieu: 'Cellules entières', note: 'Remonter d’un cran : démonter une cellule, faire décharger un neurone.' },
]

export function Molecule() {
  return (
    <V3Frame>
      <div className="v3-libre absolute inset-0 overflow-auto bg-[#FBFAF7]">
        <div className="ml-[372px] mr-4 pb-6 pt-[84px]">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
            {LIEUX.map(({ lieu, note }) => (
              <section key={lieu} className="rounded-[3px] border border-hairline bg-[rgba(244,242,236,0.96)] p-3">
                <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{lieu}</div>
                <p className="mt-1 text-[12px] leading-snug text-ink-soft">{note}</p>
                <div className="mt-2 flex flex-col gap-2">
                  {ATELIERS_KITS.filter((a) => a.lieu === lieu).map((a) => (
                    <div key={a.route} className="overflow-hidden rounded-[2px] border border-hairline bg-canvas">
                      <Link to={a.route} className="group flex gap-3 p-2 hover:bg-well">
                        <div className="grid h-[64px] w-[84px] flex-none place-items-center overflow-hidden rounded-[2px]" style={{ background: a.tint }}>
                          {a.image && <img src={a.image} alt="" loading="lazy" className="max-h-[90%] max-w-[90%] object-contain transition-transform group-hover:scale-105" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-ink">{a.titre}</div>
                          <div className="text-[11.5px] leading-snug text-ink-muted">{a.resume}</div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[12px] font-medium text-accent">{a.verbe}<Fleche taille="s" /></div>
                        </div>
                      </Link>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 border-t border-hairline px-2 py-1 text-[11px]">
                        <Link to={a.parent.to} className="inline-flex items-center gap-1.5 text-ink-muted hover:text-ink"><Fleche sens="haut" taille="s" />{a.parent.label}</Link>
                        {a.liens.slice(0, 2).map((l) => <Link key={l.to} to={l.to} className="inline-flex items-center gap-1.5 text-ink-muted hover:text-ink"><Fleche taille="s" />{l.label}</Link>)}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>

      <V3Header active="Molécule" meta={<span className="font-mono text-[12px] text-ink-muted">échelle 05 · ≈ 10 nm</span>} />

      <V3Panel side="left" width={340}>
        <div className="font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink-muted">Niveau 05</div>
        <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">Les molécules, là où elles vivent</h1>
        <p className="mt-2 text-[13.5px] leading-normal text-ink-soft">
          Chaque atelier est rangé dans le compartiment de la cellule où l’on trouve sa molécule. Depuis une cellule, cliquer un organite ouvre directement le sien.
        </p>
        <div className="mt-3.5 flex items-center gap-2">
          <Go to={adresses().cellule} dir="up" label="Cellule" className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">Remonter à la cellule</Go>
        </div>
        <div className="mt-4 border-t border-hairline pt-3 text-[12px] leading-snug text-ink-soft">
          Chaque fiche dit d’où l’on vient (↑) et où la molécule sert ailleurs dans l’application (→) : une maladie, une planche, un tissu.
        </div>
      </V3Panel>
    </V3Frame>
  )
}
