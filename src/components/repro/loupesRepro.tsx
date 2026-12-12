import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { SceneFecondationVivante } from '@/components/repro/Vivant'
import { TubeSeminifere } from '@/components/repro/Masculin3D'

/** Des scènes qui avancent seules, pour les loupes de survol (pas de curseur dans une loupe). */
function useBoucle(min: number, max: number, vitesse: number) {
  const ref = useRef({ current: min })
  useFrame((_, dt) => { ref.current.current = ref.current.current >= max ? min : ref.current.current + dt * vitesse })
  return ref.current
}

/** La trompe : une fécondation qui se rejoue en boucle. */
export function FecondationLoupeAuto() {
  const v = useBoucle(0, 1.1, 0.12)
  return <group scale={0.8}><SceneFecondationVivante v={v} /></group>
}

/** Le testicule : un tube séminifère dont la spermatogenèse se rejoue (64 jours en ≈ 10 s). */
export function SpermatoLoupeAuto() {
  const v = useBoucle(0, 70, 6.5)
  return <group scale={0.7}><TubeSeminifere v={v} titres={false} /></group>
}
