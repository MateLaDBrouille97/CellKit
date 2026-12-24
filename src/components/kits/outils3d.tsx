import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import { CatmullRomCurve3, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, Vector3 } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { Etiquette } from '@/components/cortex/Cortex3D'
import { horlogeMol } from '@/components/fonction/KitMolecules'

/** Outils communs aux scènes faites de modèles Blender en pièces nommées. */

export type Pieces = Record<string, Mesh>
export type P3 = [number, number, number]
export const V = (x: number, y: number, z = 0) => new Vector3(x, y, z)
export const pseudo = (i: number) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v) }
export const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
/** Rapproche une valeur de sa cible, au même rythme quelle que soit la cadence d'image. */
export const vers = (x: number, cible: number, dt: number, k = 3) => x + (cible - x) * (1 - Math.exp(-k * dt))

/** Le modèle, une copie par page : on peut changer ses matières sans toucher au cache. */
export function usePieces(id: string) {
  const { scene } = useGLTF(`/models/${id}.glb`)
  return useMemo(() => {
    const racine = scene.clone(true); const pieces: Pieces = {}
    racine.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const src = o.material as MeshStandardMaterial
      o.material = src.clone(); o.material.name = src.name
      // Object3D.name perd les points à l'import : « Membrane_externe001__outer »
      pieces[o.name] = o
    })
    return { racine, pieces }
  }, [scene])
}
export const trouver = (p: Pieces, bout: string) => Object.keys(p).filter((k) => k.includes(bout)).map((k) => p[k])
export const opacite = (m: Mesh, o: number) => {
  const mt = m.material as MeshStandardMaterial
  const t = o < 0.995
  if (mt.transparent !== t) { mt.transparent = t; mt.needsUpdate = true }
  mt.opacity = o; mt.depthWrite = o > 0.6; m.visible = o > 0.02
}

/** Des grains qui suivent des trajets : ions, photons, gaz, produits. */
export function Grains({ trajets, couleur, r = 0.08, n, vitesse = 0.3, part = 1, page = false }: { trajets: P3[][]; couleur: string; r?: number; n: number; vitesse?: number; part?: number; /** Suit l'horloge de la page (pause, vitesse) au lieu du temps réel. */ page?: boolean }) {
  const im = useRef<InstancedMesh>(null)
  const geo = useMemo(() => new SphereGeometry(r, 14, 10), [r])
  const courbes = useMemo(() => trajets.map((t) => new CatmullRomCurve3(t.map((p) => V(...p)))), [trajets])
  const o = useMemo(() => new Object3D(), [])
  const s = useRef(0)
  useFrame((_, dt) => {
    const m = im.current
    if (!m) return
    s.current = page ? horlogeMol.t * vitesse : s.current + Math.min(dt, 0.1) * vitesse
    for (let i = 0; i < n; i++) {
      const f = (s.current + pseudo(i + 3)) % 1
      courbes[i % courbes.length].getPoint(f, o.position)
      const vu = pseudo(i * 7 + 1) < part ? 1 : 0
      o.scale.setScalar(Math.max(1e-4, vu * Math.min(1, f * 8, (1 - f) * 8))); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={im} args={[geo, undefined, n]} frustumCulled={false}><meshStandardMaterial color={couleur} emissive={couleur} emissiveIntensity={0.25} roughness={0.35} /></instancedMesh>
}

/** Recule la caméra juste assez pour que le modèle tienne, quelle que soit la forme du cadre. */
export function Cadrage({ demi, dir }: { demi: [number, number]; dir: P3 }) {
  const camera = useThree((s) => s.camera)
  const w = useThree((s) => s.size.width), h = useThree((s) => s.size.height)
  useEffect(() => {
    const t = Math.tan((42 * Math.PI) / 360)
    const d = Math.max(demi[1] / t, demi[0] / (t * (w / Math.max(1, h)))) * 1.06
    camera.position.copy(V(...dir).normalize().multiplyScalar(d)); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix()
  }, [camera, w, h, demi, dir])
  return null
}

export const Nom = ({ p, children }: { p: P3; children: string }) => <Etiquette position={p}>{children}</Etiquette>

/** Une scène cadrée sur un modèle Blender : `demi` = demi-largeur et demi-hauteur à montrer, `dir` = d'où l'on regarde. */
export function SceneModele({ demi, dir, aide, children }: { demi: [number, number]; dir: P3; aide: string; children: ReactNode }) {
  return (
    <div className="absolute inset-0" role="img" aria-label={aide}>
      <Stage3D fit={false} controls shadows={false} className="h-full w-full" maxDistance={80}>
        <Cadrage demi={demi} dir={dir} />
        {/* la première étiquette HTML d'une scène reste vide au montage : un porteur invisible la prend */}
        <Html style={{ display: 'none' }}><span /></Html>
        <Suspense fallback={null}>{children}</Suspense>
      </Stage3D>
    </div>
  )
}
