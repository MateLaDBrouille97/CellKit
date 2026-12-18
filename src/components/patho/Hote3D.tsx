import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, DoubleSide, MeshPhysicalMaterial, Vector3, type BufferGeometry, type Group } from 'three'
import { hasard, lisse, pointTepale, tepaleGeo, tubeR } from '@/components/repro/Lis3D'

/**
 * Les plantes hôtes des maladies végétales, au même niveau de détail que le
 * lis : une tomate (feuilles composées, fleurs jaunes, racines dans une coupe
 * de sol) ou un tabac (grandes feuilles simples). Chaque maladie règle ce que
 * la plante montre (taches, mosaïque, flétrissement, jaunissement) et pose
 * ses lésions dans `enfants`.
 */

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)

export interface ReglagesHote {
  espece: 'tomate' | 'tabac'
  /** 0 à 1 : les feuilles pendent (flétrissement). */
  fletri?: number
  /** 0 à 1 : la plante jaunit et ralentit (racines malades). */
  jauni?: number
  /** 0 à 1 : taches brunes sur les folioles (mildiou). */
  taches?: number
  /** 0 à 1 : duvet blanc sous les taches (sporulation). */
  duvet?: number
  /** 0 à 1 : marbrure vert clair / vert foncé (mosaïque). */
  mosaique?: number
  /** 0 à 1 : petites lésions nécrotiques locales (réaction hypersensible). */
  hypersensible?: number
  /** Montrer le sol en coupe et les racines. */
  racines?: boolean
  enfants?: ReactNode
}

/** Une feuille : foliole mosaïquée (taches vert clair irrégulières). */
function mosaiqueGeo(forme: Parameters<typeof tepaleGeo>[0]) {
  const g = tepaleGeo(forme, { base: '#4F7F33', centre: '#3F7A2E', bord: '#5E9440' }, 24, 10)
  const col = g.attributes.color, pos = g.attributes.position
  for (let i = 0; i < col.count; i++) {
    const x = pos.getX(i), y = pos.getY(i)
    const m = Math.sin(x * 23 + y * 7) * Math.sin(y * 17 - x * 5) > 0.15 ? 1 : 0
    if (m) col.setXYZ(i, 0.8, 0.88, 0.45)
    else col.setXYZ(i, 0.16, 0.36, 0.13)
  }
  col.needsUpdate = true
  return g
}

/** Les points d'une foliole où poser une tache (u le long, v en travers). */
const PTS_TACHE = Array.from({ length: 5 }, (_, i) => ({ u: 0.25 + 0.55 * hasard(i, 11), v: (hasard(i, 12) - 0.5) * 1.1, r: 0.6 + 0.6 * hasard(i, 13) }))

