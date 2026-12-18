import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, Object3D, Vector3, type Group, type InstancedMesh, type Mesh } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { useCompact } from '@/components/V3Shell'
import { FleurLis, hasard, lisse, pointTepale, tubeR } from '@/components/repro/Lis3D'
import { Bande, Jauge } from './Infarctus4'
import { Bosse, PlanteHote } from './Hote3D'

/**
 * Les maladies des plantes sur le gabarit en 4 bandes : ce qu'on voit au
 * champ (et ses courbes), la plante hôte en 3D, le tissu en 3D, le mécanisme.
 * Les hôtes sont ceux des sources : tomate (mildiou, flétrissement bactérien,
 * galle du collet, nématodes à galles), tabac (mosaïque), lis (pourriture
 * grise ; chez le lis, l'espèce spécialisée est B. elliptica, le « feu »).
 */

export type VarianteVegetale = 'mildiou' | 'tmv' | 'ralstonia' | 'galle' | 'nematode' | 'botrytis'

interface Profil {
  hote: string
  vecu: string[]
  vecuN?: string
  courbes: [string, string][]
  jauges: { nom: string; note?: string; niveaux: string[]; valeurs: number[]; mauvais: (k: number) => boolean }[]
  tissu: string
  cellule: string[]
  celluleN?: string
  acteurs: [string, string][]
}

