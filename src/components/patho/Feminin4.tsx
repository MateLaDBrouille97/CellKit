import { useEffect, useRef, useState } from 'react'
import { Stage3D } from '@/components/Stage3D'
import { COULEURS, HORMONES, epaisseurEndometre } from '@/components/repro/Cycle3D'
import { GynecoMacro } from './GynecoMacro'
import { Amorce } from '@/components/cortex/Cortex3D'
import { TissuFeminin, TISSU_FEMININ, type VarianteFeminin } from './Feminin3D'
import type { Pilote } from './PathoScene'
import { Bande, Jauge } from './Infarctus4'
import { useCompact } from '@/components/V3Shell'

/**
 * Les pathologies gynécologiques sur le gabarit en 4 bandes : ce que vit la
 * personne, l'appareil génital en 3D, le tissu en 3D, le mécanisme cellulaire.
 * Les scènes 3D sont celles qui existaient (Feminin3D), chacune dans son
 * propre cadre, plus grand. Les textes reprennent ce que disent les sources
 * de chaque pathologie (reglagesGeneriques.ts) ; les jauges sont qualitatives.
 */

interface Profil {
  vecu: string[]
  jauges: { nom: string; note?: string; niveaux: string[]; valeurs: number[]; mauvais: (k: number) => boolean }[]
  cellule: string[]
  acteurs: [string, string][]
}

