import { CortexBloc3D, Neurone3D, Synapse3D, TRAJET, DUREE_TRAJET } from '@/components/cortex/Cortex3D'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Go, V3Frame, V3Header, V3Vitesse } from '@/components/V3Shell'
import { BandeauRecit, BlocRail, Fond, Rail, Repere, Scene } from '@/components/Gabarit'
import { useRetiens } from '@/lib/chemin'
import { facteurVitesse, useVitesse } from '@/lib/vitesse'
import { route } from '@/lib/descent'

/**
 * Le cortex moteur, vu de près : ses six couches, un neurone pyramidal agrandi
 * (dendrites, segment initial, myéline, nœuds de Ranvier, oligodendrocyte),
 * puis la synapse en six étapes, avec les potentiels de membrane synchronisés.
 *
 * Sources : Azevedo et al. 2009 (neurones), Nave & Werner 2014 (myélinisation,
 * conduction saltatoire), Südhof 2013 (libération des neurotransmetteurs).
 */

type Vue = 'couches' | 'neurone' | 'synapse'
const INK = '#151A1A'
const CORAIL = '#D4542A'
const MYELINE = '#E2B23A'
const SOURCES: Record<Vue, { label: string; url: string }[]> = {
  couches: [{ label: 'Azevedo et al. 2009', url: 'https://doi.org/10.1002/cne.21974' }, { label: 'Hooks et al. 2013', url: 'https://doi.org/10.1523/JNEUROSCI.4338-12.2013' }],
  neurone: [{ label: 'Nave & Werner 2014', url: 'https://doi.org/10.1146/annurev-cellbio-100913-013101' }],
  synapse: [{ label: 'Südhof 2013', url: 'https://doi.org/10.1016/j.neuron.2013.10.022' }],
}

/** Le temps de l'animation, en secondes, ralenti ou accéléré par la vitesse choisie. */
function useHorloge(joue: boolean) {
  const vitesse = useVitesse()
  const [t, setT] = useState(0)
  const dernier = useRef<number | null>(null)
  useEffect(() => {
    if (!joue) { dernier.current = null; return }
    let id = 0
    const pas = (now: number) => {
      if (dernier.current !== null) {
        const dt = Math.max(0, now - dernier.current) / 1000 / facteurVitesse(vitesse)
        setT((x) => x + dt)
      }
      dernier.current = now
      id = requestAnimationFrame(pas)
    }
    id = requestAnimationFrame(pas)
    return () => { cancelAnimationFrame(id); dernier.current = null }
  }, [joue, vitesse])
  return [t, setT] as const
}

// ------------------------------------------------------------------ les couches

const COUCHES = [
  { n: 'I', nom: 'Moléculaire', h: 0.09, txt: 'Peu de corps cellulaires : surtout les touffes de dendrites des neurones pyramidaux et des axones qui courent à l’horizontale.' },
  { n: 'II', nom: 'Granulaire externe', h: 0.08, txt: 'Petits neurones serrés, qui relient les régions voisines du cortex.' },
  { n: 'III', nom: 'Pyramidale externe', h: 0.25, txt: 'Neurones pyramidaux moyens : leurs axones partent vers d’autres régions du cortex, y compris dans l’autre hémisphère.' },
  { n: 'IV', nom: 'Granulaire interne', h: 0.04, txt: 'Reçoit les messages du thalamus. Dans le cortex moteur, elle est presque absente : on dit qu’il est « agranulaire ».' },
  { n: 'V', nom: 'Pyramidale interne', h: 0.28, txt: 'Les plus grands neurones du cortex, les cellules de Betz : leurs axones descendent jusqu’à la moelle épinière et commandent les muscles.' },
  { n: 'VI', nom: 'Multiforme', h: 0.26, txt: 'Neurones de formes variées, dont les axones repartent vers le thalamus. Dessous : la substance blanche.' },
]
const TYPES = [
  { c: CORAIL, nom: 'Neurone pyramidal', role: 'excitateur, libère du glutamate' },
  { c: '#3E6FB0', nom: 'Interneurone', role: 'inhibiteur, libère du GABA' },
  { c: '#4E9A4E', nom: 'Astrocyte', role: 'nourrit les neurones, recycle le glutamate' },
  { c: MYELINE, nom: 'Oligodendrocyte', role: 'fabrique la myéline' },
  { c: '#7B5EA7', nom: 'Microglie', role: 'immunité du cerveau, élague les synapses' },
]

