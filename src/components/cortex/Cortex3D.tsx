import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { Edges, Html } from '@react-three/drei'
import { CatmullRomCurve3, DoubleSide, Vector3 } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { NeuroneRealiste } from '@/components/NeuroneRealiste'

/**
 * Le cortex moteur en trois scènes 3D, d'après la planche « Cortex-3D » :
 * le bloc de cortex et ses six couches, un neurone pyramidal agrandi,
 * puis la synapse. Toutes sont pilotées par la même horloge que la page.
 *
 * Trajet du signal : dans le cortex moteur (agranulaire), le thalamus moteur
 * (VA/VL) projette surtout des couches II/III à V, pas en couche IV
 * (Hooks et al. 2013, doi:10.1523/JNEUROSCI.4338-12.2013 ; Tanaka et al. 2018,
 * doi:10.1016/j.neuron.2018.08.016).
 */

const CORAIL = '#D4542A'
const MYELINE = '#E2B23A'
const BLEU = '#3E6FB0'
const VERT = '#4E9A4E'
const VIOLET = '#7B5EA7'

/** Dans une loupe, les étiquettes encombrent : on les coupe pour toute la scène. */
export const SansEtiquettes = createContext(false)

export function Etiquette({ position, children, fort, couleur = '#151A1A' }: { position: [number, number, number]; children: ReactNode; fort?: boolean; couleur?: string }) {
  const sans = useContext(SansEtiquettes)
  if (sans) return null
  return (
    <Html position={position} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <span style={{ whiteSpace: 'nowrap', fontFamily: 'Archivo, system-ui, sans-serif', fontSize: 12.5, fontWeight: fort ? 700 : 500, color: couleur, background: 'rgba(251,250,247,0.86)', padding: '1px 6px', borderRadius: 2 }}>{children}</span>
    </Html>
  )
}

/**
 * Le premier <Html> monté dans une scène sort vide (racine React de drei
 * démontée/remontée par le double montage de React 19) : on lui donne une
 * étiquette vide à manger, pour que les vraies s'affichent toutes.
 */
export function Amorce() {
  const sans = useContext(SansEtiquettes)
  if (sans) return null
  return <Html position={[0, 0, 0]} style={{ display: 'none' }}><span /></Html>
}

export function Lueur({ position, r = 0.07, couleur = CORAIL }: { position: Vector3 | [number, number, number]; r?: number; couleur?: string }) {
  return (
    <group position={position}>
      <mesh><sphereGeometry args={[r, 20, 14]} /><meshStandardMaterial color={couleur} emissive={couleur} emissiveIntensity={1.6} /></mesh>
      <mesh><sphereGeometry args={[r * 2.2, 20, 14]} /><meshBasicMaterial color={couleur} transparent opacity={0.22} depthWrite={false} /></mesh>
    </group>
  )
}

// ------------------------------------------------------------------ le bloc de cortex

/** Fractions d'épaisseur des six couches (de la surface vers la profondeur). */
export const TRAJET = [
  'Le thalamus moteur envoie l’information dans les couches II/III à V (le cortex moteur n’a presque pas de couche IV).',
  'En couche III, les pyramidaux la partagent avec les colonnes voisines.',
  'Elle descend vers les grands pyramidaux de la couche V, les cellules de Betz.',
  'Leurs axones quittent le cortex par la substance blanche, vers la moelle.',
]
export const DUREE_TRAJET = 2.6

const W = 4.2, D = 2.4, H = 3.2
const Y0 = H / 2 // surface du cortex

