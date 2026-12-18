import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { AppareilMasculin, Masse, PROSTATE, RAYON_PROSTATE, RAYON_TESTICULE, TESTICULE } from '@/components/repro/AppareilMasculin'
import { TubeSeminifere } from '@/components/repro/Masculin3D'
import { useCompact } from '@/components/V3Shell'
import { Bande, Jauge } from './Infarctus4'

/**
 * Les pathologies de l'appareil masculin sur le même gabarit en 4 bandes que
 * les pathologies féminines : ce que vit la personne (avec ses courbes),
 * l'appareil génital tel qu'on le verrait (AppareilMasculin, le même qu'au
 * niveau organe), le tissu en 3D, le mécanisme cellulaire.
 * Sources : Vogt 1996 (AZF), Groth 2013 (Klinefelter), Jørgensen 2015 (GCNIS),
 * McNeal 1988 (zones de la prostate), Humphrey 2007 (cellules basales),
 * Tomlins 2005 (TMPRSS2-ERG).
 */

export type SceneMasculine = 'azf' | 'klinefelter' | 'tumeur' | 'prostate'

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

interface Courbe { nom: string; couleur: string; f: (x: number) => number; tirets?: boolean }
interface Profil {
  vecu: string[]
  courbes: Courbe[]
  legende: (x: number) => string
  jauges: { nom: string; note?: string; niveaux: string[]; valeurs: number[]; mauvais: (k: number) => boolean }[]
  tissu: string
  cellule: string[]
  acteurs: [string, string][]
}

const marche = (vals: number[]) => (x: number) => vals[Math.max(0, Math.min(vals.length - 1, Math.round(x)))]

