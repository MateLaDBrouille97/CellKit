import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Go, V3Frame, V3Header, V3Vitesse, useCompact } from '@/components/V3Shell'
import { facteurVitesse, useVitesse } from '@/lib/vitesse'
import { BandeauRecit, BlocRail, Fond, Rail, Scene } from '@/components/Gabarit'
import { SceneFoetus } from '@/components/repro/Foetus3D'
import { Immersif, MODELES_EMBRYON, SceneEmbryonReel, SceneGastrula, SceneNidation, SceneSegmentation } from '@/components/repro/Embryon3D'

/**
 * Du zygote au fœtus (planche « Foetus-3D ») : une seule frise, en jours après
 * la fécondation, qui traverse quatre scènes 3D. Les premières semaines
 * occupent la plus grande partie de la frise, parce que c'est là que tout se
 * met en place ; les trente semaines de croissance du fœtus en occupent un
 * quart. Les âges sont comptés depuis la fécondation : en obstétrique, on
 * compte depuis les dernières règles, deux semaines plus tôt (40 semaines
 * « d'aménorrhée » ≈ 38 semaines de développement).
 */

interface Etape { court: string; j: number; u: number; phrase: string; question: string; reponse: string; taille: string }

const ETAPES: Etape[] = [
  { court: 'Zygote', j: 0, u: 0, taille: '≈ 0,1 mm',
    phrase: 'Une seule cellule : le zygote, encore enfermé dans sa coque, la zone pellucide.',
    question: 'Combien de génomes dans cette cellule ?', reponse: 'Deux jeux de chromosomes, un de chaque parent, qui se rejoignent à la première division.' },
  { court: 'Morula', j: 3.8, u: 0.13, taille: '≈ 0,1 mm',
    phrase: 'Les cellules se divisent sans grandir, puis se tassent en une petite boule : la morula.',
    question: 'Quand l’embryon prend-il les commandes ?', reponse: 'Entre 4 et 8 cellules, ses propres gènes commencent à être transcrits ; avant, il vit sur les réserves de l’ovocyte.' },
  { court: 'Blastocyste', j: 5.6, u: 0.25, taille: '≈ 0,2 mm',
    phrase: 'Une cavité se creuse : le blastocyste a une enveloppe, le futur placenta, et une masse interne, le futur embryon. Il éclot de sa coque.',
    question: 'Quelles cellules feront le bébé ?', reponse: 'Seulement la masse cellulaire interne, quelques dizaines de cellules. L’enveloppe, le trophoblaste, fera le placenta.' },
  { court: 'Implantation', j: 9, u: 0.39, taille: '≈ 0,2 mm',
    phrase: 'Le blastocyste s’accole à la paroi de l’utérus et s’y enfonce.',
    question: 'Quand l’embryon s’implante-t-il ?', reponse: 'Le plus souvent 8 à 10 jours après l’ovulation. Plus tard, le risque de perte précoce augmente.' },
  { court: 'Gastrulation', j: 17.5, u: 0.55, taille: '≈ 0,5 mm',
    phrase: 'Des cellules plongent par la ligne primitive : trois feuillets se forment, d’où viendront tous les organes.',
    question: 'D’où vient le cœur ?', reponse: 'Du mésoderme, le feuillet rouge. Il forme un tube qui commence à battre vers le 22e jour.' },
  { court: 'Embryon', j: 56, u: 0.75, taille: '≈ 3 cm',
    phrase: 'Fin de la 8e semaine : tous les organes sont ébauchés. On parle désormais de fœtus.',
    question: 'Pourquoi les huit premières semaines comptent-elles tant ?', reponse: 'Tout se met en place pendant ces semaines-là : c’est la période la plus sensible aux médicaments, à l’alcool ou aux infections.' },
  { court: 'Fœtus', j: 266, u: 1, taille: '≈ 50 cm',
    phrase: 'Le fœtus grandit et mûrit : de 3 cm à environ 50 cm. Ses poumons sont les derniers prêts.',
    question: 'Qu’est-ce qui change le plus ?', reponse: 'La taille et le poids : la tête faisait la moitié du corps, elle n’en fait plus qu’un quart. Les organes, eux, sont déjà là.' },
]

