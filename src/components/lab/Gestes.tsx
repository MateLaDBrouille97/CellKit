import { useMemo, useRef } from 'react'
import { useInclinaisonConfortable } from './GestesHisto'
import { useFrame } from '@react-three/fiber'
import { Euler, InstancedMesh, Object3D, Quaternion, Vector3, type Group } from 'three'
import { Banc, suite, tremble, useChronologie, type Cle, type Vue } from './Banc'
import { MainPrise } from './Prises'
import { Anse, Bec, PetriCouvercle, PetriFond } from './Materiel'
import { GesteEtuve, GesteFrottis, GesteGram } from './GestesMicro'
import {
  GesteBain, GesteBains, GesteBocaux, GesteDepot, GesteEcrasement, GesteFixation, GesteFroid, GesteInclusion,
  GesteMicroscope, GestePrelevement, GesteRacine, GesteRasoir, GesteTrancheuse,
} from './GestesHisto'
import { GesteControle, GesteCycleur, GesteExtraction, GesteGel, GestePlaque, GesteLecteur } from './GestesMol'

/**
 * Les gestes de paillasse, avec les mains.
 *
 * Chaque geste est une chronologie : des clés datées en secondes, aux durées
 * d'un vrai opérateur, interpolées à secousse minimale. Les outils suivent
 * la chronologie ; les mains sont dans l'espace des outils qu'elles tiennent,
 * donc elles les suivent sans jamais glisser.
 */

type V3 = [number, number, number]
const Y = new Vector3(0, 1, 0)

/** L'orientation qui porte l'axe +Y d'un outil sur une direction du monde. */
function versAxe(d: Vector3, roulis = 0) {
  const q = new Quaternion().setFromUnitVectors(Y, d.clone().normalize())
  if (roulis) q.multiply(new Quaternion().setFromAxisAngle(Y, roulis))
  return q
}

/** Une direction du monde exprimée dans l'espace d'un objet orienté par q. */
function dansObjet(monde: V3, q: Quaternion): V3 {
  const v = new Vector3(...monde).applyQuaternion(q.clone().invert())
  return [v.x, v.y, v.z]
}

/* =================================================== isolement en stries */

/** Le tracé des quatre secteurs, dans le plan de la gélose (x, z), en unités. */
function traceStries(): [number, number][][] {
  const secteurs: [number, number][][] = []
  for (let k = 0; k < 4; k++) {
    const c = Math.PI * 0.75 - k * (Math.PI / 2)
    const pts: [number, number][] = []
    // on part de la fin du secteur précédent pour entraîner un peu d'inoculum
    if (k > 0) {
      const prev = secteurs[k - 1][secteurs[k - 1].length - 1]
      pts.push(prev)
    }
    const traits = k === 3 ? 7 : 5
    for (let i = 0; i <= traits; i++) {
      const u = i / traits
      const a = c + (u - 0.5) * 0.95
      const r1 = 0.36, r2 = k === 3 ? 0.06 : 0.17
      const r = i % 2 === 0 ? r1 : r2
      pts.push([Math.cos(a) * r * (1 - u * 0.08), Math.sin(a) * r * (1 - u * 0.08)])
    }
    secteurs.push(pts)
  }
  return secteurs
}

/** Points régulièrement espacés le long d'une polyligne, avec leur abscisse. */
function echantillonne(poly: [number, number][], pas = 0.008) {
  const out: [number, number][] = []
  for (let i = 0; i < poly.length - 1; i++) {
    const [x0, z0] = poly[i], [x1, z1] = poly[i + 1]
    const l = Math.hypot(x1 - x0, z1 - z0)
    const n = Math.max(1, Math.round(l / pas))
    for (let k = 0; k < n; k++) out.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n])
  }
  out.push(poly[poly.length - 1])
  return out
}

const SURFACE_GELOSE = 0.055
const BEC: V3 = [0.95, 0, -0.62]
const FLAMME: V3 = [BEC[0], 1.74, BEC[2]]

