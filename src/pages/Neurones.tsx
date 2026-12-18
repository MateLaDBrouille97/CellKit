import { useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { Go, V3Frame, V3Header } from '@/components/V3Shell'
import { BlocRail, Fond, Rail, Scene } from '@/components/Gabarit'
import { Stage3D } from '@/components/Stage3D'
import { NeuroneType3D, type TypeNeurone } from '@/components/neurones/Morphologies'
import { route } from '@/lib/descent'

/**
 * Les types de neurones : chacun avec sa forme en 3D, l'endroit où il vit,
 * ce qu'il libère, et le tissu où on le voit travailler.
 *
 * Sources : BICCN 2021 (doi:10.1038/s41586-021-03950-0) et Hodge et al. 2019
 * (doi:10.1038/s41586-019-1506-7) pour les recensements cellule par cellule ;
 * Azevedo et al. 2009 (doi:10.1002/cne.21974) pour les nombres.
 */

interface Fiche {
  cle: TypeNeurone; nom: string; ou: string; libere: string; role: string; fait: string
  famille: 'excitateur' | 'inhibiteur' | 'cervelet' | 'tronc' | 'peripherie'
  tissu?: { cle: string; nom: string }
}

const FAMILLES: Record<Fiche['famille'], { nom: string; couleur: string }> = {
  excitateur: { nom: 'Cortex · excite', couleur: '#D9673F' },
  inhibiteur: { nom: 'Cortex · freine', couleur: '#3E7CB1' },
  cervelet: { nom: 'Cervelet', couleur: '#4E7A38' },
  tronc: { nom: 'Tronc, moelle', couleur: '#8A5A00' },
  peripherie: { nom: 'Hors encéphale', couleur: '#6A4C93' },
}

const FICHES: Fiche[] = [
  { cle: 'pyramidal', nom: 'Pyramidal', famille: 'excitateur', ou: 'Cortex et hippocampe · couches II à VI', libere: 'glutamate (excite)',
    role: 'Sa dendrite apicale monte vers la surface ; son axone part loin : vers d’autres aires, l’autre hémisphère ou la moelle.',
    fait: 'La grande majorité des neurones du cortex sont excitateurs, et la plupart sont pyramidaux.', tissu: { cle: 'cortex', nom: 'Cortex moteur' } },
  { cle: 'etoile', nom: 'Étoilé épineux', famille: 'excitateur', ou: 'Cortex sensoriel · couche IV', libere: 'glutamate (excite)',
    role: 'Il reçoit le thalamus et redistribue le message aux couches voisines : son axone reste local.',
    fait: 'Presque absent du cortex moteur, très nombreux dans le cortex visuel.', tissu: { cle: 'cortex-somesthesique', nom: 'Cortex somesthésique' } },
  { cle: 'panier', nom: 'Cellule en panier', famille: 'inhibiteur', ou: 'Cortex et hippocampe · toutes couches', libere: 'GABA (freine)',
    role: 'Son axone enserre le corps des pyramidaux, comme un panier : il freine leur sortie et cadence le réseau.',
    fait: 'Souvent riche en parvalbumine, elle décharge très vite, sans se fatiguer.', tissu: { cle: 'cortex', nom: 'Cortex moteur' } },
  { cle: 'chandelier', nom: 'Cellule en chandelier', famille: 'inhibiteur', ou: 'Cortex · couches II à VI', libere: 'GABA',
    role: 'Ses boutons s’alignent en « bougies » sur le segment initial de l’axone des pyramidaux, là où naît le potentiel d’action.',
    fait: 'Une seule cellule en chandelier peut contacter des centaines de pyramidaux.', tissu: { cle: 'cortex', nom: 'Cortex moteur' } },
  { cle: 'martinotti', nom: 'Cellule de Martinotti', famille: 'inhibiteur', ou: 'Cortex · couches II à VI', libere: 'GABA (souvent avec la somatostatine)',
    role: 'Son axone monte jusqu’à la couche I et freine les touffes des dendrites apicales, loin du corps des pyramidaux.',
    fait: 'Elle agit sur ce qui arrive au neurone, pas sur ce qui en sort.', tissu: { cle: 'cortex', nom: 'Cortex moteur' } },
  { cle: 'purkinje', nom: 'Cellule de Purkinje', famille: 'cervelet', ou: 'Cervelet · couche des cellules de Purkinje', libere: 'GABA (freine)',
    role: 'Un arbre plat géant, tendu en travers des fibres parallèles. Seule sortie du cortex du cervelet.',
    fait: 'Chaque cellule de Purkinje reçoit une seule fibre grimpante, mais une multitude de fibres parallèles.', tissu: { cle: 'cervelet', nom: 'Cortex cérébelleux' } },
  { cle: 'grain', nom: 'Grain du cervelet', famille: 'cervelet', ou: 'Cervelet · couche des grains', libere: 'glutamate',
    role: 'Quatre courtes dendrites en griffe sur les fibres moussues ; son axone monte et se divise en T : une fibre parallèle.',
    fait: 'Le cervelet contient environ 69 des 86 milliards de neurones de l’encéphale, presque tous des grains.', tissu: { cle: 'cervelet', nom: 'Cortex cérébelleux' } },
  { cle: 'moto', nom: 'Motoneurone', famille: 'tronc', ou: 'Tronc cérébral et moelle épinière', libere: 'acétylcholine',
    role: 'Il commande directement les fibres musculaires : son axone, long et gainé, se termine sur la plaque motrice.',
    fait: 'Son axone peut dépasser un mètre, de la moelle lombaire jusqu’au pied.', tissu: { cle: 'tronc', nom: 'Tronc cérébral' } },
  { cle: 'dopamine', nom: 'Neurone à dopamine', famille: 'tronc', ou: 'Substance noire (mésencéphale)', libere: 'dopamine',
    role: 'Il bat seul, lentement, et envoie la dopamine au striatum par un axone fin qui se ramifie à l’extrême.',
    fait: 'Ce sont eux qui meurent dans la maladie de Parkinson.', tissu: { cle: 'tronc', nom: 'Tronc cérébral' } },
  { cle: 'pseudo', nom: 'Sensitif pseudo-unipolaire', famille: 'peripherie', ou: 'Ganglion spinal, à côté de la moelle', libere: 'glutamate',
    role: 'Un seul prolongement, qui se divise en T : une branche capte à la peau, l’autre entre dans la moelle.',
    fait: 'Le message saute le corps cellulaire : il est à côté du trajet, pas dessus.' },
  { cle: 'bipolaire', nom: 'Cellule bipolaire', famille: 'peripherie', ou: 'Rétine', libere: 'glutamate',
    role: 'Une dendrite vers les photorécepteurs, un axone vers la cellule ganglionnaire, dont l’axone forme le nerf optique.',
    fait: 'Le plus souvent, son signal est gradué : pas de potentiel d’action en tout ou rien.' },
]

function Tourne({ children }: { children: React.ReactNode }) {
  const g = useRef<Group>(null)
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.25 })
  return <group ref={g}>{children}</group>
}