const PROFILS: Record<SceneMasculine, Profil> = {
  azf: {
    vecu: [
      'Fertilité normale.',
      'Le couple n’arrive pas à concevoir ; le spermogramme montre très peu de spermatozoïdes, parfois aucun.',
      'Aucun spermatozoïde dans le sperme (azoospermie). La puberté et la virilité sont normales.',
      'Aucun spermatozoïde ; les testicules sont souvent un peu plus petits.',
    ],
    courbes: [
      { nom: 'spermatozoïdes', couleur: '#3A6FB0', f: marche([1, 0.12, 0, 0]) },
      { nom: 'FSH', couleur: '#2F6B3A', f: marche([0.3, 0.45, 0.7, 0.85]) },
      { nom: 'testostérone', couleur: '#B8431F', f: () => 0.62 },
    ],
    legende: (x) => x < 0.5 ? 'sans délétion' : 'la testostérone reste normale : seule la lignée germinale manque',
    jauges: [
      { nom: 'Spermatozoïdes', niveaux: ['normaux', 'rares ou absents', 'absents', 'absents'], valeurs: [1, 0.15, 0.02, 0.02], mauvais: (k) => k > 0 },
      { nom: 'Concevoir naturellement', note: 'AZFc : des spermatozoïdes sont parfois retrouvés dans le testicule (FIV-ICSI)', niveaux: ['possible', 'très difficile', 'impossible', 'impossible'], valeurs: [1, 0.25, 0.03, 0.03], mauvais: (k) => k > 0 },
    ],
    tissu: 'le tube séminifère en coupe',
    cellule: [
      'Dans le tube, les spermatogonies se divisent puis entrent en méiose ; les cellules de Sertoli les nourrissent jusqu’aux spermatozoïdes.',
      'AZFc (gènes DAZ) : la lignée va jusqu’au bout, mais produit très peu.',
      'AZFb : la lignée s’arrête en méiose, au stade de spermatocyte.',
      'AZFa (USP9Y, DDX3Y) : plus aucune cellule germinale ; seules restent les cellules de Sertoli.',
    ],
    acteurs: [['#C9A0D6', 'spermatogonies, spermatocytes'], ['#3A6FB0', 'spermatozoïdes'], ['#EBD3C3', 'cellules de Sertoli'], ['#E39C2E', 'cellules de Leydig']],
  },
  klinefelter: {
    vecu: [
      'Un garçon comme les autres : souvent aucun signe.',
      'À la puberté, les testicules restent petits ; parfois de grandes jambes, une poitrine qui se développe.',
      'Adulte : infertilité, testostérone souvent basse (fatigue, moins de muscle). Le diagnostic est souvent posé tard, vers 30 à 40 ans.',
    ],
    courbes: [
      { nom: 'FSH', couleur: '#2F6B3A', f: (a) => 0.08 + 0.85 * lisse(11, 16, a) },
      { nom: 'testostérone', couleur: '#B8431F', f: (a) => 0.04 + 0.42 * lisse(11, 15, a) - 0.14 * lisse(18, 30, a) },
      { nom: 'testostérone attendue', couleur: '#9AA19C', f: (a) => 0.04 + 0.72 * lisse(11, 16, a), tirets: true },
    ],
    legende: (a) => a < 11 ? 'avant la puberté, tout est bas' : 'l’hypophyse pousse (FSH haute), le testicule répond mal',
    jauges: [
      { nom: 'Testicules', niveaux: ['normaux pour l’âge', 'restent petits', 'petits et fermes'], valeurs: [0.9, 0.45, 0.25], mauvais: (k) => k > 0 },
      { nom: 'Testostérone', note: 'un traitement substitutif la remplace', niveaux: ['normale pour l’âge', 'souvent basse', 'basse'], valeurs: [0.9, 0.5, 0.35], mauvais: (k) => k > 0 },
    ],
    tissu: 'le tube séminifère en coupe',
    cellule: [
      'Caryotype 47,XXY : un chromosome X en plus. Dans l’enfance, les tubes contiennent encore des cellules germinales.',
      'À la puberté, les cellules germinales disparaissent en masse ; la paroi des tubes s’épaissit.',
      'Les tubes sont fibrosés ; les cellules de Leydig s’entassent entre eux mais font peu de testostérone. L’hypophyse compense : FSH et LH élevées.',
    ],
    acteurs: [['#C9A0D6', 'cellules germinales'], ['#CFC8BC', 'tube fibrosé'], ['#E39C2E', 'cellules de Leydig'], ['#2F6B3A', 'FSH, LH']],
  },
  tumeur: {
    vecu: [
      'Rien de particulier.',
      'Une boule dure dans un testicule, souvent sans douleur ; parfois une sensation de lourdeur.',
      'La masse grossit. Il faut consulter vite : l’échographie confirme, le testicule est retiré, et ces cancers guérissent très souvent.',
    ],
    courbes: [
      { nom: 'taille de la masse', couleur: '#B8431F', f: (m) => 0.04 + 0.9 * lisse(1, 12, m) },
      { nom: 'testostérone', couleur: '#9AA19C', f: () => 0.62, tirets: true },
    ],
    legende: (m) => m < 2 ? 'la lésion est encore microscopique' : 'l’autre testicule continue de faire la testostérone',
    jauges: [
      { nom: 'Masse', niveaux: ['aucune', 'petite, dure', 'palpable, qui grossit'], valeurs: [0.02, 0.4, 0.85], mauvais: (k) => k > 0 },
      { nom: 'Douleur', note: 'l’autopalpation la fait découvrir tôt', niveaux: ['aucune', 'souvent aucune', 'souvent aucune'], valeurs: [0.02, 0.1, 0.15], mauvais: () => false },
    ],
    tissu: 'le tube séminifère : la néoplasie germinale',
    cellule: [
      'Pendant la vie fœtale, des cellules germinales restent immatures (GCNIS) ; elles gardent des marqueurs embryonnaires comme OCT4 et KIT.',
      'Après la puberté, elles prolifèrent le long de la paroi des tubes ; un gain du bras court du chromosome 12 (isochromosome 12p) est très fréquent.',
      'Elles envahissent le testicule : séminome ou non-séminome. Ces cellules sont très sensibles à la chimiothérapie au platine.',
    ],
    acteurs: [['#7A5AA6', 'cellules GCNIS'], ['#EBD3C3', 'cellules de Sertoli'], ['#F0E9DC', 'tumeur'], ['#E39C2E', 'cellules de Leydig']],
  },
  prostate: {
    vecu: [
      'Rien de particulier.',
      'Le plus souvent rien : le nodule naît en périphérie de la glande, loin de l’urètre. Un dosage du PSA ou un toucher rectal le révèle.',
      'Il évolue le plus souvent lentement ; s’il sort de la glande, il peut gagner les ganglions et les os. Souvent, une surveillance suffit.',
    ],
    courbes: [
      { nom: 'PSA', couleur: '#B8431F', f: (a) => 0.12 + 0.75 * lisse(2, 20, a) },
      { nom: 'taille du nodule', couleur: '#6A4C93', f: (a) => 0.03 + 0.8 * lisse(1, 20, a) },
    ],
    legende: () => 'le PSA monte souvent, mais pas toujours : il n’est pas spécifique',
    jauges: [
      { nom: 'Gêne urinaire', note: 'plutôt le fait de l’adénome, au centre', niveaux: ['aucune', 'souvent aucune', 'parfois'], valeurs: [0.03, 0.1, 0.4], mauvais: (k) => k > 1 },
      { nom: 'Étendue', niveaux: ['aucune', 'dans la glande', 'peut en sortir'], valeurs: [0.02, 0.35, 0.8], mauvais: (k) => k > 0 },
    ],
    tissu: 'les glandes de la prostate',
    cellule: [
      'Une glande saine : des cellules luminales qui sécrètent (dont le PSA), bordées dehors par une couche de cellules basales.',
      'Dans le nodule, de petites glandes serrées sans cellules basales, aux gros nucléoles ; souvent une fusion TMPRSS2-ERG, sous contrôle des androgènes.',
      'Les cellules envahissent ; bloquer le signal des androgènes freine leur croissance.',
    ],
    acteurs: [['#E8C4B0', 'cellules luminales'], ['#8A6A50', 'cellules basales'], ['#6A4C93', 'cellules cancéreuses'], ['#E3B53E', 'androgènes']],
  },
}