function GesteStries() {
  const secteurs = useMemo(traceStries, [])
  const points = useMemo(() => secteurs.map((s) => echantillonne(s)), [secteurs])
  const total = points.reduce((n, p) => n + p.length, 0)

  // la chronologie : tracer un secteur, flamber l'anse, la laisser refroidir, recommencer
  const cles = useMemo<Cle[]>(() => {
    const travail = { ax: 0.48, ay: 0.78, az: 0.5 }
    // au feu, l'anse est presque horizontale : la boucle dans le dard, la main
    // sur le côté, jamais au-dessus des gaz chauds
    const auFeu = { ax: 0.12, ay: 0.12, az: 0.98 }
    const etapes: [number, Record<string, number>][] = []
    let t = 0.6
    let fait = 0
    points.forEach((pts, k) => {
      const [x0, z0] = pts[0]
      // on approche la boucle au-dessus du point de départ, puis on la pose
      etapes.push([t + 0.9, { x: x0, y: SURFACE_GELOSE + 0.08, z: z0, ...travail, rouge: 0, s: fait }])
      etapes.push([t + 1.3, { y: SURFACE_GELOSE + 0.004 }])
      t += 1.3
      // le tracé, à vitesse de main : 4 à 5 cm par seconde
      const duree = (pts.length * 0.008) / 0.42
      const n = 6
      for (let i = 1; i <= n; i++) {
        const j = Math.min(pts.length - 1, Math.round((i / n) * (pts.length - 1)))
        etapes.push([t + (duree * i) / n, { x: pts[j][0], z: pts[j][1], s: fait + j }])
      }
      t += duree
      fait += pts.length
      etapes.push([t + 0.35, { y: SURFACE_GELOSE + 0.1 }])
      t += 0.35
      if (k < 3) {
        // au feu : la boucle dans le dard, jusqu'au rouge, puis on attend qu'elle refroidisse
        etapes.push([t + 1.0, { x: FLAMME[0] - 0.02, y: FLAMME[1], z: FLAMME[2] + 0.02, ...auFeu }])
        etapes.push([t + 2.4, { rouge: 1 }])
        etapes.push([t + 3.3, { x: 0.25, y: 0.5, z: 0.12, ...travail }])
        etapes.push([t + 4.6, { rouge: 0 }])
        t += 4.6
      }
    })
    etapes.push([t + 1.2, { x: 0.3, y: 0.45, z: 0.25 }])
    etapes.push([t + 2.6, {}])
    return suite({ x: 0.3, y: 0.45, z: 0.25, ...travail, rouge: 0, s: 0 }, etapes)
  }, [points])

  const etat = useChronologie(cles)
  const outil = useRef<Group>(null)
  const marques = useRef<InstancedMesh>(null)
  const rouge = useRef(0)

  // les traces : de fines rayures luisantes dans la gélose, posées au fur et à mesure
  const tous = useMemo(() => points.flat(), [points])
  useFrame(() => {
    const e = etat.current
    if (outil.current) {
      const [tx, ty, tz] = tremble(e.temps, 0.3, e.y < 0.1 ? 0.4 : 1)
      outil.current.position.set(e.x + tx, e.y + ty, e.z + tz)
      outil.current.quaternion.copy(versAxe(new Vector3(e.ax, e.ay, e.az), 0.2))
    }
    rouge.current = e.rouge
    if (marques.current) {
      const n = Math.min(total, Math.floor(e.s))
      marques.current.count = n
    }
  })
  // l'anse se tient comme un crayon : hors du passage à la flamme (anse presque à plat),
  // son inclinaison est celle où le poignet et l'avant-bras sont à l'aise
  useInclinaisonConfortable(outil, 'droite', 1.05, () => etat.current.ay > 0.45)
  // au feu aussi, mais presque à plat (≤ 20°) : la boucle reste dans le dard, l'outil pivote autour d'elle
  useInclinaisonConfortable(outil, 'droite', 0.35, () => etat.current.ay <= 0.45)


  const o = useMemo(() => new Object3D(), [])
  const initMarques = (im: InstancedMesh | null) => {
    if (!im) return
    marques.current = im
    tous.forEach(([x, z], i) => {
      o.position.set(x, SURFACE_GELOSE - 0.0005, z)
      o.rotation.set(-Math.PI / 2, 0, 0)
      o.scale.set(1, 1, 1)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    })
    im.instanceMatrix.needsUpdate = true
    im.count = 0
  }

  // le couvercle, soulevé en bouclier, tenu par la main gauche
  const qCouv = useMemo(() => new Quaternion().setFromEuler(new Euler(0.12, 0, 0.62)), [])
  const posCouv: V3 = [-0.06, 0.45, -0.02]
  const qOutilRef = useMemo(() => versAxe(new Vector3(0.48, 0.78, 0.5), 0.2), [])

  return (
    <>
      <group position={[0, 0, 0]}>
        <PetriFond />
        <instancedMesh ref={initMarques} args={[undefined, undefined, tous.length]}>
          <circleGeometry args={[0.0042, 10]} />
          <meshPhysicalMaterial color="#F2EAC4" roughness={0.12} transparent opacity={0.55}
            clearcoat={1} depthWrite={false} />
        </instancedMesh>
      </group>

      <group position={posCouv} quaternion={qCouv}>
        <PetriCouvercle />
        {/* le couvercle entrouvert, tenu au bord entre pouce (dessus) et index (dessous) ; les doigts
            libres se replient, la main s'oriente là où le poignet est à l'aise */}
        <MainPrise cote="gauche" type="pince" point={[-0.452, 0.0, 0]} axe={[0, 1, 0]} ecart={0.006}
          autres={[3.1, 3.4, 3.6]}
          bras={dansObjet([-0.75, -0.35, 0.6], qCouv)} />
      </group>

      <group position={BEC}>
        <Bec />
      </group>

      <group ref={outil}>
        <Anse rouge={rouge} />
        <MainPrise cote="droite" type="crayon" point={[0, 0.95, 0]} axe={[0, 1, 0]} ecart={0.008}
          bras={dansObjet([0.55, -0.45, 0.7], qOutilRef)} paume={dansObjet([-0.6, -0.4, 0], qOutilRef)} />
      </group>
    </>
  )
}