// ------------------------------------------------------------------ la synapse

const ETAPES = [
  'Le potentiel d’action arrive au bouton terminal.',
  'Des canaux calciques s’ouvrent : le Ca²⁺ entre.',
  'Le Ca²⁺ se fixe à la synaptotagmine : les protéines SNARE fusionnent la vésicule avec la membrane.',
  'Le glutamate traverse la fente synaptique.',
  'Les récepteurs AMPA de l’épine s’ouvrent : le Na⁺ entre, l’épine se dépolarise.',
  'L’astrocyte recapte le glutamate ; la vésicule est recyclée.',
]
const DUREE_ETAPE = 2.4

/** Le neurone agrandi, raconté en quatre temps. */
const NEURONE = [
  { titre: 'Recevoir', txt: 'Les dendrites reçoivent : chacune de leurs milliers d’épines porte une synapse.', detail: 'Les dendrites portent des milliers d’épines ; chacune reçoit une synapse.' },
  { titre: 'Décider', txt: 'Au segment initial de l’axone, si la somme des signaux franchit le seuil, un potentiel d’action part.', detail: 'Au segment initial de l’axone, si la somme des signaux franchit le seuil, un potentiel d’action part.' },
  { titre: 'Conduire vite', txt: 'La myéline isole l’axone : l’influx saute d’un nœud de Ranvier au suivant.', detail: 'La myéline isole l’axone ; l’influx saute d’un nœud de Ranvier au suivant.' },
  { titre: 'Myéliniser', txt: 'Dans le cerveau, un oligodendrocyte gaine plusieurs axones à la fois.', detail: 'Dans le cerveau, un oligodendrocyte gaine plusieurs axones ; dans les nerfs, c’est la cellule de Schwann, une par segment. La myéline soutient aussi l’axone et l’aide à se nourrir.' },
]

/** Les deux potentiels, tracés à la même horloge que la scène. */
function Traces({ etape, p }: { etape: number; p: number }) {
  const W = 600
  const tc = ((etape + p) / 6) * W
  const pre = 'M0 50 L80 50 L90 16 L100 56 L115 50 L600 50'
  const post = 'M0 50 L290 50 C330 50 340 26 380 26 C430 26 470 48 600 50'
  return (
    <svg viewBox="0 0 600 120" preserveAspectRatio="none" className="h-full w-full" role="img" aria-label="Potentiel présynaptique puis dépolarisation de l’épine, synchronisés avec l’animation">
      <text x="0" y="12" fontSize="11" fill="#4A514E" fontFamily="'Spline Sans Mono', monospace">PRÉSYNAPTIQUE</text>
      <path d={pre} fill="none" stroke={INK} strokeWidth="1.8" />
      <g transform="translate(0 62)">
        <text x="0" y="12" fontSize="11" fill="#4A514E" fontFamily="'Spline Sans Mono', monospace">ÉPINE (POSTSYNAPTIQUE)</text>
        <path d={post} fill="none" stroke={CORAIL} strokeWidth="1.8" />
      </g>
      <line x1={tc} y1="0" x2={tc} y2="120" stroke={CORAIL} strokeDasharray="3 3" />
    </svg>
  )
}

// ------------------------------------------------------------------ la page

function Bloc({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="mt-4 border-t border-hairline pt-3">
      <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{titre}</div>
      {children}
    </div>
  )
}

