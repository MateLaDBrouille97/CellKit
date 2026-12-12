import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Titres } from '@/components/Parcours3D'
import { CatmullRomCurve3, DoubleSide, MeshPhysicalMaterial, Vector3, type Group, type Mesh } from 'three'

/**
 * Les scènes 3D des planches reproduction. Chacune lit une seule valeur à
 * chaque image (`v.current`), pilotée par le curseur de la planche, et un
 * interrupteur facultatif (`on`). Schémas pédagogiques : formes et ordres
 * de grandeur relatifs, pas un atlas.
 */
export interface Pilote { current: number }

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/* ============================================================ H4 XX / XY */

/** Expression relative des gènes au temps t (semaines de développement), selon que SRY est présent. */
export function expressionSexe(t: number, sry: boolean) {
  const pic = sry ? lisse(5.8, 6.5, t) * (1 - lisse(7.5, 9, t)) : 0
  return {
    SRY: pic,
    SOX9: sry ? lisse(6.2, 7.2, t) : 0.15 * (1 - lisse(6, 7, t)),
    AMH: sry ? lisse(7, 8.5, t) : 0,
    WNT4: sry ? 0.4 * (1 - lisse(6.5, 7.5, t)) : lisse(6, 7.5, t),
    RSPO1: sry ? 0.4 * (1 - lisse(6.5, 7.5, t)) : lisse(6, 7.5, t),
    FOXL2: sry ? 0 : lisse(7, 9, t),
  }
}