/* ======================================================= le point d'entrée */

const VUES: Record<string, Vue> = {
  stries: { oeil: [1.1, 4.2, 4.0], cible: [0.25, 0.4, -0.15], fov: 34 },
  etuve: { oeil: [2.4, 5.2, 7.6], cible: [0.1, 1.4, 0.2] },
  frottis: { oeil: [1.0, 3.7, 3.8], cible: [0.05, 0.2, 0] },
  gram: { oeil: [2.0, 5.0, 5.8], cible: [1.0, 0.5, -0.3] },
  bains: { oeil: [1.3, 4.4, 4.8], cible: [0, 0.15, 0] },
  bocaux: { oeil: [1.6, 4.6, 5.6], cible: [0, 0.8, 0] },
  rasoir: { oeil: [1.5, 3.6, 3.9], cible: [0.1, 0.62, 0.2] },
  trancheuse: { oeil: [3.9, 5.0, 6.2], cible: [1.3, 1.6, -0.7] },
  inclusion: { oeil: [0.2, 4.6, 3.3], cible: [0, 0.1, 0] },
  prelevement: { oeil: [0.6, 3.6, 3.9], cible: [-0.15, 0.25, 0.05] },
  froid: { oeil: [1.5, 3.9, 3.9], cible: [0, 1.0, -0.2] },
  depot: { oeil: [1.5, 4.6, 4.6], cible: [0, 0.9, 0] },
  microscope: { oeil: [1.9, 4.9, 5.0], cible: [0, 1.3, -1.0] },
  racine: { oeil: [-0.4, 4.4, 4.2], cible: [0.0, 0.35, 0.1] },
  bain: { oeil: [1.4, 3.5, 3.8], cible: [0, 0.5, 0] },
  ecrasement: { oeil: [-0.6, 4.2, 3.2], cible: [0.05, 0.1, 0] },
  fixation: { oeil: [-0.9, 4.9, 3.9], cible: [-0.15, 0.3, 0.15] },
  pipette: { oeil: [1.5, 4.8, 4.8], cible: [0, 1.0, 0] },
  cycleur: { oeil: [2.6, 5.4, 6.6], cible: [0, 1.4, 0.2] },
  gel: { oeil: [1.9, 4.8, 4.6], cible: [0.1, 0.8, -0.2] },
  plaque: { oeil: [1.6, 4.6, 4.8], cible: [0.25, 0.8, 0] },
  lecteur: { oeil: [2.6, 4.4, 6.6], cible: [0, 0.8, 0.6] },
}