/** Les courbes de la pathologie sur son propre axe (années, mois, région délétée), le curseur au moment présent. */
function Courbes({ P, x, min, max, reperes }: { P: Profil; x: number; min: number; max: number; reperes: string[] }) {
  const W = 270, H = 70
  const X = (v: number) => 4 + ((v - min) / (max - min)) * (W - 8)
  const Y = (v: number) => H - 4 - v * (H - 14)
  const chemin = (f: (x: number) => number) => {
    let d = ''
    for (let k = 0; k <= 120; k++) { const v = min + (k / 120) * (max - min); d += `${k ? 'L' : 'M'}${X(v).toFixed(1)} ${Y(f(v)).toFixed(1)}` }
    return d
  }
  return (
    <div className="flex flex-col">
      <svg width={W} height={H + 26} role="img" aria-label="Évolution des signes au fil de la maladie">
        {reperes.map((r, k) => {
          const v = min + (max - min) * k / Math.max(1, reperes.length - 1)
          return <text key={k} x={Math.min(W - 4, Math.max(4, X(v)))} y={H + 6} fontSize={9} fill="#8A918C" textAnchor={k === 0 ? 'start' : k === reperes.length - 1 ? 'end' : 'middle'}>{r}</text>
        })}
        <line x1={4} x2={W - 4} y1={H - 4} y2={H - 4} stroke="rgba(21,26,26,0.15)" />
        {P.courbes.map((c) => <path key={c.nom} d={chemin(c.f)} fill="none" stroke={c.couleur} strokeWidth={1.6} strokeDasharray={c.tirets ? '3 3' : undefined} />)}
        <line x1={X(x)} x2={X(x)} y1={2} y2={H - 4} stroke="#1B1F1D" strokeDasharray="2 3" />
        {P.courbes.map((c, i) => (
          <g key={c.nom} transform={`translate(${4 + i * 92}, ${H + 21})`}><rect width={9} height={2} y={-3} fill={c.couleur} /><text x={12} y={0} fontSize={9.5} fill="#4A524D">{c.nom}</text></g>
        ))}
      </svg>
      <span className="max-w-[270px] text-[10.5px] leading-tight text-ink-muted">{P.legende(x)}</span>
    </div>
  )
}

/* ---------------------------------------------------------------- l'organe : ce que la pathologie y change */

