import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { Edges, Html } from '@react-three/drei'
import { CatmullRomCurve3, DoubleSide, Vector3 } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { NeuroneRealiste } from '@/components/NeuroneRealiste'

/**
 * Le cortex moteur : le bloc et ses six couches, piloté par l'horloge de la page.
 * Le neurone agrandi et la synapse sont dans Synapse3D.tsx.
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
