import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Titres } from '@/components/Parcours3D'
import { CatmullRomCurve3, Color, DoubleSide, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three'

/**
 * L'appareil génital masculin (schéma) : testicule ouvert sur ses tubes
 * séminifères, épididyme, canal déférent, vésicule séminale, prostate, et
 * le tube séminifère vu en coupe pour la spermatogenèse. Les scènes de
 * pathologie réutilisent ces pièces.
 */
export interface Pilote { current: number }
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Les tubes séminifères pelotonnés : des boucles serrées dans la moitié ouverte du testicule. */
function useTubes() {
  return useMemo(() => Array.from({ length: 9 }).map((_, k) => {
    const pts: Vector3[] = []
    for (let i = 0; i <= 40; i++) {
      const t = i / 40
      const y = -0.85 + 1.7 * (k + 0.5) / 9
      pts.push(new Vector3(Math.sin(t * Math.PI * 6) * 0.45 * Math.sqrt(1 - y * y), y + Math.sin(t * 20) * 0.04, 0.15 + Math.cos(t * Math.PI * 6) * 0.12))
    }
    return new CatmullRomCurve3(pts)
  }), [])
}

/** Vue d'ensemble : testicule, épididyme, déférent, vésicule séminale, prostate. */
export function Masculin3D({ petit = false, masse = 0, nodule = 0, fibrose = 0 }: { petit?: boolean; masse?: number; nodule?: number; fibrose?: number }) {
  const tubes = useTubes()
  const deferent = useMemo(() => new CatmullRomCurve3([
    new Vector3(-0.55, -0.9, -0.2), new Vector3(-0.8, -0.2, -0.3), new Vector3(-0.9, 1.2, -0.2), new Vector3(-0.4, 2.3, 0), new Vector3(0.5, 2.6, 0.1), new Vector3(1.2, 2.2, 0.1),
  ]), [])
  const epididyme = useMemo(() => new CatmullRomCurve3([
    new Vector3(-0.2, 1.0, -0.45), new Vector3(-0.6, 0.6, -0.5), new Vector3(-0.7, 0.0, -0.45), new Vector3(-0.6, -0.6, -0.35), new Vector3(-0.55, -0.9, -0.2),
  ]), [])
  const s = petit ? 0.6 : 1
  const tubeCouleur = new Color('#E9B7A2').lerp(new Color('#C9C3B6'), fibrose)
  return (
    <group position={[-0.6, -0.6, 0]}>
      <group scale={[0.72 * s, 1 * s, 0.62 * s]}>
        {/* l'albuginée, ouverte à l'avant */}
        <mesh><sphereGeometry args={[1, 40, 28, Math.PI * 0.85, Math.PI * 1.3]} /><meshPhysicalMaterial color="#EFE7E0" roughness={0.6} side={DoubleSide} /></mesh>
        {tubes.map((c, i) => (
          <mesh key={i}><tubeGeometry args={[c, 120, 0.05, 8, false]} /><meshStandardMaterial color={tubeCouleur} roughness={0.5} /></mesh>
        ))}
        {masse > 0 && (
          <mesh position={[0.2, -0.25, 0.25]} scale={0.25 + 0.45 * masse}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#F2EEE4" roughness={0.7} /></mesh>
        )}
      </group>
      <mesh><tubeGeometry args={[epididyme, 40, 0.13, 10, false]} /><meshPhysicalMaterial color="#D9A08F" roughness={0.55} /></mesh>
      <mesh><tubeGeometry args={[deferent, 60, 0.05, 8, false]} /><meshPhysicalMaterial color="#E3C2B4" roughness={0.5} /></mesh>
      {/* la vésicule séminale et la prostate, sous la vessie (non montrée) */}
      <mesh position={[1.55, 2.55, -0.15]} rotation={[0, 0, 0.9]} scale={[0.5, 0.17, 0.2]}><sphereGeometry args={[1, 20, 14]} /><meshPhysicalMaterial color="#D7B49B" roughness={0.6} /></mesh>
      <group position={[1.25, 1.85, 0.1]}>
        <mesh scale={[0.42, 0.33, 0.35]}><sphereGeometry args={[1, 28, 20]} /><meshPhysicalMaterial color="#C98E7A" roughness={0.6} /></mesh>
        {nodule > 0 && <mesh position={[0.18, -0.08, 0.22]} scale={0.06 + 0.16 * nodule}><sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color="#F0E6D2" roughness={0.7} /></mesh>}
      </group>
    </group>
  )
}

/* ============================================= le tube séminifère en coupe */

const STADES = ['spermatogonie', 'spermatocyte I', 'spermatocytes II', 'spermatides', 'spermatozoïdes'] as const

/**
 * Une coupe de tube séminifère. `v` : jours depuis l'entrée en spermatogenèse
 * (0 à 64). `arret` : stade auquel la lignée s'arrête (microdélétions AZF),
 * 0 = aucune cellule germinale (cellules de Sertoli seules), 5 = pas d'arrêt.
 * `fibrose` : épaississement de la paroi, tube sans cellules (Klinefelter).
 */
export function TubeSeminifere({ v, arret = 5, fibrose = 0, titres = true }: { v: Pilote; arret?: number; fibrose?: number; titres?: boolean }) {
  const cohorte = useRef<Group>(null)
  const paroi = useRef<MeshStandardMaterial>(null)
  const N = 14
  const angles = useMemo(() => Array.from({ length: N }).map((_, i) => (i / N) * Math.PI * 2), [])
  useFrame(() => {
    const j = v.current
    // le stade atteint par la cohorte au jour j (≈ 16 jours par stade)
    const st = Math.min(arret === 5 ? 4.99 : Math.max(0, arret - 0.01), j / 16)
    if (paroi.current) paroi.current.color.set(new Color('#D8B7A8').lerp(new Color('#CFC8BC'), fibrose))
    if (!cohorte.current) return
    cohorte.current.children.forEach((g, i) => {
      g.visible = arret > 0 && fibrose < 0.5
      const a = angles[i % N]
      const k = Math.floor(st)
      const f = st - k
      // la cellule monte de la base (r = 1,55) vers la lumière (r = 0,45) en mûrissant
      const r = 1.5 - 0.8 * (st / 5)
      const deux = (k >= 2 ? 1 : 0) * (i >= N ? 1 : 0)
      g.position.set(Math.cos(a + deux * 0.12) * r, Math.sin(a + deux * 0.12) * r, 0)
      g.visible = g.visible && (i < N || k >= 2)
      const corps = g.children[0] as Mesh
      const queue = g.children[1] as Mesh
      const tailles = [0.16, 0.22, 0.15, 0.11, 0.07]
      const t = tailles[k] + (tailles[Math.min(4, k + 1)] - tailles[k]) * f
      corps.scale.set(t, k >= 3 ? t * (1 + 1.2 * lisse(3.2, 4, st)) : t, t)
      corps.rotation.z = a + Math.PI / 2
      ;(corps.material as MeshStandardMaterial).color.set(['#C9A0D6', '#A77BC4', '#8E6AB8', '#6C86C4', '#3A6FB0'][k])
      queue.visible = st > 3.6
      queue.position.set(-Math.cos(a) * 0.28, -Math.sin(a) * 0.28, 0)
      queue.rotation.z = a - Math.PI / 2
    })
  })
  return (
    <group position={[0, 0.3, 0]}>
      {/* la paroi du tube et sa membrane basale */}
      <mesh><torusGeometry args={[1.75, 0.1 + 0.1 * fibrose, 16, 64]} /><meshStandardMaterial ref={paroi} color="#D8B7A8" roughness={0.6} /></mesh>
      <mesh position={[0, 0, -0.08]}><circleGeometry args={[1.7, 64]} /><meshStandardMaterial color={new Color('#F6EBE4').lerp(new Color('#E6D6D6'), fibrose)} roughness={0.8} /></mesh>
      {/* les cellules de Sertoli : des colonnes de la base vers la lumière */}
      {Array.from({ length: 10 }).map((_, i) => {
        const a = (i / 10) * Math.PI * 2 + 0.15
        return (
          <mesh key={i} position={[Math.cos(a) * 1.05, Math.sin(a) * 1.05, -0.02]} rotation={[0, 0, a]} scale={[0.55, 0.1, 0.05]}>
            <sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial color="#EBD3C3" roughness={0.6} />
          </mesh>
        )
      })}
      {/* les cellules de Leydig, entre les tubes : elles font la testostérone */}
      {[[2.3, 0.8], [-2.2, -0.9], [0.6, -2.3], [-0.9, 2.25]].map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0]}><sphereGeometry args={[0.16, 14, 10]} /><meshStandardMaterial color="#E39C2E" /></mesh>
      ))}
      {/* les autres générations, pâles : dans un tube, toutes les étapes coexistent, en couches de la paroi vers la lumière
          (une nouvelle génération démarre environ tous les 16 jours : Heller et Clermont 1963) */}
      {arret > 0 && fibrose < 0.5 && [
        { r: 1.55, n: 22, t: 0.13, c: '#E4D3EA', k: 1 },
        { r: 1.27, n: 16, t: 0.17, c: '#DCCBE6', k: 2 },
        { r: 0.98, n: 22, t: 0.1, c: '#D3DDEF', k: 4 },
        { r: 0.74, n: 20, t: 0.065, c: '#C6D5EC', k: 5 },
      ].filter((g) => g.k <= arret).map((g, gi) => Array.from({ length: g.n }).map((_, i) => {
        const a = (i / g.n) * Math.PI * 2 + gi * 0.4
        return <mesh key={gi + '-' + i} position={[Math.cos(a) * g.r, Math.sin(a) * g.r, -0.03]} scale={g.k === 5 ? [g.t, g.t * 1.6, g.t] : g.t} rotation={[0, 0, a + Math.PI / 2]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={g.c} roughness={0.6} /></mesh>
      }))}
      {/* la barrière hémato-testiculaire : les jonctions serrées entre cellules de Sertoli, près de la base */}
      <mesh position={[0, 0, 0.01]}><torusGeometry args={[1.42, 0.012, 6, 96]} /><meshStandardMaterial color="#8E6AB8" transparent opacity={0.7} /></mesh>
      {titres && <Titres items={[
        { pos: [-1.95, 1.3, 0], titre: 'Lame basale', sous: 'paroi du tube, cellules myoïdes' },
        { pos: [1.75, -1.45, 0], titre: 'Barrière hémato-testiculaire', sous: 'jonctions entre cellules de Sertoli' },
        { pos: [0.05, 0.05, 0.2], titre: 'Lumière du tube', sous: 'les spermatozoïdes y sont libérés' },
        { pos: [2.3, 1.15, 0], titre: 'Cellules de Leydig', sous: 'entre les tubes : testostérone' },
        { pos: [-1.1, -1.9, 0], titre: 'En couleur : la cohorte suivie', sous: 'en pâle : les générations suivantes et précédentes' },
      ]} />}
      <group ref={cohorte}>
        {Array.from({ length: N * 2 }).map((_, i) => (
          <group key={i}>
            <mesh><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#C9A0D6" /></mesh>
            <mesh><cylinderGeometry args={[0.012, 0.006, 0.45, 5]} /><meshStandardMaterial color="#3A6FB0" /></mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

export const NOMS_STADES = STADES