function Macro({ scene, s, x }: { scene: SceneMasculine; s: number; x: number }) {
  const [cx, cy, cz] = TESTICULE.ouvert
  const [rx, ry] = RAYON_TESTICULE
  if (scene === 'azf') {
    const k = Math.round(x)
    return (
      <AppareilMasculin flux={[1, 0.15, 0, 0][k]} testicules={k === 3 ? 0.85 : 1}
        enfants={<>
          <Etiquette position={[2.55, -0.9, 0.3]} couleur={k ? '#B8431F' : '#3A6FB0'} fort>{['spermatozoïdes dans le déférent', 'très peu de spermatozoïdes', 'plus aucun spermatozoïde', 'plus aucun spermatozoïde'][k]}</Etiquette>
          {k > 0 && <Etiquette position={[2.6, -2.75, 0.4]}>{k === 3 ? 'testicule plus petit' : 'testicule d’aspect normal'}</Etiquette>}
        </>} />
    )
  }
  if (scene === 'klinefelter') {
    const pub = lisse(11, 18, x)
    return (
      <AppareilMasculin flux={0} testicules={0.55 - 0.05 * pub} fibrose={pub} leydig={pub}
        enfants={<>
          <Etiquette position={[2.55, -2.35, 0.4]} fort>{x < 11 ? 'testicules d’enfant' : 'restent petits et fermes'}</Etiquette>
          {x >= 11 && <Etiquette position={[2.4, -2.85, 0.4]}>tubes fibrosés, amas de Leydig</Etiquette>}
          <Etiquette position={[2.55, -0.9, 0.3]} couleur="#B8431F">{x < 11 ? 'pas encore de spermatozoïdes' : 'pas de spermatozoïdes'}</Etiquette>
        </>} />
    )
  }
  if (scene === 'tumeur') {
    const m = lisse(1.2, 4, s)
    return (
      <AppareilMasculin flux={0.75} ouvert={1 + 0.3 * m}
        enfants={<>
          <group position={[cx, cy, cz]} rotation={[0, 0, 0.18]}>
            {/* des foyers microscopiques le long des tubes, puis une masse blanchâtre lobulée qui remplace le parenchyme */}
            {s < 1.6 && Array.from({ length: 10 }, (_, i) => (
              <mesh key={i} position={[(hasard(i) - 0.5) * rx * 1.2, (hasard(i, 1) - 0.5) * ry * 1.3, 0.06]} scale={0.03 * lisse(0.2, 1, s)}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#7A5AA6" /></mesh>
            ))}
            <Masse position={[-0.04, -0.12, 0.02]} r={m > 0.01 ? 0.08 + 0.3 * m : 0} aplati={0.45} couleur="#F4EEE2" graine={5} force={0.2} />
          </group>
          {s < 1.6 && s > 0.3 && <Etiquette position={[2.5, -2.3, 0.4]}>cellules GCNIS (microscopiques)</Etiquette>}
          {m > 0.2 && <Etiquette position={[2.45, -2.75, 0.4]} couleur="#B8431F" fort>masse dure dans le testicule</Etiquette>}
        </>} />
    )
  }
  // prostate : le nodule naît dans la zone périphérique, en arrière et sur le côté
  const n = lisse(0.6, 4, s)
  const [px, py, pz] = PROSTATE
  return (
    <AppareilMasculin flux={1}
      enfants={<>
        <Masse position={[px + RAYON_PROSTATE[0] * 0.55, py - RAYON_PROSTATE[1] * 0.35, pz + 0.04]} r={0.05 + 0.2 * n} couleur="#EDE2CC" graine={9} force={0.25} />
        <Etiquette position={[px - 1.55, py + 0.05, 0.4]}>zone de transition, autour de l’urètre</Etiquette>
        {n > 0.1 && <Etiquette position={[px + 1.5, py - 0.2, 0.4]} couleur="#6A4C93" fort>nodule, zone périphérique</Etiquette>}
        {s > 3.2 && <Etiquette position={[px + 1.45, py - 0.55, 0.4]}>il peut franchir la capsule</Etiquette>}
      </>} />
  )
}

/* ---------------------------------------------------------------- le tissu */