const PROFILS: Record<VarianteVegetale, Profil> = {
  mildiou: {
    hote: 'sur la tomate (et la pomme de terre)',
    vecu: [
      'Des plants vigoureux.',
      'Rien de visible encore : les premiers jours, l’infection est silencieuse.',
      'Des taches brunes d’aspect huileux s’étendent sur les feuilles et les tiges.',
      'Par temps humide, un duvet blanc apparaît sous les feuilles ; un champ peut être détruit en quelques jours.',
    ],
    courbes: [['pathogène', '#6E6A3A'], ['feuillage vert', '#3F7A2E']],
    jauges: [
      { nom: 'Feuillage atteint', niveaux: ['aucun', 'invisible', 'étendu', 'massif'], valeurs: [0.02, 0.08, 0.55, 0.95], mauvais: (k) => k > 1 },
      { nom: 'Spores dans l’air', niveaux: ['aucune', 'aucune', 'peu', 'énormément'], valeurs: [0.02, 0.02, 0.3, 0.95], mauvais: (k) => k > 1 },
    ],
    tissu: 'une feuille en coupe',
    cellule: [
      'Le mésophylle : des cellules chlorophylliennes, de l’air entre elles, des stomates à la face inférieure.',
      'Les filaments de l’oomycète passent entre les cellules et y enfoncent des suçoirs, qui livrent des protéines effectrices pour désarmer les défenses.',
      'Le pathogène passe en phase destructrice : les cellules envahies meurent et brunissent.',
      'Des sporangiophores sortent par les stomates et portent des sporanges en forme de citron, emportés par l’eau et le vent.',
    ],
    acteurs: [['#E8E2C8', 'filaments (hyphes)'], ['#B8A35A', 'suçoirs'], ['#F4F3EE', 'sporanges'], ['#6B4A2E', 'cellules mortes']],
  },
  tmv: {
    hote: 'sur le tabac',
    vecu: [
      'Des feuilles uniformément vertes.',
      'Rien encore : le virus se multiplie dans quelques cellules.',
      'Des zones plus claires apparaissent sur les jeunes feuilles.',
      'Les feuilles sont marbrées et parfois déformées ; la plante pousse moins. Le simple contact des mains et des outils transmet le virus.',
    ],
    vecuN: 'De petites taches brunes isolées : le virus reste enfermé, la plante pousse normalement.',
    courbes: [['cellules infectées', '#6E8F2E'], ['croissance', '#3F7A2E']],
    jauges: [
      { nom: 'Feuilles marbrées', niveaux: ['non', 'non', 'quelques-unes', 'toutes'], valeurs: [0.02, 0.02, 0.4, 0.95], mauvais: (k) => k > 1 },
      { nom: 'Croissance', niveaux: ['normale', 'normale', 'un peu moindre', 'réduite'], valeurs: [1, 1, 0.75, 0.45], mauvais: (k) => k > 1 },
    ],
    tissu: 'des cellules de la feuille',
    cellule: [
      'Les cellules d’une feuille communiquent par les plasmodesmes, de fins canaux à travers leurs parois.',
      'Le virus, un ARN dans un tube de protéines, perd son enveloppe ; sa réplicase copie l’ARN.',
      'Sa protéine de mouvement élargit les plasmodesmes : l’ARN viral passe dans la cellule voisine.',
      'Par le phloème, il gagne toute la plante.',
    ],
    celluleN: 'Le récepteur N reconnaît la réplicase du virus : les cellules autour du foyer meurent volontairement (réaction hypersensible) et enferment le virus.',
    acteurs: [['#5E9440', 'cellules saines'], ['#B7C96A', 'cellules infectées'], ['#7A3E8E', 'particules virales'], ['#6B3D22', 'mort cellulaire']],
  },
  ralstonia: {
    hote: 'sur la tomate',
    vecu: [
      'Une plante bien ferme.',
      'Rien de visible : les bactéries entrent par les racines.',
      'Les feuilles du haut fanent aux heures chaudes et se redressent la nuit.',
      'Toute la plante flétrit sans jaunir et meurt. Une tige coupée laisse filer un mucus bactérien blanc dans l’eau.',
    ],
    courbes: [['bactéries dans les vaisseaux', '#8A6A50'], ['montée de l’eau', '#3A6FB0']],
    jauges: [
      { nom: 'Montée de l’eau', niveaux: ['normale', 'normale', 'freinée', 'bloquée'], valeurs: [1, 0.95, 0.5, 0.08], mauvais: (k) => k > 1 },
      { nom: 'Feuilles', niveaux: ['fermes', 'fermes', 'fanées à midi', 'flétries'], valeurs: [1, 1, 0.55, 0.1], mauvais: (k) => k > 1 },
    ],
    tissu: 'un vaisseau du xylème',
    cellule: [
      'Le xylème : des vaisseaux morts et creux, renforcés de spirales, qui conduisent l’eau des racines aux feuilles.',
      'Les bactéries traversent l’écorce de la racine et entrent dans les vaisseaux.',
      'Elles s’y multiplient en très grand nombre et sécrètent un polysaccharide visqueux.',
      'Le flux est bouché : l’eau ne monte plus.',
    ],
    acteurs: [['#3A6FB0', 'eau'], ['#8A6A50', 'bactéries'], ['#E9E2CC', 'polysaccharide'], ['#C9B48A', 'paroi du vaisseau']],
  },
  galle: {
    hote: 'sur la tomate (et beaucoup de plantes dicotylédones)',
    vecu: [
      'Une plante saine.',
      'Rien de visible : une blessure au collet a laissé entrer la bactérie.',
      'Une excroissance dure et rugueuse grossit au collet ; la plante peut s’affaiblir.',
    ],
    courbes: [['taille de la galle', '#B8943F'], ['vigueur', '#3F7A2E']],
    jauges: [
      { nom: 'Galle', niveaux: ['aucune', 'invisible', 'grosse'], valeurs: [0.02, 0.05, 0.85], mauvais: (k) => k > 1 },
      { nom: 'Vigueur', niveaux: ['normale', 'normale', 'réduite'], valeurs: [1, 1, 0.55], mauvais: (k) => k > 1 },
    ],
    tissu: 'des cellules du collet',
    cellule: [
      'Des cellules végétales au repos : leurs divisions sont réglées par deux hormones, l’auxine et la cytokinine.',
      'Attirée par les composés libérés par la blessure, Agrobacterium s’accroche et transfère un brin d’ADN, le T-DNA, qui s’intègre au génome de la cellule.',
      'Les gènes du T-DNA font fabriquer auxine et cytokinine, et des opines qui nourrissent la bactérie : les cellules se divisent sans arrêt.',
    ],
    acteurs: [['#D8E4B8', 'cellules végétales'], ['#8A6A50', 'Agrobacterium'], ['#E3B53E', 'T-DNA'], ['#C9A96A', 'cellules de la galle']],
  },
  nematode: {
    hote: 'sur la tomate (plus de 3 000 plantes hôtes)',
    vecu: [
      'Une plante normale.',
      'Rien de visible au-dessus du sol.',
      'La plante pousse moins et fane aux heures chaudes, même quand le sol est humide.',
      'Elle jaunit ; arrachée, ses racines portent des renflements : les galles.',
    ],
    courbes: [['nématodes dans les racines', '#A0522D'], ['vigueur', '#3F7A2E']],
    jauges: [
      { nom: 'Racines atteintes', niveaux: ['aucune', 'peu', 'beaucoup', 'presque toutes'], valeurs: [0.02, 0.15, 0.55, 0.9], mauvais: (k) => k > 0 },
      { nom: 'Vigueur', niveaux: ['normale', 'normale', 'réduite', 'faible'], valeurs: [1, 0.95, 0.6, 0.3], mauvais: (k) => k > 1 },
    ],
    tissu: 'une racine en coupe',
    cellule: [
      'Une racine : épiderme, écorce, et au centre le cylindre conducteur.',
      'Une larve perce la racine avec son stylet près de la pointe et migre entre les cellules jusqu’au cylindre central.',
      'Ses sécrétions transforment quelques cellules en cellules géantes : leurs noyaux se multiplient sans que la cellule se divise. Elles la nourrissent.',
      'La femelle gonfle en forme de poire et reste fixée ; elle pond des centaines d’œufs dans une masse gélatineuse.',
    ],
    acteurs: [['#E9DCC2', 'cellules de la racine'], ['#A0522D', 'nématode'], ['#C98E7A', 'cellules géantes'], ['#F2E3B5', 'œufs']],
  },
  botrytis: {
    hote: 'sur le lis',
    vecu: [
      'Des fleurs fraîches.',
      'Rien encore : la spore germe sur une blessure ou une fleur restée humide.',
      'Des taches brunes, d’abord petites, s’étalent sur les tépales.',
      'Un feutrage gris de spores couvre la fleur qui pourrit. Chez le lis, l’espèce spécialisée B. elliptica cause aussi le « feu ».',
    ],
    courbes: [['champignon', '#8E8A84'], ['fleurs saines', '#E58AA8']],
    jauges: [
      { nom: 'Fleurs touchées', niveaux: ['aucune', 'aucune', 'tachées', 'pourries'], valeurs: [0.02, 0.02, 0.45, 0.95], mauvais: (k) => k > 1 },
      { nom: 'Spores', niveaux: ['aucune', 'aucune', 'peu', 'énormément'], valeurs: [0.02, 0.02, 0.2, 0.95], mauvais: (k) => k > 1 },
    ],
    tissu: 'l’épiderme d’un tépale',
    cellule: [
      'L’épiderme d’un tépale, couvert de sa cuticule.',
      'La spore germe ; son tube perce la cuticule.',
      'Le champignon sécrète des enzymes et des toxines qui tuent les cellules devant lui, puis il s’en nourrit (nécrotrophe).',
      'Des conidiophores en arbre portent des grappes de spores : le nom vient du grec « botrys », la grappe de raisin.',
    ],
    acteurs: [['#F3C7D3', 'cellules du tépale'], ['#E8E5DC', 'filaments'], ['#6B4A2E', 'cellules mortes'], ['#8E8A84', 'conidies']],
  },
}

/* ---------------------------------------------------------------- les courbes */

