import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Go, V3Bar, V3Frame, V3Header, V3Panel, V3Pill } from '@/components/V3Shell'
import { Stage3D } from '@/components/Stage3D'
import { EchelleADN3D, NIVEAUX_ADN, type Machine } from '@/components/adn/EchelleADN3D'
import { useAdresses } from '@/lib/chemin'
import { useGo } from '@/lib/transition'

/**
 * Niveau 05 : la molécule, c'est-à-dire l'ADN. Une seule échelle, de la double
 * hélice au chromosome ; sur la double hélice, les machines qui la lisent ou
 * la copient mènent à leur page. Les ateliers qui ne sont pas l'ADN
 * (mitochondrie, membrane, insuline…) s'ouvrent depuis leur organite ou leur
 * maladie, plus depuis un catalogue.
 *
 * Sources (PubMed) : Luger et al. 1997, le nucléosome (doi:10.1038/38444) ;
 * Ou et al. 2017, la chromatine est une chaîne désordonnée de 5 à 24 nm, pas
 * une fibre régulière de 30 nm (doi:10.1126/science.aag0025) ; Gibcus et al.
 * 2018, les boucles du chromosome mitotique (doi:10.1126/science.aao6135).
 */

const TEXTES = [
  { titre: 'La double hélice', texte: 'Deux brins enroulés, 2 nm de large, un tour tous les 3,4 nm. Les barreaux sont les paires de bases : A face à T, G face à C. Trois machines s’y posent : clique-les.' },
  { titre: 'Le collier de nucléosomes', texte: 'Tous les deux cents paires de bases environ, l’ADN fait un peu moins de deux tours autour d’un octamère d’histones : le nucléosome, 11 nm de large. Entre deux, un bout d’ADN de liaison.' },
  { titre: 'La chromatine, entre deux divisions', texte: 'Les nucléosomes se replient en une chaîne irrégulière, de 5 à 24 nm d’épaisseur, plus ou moins tassée selon les régions. Les manuels montraient une fibre régulière de 30 nm ; dans la cellule, on ne la voit pas.' },
  { titre: 'Les boucles, quand la division commence', texte: 'En prophase, des condensines tirent la chromatine en boucles de quelques dizaines à quelques centaines de milliers de paires de bases, accrochées à un axe qui s’enroule en escalier.' },
  { titre: 'Le chromosome métaphasique', texte: 'Compaction maximale : deux chromatides sœurs identiques, tenues au centromère, prêtes à être tirées vers les deux pôles. C’est la forme visible au microscope optique.' },
]
const MACHINES: Record<Machine, { to: string; label: string }> = {
  replication: { to: '/fonction/replication', label: 'La réplication de l’ADN' },
  transcription: { to: '/fonction/transcription', label: 'La transcription' },
  crispr: { to: '/crispr', label: 'Réécrire l’ADN : CRISPR-Cas9' },
}

