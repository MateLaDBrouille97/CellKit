import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Color, Mesh, MeshStandardMaterial, type Group, type Object3D, type Vector3 } from 'three'
import { namesOf } from '@/components/Organ3D'
import { PLANTE, regionOfMesh, type Kind } from '@/lib/descent'

useGLTF.preload(PLANTE)

/**
 * Le survol et le clic, par région.
 *
 * Pour le corps, la chair translucide est toujours touchée en premier : on
 * regarde donc derrière elle. Si un organe est sous le curseur, c'est lui ;
 * sinon, c'est la peau. Pour la plante, la première pièce touchée décide.
 */
export function regionHandlers(
  kind: Kind,
  onHover: (key: string | null) => void,
  onPick: (key: string, point: Vector3, screen: { x: number; y: number }) => void,
) {
  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const keys = e.intersections.map((i) => regionOfMesh(kind, namesOf(i.object)))
    // le rein, dessiné en transparence par-dessus le reste, passe en premier
    if (kind === 'humain') return (keys.includes('rein') ? 'rein' : null) ?? keys.find((k) => k && k !== 'peau') ?? (keys.includes('peau') ? 'peau' : null)
    return keys.find((k) => k) ?? null
  }
  return {
    onPointerMove: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(pick(e)) },
    onPointerLeave: () => onHover(null),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      if (e.delta > 4) return   // c'était un glisser pour tourner, pas un clic
      const k = pick(e)
      if (k) onPick(k, e.point.clone(), { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY })
    },
  }
}

/** La plante entière, construite dans Blender (blender/plant.py). */
export function Plant3D({
  spin = 0.12, lit = null, handlers,
}: { spin?: number; lit?: string[] | null; handlers?: Record<string, unknown> }) {
  const { scene } = useGLTF(PLANTE)
  const group = useRef<Group>(null)

  const model = useMemo(() => {
    const copy = scene.clone(true)
    copy.traverse((child: Object3D) => {
      if (!(child instanceof Mesh)) return
      const src = child.material as MeshStandardMaterial
      const vc = !!child.geometry.getAttribute('color')
      child.material = new MeshStandardMaterial({
        color: vc ? '#ffffff' : src.color, vertexColors: vc,
        roughness: src.roughness ?? 0.55, side: src.side,
        transparent: src.transparent, opacity: src.opacity, depthWrite: !src.transparent,
        emissive: vc ? '#000000' : src.color, emissiveIntensity: 0.04,
        // relief cuit dans Blender (épiderme, fibres, poils absorbants)
        normalMap: src.normalMap ?? null, ...(src.normalMap ? { normalScale: src.normalScale.clone() } : {}),
      })
      child.userData.base = (child.material as MeshStandardMaterial).emissive.clone()
      // Pas d'ombre reçue : sur des lames minces à double face, elle fait
      // un moiré (acné d'ombre) sur les feuilles et la tige.
      child.castShadow = true
      child.receiveShadow = false
    })
    return copy
  }, [scene])

  useEffect(() => {
    const on = lit ?? []
    model.traverse((child: Object3D) => {
      if (!(child instanceof Mesh)) return
      const m = child.material as MeshStandardMaterial
      const hit = on.some((p) => namesOf(child).some((n) => n.startsWith(p)))
      m.emissive.copy(hit ? new Color('#D4542A') : (child.userData.base as Color))
      m.emissiveIntensity = hit ? 0.42 : 0.04
    })
  }, [lit, model])

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * spin
  })

  // La plante fait ~11 unités avec sa fleur, le corps 10 : un peu plus
  // petite pour que les deux tiennent la même place à l'écran.
  return (
    <group ref={group} scale={0.5} position={[0, -2.55, 0]} {...handlers}>
      <primitive object={model} />
      {/* Cibles invisibles : la tige et les radicelles sont trop fines pour
          un curseur. Ces volumes ne se dessinent pas, ils attrapent le survol. */}
      <mesh name="Tige_zone" position={[0.1, 5.4, 0]}>
        <cylinderGeometry args={[0.32, 0.32, 6.4, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      <mesh name="Racine_zone" position={[0, 0.95, 0]}>
        <cylinderGeometry args={[1.05, 0.35, 1.9, 14]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}