export function Cortex() {
  const [params, setParams] = useSearchParams()
  const vue = (['couches', 'neurone', 'synapse'].includes(params.get('vue') ?? '') ? params.get('vue') : 'couches') as Vue
  const choisir = (v: Vue) => setParams({ vue: v })
  useRetiens({ organe: 'cerveau', tissu: 'cortex' })
  const [joue, setJoue] = useState(true)
  const [t, setT] = useHorloge(joue)
  const [couche, setCouche] = useState(-1)
  const [abime, setAbime] = useState(false)
  // la synapse : étape et avancement, tirés de l'horloge ; on peut aussi aller d'étape en étape
  const etape = Math.floor(t / DUREE_ETAPE) % 6
  const p = (t % DUREE_ETAPE) / DUREE_ETAPE
  // chaque vue a son récit : le trajet du signal (couches), recevoir → myéliniser (neurone), les six étapes (synapse)
  const recit = vue === 'synapse' ? { n: 6, d: DUREE_ETAPE } : vue === 'couches' ? { n: 4, d: DUREE_TRAJET } : { n: 4, d: 3.2 }
  const pas = Math.floor(t / recit.d) % recit.n
  const allerEtape = (k: number) => setT(((k + recit.n) % recit.n) * recit.d + 0.001)
  useEffect(() => { setT(0) }, [vue, setT])

  const PHRASES: Record<Vue, string[]> = {
    couches: TRAJET,
    neurone: NEURONE.map((b) => b.txt),
    synapse: ETAPES,
  }
  const COURTS: Record<Vue, string[]> = {
    couches: ['Du thalamus', 'Couche III', 'Couche V', 'Vers la moelle'],
    neurone: NEURONE.map((b) => b.titre),
    synapse: ['Arrivée', 'Calcium', 'Fusion', 'Glutamate', 'Récepteurs', 'Recapture'],
  }
  const comprendre = vue === 'couches' ? (
    <>
      <Bloc titre={couche >= 0 ? `Couche ${COUCHES[couche].n} · ${COUCHES[couche].nom}` : 'Six couches'}>
        <p className="text-[12.5px] leading-snug text-ink-soft">{couche >= 0 ? COUCHES[couche].txt : 'Le cortex ne fait que 2 à 4 mm d’épaisseur, mais il contient environ 16 milliards de neurones, soit 19 % de ceux de l’encéphale, pour 82 % de sa masse.'}</p>
      </Bloc>
      <Bloc titre="Types cellulaires">
        <ul className="flex flex-col gap-[6px]">
          {TYPES.map((ty) => (
            <li key={ty.nom} className="flex items-start gap-2 text-[12.5px]">
              <span className="mt-[3px] h-[11px] w-[11px] flex-none rounded-full" style={{ background: ty.c }} />
              <span><b className="font-medium text-ink">{ty.nom}</b> <span className="text-ink-muted">· {ty.role}</span></span>
            </li>
          ))}
        </ul>
      </Bloc>
    </>
  ) : vue === 'neurone' ? (
    <>
      <Bloc titre={abime ? 'Gaine abîmée' : 'Myéline intacte'}>
        <p className="text-[12.5px] leading-snug text-ink-soft">{abime ? 'Sans myéline, le courant fuit : l’influx ralentit, puis peut s’arrêter. C’est ce qui se passe dans la sclérose en plaques.'
          : 'La myéline isole l’axone : l’influx ne se régénère qu’aux nœuds de Ranvier et saute de l’un à l’autre. C’est la conduction saltatoire, bien plus rapide.'}</p>
      </Bloc>
      {NEURONE.map((b) => <Bloc key={b.titre} titre={b.titre}><p className="text-[12.5px] leading-snug text-ink-soft">{b.detail}</p></Bloc>)}
    </>
  ) : (
    <>
      <Bloc titre="Pourquoi si vite">
        <p className="text-[12.5px] leading-snug text-ink-soft">Les vésicules sont déjà amarrées et préparées : quand le calcium arrive, la fusion se fait en une fraction de milliseconde.</p>
      </Bloc>
      <Bloc titre="AMPA et NMDA">
        <p className="text-[12.5px] leading-snug text-ink-soft">AMPA s’ouvre dès que le glutamate se fixe. NMDA demande en plus que l’épine soit déjà dépolarisée : il sert à renforcer les synapses qui travaillent, la base de l’apprentissage.</p>
      </Bloc>
    </>
  )

  return (
    <V3Frame>
      <Fond />
      <Scene>
        {vue === 'couches' && <CortexBloc3D t={t} h={COUCHES.map((c) => c.h)} couche={couche} setCouche={setCouche} versNeurone={() => choisir('neurone')} />}
        {vue === 'neurone' && <Neurone3D t={t} abime={abime} />}
        {vue === 'synapse' && <Synapse3D etape={etape} p={p} />}
        {/* les trois vues, en onglets dans la scène */}
        <div role="tablist" aria-label="Vues du cortex" className="absolute left-0 top-0 z-10 flex border border-hairline-strong bg-canvas">
          {([['couches', 'Couches'], ['neurone', 'Neurone agrandi'], ['synapse', 'Synapse en action']] as [Vue, string][]).map(([v, l]) => (
            <button key={v} type="button" role="tab" aria-selected={vue === v} onClick={() => choisir(v)}
              className={`px-3 py-1.5 text-[12.5px] ${vue === v ? 'bg-ink text-canvas' : 'text-ink-soft hover:text-ink'}`}>{l}</button>
          ))}
        </div>
        <div className="pointer-events-none absolute bottom-2 left-2 font-mono text-[11px] text-ink-muted">
          {vue === 'couches' ? '3D · tourne le bloc ; le signal le traverse en boucle' : vue === 'neurone' ? (abime ? 'gaine abîmée : l’influx ralentit, puis s’arrête' : '3D · l’influx saute d’un nœud à l’autre') : '3D · tourne la synapse ; ralenti ≈ 1 000 000 ×'}
        </div>
        {vue === 'synapse' && (
          <div className="absolute bottom-7 right-2 z-10 w-[500px] max-w-[60%] rounded-[3px] border border-hairline bg-[rgba(251,250,247,0.95)] px-4 py-2 shadow-[0_2px_10px_rgba(21,26,26,0.06)] max-[1023px]:static max-[1023px]:max-w-none max-[1023px]:w-auto">
            <div style={{ aspectRatio: '600 / 120' }}><Traces etape={etape} p={p} /></div>
          </div>
        )}
      </Scene>

      <V3Header active={vue === 'couches' ? 'Tissu' : 'Cellule'}
        meta={<span className="font-mono text-[12px] text-ink-muted">{vue === 'couches' ? 'échelle 03 · ≈ 2,5 mm d’épaisseur' : vue === 'neurone' ? 'échelle 04 · ≈ 1 mm d’axone' : 'échelle 04 · ≈ 1 µm · très ralenti'}</span>} />

      <Rail fil={['Organisme', 'Cerveau', 'Cortex moteur', vue === 'couches' ? 'Couches' : vue === 'neurone' ? 'Neurone' : 'Synapse']} actif={vue === 'couches' ? 2 : 3}
        titre={vue === 'couches' ? 'Le cortex moteur' : vue === 'neurone' ? 'Neurone pyramidal' : 'La synapse'}
        chapo={vue === 'couches' ? 'Six couches, de la surface à la substance blanche. Survole une couche pour la lire ; clique sur une cellule de Betz pour l’agrandir.'
          : vue === 'neurone' ? 'Il reçoit par ses dendrites, décide au segment initial, puis envoie l’influx le long d’un axone gainé de myéline.'
          : 'Le signal électrique devient chimique, puis redevient électrique dans le neurone suivant, en moins d’une milliseconde.'}
        sources={SOURCES[vue].map((s, i) => <span key={s.url}>{i > 0 ? ' · ' : ''}<a href={s.url} target="_blank" rel="noreferrer" className="underline">{s.label}</a></span>)}>
        <Repere img="repere_cortex" alt="Repère : le cerveau" texte="Le cortex moteur, la bande du lobe frontal juste devant le sillon central. Il commande les mouvements volontaires." />
        <div className="flex items-center gap-2">
          <Go to={vue === 'couches' ? route.organe('cerveau') : '/cortex?vue=couches'} dir="up" label={vue === 'couches' ? 'Cerveau' : 'Cortex moteur'}
            className="rounded-[2px] border border-hairline-strong px-4 py-[9px] text-[13.5px] text-ink">Remonter</Go>
          {vue !== 'synapse' && (
            <button type="button" onClick={() => choisir(vue === 'couches' ? 'neurone' : 'synapse')}
              className="rounded-[2px] border border-ink bg-ink px-4 py-[9px] text-[13.5px] font-medium text-canvas">
              {vue === 'couches' ? 'Agrandir un neurone' : 'Voir la synapse'}
            </button>
          )}
        </div>
        {vue === 'couches' && (
          <BlocRail titre="Couches · de la surface vers la profondeur">
            <ul className="flex flex-col gap-[2px]">
              {COUCHES.map((c, i) => (
                <li key={c.n} onMouseEnter={() => setCouche(i)} onMouseLeave={() => setCouche(-1)}
                  className="flex gap-2 rounded-[2px] px-2 py-[5px] text-[12.5px]" style={{ background: i === couche ? 'rgba(212,84,42,0.10)' : undefined }}>
                  <b className="w-7 flex-none font-mono text-[11.5px] text-ink-muted">{c.n}</b>
                  <span className="text-ink">{c.nom}</span>
                </li>
              ))}
            </ul>
          </BlocRail>
        )}
        {vue === 'neurone' && (
          <BlocRail titre="Comparer">
            <div className="flex gap-2">
              {[[false, 'Myéline intacte'], [true, 'Gaine abîmée']].map(([v, l]) => (
                <button key={String(v)} type="button" onClick={() => setAbime(v as boolean)}
                  className={`flex-1 rounded-[2px] border px-2.5 py-[6px] text-[12.5px] ${abime === v ? 'border-ink bg-ink text-canvas' : 'border-hairline-strong text-ink'}`}>{l as string}</button>
              ))}
            </div>
            {abime && <Go to="/pathologie/cerveau/3" dir="side" label="Sclérose en plaques" className="text-[12.5px] text-accent underline">Voir la sclérose en plaques →</Go>}
          </BlocRail>
        )}
      </Rail>

      <BandeauRecit key={vue} numero={String(pas + 1).padStart(2, '0')} phrase={PHRASES[vue][pas]}
        titreComprendre={vue === 'couches' ? 'Comprendre · les couches' : vue === 'neurone' ? 'Comprendre · le neurone' : `Comprendre · étape ${pas + 1}`}
        comprendre={comprendre}
        frise={COURTS[vue].map((c, i) => ({ court: c, long: PHRASES[vue][i] }))} etape={pas} aller={allerEtape}
        commandes={<>
          <button type="button" aria-label="Étape précédente" onClick={() => allerEtape(pas - 1)} className="rounded-[2px] border border-hairline-strong px-2 py-[5px] text-[12px]">←</button>
          <button type="button" onClick={() => setJoue((x) => !x)} className="rounded-[2px] border border-ink bg-ink px-3 py-[5px] text-[12px] text-canvas">{joue ? 'Pause' : 'Lancer'}</button>
          <button type="button" aria-label="Étape suivante" onClick={() => allerEtape(pas + 1)} className="rounded-[2px] border border-hairline-strong px-2 py-[5px] text-[12px]">→</button>
          <V3Vitesse />
        </>} />
    </V3Frame>
  )
}