/** La frise est découpée en morceaux réguliers entre les étapes : u (0 → 1) ↔ jours après la fécondation. */
const jourDe = (u: number) => {
  const k = Math.min(ETAPES.length - 2, Math.max(0, ETAPES.findIndex((e, i) => u >= e.u && u <= (ETAPES[i + 1]?.u ?? 2))))
  const a = ETAPES[k], b = ETAPES[k + 1]
  return a.j + (b.j - a.j) * ((u - a.u) / (b.u - a.u))
}
/** L'étape affichée suit la scène : on passe à « Embryon » dès que le vrai embryon apparaît, à « Fœtus » après 8 semaines. */
const DEBUTS = [0, 3, 4.5, 6.5, 12.5, 24, 59]
const etapeDe = (u: number) => { const j = jourDe(u); return DEBUTS.reduce((acc, d, i) => (j + 1e-4 >= d ? i : acc), 0) }

/** La longueur du fœtus, en ordre de grandeur : ≈ 3 cm à 8 semaines, ≈ 8 cm à 12, ≈ 25 cm à 20 (de la tête aux talons), ≈ 50 cm à la naissance. */
const tailleFoetus = (s: number) => {
  const P: [number, number][] = [[8, 3], [12, 8], [20, 25], [28, 38], [38, 50]]
  let k = 0
  while (k < P.length - 2 && s > P[k + 1][0]) k++
  const [a, la] = P[k], [b, lb] = P[k + 1]
  const l = la + (lb - la) * Math.min(1, Math.max(0, (s - a) / (b - a)))
  return `≈ ${Math.round(l)} cm`
}

const age = (j: number) => j < 14 ? `jour ${Math.round(j)}` : `${(j / 7).toFixed(j < 63 ? 1 : 0).replace('.', ',')} semaines`