const PROFILS: Record<VarianteFeminin, Profil> = {
  endometriose: {
    vecu: [
      'Rien de particulier.',
      'Règles très douloureuses, douleurs pendant les rapports ; on met souvent des années à poser le diagnostic.',
      'Douleurs du bas-ventre en dehors des règles ; parfois des difficultés à concevoir.',
      'Douleurs chroniques ; selon les organes touchés, troubles digestifs ou urinaires ; infertilité possible.',
    ],
    jauges: [
      { nom: 'Douleur', niveaux: ['aucune', 'aux règles', 'fréquente', 'chronique'], valeurs: [0.03, 0.4, 0.7, 0.95], mauvais: (k) => k > 0 },
      { nom: 'Fertilité', note: 'souvent touchée, pas toujours', niveaux: ['normale', 'normale', 'parfois réduite', 'souvent réduite'], valeurs: [1, 0.95, 0.7, 0.45], mauvais: (k) => k > 1 },
    ],
    cellule: [
      'Le sang des règles qui reflue dans le ventre est d’ordinaire nettoyé par les macrophages.',
      'Des cellules de type endométrial se fixent sur le péritoine. Elles répondent à l’œstradiol et saignent à chaque cycle : inflammation.',
      'Le foyer fabrique lui-même de l’œstradiol (aromatase) et répond mal à la progestérone, qui devrait le freiner.',
      'Fibrose et fibres nerveuses envahissent les foyers profonds : la douleur s’installe.',
    ],
    acteurs: [['#C0392B', 'cellules endométriales'], ['#E3B53E', 'œstradiol'], ['#8A6A50', 'macrophages chargés de fer'], ['#6A4C93', 'fibres nerveuses']],
  },
  sopk: {
    vecu: [
      'Cycles réguliers.',
      'Cycles irréguliers ou espacés ; acné, pilosité plus marquée.',
      'Règles rares, difficulté à concevoir ; souvent une résistance à l’insuline, parfois une prise de poids.',
    ],
    jauges: [
      { nom: 'Ovulation', niveaux: ['chaque mois', 'irrégulière', 'rare'], valeurs: [1, 0.55, 0.2], mauvais: (k) => k > 0 },
      { nom: 'Androgènes', note: 'fabriqués par la thèque des follicules', niveaux: ['normaux', 'élevés', 'élevés'], valeurs: [0.25, 0.75, 0.85], mauvais: (k) => k > 0 },
    ],
    cellule: [
      'Dans chaque follicule, la thèque fait des androgènes que la granulosa transforme en œstradiol ; un follicule finit par dominer et ovuler.',
      'La LH et l’insuline poussent la thèque à faire trop d’androgènes ; la FSH, relativement basse, ne suffit pas à faire mûrir un follicule.',
      'Les petits follicules s’arrêtent entre 2 et 9 mm et s’accumulent en couronne : ce ne sont pas de vrais kystes.',
    ],
    acteurs: [['#D98C79', 'thèque (androgènes)'], ['#E3B53E', 'granulosa (œstradiol)'], ['#3E7CB1', 'LH, insuline'], ['#2F6B3A', 'FSH']],
  },
  fibrome: {
    vecu: [
      'Rien de particulier.',
      'Le plus souvent rien : beaucoup de fibromes ne donnent aucun symptôme.',
      'Règles abondantes (parfois une anémie), sensation de pesanteur ; s’il déforme la cavité, difficultés à concevoir.',
    ],
    jauges: [
      { nom: 'Saignement des règles', niveaux: ['normal', 'souvent normal', 'abondant'], valeurs: [0.3, 0.4, 0.9], mauvais: (k) => k > 1 },
      { nom: 'Taille de l’utérus', niveaux: ['normale', 'un peu augmentée', 'augmentée'], valeurs: [0.3, 0.5, 0.85], mauvais: (k) => k > 0 },
    ],
    cellule: [
      'Le myomètre : des cellules musculaires lisses en faisceaux croisés.',
      'Une seule cellule, souvent porteuse d’une mutation de MED12, prolifère : tout le fibrome est son clone.',
      'Il grossit sous l’effet des œstrogènes et de la progestérone et fabrique beaucoup de collagène ; il régresse à la ménopause.',
    ],
    acteurs: [['#D98C79', 'cellules musculaires lisses'], ['#B8431F', 'clone MED12'], ['#E9E1D3', 'collagène'], ['#E3B53E', 'hormones']],
  },
  adenomyose: {
    vecu: [
      'Rien de particulier.',
      'Règles plus douloureuses.',
      'Règles abondantes et douloureuses ; l’utérus est gros et sensible.',
    ],
    jauges: [
      { nom: 'Douleur des règles', niveaux: ['normale', 'augmentée', 'forte'], valeurs: [0.2, 0.55, 0.9], mauvais: (k) => k > 0 },
      { nom: 'Saignement des règles', niveaux: ['normal', 'un peu plus', 'abondant'], valeurs: [0.3, 0.55, 0.9], mauvais: (k) => k > 1 },
    ],
    cellule: [
      'L’endomètre (glandes et stroma) s’arrête net au contact du muscle.',
      'Des îlots d’endomètre s’enfoncent dans le muscle et saignent à chaque cycle, dans l’épaisseur de la paroi.',
      'Le muscle autour des îlots s’épaissit ; des mutations de KRAS sont trouvées dans environ un tiers des cas.',
    ],
    acteurs: [['#C0392B', 'îlots d’endomètre'], ['#D98C79', 'muscle qui s’épaissit'], ['#E3B53E', 'hormones du cycle'], ['#3E7CB1', 'KRAS muté']],
  },
  sereux: {
    vecu: [
      'Rien de particulier.',
      'Rien : la lésion est microscopique, au bout de la trompe.',
      'Des signes vagues : ballonnements, ventre qui gonfle, vite rassasiée.',
      'Ventre gonflé par le liquide (ascite), fatigue, perte de poids : c’est souvent là qu’on la découvre.',
    ],
    jauges: [
      { nom: 'Étendue', niveaux: ['aucune', 'trompe seule', 'ovaire', 'péritoine'], valeurs: [0.02, 0.15, 0.5, 0.95], mauvais: (k) => k > 0 },
      { nom: 'Liquide dans le ventre', note: 'l’ascite', niveaux: ['aucun', 'aucun', 'peu', 'abondant'], valeurs: [0.02, 0.02, 0.3, 0.9], mauvais: (k) => k > 1 },
    ],
    cellule: [
      'La frange de la trompe : cellules ciliées et cellules sécrétoires (PAX8).',
      'TP53 muté dans une cellule sécrétoire : un petit foyer de cellules anormales, le STIC.',
      'Dans environ la moitié des cas, la réparation de l’ADN par recombinaison homologue fait défaut (BRCA1, BRCA2…) : les cellules accumulent les cassures.',
      'Les cellules essaiment sur le péritoine. Ces tumeurs répondent aux inhibiteurs de PARP ; retirer les trompes réduit le risque chez les porteuses de BRCA.',
    ],
    acteurs: [['#3E7CB1', 'cellules ciliées'], ['#E3B53E', 'cellules sécrétoires'], ['#B8431F', 'TP53 muté'], ['#6A4C93', 'BRCA1, BRCA2']],
  },
}

/**
 * Les hormones du cycle, comme dans la planche du cycle menstruel. Ovaires
 * polykystiques : LH haute et sans pic, FSH basse, pas de montée de
 * progestérone (pas d'ovulation). Cancer séreux : il survient surtout après la
 * ménopause, quand les cycles ont cessé ; les courbes s'aplatissent.
 */