export function Molecule() {
  const ici = useAdresses()
  const go = useGo()
  const [params, setParams] = useSearchParams()
  const n0 = Math.max(0, Math.min(4, Number(params.get('niveau')) || 0))
  const [niveau, setNiveau] = useState(n0)
  const choisir = (k: number) => { setNiveau(k); setParams(k ? { niveau: String(k) } : {}, { replace: true }) }
  const T = TEXTES[niveau]
  return (
    <V3Frame>
      <div className="absolute inset-0">
        <Stage3D fit={false} controls background="#FBFAF7" className="h-full w-full" camera={[0, 0.4, 11]} maxDistance={40}>
          <EchelleADN3D niveau={niveau} onMachine={(m) => go(MACHINES[m].to, { dir: 'down', label: MACHINES[m].label, scale: '10 nm' })} />
        </Stage3D>
      </div>

      <V3Header active="Molécule" meta={<span className="font-mono text-[12px] text-ink-muted">échelle 05 · {NIVEAUX_ADN[niveau].taille}</span>} />

      <V3Panel side="left" width={330}>
        <div className="font-mono text-[11.5px] uppercase tracking-[0.06em] text-ink-muted">Niveau 05 · l’ADN, dans le noyau</div>
        <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">{T.titre}</h1>
        <p className="mt-2 text-[13.5px] leading-normal text-ink-soft">{T.texte}</p>
        <div className="mt-3.5 flex items-center gap-2">
          <Go to={`${ici.cellule}&focus=noyau`} dir="up" label="Le noyau" className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">Remonter au noyau</Go>
        </div>
        <div className="mt-4 border-t border-hairline pt-3">
          <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Repliement · 2 m d’ADN par noyau</div>
          <ol className="flex flex-col gap-[3px]">
            {NIVEAUX_ADN.map((nv, k) => (
              <li key={nv.nom}>
                <button type="button" onClick={() => choisir(k)}
                  className="flex w-full items-baseline justify-between gap-2 rounded-[2px] px-2 py-[5px] text-left text-[13px]"
                  style={{ background: k === niveau ? 'var(--color-well)' : 'transparent', borderLeft: `3px solid ${k === niveau ? '#D4542A' : 'transparent'}` }}>
                  <span className={k === niveau ? 'font-semibold text-ink' : 'text-ink'}>{k + 1} · {nv.nom}</span>
                  <span className="font-mono text-[10.5px] text-ink-faint">{nv.taille}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </V3Panel>

      <V3Panel side="right" width={340}>
        <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Ce qui lit et copie l’ADN</div>
        <div className="mt-2 flex flex-col gap-[7px]">
          {(Object.keys(MACHINES) as Machine[]).map((m, i) => (
            <Go key={m} to={MACHINES[m].to} dir="down" label={MACHINES[m].label} scale="10 nm"
              className="block rounded-[2px] border border-hairline bg-canvas px-3 py-2.5 transition-colors hover:bg-well" style={{ borderLeft: '3px solid #D4542A' }}>
              <div className="text-[13.5px] font-medium text-ink">{['①', '②', '③'][i]} {MACHINES[m].label}</div>
              <div className="mt-[3px] text-[11.5px] leading-snug text-ink-muted">{m === 'replication' ? 'la fourche, les deux brins, les fragments d’Okazaki' : m === 'transcription' ? 'la bulle, la polymérase, l’ARN qui sort' : 'écrire un guide de vingt lettres, couper au bon endroit'}</div>
            </Go>
          ))}
        </div>
        <div className="mt-4 border-t border-hairline pt-3">
          <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">Quand l’ADN se replie au maximum</div>
          <div className="mt-2 flex flex-col gap-1.5 text-[12.5px]">
            <Go to="/division?mode=mitose&phase=Prophase" dir="down" label="Mitose" className="text-accent">La mitose : deux cellules identiques →</Go>
            <Go to="/division?mode=meiose" dir="down" label="Méiose" className="text-accent">La méiose : quatre cellules à n chromosomes →</Go>
          </div>
        </div>
        <p className="mt-4 border-t border-hairline pt-3 font-mono text-[10.5px] leading-relaxed text-ink-faint">
          <a href="https://doi.org/10.1038/38444" target="_blank" rel="noreferrer" className="underline">Luger et al. 1997</a> (nucléosome) ·{' '}
          <a href="https://doi.org/10.1126/science.aag0025" target="_blank" rel="noreferrer" className="underline">Ou et al. 2017</a> (chromatine) ·{' '}
          <a href="https://doi.org/10.1126/science.aao6135" target="_blank" rel="noreferrer" className="underline">Gibcus et al. 2018</a> (boucles)
        </p>
      </V3Panel>

      <V3Bar>
        {NIVEAUX_ADN.map((nv, k) => <V3Pill key={nv.nom} on={k === niveau} onClick={() => choisir(k)}>{nv.nom}</V3Pill>)}
      </V3Bar>
    </V3Frame>
  )
}