export function CortexBloc3D({ t, h, couche, setCouche, versNeurone }: { t: number; h: number[]; couche: number; setCouche: (i: number) => void; versNeurone: () => void }) {
  const bandes = useMemo(() => {
    let y = Y0
    return h.map((f) => { const b = { haut: y, ep: f * H }; y -= f * H; return b })
  }, [h])
  const dans = (i: number, f: number) => bandes[i].haut - bandes[i].ep * f
  const yBlanc = Y0 - H

  // le trajet du signal, en quatre temps
  const etape = Math.floor(t / DUREE_TRAJET) % 4
  const u = (t % DUREE_TRAJET) / DUREE_TRAJET
  const chemins = useMemo(() => {
    const z = 0.25
    return [
      new CatmullRomCurve3([new Vector3(-0.7, yBlanc - 0.9, z), new Vector3(-0.75, yBlanc, z), new Vector3(-0.7, dans(4, 0.4), z), new Vector3(-0.6, dans(2, 0.6), z)]),
      new CatmullRomCurve3([new Vector3(-0.6, dans(2, 0.6), z), new Vector3(-0.2, dans(2, 0.4), z), new Vector3(0.4, dans(2, 0.55), z)]),
      new CatmullRomCurve3([new Vector3(0.4, dans(2, 0.55), z), new Vector3(0.2, dans(3, 0.5), z), new Vector3(0.05, dans(4, 0.55), z)]),
      new CatmullRomCurve3([new Vector3(0.05, dans(4, 0.55), z), new Vector3(0.05, dans(5, 0.5), z), new Vector3(0.1, yBlanc - 0.4, z), new Vector3(0.15, yBlanc - 1.0, z)]),
    ]
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bandes])
  const point = chemins[etape].getPointAt(u)

  const pyr = (x: number, y: number, z: number, s: number, g: number, k: string) => (
    <group key={k} position={[x, y, z]} scale={s}><NeuroneRealiste graine={g} couleur="#DC7650" /></group>
  )
  // capillaires : de fins tubes rouges qui serpentent, plus denses en profondeur moyenne
  const capillaires = useMemo(() => [[-1.6, 0.5], [1.2, -0.6], [1.8, 0.7], [-0.9, -0.8]].map(([x, z], i) =>
    new CatmullRomCurve3([new Vector3(x, Y0, z), new Vector3(x + 0.2, Y0 - 1, z - 0.15), new Vector3(x - 0.15, Y0 - 2, z + 0.1), new Vector3(x + 0.1 * i, Y0 - H, z)])), [])

  return (
    <Stage3D className="h-full w-full" shadows={false} margin={1.05} maxDistance={18}>
      <group rotation={[0, -0.5, 0]}>
        <Amorce />
        {bandes.map((b, i) => (
          <mesh key={i} position={[0, b.haut - b.ep / 2, 0]}
            onPointerOver={(e) => { e.stopPropagation(); setCouche(i) }} onPointerOut={() => setCouche(-1)}>
            <boxGeometry args={[W, b.ep, D]} />
            <meshPhysicalMaterial color={i === couche ? '#F2A98A' : i % 2 ? '#F1DCD0' : '#F7E9E1'} transparent opacity={i === couche ? 0.42 : 0.2} roughness={0.6} depthWrite={false} side={DoubleSide} />
            <Edges color={i === couche ? CORAIL : '#B99C8C'} />
          </mesh>
        ))}
        <mesh position={[0, yBlanc - 0.25, 0]}>
          <boxGeometry args={[W, 0.5, D]} /><meshPhysicalMaterial color="#EFE6D2" transparent opacity={0.55} depthWrite={false} />
          <Edges color="#C2AE8A" />
        </mesh>
        {/* pie-mère sur le dessus */}
        <mesh position={[0, Y0 + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[W, D]} /><meshStandardMaterial color="#E9C6B8" transparent opacity={0.35} /></mesh>

        {/* couche II : petits neurones serrés */}
        {Array.from({ length: 14 }, (_, k) => (
          <mesh key={'g' + k} position={[-1.8 + (k % 7) * 0.6, dans(1, 0.5), -0.7 + Math.floor(k / 7) * 1.2]}><sphereGeometry args={[0.05, 12, 10]} /><meshStandardMaterial color="#E58C6A" /></mesh>
        ))}
        {/* couche III : pyramidaux moyens */}
        {[[-1.4, -0.5], [-0.6, 0.25], [0.4, -0.4], [1.3, 0.3], [-1.0, 0.7], [0.9, 0.8]].map(([x, z], k) => pyr(x, dans(2, 0.62), z, 0.62, k + 2, 'p3' + k))}
        {/* couche V : cellules de Betz, celle du milieu s'ouvre au clic */}
        {[[-1.3, 0.2], [1.3, -0.3]].map(([x, z], k) => pyr(x, dans(4, 0.5), z, 0.95, k + 11, 'p5' + k))}
        <group position={[0.05, dans(4, 0.5), 0.25]} scale={1.05} onClick={(e) => { e.stopPropagation(); versNeurone() }}
          onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
          <NeuroneRealiste graine={7} couleur={etape >= 2 ? '#F07A4E' : '#D9673F'} />
        </group>
        {/* couche VI */}
        {[[-1.5, -0.4], [-0.3, 0.6], [1.1, 0.1]].map(([x, z], k) => pyr(x, dans(5, 0.4), z, 0.5, k + 21, 'p6' + k))}
        {/* interneurones (GABA) */}
        {[[-1.7, 2, 0.3, 0.6], [0.9, 2, 0.2, -0.8], [-0.4, 4, 0.3, -0.7], [1.7, 4, 0.8, 0.6], [0.3, 5, 0.75, -0.5]].map(([x, c, f, z], k) => (
          <mesh key={'i' + k} position={[x, dans(c, f), z]}><sphereGeometry args={[0.08, 16, 12]} /><meshStandardMaterial color={BLEU} roughness={0.4} /></mesh>
        ))}
        {/* astrocytes : un corps et des prolongements en étoile */}
        {[[-1.2, 0, 0.5, -0.6], [1.6, 2, 0.15, 0.6], [-1.8, 4, 0.2, -0.3], [1.0, 5, 0.85, 0.7]].map(([x, c, f, z], k) => (
          <group key={'a' + k} position={[x, dans(c, f), z]}>
            <mesh><sphereGeometry args={[0.06, 14, 10]} /><meshStandardMaterial color={VERT} /></mesh>
            {Array.from({ length: 6 }, (_, j) => {
              const a = j * 1.05, b = (j % 3) * 0.9
              return <mesh key={j} position={[0.09 * Math.cos(a), 0.09 * Math.sin(a) * Math.cos(b), 0.09 * Math.sin(b)]} rotation={[b, 0, a - Math.PI / 2]}><cylinderGeometry args={[0.008, 0.015, 0.18, 6]} /><meshStandardMaterial color={VERT} /></mesh>
            })}
          </group>
        ))}
        {/* oligodendrocytes, près de la substance blanche ; microglie */}
        {[-1.2, 0.6, 1.6].map((x, k) => <mesh key={'o' + k} position={[x, dans(5, 0.88), -0.6 + k * 0.5]}><sphereGeometry args={[0.07, 14, 10]} /><meshStandardMaterial color={MYELINE} /></mesh>)}
        {[[0.8, 1, 0.3, 0.6], [-0.2, 3, 0.5, -0.8]].map(([x, c, f, z], k) => <mesh key={'m' + k} position={[x, dans(c, f), z]}><icosahedronGeometry args={[0.06, 0]} /><meshStandardMaterial color={VIOLET} /></mesh>)}
        {capillaires.map((c, i) => <mesh key={'c' + i}><tubeGeometry args={[c, 40, 0.01, 6, false]} /><meshStandardMaterial color="#B8433A" roughness={0.4} transparent opacity={0.55} /></mesh>)}

        {/* le signal */}
        {chemins.map((c, i) => <mesh key={'t' + i}><tubeGeometry args={[c, 40, i === etape ? 0.035 : 0.016, 8, false]} /><meshStandardMaterial color={CORAIL} emissive={CORAIL} emissiveIntensity={i === etape ? 0.8 : 0.1} transparent opacity={i === etape ? 0.95 : 0.35} /></mesh>)}
        <Lueur position={point} r={0.12} />

        <Etiquette position={[-1.4, yBlanc - 0.95, 0.25]} couleur="#B8431F">↑ du thalamus moteur</Etiquette>
        <Etiquette position={[1.1, yBlanc - 1.3, 0.25]} couleur="#B8431F">vers la moelle ↓</Etiquette>
        <Etiquette position={[W / 2 - 0.7, yBlanc - 0.25, D / 2 + 0.05]}>substance blanche</Etiquette>
        <Etiquette position={[0.05, dans(4, 0.5) + 0.25, D / 2 + 0.1]} fort>cellule de Betz · clique</Etiquette>
        {bandes.map((b, i) => (
          <Html key={'n' + i} position={[-W / 2 - 0.25, b.haut - b.ep / 2, D / 2]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <span style={{ fontFamily: "'Spline Sans Mono', monospace", fontSize: 13, fontWeight: i === couche ? 700 : 400, color: i === couche ? CORAIL : '#4A514E' }}>{['I', 'II', 'III', 'IV', 'V', 'VI'][i]}</span>
          </Html>
        ))}
      </group>
    </Stage3D>
  )
}

// ------------------------------------------------------------------ le neurone agrandi

const NOEUDS = [-1.0, -0.3, 0.4, 1.1, 1.8, 2.5]
const ABIMES = [2, 3]
const AX_DEBUT = -2.15, AX_FIN = 3.3

export function Neurone3D({ t, abime }: { t: number; abime: boolean }) {
  // l'influx saute d'un nœud à l'autre ; sur une portion démyélinisée il ralentit, puis s'éteint
  const periode = 3.2
  const u = (t % periode) / periode
  let x = AX_DEBUT, visible = true
  if (!abime) {
    const k = Math.floor(u * (NOEUDS.length + 1))
    x = k === 0 ? -1.95 : NOEUDS[Math.min(k - 1, NOEUDS.length - 1)]
  } else if (u < 0.3) { const k = Math.floor(u / 0.3 * 3); x = k === 0 ? -1.95 : NOEUDS[k - 1] }
  else if (u < 0.75) x = NOEUDS[1] + (NOEUDS[3] - NOEUDS[1]) * Math.min(1, (u - 0.3) / 0.45) * 0.7
  else visible = false

  const dendrites = useMemo(() => {
    const cs: { c: CatmullRomCurve3; r: number }[] = []
    const add = (pts: [number, number, number][], r: number) => cs.push({ c: new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), r })
    add([[-2.6, 0.3, 0], [-2.62, 1.2, 0.05], [-2.55, 2.2, 0]], 0.06)
    add([[-2.6, 1.0, 0], [-3.1, 1.6, 0.2], [-3.4, 2.1, 0.1]], 0.035)
    add([[-2.6, 1.5, 0], [-2.1, 2.0, -0.2], [-1.9, 2.4, -0.1]], 0.035)
    add([[-2.55, 2.2, 0], [-2.9, 2.6, 0.1]], 0.025)
    add([[-2.55, 2.2, 0], [-2.2, 2.65, 0.05]], 0.025)
    add([[-2.8, -0.15, 0], [-3.3, -0.5, 0.2], [-3.6, -0.4, 0.3]], 0.035)
    add([[-2.75, -0.2, -0.1], [-3.0, -0.8, -0.3], [-3.1, -1.1, -0.2]], 0.03)
    add([[-2.45, -0.2, 0.1], [-2.5, -0.7, 0.4], [-2.3, -1.0, 0.5]], 0.03)
    return cs
  }, [])
  const epines = useMemo(() => dendrites.flatMap(({ c }, i) => Array.from({ length: 8 }, (_, k) => {
    const p = c.getPointAt(0.25 + k * 0.09)
    const a = i * 1.7 + k * 2.3
    return p.add(new Vector3(Math.cos(a) * 0.07, Math.sin(a * 1.3) * 0.05, Math.sin(a) * 0.07))
  })), [dendrites])
  const prolongements = useMemo(() => [1, 2, 3].map((i) => {
    const xm = (NOEUDS[i - 1] + NOEUDS[i]) / 2
    return new CatmullRomCurve3([new Vector3(0.5, -1.35, 0.4), new Vector3((0.5 + xm) / 2, -0.8, 0.45), new Vector3(xm, -0.2, 0.1)])
  }), [])

  return (
    <Stage3D className="h-full w-full" shadows={false} margin={1.02} maxDistance={18}>
      <group>
        <Amorce />
        {/* corps cellulaire et dendrites hérissées d'épines */}
        <mesh position={[-2.6, 0.05, 0]} scale={[1, 1.35, 1]}><coneGeometry args={[0.32, 0.6, 24]} /><meshPhysicalMaterial color="#E07A55" roughness={0.45} sheen={0.5} /></mesh>
        <mesh position={[-2.6, -0.02, 0.18]}><sphereGeometry args={[0.12, 20, 14]} /><meshStandardMaterial color="#7A2E1A" /></mesh>
        {dendrites.map(({ c, r }, i) => <mesh key={i}><tubeGeometry args={[c, 24, r, 8, false]} /><meshPhysicalMaterial color="#E07A55" roughness={0.5} /></mesh>)}
        {epines.map((p, i) => <mesh key={'e' + i} position={p}><sphereGeometry args={[0.028, 8, 6]} /><meshStandardMaterial color="#E58C6A" /></mesh>)}
        {/* cône d'émergence et segment initial */}
        <mesh position={[-2.3, -0.1, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.12, 0.3, 16]} /><meshStandardMaterial color="#E07A55" /></mesh>
        <mesh position={[-1.95, -0.1, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.06, 0.45, 16]} /><meshStandardMaterial color="#F28A5C" emissive="#F28A5C" emissiveIntensity={0.25} /></mesh>
        {/* axone */}
        <mesh position={[(AX_DEBUT + AX_FIN) / 2, -0.1, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.045, 0.045, AX_FIN - AX_DEBUT, 14]} /><meshStandardMaterial color="#5B4A44" /></mesh>
        {/* manchons de myéline */}
        {[-1.7, ...NOEUDS].slice(0, -1).map((x0, i) => {
          const x1 = NOEUDS[i]
          const l = x1 - x0 - 0.12
          const manque = abime && ABIMES.includes(i)
          return (
            <mesh key={'m' + i} position={[(x0 + x1) / 2, -0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
              <capsuleGeometry args={[0.16, Math.max(0.05, l - 0.32), 8, 20]} />
              {manque
                ? <meshBasicMaterial color={MYELINE} wireframe transparent opacity={0.35} />
                : <meshPhysicalMaterial color="#F1D27A" roughness={0.3} clearcoat={0.5} />}
            </mesh>
          )
        })}
        {/* nœuds de Ranvier : bandes de canaux sodium */}
        {NOEUDS.map((x) => <mesh key={'n' + x} position={[x, -0.1, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.06, 0.02, 8, 20]} /><meshStandardMaterial color="#2F7FC1" /></mesh>)}
        {/* oligodendrocyte : un corps, plusieurs gaines */}
        <mesh position={[0.5, -1.4, 0.4]}><sphereGeometry args={[0.26, 24, 16]} /><meshPhysicalMaterial color={MYELINE} roughness={0.4} /></mesh>
        <mesh position={[0.5, -1.4, 0.62]}><sphereGeometry args={[0.09, 14, 10]} /><meshStandardMaterial color="#8C6A10" /></mesh>
        {prolongements.map((c, i) => <mesh key={'p' + i}><tubeGeometry args={[c, 20, 0.03, 6, false]} /><meshStandardMaterial color={MYELINE} transparent opacity={abime && ABIMES.includes(i + 1) ? 0.3 : 1} /></mesh>)}
        {/* boutons terminaux */}
        {[0.35, -0.1, -0.5].map((y, i) => <mesh key={'b' + i} position={[AX_FIN + 0.15, y, 0]}><sphereGeometry args={[0.09, 14, 10]} /><meshStandardMaterial color={MYELINE} /></mesh>)}
        {visible && <Lueur position={[x, -0.1, 0.05]} r={0.1} />}

        <Etiquette position={[-2.6, 2.85, 0]} fort>dendrites et épines : reçoivent</Etiquette>
        <Etiquette position={[-3.5, 0.15, 0]}>corps cellulaire</Etiquette>
        <Etiquette position={[-1.95, -0.5, 0]} couleur="#B8431F">segment initial : décide</Etiquette>
        <Etiquette position={[-0.65, 0.35, 0]}>gaine de myéline</Etiquette>
        <Etiquette position={[1.7, 0.3, 0]}>nœud de Ranvier</Etiquette>
        <Etiquette position={[0.5, -1.85, 0.4]} fort>oligodendrocyte</Etiquette>
      </group>
    </Stage3D>
  )
}

// ------------------------------------------------------------------ la synapse

function pseudo(i: number, k: number) { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }

const VESICULES: [number, number, number][] = [[-0.9, 1.3, -0.3], [-0.3, 1.6, -0.5], [0.5, 1.45, -0.4], [1.0, 1.0, -0.3], [-0.6, 0.75, -0.2], [0.7, 0.7, -0.15], [0.1, 1.1, -0.6]]

export function Synapse3D({ etape, p }: { etape: number; p: number }) {
  const caEntre = etape >= 1
  const fusion = etape > 2 || (etape === 2 && p > 0.5)
  const glu = etape >= 3
  const naEntre = etape >= 4
  const vy = etape === 2 ? 0.75 - 0.5 * Math.min(1, p * 2) : etape > 2 ? 0.25 : 0.75
  const vesicule = (pos: [number, number, number], k: string, r = 0.19) => (
    <group key={k} position={pos}>
      <mesh><sphereGeometry args={[r, 20, 14]} /><meshPhysicalMaterial color="#FBFAF7" transparent opacity={0.55} roughness={0.2} transmission={0.3} /></mesh>
      {[0, 1, 2, 3].map((j) => <mesh key={j} position={[(pseudo(j, 3) - 0.5) * r, (pseudo(j, 4) - 0.5) * r, (pseudo(j, 5) - 0.5) * r]}><sphereGeometry args={[0.035, 8, 6]} /><meshStandardMaterial color={CORAIL} /></mesh>)}
    </group>
  )
  return (
    <Stage3D className="h-full w-full" shadows={false} margin={1.05} maxDistance={14}>
      <group rotation={[0.12, -0.25, 0]}>
        <Amorce />
        {/* bouton présynaptique, ouvert vers nous */}
        <mesh position={[0, 1.25, 0]} scale={[1.8, 1.1, 1.2]}>
          <sphereGeometry args={[1, 40, 28, Math.PI, Math.PI]} />
          <meshPhysicalMaterial color="#F3C9B5" roughness={0.5} side={DoubleSide} sheen={0.4} />
        </mesh>
        {/* l'onde du potentiel d'action */}
        {etape === 0 && <mesh position={[0, 2.3 - p * 2.0, -0.2]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.6 + 0.9 * p, 0.04, 8, 40]} /><meshBasicMaterial color={CORAIL} transparent opacity={1 - p * 0.6} /></mesh>}
        {VESICULES.map((v, i) => vesicule(v, 'v' + i))}
        {!fusion && vesicule([0, vy, -0.1], 'f', 0.21)}
        {fusion && <mesh position={[0, 0.16, -0.1]} rotation={[Math.PI, 0, 0]}><sphereGeometry args={[0.22, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#FBFAF7" side={DoubleSide} transparent opacity={0.7} /></mesh>}
        {/* canaux calciques */}
        {[-0.8, 0.8].map((x) => <mesh key={x} position={[x, 0.2, -0.1]}><cylinderGeometry args={[0.07, 0.07, 0.16, 12]} /><meshStandardMaterial color={caEntre ? '#2F7FC1' : '#8FB0D9'} emissive="#2F7FC1" emissiveIntensity={caEntre ? 0.4 : 0} /></mesh>)}
        {caEntre && [0, 1, 2, 3, 4, 5].map((k) => {
          const f = etape === 1 ? p : 1
          return <mesh key={'ca' + k} position={[(k < 3 ? -0.8 : 0.8) + (k % 3 - 1) * 0.12, 0.05 + f * (0.45 + k * 0.06), -0.1 + (k % 2) * 0.1]}><sphereGeometry args={[0.045, 10, 8]} /><meshStandardMaterial color="#2F7FC1" /></mesh>
        })}
        {/* épine dendritique du neurone suivant */}
        <mesh position={[0, -0.75, 0]} scale={[1.5, 0.8, 1.1]}>
          <sphereGeometry args={[1, 40, 28, Math.PI, Math.PI]} />
          <meshPhysicalMaterial color="#F6E0D4" roughness={0.55} side={DoubleSide} />
        </mesh>
        <mesh position={[0, -1.9, -0.3]}><cylinderGeometry args={[0.28, 0.4, 0.9, 20, 1, true]} /><meshPhysicalMaterial color="#F6E0D4" side={DoubleSide} /></mesh>
        {/* récepteurs AMPA (verts) et NMDA (violets) */}
        {[-0.6, -0.3, 0, 0.3, 0.6].map((x, i) => (
          <mesh key={'r' + x} position={[x, 0.04, -0.15]}><boxGeometry args={[0.13, 0.1, 0.13]} />
            <meshStandardMaterial color={i % 2 ? VIOLET : naEntre ? '#3F8F3F' : VERT} emissive={VERT} emissiveIntensity={naEntre && i % 2 === 0 ? 0.5 : 0} /></mesh>
        ))}
        {/* glutamate dans la fente, puis recapté par l'astrocyte */}
        {glu && Array.from({ length: 16 }, (_, i) => {
          const f = etape === 3 ? p : 1
          const r = etape === 5 ? p : 0
          let x = (pseudo(i, 1) - 0.5) * 1.6 * f
          let y = 0.15 - 0.05 * f
          let z = -0.1 + (pseudo(i, 2) - 0.5) * 0.6 * f
          if (r > 0 && i % 2 === 0) { x += (2.1 - x) * r; y += (0.1 - y) * r; z += (0.2 - z) * r }
          return <mesh key={'g' + i} position={[x, y, z]}><sphereGeometry args={[0.04, 8, 6]} /><meshStandardMaterial color={CORAIL} emissive={CORAIL} emissiveIntensity={0.4} /></mesh>
        })}
        {naEntre && Array.from({ length: 6 }, (_, i) => {
          const f = etape === 4 ? p : 1
          return <mesh key={'na' + i} position={[-0.6 + i * 0.24, -0.05 - f * 0.6 - (i % 2) * 0.1, -0.15]}><sphereGeometry args={[0.045, 10, 8]} /><meshStandardMaterial color="#E2B23A" /></mesh>
        })}
        {/* prolongement d'astrocyte qui enveloppe la synapse */}
        <mesh position={[2.15, 0.15, -0.1]} scale={[0.35, 1.5, 0.6]}><sphereGeometry args={[1, 28, 20]} /><meshPhysicalMaterial color="#B9D3A9" roughness={0.5} transparent opacity={0.9} /></mesh>

        <Etiquette position={[-1.7, 2.1, 0]} fort>bouton présynaptique</Etiquette>
        <Etiquette position={[0, -2.5, 0]} fort>épine du neurone suivant</Etiquette>
        <Etiquette position={[2.2, 1.85, 0]}>astrocyte</Etiquette>
        <Etiquette position={[-2.0, 0.12, 0]}>fente ≈ 20 nm</Etiquette>
      </group>
    </Stage3D>
  )
}
