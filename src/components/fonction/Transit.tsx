import { useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group, Mesh, MeshStandardMaterial } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'

/**
 * Le transit (planche R2 « Intestin-transit ») : en haut, un segment d'intestin
 * en 3D — péristaltisme (contracté derrière le bol, relâché devant) puis
 * segmentation (anneaux qui brassent sur place) ; en bas, la paroi en coupe,
 * qui bouge avec lui : muscle circulaire, muscle longitudinal, plexus nerveux,
 * cellules de Cajal qui battent la mesure.
 * Huizinga & Lammers 2009 (doi:10.1152/ajpgi.90380.2008).
 */

const N = 46, X0 = -6, X1 = 6
const ANNEAUX = Array.from({ length: N }, (_, i) => X0 + (i + 0.5) * (X1 - X0) / N)
const R = 0.85

/** Le rayon du tube à l'abscisse x, selon le mouvement. */
function rayon(x: number, etape: number, t: number) {
  if (etape === 2) {
    // segmentation : deux familles d'anneaux qui se contractent tour à tour
    const phase = Math.floor(t / 1.1) % 2
    const k = ((x - X0) / 1.5 + phase * 0.5) % 1
    return R * (1 - 0.42 * Math.exp(-((k - 0.5) ** 2) / 0.008))
  }
  const w = X0 - 1 + ((t * 0.32) % 1) * (X1 - X0 + 2) // la vague
  const contraction = 0.48 * Math.exp(-((x - w) ** 2) / 0.12)
  const relache = x > w + 0.3 && x < w + 1.9 ? 0.1 : 0
  return R * (1 - contraction + relache)
}
export function vague(t: number) { return X0 - 1 + ((t * 0.32) % 1) * (X1 - X0 + 2) }

export function Tube({ etape, t }: { etape: number; t: number }) {
  const anneaux = useRef<(Mesh | null)[]>([])
  const bol = useRef<Group>(null)
  useFrame(() => {
    anneaux.current.forEach((m, i) => {
      if (!m) return
      const r = rayon(ANNEAUX[i], etape, t) / R
      m.scale.set(r, 1, r)
      const mat = m.material as MeshStandardMaterial
      mat.emissiveIntensity = Math.max(0, (1 - r) * 1.8)
    })
    if (bol.current) {
      const w = vague(t)
      bol.current.position.x = etape === 2 ? 0 : Math.min(X1, w + 0.75)
    }
  })
  const pas = (X1 - X0) / N
  return (
    <group>
      <Amorce />
      {ANNEAUX.map((x, i) => (
        <mesh key={i} ref={(m) => { anneaux.current[i] = m }} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[R, R, pas * 1.02, 32, 1, true]} />
          <meshPhysicalMaterial color="#E9A99A" emissive="#C0392B" emissiveIntensity={0} roughness={0.45} sheen={0.5} sheenColor="#FFE1D6" transparent opacity={0.62} depthWrite={false} side={2} />
        </mesh>
      ))}
      {/* le contenu : un bol qui avance, ou des morceaux brassés sur place */}
      <group ref={bol}>
        {etape === 2
          ? Array.from({ length: 7 }, (_, k) => <mesh key={k} position={[-4.5 + k * 1.5 + 0.2 * Math.sin(t * 3 + k), 0.12 * Math.sin(t * 4 + k * 2), 0.1 * Math.cos(t * 3 + k)]}><sphereGeometry args={[0.32, 18, 12]} /><meshStandardMaterial color="#C9A227" roughness={0.6} /></mesh>)
          : <mesh scale={[1.25, 0.82, 0.82]}><sphereGeometry args={[0.6, 24, 16]} /><meshStandardMaterial color="#C9A227" roughness={0.6} /></mesh>}
      </group>
      {etape !== 2 && <Etiquette position={[vague(t) - 0.2, 1.35, 0]} couleur="#B8431F" fort>contracté derrière</Etiquette>}
      {etape !== 2 && <Etiquette position={[Math.min(X1, vague(t) + 1.6), -1.3, 0]}>relâché devant : il avance</Etiquette>}
      {etape === 2 && <Etiquette position={[0, 1.4, 0]} couleur="#B8431F" fort>des anneaux se serrent tour à tour : on brasse sur place</Etiquette>}
    </group>
  )
}