function Courbes({ P, s, protege }: { P: Profil; s: number; protege: boolean }) {
  const W = 270, H = 70
  const X = (v: number) => 4 + (v / 4) * (W - 8)
  const Y = (v: number) => H - 4 - v * (H - 14)
  const f = [
    (x: number) => protege ? 0.05 + 0.1 * lisse(0.5, 1.5, x) : 0.03 + 0.92 * lisse(0.6, 3.6, x),
    (x: number) => protege ? 0.95 : 0.95 - 0.82 * lisse(1.6, 4, x),
  ]
  const chemin = (g: (x: number) => number) => { let d = ''; for (let k = 0; k <= 100; k++) { const x = (k / 100) * 4; d += `${k ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(g(x)).toFixed(1)}` } return d }
  return (
    <div className="flex flex-col">
      <svg width={W} height={H + 14} role="img" aria-label="Évolution de la maladie">
        <line x1={4} x2={W - 4} y1={H - 4} y2={H - 4} stroke="rgba(21,26,26,0.15)" />
        {P.courbes.map(([nom, c], i) => <path key={nom} d={chemin(f[i])} fill="none" stroke={c} strokeWidth={1.6} />)}
        <line x1={X(s)} x2={X(s)} y1={2} y2={H - 4} stroke="#1B1F1D" strokeDasharray="2 3" />
        {P.courbes.map(([nom, c], i) => <g key={nom} transform={`translate(${4 + i * 135}, ${H + 9})`}><rect width={9} height={2} y={-3} fill={c} /><text x={12} y={0} fontSize={9.5} fill="#4A524D">{nom}</text></g>)}
      </svg>
      <span className="text-[10.5px] leading-tight text-ink-muted">{P.hote}</span>
    </div>
  )
}

/* ---------------------------------------------------------------- l'organe : la plante entière */

function Macro({ variante, s, geneN }: { variante: VarianteVegetale; s: number; geneN: boolean }) {
  const fuite = useRef<Group>(null)
  const spores = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // le mucus bactérien qui file de la tige coupée dans l'eau
    fuite.current?.children.forEach((m, i) => { m.scale.y = Math.max(0.01, lisse(2.4, 3.4, s) * (0.6 + 0.4 * Math.sin(t * 1.5 + i))) })
    spores.current?.children.forEach((m, i) => {
      const u = (t * 0.12 + hasard(i, 2)) % 1
      m.visible = s > 3 && hasard(i, 4) < lisse(3, 3.9, s)
      m.position.set((hasard(i) - 0.5) * 1.6 + u * 0.8, 0.6 + hasard(i, 1) * 1.6 + u * 1.2, (hasard(i, 3) - 0.5) * 0.8)
    })
  })
  const sporesGroupe = (
    <group ref={spores}>
      {Array.from({ length: 40 }, (_, i) => <mesh key={i} scale={0.018}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color={variante === 'botrytis' ? '#9A958C' : '#F4F3EE'} /></mesh>)}
    </group>
  )
  if (variante === 'mildiou') {
    return (
      <PlanteHote espece="tomate" taches={lisse(1.6, 3.2, s)} duvet={lisse(2.8, 3.8, s)} jauni={0.3 * lisse(3, 4, s)}
        enfants={<>
          {sporesGroupe}
          {s > 1.6 && <Etiquette position={[1.05, 1.5, 0.3]} couleur="#5A4630" fort>taches brunes</Etiquette>}
          {s > 2.9 && <Etiquette position={[-1.05, 0.9, 0.3]}>duvet blanc au revers</Etiquette>}
        </>} />
    )
  }
  if (variante === 'tmv') {
    return (
      <PlanteHote espece="tabac" mosaique={geneN ? 0 : lisse(1.8, 3.4, s)} hypersensible={geneN ? lisse(1, 2.4, s) : 0}
        enfants={<>
          {!geneN && s > 2 && <Etiquette position={[1.1, 1.6, 0.3]} couleur="#4F7F33" fort>mosaïque vert clair / vert foncé</Etiquette>}
          {geneN && s > 1.2 && <Etiquette position={[1.1, 1.6, 0.3]} couleur="#6B3D22" fort>petites lésions brunes : le virus est piégé</Etiquette>}
        </>} />
    )
  }
  if (variante === 'ralstonia') {
    const f = lisse(2.4, 3.8, s)
    return (
      <PlanteHote espece="tomate" racines fletri={f}
        enfants={<>
          {/* le test du verre d'eau : une section de tige au-dessus de l'eau */}
          <group position={[1.35, 0.55, 0.2]}>
            <mesh><cylinderGeometry args={[0.22, 0.2, 0.6, 28, 1, true]} /><meshPhysicalMaterial color="#DDEBF2" roughness={0.05} transmission={0.6} transparent opacity={0.35} depthWrite={false} side={2} /></mesh>
            <mesh position={[0, -0.05, 0]}><cylinderGeometry args={[0.2, 0.19, 0.45, 28]} /><meshPhysicalMaterial color="#BFD9E8" transparent opacity={0.35} depthWrite={false} /></mesh>
            <mesh position={[0, 0.35, 0]} rotation={[0, 0, 0.15]}><cylinderGeometry args={[0.035, 0.035, 0.4, 12]} /><meshPhysicalMaterial color="#5F8F3C" /></mesh>
            <group ref={fuite} position={[0.02, 0.12, 0]}>
              {[0, 1, 2].map((i) => <mesh key={i} position={[(i - 1) * 0.012, -0.16, 0]} scale={[1, 1, 1]}><cylinderGeometry args={[0.006, 0.003, 0.32, 6]} /><meshStandardMaterial color="#F5F1E4" /></mesh>)}
            </group>
          </group>
          {s > 2.2 && <Etiquette position={[1.35, 1.0, 0.3]}>tige coupée : du mucus file dans l’eau</Etiquette>}
          {s > 2.4 && <Etiquette position={[-1.1, 1.9, 0.3]} couleur="#6E6A3A" fort>les feuilles pendent sans jaunir</Etiquette>}
          {s > 0.8 && s < 2.4 && <Etiquette position={[-1.0, -0.5, 0.4]}>les bactéries entrent par les racines</Etiquette>}
        </>} />
    )
  }
  if (variante === 'galle') {
    const g = lisse(1.4, 4, s)
    return (
      <PlanteHote espece="tomate" racines jauni={0.3 * lisse(3, 4, s)}
        enfants={<>
          <Bosse position={[0.08, 0.02, 0.05]} r={0.04 + 0.26 * g} couleur="#CDB98A" />
          {g > 0.15 && <Etiquette position={[0.95, 0.1, 0.4]} couleur="#8A6A3A" fort>galle au collet</Etiquette>}
        </>} />
    )
  }
  if (variante === 'nematode') {
    const n = lisse(1.4, 4, s)
    const pts = Array.from({ length: 9 }, (_, k) => {
      const y0 = -0.12 - k * 0.12, a = k * 2.2, L = 0.55 - k * 0.03
      return [Math.cos(a) * L * 0.62, y0 - 0.15, Math.sin(a) * L * 0.33] as [number, number, number]
    })
    return (
      <PlanteHote espece="tomate" racines jauni={lisse(2.2, 4, s)} fletri={0.35 * lisse(2, 3.6, s)}
        enfants={<>
          {pts.map((p, i) => <Bosse key={i} position={p} r={(0.03 + 0.06 * hasard(i)) * lisse(i / 12, i / 12 + 0.25, n)} couleur="#E2CFA6" />)}
          {[[0.02, -0.5, 0.03], [-0.01, -0.9, 0.02]].map((p, i) => <Bosse key={`p${i}`} position={p as [number, number, number]} r={0.07 * n} couleur="#E2CFA6" />)}
          {n > 0.2 && <Etiquette position={[1.05, -0.6, 0.4]} couleur="#8A5A2E" fort>galles sur les racines</Etiquette>}
          {s > 2.4 && <Etiquette position={[-1.0, 1.7, 0.3]}>la plante jaunit et fane</Etiquette>}
        </>} />
    )
  }
  // la pourriture grise sur la fleur de lis
  const tache = lisse(1.6, 3.2, s), gris = lisse(2.8, 3.9, s)
  const LES = Array.from({ length: 14 }, (_, i) => ({ t: i % 6, u: 0.3 + 0.5 * hasard(i, 1), v: (hasard(i, 2) - 0.5) * 0.8, r: 0.6 + 0.6 * hasard(i, 3) }))
  return (
    <group position={[0, 0.3, 0]}>
      <mesh position={[0, -1.6, 0]}><cylinderGeometry args={[0.04, 0.05, 2.2, 10]} /><meshPhysicalMaterial color="#5E8A3A" /></mesh>
      <group scale={1.7} rotation={[0.55, 0, 0]}>
        <FleurLis />
        {/* les taches sur les tépales, dans le même repère que les tépales */}
        {LES.map((l, i) => {
          const interne = l.t % 2 === 1
          const forme = interne ? { L: 1.0, W: 0.32, courbe: 1.35 } : { L: 1.05, W: 0.24, courbe: 1.5 }
          const q = pointTepale(l.u, l.v, forme)
          const r = 0.06 * l.r * tache
          return (
            <group key={i} rotation={[0, (l.t / 6) * Math.PI * 2, 0]}>
              <group position={[0, 0.02, 0.04]} rotation={[0.55 + (interne ? 0 : 0.08), 0, 0]}>
                {r > 0.002 && <mesh position={[q.x, q.y, q.z - 0.012]} scale={[r, r * 1.2, 0.006]}><sphereGeometry args={[1, 14, 8]} /><meshStandardMaterial color="#6B4A2E" roughness={0.9} /></mesh>}
                {gris > 0.02 && Array.from({ length: 6 }, (_, k) => (
                  <mesh key={k} position={[q.x + (hasard(i * 6 + k) - 0.5) * r * 1.4, q.y + (hasard(i * 6 + k, 1) - 0.5) * r * 1.6, q.z - 0.02 - 0.02 * gris]} scale={0.022 * gris}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#9A958C" roughness={1} /></mesh>
                ))}
              </group>
            </group>
          )
        })}
      </group>
      {sporesGroupe}
      {s > 1.6 && <Etiquette position={[1.3, 0.4, 0.4]} couleur="#6B4A2E" fort>taches brunes sur les tépales</Etiquette>}
      {s > 2.9 && <Etiquette position={[-1.3, 1.2, 0.4]}>feutrage gris de spores</Etiquette>}
    </group>
  )
}