export function Neurones() {
  const [params, setParams] = useSearchParams()
  const fiche = FICHES.find((f) => f.cle === params.get('type')) ?? FICHES[0]
  const fam = FAMILLES[fiche.famille]
  const choisir = (cle: TypeNeurone) => setParams({ type: cle }, { replace: true })

  return (
    <V3Frame>
      <Fond />
      <Scene>
        <Stage3D key={fiche.cle} className="h-full w-full" shadows={false} fit={false} camera={[0, 0.6, 8.5]} maxDistance={20}>
          <Tourne><NeuroneType3D type={fiche.cle} couleur={fam.couleur} /></Tourne>
        </Stage3D>
        <div className="pointer-events-none absolute left-2 top-1 flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: fam.couleur }} />
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted">{fam.nom}</span>
        </div>
        <div className="pointer-events-none absolute bottom-2 left-2 font-mono text-[11px] text-ink-muted">
          3D · tourne le neurone · <span style={{ color: '#B8962E' }}>●</span> boutons synaptiques · <span className="text-ink-faint">gris : ses cibles</span>
        </div>
      </Scene>

      <V3Header active="Cellule" meta={<span className="font-mono text-[12px] text-ink-muted">échelle 04 · de 10 µm à plus d’un mètre d’axone</span>} />

      <Rail fil={['Organisme', 'Cerveau', 'Neurones', fiche.nom]} actif={3} titre={fiche.nom} chapo={fiche.role}
        sources={<>
          <a href="https://doi.org/10.1038/s41586-021-03950-0" target="_blank" rel="noreferrer" className="underline">BICCN 2021</a>{' · '}
          <a href="https://doi.org/10.1038/s41586-019-1506-7" target="_blank" rel="noreferrer" className="underline">Hodge et al. 2019</a>{' · '}
          <a href="https://doi.org/10.1002/cne.21974" target="_blank" rel="noreferrer" className="underline">Azevedo et al. 2009</a>
        </>}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[12.5px]">
          <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">Où</dt><dd className="text-ink">{fiche.ou}</dd>
          <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">Libère</dt><dd className="text-ink">{fiche.libere}</dd>
        </dl>
        <p className="border-l-2 pl-2.5 text-[12.5px] leading-snug text-ink-soft" style={{ borderColor: fam.couleur }}>{fiche.fait}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Go to={route.organe('cerveau')} dir="up" label="Cerveau" className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">Remonter</Go>
          {fiche.tissu
            ? <Go to={route.tissu(fiche.tissu.cle)} dir="side" label={fiche.tissu.nom} className="rounded-[2px] border border-ink bg-ink px-4 py-[9px] text-[13.5px] font-medium text-canvas">Le voir dans son tissu →</Go>
            : <span className="text-[12px] text-ink-muted">Son tissu n’a pas encore sa page.</span>}
        </div>
        <BlocRail titre="Ce que disent les recensements">
          <p className="text-[12px] leading-snug text-ink-soft">Les atlas cellule par cellule distinguent des dizaines de types de neurones, excitateurs et inhibiteurs. Leur organisation est conservée de la souris à l’humain, mais leurs proportions et leurs formes diffèrent chez l’humain.</p>
        </BlocRail>
        <BlocRail titre="Et la glie ?">
          <p className="text-[12px] leading-snug text-ink-soft">L’encéphale compte à peu près autant de cellules non neuronales que de neurones, surtout de la glie : astrocytes, oligodendrocytes (la myéline), microglie (la défense) ; dans les nerfs, cellules de Schwann.</p>
          <Go to={route.tissu('blanche')} dir="side" label="Substance blanche" className="text-[12.5px] text-accent underline">Voir la glie de la substance blanche →</Go>
        </BlocRail>
      </Rail>

      {/* la galerie : tous les types, rangés par famille */}
      <nav aria-label="Types de neurones" data-v3="strip"
        className="absolute z-20 flex gap-2.5 overflow-x-auto rounded-[3px] border border-hairline bg-[rgba(244,242,236,0.96)] px-3 py-2.5 shadow-[0_2px_12px_rgba(21,26,26,0.08)]"
        style={{ left: 332, right: 16, bottom: 22, height: 150 }}>
        {(Object.keys(FAMILLES) as Fiche['famille'][]).map((k) => (
          <div key={k} className="flex flex-none flex-col gap-1">
            <div className="flex items-center gap-1.5 whitespace-nowrap font-mono text-[9.5px] uppercase tracking-[0.06em] text-ink-muted">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: FAMILLES[k].couleur }} />{FAMILLES[k].nom}
            </div>
            <div className="flex gap-1">
              {FICHES.filter((f) => f.famille === k).map((f) => (
                <button key={f.cle} type="button" onClick={() => choisir(f.cle)} aria-pressed={f.cle === fiche.cle}
                  className={`flex h-[96px] w-[86px] flex-col items-start gap-1 rounded-[2px] border px-2 py-1.5 text-left ${f.cle === fiche.cle ? 'border-ink bg-canvas' : 'border-hairline bg-[#FBFAF7] hover:border-hairline-strong'}`}
                  style={{ borderTop: `3px solid ${FAMILLES[k].couleur}` }}>
                  <span className="text-[11.5px] font-semibold leading-tight text-ink">{f.nom}</span>
                  <span className="line-clamp-3 text-[9.5px] leading-snug text-ink-muted">{f.ou}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>
    </V3Frame>
  )
}