/** La paroi en coupe, de la lumière (en haut) au dehors (en bas). */
export function Paroi({ etape, t }: { etape: number; t: number }) {
  const w = vague(t)
  const xw = ((w - X0) / (X1 - X0)) * 800 // la vague, reportée sur la coupe
  const serre = (x: number) => etape === 2 ? 0.5 + 0.5 * Math.sin(t * 2.85 + x / 60) : Math.exp(-((x - xw) ** 2) / 1600)
  const cajal = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 0.2 * 3) // ondes lentes, environ 10 à 12 par minute dans le duodénum ; accélérées ici
  const met = (k: number) => (etape === 3 && (k === 2 || k === 4)) || (etape === 4 && k === 3)
  const couche = (y: number, h: number, couleur: string, k: number, children?: ReactNode) => (
    <g>
      <rect x="0" y={y} width="800" height={h} fill={couleur} stroke={met(k) ? '#D4542A' : 'none'} strokeWidth="2.5" />
      {children}
    </g>
  )
  return (
    <svg viewBox="0 0 800 300" className="h-full w-full" role="img" aria-label="La paroi de l’intestin en coupe : muqueuse et villosités, sous-muqueuse, muscle circulaire, plexus et cellules de Cajal, muscle longitudinal.">
      {/* muqueuse et villosités */}
      {couche(40, 46, '#F2CFC2', 0, Array.from({ length: 20 }, (_, i) => <path key={i} d={`M${i * 40 + 6} 40 C${i * 40 + 6} 6 ${i * 40 + 34} 6 ${i * 40 + 34} 40`} fill="#F2CFC2" stroke="#C99A88" />))}
      {couche(86, 34, '#F7E9DF', 1)}
      {/* muscle circulaire : des fibres vues en coupe, serrées là où passe la vague */}
      {couche(120, 66, '#E7A99A', 2, Array.from({ length: 32 }, (_, i) => {
        const x = 12 + i * 25, k = serre(x)
        return <ellipse key={i} cx={x} cy={153} rx={9 - 3 * k} ry={22 + 6 * k} fill={k > 0.5 ? '#C0392B' : '#D98A7A'} opacity={0.75} />
      }))}
      {/* entre les deux muscles : le plexus myentérique et les cellules de Cajal */}
      {couche(186, 22, '#F6EEDC', 3, <>
        {Array.from({ length: 8 }, (_, i) => <g key={i}><circle cx={50 + i * 100} cy={197} r={7} fill="#E2B23A" stroke="#8C6A10" />{i < 7 && <line x1={57 + i * 100} y1={197} x2={143 + i * 100} y2={197} stroke="#8C6A10" strokeWidth="1.5" />}</g>)}
        {Array.from({ length: 7 }, (_, i) => <g key={'c' + i} opacity={0.45 + 0.55 * cajal}><circle cx={100 + i * 100} cy={197} r={4} fill="#4E9A4E" />{[0, 1, 2, 3].map((k) => <line key={k} x1={100 + i * 100} y1={197} x2={100 + i * 100 + 9 * Math.cos(k * 1.57 + 0.6)} y2={197 + 7 * Math.sin(k * 1.57 + 0.6)} stroke="#4E9A4E" strokeWidth="1.5" />)}</g>)}
      </>)}
      {/* muscle longitudinal : des fibres allongées, qui raccourcissent */}
      {couche(208, 34, '#E7A99A', 4, Array.from({ length: 14 }, (_, i) => <rect key={i} x={6 + i * 57} y={216} width={50 - 6 * serre(30 + i * 57)} height={18} rx={9} fill="#D98A7A" opacity={0.8} />))}
      {couche(242, 12, '#EFE3D4', 5)}
      <g fontSize="12.5" fill="#151A1A">
        <text x="8" y="22" fontWeight="700">lumière : le contenu</text>
        <text x="8" y="104">sous-muqueuse</text>
        <text x="8" y="140" fontWeight={met(2) ? 700 : 400}>muscle circulaire : rétrécit le tube</text>
        <text x="8" y="276" fontWeight={met(4) ? 700 : 400}>muscle longitudinal : raccourcit · séreuse</text>
        <text x="560" y="276" fill="#4E7A3A" fontWeight={met(3) ? 700 : 400}>vert : cellules de Cajal, le métronome</text>
        <text x="560" y="292" fill="#8C6A10" fontWeight={met(3) ? 700 : 400}>jaune : plexus nerveux, il décide</text>
      </g>
    </svg>
  )
}

export function Transit({ etape, t, paroi }: { etape: number; t: number; paroi: (n: ReactNode) => ReactNode }) {
  return (
    <div className="flex h-full w-full flex-col gap-2">
      <div className="relative min-h-[220px] flex-[1.15] rounded-[3px]">
        <Stage3D className="h-full w-full" shadows={false} fit={false} camera={[0, 1.7, 7.6]} maxDistance={20}>
          <group position={[0, -0.2, 0]}><Tube etape={etape} t={t} /></group>
        </Stage3D>
        <span className="pointer-events-none absolute left-2 top-2 rounded-[2px] bg-[rgba(251,250,247,0.9)] px-2 py-1 text-[12.5px] font-semibold text-ink">1 · Le fait : faire avancer et mélanger</span>
        <span className="pointer-events-none absolute bottom-1 left-2 font-mono text-[11px] text-ink-muted">3D · un segment d’intestin grêle ; en rouge, le muscle qui se contracte</span>
      </div>
      <div className="relative min-h-[180px] flex-1 rounded-[3px] border border-hairline bg-canvas">
        <span className="pointer-events-none absolute right-2 top-2 z-10 rounded-[2px] bg-[rgba(251,250,247,0.9)] px-2 py-1 text-[12.5px] font-semibold text-ink">2 · Qui le fait : la paroi, en coupe</span>
        {paroi(<Paroi etape={etape} t={t} />)}
      </div>
    </div>
  )
}
