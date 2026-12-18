import { useMemo } from 'react'
import { CatmullRomCurve3, Vector3 } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'

/**
 * La vie d'une bactérie (audit R3 : « une bactérie en grand, brillante ») :
 * division binaire, conjugaison, biofilm, sporulation, en 3D.
 * Proportions d'un bacille comme B. subtilis : ≈ 1 µm de large, 2 à 4 µm de long
 * (1 unité de la scène ≈ 1 µm).
 */

const PAROI = '#E9D9AE'
const CORAIL = '#D4542A'
const lisse = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

/** Un bacille : une gélule brillante, son chromosome replié à l'intérieur. */
function Bacille({ pos, long = 2.4, angle = 0, opacite = 0.9, teinte = PAROI }: { pos: [number, number, number]; long?: number; angle?: number; opacite?: number; teinte?: string }) {
  const adn = useMemo(() => new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new Vector3(-long * 0.32 + (i / 8) * long * 0.64, Math.sin(i * 1.7) * 0.16, Math.cos(i * 2.3) * 0.16))), [long])
  return (
    <group position={pos} rotation={[0, angle, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.5, Math.max(0.01, long - 1), 12, 28]} />
        <meshPhysicalMaterial color={teinte} roughness={0.28} clearcoat={0.9} clearcoatRoughness={0.18} sheen={0.4} sheenColor="#FFF4D8" transparent opacity={opacite} depthWrite={false} />
      </mesh>
      <mesh><tubeGeometry args={[adn, 60, 0.045, 8, false]} /><meshStandardMaterial color="#7B5EA7" /></mesh>
    </group>
  )
}

function Plasmide({ pos, r = 0.16 }: { pos: [number, number, number]; r?: number }) {
  return <mesh position={pos} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r, 0.035, 10, 28]} /><meshStandardMaterial color={CORAIL} emissive={CORAIL} emissiveIntensity={0.3} /></mesh>
}

function Division({ p }: { p: number }) {
  const allonge = lisse(0, 0.45, p)
  const serre = lisse(0.35, 0.75, p)
  const ecart = lisse(0.75, 1, p)
  const L = 2.2 + 1.6 * allonge
  if (serre < 0.98) {
    return (
      <group>
        <Bacille pos={[0, 0, 0]} long={L} />
        <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.52 * (1 - 0.92 * serre), 0.06, 10, 40]} /><meshStandardMaterial color={CORAIL} emissive={CORAIL} emissiveIntensity={0.4} /></mesh>
        <Etiquette position={[0, 0.95, 0]} couleur="#B8431F" fort>anneau FtsZ</Etiquette>
      </group>
    )
  }
  return (
    <group>
      <Bacille pos={[-L / 4 - 0.1 - ecart * 0.5, 0, 0]} long={L / 2} />
      <Bacille pos={[L / 4 + 0.1 + ecart * 0.5, 0, 0]} long={L / 2} />
      <Etiquette position={[0, 0.95, 0]} fort>deux clones</Etiquette>
    </group>
  )
}

function Conjugaison({ p }: { p: number }) {
  const pilus = useMemo(() => new CatmullRomCurve3([new Vector3(0.6, 0.2, 0), new Vector3(1.2, 0.55, 0.1), new Vector3(1.9, 0.35, 0)]), [])
  const f = lisse(0.2, 0.85, p)
  const q = pilus.getPointAt(f)
  return (
    <group>
      <Bacille pos={[-0.7, 0, 0]} long={2.6} />
      <Bacille pos={[3.0, -0.1, 0.2]} long={2.4} angle={-0.25} teinte="#E5D4B8" />
      <mesh><tubeGeometry args={[pilus, 30, 0.05, 8, false]} /><meshStandardMaterial color="#8C6A10" /></mesh>
      <Plasmide pos={[-0.9, 0.05, 0.2]} />
      {p > 0.15 && <Plasmide pos={[q.x, q.y, q.z]} r={0.12} />}
      <Etiquette position={[1.2, 1.0, 0]} couleur="#B8431F" fort>pilus : le plasmide passe</Etiquette>
      <Etiquette position={[-0.7, -0.9, 0]}>donneuse</Etiquette>
      <Etiquette position={[3.0, -1.0, 0]}>receveuse</Etiquette>
    </group>
  )
}