/** Néoplasie germinale : de grandes cellules claires le long de la lame basale, puis qui remplissent le tube. */
function Gcnis({ s }: { s: number }) {
  const n = Math.round(22 * lisse(0.3, 1.6, s))
  const plein = lisse(2.2, 3.8, s)
  return (
    <group position={[0, 0.3, 0.05]}>
      {Array.from({ length: 22 }, (_, i) => i < n && (
        <group key={i} position={[Math.cos((i / 22) * Math.PI * 2) * 1.5, Math.sin((i / 22) * Math.PI * 2) * 1.5, 0]}>
          <mesh scale={0.17}><sphereGeometry args={[1, 14, 10]} /><meshPhysicalMaterial color="#E7DDF0" roughness={0.4} transmission={0.2} /></mesh>
          <mesh scale={0.08} position={[0, 0, 0.1]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#7A5AA6" /></mesh>
        </group>
      ))}
      {plein > 0.02 && Array.from({ length: 40 }, (_, i) => {
        const a = hasard(i) * Math.PI * 2, r = 1.35 * Math.sqrt(hasard(i, 1))
        return (
          <group key={`p${i}`} position={[Math.cos(a) * r, Math.sin(a) * r, 0.02]} scale={plein}>
            <mesh scale={0.2}><sphereGeometry args={[1, 12, 8]} /><meshPhysicalMaterial color="#EDE4F2" roughness={0.5} /></mesh>
            <mesh scale={0.09} position={[0, 0, 0.12]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#6A4C93" /></mesh>
          </group>
        )
      })}
    </group>
  )
}

const ACINI: [number, number, number][] = [[-1.45, 0.7, 0.95], [1.3, 0.95, 0.8], [-0.2, -1.05, 0.85]]

/** Les glandes de la prostate : deux couches de cellules ; le cancer fait de petites glandes à une seule couche. */
function TissuProstate({ s }: { s: number }) {
  const cancer = lisse(0.8, 3.6, s)
  // les petites glandes du cancer : entre les grandes, sans se chevaucher
  const PETITES = useMemo(() => {
    const out: [number, number][] = []
    for (let i = 0; out.length < 11 && i < 400; i++) {
      const p: [number, number] = [(hasard(i, 7) - 0.5) * 4.6, (hasard(i, 8) - 0.5) * 3.1]
      const libre = ACINI.every(([x, y, R]) => Math.hypot(p[0] - x, p[1] - y) > R + 0.35) && out.every(([x, y]) => Math.hypot(p[0] - x, p[1] - y) > 0.6)
      if (libre) out.push(p)
    }
    return out
  }, [])
  const g = useRef<Group>(null)
  useFrame(({ clock }) => { if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 0.2) * 0.08 })
  const n = Math.round(PETITES.length * cancer)
  return (
    <group ref={g}>
      {/* le stroma fibromusculaire */}
      <mesh position={[0, 0, -0.2]}><boxGeometry args={[5.2, 3.6, 0.3]} /><meshPhysicalMaterial color="#E7CDBF" roughness={0.8} /></mesh>
      {Array.from({ length: 14 }, (_, i) => (
        <mesh key={`f${i}`} position={[(hasard(i, 4) - 0.5) * 4.8, (hasard(i, 5) - 0.5) * 3.2, -0.04]} rotation={[0, 0, hasard(i, 6) * Math.PI]}>
          <capsuleGeometry args={[0.035, 0.7, 4, 8]} /><meshStandardMaterial color="#D9A79A" />
        </mesh>
      ))}
      {ACINI.map(([x, y, R], a) => (
        <group key={a} position={[x, y, 0]}>
          <mesh position={[0, 0, -0.03]}><circleGeometry args={[R * 0.62, 40]} /><meshStandardMaterial color="#F6E4DC" /></mesh>
          {Array.from({ length: 24 }, (_, i) => {
            const t = (i / 24) * Math.PI * 2
            return (
              <group key={i} position={[Math.cos(t) * R * 0.75, Math.sin(t) * R * 0.75, 0]} rotation={[0, 0, t + Math.PI / 2]}>
                <mesh scale={[0.1, 0.19, 0.1]}><sphereGeometry args={[1, 12, 8]} /><meshPhysicalMaterial color="#EBC9B5" roughness={0.5} /></mesh>
                <mesh position={[0, -0.08, 0.06]} scale={0.05}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#6F5A8A" /></mesh>
              </group>
            )
          })}
          {/* la couche de cellules basales, aplaties contre la membrane */}
          {Array.from({ length: 20 }, (_, i) => {
            const t = (i / 20) * Math.PI * 2 + 0.1
            return <mesh key={`b${i}`} position={[Math.cos(t) * R * 0.98, Math.sin(t) * R * 0.98, 0]} rotation={[0, 0, t]} scale={[0.05, 0.13, 0.06]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#8A6A50" /></mesh>
          })}
        </group>
      ))}
      {PETITES.map(([x, y], i) => i < n && (
        <group key={`c${i}`} position={[x, y, 0.02]}>
          {Array.from({ length: 8 }, (_, k) => {
            const t = (k / 8) * Math.PI * 2
            return (
              <group key={k} position={[Math.cos(t) * 0.2, Math.sin(t) * 0.2, 0]}>
                <mesh scale={0.085}><sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#D8C2DD" roughness={0.5} /></mesh>
                <mesh scale={0.045} position={[0, 0, 0.06]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#4E3478" /></mesh>
              </group>
            )
          })}
        </group>
      ))}
      <Etiquette position={[-1.45, 1.85, 0.2]}>glande saine : deux couches</Etiquette>
      <Etiquette position={[-2.35, -0.55, 0.2]} couleur="#8A6A50">cellules basales</Etiquette>
      {n > 1 && <Etiquette position={[0.4, -2.05, 0.2]} couleur="#6A4C93" fort>petites glandes sans cellules basales</Etiquette>}
    </group>
  )
}

export function Masculin4({ scene, x, s, etape, min, max, reperes }: { scene: SceneMasculine; x: number; s: number; etape: number; min: number; max: number; reperes: string[] }) {
  const P = PROFILS[scene]
  const compact = useCompact()
  const n = P.vecu.length
  const k = Math.max(0, Math.min(n - 1, etape))
  // la spermatogenèse tourne dans le tube (64 jours en boucle)
  const tube = useRef(0)
  useEffect(() => {
    const id = window.setInterval(() => { tube.current = (tube.current + 0.6) % 64 }, 50)
    return () => window.clearInterval(id)
  }, [])
  const arret = scene === 'azf' ? [5, 5, 3, 0][Math.round(x)] : scene === 'klinefelter' ? 1 : 5
  const fibrose = scene === 'klinefelter' ? lisse(11, 18, x) : 0
  return (
    <div className="flex h-full w-full flex-col gap-2 max-[1023px]:h-auto">
      <Bande n="1" titre="Le corps : ce que vit la personne" className="flex-none">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="w-[240px] flex-none text-[13px] font-medium leading-snug text-ink">{P.vecu[k]}</p>
          <Courbes P={P} x={x} min={min} max={max} reperes={reperes} />
          {P.jauges.map((j) => {
            const i = Math.min(j.niveaux.length - 1, k)
            return <Jauge key={j.nom} nom={j.nom} val={j.niveaux[i]} k={j.valeurs[i]} couleur={j.mauvais(i) ? '#B8431F' : '#2F6B3A'} note={j.note} />
          })}
        </div>
      </Bande>
      <div className="flex min-h-0 flex-1 gap-2 max-[1023px]:flex-col">
        <Bande n="2" titre="L’appareil génital, ce qu’on verrait à l’œil nu" className="flex-[1.35] max-[1023px]:h-[340px] max-[1023px]:flex-none">
          {/* le même appareil qu'au niveau organe, cadré sur la région que la maladie touche */}
          <Stage3D className="h-full w-full" shadows={false} fit={false} camera={compact ? [0, 0, scene === 'prostate' ? 7 : 8.6] : [0, 0, scene === 'prostate' ? 4.9 : 6.3]} maxDistance={30}>
            <Amorce /><group position={scene === 'prostate' ? [0, -0.9, 0] : [-0.15, 1.2, 0]}><group rotation={[0.1, -0.22, 0]}><Macro scene={scene} s={s} x={x} /></group></group>
          </Stage3D>
        </Bande>
        <Bande n="3" titre={<><span>{'Le tissu'}</span>{' · '}<span>{P.tissu}</span></>} className="flex-1 max-[1023px]:h-[320px] max-[1023px]:flex-none">
          <Stage3D className="h-full w-full" shadows={false} fit={false} camera={compact ? [0, 0.2, 9] : [0, 0.2, 6.6]} maxDistance={30}>
            <Amorce />
            {scene === 'prostate' ? <TissuProstate s={s} /> : (
              <group position={[0, -0.25, 0]}>
                <TubeSeminifere v={tube} arret={scene === 'tumeur' ? (s > 2.2 ? 0 : 5) : arret} fibrose={fibrose} titres={false} />
                {scene === 'tumeur' && <Gcnis s={s} />}
                {/* Klinefelter : les cellules de Leydig s'entassent entre les tubes fibrosés */}
                {scene === 'klinefelter' && Array.from({ length: 18 }, (_, i) => i < 18 * fibrose && (
                  <mesh key={i} position={[Math.cos(i * 2.4) * (2.15 + 0.35 * hasard(i)), 0.3 + Math.sin(i * 2.4) * (2.15 + 0.35 * hasard(i)), 0]} scale={0.14}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#E39C2E" /></mesh>
                ))}
              </group>
            )}
          </Stage3D>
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
