import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import {
  CylinderGeometry, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Quaternion, Vector3,
  type Group, type InstancedMesh, type Object3D,
} from 'three'

/**
 * Le corps, en 3D.
 *
 * La silhouette SVG précédente était un bonhomme sans proportions. Celui-ci est
 * bâti sur le canon des 7,5 têtes — entrejambe à mi-hauteur exacte, épaules à
 * deux têtes, genoux et chevilles à leur place — et ses organes sont de vrais
 * maillages, pas des taches peintes : ce sont eux qui portent les points.
 *
 * La chair est translucide pour qu'on voie où l'on désigne.
 */

const URL = '/models/body/corps.glb'
// Deux fichiers, deux licences : le corps vient d'une base MakeHuman CC0, les
// viscères de l'atlas Z-Anatomy / BodyParts3D sous CC-BY-SA. Les garder
// séparés évite que le corps bascule sous CC-BY-SA par fusion.
const URL_ORGANES = '/models/body/organes.glb'
// Muscles superficiels de l'atlas, recalés sur notre squelette (CC-BY-SA).
const URL_MUSCLES = '/models/body/muscles.glb'
export type BodyLayer = 'peau' | 'muscles' | 'organes'

export interface BodyAnchors {
  height: number
  anchors: Record<string, [number, number, number]>
}

useGLTF.preload(URL)
useGLTF.preload(URL_ORGANES)
useGLTF.preload(URL_MUSCLES)

export function useBodyAnchors() {
  const [data, setData] = useState<BodyAnchors | null>(null)
  useEffect(() => {
    let alive = true
    fetch('/models/body/corps.json')
      .then((r) => r.json())
      .then((d: BodyAnchors) => { if (alive) setData(d) })
      .catch(() => { if (alive) setData(null) })
    return () => { alive = false }
  }, [])
  return data
}

/** Un segment de vaisseau : [ax,ay,az,bx,by,bz,r]. */
type Seg = [number, number, number, number, number, number, number]

interface VesselData { vessels: { artery: Seg[]; vein: Seg[] } }

function useVessels() {
  const [data, setData] = useState<VesselData | null>(null)
  useEffect(() => {
    let alive = true
    fetch('/models/body/vaisseaux.json')
      .then((r) => r.json())
      .then((d: VesselData) => { if (alive) setData(d) })
      .catch(() => { if (alive) setData(null) })
    return () => { alive = false }
  }, [])
  return data
}

const UP = new Vector3(0, 1, 0)

/**
 * Le réseau vasculaire, en instanciation.
 *
 * Cinq mille cylindres identiques : un seul maillage, une matrice par segment,
 * un appel de dessin. Cuits en géométrie ils pesaient 2,4 Mo ; en segments ils
 * font 249 Ko.
 */