/** Les gestes qui se jouent sur le banc, avec les mains de l'opérateur. */
export const GESTES_MAINS = new Set([
  'boite', 'etuve', 'frottis', 'coloration', 'coupe', 'prelevement', 'froid', 'lame',
  'microscope', 'racine', 'ecrasement', 'tube', 'controle', 'cycleur', 'gel', 'plaque', 'lecteur',
])

function choisit(scene: string, params: Record<string, string | number> = {}): [Vue, React.ReactNode] {
  const seq = String(params.seq ?? '')
  const machine = String(params.machine ?? '')
  switch (scene) {
    case 'boite': return [VUES.stries, <GesteStries />]
    case 'etuve': return [VUES.etuve, <GesteEtuve />]
    case 'frottis': return [VUES.frottis, <GesteFrottis />]
    case 'coloration':
      if (seq === 'gram') return [VUES.gram, <GesteGram />]
      if (seq === 'he') return [VUES.bocaux, <GesteBocaux />]
      return [VUES.bains, <GesteBains seq={seq} />]
    case 'coupe':
      if (machine === 'rasoir') return [VUES.rasoir, <GesteRasoir />]
      if (machine === 'inclusion') return [VUES.inclusion, <GesteInclusion />]
      return [VUES.trancheuse, <GesteTrancheuse froid={machine !== 'microtome'} />]
    case 'prelevement': return [VUES.prelevement, <GestePrelevement />]
    case 'froid': return [VUES.froid, <GesteFroid />]
    case 'lame':
      // « fixateur » : on fixe par immersion, pas en goutte sur la lame
      if (params.label === 'fixateur') return [VUES.fixation, <GesteFixation objet={params.objet === 'tissu' ? 'tissu' : 'racine'} />]
      return [VUES.depot, <GesteDepot couleur={String(params.color ?? '#F2EFE6')} />]
    case 'microscope': return [VUES.microscope, <GesteMicroscope />]
    case 'racine': return Number(params.bain ?? 0) ? [VUES.bain, <GesteBain />] : [VUES.racine, <GesteRacine />]
    case 'ecrasement': return [VUES.ecrasement, <GesteEcrasement />]
    case 'tube': return [VUES.pipette, <GesteExtraction />]
    case 'controle': return [VUES.pipette, <GesteControle />]
    case 'cycleur': return [VUES.cycleur, <GesteCycleur />]
    case 'gel': return [VUES.gel, <GesteGel variante={String(params.variante ?? 'ok')} />]
    case 'plaque': return [VUES.plaque, <GestePlaque etape={String(params.etat ?? 'capture')} />]
    case 'lecteur': return [VUES.lecteur, <GesteLecteur />]
    default: return [VUES.stries, null]
  }
}

export function GesteReel({ scene, params }: { scene: string; params?: Record<string, string | number> }) {
  const [vue, contenu] = choisit(scene, params)
  return <Banc vue={vue}>{contenu}</Banc>
}
