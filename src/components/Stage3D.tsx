import { Suspense, useEffect, type ReactNode } from 'react'
import { useThree } from '@react-three/fiber'
import { Toile } from '@/components/Toile'
import { AdaptiveDpr, Bounds, ContactShadows, OrbitControls, useProgress } from '@react-three/drei'
import { PMREMGenerator } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * Un environnement d'éclairage calculé sur place (une pièce neutre, pas une
 * image téléchargée) : il donne aux surfaces humides et vernies leurs
 * reflets doux, sans dépendre du réseau.
 */
export function LocalEnv() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const pm = new PMREMGenerator(gl)
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.32
    return () => { scene.environment = null; env.dispose(); pm.dispose() }
  }, [gl, scene])
  return null
}

interface Stage3DProps {
  children: ReactNode
  /** Recadre la caméra sur le contenu. */
  fit?: boolean
  autoRotate?: boolean
  shadows?: boolean
  className?: string
  background?: string
  controls?: boolean
  /** Marge du recadrage automatique. */
  margin?: number
  /** Recul maximal de la caméra (les coupes de tissu se regardent de loin). */
  maxDistance?: number
  /** Position de départ de la caméra (sans recadrage automatique). */
  camera?: [number, number, number]
}

/**
 * Le chargement s'annonce hors du canevas, en DOM ordinaire.
 *
 * L'ancien repli passait par <Html> de drei, qui ouvre sa propre racine React :
 * quand le modèle arrivait, cette racine était démontée pendant un rendu, et
 * React levait « removeChild … not a child of this node ». Ça ne se voyait que
 * sur les pages dont le modèle n'était pas préchargé.
 */
function Loader() {
  const { active } = useProgress()
  if (!active) return null
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span className="label animate-pulse">Chargement du modèle…</span>
    </div>
  )
}

export function Stage3D({
  children,
  fit = true,
  autoRotate = false,
  shadows = true,
  className = '',
  background = '#FBFAF7',
  controls = true,
  margin = 1.15,
  maxDistance = 40,
  camera = [6, 4, 9],
}: Stage3DProps) {
  return (
    <div className={`relative overflow-hidden ${className}`}
      style={{ background: background.toUpperCase() === '#FBFAF7' ? 'var(--ck-scene, #FBFAF7)' : background }}>
      <Toile
        camera={{ position: camera, fov: 42, far: 4000 }}
        dpr={[1, 1.75]}
        performance={{ min: 0.6 }}
        gl={{ antialias: true, alpha: true }}
        shadows={shadows}
      >
        {/* Éclairage local : aucune ressource distante, l'app tourne hors ligne. */}
        <LocalEnv />
        {/* sous charge, la résolution baisse le temps du mouvement */}
        <AdaptiveDpr />
        <hemisphereLight args={['#ffffff', '#ded8cc', 1.15]} />
        <directionalLight position={[6, 9, 5]} intensity={2.4} castShadow={shadows} />
        <directionalLight position={[-7, 3, -6]} intensity={0.7} />
        <directionalLight position={[0, -4, 6]} intensity={0.35} />
        <Suspense fallback={null}>
          {fit ? (
            <Bounds fit clip observe margin={margin}>
              {children}
            </Bounds>
          ) : (
            children
          )}
        </Suspense>
        {shadows && (
          <ContactShadows position={[0, -2.4, 0]} opacity={0.3} scale={22} blur={2.6} far={6} />
        )}
        {controls && (
          <OrbitControls
            makeDefault
            enablePan={false}
            autoRotate={autoRotate}
            autoRotateSpeed={0.7}
            minDistance={2}
            maxDistance={maxDistance}
            dampingFactor={0.08}
          />
        )}
      </Toile>
      <Loader />
    </div>
  )
}