export function Developpement() {
  const [params] = useSearchParams()
  const e0 = Math.max(0, Math.min(ETAPES.length - 1, Number(params.get('etape') ?? 1) - 1))
  const [u, setU] = useState(ETAPES[e0].u)
  const [joue, setJoue] = useState(false)
  const uRef = useRef(u)
  const jRef = useRef(jourDe(u))
  const vitesse = useVitesse()
  const compact = useCompact()
  const ech = compact ? 0.62 : 1
  useEffect(() => { uRef.current = u; jRef.current = jourDe(u) }, [u])

  // chaque scène lit sa propre unité : jours, jours après l'ovulation, semaines
  const vFoe = useRef(0)
  const j = jourDe(u)
  vFoe.current = Math.max(8, j / 7)
  const scene = j < 6.5 ? 'div' : j < 12.5 ? 'imp' : j < 24 ? 'gas' : j < 59 ? 'dif' : 'foe'
  const k = etapeDe(u)
  const e = ETAPES[k]

  // le récit : la frise avance seule et s'arrête un moment à chaque étape
  const pause = useRef(0)
  useEffect(() => {
    if (!joue) return
    const f = facteurVitesse(vitesse), tick = 50
    const pas = 1 / (40 * f * 1000 / tick)
    let derniere = etapeDe(uRef.current)
    const id = window.setInterval(() => {
      if (pause.current > 0) { pause.current -= 1; return }
      const n = Math.min(1, uRef.current + pas)
      const kk = etapeDe(n)
      if (kk !== derniere) { derniere = kk; pause.current = Math.round(2.5 * f * 1000 / tick) }
      uRef.current = n
      setU(n)
      if (n >= 1) setJoue(false)
    }, tick)
    return () => window.clearInterval(id)
  }, [joue, vitesse])

  const aller = (n: number) => { const m = (n + ETAPES.length) % ETAPES.length; setJoue(false); setU(ETAPES[m].u) }

  return (
    <V3Frame>
      <Fond />
      <Scene>
        <Immersif cle={scene} camera={scene === 'div' ? [0, 0.5, compact ? 6.6 : 5.2] : scene === 'imp' ? [0, 1.8, compact ? 9.5 : 7.2] : scene === 'gas' ? [0, 1.4, compact ? 8.5 : 6.4] : scene === 'dif' ? [0, 1, compact ? 14 : 8.5] : [0, 0.6, compact ? 11 : 6]}>
          {scene === 'div' && <SceneSegmentation j={j} />}
          {scene === 'imp' && <SceneNidation j={j} />}
          {scene === 'gas' && <SceneGastrula j={j} />}
          {scene === 'dif' && <SceneEmbryonReel j={j} />}
          {scene === 'foe' && <group scale={1.4 * ech} position={[0, 0, 0]}><SceneFoetus v={vFoe} /></group>}
        </Immersif>
        {/* la taille réelle : la caméra « recule » à mesure qu'il grandit */}
        <div className="pointer-events-none absolute right-3 top-3 z-10 border border-hairline bg-[rgba(251,250,247,0.94)] px-3 py-2">
          <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted">taille réelle</div>
          <div className="text-[22px] font-bold leading-tight text-ink">{scene === 'dif' ? [...MODELES_EMBRYON].reverse().find((m) => j >= m.jour - 0.75)?.taille ?? MODELES_EMBRYON[0].taille : scene === 'gas' ? (j < 21 ? '≈ 0,5 mm' : '≈ 2 mm') : scene === 'foe' ? tailleFoetus(j / 7) : e.taille}</div>
          <div className="font-mono text-[11px] text-ink-muted">{`${age(j)} après la fécondation`}</div>
        </div>
        {/* la frise glissante */}
        <div className="absolute bottom-2 left-3 right-3 z-10 flex items-center gap-3 border border-hairline bg-[rgba(251,250,247,0.94)] px-3 py-2">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-muted">Âge</span>
          <div className="relative flex-1">
            <input type="range" min={0} max={1} step={0.001} value={u} aria-label="Âge de l’embryon"
              onChange={(ev) => { setJoue(false); setU(Number(ev.target.value)) }} className="w-full accent-[#D4542A]" />
            <div className="pointer-events-none relative h-4">
              {ETAPES.map((x, i) => (
                <span key={x.court} className={`absolute -translate-x-1/2 whitespace-nowrap font-mono text-[10px] ${i === k ? 'font-semibold text-[#B8431F]' : 'text-ink-faint'}`}
                  style={{ left: `${x.u * 100}%` }}>{i === 0 ? 'J0' : i === ETAPES.length - 1 ? '38 sem.' : i < 4 ? `J${Math.round(x.j)}` : i === 4 ? 'S3' : 'S8'}</span>
              ))}
            </div>
          </div>
          <span className="w-[112px] text-right font-mono text-[11px] text-ink">{age(j)}</span>
        </div>
      </Scene>

      <V3Header active="Division" meta={<span className="font-mono text-[12px] text-ink-muted">reproduction · ≈ 38 semaines</span>} />

      <Rail fil={['Développement', e.court]} actif={1} titre="Du zygote au fœtus"
        chapo="Une seule cellule devient un être de milliards de cellules. Fais glisser la frise, ou laisse-la avancer : chaque étape s’ouvre en 3D."
        sources={<>
          <a href="https://doi.org/10.1038/332459a0" target="_blank" rel="noreferrer" className="underline">Braude et al. 1988</a>{' · '}
          <a href="https://doi.org/10.1056/NEJM199906103402304" target="_blank" rel="noreferrer" className="underline">Wilcox et al. 1999</a>{' · '}
          <a href="https://doi.org/10.1038/s41586-021-04158-y" target="_blank" rel="noreferrer" className="underline">Tyser et al. 2021</a>{' · '}
          <a href="https://doi.org/10.1038/nrg2084" target="_blank" rel="noreferrer" className="underline">Tam &amp; Loebel 2007</a>{' · '}
          <a href="https://doi.org/10.1002/uog.13448" target="_blank" rel="noreferrer" className="underline">Papageorghiou et al. 2014</a>{' · '}
          <a href="https://3d.nih.gov/entries/16950" target="_blank" rel="noreferrer" className="underline">Embryons 3D : Virtual Human Embryo Project, modèles de K. Browne, NIH 3D (CC-BY 4.0)</a>
        </>}>
        <BlocRail titre="La question">
          <div className="text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink">{e.question}</div>
          <p className="text-[12.5px] leading-normal text-ink-soft">{e.reponse}</p>
        </BlocRail>
        <BlocRail titre="Repères">
          <table className="w-full border-collapse text-[12px]">
            <tbody>
              {ETAPES.map((x, i) => (
                <tr key={x.court} className={i === k ? 'font-semibold text-ink' : 'text-ink-soft'}>
                  <td className="border-b border-hairline py-1 pr-2 font-mono text-[11px]">{i < 4 ? `J${Math.round(x.j)}` : i === 4 ? 'J16-19' : i === 5 ? 'fin S8' : 'S9-S38'}</td>
                  <td className="border-b border-hairline py-1">{x.court}</td>
                  <td className="border-b border-hairline py-1 text-right font-mono text-[11px]">{x.taille}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[11.5px] leading-normal text-ink-muted">Âges depuis la fécondation. À la maternité, on compte depuis les dernières règles : deux semaines de plus, d’où les « 40 semaines ».</p>
        </BlocRail>
        <BlocRail titre="Pour aller plus loin">
          <div className="flex flex-col gap-1">
            <Go to="/planche/fecondation" dir="side" label="La fécondation" className="text-[12.5px] text-accent">La fécondation →</Go>
            <Go to="/planche/divisions" dir="side" label="Les premières divisions" className="text-[12.5px] text-accent">Les premières divisions, en détail →</Go>
            <Go to="/planche/differenciation" dir="side" label="Les feuillets et les organes" className="text-[12.5px] text-accent">Des feuillets aux organes →</Go>
            <Go to="/division" dir="down" label="La division" className="text-[12.5px] text-accent">Comment une cellule se divise →</Go>
          </div>
        </BlocRail>
      </Rail>

      <BandeauRecit key={k} numero={String(k + 1).padStart(2, '0')} phrase={e.phrase}
        titreComprendre="Comprendre · trois feuillets, tous les organes"
        comprendre={<>
          <p className="text-[12.5px] leading-snug text-ink-soft">{'À la gastrulation, l’embryon s’organise en trois feuillets, d’où viennent tous les organes :'}</p>
          <ul className="mt-1.5 flex flex-col gap-1 text-[12.5px] leading-snug text-ink-soft">
            <li><b style={{ color: '#2C4A7A' }}>ectoderme</b> <span>{'→ peau, cerveau, nerfs'}</span></li>
            <li><b style={{ color: '#8A3A1A' }}>mésoderme</b> <span>{'→ cœur, muscles, sang, os'}</span></li>
            <li><b style={{ color: '#5E4A08' }}>endoderme</b> <span>{'→ intestin, foie, poumons'}</span></li>
          </ul>
          <p className="mt-2 text-[11.5px] leading-normal text-ink-muted">{'De 4 à 8 semaines, les embryons sont de vraies reconstructions, faites à partir des coupes d’embryons de la collection Carnegie. Le fœtus reprend celle de 8 semaines, agrandie : ses proportions ne changent pas, alors qu’en réalité la tête devient relativement plus petite.'}</p>
          <p className="mt-2 text-[11.5px] leading-normal text-ink-muted">Un embryon humain à ce stade (16 à 19 jours) a été décrit cellule par cellule (Tyser et al. 2021). Les tailles sont des ordres de grandeur ; à 8 semaines, la longueur de la tête au siège est d’environ 3 cm.</p>
        </>}
        frise={ETAPES.map((x) => ({ court: x.court, long: x.phrase }))}
        etape={k} aller={aller}
        commandes={<>
          <button type="button" aria-label="Étape précédente" onClick={() => aller(k - 1)} className="rounded-[2px] border border-hairline-strong px-2 py-[5px] text-[12px]">←</button>
          <button type="button" onClick={() => { if (u >= 1) setU(0); setJoue((x) => !x) }} className="rounded-[2px] border border-ink bg-ink px-3 py-[5px] text-[12px] text-canvas">{joue ? 'Pause' : 'Raconter'}</button>
          <button type="button" aria-label="Étape suivante" onClick={() => aller(k + 1)} className="rounded-[2px] border border-hairline-strong px-2 py-[5px] text-[12px]">→</button>
          <V3Vitesse />
        </>} />
    </V3Frame>
  )
}
