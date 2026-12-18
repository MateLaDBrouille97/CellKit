import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Fourche3D, horlogeFourche } from '@/components/Fourche3D'
import { GeneProteineScene } from '@/components/fonction/GeneProteine'
import { Golgi3D } from '@/components/fonction/Golgi3D'

/**
 * Les loupes de la cellule : chacune joue, en petit et en boucle, la vraie
 * scène 3D de la page où le clic mène. Le noyau montre la réplication, ses
 * taches nucléaires l'épissage, le réticulum la traduction par le ribosome,
 * le Golgi la maturation et le tri des protéines.
 */

/** La réplication : la fourche avance, les six étapes défilent (3 s chacune, comme sur la page). */
export function LoupeReplication() {
  const t = useRef(0)
  const [etape, setEtape] = useState(0)
  useFrame((_, dt) => {
    t.current += dt
    horlogeFourche.t = t.current
    const e = Math.floor(t.current / 3) % 6
    horlogeFourche.etape = e
    horlogeFourche.bacterie = false
    if (e !== etape) setEtape(e)
  })
  return <Fourche3D etape={etape} bacterie={false} />
}

/** Une étape de « Du gène à la protéine », rejouée en boucle (p de 0 à 1 en `duree` secondes). */
function EtapeGene({ etape, duree = 4 }: { etape: number; duree?: number }) {
  const t = useRef(0)
  const [p, setP] = useState(0)
  useFrame((_, dt) => {
    t.current = (t.current + dt) % (duree + 1)
    const q = Math.min(1, t.current / duree)
    // une vingtaine d'images par seconde suffit à la loupe
    if (Math.abs(q - p) > 0.04 || (q === 0 && p !== 0)) setP(q)
  })
  return <GeneProteineScene etape={etape} p={p} option={0} />
}

/** L'épissage : le spliceosome retire les introns en lasso et soude les exons. */
export function LoupeEpissage() { return <EtapeGene etape={1} /> }

/** La traduction : le ribosome lit l'ARN messager et enfile les acides aminés. */
export function LoupeTraduction() { return <EtapeGene etape={3} duree={5} /> }

/** Le Golgi : les protéines montent de cis à trans, se couvrent de sucres et sont triées. */
export function LoupeGolgi() { return <Golgi3D etape={3} noms={false} /> }
