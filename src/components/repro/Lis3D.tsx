import { useMemo, type ReactNode } from 'react'
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, IcosahedronGeometry, LatheGeometry, TubeGeometry, Vector2, Vector3,
  type Material,
} from 'three'

/**
 * Les pièces du lis, la plante modèle de l'application, à un niveau de détail
 * homogène pour toutes les planches végétales : tépales recourbés, ponctués
 * et creusés d'une nervure, étamines à anthère versatile, pistil à ovaire
 * trilobé, style et stigmate à trois lobes, et la plante entière (bulbe à
 * écailles, tige, feuilles en lanières, fleur). Repère : la fleur s'ouvre vers
 * +y, son axe passe par l'origine.
 */

export const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const V = (x: number, y: number, z: number) => new Vector3(x, y, z)

/** Un point d'un tépale (ou d'une feuille) : u le long, de la base à la pointe ; v en travers, de -1 à 1. */
export function pointTepale(u: number, v: number, { L = 1, W = 0.3, courbe = 1.1, creux = 0.05 } = {}, out = new Vector3()) {
  // la nervure médiane se recourbe vers l'extérieur (+z) en montant
  const pas = 24
  let y = 0, z = 0
  for (let k = 0; k < pas; k++) {
    const uk = ((k + 0.5) / pas) * u
    const th = courbe * Math.pow(uk, 1.7)
    y += Math.cos(th) * (u / pas) * L
    z += Math.sin(th) * (u / pas) * L
  }
  const th = courbe * Math.pow(u, 1.7)
  const w = W * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02 + 0.02)), 0.75) * (1 - 0.2 * u)
  // la gouttière de la nervure, et les bords qui ondulent
  const prof = -creux * Math.pow(1 - Math.abs(v), 2) * Math.sin(Math.PI * Math.min(1, u * 1.2)) + 0.012 * Math.sin(u * 28) * Math.pow(Math.abs(v), 3)
  return out.set(v * w, y - Math.sin(th) * prof, z + Math.cos(th) * prof)
}

export interface FormeTepale { L?: number; W?: number; courbe?: number; creux?: number }

/** La surface d'un tépale, avec ses couleurs : base verdâtre, bande centrale teintée, bords clairs. */
export function tepaleGeo(forme: FormeTepale = {}, couleurs: { base?: string; centre?: string; bord?: string } = {}, nu = 30, nv = 12) {
  const base = new Color(couleurs.base ?? '#D7E3A0'), centre = new Color(couleurs.centre ?? '#E58AA8'), bord = new Color(couleurs.bord ?? '#FFF7F4')
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  const p = new Vector3(), c = new Color()
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = (j / nv) * 2 - 1
    pointTepale(u, v, forme, p)
    pos.push(p.x, p.y, p.z)
    c.copy(bord).lerp(centre, Math.pow(1 - Math.abs(v), 1.6) * lisse(0.05, 0.4, u) * (1 - 0.35 * lisse(0.7, 1, u)))
    c.lerp(base, 1 - lisse(0.02, 0.22, u))
    col.push(c.r, c.g, c.b)
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Un tube de rayon variable le long d'une courbe. */
export function tubeR(c: CatmullRomCurve3, r: (u: number) => number, seg = 48, rad = 10) {
  const g = new TubeGeometry(c, seg, 1, rad, false)
  const p = g.attributes.position as BufferAttribute
  const v = new Vector3(), centre = new Vector3()
  for (let i = 0; i <= seg; i++) {
    c.getPointAt(i / seg, centre)
    const k = r(i / seg)
    for (let j = 0; j <= rad; j++) {
      const n = i * (rad + 1) + j
      v.fromBufferAttribute(p, n).sub(centre).multiplyScalar(k).add(centre)
      p.setXYZ(n, v.x, v.y, v.z)
    }
  }
  g.computeVertexNormals()
  return g
}

/** Un grain de pollen de lis : ellipsoïde à un sillon, exine en réseau (des alvéoles en relief). */
export function grainGeo(detail = 4) {
  const g = new IcosahedronGeometry(1, detail)
  const p = g.attributes.position as BufferAttribute
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    const reseau = Math.abs(Math.sin(v.x * 11) * Math.sin(v.y * 11) * Math.sin(v.z * 11))
    const sillon = Math.exp(-Math.pow(v.z / 0.12, 2)) * (v.x > 0 ? 1 : 0)
    v.multiplyScalar(1 + 0.06 * Math.pow(reseau, 0.35) - 0.12 * sillon)
    p.setXYZ(i, v.x * 1.35, v.y, v.z * 0.95)
  }
  g.computeVertexNormals()
  return g
}