function CourbesCycle({ jour, variante, s }: { jour: number; variante: VarianteFeminin; s: number }) {
  const W = 270, H = 70
  const x = (j: number) => 4 + ((j - 1) / 27) * (W - 8)
  const y = (v: number) => H - 4 - v * (H - 14)
  const a = variante === 'sopk' ? Math.min(1, Math.max(0, (s - 0.6) / 1.4)) : 0
  const meno = variante === 'sereux'
  const plat: Record<string, number> = { FSH: meno ? 0.9 : 0.3, LH: meno ? 0.7 : 0.6, 'œstradiol': meno ? 0.05 : 0.4, 'progestérone': 0.04 }
  const f = (n: string, j: number) => meno ? plat[n] : (1 - a) * HORMONES[n as keyof typeof HORMONES](j) + a * plat[n]
  const chemin = (n: string) => {
    let d = ''
    for (let k = 0; k <= 108; k++) { const j = 1 + (k / 108) * 27; d += `${k ? 'L' : 'M'}${x(j).toFixed(1)} ${y(f(n, j)).toFixed(1)}` }
    return d
  }
  const e = (j: number) => meno ? 0.05 : 0.15 + 0.5 * epaisseurEndometre(j)
  let ep = ''
  for (let k = 0; k <= 54; k++) { const j = 1 + (k / 54) * 27; ep += `${k ? 'L' : 'M'}${x(j).toFixed(1)} ${y(e(j)).toFixed(1)}` }
  return (
    <div className="flex flex-col">
      <svg width={W} height={H + 14} role="img" aria-label="Hormones du cycle et épaisseur de l’endomètre">
        <path d={ep + `L${x(28)} ${H - 4}L${x(1)} ${H - 4}Z`} fill="#F4D6CB" opacity={0.7} />
        {Object.keys(HORMONES).map((n) => <path key={n} d={chemin(n)} fill="none" stroke={COULEURS[n]} strokeWidth={1.5} />)}
        <line x1={x(jour)} x2={x(jour)} y1={2} y2={H - 4} stroke="#1B1F1D" strokeDasharray="2 3" />
        {Object.keys(HORMONES).map((n, i) => (
          <g key={n} transform={`translate(${4 + i * 66}, ${H + 9})`}><rect width={9} height={2} y={-3} fill={COULEURS[n]} /><text x={12} y={0} fontSize={9.5} fill="#4A524D">{n}</text></g>
        ))}
      </svg>
      <span className="text-[10.5px] leading-tight text-ink-muted">{meno ? 'après la ménopause : plus de cycle' : a > 0.5 ? 'pas de pic de LH : pas d’ovulation' : `jour ${Math.round(jour)} du cycle`}</span>
    </div>
  )
}

export function Feminin4({ variante, etape, s, v }: { variante: VarianteFeminin; etape: number; s: number; v: Pilote }) {
  const P = PROFILS[variante]
  const compact = useCompact()
  // le cycle continue de tourner, 28 jours en 28 s, comme dans la planche du cycle
  const jourRef = useRef(1)
  const [jour, setJour] = useState(1)
  useEffect(() => {
    const id = window.setInterval(() => { jourRef.current = jourRef.current >= 28 ? 1 : jourRef.current + 0.25; setJour(jourRef.current) }, 250)
    return () => window.clearInterval(id)
  }, [])
  const n = P.vecu.length
  // l'étape de la frise, telle que la page la calcule
  const k = Math.max(0, Math.min(n - 1, etape))
  return (
    <div className="flex h-full w-full flex-col gap-2 max-[1023px]:h-auto">
      <Bande n="1" titre="Le corps : ce que vit la personne" className="flex-none">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="w-[240px] flex-none text-[13px] font-medium leading-snug text-ink">{P.vecu[k]}</p>
          <CourbesCycle jour={jour} variante={variante} s={s} />
          {P.jauges.map((j) => {
            const i = Math.min(j.niveaux.length - 1, k)
            return <Jauge key={j.nom} nom={j.nom} val={j.niveaux[i]} k={j.valeurs[i]} couleur={j.mauvais(i) ? '#B8431F' : '#2F6B3A'} note={j.note} />
          })}
        </div>
      </Bande>
      <div className="flex min-h-0 flex-1 gap-2 max-[1023px]:flex-col">
        <Bande n="2" titre="L’appareil génital, ce qu’on verrait à l’œil nu" className="flex-[1.35] max-[1023px]:h-[320px] max-[1023px]:flex-none">
          <Stage3D className="h-full w-full" shadows={false} fit={false} camera={compact ? [0, 0.2, 12] : [0, 0.2, 8.4]} maxDistance={30}><Amorce /><group scale={0.95}><GynecoMacro variante={variante} s={s} jour={jourRef} /></group></Stage3D>
        </Bande>
        <Bande n="3" titre={<><span>{'Le tissu'}</span>{' · '}<span>{TISSU_FEMININ[variante]}</span></>} className="flex-1 max-[1023px]:h-[320px] max-[1023px]:flex-none">
          <Stage3D className="h-full w-full" shadows={false} fit={false} camera={compact ? [0, 0.4, 5.6] : [0, 0.4, 3.8]} maxDistance={30}><Amorce /><group rotation={[0.25, -0.35, 0]}><TissuFeminin v={v} variante={variante} /></group></Stage3D>
        </Bande>
      </div>
      <Bande n="4" titre="La cellule : le mécanisme" className="flex-none">
        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] leading-snug text-ink">{P.cellule[Math.min(P.cellule.length - 1, k)]}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-muted">
            {P.acteurs.map(([c, nom]) => <span key={nom}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: c }} />{nom}</span>)}
          </div>
        </div>
      </Bande>
    </div>
  )
}
