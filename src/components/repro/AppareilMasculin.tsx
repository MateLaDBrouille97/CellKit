import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BackSide, CatmullRomCurve3, Color, DoubleSide, IcosahedronGeometry, Object3D, TubeGeometry, Vector3,
  type BufferAttribute, type Group, type InstancedMesh,
} from 'three'
import { Etiquette } from '@/components/cortex/Cortex3D'

/**
 * L'appareil génital masculin, vu de face, au même niveau de détail que
 * l'appareil féminin de la planche du cycle (Cycle3D) : testicule droit ouvert
 * sur ses lobules et ses tubes séminifères, testicule gauche entier, épididymes,
 * cordons spermatiques (déférent, plexus veineux, artère), vésicules séminales,
 * prostate en coupe (zone de transition autour de l'urètre, zone périphérique
 * en arrière et sur les côtés), vessie ouverte, urètre et verge translucides.
 * Les spermatozoïdes cheminent de l'épididyme à l'urètre. Les pathologies
 * passent leurs réglages et posent leurs lésions dans `enfants`, même repère.
 */

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const V = (x: number, y: number, z: number) => new Vector3(x, y, z)

/** Un tube dont le rayon varie le long de la courbe (r(u), u de 0 à 1). */
export function tubeR(c: CatmullRomCurve3, r: (u: number) => number, seg = 80, rad = 12) {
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

/** Une boule irrégulière (masse, nodule). */
export function bosselee(graine: number, force = 0.12) {
  const g = new IcosahedronGeometry(1, 4)
  const p = g.attributes.position as BufferAttribute
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    v.multiplyScalar(1 + force * Math.sin(v.x * 4 + graine) * Math.sin(v.y * 5 + 2 * graine) * Math.sin(v.z * 3 + graine))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

/** Centres des testicules : à droite de l'écran, celui qu'on a ouvert. */
export const TESTICULE: Record<'ouvert' | 'entier', [number, number, number]> = { ouvert: [1.0, -2.75, 0.15], entier: [-1.0, -2.75, 0.15] }
export const RAYON_TESTICULE: [number, number, number] = [0.46, 0.62, 0.42]
export const PROSTATE: [number, number, number] = [0, 0.42, -0.05]
export const RAYON_PROSTATE: [number, number, number] = [0.66, 0.52, 0.5]

export interface ReglagesMasculin {
  /** Échelle des testicules (petits testicules du Klinefelter). */
  testicules?: number
  /** 0 à 1 : tubes séminifères fibrosés, hyalinisés (gris). */
  fibrose?: number
  /** 0 à 1 : amas de cellules de Leydig entre les tubes. */
  leydig?: number
  /** 0 à 1 : débit de spermatozoïdes dans les voies (0 = aucun). */
  flux?: number
  /** Échelle du seul testicule ouvert (une tumeur qui le fait grossir). */
  ouvert?: number
}

export function AppareilMasculin({ testicules = 1, ouvert = 1, fibrose = 0, leydig = 0, flux = 1, noms = false, enfants }: ReglagesMasculin & { noms?: boolean; enfants?: ReactNode }) {
  const [cx, cy, cz] = TESTICULE.ouvert
  const [rx, ry, rz] = RAYON_TESTICULE

  /* ------------------------------------------------ les voies, de chaque côté */
  const t = Math.round(testicules * 20) / 20, o1 = Math.round(ouvert * 20) / 20
  const voies = useMemo(() => [1, -1].map((sx) => {
    const C = V(sx * 1.0, -2.75, 0.15)
    const f = sx > 0 ? t * o1 : t
    const epididyme = new CatmullRomCurve3([
      C.clone().add(V(sx * 0.12, 0.66, -0.12).multiplyScalar(f)), C.clone().add(V(sx * 0.38, 0.5, -0.2).multiplyScalar(f)), C.clone().add(V(sx * 0.5, 0.05, -0.24).multiplyScalar(f)),
      C.clone().add(V(sx * 0.45, -0.38, -0.22).multiplyScalar(f)), C.clone().add(V(sx * 0.28, -0.62, -0.2).multiplyScalar(f)),
    ])
    const deferent = new CatmullRomCurve3([
      C.clone().add(V(sx * 0.28, -0.62, -0.2).multiplyScalar(f)), C.clone().add(V(sx * 0.12, -0.5, -0.36).multiplyScalar(f)), C.clone().add(V(sx * 0.02, 0.1, -0.34).multiplyScalar(f)),
      C.clone().add(V(sx * 0.02, 0.75, -0.18).multiplyScalar(f)), V(sx * 1.25, -1.3, 0.05), V(sx * 1.55, -0.4, 0.18), V(sx * 1.75, 0.5, 0.1),
      V(sx * 1.6, 1.55, -0.25), V(sx * 1.1, 1.45, -0.8), V(sx * 0.55, 0.95, -0.66), V(sx * 0.2, 0.62, -0.32), V(sx * 0.05, 0.38, -0.08),
    ])
    // le cordon : du haut du testicule à l'anneau inguinal profond
    const cordon = new CatmullRomCurve3([C.clone().add(V(sx * 0.02, 0.72, -0.15).multiplyScalar(f)), V(sx * 1.25, -1.3, 0.05), V(sx * 1.55, -0.4, 0.18), V(sx * 1.75, 0.5, 0.1)])
    const veines = [0, 1, 2, 3].map((k) => new CatmullRomCurve3(Array.from({ length: 22 }, (_, i) => {
      const u = i / 21, p = cordon.getPointAt(u), a = u * 11 + k * 1.57
      const r = 0.1 * (1 - 0.55 * u) + 0.02
      return p.add(V(Math.cos(a) * r, 0, Math.sin(a) * r))
    })))
    const artere = new CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => {
      const u = i / 15, p = cordon.getPointAt(u)
      return p.add(V(Math.sin(u * 9) * 0.05, 0, 0.09))
    }))
    const vesicule = new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => {
      const u = i / 8
      return V(sx * (0.32 + 0.95 * u), 0.78 + 0.42 * u + 0.07 * Math.sin(u * 14), -0.62 - 0.15 * u + 0.06 * Math.cos(u * 11))
    }))
    // le trajet d'un spermatozoïde : épididyme, déférent, canal éjaculateur, urètre
    const trajet = new CatmullRomCurve3([...epididyme.getSpacedPoints(10), ...deferent.getSpacedPoints(30).slice(1), V(0, 0.2, 0.02), V(0, -0.35, 0.06), V(0, -0.85, 0.3), V(0, -1.2, 0.55)])
    return {
      epididyme: tubeR(epididyme, (u) => (0.17 - 0.08 * lisse(0, 0.35, u) + 0.04 * lisse(0.7, 1, u)) * (1 + 0.12 * Math.sin(u * 70)), 90, 12),
      deferent: tubeR(deferent, (u) => 0.045 + 0.05 * lisse(0.72, 0.84, u) * (1 - lisse(0.9, 1, u)), 160, 8),
      veines: veines.map((c) => tubeR(c, () => 0.019, 90, 6)),
      artere: tubeR(artere, () => 0.018, 60, 6),
      vesicule: tubeR(vesicule, (u) => (0.08 + 0.12 * Math.sin(Math.PI * Math.min(1, u * 1.1))) * (1 + 0.18 * Math.sin(u * 40)), 80, 12),
      trajet,
    }
  }), [t, o1])

  const fixes = useMemo(() => ({
    ureteres: [1, -1].map((sx) => tubeR(new CatmullRomCurve3([V(sx * 0.7, 2.2, -0.95), V(sx * 1.05, 2.75, -0.95), V(sx * 1.15, 3.35, -0.85)]), () => 0.055, 30, 8)),
    uretre: tubeR(new CatmullRomCurve3([V(0, 0.95, -0.12), V(0, 0.2, 0.02), V(0, -0.35, 0.06), V(0, -0.85, 0.3), V(0, -1.2, 0.55)]), (u) => 0.05 * (1 - 0.6 * lisse(0.85, 1, u)), 60, 10),
  }), [])

  /* ------------------------------------------------ le testicule ouvert : lobules et tubes */
  const lobules = useMemo(() => {
    // le médiastin du testicule : en arrière, du côté de l'épididyme ; les cloisons en partent en éventail
    const M = V(0.32, 0.18, 0)
    const N = 9
    const cloisons: { a: number; l: number }[] = []
    const tubes: TubeGeometry[] = []
    for (let k = 0; k < N; k++) {
      const a0 = Math.PI * 0.45 + (k / N) * Math.PI * 1.75
      cloisons.push({ a: a0, l: 1 })
      const a1 = a0 + (Math.PI * 1.75) / N
      // un tube pelotonné qui serpente dans le lobule : des allers-retours serrés, de la périphérie vers le médiastin
      const pts: Vector3[] = []
      const marge = 0.09
      let sens = 1
      for (let r = 0.9; r > 0.16; r -= 0.055) {
        for (let i = 0; i <= 10; i++) {
          const u = sens > 0 ? i / 10 : 1 - i / 10
          const a = a0 + marge + (a1 - a0 - 2 * marge) * u
          const rr = r + 0.018 * Math.sin(i * 2.1 + r * 30)
          pts.push(V(M.x + Math.cos(a) * rr * (1 - M.x * Math.cos(a) * 0.35), M.y + Math.sin(a) * rr * 0.95, 0.03 + 0.015 * Math.sin(i * 1.3 + r * 17)))
        }
        sens = -sens
      }
      tubes.push(new TubeGeometry(new CatmullRomCurve3(pts), 420, 0.026, 6, false))
    }
    return { M, cloisons, tubes }
  }, [])
  const leydigPos = useMemo(() => Array.from({ length: 40 }, (_, i) => {
    const a = hasard(i) * Math.PI * 2, r = 0.25 + 0.65 * Math.sqrt(hasard(i, 1))
    return [lobules.M.x + Math.cos(a) * r * 0.7, lobules.M.y + Math.sin(a) * r * 0.9, 0.05] as [number, number, number]
  }), [lobules])
  const couleurTubes = useMemo(() => new Color('#D9806A').lerp(new Color('#C4BFB5'), fibrose), [fibrose])

  /* ------------------------------------------------ les spermatozoïdes en route */
  const NS = 48
  const sperm = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const fluxRef = useRef(flux)
  fluxRef.current = flux
  useFrame(({ clock }) => {
    const m = sperm.current
    if (!m) return
    const t = clock.elapsedTime
    const n = Math.round(NS * fluxRef.current)
    for (let i = 0; i < NS; i++) {
      const cote = i % 2, tr = voies[cote].trajet
      const u = (hasard(i, 3) + t * 0.035) % 1
      if (i >= n) { o.scale.setScalar(0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); continue }
      const p = tr.getPointAt(u), d = tr.getTangentAt(u)
      o.position.set(p.x, p.y, p.z + 0.06)
      o.lookAt(p.x + d.x, p.y + d.y, p.z + 0.06 + d.z)
      o.scale.set(0.035, 0.035, 0.09)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })

  const tunique = { color: '#EEF0F0', roughness: 0.35, sheen: 0.8, sheenColor: '#FFFFFF', clearcoat: 0.5 } as const
  return (
    <group position={[0, 0.25, 0]}>
      {/* la vessie, ouverte : on voit sa paroi musculaire du dedans */}
      <group position={[0, 1.78, -0.25]} scale={[1.15, 0.95, 0.85]}>
        <mesh><sphereGeometry args={[1, 48, 32, Math.PI, Math.PI]} /><meshPhysicalMaterial color="#E9B6A6" roughness={0.6} sheen={0.5} sheenColor="#F6D3C8" side={DoubleSide} /></mesh>
        <mesh scale={0.9}><sphereGeometry args={[1, 48, 32, Math.PI, Math.PI]} /><meshPhysicalMaterial color="#E7A797" emissive="#B9675A" emissiveIntensity={0.18} roughness={0.8} side={BackSide} /></mesh>
        {/* le bord de la coupe */}
        <mesh rotation={[0, 0, 0]}><ringGeometry args={[0.9, 1, 64]} /><meshPhysicalMaterial color="#D99786" roughness={0.6} side={DoubleSide} /></mesh>
      </group>
      {/* les uretères, qui descendent des reins */}
      {[1, -1].map((sx) => (
        <mesh key={`u${sx}`} geometry={fixes.ureteres[sx > 0 ? 0 : 1]}>
          <meshPhysicalMaterial color="#E4BFA8" roughness={0.6} />
        </mesh>
      ))}

      {/* la prostate en coupe, autour de l'urètre */}
      <group position={PROSTATE}>
        <mesh scale={RAYON_PROSTATE}><sphereGeometry args={[1, 40, 28, Math.PI, Math.PI]} /><meshPhysicalMaterial color="#C98E7A" roughness={0.6} sheen={0.4} sheenColor="#F0C7B6" side={DoubleSide} /></mesh>
        {/* zone périphérique : en arrière et sur les côtés, la plus grande */}
        <mesh position={[0, 0, 0.002]} scale={[RAYON_PROSTATE[0] * 0.97, RAYON_PROSTATE[1] * 0.97, 1]}><circleGeometry args={[1, 48]} /><meshPhysicalMaterial color="#D9A48F" roughness={0.7} /></mesh>
        {/* zone centrale, autour des canaux éjaculateurs */}
        <mesh position={[0, 0.12, 0.004]} scale={[0.28, 0.34, 1]}><circleGeometry args={[1, 32]} /><meshPhysicalMaterial color="#CF9886" roughness={0.7} /></mesh>
        {/* zone de transition : deux petits lobes de part et d'autre de l'urètre */}
        {[1, -1].map((sx) => <mesh key={sx} position={[sx * 0.13, 0.02, 0.006]} scale={[0.14, 0.22, 1]}><circleGeometry args={[1, 28]} /><meshPhysicalMaterial color="#ECC9B5" roughness={0.6} /></mesh>)}
        {/* l'urètre et ses glandes */}
        <mesh position={[0, 0, 0.008]} scale={[0.035, 0.5, 1]}><circleGeometry args={[1, 24]} /><meshStandardMaterial color="#9C4E45" /></mesh>
        {Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2, r = 0.5 + 0.12 * hasard(i)
          return <mesh key={`g${i}`} position={[Math.cos(a) * r * RAYON_PROSTATE[0], Math.sin(a) * r * RAYON_PROSTATE[1], 0.007]} scale={0.03 + 0.015 * hasard(i, 2)}><circleGeometry args={[1, 10]} /><meshStandardMaterial color="#F3DCCB" /></mesh>
        })}
      </group>

      {/* l'urètre qui sort de la vessie et traverse la prostate (la verge n'est pas montrée) */}
      <mesh geometry={fixes.uretre}>
        <meshPhysicalMaterial color="#C7766A" roughness={0.5} transparent opacity={0.85} />
      </mesh>

      {/* les deux côtés : épididyme, déférent, cordon, vésicule séminale */}
      {voies.map((v, k) => (
        <group key={k}>
          <mesh geometry={v.epididyme}><meshPhysicalMaterial color="#D69A88" roughness={0.5} sheen={0.5} sheenColor="#F3CDBF" /></mesh>
          <mesh geometry={v.deferent}><meshPhysicalMaterial color="#EAD3C4" roughness={0.45} clearcoat={0.3} /></mesh>
          {v.veines.map((g, i) => <mesh key={i} geometry={g}><meshPhysicalMaterial color="#6F7FAA" roughness={0.45} clearcoat={0.3} /></mesh>)}
          <mesh geometry={v.artere}><meshPhysicalMaterial color="#B23A33" roughness={0.4} clearcoat={0.4} /></mesh>
          <mesh geometry={v.vesicule}><meshPhysicalMaterial color="#D7B49B" roughness={0.6} sheen={0.4} sheenColor="#F2DCC9" /></mesh>
        </group>
      ))}

      {/* le testicule gauche, entier, dans sa vaginale */}
      <mesh position={TESTICULE.entier} scale={[rx * testicules, ry * testicules, rz * testicules]} rotation={[0, 0, -0.18]}>
        <sphereGeometry args={[1, 48, 32]} /><meshPhysicalMaterial {...tunique} />
      </mesh>
      {/* le testicule droit, ouvert : l'albuginée, les cloisons, les lobules et leurs tubes */}
      <group position={[cx, cy, cz]} rotation={[0, 0, 0.18]} scale={[rx * testicules * ouvert, ry * testicules * ouvert, rz * testicules * ouvert]}>
        <mesh><sphereGeometry args={[1, 48, 32, Math.PI, Math.PI]} /><meshPhysicalMaterial {...tunique} side={DoubleSide} /></mesh>
        <mesh><ringGeometry args={[0.93, 1, 64]} /><meshPhysicalMaterial color="#E3E2DC" roughness={0.5} side={DoubleSide} /></mesh>
        <mesh position={[0, 0, 0.005]} scale={0.93}><circleGeometry args={[1, 64]} /><meshPhysicalMaterial color={new Color('#EDC6B5').lerp(new Color('#E2DDD3'), fibrose)} roughness={0.8} /></mesh>
        {lobules.cloisons.map((c, i) => (
          <mesh key={i} position={[lobules.M.x + Math.cos(c.a) * 0.45, lobules.M.y + Math.sin(c.a) * 0.45, 0.02]} rotation={[0, 0, c.a]}>
            <boxGeometry args={[0.92, 0.012, 0.02]} /><meshStandardMaterial color="#F7F6F2" />
          </mesh>
        ))}
        {lobules.tubes.map((g, i) => <mesh key={i} geometry={g}><meshStandardMaterial color={couleurTubes} roughness={0.5} /></mesh>)}
        {/* le rete testis, dans le médiastin */}
        <mesh position={[lobules.M.x, lobules.M.y, 0.04]} scale={[0.1, 0.22, 0.05]}><sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color="#EAD9CC" /></mesh>
        {leydig > 0.02 && leydigPos.map((p, i) => i < 40 * leydig && (
          <mesh key={`l${i}`} position={p} scale={0.035}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#E3A72E" roughness={0.5} /></mesh>
        ))}
      </group>

      <instancedMesh ref={sperm} args={[undefined, undefined, NS]}>
        <sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#3A6FB0" emissive="#3A6FB0" emissiveIntensity={0.35} />
      </instancedMesh>

      {enfants}

      {noms && (
        <>
          <Etiquette position={[0, 2.95, 0]}>vessie</Etiquette>
          <Etiquette position={[0.95, 0.15, 0.3]}>prostate</Etiquette>
          <Etiquette position={[-1.75, 1.35, 0]}>vésicule séminale</Etiquette>
          <Etiquette position={[2.25, 0.85, 0.2]}>canal déférent</Etiquette>
          <Etiquette position={[1.95, -1.6, 0.3]}>cordon spermatique</Etiquette>
          <Etiquette position={[1.9, -2.45, 0.3]}>épididyme</Etiquette>
          <Etiquette position={[1.0, -3.55, 0.4]}>testicule ouvert : lobules, tubes séminifères</Etiquette>
          <Etiquette position={[0.55, -1.15, 0.6]}>urètre</Etiquette>
        </>
      )}
    </group>
  )
}

/** Un amas qui grossit (sert aux masses et nodules des pathologies). */
export function Masse({ position, r, couleur = '#F0E9DC', graine = 3, force = 0.18, aplati = 1 }: { position: [number, number, number]; r: number; couleur?: string; graine?: number; force?: number; aplati?: number }) {
  const geo = useMemo(() => bosselee(graine, force), [graine, force])
  const g = useRef<Group>(null)
  return (
    <group ref={g} position={position}>
      {r > 0.002 && <mesh geometry={geo} scale={[r, r * 1.08, r * aplati]}><meshPhysicalMaterial color={couleur} roughness={0.65} sheen={0.4} sheenColor="#FFFFFF" /></mesh>}
    </group>
  )
}