/* ---------------------------------------------------------------- le tissu */

/** Mildiou : une feuille en coupe ; filaments entre les cellules, suçoirs, sporangiophores sous les stomates. */
function TissuMildiou({ s }: { s: number }) {
  const mort = lisse(1.8, 3, s), sporu = lisse(2.8, 3.8, s)
  const PAL = useMemo(() => Array.from({ length: 9 }, (_, i) => -1.6 + i * 0.4), [])
  const SPO = useMemo(() => Array.from({ length: 12 }, (_, i) => [-1.55 + (i % 6) * 0.62 + 0.1 * hasard(i), -0.45 + Math.floor(i / 6) * 0.42 + 0.08 * hasard(i, 1)] as [number, number]), [])
  const hyphe = useMemo(() => tubeR(new CatmullRomCurve3([new Vector3(-1.9, -0.7, 0.15), new Vector3(-1.2, -0.2, 0.2), new Vector3(-0.6, -0.7, 0.18), new Vector3(0, -0.15, 0.2), new Vector3(0.65, -0.65, 0.18), new Vector3(1.3, -0.2, 0.2), new Vector3(1.9, -0.6, 0.15)]), () => 0.035, 120, 8), [])
  const h = useRef<Mesh>(null)
  useFrame(() => { if (h.current) h.current.geometry.setDrawRange(0, Math.floor(lisse(0.8, 2.2, s) * 120 * 8 * 6)) })
  const brun = (i: number) => new Color('#5E9440').lerp(new Color('#6B4A2E'), mort * (hasard(i, 9) < 0.3 + 0.6 * mort ? 1 : 0))
  return (
    <group>
      {/* épiderme supérieur et sa cuticule */}
      {Array.from({ length: 10 }, (_, i) => <mesh key={`e${i}`} position={[-1.8 + i * 0.4, 1.05, 0]} scale={[0.19, 0.09, 0.35]}><boxGeometry args={[2, 2, 2]} /><meshPhysicalMaterial color="#E9F0D8" roughness={0.3} clearcoat={0.8} /></mesh>)}
      {/* parenchyme palissadique */}
      {PAL.map((x, i) => <mesh key={`p${i}`} position={[x, 0.55, 0]} scale={[0.15, 0.36, 0.3]}><capsuleGeometry args={[0.6, 1.0, 6, 12]} /><meshPhysicalMaterial color={brun(i)} roughness={0.5} /></mesh>)}
      {/* parenchyme lacuneux, plein d'air */}
      {SPO.map(([x, y], i) => <mesh key={`s${i}`} position={[x, y, 0]} scale={[0.2, 0.15, 0.25]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color={brun(i + 20)} roughness={0.5} /></mesh>)}
      {/* épiderme inférieur et ses stomates */}
      {Array.from({ length: 10 }, (_, i) => <mesh key={`i${i}`} position={[-1.8 + i * 0.4, -1.0, 0]} scale={[0.19, 0.08, 0.35]}><boxGeometry args={[2, 2, 2]} /><meshPhysicalMaterial color="#E4ECD2" roughness={0.4} /></mesh>)}
      {[-1.0, 0.6].map((x, i) => (
        <group key={`st${i}`} position={[x, -1.0, 0.2]}>
          {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.06, 0, 0]} scale={[0.05, 0.09, 0.08]}><sphereGeometry args={[1, 12, 10]} /><meshPhysicalMaterial color="#7FAF55" /></mesh>)}
        </group>
      ))}
      {/* les filaments et leurs suçoirs */}
      <mesh ref={h} geometry={hyphe}><meshPhysicalMaterial color="#E8E2C8" roughness={0.4} /></mesh>
      {[[-1.25, 0.0], [-0.1, 0.0], [1.15, 0.0], [0.5, -0.4]].map(([x, y], i) => (
        <mesh key={`su${i}`} position={[x, y, 0.22]} scale={0.07 * lisse(1.2 + i * 0.2, 1.8 + i * 0.2, s)}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#B8A35A" /></mesh>
      ))}
      {/* sporangiophores qui sortent par les stomates, sporanges en citron */}
      {[-1.0, 0.6].map((x, i) => (
        <group key={`sp${i}`} position={[x, -1.1, 0.2]} scale={Math.max(0.01, sporu)}>
          <mesh position={[0, -0.35, 0]}><cylinderGeometry args={[0.015, 0.02, 0.7, 6]} /><meshStandardMaterial color="#EEE9DA" /></mesh>
          {[[-0.12, -0.7], [0.1, -0.62], [0.0, -0.78], [0.16, -0.45]].map(([dx, dy], k) => (
            <mesh key={k} position={[dx, dy, 0]} scale={[0.05, 0.075, 0.05]}><sphereGeometry args={[1, 12, 10]} /><meshPhysicalMaterial color="#F4F3EE" roughness={0.6} /></mesh>
          ))}
        </group>
      ))}
      <Etiquette position={[-2.35, 0.55, 0.3]}>mésophylle</Etiquette>
      {s > 1 && <Etiquette position={[1.95, -0.25, 0.4]} couleur="#8A7A3A" fort>filament, suçoirs</Etiquette>}
      {sporu > 0.3 && <Etiquette position={[1.6, -1.65, 0.4]}>sporanges sortis d’un stomate</Etiquette>}
    </group>
  )
}