export function SceneSexe({ v, sry }: { v: Pilote; sry: boolean }) {
  const gonade = useRef<Mesh>(null)
  const cordons = useRef<Group>(null)
  const follicules = useRef<Group>(null)
  const muller = useRef<Mesh>(null)
  const wolff = useRef<Mesh>(null)
  const halo = useRef<Mesh>(null)
  const matG = useMemo(() => new MeshPhysicalMaterial({ color: '#E9D3C3', roughness: 0.6, transparent: true, opacity: 0.55, depthWrite: false }), [])
  // les cordons testiculaires : des anses en U, du médiastin (côté dorsal, où naîtra le rete testis) vers la périphérie
  const anses = useMemo(() => Array.from({ length: 11 }).map((_, i) => {
    const y = -0.72 + i * 0.144
    const rmax = Math.sqrt(Math.max(0.05, 1 - (y / 1.1) ** 2)) * 0.86
    const phi = -1.0 + (i % 3) * 1.0 + (i * 0.37) % 0.6
    const base = new Vector3(-0.15, y, -0.62)
    const bout = new Vector3(Math.sin(phi) * rmax, y + 0.04, Math.cos(phi) * rmax * 0.9)
    const ecart = new Vector3(0, 0.055, 0)
    return new CatmullRomCurve3([
      base.clone().sub(ecart), base.clone().lerp(bout, 0.5).sub(ecart).add(new Vector3(0.08, 0, 0)), bout.clone(),
      base.clone().lerp(bout, 0.5).add(ecart).add(new Vector3(-0.08, 0, 0)), base.clone().add(ecart),
    ], false, 'centripetal')
  }), [])
  // chez XX : des nids de cellules germinales (ovogonies) dans le cortex ; les follicules primordiaux n'apparaissent que plus tard
  const nids = useMemo(() => Array.from({ length: 18 }).map((_, i) => {
    const yy = 1 - ((i + 0.5) / 18) * 2, r = Math.sqrt(1 - yy * yy), a = i * 2.39996
    return new Vector3(Math.cos(a) * r * 0.74, yy * 0.95, Math.sin(a) * r * 0.74)
  }), [])
  const canalM = useMemo(() => new CatmullRomCurve3([new Vector3(-0.2, 1.2, 0.35), new Vector3(0.1, 0, 0.45), new Vector3(0.05, -1.4, 0.35), new Vector3(-0.3, -2.6, 0.2)]), [])
  const canalW = useMemo(() => new CatmullRomCurve3([new Vector3(0.6, 1.0, -0.1), new Vector3(0.9, 0, -0.2), new Vector3(0.8, -1.4, -0.2), new Vector3(0.4, -2.6, -0.1)]), [])

  useFrame(() => {
    const t = v.current
    const e = expressionSexe(t, sry)
    const d = lisse(6.5, 9.5, t)
    if (cordons.current) { cordons.current.visible = sry && d > 0.02; cordons.current.children.forEach((c) => c.scale.setScalar(Math.max(0.01, d))) }
    if (follicules.current) { follicules.current.visible = !sry && d > 0.02; follicules.current.children.forEach((c) => c.scale.setScalar(Math.max(0.01, d))) }
    if (gonade.current) {
      // le testicule s'arrondit et se densifie ; l'ovaire reste plus allongé
      const s = sry ? [1 + 0.15 * d, 1.25 - 0.2 * d, 1 + 0.1 * d] : [1, 1.25 + 0.05 * d, 0.95]
      gonade.current.scale.set(s[0], s[1], s[2])
      matG.color.setStyle(d < 0.3 ? '#E9D3C3' : sry ? '#E6C4B4' : '#F0D8C6')
    }
    // AMH fait régresser les canaux de Müller chez XY ; sans testostérone, les canaux de Wolff régressent chez XX
    const regM = sry ? lisse(7.5, 10, t) : 0
    const regW = sry ? 0 : lisse(8, 11, t)
    if (muller.current) { muller.current.scale.set(1 - 0.85 * regM, 1, 1 - 0.85 * regM); (muller.current.material as MeshPhysicalMaterial).opacity = 1 - 0.8 * regM }
    if (wolff.current) { wolff.current.scale.set(1 - 0.85 * regW, 1, 1 - 0.85 * regW); (wolff.current.material as MeshPhysicalMaterial).opacity = 1 - 0.8 * regW }
    // le pic de SRY : la gonade s'éclaire brièvement
    if (halo.current) { halo.current.visible = e.SRY > 0.03; halo.current.scale.setScalar(1.25 + 0.1 * e.SRY); (halo.current.material as MeshPhysicalMaterial).opacity = 0.35 * e.SRY }
  })

  const t0 = v.current
  const d0 = lisse(6.5, 9.5, t0)
  const titres: { pos: [number, number, number]; titre: string; sous?: string }[] = [
    { pos: [-1.35, 1.05, 0], titre: t0 < 6 ? 'Gonade bipotente' : sry ? 'Testicule en formation' : 'Ovaire en formation', sous: t0 < 6 ? 'la même chez XX et XY' : undefined },
    { pos: [-0.75, -2.45, 0.25], titre: 'Canal de Müller', sous: sry && t0 > 8 ? 'régresse sous l’AMH' : 'trompes, utérus, haut du vagin' },
    { pos: [1.15, -2.3, -0.1], titre: 'Canal de Wolff', sous: !sry && t0 > 8.5 ? 'régresse sans testostérone' : 'épididyme, canal déférent' },
  ]
  if (sry && d0 > 0.3) titres.push({ pos: [0.95, 0.35, 0.6], titre: 'Cordons testiculaires', sous: 'cellules de Sertoli autour des cellules germinales' })
  if (!sry && d0 > 0.3) titres.push({ pos: [0.95, 0.35, 0.6], titre: 'Nids d’ovogonies', sous: 'les follicules viendront plus tard (2e trimestre)' })
  return (
    <group position={[0, 0.6, 0]}>
      <Titres items={titres} />
      <mesh ref={gonade} material={matG} castShadow>
        <sphereGeometry args={[1, 40, 28]} />
      </mesh>
      <mesh ref={halo} scale={1.25}>
        <sphereGeometry args={[1, 32, 20]} />
        <meshPhysicalMaterial color="#3A8AD8" emissive="#3A8AD8" emissiveIntensity={0.8} transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* XY : les cordons testiculaires (futurs tubes séminifères), en anses depuis le médiastin */}
      <group ref={cordons}>
        {anses.map((c, i) => (
          <mesh key={i}><tubeGeometry args={[c, 40, 0.045, 8, false]} /><meshStandardMaterial color="#C9826E" roughness={0.5} /></mesh>
        ))}
      </group>
      {/* XX : des nids de cellules germinales dans le cortex */}
      <group ref={follicules}>
        {nids.map((p, i) => (
          <group key={i} position={p}>
            {[0, 1, 2, 3].map((k) => <mesh key={k} position={[Math.cos(k * 1.57 + i) * 0.045, (k % 2) * 0.04 - 0.02, Math.sin(k * 1.57 + i) * 0.045]}><sphereGeometry args={[0.04, 10, 8]} /><meshStandardMaterial color="#FFF3E2" roughness={0.4} /></mesh>)}
          </group>
        ))}
      </group>
      <mesh ref={muller}>
        <tubeGeometry args={[canalM, 40, 0.09, 10, false]} />
        <meshPhysicalMaterial color="#5BA88E" roughness={0.5} transparent />
      </mesh>
      <mesh ref={wolff}>
        <tubeGeometry args={[canalW, 40, 0.08, 10, false]} />
        <meshPhysicalMaterial color="#D39A4A" roughness={0.5} transparent />
      </mesh>
    </group>
  )
}