/* ---------------------------------------------------------------- les pièces de la fleur */

/** Une étamine : filet qui s'écarte, anthère versatile accrochée en son milieu, pollen orangé. */
export function Etamine({ hauteur = 1, ecart = 0.35, poudre = true }: { hauteur?: number; ecart?: number; poudre?: boolean }) {
  const filet = useMemo(() => tubeR(new CatmullRomCurve3([V(0, 0.05, 0.05), V(0, 0.45 * hauteur, 0.08 + ecart * 0.3), V(0, 0.85 * hauteur, ecart * 0.85), V(0, hauteur, ecart)]), (u) => 0.016 - 0.006 * u, 32, 8), [hauteur, ecart])
  return (
    <group>
      <mesh geometry={filet}><meshPhysicalMaterial color="#E9EBC8" roughness={0.45} clearcoat={0.3} /></mesh>
      <group position={[0, hauteur + 0.015, ecart]} rotation={[0, 0, Math.PI / 2]}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 0, s * 0.022]} scale={[0.038, 0.14, 0.032]}><sphereGeometry args={[1, 18, 12]} /><meshPhysicalMaterial color="#B8562B" roughness={0.75} sheen={0.6} sheenColor="#E59A57" /></mesh>
        ))}
        {poudre && Array.from({ length: 14 }, (_, i) => (
          <mesh key={i} position={[(hasard(i) - 0.5) * 0.07, (hasard(i, 1) - 0.5) * 0.3, (hasard(i, 2) > 0.5 ? 1 : -1) * 0.06]} scale={0.012}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color="#D9772F" /></mesh>
        ))}
      </group>
    </group>
  )
}

/** Le pistil vu de l'extérieur : ovaire trilobé côtelé, style, stigmate à trois lobes brillants. */
export function PistilLis({ hauteur = 1.15, ovaire = 1, couleurOvaire = '#8DB85E' }: { hauteur?: number; ovaire?: number; couleurOvaire?: string }) {
  const style = useMemo(() => tubeR(new CatmullRomCurve3([V(0, 0.36, 0), V(0.01, 0.7, 0.02), V(0.03, hauteur - 0.05, 0.05), V(0.035, hauteur, 0.055)]), (u) => 0.026 + 0.008 * u, 36, 10), [hauteur])
  return (
    <group>
      <group scale={ovaire}>
        {[0, 1, 2].map((k) => {
          const a = (k / 3) * Math.PI * 2
          return <mesh key={k} position={[Math.sin(a) * 0.045, 0.19, Math.cos(a) * 0.045]} scale={[0.07, 0.2, 0.07]}><sphereGeometry args={[1, 22, 16]} /><meshPhysicalMaterial color={couleurOvaire} roughness={0.5} clearcoat={0.3} /></mesh>
        })}
      </group>
      <mesh geometry={style}><meshPhysicalMaterial color="#D6E2A8" roughness={0.45} clearcoat={0.3} /></mesh>
      <group position={[0.035, hauteur + 0.01, 0.055]}>
        {[0, 1, 2].map((k) => {
          const a = (k / 3) * Math.PI * 2
          return <mesh key={k} position={[Math.sin(a) * 0.03, 0.01, Math.cos(a) * 0.03]} scale={[0.04, 0.03, 0.04]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#B9A86F" roughness={0.2} clearcoat={1} /></mesh>
        })}
      </group>
    </group>
  )
}

/** Les six tépales (trois externes plus étroits, trois internes plus larges) et leurs ponctuations. */
export function Tepales({ ouverture = 0.55, materiau, ponctuations = true }: { ouverture?: number; materiau?: Material; ponctuations?: boolean }) {
  const geoExt = useMemo(() => tepaleGeo({ L: 1.05, W: 0.24, courbe: 1.5 }), [])
  const geoInt = useMemo(() => tepaleGeo({ L: 1.0, W: 0.32, courbe: 1.35 }), [])
  const points = useMemo(() => Array.from({ length: 16 }, (_, i) => {
    const u = 0.22 + 0.38 * hasard(i, 3), v = (hasard(i, 4) - 0.5) * 0.9
    return { u, v, r: 0.012 + 0.01 * hasard(i, 5) }
  }), [])
  return (
    <group>
      {Array.from({ length: 6 }, (_, i) => {
        const interne = i % 2 === 1
        const forme = interne ? { L: 1.0, W: 0.32, courbe: 1.35 } : { L: 1.05, W: 0.24, courbe: 1.5 }
        return (
          <group key={i} rotation={[0, (i / 6) * Math.PI * 2, 0]}>
            <group position={[0, 0.02, 0.04]} rotation={[ouverture + (interne ? 0 : 0.08), 0, 0]}>
              <mesh geometry={interne ? geoInt : geoExt} material={materiau}>
                {!materiau && <meshPhysicalMaterial vertexColors roughness={0.5} sheen={0.7} sheenColor="#FFFFFF" side={DoubleSide} />}
              </mesh>
              {ponctuations && points.map((p, k) => {
                const q = pointTepale(p.u, p.v, forme)
                return <mesh key={k} position={[q.x, q.y, q.z - 0.008]} scale={[p.r, p.r, p.r * 0.5]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#9C2457" roughness={0.4} /></mesh>
              })}
            </group>
          </group>
        )
      })}
    </group>
  )
}

/** La fleur entière : tépales, six étamines, pistil. */
export function FleurLis({ materiau, ouverture = 0.55, enfants }: { materiau?: Material; ouverture?: number; enfants?: ReactNode }) {
  return (
    <group>
      <Tepales ouverture={ouverture} materiau={materiau} ponctuations={!materiau} />
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} rotation={[0, (i / 6) * Math.PI * 2 + 0.52, 0]}><Etamine hauteur={0.95 + 0.05 * (i % 2)} ecart={0.36} /></group>
      ))}
      <PistilLis />
      {enfants}
    </group>
  )
}