/** Mosaïque : des cellules reliées par des plasmodesmes ; le virus avance de proche en proche. */
function TissuTmv({ s, geneN }: { s: number; geneN: boolean }) {
  const CEL = useMemo(() => Array.from({ length: 15 }, (_, i) => ({ x: -1.6 + (i % 5) * 0.8, y: -0.8 + Math.floor(i / 5) * 0.8, d: Math.hypot((i % 5) - 0, Math.floor(i / 5) - 1) })), [])
  const virus = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const front = geneN ? Math.min(1.05, lisse(0.8, 2, s) * 1.05) : lisse(0.8, 3.8, s) * 4.6
  useFrame(({ clock }) => {
    const m = virus.current
    if (!m) return
    const t = clock.elapsedTime
    CEL.forEach((c, i) => {
      const inf = c.d <= front
      for (let k = 0; k < 10; k++) {
        const n = i * 10 + k
        o.position.set(c.x + (hasard(n) - 0.5) * 0.5, c.y + (hasard(n, 1) - 0.5) * 0.5, 0.22 + 0.02 * Math.sin(t + n))
        o.rotation.set(0, 0, hasard(n, 2) * Math.PI + t * 0.2)
        o.scale.setScalar(inf ? 1 : 0.0001)
        o.updateMatrix(); m.setMatrixAt(n, o.matrix)
      }
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      {CEL.map((c, i) => {
        const inf = c.d <= front
        const hyper = geneN && inf && c.d > 0.5
        const col = hyper ? '#6B3D22' : inf ? '#B7C96A' : '#5E9440'
        return (
          <group key={i} position={[c.x, c.y, 0]}>
            <mesh scale={[0.37, 0.37, 0.2]}><boxGeometry args={[2, 2, 2]} /><meshPhysicalMaterial color="#DDE8C8" roughness={0.6} transparent opacity={0.55} /></mesh>
            <mesh scale={[0.33, 0.33, 0.17]}><boxGeometry args={[2, 2, 2]} /><meshPhysicalMaterial color={col} roughness={0.5} /></mesh>
            <mesh position={[0.12, 0.1, 0.18]} scale={0.08}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={hyper ? '#3E2412' : '#7B6A9A'} /></mesh>
            {Array.from({ length: 5 }, (_, k) => <mesh key={k} position={[-0.2 + hasard(i * 5 + k) * 0.3, -0.2 + hasard(i * 5 + k, 1) * 0.3, 0.18]} scale={[0.05, 0.03, 0.02]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color={hyper ? '#4E3A22' : '#3F7A2E'} /></mesh>)}
            {/* les plasmodesmes vers la cellule de droite et celle du dessus */}
            {i % 5 < 4 && [-0.15, 0, 0.15].map((dy, k) => <mesh key={`pd${k}`} position={[0.4, dy, 0.1]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012 + (inf ? 0.008 : 0), 0.012 + (inf ? 0.008 : 0), 0.12, 6]} /><meshStandardMaterial color="#C9B48A" /></mesh>)}
          </group>
        )
      })}
      <instancedMesh ref={virus} args={[undefined, undefined, 150]}>
        <cylinderGeometry args={[0.012, 0.012, 0.16, 6]} /><meshStandardMaterial color="#7A3E8E" />
      </instancedMesh>
      <Etiquette position={[0.4, 1.4, 0.3]}>plasmodesmes : des canaux entre cellules</Etiquette>
      {geneN && s > 1.5 && <Etiquette position={[0.4, -1.45, 0.3]} couleur="#6B3D22" fort>anneau de cellules mortes : le virus est enfermé</Etiquette>}
    </group>
  )
}

/** Flétrissement bactérien : un vaisseau du xylème ; l'eau monte, puis bactéries et polysaccharide le bouchent. */
function TissuXyleme({ s }: { s: number }) {
  const eau = useRef<Group>(null)
  const bact = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const spirale = useMemo(() => new CatmullRomCurve3(Array.from({ length: 120 }, (_, i) => { const a = i * 0.45; return new Vector3(Math.cos(a) * 0.48, -1.6 + i * (3.2 / 119), Math.sin(a) * 0.48) })), [])
  const bouche = lisse(2, 3.7, s)
  const geoSpirale = useMemo(() => tubeR(spirale, () => 0.03, 600, 6), [spirale])
  useFrame(({ clock }, dt) => {
    const vitesse = 1.2 * (1 - 0.95 * bouche)
    eau.current?.children.forEach((m, i) => {
      m.position.y += dt * vitesse * (0.8 + 0.4 * hasard(i))
      if (m.position.y > 1.6) m.position.y = -1.6
      m.position.x = Math.sin(i * 2.3) * 0.25; m.position.z = Math.cos(i * 1.7) * 0.25
    })
    const m = bact.current
    if (!m) return
    const n = Math.round(160 * lisse(0.9, 3.4, s))
    const t = clock.elapsedTime
    for (let i = 0; i < 160; i++) {
      o.position.set((hasard(i) - 0.5) * 0.7, -1.5 + hasard(i, 1) * 3 * lisse(0.9, 2.6, s + hasard(i, 2) * 0.6), (hasard(i, 3) - 0.5) * 0.7)
      o.rotation.set(hasard(i, 4) * 3, t * 0.3 + i, 0)
      o.scale.setScalar(i < n ? 1 : 0.0001)
      o.updateMatrix(); m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <group rotation={[0, 0, 0]}>
      <mesh><cylinderGeometry args={[0.5, 0.5, 3.2, 36, 1, true]} /><meshPhysicalMaterial color="#E8D8B0" roughness={0.3} transparent opacity={0.25} depthWrite={false} side={2} /></mesh>
      <mesh geometry={geoSpirale}><meshPhysicalMaterial color="#B89A5E" roughness={0.5} /></mesh>
      {/* les cellules vivantes autour du vaisseau */}
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} position={[(i % 2 ? 1 : -1) * 0.95, -1.35 + Math.floor(i / 2) * 0.55, -0.1]} scale={[0.35, 0.26, 0.3]}><sphereGeometry args={[1, 14, 10]} /><meshPhysicalMaterial color="#B9D38D" roughness={0.55} /></mesh>
      ))}
      <group ref={eau}>
        {Array.from({ length: 30 }, (_, i) => <mesh key={i} position={[0, -1.6 + (i / 30) * 3.2, 0]} scale={0.04}><sphereGeometry args={[1, 8, 6]} /><meshPhysicalMaterial color="#3A6FB0" transparent opacity={0.8} /></mesh>)}
      </group>
      <instancedMesh ref={bact} args={[undefined, undefined, 160]}><capsuleGeometry args={[0.022, 0.06, 4, 8]} /><meshStandardMaterial color="#8A6A50" /></instancedMesh>
      {bouche > 0.05 && <mesh position={[0, 0.1, 0]} scale={[0.46, 1.5 * bouche, 0.46]}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color="#EEE6CF" roughness={0.2} transparent opacity={0.5} depthWrite={false} /></mesh>}
      <Etiquette position={[0, 1.85, 0.3]}>l’eau monte ↑</Etiquette>
      {s > 1 && <Etiquette position={[1.35, 0.4, 0.3]} couleur="#8A6A50" fort>bactéries</Etiquette>}
      {bouche > 0.3 && <Etiquette position={[-1.45, 0.0, 0.3]}>polysaccharide qui bouche</Etiquette>}
    </group>
  )
}

/** Galle du collet : Agrobacterium transfère son T-DNA, puis les cellules prolifèrent. */
function TissuGalle({ s }: { s: number }) {
  const transfert = lisse(0.9, 1.9, s), prolif = lisse(2, 4, s)
  const N = Math.round(1 + 22 * prolif)
  const brin = useMemo(() => tubeR(new CatmullRomCurve3([new Vector3(1.25, 0.75, 0.2), new Vector3(0.9, 0.55, 0.35), new Vector3(0.5, 0.35, 0.3), new Vector3(0.15, 0.12, 0.3)]), () => 0.018, 40, 6), [])
  const b = useRef<Mesh>(null)
  useFrame(() => { if (b.current) { b.current.geometry.setDrawRange(0, Math.floor(transfert * 40 * 6 * 6)); b.current.visible = s > 0.9 && s < 2.4 } })
  const POS = useMemo(() => Array.from({ length: 23 }, (_, i) => {
    if (i === 0) return [0, 0, 0] as [number, number, number]
    const a = i * 2.4, r = 0.5 * Math.sqrt(i)
    return [Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.7, (hasard(i) - 0.5) * 0.4] as [number, number, number]
  }), [])
  return (
    <group>
      {POS.map((p, i) => i < N && (
        <group key={i} position={p}>
          <mesh scale={[0.32, 0.3, 0.28]}><icosahedronGeometry args={[1, 2]} /><meshPhysicalMaterial color={i === 0 ? '#D8E4B8' : new Color('#D8E4B8').lerp(new Color('#C9A96A'), 0.6).getStyle()} roughness={0.55} flatShading /></mesh>
          <mesh position={[0.05, 0.05, 0.22]} scale={0.1}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={s > 1.8 ? '#B8943F' : '#7B6A9A'} /></mesh>
        </group>
      ))}
      {/* les bactéries accrochées à la cellule */}
      {[[1.3, 0.8], [1.45, 0.55], [1.1, 0.95]].map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0.2]} rotation={[0, 0, 0.6 + i]} scale={Math.max(0.01, lisse(0.4, 0.9, s))}><capsuleGeometry args={[0.05, 0.16, 4, 10]} /><meshStandardMaterial color="#8A6A50" /></mesh>
      ))}
      <mesh ref={b} geometry={brin}><meshStandardMaterial color="#E3B53E" emissive="#E3B53E" emissiveIntensity={0.4} /></mesh>
      {s > 0.6 && s < 2.2 && <Etiquette position={[1.45, 1.25, 0.3]} couleur="#8A6A50" fort>Agrobacterium injecte le T-DNA</Etiquette>}
      {prolif > 0.2 && <Etiquette position={[0, -1.65, 0.3]} couleur="#8A6A3A" fort>les cellules se divisent sans arrêt</Etiquette>}
    </group>
  )
}