/* ========================================================= H2 fécondation */

const SPERMES = 9

/** La fécondation, de l'approche aux deux pronucléi. p : 0 → 1. */
export function SceneFecondation({ v }: { v: Pilote }) {
  const spermes = useRef<Group>(null)
  const zone = useRef<Mesh>(null)
  const pro = useRef<Group>(null)
  const granules = useRef<Group>(null)
  const dirs = useMemo(() => Array.from({ length: SPERMES }).map((_, i) => {
    const a = i * 2.39996, y = 0.7 - (i / (SPERMES - 1)) * 1.4, r = Math.sqrt(1 - y * y)
    return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize()
  }), [])
  useFrame(({ clock }) => {
    const p = v.current
    const t = clock.elapsedTime
    if (spermes.current) spermes.current.children.forEach((s, i) => {
      const d = dirs[i]
      // le premier (i = 0) traverse la corona puis la zone et fusionne ; les autres s'arrêtent à la zone
      const cible = i === 0 ? 1.0 - 0.55 * lisse(0.35, 0.65, p) : 1.62
      const dist = cible + (1 - lisse(0, 0.35, p)) * (2.2 + (i % 3) * 0.4)
      s.position.copy(d).multiplyScalar(dist)
      s.lookAt(0, 0, 0)
      s.visible = !(i === 0 && p > 0.72)
      // la queue bat
      const q = s.children[1]
      if (q) q.rotation.y = Math.sin(t * 14 + i) * 0.35 * (p < 0.7 || i ? 1 : 0)
    })
    if (zone.current) {
      // réaction corticale : la zone durcit (teinte) et bloque les autres
      const dur = lisse(0.66, 0.78, p)
      ;(zone.current.material as MeshPhysicalMaterial).color.setRGB(0.9 - 0.1 * dur, 0.88 - 0.08 * dur, 0.95 - 0.25 * dur)
    }
    if (granules.current) granules.current.children.forEach((g, i) => {
      const r = 0.9 + 0.18 * lisse(0.66, 0.78, p)
      g.position.copy(dirs[i % SPERMES]).applyAxisAngle(new Vector3(0, 1, 0), i * 0.7).multiplyScalar(r)
      g.visible = p < 0.82
    })
    if (pro.current) {
      const u = lisse(0.8, 1, p)
      pro.current.visible = p > 0.78
      pro.current.children[0].position.set(-0.28 * (1 - u * 0.6), 0.05, 0)
      pro.current.children[1].position.set(0.28 * (1 - u * 0.6), -0.05, 0)
    }
  })
  return (
    <group position={[0, 0.5, 0]}>
      {/* l'ovocyte et sa zone pellucide */}
      <mesh castShadow>
        <sphereGeometry args={[0.95, 48, 32]} />
        <meshPhysicalMaterial color="#F4E6D4" roughness={0.5} transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh ref={zone}>
        <sphereGeometry args={[1.18, 48, 32]} />
        <meshPhysicalMaterial color="#E6E0F2" roughness={0.2} transparent opacity={0.35} depthWrite={false} side={DoubleSide} />
      </mesh>
      {/* la corona radiata : les cellules du follicule autour */}
      {Array.from({ length: 60 }).map((_, i) => {
        const a = i * 2.39996, y = 1 - (i / 59) * 2, r = Math.sqrt(1 - y * y)
        return (
          <mesh key={i} position={[Math.cos(a) * r * 1.45, y * 1.45, Math.sin(a) * r * 1.45]}>
            <sphereGeometry args={[0.13, 10, 8]} />
            <meshStandardMaterial color="#E8C9A8" roughness={0.7} transparent opacity={0.8} />
          </mesh>
        )
      })}
      <group ref={granules}>
        {Array.from({ length: 18 }).map((_, i) => (
          <mesh key={i}><sphereGeometry args={[0.035, 8, 6]} /><meshStandardMaterial color="#B98AD6" /></mesh>
        ))}
      </group>
      <group ref={spermes}>
        {dirs.map((_, i) => (
          <group key={i}>
            <mesh scale={[0.07, 0.05, 0.12]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color={i === 0 ? '#3A6FB0' : '#7A8AA0'} /></mesh>
            <group position={[0, 0, -0.12]}>
              <mesh position={[0, 0, -0.35]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.008, 0.004, 0.7, 6]} /><meshStandardMaterial color="#7A8AA0" /></mesh>
            </group>
          </group>
        ))}
      </group>
      {/* les deux pronucléi : maternel et paternel */}
      <group ref={pro}>
        <mesh><sphereGeometry args={[0.2, 24, 16]} /><meshStandardMaterial color="#D46A8C" roughness={0.4} /></mesh>
        <mesh><sphereGeometry args={[0.2, 24, 16]} /><meshStandardMaterial color="#3A6FB0" roughness={0.4} /></mesh>
      </group>
    </group>
  )
}