/** Un lis entier, petit : bulbe à écailles, tige, feuilles en lanières, une fleur penchée. */
export function PlanteLis({ materiau }: { materiau?: Material }) {
  const feuille = useMemo(() => tepaleGeo({ L: 0.42, W: 0.06, courbe: 1.2, creux: 0.015 }, { base: '#5E8A3A', centre: '#4F7F33', bord: '#79A852' }, 16, 6), [])
  return (
    <group>
      {/* le bulbe : des écailles charnues serrées */}
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2, r = i < 5 ? 0.06 : 0.1
        return <mesh key={i} position={[Math.sin(a) * r, -0.02 + (i < 5 ? 0.03 : 0), Math.cos(a) * r]} rotation={[Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4]} scale={[0.07, 0.12, 0.05]}><sphereGeometry args={[1, 14, 10]} /><meshPhysicalMaterial color="#EEDFC2" roughness={0.55} sheen={0.5} sheenColor="#FFF6E5" /></mesh>
      })}
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.02, 0.026, 1.0, 10]} /><meshPhysicalMaterial color="#5E8A3A" roughness={0.5} /></mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i} position={[0, 0.2 + i * 0.08, 0]} rotation={[0, i * 2.4, 0]}>
          <mesh geometry={feuille} rotation={[0.9, 0, 0]}><meshPhysicalMaterial vertexColors roughness={0.5} side={DoubleSide} /></mesh>
        </group>
      ))}
      {/* la fleur, tournée vers nous */}
      <group position={[0, 1.0, 0.02]} rotation={[0.75, 0, 0]}>
        <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.014, 0.018, 0.08, 8]} /><meshPhysicalMaterial color="#5E8A3A" /></mesh>
        <group position={[0, 0.06, 0]} scale={0.5}>
          <FleurLis materiau={materiau} />
        </group>
      </group>
    </group>
  )
}

/* ---------------------------------------------------------------- l'ovule en coupe */

export type Profil = [number, number][]
/** Interpolation d'un profil [rayon, y] à une hauteur donnée. */
const rayonA = (p: Profil, y: number) => {
  if (y <= p[0][1]) return p[0][0]
  for (let i = 1; i < p.length; i++) if (y <= p[i][1]) { const [r0, y0] = p[i - 1], [r1, y1] = p[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0) }
  return p[p.length - 1][0]
}
/** La face coupée d'une enveloppe (entre deux profils), côté x > 0 ; on la retourne en miroir pour x < 0. */
function faceCoupee(ext: Profil, int: Profil, n = 48) {
  const y0 = Math.max(ext[0][1], int[0][1]), y1 = Math.min(ext[ext.length - 1][1], int[int.length - 1][1])
  const pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= n; i++) {
    const y = y0 + (y1 - y0) * (i / n)
    pos.push(rayonA(int, y), y, 0, rayonA(ext, y), y, 0)
  }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}
