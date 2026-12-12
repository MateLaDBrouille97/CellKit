import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'

/**
 * L'horloge d'un geste.
 *
 * Une étape se joue en boucle : une phase d'action, puis un temps d'arrêt où
 * l'on voit le résultat avant que ça reprenne. Sans ce temps d'arrêt, l'œil ne
 * lit rien — c'est la différence entre un geste et une agitation.
 *
 * L'avancement est une valeur d'état, parce que les gestes changent des formes
 * et des couleurs, pas seulement des positions. Pour que le coût reste
 * raisonnable, on ne rafraîchit qu'une vingtaine de fois par seconde : à la
 * vitesse d'un geste de paillasse, l'œil n'y voit aucune saccade.
 */
export function useBeat(duree = 6, pause = 1.4, fps = 22) {
  const horloge = useRef(0)
  const dernier = useRef(0)
  const [etat, setEtat] = useState({ t: 0, temps: 0 })

  useFrame((_, dt) => {
    horloge.current += Math.min(dt, 0.05)
    if (horloge.current - dernier.current < 1 / fps) return
    dernier.current = horloge.current
    const cycle = horloge.current % (duree + pause)
    setEtat({ t: Math.min(1, cycle / duree), temps: horloge.current })
  })

  return etat
}

/** Lissage d'entrée et de sortie : un geste humain n'a pas de vitesse constante. */
export const doux = (t: number) => t * t * (3 - 2 * t)

/** Démarre vite, finit en douceur : la main qui pose quelque chose. */
export const freine = (t: number) => 1 - Math.pow(1 - t, 3)

/** Une fenêtre du geste, ramenée entre 0 et 1 : `part(t, 0.2, 0.5)`. */
export function part(t: number, a: number, b: number) {
  return Math.max(0, Math.min(1, (t - a) / (b - a)))
}

/** Un aller-retour sur une fenêtre : plonger puis ressortir. */
export function va_vient(t: number, a: number, b: number) {
  return Math.sin(part(t, a, b) * Math.PI)
}