const BIOFILM: [number, number, number, number][] = [[-2.4, -0.4, 0.3, 2.2], [-1.2, 0.5, -0.8, 2.6], [0, -0.6, 1.2, 2.3], [1.3, 0.6, 0.2, 2.4], [2.5, -0.3, -0.6, 2.2], [-0.4, 1.2, 0.9, 2.1], [0.9, -1.4, -0.4, 2.5], [-1.9, -1.5, 1.4, 2.0], [2.0, 1.4, 1.1, 2.3]]
function Biofilm({ p }: { p: number }) {
  const m = lisse(0.1, 0.9, p)
  return (
    <group position={[0, -0.6, 0]}>
      <mesh position={[0, -0.55, 0]}><boxGeometry args={[8, 0.1, 5]} /><meshStandardMaterial color="#C8C3B8" /></mesh>
      {BIOFILM.map(([x, z, a, l], i) => <Bacille key={i} pos={[x, 0, z]} long={l} angle={a} />)}
      {BIOFILM.slice(0, 6).map(([x, z, a, l], i) => <Bacille key={'h' + i} pos={[x * 0.8 + 0.3, 1.0, z * 0.8]} long={l * 0.9} angle={a + 1} opacite={0.55 + 0.3 * m} />)}
      <mesh position={[0, 0.3, 0]} scale={[3.6, 1.1 * m + 0.05, 2.4]}><sphereGeometry args={[1, 40, 24]} /><meshPhysicalMaterial color="#E7B86A" transparent opacity={0.28} roughness={0.4} depthWrite={false} /></mesh>
      <Etiquette position={[0, 1.9, 0]} couleur="#B8431F" fort>matrice : sucres, protéines, ADN</Etiquette>
      <Etiquette position={[3.2, -0.5, 2.2]}>surface</Etiquette>
    </group>
  )
}

function Sporulation({ p }: { p: number }) {
  const s = lisse(0.1, 0.75, p)
  const libre = lisse(0.8, 1, p)
  return (
    <group>
      <Bacille pos={[0, 0, 0]} long={3.0} opacite={0.82 * (1 - libre * 0.85)} />
      <mesh position={[0.85, 0, 0]} scale={[0.55 * s + 0.01, 0.38 * s + 0.01, 0.38 * s + 0.01]}>
        <sphereGeometry args={[1, 32, 20]} />
        <meshPhysicalMaterial color="#B8892A" roughness={0.3} clearcoat={1} />
      </mesh>
      <Etiquette position={[0.85, 0.95, 0]} couleur="#B8431F" fort>{libre > 0.5 ? 'spore libérée' : 'la spore se forme'}</Etiquette>
      <Etiquette position={[-1.0, -0.9, 0]}>cellule mère</Etiquette>
    </group>
  )
}

export function Bacterie3D({ etape, p }: { etape: number; p: number }) {
  return (
    <div className="relative h-full w-full">
      <Stage3D className="h-full w-full" shadows={false} fit={false} maxDistance={20}>
        <Amorce />
        <group position={[etape === 1 ? -2.0 : 0, etape === 2 ? 0.4 : 0.2, 0]} scale={etape === 2 ? 1.25 : 1.9}>
          {etape === 0 && <Division p={p} />}
          {etape === 1 && <Conjugaison p={p} />}
          {etape === 2 && <Biofilm p={p} />}
          {etape === 3 && <Sporulation p={p} />}
        </group>
      </Stage3D>
      <span className="pointer-events-none absolute bottom-2 left-2 font-mono text-[11px] text-ink-muted">3D · ≈ 1 µm de large ; tourne la bactérie</span>
    </div>
  )
}