/** Une enveloppe en coupe : la moitié arrière en volume (tour), et la tranche colorée de chaque côté. */
export function Enveloppe({ ext, int, couleur, tranche }: { ext: Profil; int: Profil; couleur: string; tranche: string }) {
  const { coque, face } = useMemo(() => {
    const pts: Vector2[] = ext.map(([r, y]) => new Vector2(Math.max(0.0005, r), y))
    return { coque: new LatheGeometry(pts, 40, Math.PI / 2, Math.PI), face: faceCoupee(ext, int) }
  }, [ext, int])
  return (
    <group>
      <mesh geometry={coque}><meshPhysicalMaterial color={couleur} roughness={0.6} sheen={0.4} sheenColor="#FFFFFF" side={DoubleSide} /></mesh>
      {[1, -1].map((s) => <mesh key={s} geometry={face} scale={[s, 1, 1]} position={[0, 0, 0.002]}><meshPhysicalMaterial color={tranche} roughness={0.7} side={DoubleSide} /></mesh>)}
    </group>
  )
}

export const PROFILS_OVULE = {
  teguExt: { ext: [[0.2, -1.32], [0.52, -1.05], [0.8, -0.45], [0.86, 0.25], [0.72, 0.85], [0.42, 1.2], [0.001, 1.32]] as Profil, int: [[0.13, -1.32], [0.42, -1.02], [0.69, -0.45], [0.75, 0.25], [0.62, 0.8], [0.36, 1.1], [0.001, 1.2]] as Profil },
  teguInt: { ext: [[0.11, -1.22], [0.38, -0.98], [0.64, -0.45], [0.7, 0.25], [0.58, 0.78], [0.32, 1.06], [0.001, 1.15]] as Profil, int: [[0.06, -1.22], [0.3, -0.96], [0.56, -0.45], [0.62, 0.25], [0.5, 0.74], [0.27, 1.0], [0.001, 1.08]] as Profil },
  nucelle: { ext: [[0.001, -1.0], [0.3, -0.9], [0.54, -0.4], [0.6, 0.25], [0.48, 0.72], [0.25, 0.98], [0.001, 1.05]] as Profil, int: [[0.001, -0.84], [0.17, -0.8], [0.29, -0.45], [0.32, 0.25], [0.27, 0.7], [0.14, 0.86], [0.001, 0.9]] as Profil },
}

/**
 * Un ovule anatrope de lis, coupé en long : funicule, deux téguments qui
 * laissent le micropyle (en bas), nucelle, et au centre la cavité où se forme
 * le sac embryonnaire (de y ≈ -0,84 au micropyle à 0,9 à la chalaze).
 */
export function OvuleCoupe({ sac = true }: { sac?: boolean }) {
  const funicule = useMemo(() => tubeR(new CatmullRomCurve3([V(0.32, -1.25, -0.1), V(0.75, -1.45, -0.2), V(1.15, -1.2, -0.25), V(1.35, -0.6, -0.3)]), (u) => 0.12 + 0.03 * u, 32, 12), [])
  const raphe = useMemo(() => tubeR(new CatmullRomCurve3([V(0.8, -1.0, -0.35), V(0.92, -0.2, -0.38), V(0.82, 0.6, -0.35), V(0.45, 1.15, -0.3)]), () => 0.05, 32, 8), [])
  const P = PROFILS_OVULE
  return (
    <group>
      <mesh geometry={funicule}><meshPhysicalMaterial color="#A9C97A" roughness={0.55} /></mesh>
      <mesh geometry={raphe}><meshPhysicalMaterial color="#9DBE6C" roughness={0.55} /></mesh>
      <Enveloppe {...P.teguExt} couleur="#B9D38D" tranche="#CFE2A9" />
      <Enveloppe {...P.teguInt} couleur="#D7E6B4" tranche="#E4EECB" />
      <Enveloppe {...P.nucelle} couleur="#EFE3C8" tranche="#F5EBD5" />
      {sac && (
        <mesh scale={[0.3, 0.87, 0.3]} position={[0, 0.03, -0.02]}>
          <sphereGeometry args={[1, 32, 24, Math.PI / 2, Math.PI]} />
          <meshPhysicalMaterial color="#FBF5E8" roughness={0.3} clearcoat={0.6} side={DoubleSide} />
        </mesh>
      )}
    </group>
  )
}