/** Nématodes : une racine en coupe ; la larve gagne le cylindre central, des cellules géantes la nourrissent. */
function TissuRacine({ s }: { s: number }) {
  const entre = lisse(0.8, 2, s), geantes = lisse(1.9, 3, s), femelle = lisse(2.9, 3.8, s)
  const chemin = useMemo(() => new CatmullRomCurve3([new Vector3(2.0, 0.6, 0.2), new Vector3(1.4, 0.4, 0.25), new Vector3(0.9, 0.1, 0.25), new Vector3(0.5, 0.05, 0.25)]), [])
  const ver = useRef<Group>(null)
  useFrame(({ clock }) => {
    const g = ver.current
    if (!g) return
    const t = clock.elapsedTime
    const p = chemin.getPoint(entre)
    g.position.copy(p)
    g.rotation.z = Math.atan2(-0.4, -1) + 0.15 * Math.sin(t * 4) * (1 - femelle)
    g.scale.set(1 + 2.2 * femelle, 1 - 0.2 * femelle, 1 + 1.4 * femelle)
  })
  return (
    <group>
      {/* épiderme, écorce, endoderme, cylindre central */}
      {Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2; return <mesh key={`e${i}`} position={[Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0]} scale={[0.17, 0.17, 0.3]}><sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#E9DCC2" roughness={0.6} /></mesh> })}
      {[1.42, 1.1].flatMap((r, l) => Array.from({ length: l ? 18 : 22 }, (_, i) => { const a = (i / (l ? 18 : 22)) * Math.PI * 2 + l * 0.2; return <mesh key={`c${l}${i}`} position={[Math.cos(a) * r, Math.sin(a) * r, 0]} scale={[0.2, 0.2, 0.3]}><sphereGeometry args={[1, 12, 10]} /><meshPhysicalMaterial color="#EFE6D2" roughness={0.6} /></mesh> }))}
      <mesh><torusGeometry args={[0.78, 0.04, 8, 60]} /><meshStandardMaterial color="#C9A96A" /></mesh>
      <mesh position={[0, 0, -0.05]}><circleGeometry args={[0.76, 40]} /><meshStandardMaterial color="#E6EFD2" /></mesh>
      {/* le xylème en étoile */}
      {Array.from({ length: 4 }, (_, i) => <mesh key={`x${i}`} rotation={[0, 0, (i / 4) * Math.PI * 2]} position={[0, 0, 0.05]}><boxGeometry args={[1.1, 0.12, 0.08]} /><meshStandardMaterial color="#B89A5E" /></mesh>)}
      {/* les cellules géantes, à nombreux noyaux */}
      {[[0.3, 0.25], [0.2, -0.28], [0.52, -0.05]].map(([x, y], i) => (
        <group key={`g${i}`} position={[x, y, 0.12]} scale={Math.max(0.01, geantes)}>
          <mesh scale={[0.24, 0.2, 0.15]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#E7B9A6" roughness={0.45} /></mesh>
          {Array.from({ length: 6 }, (_, k) => <mesh key={k} position={[(hasard(i * 6 + k) - 0.5) * 0.3, (hasard(i * 6 + k, 1) - 0.5) * 0.24, 0.1]} scale={0.035}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#7B4E9A" /></mesh>)}
        </group>
      ))}
      {/* le nématode */}
      <group ref={ver}>
        <mesh rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.045, 0.5, 6, 12]} /><meshPhysicalMaterial color="#C58A5E" roughness={0.4} /></mesh>
      </group>
      {/* la masse d'œufs, dehors */}
      <group position={[1.95, 0.1, 0.25]} scale={Math.max(0.01, femelle)}>
        <mesh scale={[0.3, 0.22, 0.2]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#F6EED7" roughness={0.2} transparent opacity={0.6} /></mesh>
        {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[(hasard(i) - 0.5) * 0.4, (hasard(i, 1) - 0.5) * 0.3, 0.05]} scale={[0.04, 0.025, 0.025]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#E9D7A0" /></mesh>)}
      </group>
      <Etiquette position={[-1.6, 1.85, 0.3]}>épiderme, écorce</Etiquette>
      <Etiquette position={[-1.2, -0.25, 0.3]}>cylindre central</Etiquette>
      {entre > 0.2 && femelle < 0.3 && <Etiquette position={[1.6, 0.95, 0.3]} couleur="#A0522D" fort>la larve migre vers le centre</Etiquette>}
      {geantes > 0.3 && <Etiquette position={[0.4, -0.9, 0.4]} couleur="#9A5A4A" fort>cellules géantes</Etiquette>}
      {femelle > 0.3 && <Etiquette position={[1.95, 0.55, 0.4]}>femelle gonflée, masse d’œufs</Etiquette>}
    </group>
  )
}

/** Pourriture grise : la spore germe sur le tépale, tue les cellules, puis forme des conidiophores en grappes. */
function TissuBotrytis({ s }: { s: number }) {
  const germe = lisse(0.8, 1.8, s), tue = lisse(1.8, 3, s), conid = lisse(2.8, 3.8, s)
  const CEL = useMemo(() => Array.from({ length: 30 }, (_, i) => ({ x: -1.875 + (i % 6) * 0.75 + (Math.floor(i / 6) % 2) * 0.2, z: -1.2 + Math.floor(i / 6) * 0.6 })), [])
  const tube = useMemo(() => tubeR(new CatmullRomCurve3([new Vector3(-0.2, 0.3, 0.2), new Vector3(0.2, 0.25, 0.3), new Vector3(0.55, 0.15, 0.1), new Vector3(0.8, 0.0, -0.3)]), () => 0.03, 30, 6), [])
  const t = useRef<Mesh>(null)
  useFrame(() => { if (t.current) t.current.geometry.setDrawRange(0, Math.floor(germe * 30 * 6 * 6)) })
  return (
    <group rotation={[0.5, 0, 0]}>
      {/* l'épiderme du tépale, cellules bombées */}
      {CEL.map((c, i) => {
        const d = Math.hypot(c.x - 0.3, c.z - 0.1)
        const morte = tue * 2.2 > d
        return <mesh key={i} position={[c.x, 0, c.z]} scale={[0.36, 0.16, 0.29]}><sphereGeometry args={[1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color={morte ? '#6B4A2E' : '#F3C7D3'} roughness={morte ? 0.9 : 0.35} clearcoat={morte ? 0 : 0.6} /></mesh>
      })}
      {/* la spore et son tube germinatif */}
      <mesh position={[-0.25, 0.32, 0.2]} scale={[0.09, 0.07, 0.07]}><sphereGeometry args={[1, 14, 10]} /><meshPhysicalMaterial color="#8E8A84" roughness={0.6} /></mesh>
      <mesh ref={t} geometry={tube}><meshPhysicalMaterial color="#E8E5DC" roughness={0.5} /></mesh>
      {/* les conidiophores en arbre et leurs grappes */}
      {[[-1.1, -0.6], [0.6, 0.8], [1.3, -0.4], [-0.4, 0.9]].map(([x, z], i) => (
        <group key={i} position={[x, 0.12, z]} scale={Math.max(0.01, conid)}>
          <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.02, 0.025, 0.9, 6]} /><meshStandardMaterial color="#B7B1A6" /></mesh>
          {[-1, 0, 1].map((k) => (
            <group key={k} position={[k * 0.12, 0.92 + Math.abs(k) * -0.06, 0]} rotation={[0, 0, -k * 0.5]}>
              <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.01, 0.012, 0.14, 5]} /><meshStandardMaterial color="#B7B1A6" /></mesh>
              {Array.from({ length: 7 }, (_, j) => <mesh key={j} position={[(hasard(i * 21 + k * 7 + j) - 0.5) * 0.12, 0.16 + hasard(i * 21 + k * 7 + j, 1) * 0.1, (hasard(i * 21 + k * 7 + j, 2) - 0.5) * 0.12]} scale={0.032}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#8E8A84" /></mesh>)}
            </group>
          ))}
        </group>
      ))}
      {germe > 0.2 && tue < 0.3 && <Etiquette position={[-0.6, 0.75, 0.3]}>la spore germe et perce la cuticule</Etiquette>}
      {tue > 0.3 && <Etiquette position={[1.6, 0.3, 1.2]} couleur="#6B4A2E" fort>cellules tuées</Etiquette>}
      {conid > 0.3 && <Etiquette position={[-1.1, 1.45, -0.6]}>conidiophores en grappes</Etiquette>}
    </group>
  )
}

export function Vegetal4({ variante, etape, s, on }: { variante: VarianteVegetale; etape: number; s: number; on: Record<string, boolean> }) {
  const P = PROFILS[variante]
  const compact = useCompact()
  const geneN = variante === 'tmv' && !!on.geneN
  const n = P.vecu.length
  const k = Math.max(0, Math.min(n - 1, etape))
  const vecu = geneN && k > 1 && P.vecuN ? P.vecuN : P.vecu[k]
  const cellule = geneN && k > 0 && P.celluleN ? P.celluleN : P.cellule[Math.min(P.cellule.length - 1, k)]
  const camMacro: [number, number, number] = variante === 'botrytis' ? [0, 0.6, compact ? 7.5 : 5.6] : [0, 3.0, compact ? 7.4 : 5.3]
  return (
    <div className="flex h-full w-full flex-col gap-2 max-[1023px]:h-auto">
      <Bande n="1" titre="La plante : ce qu’on voit au jardin ou au champ" className="flex-none">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="w-[240px] flex-none text-[13px] font-medium leading-snug text-ink">{vecu}</p>
          <Courbes P={P} s={s} protege={geneN} />
          {P.jauges.map((j) => {
            const i = geneN ? Math.min(1, k) : Math.min(j.niveaux.length - 1, k)
            return <Jauge key={j.nom} nom={j.nom} val={j.niveaux[i]} k={j.valeurs[i]} couleur={j.mauvais(i) ? '#B8431F' : '#2F6B3A'} note={j.note} />
          })}
        </div>
      </Bande>
      <div className="flex min-h-0 flex-1 gap-2 max-[1023px]:flex-col">
        <Bande n="2" titre="La plante entière, ce qu’on verrait à l’œil nu" className="flex-[1.2] max-[1023px]:h-[340px] max-[1023px]:flex-none">
          <Stage3D className="h-full w-full" shadows={false} fit={false} camera={camMacro} maxDistance={30}>
            <Amorce /><group position={[0, variante === 'botrytis' ? -0.4 : -0.9, 0]}><Macro variante={variante} s={s} geneN={geneN} /></group>
          </Stage3D>
        </Bande>
        <Bande n="3" titre={<><span>{'Le tissu'}</span>{' · '}<span>{P.tissu}</span></>} className="flex-1 max-[1023px]:h-[320px] max-[1023px]:flex-none">
          <Stage3D className="h-full w-full" shadows={false} fit={false} camera={compact ? [0, 0.4, 7.5] : [0, 0.4, 5.6]} maxDistance={30}>
            <Amorce />
            <group rotation={[0.15, -0.25, 0]}>
              {variante === 'mildiou' && <TissuMildiou s={s} />}
              {variante === 'tmv' && <TissuTmv s={s} geneN={geneN} />}
              {variante === 'ralstonia' && <TissuXyleme s={s} />}
              {variante === 'galle' && <TissuGalle s={s} />}
              {variante === 'nematode' && <TissuRacine s={s} />}
              {variante === 'botrytis' && <TissuBotrytis s={s} />}
            </group>
          </Stage3D>
        </Bande>
      </div>
      <Bande n="4" titre="La cellule : le mécanisme" className="flex-none">
        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] leading-snug text-ink">{cellule}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-muted">
            {P.acteurs.map(([c, nom]) => <span key={nom}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: c }} />{nom}</span>)}
          </div>
        </div>
      </Bande>
    </div>
  )
}

