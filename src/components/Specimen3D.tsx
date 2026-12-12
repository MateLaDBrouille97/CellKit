import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Color, Mesh, MeshStandardMaterial, type Group, type Object3D } from 'three'
import { namesOf } from '@/components/Organ3D'
import { MICRO } from '@/lib/descent'

useGLTF.preload(MICRO.bacteries)
useGLTF.preload(MICRO.champignon)

/**
 * Un spécimen de la page de garde qui n'est ni le corps ni le lis : la boîte
 * de Petri des bactéries, le champignon et son mycélium. Construits dans
 * Blender (blender/microbes.py) ; la région survolée s'allume comme ailleurs.
 */
export function Specimen3D({
  url, spin = 0.12, lit = null, handlers, scale = 0.6, position = [0, -1.6, 0], tilt = 0,
}: {
  url: string; spin?: number; lit?: string[] | null; handlers?: Record<string, unknown>
  scale?: number; position?: [number, number, number]; tilt?: number
}) {
  const { scene } = useGLTF(url)
  const group = useRef<Group>(null)

  const model = useMemo(() => {
    const copy = scene.clone(true)
    copy.traverse((child: Object3D) => {
      if (!(child instanceof Mesh)) return
      const src = child.material as MeshStandardMaterial
      const see = src.transparent && src.opacity < 1
      child.material = new MeshStandardMaterial({
        color: src.color, roughness: src.roughness ?? 0.55, side: src.side,
        transparent: see, opacity: see ? src.opacity : 1, depthWrite: !see,
        emissive: src.color, emissiveIntensity: 0.05,
      })
      child.userData.base = (child.material as MeshStandardMaterial).emissive.clone()
      child.castShadow = !see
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
      m.emissiveIntensity = hit ? 0.42 : 0.05
    })
  }, [lit, model])

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * spin
  })

  return (
    <group position={position} rotation={[tilt, 0, 0]}>
      <group ref={group} scale={scale} {...handlers}>
        <primitive object={model} />
      </group>
    </group>
  )
}
