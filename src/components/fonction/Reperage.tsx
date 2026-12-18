import { useMemo, useRef, type ReactNode, Fragment } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, Mesh, MeshStandardMaterial, Vector3, type Group } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { tissueMaterial } from '@/components/Organ3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'

/**
 * Repérage en chaîne (planches R2 : foie, intestin, rein) : l'organe réel en 3D,
 * une loupe sur l'endroit montré, puis la ou les vues agrandies. Les organes
 * sont modélisés en mètres : on les ramène à une taille de scène.
 */
export function Organe3D({ url, garder, loupe, etiquette, tourne = 0.2, angle = 0, respire }: {
  url: string; garder?: string[]; loupe?: (b: Box3) => Vector3; etiquette?: string; tourne?: number; angle?: number; respire?: number
}) {
  const { scene } = useGLTF(url)
  const g = useRef<Group>(null)
  const c = useMemo(() => {
    scene.updateMatrixWorld(true)
    const modele = scene.clone(true)
    modele.updateMatrixWorld(true)
    const retirer: Mesh[] = []
    modele.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      const m = o as Mesh
      if (garder && !garder.some((k) => o.name.startsWith(k))) { retirer.push(m); return }
      m.material = tissueMaterial(m, m.material as MeshStandardMaterial)
    })
    // retirés, pas seulement cachés : le cadrage automatique compte aussi les objets invisibles
    retirer.forEach((m) => m.removeFromParent())
    const b = new Box3()
    modele.traverse((o) => { if ((o as Mesh).isMesh && o.visible) b.expandByObject(o) })
    return { modele, b, centre: b.getCenter(new Vector3()), taille: b.getSize(new Vector3()).length() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, (garder ?? []).join('|')])
  const point = loupe ? loupe(c.b) : null
  useFrame(({ clock }) => {
    if (!g.current) return
    g.current.rotation.y = angle + Math.sin(clock.elapsedTime * tourne) * 0.25
    if (respire !== undefined) g.current.scale.setScalar(1 + 0.03 * respire)
  })
  return (
    <group scale={5 / c.taille}>
      <group ref={g} position={c.centre}>
        <group position={[-c.centre.x, -c.centre.y, -c.centre.z]}>
          <Amorce />
          <primitive object={c.modele} />
          {point && <mesh position={point} renderOrder={10}><torusGeometry args={[c.taille * 0.05, c.taille * 0.005, 10, 40]} /><meshBasicMaterial color="#D4542A" depthTest={false} /></mesh>}
          {point && etiquette && <Etiquette position={[point.x, point.y - c.taille * 0.09, point.z]} couleur="#B8431F" fort>{etiquette}</Etiquette>}
        </group>
      </group>
    </group>
  )
}

/** Une étape de la chaîne : un titre en pastille, une scène, une légende courte. */
export function Maillon({ titre, legende, children, actif, style, className = '' }: { titre: string; legende?: string; children: ReactNode; actif?: boolean; style?: React.CSSProperties; className?: string }) {
  return (
    <div className={`relative flex min-w-0 flex-col rounded-[3px] ${actif ? 'ring-1 ring-accent' : ''} ${className}`} style={style}>
      <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-[2px] bg-[rgba(251,250,247,0.92)] px-2 py-1 text-[12.5px] font-semibold text-ink">{titre}</span>
      <div className="min-h-0 flex-1">{children}</div>
      {legende && <span className="pointer-events-none px-2 pb-1 text-[11.5px] leading-snug text-ink-muted">{legende}</span>}
    </div>
  )
}

export function Fleche({ facteur }: { facteur: string }) {
  return (
    <div aria-hidden className="flex flex-none flex-col items-center justify-center gap-1 text-accent max-[1023px]:rotate-90 max-[1023px]:py-1">
      <svg width="22" height="54" viewBox="0 0 22 54"><path d="M2 2 L19 27 L2 52" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 3" /></svg>
      <span className="font-mono text-[10px]">{facteur}</span>
    </div>
  )
}

/** Petite scène 3D cadrée sur l'organe. */
export function Vue3D({ children }: { children: ReactNode }) {
  return <Stage3D className="h-full w-full" shadows={false} margin={1.05} maxDistance={60}>{children}</Stage3D>
}

/**
 * La chaîne à trois niveaux des pages Fonction (comme l'échange gazeux) :
 * l'organe en 3D, puis le tissu qui fait le travail, puis la cellule. Le
 * niveau dont parle l'étape en cours s'élargit ; les autres restent visibles,
 * pour qu'on sache toujours où l'on est.
 */
export function Chaine({ niveaux, actif, poids }: {
  niveaux: { titre: string; legende?: string; facteur?: string; contenu: ReactNode; hauteurMobile?: number }[]
  actif: number
  /** Largeurs fixes des trois niveaux, quand l'un d'eux doit rester au centre de l'attention. */
  poids?: number[]
}) {
  return (
    <div className="flex h-full w-full items-stretch gap-1 max-[1023px]:flex-col">
      {niveaux.map((n, i) => (
        <Fragment key={n.titre}>
          {i > 0 && <Fleche facteur={n.facteur ?? ''} />}
          <Maillon titre={n.titre} legende={n.legende} actif={i === actif} className="min-h-[300px] max-[1023px]:min-h-[var(--hm)]"
            style={{ flexGrow: poids?.[i] ?? (i === actif ? 1.7 : i === 0 ? 0.62 : 0.9), flexBasis: 0, transition: 'flex-grow 0.7s', ['--hm' as string]: `${n.hauteurMobile ?? 300}px` }}>
            {n.contenu}
          </Maillon>
        </Fragment>
      ))}
    </div>
  )
}
