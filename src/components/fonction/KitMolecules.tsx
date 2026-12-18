import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, InstancedMesh, Object3D, SphereGeometry, TubeGeometry, Vector3, type Mesh } from 'three'
import { materiau } from '@/components/Fourche3D'

/**
 * Pièces communes aux pages moléculaires (transcription, traduction, Golgi) :
 * une horloge partagée sans rerendre la scène, la soupe de petites molécules
 * qui s'agitent, et un tube qui « pousse » le long de sa courbe.
 */

/** Le temps de la page : écrit par la Vue à chaque image, lu dans useFrame. */
export const horlogeMol = { t: 0, p: 0, etape: 0 }

export const lisse = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c) }
export const pseudo = (i: number) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v) }

/** Des petites molécules libres (nucléotides, acides aminés) en agitation brownienne. */
export function Soupe({ n = 120, couleur = '#C9A227', r = 0.28, boite = [70, 44, 24] as [number, number, number], graine = 1 }: { n?: number; couleur?: string; r?: number; boite?: [number, number, number]; graine?: number }) {
  const im = useRef<InstancedMesh>(null)
  const geo = useMemo(() => new SphereGeometry(r, 8, 6), [r])
  const pos = useMemo(() => Array.from({ length: n }, (_, i) => new Vector3(
    (pseudo(i * graine + 1) - 0.5) * boite[0], (pseudo(i * 3 + graine) - 0.5) * boite[1], (pseudo(i * 7 + graine * 2) - 0.5) * boite[2])), [n, boite, graine])
  const o = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const m = im.current
    if (!m) return
    const k = Math.floor(clock.elapsedTime * 30)
    for (let i = 0; i < n; i++) {
      const p = pos[i]
      p.x += (pseudo(i + k) - 0.5) * 0.3
      p.y += (pseudo(i * 2 + k) - 0.5) * 0.3
      p.z += (pseudo(i * 5 + k) - 0.5) * 0.3
      if (Math.abs(p.x) > boite[0] / 2 || Math.abs(p.y) > boite[1] / 2 || Math.abs(p.z) > boite[2] / 2) p.multiplyScalar(0.6)
      o.position.copy(p); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={im} args={[geo, undefined, n]}>
      <meshStandardMaterial color={couleur} roughness={0.6} transparent opacity={0.7} />
    </instancedMesh>
  )
}

/**
 * Un tube le long d'une courbe, dont on ne montre que la fraction `part()`
 * (0 → rien, 1 → tout) : un brin d'ARN qui sort, une chaîne qui s'allonge.
 */
export function TubePousse({ points, rayon = 0.24, couleur, part, depuisFin = false }: { points: Vector3[]; rayon?: number; couleur: string; part: () => number; depuisFin?: boolean }) {
  const ref = useRef<Mesh>(null)
  const { geo, total } = useMemo(() => {
    const segs = Math.max(16, points.length * 12)
    const g = new TubeGeometry(new CatmullRomCurve3(points), segs, rayon, 8, false)
    return { geo: g, total: g.index ? g.index.count : 0 }
  }, [points, rayon])
  const mat = useMemo(() => materiau(couleur), [couleur])
  useFrame(() => {
    const f = Math.min(1, Math.max(0, part()))
    const cpt = Math.floor((f * total) / 6) * 6
    if (depuisFin) geo.setDrawRange(total - cpt, cpt)
    else geo.setDrawRange(0, cpt)
    if (ref.current) ref.current.visible = cpt > 0
  })
  return <mesh ref={ref} geometry={geo} material={mat} />
}

/** Une perle (sphère) au matériau commun. */
export function Perle({ c, r = 0.7, position }: { c: string; r?: number; position?: [number, number, number] }) {
  const mat = useMemo(() => materiau(c, { roughness: 0.5 }), [c])
  return <mesh material={mat} position={position} scale={r}><sphereGeometry args={[1, 16, 12]} /></mesh>
}
