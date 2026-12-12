import { useMemo, useRef } from 'react'
import { Etiquettes, Pastille } from '@/components/Parcours3D'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector3, type Object3D } from 'three'

const VISCERES = '/models/body/organes.glb'
useGLTF.preload(VISCERES)
useGLTF.preload('/models/plant/plante.glb')

/**
 * L'aspect d'un tissu frais.
 *
 * Les organes haute fidélité portent leur couleur par sommet (teinte du
 * tissu, creux assombris, marbrure) et un préfixe de nom qui dit ce qu'ils
 * sont : A artère, V veine, C cartilage ou conduit, G vésicule, F graisse,
 * O parenchyme. Une séreuse est humide : un vernis (clearcoat) la fait
 * briller doucement, plus sur un vaisseau que sur un poumon.
 */
export function tissueMaterial(mesh: Mesh, src?: MeshStandardMaterial) {
  const hasVC = !!mesh.geometry.getAttribute('color')
  const name = namesOf(mesh).find((n) => /^[AVCGFO]_/.test(n)) ?? ''
  const kind = name.charAt(0)
  if (!hasVC) {
    // un spécimen peut être translucide (gélose, sol, racine ouverte) : on le garde
    const see = !!src?.transparent && (src?.opacity ?? 1) < 1
    return new MeshStandardMaterial({
      color: src?.color ?? '#C98A7A', roughness: src?.roughness ?? 0.5, side: src?.side,
      emissive: src?.color ?? '#000000', emissiveIntensity: 0.06,
      transparent: see, opacity: see ? src!.opacity : 1, depthWrite: !see,
    })
  }
  const look: Record<string, [number, number, number]> = {
    // rugosité, vernis, rugosité du vernis
    A: [0.32, 0.7, 0.25], V: [0.34, 0.6, 0.3], G: [0.25, 0.85, 0.15],
    C: [0.55, 0.2, 0.5], F: [0.5, 0.3, 0.4], O: [0.48, 0.38, 0.35],
  }
  const [r, cc, ccr] = look[kind] ?? look.O
  return new MeshPhysicalMaterial({
    vertexColors: true, color: '#ffffff', roughness: r,
    clearcoat: cc, clearcoatRoughness: ccr,
    sheen: 0.25, sheenRoughness: 0.6, sheenColor: '#ffe6e0',
    side: src?.side,
  })
}

/** Le nom d'une pièce, ou celui d'un de ses parents (primitives multiples). */
function namesOf(o: Object3D): string[] {
  const out: string[] = []
  for (let n: Object3D | null = o; n; n = n.parent) if (n.name) out.push(n.name)
  return out
}

/**
 * Une région sortie de son modèle : un organe hors du corps, ou une partie
 * de la plante.
 *
 * On ne masque pas le reste : Bounds mesure aussi les objets invisibles, et la
 * caméra cadrerait tout. On recopie seulement les pièces voulues, à leur
 * place, puis on les recentre et on les met à l'échelle.
 */
/**
 * Une partie nommée de l'organe, montrée dans la scène par une pastille numérotée.
 * `noms` : préfixes des pièces du modèle ; `frac` : où poser la pastille dans la boîte de ces
 * pièces (0 à 1 sur chaque axe ; par défaut le centre).
 */
export interface PartieNommee { noms: string[]; label: string; frac?: [number, number, number]; cote?: 1 | -1 }

export function Organ3D({
  meshes, url = VISCERES, size = 5, spin = 0.18, parties, actif = -1, onPartie,
}: { meshes: string[]; url?: string; size?: number; spin?: number; parties?: PartieNommee[]; actif?: number; onPartie?: (i: number) => void }) {
  const { scene } = useGLTF(url)
  const ref = useRef<Group>(null)
  const key = meshes.join('|')

  const group = useMemo(() => {
    scene.updateMatrixWorld(true)
    const out = new Group()
    scene.traverse((child: Object3D) => {
      if (!(child instanceof Mesh)) return
      if (!namesOf(child).some((n) => meshes.some((m) => n.startsWith(m)))) return
      const copy = child.clone()
      copy.userData.noms = namesOf(child)
      child.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale)
      const src = child.material as MeshStandardMaterial
      copy.material = tissueMaterial(child, src)
      copy.castShadow = true
      copy.receiveShadow = false
      out.add(copy)
    })
    const box = new Box3().setFromObject(out)
    const dims = box.getSize(new Vector3())
    const centre = box.getCenter(new Vector3())
    const k = size / Math.max(dims.x, dims.y, dims.z, 1e-6)
    const wrap = new Group()
    out.position.copy(centre).multiplyScalar(-1)
    wrap.add(out)
    wrap.scale.setScalar(k)
    return wrap
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, key, size])

  // où poser chaque partie nommée, dans le repère des pièces copiées
  const ancres = useMemo(() => {
    const out = group.children[0]
    return (parties ?? []).map((pt) => {
      const b = new Box3()
      out.children.forEach((c) => {
        const noms = (c.userData.noms as string[] | undefined) ?? [c.name]
        if (!noms.some((n) => pt.noms.some((m) => (m.endsWith('$') ? n === m.slice(0, -1) : n.startsWith(m))))) return
        const m = c as Mesh
        m.updateMatrix()
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
        b.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrix))
      })
      if (b.isEmpty()) return null
      const f = pt.frac ?? [0.5, 0.5, 0.5]
      return new Vector3(b.min.x + (b.max.x - b.min.x) * f[0], b.min.y + (b.max.y - b.min.y) * f[1], b.min.z + (b.max.z - b.min.z) * f[2])
    })
  }, [group, parties])

  const centreEcran = useRef(0.5)
  const vc = useMemo(() => new Vector3(), [])
  useFrame(({ camera }, dt) => {
    if (ref.current) ref.current.rotation.y += dt * spin
    if (parties?.length && ref.current) { ref.current.getWorldPosition(vc).project(camera); centreEcran.current = (vc.x + 1) / 2 }
  })

  return (
    <group ref={ref}>
      <primitive object={group} />
      {parties && parties.length > 0 && (
        <Etiquettes n={parties.length} deps={[actif, parties]}
          ou={(i, v) => { const a = ancres[i]; if (!a) return false; v.copy(a); group.children[0].localToWorld(v); return true }}
          cote={(i, x) => parties[i].cote ?? (x < centreEcran.current ? -1 : 1)}
          contenu={(i) => <Pastille n={i + 1} label={parties[i].label} actif={i === actif} toujours ancre onClick={() => onPartie?.(i)} />} />
      )}
    </group>
  )
}

export { namesOf }