function Vessels({ segs, color, glow }: { segs: Seg[]; color: string; glow: number }) {
  const ref = useRef<InstancedMesh>(null)
  const geo = useMemo(() => new CylinderGeometry(1, 1, 1, 6, 1), [])

  useEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const m = new Matrix4(), q = new Quaternion()
    const a = new Vector3(), b = new Vector3(), d = new Vector3(), mid = new Vector3()
    segs.forEach((s, i) => {
      a.set(s[0], s[1], s[2])
      b.set(s[3], s[4], s[5])
      d.subVectors(b, a)
      const len = d.length()
      if (len < 1e-6) { m.makeScale(0, 0, 0); mesh.setMatrixAt(i, m); return }
      q.setFromUnitVectors(UP, d.clone().normalize())
      mid.addVectors(a, b).multiplyScalar(0.5)
      m.compose(mid, q, new Vector3(s[6], len, s[6]))
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [segs])

  return (
    <instancedMesh ref={ref} args={[geo, undefined, segs.length]}>
      <meshStandardMaterial
        color={color} emissive={color} emissiveIntensity={glow}
        roughness={0.35} toneMapped={false}
      />
    </instancedMesh>
  )
}

function Flesh({ lit, layer = 'organes' }: { lit?: string[] | null; layer?: BodyLayer }) {
  const { scene } = useGLTF(URL)
  const { scene: organes } = useGLTF(URL_ORGANES)
  const { scene: musclesSrc } = useGLTF(URL_MUSCLES)
  const muscles = useMemo(() => {
    const copy = musclesSrc.clone(true)
    copy.traverse((child: Object3D) => {
      if (!(child instanceof Mesh)) return
      // un muscle frais : rouge, humide, fibres longues — un léger vernis
      child.material = new MeshPhysicalMaterial({
        color: '#B4473C', roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.4,
        sheen: 0.4, sheenColor: '#F2B8A8', emissive: '#7A2A22', emissiveIntensity: 0.08,
      })
      child.castShadow = true
      // la couche se regarde ; c'est le quadriceps (dans les organes) qui se clique
      child.raycast = () => {}
    })
    return copy
  }, [musclesSrc])
  const model = useMemo(() => {
    const copy = scene.clone(true)
    copy.traverse((child: Object3D) => {
      if (!(child instanceof Mesh)) return
      child.castShadow = true
      child.receiveShadow = true
      // La chair laisse voir les organes ; les yeux restent opaques.
      child.material = child.name.startsWith('Corps')
        ? new MeshStandardMaterial({
            color: '#E3DDD2', roughness: 0.68,
            transparent: true, opacity: 0.34, depthWrite: false,
          })
        : new MeshStandardMaterial({ color: '#EFEDE8', roughness: 0.3 })
    })
    return copy
  }, [scene])

  const visceres = useMemo(() => {
    const copy = organes.clone(true)
    copy.traverse((child: Object3D) => {
      if (!(child instanceof Mesh)) return
      const m = child.material as MeshStandardMaterial
      // Opaques et à peine lumineux : juste assez pour se lire à travers la
      // chair claire, sans devenir des néons.
      if (m) {
        child.material = new MeshStandardMaterial({
          color: m.color, roughness: 0.52,
          emissive: m.color, emissiveIntensity: 0.18,
        })
      }
    })
    // Les reins sont derrière le péritoine, dans le dos : de face, le foie
    // et l'intestin les cachent entièrement. On en ajoute un double « en
    // transparence radiologique », dessiné par-dessus tout, comme sur une
    // planche d'anatomie qui indique un organe profond en pointillé.
    const ghosts: Mesh[] = []
    copy.updateMatrixWorld(true)
    copy.traverse((child: Object3D) => {
      if (!(child instanceof Mesh) || !child.name.startsWith('Rein')) return
      const g = child.clone()
      g.name = child.name + '_trace'
      child.matrixWorld.decompose(g.position, g.quaternion, g.scale)
      g.material = new MeshStandardMaterial({
        color: '#8E3A33', emissive: '#8E3A33', emissiveIntensity: 0.35, roughness: 0.5,
        transparent: true, opacity: 0.55, depthTest: false, depthWrite: false,
      })
      g.renderOrder = 10
      ghosts.push(g)
    })
    ghosts.forEach((g) => copy.add(g))
    copy.updateMatrixWorld(true)
    return copy
  }, [organes])

  // La région survolée s'allume : un organe prend la couleur d'accent, la
  // peau s'épaissit et se réchauffe.
  useEffect(() => {
    const on = lit ?? []
    const peau = on.includes('Corps')
    model.traverse((child: Object3D) => {
      if (!(child instanceof Mesh) || !child.name.startsWith('Corps')) return
      const m = child.material as MeshStandardMaterial
      // la couche choisie décide de l'épaisseur de la peau
      m.opacity = layer === 'peau' ? 0.97 : layer === 'muscles' ? 0.16 : peau ? 0.62 : 0.34
      m.depthWrite = layer === 'peau'
      m.color.set(peau || layer === 'peau' ? '#E9C9B4' : '#E3DDD2')
    })
    muscles.visible = layer === 'muscles'
    muscles.traverse((child: Object3D) => {
      if (!(child instanceof Mesh)) return
      const m = child.material as MeshPhysicalMaterial
      m.emissive.set(on.length && !peau ? '#3A1612' : '#7A2A22')
    })
    visceres.traverse((child: Object3D) => {
      if (!(child instanceof Mesh)) return
      // en couche « muscles », seul le quadriceps reste (c'est un muscle) ;
      // en couche « peau », rien de l'intérieur
      child.visible = layer === 'organes' || (layer === 'muscles' && child.name.startsWith('Quadriceps'))
      child.raycast = child.visible ? Mesh.prototype.raycast : () => {}
      const m = child.material as MeshStandardMaterial
      const hit = on.length > 0 && !peau && on.some((p) => child.name.startsWith(p))
      if (child.name.endsWith('_trace')) {
        m.color.set(hit ? '#D4542A' : '#8E3A33'); m.emissive.copy(m.color)
        m.opacity = hit ? 0.8 : on.length && !peau ? 0.3 : 0.55
        return
      }
      m.emissive.set(hit ? '#D4542A' : m.color)
      m.emissiveIntensity = hit ? 0.55 : on.length && !peau ? 0.05 : 0.18
    })
  }, [lit, model, visceres, muscles, layer])

  return (
    <>
      <primitive object={model} />
      <primitive object={visceres} />
      <primitive object={muscles} />
    </>
  )
}

export interface BodySite {
  key: string
  /** Clé d'ancrage dans corps.json. */
  anchor: string
  label: string
  on: boolean
  onPick: () => void
}

function Marker({ at, site }: { at: Vector3; site: BodySite }) {
  return (
    <group position={at}>
      <mesh>
        <sphereGeometry args={[site.on ? 0.17 : 0.13, 16, 12]} />
        <meshStandardMaterial
          color={site.on ? '#D4542A' : '#FBFAF7'}
          emissive={site.on ? '#D4542A' : '#000000'}
          emissiveIntensity={site.on ? 0.45 : 0}
          roughness={0.4}
        />
      </mesh>
      <Html center distanceFactor={14} style={{ pointerEvents: 'auto' }}>
        <button
          type="button"
          onClick={site.onPick}
          className="whitespace-nowrap rounded-[2px] px-2.5 py-1 text-[13px]"
          style={{
            transform: 'translateX(58px)',
            border: `1.4px solid ${site.on ? '#D4542A' : 'rgba(21,26,26,0.4)'}`,
            background: site.on ? '#151A1A' : 'rgba(251,250,247,0.95)',
            color: site.on ? '#FBFAF7' : '#151A1A',
            fontWeight: site.on ? 600 : 400,
          }}
        >
          {site.label}
        </button>
      </Html>
    </group>
  )
}

export function Body3D({ sites, spin = 0.12, showVessels = false, lit = null, handlers, layer = 'organes' }:
  {
    /** Ce qu'on voit à travers la peau. */
    layer?: BodyLayer
    sites: BodySite[]; spin?: number; showVessels?: boolean
    /** Débuts de noms des pièces à allumer ; « Corps » allume la peau. */
    lit?: string[] | null
    /** Survol et clic par région, branchés sur tout le corps. */
    handlers?: Record<string, unknown>
  }) {
  const group = useRef<Group>(null)
  const data = useBodyAnchors()

  // Une lente rotation : un corps immobile se lit comme une image, pas comme
  // un volume qu'on peut tourner.
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * spin
  })

  const placed = useMemo(() => {
    if (!data) return []
    return sites
      .map((s) => {
        const a = data.anchors[s.anchor]
        return a ? { site: s, at: new Vector3(a[0], a[1], a[2]) } : null
      })
      .filter((x): x is { site: BodySite; at: Vector3 } => x !== null)
  }, [data, sites])

  const vessels = useVessels()

  return (
    <group ref={group} scale={0.58} position={[0, -2.75, 0]} {...handlers}>
      <Flesh lit={lit} layer={layer} />
      {/* Le réseau vasculaire reste chargé mais éteint : sur chair claire il
          écrasait les organes, qui sont le sujet de la descente. */}
      {showVessels && vessels && (
        <>
          <Vessels segs={vessels.vessels.artery} color="#C0392B" glow={0.5} />
          <Vessels segs={vessels.vessels.vein} color="#2E5FA8" glow={0.4} />
        </>
      )}
      {placed.map(({ site, at }) => (
        <Marker key={site.key} at={at} site={site} />
      ))}
    </group>
  )
}