/* =================================================== H3 premières divisions */

/** Positions des cellules au jour j (0 à 6) : 1, 2, 4, 8, morula, blastocyste. */
function cellules(j: number): { p: [number, number, number]; r: number; masse?: boolean }[] {
  if (j < 1) return [{ p: [0, 0, 0], r: 0.9 }]
  if (j < 1.5) return [{ p: [-0.45, 0, 0], r: 0.62 }, { p: [0.45, 0, 0], r: 0.62 }]
  if (j < 2.5) return [[-0.4, 0.38, 0], [0.4, 0.38, 0], [0, -0.38, 0.4], [0, -0.38, -0.4]].map((p) => ({ p: p as [number, number, number], r: 0.5 }))
  if (j < 3.5) {
    const out: { p: [number, number, number]; r: number }[] = []
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) out.push({ p: [x * 0.36, y * 0.36, z * 0.36], r: 0.4 })
    return out
  }
  // morula puis blastocyste : des cellules réparties sur une sphère (fibonacci)
  const n = j < 4.5 ? 20 : 46
  const R = j < 4.5 ? 0.62 : 0.88
  const out: { p: [number, number, number]; r: number; masse?: boolean }[] = []
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y)
    out.push({ p: [Math.cos(a) * r * R, y * R, Math.sin(a) * r * R], r: j < 4.5 ? 0.26 : 0.2 })
  }
  if (j >= 4.5) for (let i = 0; i < 9; i++) {
    const a = i * 2.39996, y = 0.9 - (i / 8) * 0.5
    out.push({ p: [Math.cos(a) * 0.28, 0.42 * y + 0.18, Math.sin(a) * 0.28], r: 0.19, masse: true })
  }
  return out
}

export function SceneDivisions({ v }: { v: Pilote }) {
  const groupe = useRef<Group>(null)
  const zone = useRef<Mesh>(null)
  const cache = useRef<string>('')
  const etat = useRef(cellules(0))
  useFrame(() => {
    const j = v.current
    const cle = j < 1 ? 'a' : j < 1.5 ? 'b' : j < 2.5 ? 'c' : j < 3.5 ? 'd' : j < 4.5 ? 'e' : 'f'
    if (cle !== cache.current) { cache.current = cle; etat.current = cellules(j) }
    if (groupe.current) groupe.current.children.forEach((m, i) => {
      const c = etat.current[i]
      m.visible = !!c
      if (!c) return
      m.position.set(...c.p)
      m.scale.setScalar(c.r)
      const mat = (m as Mesh).material as MeshPhysicalMaterial
      // le génome de l'embryon s'allume entre 4 et 8 cellules (Braude et al. 1988) : teinte plus chaude
      const allume = lisse(2.2, 3.2, j)
      mat.color.setRGB(0.95, 0.9 - 0.12 * allume, 0.84 - 0.2 * allume)
      if (c.masse) mat.color.setStyle('#D88F78')
    })
    // l'embryon éclot de sa zone pellucide vers J5-J6
    if (zone.current) zone.current.visible = j < 5.6
  })
  return (
    <group position={[0, 0.5, 0]}>
      <mesh ref={zone}>
        <sphereGeometry args={[1.22, 48, 32]} />
        <meshPhysicalMaterial color="#E6E0F2" roughness={0.2} transparent opacity={0.3} depthWrite={false} side={DoubleSide} />
      </mesh>
      <group ref={groupe}>
        {Array.from({ length: 56 }).map((_, i) => (
          <mesh key={i} castShadow>
            <sphereGeometry args={[1, 24, 16]} />
            <meshPhysicalMaterial color="#F2E5D5" roughness={0.45} transmission={0.1} thickness={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