export function PlanteHote({ espece, fletri = 0, jauni = 0, taches = 0, duvet = 0, mosaique = 0, hypersensible = 0, racines = false, enfants }: ReglagesHote) {
  const tabac = espece === 'tabac'
  const forme = useMemo(() => (tabac ? { L: 1.0, W: 0.46, courbe: 0.6, creux: 0.05 } : { L: 0.4, W: 0.17, courbe: 0.5, creux: 0.025 }), [tabac])
  const geoSaine = useMemo(() => tepaleGeo(forme, { base: '#4F7F33', centre: '#3F7A2E', bord: '#5E9440' }, 24, 10), [forme])
  const geoMosa = useMemo(() => mosaiqueGeo(forme), [forme])
  const mat = useMemo(() => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.3, sheenColor: new Color('#EAF5D8'), side: DoubleSide }), [])
  const blanc = useMemo(() => new Color('#FFFFFF'), []), jaune = useMemo(() => new Color('#D6C86A'), []), terne = useMemo(() => new Color('#B9B48A'), [])
  const feuilles = useRef<Group>(null)

  // la tige, et les feuilles insérées en spirale
  const tige = useMemo(() => tubeR(new CatmullRomCurve3([V(0, 0, 0), V(0.02, 0.6, 0.01), V(-0.03, 1.3, 0), V(0.02, 1.95, 0.02), V(0, 2.4, 0)]), (u) => 0.06 - 0.035 * u, 40, 12), [])
  const NF = tabac ? 7 : 8
  const insertions = useMemo(() => Array.from({ length: NF }, (_, i) => ({ y: 0.3 + (i / NF) * 1.95, a: i * 2.4, taille: tabac ? 1 - 0.55 * (i / NF) : 0.9 - 0.25 * (i / NF) })), [NF, tabac])
  // une feuille composée de tomate : un rachis et des folioles opposées
  const FOLIOLES = useMemo(() => (tabac ? [{ x: 0, y: 0.05, a: 0 }] : [
    { x: 0, y: 0.7, a: 0 }, ...[0.16, 0.36, 0.55].flatMap((y) => [{ x: -0.03, y, a: 1.0 }, { x: 0.03, y, a: -1.0 }]),
  ]), [tabac])
  // les racines : un pivot et des racines latérales
  const geoRacines = useMemo(() => {
    const gs: BufferGeometry[] = []
    gs.push(tubeR(new CatmullRomCurve3([V(0, 0, 0), V(0.03, -0.4, 0.02), V(-0.02, -0.9, 0), V(0.02, -1.3, 0.03)]), (u) => 0.05 * (1 - 0.8 * u), 30, 8))
    for (let k = 0; k < 9; k++) {
      const y0 = -0.12 - k * 0.12, a = k * 2.2, L = 0.55 - k * 0.03
      gs.push(tubeR(new CatmullRomCurve3([V(0, y0, 0), V(Math.cos(a) * L * 0.4, y0 - 0.08, Math.sin(a) * L * 0.25), V(Math.cos(a) * L, y0 - 0.25, Math.sin(a) * L * 0.5)]), (u) => 0.022 * (1 - 0.8 * u), 16, 6))
    }
    return gs
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    mat.color.copy(blanc).lerp(jaune, 0.55 * jauni).lerp(terne, 0.5 * fletri)
    feuilles.current?.children.forEach((f, i) => {
      // pétiole qui pend quand l'eau ne monte plus ; un léger balancement
      const p = f.children[0] as Group
      if (p) p.rotation.x = 1.15 + 1.1 * fletri * (0.7 + 0.3 * hasard(i, 3)) + 0.03 * Math.sin(t * 0.9 + i)
    })
  })

  return (
    <group>
      {/* le sol, en coupe : on voit les racines */}
      {racines && (
        <group>
          <mesh position={[0, -0.75, -0.72]}><planeGeometry args={[2.6, 1.5]} /><meshStandardMaterial color="#6E5134" roughness={1} transparent opacity={0.55} /></mesh>
          <mesh position={[0, -0.75, 0]}><boxGeometry args={[2.6, 1.5, 1.4]} /><meshPhysicalMaterial color="#9C7B55" roughness={0.95} transparent opacity={0.12} depthWrite={false} /></mesh>
          <mesh position={[0, -0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2.6, 1.4]} /><meshStandardMaterial color="#7A5C3C" roughness={1} transparent opacity={0.6} /></mesh>
          {geoRacines.map((g, i) => <mesh key={i} geometry={g}><meshPhysicalMaterial color="#F5EBD6" roughness={0.5} emissive="#5A4A30" emissiveIntensity={0.15} /></mesh>)}
        </group>
      )}
      <mesh geometry={tige}><meshPhysicalMaterial color={tabac ? '#7FA552' : '#5F8F3C'} roughness={0.55} sheen={0.4} sheenColor="#DDEFC8" /></mesh>
      <group ref={feuilles}>
        {insertions.map((ins, i) => (
          <group key={i} position={[0, ins.y, 0]} rotation={[0, ins.a, 0]}>
            <group rotation={[1.15, 0, 0]} scale={ins.taille}>
              {/* pétiole et rachis */}
              <mesh position={[0, tabac ? 0.04 : 0.36, 0]}><cylinderGeometry args={[0.012, 0.018, tabac ? 0.1 : 0.72, 6]} /><meshPhysicalMaterial color="#6E9A47" /></mesh>
              {FOLIOLES.map((fo, k) => (
                <group key={k} position={[fo.x, fo.y, 0]} rotation={[0, 0, fo.a]}>
                  <mesh geometry={mosaique > 0.4 ? geoMosa : geoSaine} material={mat} />
                  {/* taches : brun au centre, halo jaune, duvet blanc au revers */}
                  {taches > 0.02 && PTS_TACHE.map((p, j) => {
                    if (hasard(i * 7 + k * 3 + j, 9) > 0.35 + 0.65 * taches) return null
                    const q = pointTepale(p.u, p.v * 0.6, forme)
                    const r = (tabac ? 0.09 : 0.045) * p.r * (0.4 + 0.6 * taches)
                    return (
                      <group key={j} position={[q.x, q.y, q.z]}>
                        <mesh position={[0, 0, 0.004]} scale={[r * 1.35, r * 1.35, 0.002]}><sphereGeometry args={[1, 14, 8]} /><meshStandardMaterial color="#C9C27A" /></mesh>
                        <mesh position={[0, 0, 0.007]} scale={[r, r * 0.9, 0.003]}><sphereGeometry args={[1, 14, 8]} /><meshStandardMaterial color="#5A4630" roughness={0.8} /></mesh>
                        {duvet > 0.05 && <mesh position={[0, 0, -0.006]} scale={[r * 0.9 * duvet, r * 0.8 * duvet, 0.012 * duvet]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#F4F3EE" roughness={1} /></mesh>}
                      </group>
                    )
                  })}
                  {hypersensible > 0.02 && PTS_TACHE.map((p, j) => {
                    const q = pointTepale(p.u, p.v * 0.6, forme)
                    return <mesh key={`h${j}`} position={[q.x, q.y, q.z + 0.006]} scale={[0.02 * hypersensible, 0.02 * hypersensible, 0.003]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color="#6B3D22" /></mesh>
                  })}
                </group>
              ))}
            </group>
          </group>
        ))}
      </group>
      {/* des fleurs : jaunes en grappe chez la tomate, roses en trompette chez le tabac */}
      <group position={[0.05, 2.42, 0]}>
        {Array.from({ length: tabac ? 5 : 4 }, (_, i) => {
          const a = (i / (tabac ? 5 : 4)) * Math.PI * 2
          return (
            <group key={i} position={[Math.cos(a) * 0.12, 0.05 + 0.04 * (i % 2), Math.sin(a) * 0.12]} rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]}>
              {tabac
                ? <mesh position={[0, 0.06, 0]}><coneGeometry args={[0.05, 0.16, 12, 1, true]} /><meshPhysicalMaterial color="#E7A3B8" side={DoubleSide} /></mesh>
                : Array.from({ length: 5 }, (_, k) => <mesh key={k} rotation={[0, (k / 5) * Math.PI * 2, 0.9]} position={[0, 0.02, 0]} scale={[0.025, 0.05, 0.006]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#F2C632" /></mesh>)}
            </group>
          )
        })}
      </group>
      {enfants}
    </group>
  )
}

/** Un amas irrégulier (galle, tumeur) posé quelque part. */
export function Bosse({ position, r, couleur }: { position: [number, number, number]; r: number; couleur: string }) {
  return (
    <group position={position}>
      {r > 0.003 && Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[(hasard(i, 1) - 0.5) * r, (hasard(i, 2) - 0.5) * r * 0.8, (hasard(i, 3) - 0.5) * r]} scale={r * (0.55 + 0.35 * hasard(i, 4))}>
          <icosahedronGeometry args={[1, 2]} /><meshPhysicalMaterial color={couleur} roughness={0.85} flatShading />
        </mesh>
      ))}
    </group>
  )
}

export { lisse }
