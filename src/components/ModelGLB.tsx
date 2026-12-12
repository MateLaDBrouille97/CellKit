import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Mesh, type Object3D } from 'three'

interface ModelGLBProps {
  url: string
  scale?: number
  /** Noms de maillages à masquer, pour montrer l'assemblage étape par étape. */
  hide?: string[]
  position?: [number, number, number]
  rotation?: [number, number, number]
}

/** Charge un modèle Blender exporté en .glb et masque au besoin certains maillages. */
export function ModelGLB({ url, scale = 1, hide = [], position, rotation }: ModelGLBProps) {
  const { scene } = useGLTF(url)
  const cloned = useMemo(() => scene.clone(true), [scene])

  useEffect(() => {
    cloned.traverse((child: Object3D) => {
      if (child instanceof Mesh) {
        child.castShadow = true
        child.receiveShadow = true
      }
      const hidden = hide.some((name) => child.name.toLowerCase().includes(name.toLowerCase()))
      child.visible = !hidden
    })
  }, [cloned, hide])

  return <primitive object={cloned} scale={scale} position={position} rotation={rotation} />
}

export function preloadModel(url: string) {
  useGLTF.preload(url)
}
