import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, BufferAttribute, CatmullRomCurve3, Color, DoubleSide, Object3D, Vector3, type Group, type InstancedMesh, type Mesh } from 'three'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { hasard, lisse, tubeR } from '@/components/repro/Lis3D'

/**
 * Les organes qui n'ont pas de modèle à eux : un bloc de peau en coupe
 * (épiderme, derme, hypoderme, poil, glandes, vaisseaux, récepteurs) et les
 * vaisseaux sanguins (artère et veine ouvertes sur leurs tuniques, lit
 * capillaire entre les deux). Tout est procédural et animé : le sang circule,
 * l'artère bat, la couche cornée desquame.
 */

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const o = new Object3D()
const courbe = (pts: [number, number, number][]) => new CatmullRomCurve3(pts.map((p) => V(...p)))

/** Des particules qui suivent des courbes (le sang dans les vaisseaux). */
export function Flux({ courbes, n, vitesse, couleur, r = 0.03, pouls = 0, aplati = true }:
  { courbes: CatmullRomCurve3[]; n: number; vitesse: number; couleur: string; r?: number; pouls?: number; aplati?: boolean }) {
  const m = useRef<InstancedMesh>(null)
  const P = useMemo(() => Array.from({ length: n * courbes.length }, (_, i) => ({ c: i % courbes.length, u: hasard(i, 3) })), [n, courbes.length])
  const p = useMemo(() => new Vector3(), []), d = useMemo(() => new Vector3(), [])
  useFrame(({ clock }, dt) => {
    if (!m.current) return
    const t = clock.elapsedTime
    const k = 1 + pouls * Math.max(0, Math.sin(t * 2 * Math.PI * 1.1)) ** 4
    P.forEach((q, i) => {
      q.u = (q.u + vitesse * k * Math.min(dt, 0.05)) % 1
      const c = courbes[q.c]
      c.getPointAt(q.u, p); c.getTangentAt(q.u, d)
      o.position.copy(p); o.lookAt(p.clone().add(d))
      if (aplati) o.scale.set(r, r, r * 0.4); else o.scale.setScalar(r)
      o.updateMatrix(); m.current!.setMatrixAt(i, o.matrix)
    })
    m.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={m} args={[undefined, undefined, P.length]}>
      <sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={couleur} roughness={0.45} />
    </instancedMesh>
  )
}

function Tube({ c, r, couleur, opacite = 1, seg = 64, emissif }: { c: CatmullRomCurve3; r: number | ((u: number) => number); couleur: string; opacite?: number; seg?: number; emissif?: number }) {
  const g = useMemo(() => tubeR(c, typeof r === 'number' ? () => r : r, seg, 10), [c, r, seg])
  return (
    <mesh geometry={g}>
      <meshPhysicalMaterial color={couleur} roughness={0.5} transparent={opacite < 1} opacity={opacite} depthWrite={opacite >= 1}
        emissive={couleur} emissiveIntensity={emissif ?? 0} />
    </mesh>
  )
}

function Noms({ actif, children }: { actif: boolean; children: ReactNode }) {
  return actif ? <>{children}</> : null
}

/* ================================================================== la peau */

const W = 4.4, D = 2.2
const Y_HYPO = -1.55, Y_DERME = -0.45, Y_EPI = 0.85, EP = 0.34
/** La jonction épiderme-derme ondule : les papilles du derme montent dans l'épiderme. */
const crete = (x: number, z: number) => 0.09 * (0.5 + 0.5 * Math.cos(x * 6.2)) * (0.6 + 0.4 * Math.cos(z * 5.1 + 0.7))

function geoEpiderme() {
  const g = new BoxGeometry(W, EP, D, 80, 1, 40)
  const p = g.attributes.position as BufferAttribute
  const col = new Float32Array(p.count * 3)
  const bas = new Color('#B98A74'), haut = new Color('#EFD0BC'), c = new Color()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    if (y < 0) p.setY(i, y - crete(x, z))
    const u = (p.getY(i) + EP / 2 + 0.1) / (EP + 0.1)
    c.copy(bas).lerp(haut, Math.min(1, Math.max(0, u)))
    col.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

export function BlocPeau({ noms = true }: { noms?: boolean }) {
  const Z = 0.35
  const epi = useMemo(geoEpiderme, [])
  const gras = useRef<InstancedMesh>(null), fibres = useRef<InstancedMesh>(null), squames = useRef<InstancedMesh>(null)
  const poil = useRef<Group>(null), goutte = useRef<Mesh>(null)
  const yJ = Y_EPI - EP / 2 // base de l'épiderme
  // l'hypoderme : des lobules de graisse
  const LOB = useMemo(() => Array.from({ length: 170 }, (_, i) => ({
    p: [(hasard(i) - 0.5) * (W - 0.2), Y_HYPO + 0.12 + hasard(i, 1) * (Y_DERME - Y_HYPO - 0.24), (hasard(i, 2) - 0.5) * (D - 0.2)] as [number, number, number],
    r: 0.12 + 0.07 * hasard(i, 3),
  // on dégage le bulbe du poil et le corpuscule de Pacini, pour les voir
  })).filter((l) => Math.hypot(l.p[0] + 0.95, l.p[2] - 0.35) > 0.42 && Math.hypot(l.p[0] - 1.6, l.p[2] - 0.6) > 0.45), [])
  const FIB = useMemo(() => Array.from({ length: 90 }, (_, i) => ({
    p: [(hasard(i, 10) - 0.5) * (W - 0.2), Y_DERME + 0.08 + hasard(i, 11) * (yJ - Y_DERME - 0.2), (hasard(i, 12) - 0.5) * (D - 0.2)] as [number, number, number],
    r: [hasard(i, 13) * 3, hasard(i, 14) * 3, hasard(i, 15) * 3] as [number, number, number],
  })), [yJ])
  useLayoutEffect(() => {
    if (gras.current) { LOB.forEach((l, i) => { o.position.set(...l.p); o.rotation.set(0, 0, 0); o.scale.set(l.r, l.r * 0.85, l.r); o.updateMatrix(); gras.current!.setMatrixAt(i, o.matrix) }); gras.current.instanceMatrix.needsUpdate = true }
    if (fibres.current) { FIB.forEach((f, i) => { o.position.set(...f.p); o.rotation.set(...f.r); o.scale.set(0.014, 0.26, 0.014); o.updateMatrix(); fibres.current!.setMatrixAt(i, o.matrix) }); fibres.current.instanceMatrix.needsUpdate = true }
  }, [LOB, FIB])

  // les vaisseaux : un plexus profond, un plexus superficiel, et des anses capillaires dans les papilles
  const vx = useMemo(() => {
    const artP = courbe([[-W / 2, Y_DERME + 0.05, -0.35], [-1, Y_DERME + 0.1, -0.4], [0.4, Y_DERME + 0.02, -0.3], [W / 2, Y_DERME + 0.08, -0.4]])
    const veiP = courbe([[-W / 2, Y_DERME + 0.0, -0.65], [-0.8, Y_DERME - 0.04, -0.6], [0.7, Y_DERME + 0.06, -0.7], [W / 2, Y_DERME + 0.0, -0.6]])
    const artS = courbe([[-W / 2, yJ - 0.32, 0.75], [0, yJ - 0.3, 0.77], [W / 2, yJ - 0.33, 0.75]])
    const veiS = courbe([[-W / 2, yJ - 0.4, 0.57], [0, yJ - 0.42, 0.55], [W / 2, yJ - 0.4, 0.57]])
    const anses: CatmullRomCurve3[] = []
    for (let k = 0; k < 7; k++) {
      const x = -1.85 + k * 0.6 + 0.03
      anses.push(courbe([[x - 0.05, yJ - 0.32, 0.75], [x - 0.04, yJ - 0.02, 0.71], [x, yJ + 0.04, 0.65], [x + 0.04, yJ - 0.02, 0.59], [x + 0.05, yJ - 0.4, 0.57]]))
    }
    const montantes = [courbe([[-1.6, Y_DERME + 0.08, -0.38], [-1.55, 0.1, 0.2], [-1.5, yJ - 0.32, 0.75]]), courbe([[1.6, Y_DERME + 0.05, -0.38], [1.62, 0.1, 0.2], [1.65, yJ - 0.32, 0.75]])]
    return { artP, veiP, artS, veiS, anses, montantes }
  }, [yJ])

  // le poil, son follicule, sa glande sébacée, son muscle
  const fol = useMemo(() => courbe([[-0.95, Y_DERME - 0.55, Z], [-0.85, Y_DERME + 0.2, Z], [-0.68, 0.3, Z], [-0.55, Y_EPI + EP / 2, Z]]), [])
  const tige = useMemo(() => courbe([[-0.92, Y_DERME - 0.45, Z], [-0.82, Y_DERME + 0.3, Z], [-0.55, Y_EPI + EP / 2, Z], [-0.3, Y_EPI + 0.75, Z + 0.05], [0.05, Y_EPI + 1.15, Z + 0.12]]), [])
  const arrecteur = useMemo(() => courbe([[-0.78, -0.05, Z], [-0.45, 0.25, Z + 0.02], [-0.1, yJ - 0.06, Z + 0.05]]), [yJ])
  // la glande sudoripare : un peloton dans le derme profond, un canal qui monte en spirale
  const sudo = useMemo(() => {
    const pts: [number, number, number][] = []
    for (let k = 0; k <= 60; k++) { const a = k * 0.55; pts.push([1.0 + 0.16 * Math.cos(a), Y_DERME - 0.05 + 0.18 * Math.sin(a * 0.37) + k * 0.002, 0.5 + 0.16 * Math.sin(a)]) }
    for (let k = 1; k <= 30; k++) { const u = k / 30, y = Y_DERME + 0.1 + u * (Y_EPI + EP / 2 - Y_DERME - 0.1); const tour = y > yJ ? 18 : 3; pts.push([1.0 + 0.05 * Math.cos(u * tour), y, 0.5 + 0.05 * Math.sin(u * tour)]) }
    return courbe(pts)
  }, [yJ])
  const pacini = useMemo(() => courbe([[1.6, Y_HYPO + 0.3, 0.6], [1.55, Y_HYPO + 0.55, 0.5], [1.45, Y_DERME + 0.3, 0.3], [1.4, yJ - 0.2, 0.2]]), [yJ])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (poil.current) poil.current.rotation.z = 0.02 * Math.sin(t * 0.9)
    // la couche cornée desquame : des lamelles se soulèvent et partent
    if (squames.current) {
      for (let i = 0; i < 40; i++) {
        const ph = (t * 0.06 + hasard(i, 30)) % 1
        const x = (hasard(i, 31) - 0.5) * (W - 0.3), z = (hasard(i, 32) - 0.5) * (D - 0.3)
        o.position.set(x + ph * 0.25, Y_EPI + EP / 2 + 0.012 + lisse(0.6, 1, ph) * 0.5, z)
        o.rotation.set(lisse(0.6, 1, ph) * 0.8 * (hasard(i, 33) - 0.5), hasard(i, 34) * 3, lisse(0.6, 1, ph) * 0.6)
        o.scale.set(0.16, 0.008, 0.13).multiplyScalar(ph > 0.97 ? 0.0001 : 1)
        o.updateMatrix(); squames.current.setMatrixAt(i, o.matrix)
      }
      squames.current.instanceMatrix.needsUpdate = true
    }
    // une goutte de sueur perle au pore, grossit, s'étale
    if (goutte.current) { const ph = (t * 0.18) % 1; goutte.current.scale.setScalar(0.01 + 0.07 * lisse(0, 0.7, ph) * (1 - lisse(0.9, 1, ph))) }
  })

  const lx = -W / 2 - 0.5
  return (
    <group>
      <Amorce />
      {/* hypoderme et derme : translucides, pour voir ce qu'ils contiennent */}
      <mesh position={[0, (Y_HYPO + Y_DERME) / 2, 0]}><boxGeometry args={[W, Y_DERME - Y_HYPO, D]} />
        <meshPhysicalMaterial color="#F3E0B0" transparent opacity={0.28} roughness={0.8} depthWrite={false} /></mesh>
      <instancedMesh ref={gras} args={[undefined, undefined, LOB.length]}>
        <sphereGeometry args={[1, 14, 10]} /><meshPhysicalMaterial color="#F2D98F" roughness={0.35} clearcoat={0.4} />
      </instancedMesh>
      <mesh position={[0, (Y_DERME + yJ) / 2, 0]}><boxGeometry args={[W, yJ - Y_DERME, D]} />
        <meshPhysicalMaterial color="#E39A8E" transparent opacity={0.36} roughness={0.7} depthWrite={false} side={DoubleSide} /></mesh>
      <instancedMesh ref={fibres} args={[undefined, undefined, FIB.length]}>
        <cylinderGeometry args={[1, 1, 1, 5]} /><meshStandardMaterial color="#F6E4DC" roughness={0.6} />
      </instancedMesh>
      {/* l'épiderme : opaque, sa base suit les papilles */}
      <mesh geometry={epi} position={[0, Y_EPI, 0]}><meshPhysicalMaterial vertexColors roughness={0.55} sheen={0.5} sheenColor="#FFF1E6" /></mesh>
      <mesh position={[0, Y_EPI + EP / 2 + 0.006, 0]}><boxGeometry args={[W, 0.012, D]} /><meshStandardMaterial color="#F7EBDD" roughness={0.9} /></mesh>
      <instancedMesh ref={squames} args={[undefined, undefined, 40]}>
        <boxGeometry /><meshStandardMaterial color="#F4E7D8" roughness={0.9} />
      </instancedMesh>

      {/* vaisseaux */}
      <Tube c={vx.artP} r={0.07} couleur="#C0392B" /><Tube c={vx.veiP} r={0.09} couleur="#3E5C9A" />
      <Tube c={vx.artS} r={0.045} couleur="#C0392B" /><Tube c={vx.veiS} r={0.055} couleur="#4A63A0" />
      {vx.montantes.map((c, i) => <Tube key={i} c={c} r={0.04} couleur="#C0392B" />)}
      {vx.anses.map((c, i) => <Tube key={i} c={c} r={0.018} couleur="#D0574A" opacite={0.75} />)}
      <Flux courbes={vx.anses} n={5} vitesse={0.18} couleur="#9E1F1A" r={0.016} />
      <Flux courbes={[vx.artP, vx.artS]} n={14} vitesse={0.25} couleur="#8E1B16" r={0.03} pouls={1.5} />
      <Flux courbes={[vx.veiP, vx.veiS]} n={12} vitesse={0.12} couleur="#5A1E3A" r={0.03} />

      {/* le poil */}
      <group ref={poil}>
        <Tube c={fol} r={(u) => 0.11 + 0.05 * (1 - u)} couleur="#C98A64" opacite={0.62} />
        <Tube c={tige} r={(u) => 0.045 * (1 - 0.5 * u)} couleur="#3A2A20" />
        <mesh position={[-0.95, Y_DERME - 0.6, Z]}><sphereGeometry args={[0.2, 20, 16]} /><meshPhysicalMaterial color="#8C5A3E" roughness={0.5} /></mesh>
        <mesh position={[-0.95, Y_DERME - 0.7, Z]}><sphereGeometry args={[0.09, 14, 10]} /><meshPhysicalMaterial color="#D9827A" roughness={0.5} /></mesh>
      </group>
      {[[0.16, 0.05, 0.09], [0.24, -0.06, 0.1], [0.2, 0.15, -0.08], [0.28, 0.06, -0.05], [0.14, -0.1, -0.1]].map(([dx, dy, dz], i) => (
        <mesh key={i} position={[-0.6 + dx, 0.02 + dy, Z + 0.12 + dz]}><sphereGeometry args={[0.1, 14, 10]} /><meshPhysicalMaterial color="#EBCB4E" roughness={0.3} clearcoat={0.6} /></mesh>
      ))}
      <Tube c={arrecteur} r={0.03} couleur="#B5524A" />
      {/* la glande sudoripare et son pore */}
      <Tube c={sudo} r={0.03} couleur="#9DB7D9" seg={400} />
      <mesh ref={goutte} position={[1.0, Y_EPI + EP / 2 + 0.03, 0.5]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#CFE3F5" transmission={0.7} roughness={0.05} transparent opacity={0.8} /></mesh>
      {/* un corpuscule de Pacini (pression) dans l'hypoderme, et sa fibre nerveuse */}
      <Tube c={pacini} r={0.022} couleur="#E2B93B" />
      {[0.26, 0.2, 0.14, 0.08].map((r, i) => (
        <mesh key={i} position={[1.6, Y_HYPO + 0.3, 0.6]} scale={[r, r * 1.6, r]}><sphereGeometry args={[1, 18, 14]} />
          <meshPhysicalMaterial color={i === 3 ? '#E2B93B' : '#F1E6D2'} transparent opacity={i === 3 ? 1 : 0.35} roughness={0.3} depthWrite={false} /></mesh>
      ))}

      <Noms actif={noms}>
        <Etiquette position={[lx, Y_EPI + EP / 2, D / 2]} fort>Épiderme</Etiquette>
        <Etiquette position={[lx, (Y_DERME + yJ) / 2 + 0.25, D / 2]} fort>Derme</Etiquette>
        <Etiquette position={[lx, (Y_HYPO + Y_DERME) / 2, D / 2]} fort>Hypoderme</Etiquette>
        <Etiquette position={[0.05, Y_EPI + 1.3, Z + 0.12]} couleur="#3A2A20">Poil</Etiquette>
        <Etiquette position={[-1.55, Y_DERME - 0.75, Z]} couleur="#6B4430">Follicule pileux</Etiquette>
        <Etiquette position={[0.0, -0.12, Z + 0.2]} couleur="#8A7420">Glande sébacée</Etiquette>
        <Etiquette position={[0.35, 0.45, Z]} couleur="#9A3F38">Muscle arrecteur</Etiquette>
        <Etiquette position={[1.0, Y_DERME - 0.35, 0.5]} couleur="#3F6390">Glande sudoripare</Etiquette>
        <Etiquette position={[1.75, yJ - 0.1, 0.75]} couleur="#A2342B">Capillaires des papilles</Etiquette>
        <Etiquette position={[1.6, Y_HYPO - 0.05, 0.6]} couleur="#8A6A10">Corpuscule de Pacini</Etiquette>
      </Noms>
    </group>
  )
}

/* ================================================================ les vaisseaux */

/** Une demi-coque de cylindre le long de x, ouverte face à nous (on voit les couches). */
function Coque({ r, ep, long, couleur, x = 0, opacite = 1, ouverture = 0.42 }: { r: number; ep: number; long: number; couleur: string; x?: number; opacite?: number; ouverture?: number }) {
  // l'ouverture est tournée vers la caméra (+z), un peu vers le haut
  const debut = Math.PI * (0.25 + ouverture), longueur = Math.PI * 2 * (1 - ouverture)
  return (
    <group position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <mesh><cylinderGeometry args={[r, r, long, 48, 1, true, debut, longueur]} />
        <meshPhysicalMaterial color={couleur} roughness={0.55} side={DoubleSide} transparent={opacite < 1} opacity={opacite} /></mesh>
      <mesh><cylinderGeometry args={[r - ep, r - ep, long, 48, 1, true, debut, longueur]} />
        <meshPhysicalMaterial color={couleur} roughness={0.55} side={DoubleSide} transparent={opacite < 1} opacity={opacite} /></mesh>
      {[-1, 1].map((sg) => (
        <mesh key={sg} position={[0, (sg * long) / 2, 0]} rotation={[sg * Math.PI / 2, 0, 0]}>
          <ringGeometry args={[r - ep, r, 48, 1, sg > 0 ? Math.PI / 2 - debut - longueur : debut - Math.PI / 2, longueur]} />
          <meshPhysicalMaterial color={couleur} roughness={0.6} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}

export function Vaisseaux3D({ noms = true }: { noms?: boolean }) {
  const art = useRef<Group>(null)
  const L = 3.6, XA = -0.6
  const yA = 0.95, yV = -0.95
  const c = useMemo(() => {
    const lumA = [0, 1, 2, 3, 4].map((k) => courbe([[XA - L / 2, yA + (k - 2) * 0.09, (k % 2 - 0.5) * 0.08], [XA + L / 2, yA + (k - 2) * 0.09, (k % 2 - 0.5) * 0.08]]))
    const lumV = [0, 1, 2, 3, 4, 5].map((k) => courbe([[XA + L / 2, yV + (k - 2.5) * 0.1, (k % 2 - 0.5) * 0.12], [XA - L / 2, yV + (k - 2.5) * 0.1, (k % 2 - 0.5) * 0.12]]))
    // l'artériole quitte l'artère, se ramifie en capillaires qui rejoignent la veinule puis la veine
    const arteriole = courbe([[XA + L / 2, yA, 0], [XA + L / 2 + 0.5, yA - 0.05, 0], [XA + L / 2 + 0.85, yA - 0.45, 0]])
    const veinule = courbe([[XA + L / 2 + 0.85, yV + 0.45, 0], [XA + L / 2 + 0.5, yV + 0.05, 0], [XA + L / 2, yV, 0]])
    const caps = [-0.42, -0.21, 0, 0.21, 0.42].map((dz, k) => courbe([
      [XA + L / 2 + 0.85, yA - 0.45, 0], [XA + L / 2 + 0.95 + 0.12 * Math.sin(k), yA - 0.7, dz * 0.7],
      [XA + L / 2 + 1.05 + 0.1 * Math.cos(k * 2), 0, dz], [XA + L / 2 + 0.95, yV + 0.7, dz * 0.7], [XA + L / 2 + 0.85, yV + 0.45, 0]]))
    return { lumA, lumV, arteriole, veinule, caps }
  }, [])
  useFrame(({ clock }) => {
    // l'artère bat : la paroi élastique se distend à chaque systole
    const ph = (clock.elapsedTime * 1.1) % 1
    const b = Math.exp(-((ph - 0.12) ** 2) / 0.004)
    if (art.current) art.current.scale.set(1, 1 + 0.05 * b, 1 + 0.05 * b)
  })
  const valve = (x: number, sg: number) => (
    <mesh position={[x, yV + sg * 0.25, 0]} rotation={[0, 0, sg * -0.6]}>
      <sphereGeometry args={[0.3, 20, 10, 0, Math.PI, 0, Math.PI / 2]} />
      <meshPhysicalMaterial color="#7F8BC0" side={DoubleSide} transparent opacity={0.92} roughness={0.4} />
    </mesh>
  )
  return (
    <group>
      <Amorce />
      {/* l'artère : adventice, média musclée, limitante élastique, intima */}
      <group ref={art} position={[0, yA, 0]}>
        <Coque x={XA} r={0.66} ep={0.1} long={L} couleur="#E5C3A0" />
        <Coque x={XA} r={0.56} ep={0.17} long={L} couleur="#B5524A" />
        <Coque x={XA} r={0.39} ep={0.015} long={L} couleur="#F3E3A8" />
        <Coque x={XA} r={0.375} ep={0.02} long={L} couleur="#F4CFC7" />
      </group>
      {/* la veine : paroi mince, lumière large, valvules */}
      <group position={[0, yV, 0]}>
        <Coque x={XA} r={0.62} ep={0.07} long={L} couleur="#8D97C4" />
        <Coque x={XA} r={0.55} ep={0.02} long={L} couleur="#D8DDF0" />
      </group>
      {valve(XA - 0.4, 1)}{valve(XA - 0.4, -1)}
      {/* le lit capillaire entre les deux */}
      <Tube c={c.arteriole} r={0.07} couleur="#C0392B" />
      <Tube c={c.veinule} r={0.08} couleur="#4A63A0" />
      {c.caps.map((cc, i) => <Tube key={i} c={cc} r={0.022} couleur="#C76A70" opacite={0.7} />)}
      <Flux courbes={c.lumA} n={9} vitesse={0.32} couleur="#B3241C" r={0.05} pouls={2} />
      <Flux courbes={c.lumV} n={8} vitesse={0.11} couleur="#7B1E2E" r={0.05} />
      <Flux courbes={[c.arteriole]} n={8} vitesse={0.35} couleur="#B3241C" r={0.035} />
      <Flux courbes={c.caps} n={4} vitesse={0.12} couleur="#A62520" r={0.02} />
      <Flux courbes={[c.veinule]} n={8} vitesse={0.3} couleur="#7B1E2E" r={0.035} />
      <Noms actif={noms}>
        <Etiquette position={[XA - L / 2 - 0.55, yA, 0]} fort couleur="#A2342B">Artère</Etiquette>
        <Etiquette position={[XA - L / 2 - 0.55, yV, 0]} fort couleur="#2F5389">Veine</Etiquette>
        <Etiquette position={[XA + L / 2 + 1.35, 0, 0]} fort couleur="#A2342B">Capillaires</Etiquette>
        <Etiquette position={[XA - 0.9, yA + 0.78, 0.2]}>Adventice</Etiquette>
        <Etiquette position={[XA + 0.4, yA + 0.62, 0.45]} couleur="#7A2E27">Média · muscle lisse</Etiquette>
        <Etiquette position={[XA + 1.2, yA + 0.15, 0.4]} couleur="#8A4A42">Intima · endothélium</Etiquette>
        <Etiquette position={[XA - 0.4, yV - 0.75, 0.2]} couleur="#2F5389">Valvule</Etiquette>
      </Noms>
    </group>
  )
}


/* ================================================================ le pancréas */

/**
 * Le pancréas en entier : tête nichée dans le cadre du duodénum, corps, queue
 * vers la rate. Translucide, pour voir le canal de Wirsung et, semés dans le
 * tissu, le million d'îlots (ici quelques centaines) qui scintillent quand ils
 * libèrent l'insuline.
 */
export function Pancreas3D({ noms = true }: { noms?: boolean }) {
  const ilots = useRef<InstancedMesh>(null)
  const axe = useMemo(() => courbe([[-1.9, -0.55, 0.1], [-1.55, -0.05, 0.15], [-0.9, 0.2, 0.05], [0, 0.3, -0.05], [0.9, 0.45, -0.1], [1.7, 0.75, -0.15], [2.2, 1.05, -0.2]]), [])
  const rayon = (u: number) => 0.55 * (1 - u) ** 0.9 * (u < 0.12 ? 0.75 + 2 * u : 1) + 0.16
  const geo = useMemo(() => {
    // une surface lobulée : de petites bosses (les lobules) sur le tube
    const g = tubeR(axe, rayon, 120, 40)
    const p = g.attributes.position as BufferAttribute, n = g.attributes.normal as BufferAttribute
    const q = new Vector3(), nn = new Vector3()
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i); nn.fromBufferAttribute(n, i)
      const b = 0.035 * (Math.sin(q.x * 17) * Math.sin(q.y * 19 + 1) * Math.sin(q.z * 23 + 2)) + 0.02 * Math.sin(q.x * 41 + q.z * 37)
      q.addScaledVector(nn, b); p.setXYZ(i, q.x, q.y, q.z)
    }
    g.computeVertexNormals()
    return g
  }, [axe])
  const canal = useMemo(() => courbe([[-1.55, -0.45, 0.2], [-1.4, -0.05, 0.15], [-0.9, 0.18, 0.08], [0, 0.28, -0.02], [0.9, 0.43, -0.08], [1.7, 0.73, -0.14], [2.1, 1.0, -0.18]]), [])
  const duodenum = useMemo(() => courbe([[-1.1, 0.75, 0.25], [-1.85, 0.6, 0.35], [-2.35, 0.0, 0.35], [-2.25, -0.8, 0.3], [-1.6, -1.15, 0.25], [-0.6, -1.1, 0.2], [0.1, -0.9, 0.15]]), [])
  const splenique = useMemo(() => courbe([[-0.6, 0.55, -0.55], [0.4, 0.65, -0.6], [1.3, 0.9, -0.62], [2.4, 1.3, -0.65]]), [])
  const ILOTS = useMemo(() => {
    const a: Vector3[] = [], c = new Vector3()
    for (let i = 0; i < 260; i++) {
      const u = hasard(i, 60) ** 0.8 // un peu plus dans la queue
      axe.getPointAt(Math.min(0.98, 0.04 + u * 0.94), c)
      const r = rayon(u) * 0.75 * Math.sqrt(hasard(i, 61)), th = hasard(i, 62) * Math.PI * 2
      a.push(c.clone().add(V(0, r * Math.cos(th), r * Math.sin(th))))
    }
    return a
  }, [axe])
  useFrame(({ clock }) => {
    if (!ilots.current) return
    const t = clock.elapsedTime
    ILOTS.forEach((p, i) => {
      // des vagues de sécrétion : chaque îlot pulse à son rythme
      const k = 0.5 + 0.5 * Math.sin(t * 1.3 + hasard(i, 63) * 6.3)
      o.position.copy(p); o.rotation.set(0, 0, 0); o.scale.setScalar(0.03 + 0.018 * k); o.updateMatrix(); ilots.current!.setMatrixAt(i, o.matrix)
    })
    ilots.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <Amorce />
      <mesh geometry={geo}><meshPhysicalMaterial color="#E6B79A" roughness={0.65} transparent opacity={0.55} depthWrite={false} sheen={0.4} sheenColor="#FFE6D6" side={DoubleSide} /></mesh>
      <Tube c={canal} r={(u) => 0.075 * (1 - 0.6 * u)} couleur="#E8D56A" seg={120} />
      <instancedMesh ref={ilots} args={[undefined, undefined, ILOTS.length]}>
        <sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#3E9B5A" emissive="#57C27A" emissiveIntensity={0.6} />
      </instancedMesh>
      <Tube c={duodenum} r={0.24} couleur="#E7A99A" opacite={0.7} seg={100} />
      <Tube c={splenique} r={0.07} couleur="#C0392B" seg={60} />
      <Flux courbes={[splenique]} n={10} vitesse={0.25} couleur="#8E1B16" r={0.035} pouls={1.2} />
      <Noms actif={noms}>
        <Etiquette position={[-1.55, -0.2, 0.8]} fort>Tête</Etiquette>
        <Etiquette position={[0, 0.85, 0.4]} fort>Corps</Etiquette>
        <Etiquette position={[2.6, 0.75, 0.3]} fort>Queue</Etiquette>
        <Etiquette position={[-2.7, -0.45, 0.35]} couleur="#9A4A40">Duodénum</Etiquette>
        <Etiquette position={[0.9, 0.1, 0.55]} couleur="#8A7420">Canal de Wirsung</Etiquette>
        <Etiquette position={[0.6, -0.4, 0.5]} couleur="#2F7B49">Îlots de Langerhans</Etiquette>
        <Etiquette position={[0.2, 1.0, -0.6]} couleur="#A2342B">Artère splénique</Etiquette>
      </Noms>
    </group>
  )
}

/* ====================================== le vaisseau malade (pathologies, bande 2) */

/**
 * Un segment d'artère ouvert sur sa lumière. Athérosclérose : une plaque
 * jaune pousse dans la paroi, rétrécit la lumière, puis se rompt et un caillot
 * s'y forme. Anévrisme : la paroi s'amincit et se dilate en poche.
 */
export function VaisseauLese({ v, variante }: { v: { current: number }; variante: 'athero' | 'anevrisme' }) {
  const paroi = useRef<Mesh>(null), plaque = useRef<Mesh>(null), caillot = useRef<Mesh>(null)
  const axe = useMemo(() => courbe([[-2.2, 0, 0], [-1, 0.05, 0], [0, 0, 0], [1, -0.05, 0], [2.2, 0, 0]]), [])
  const geo = useRef<ReturnType<typeof tubeR> | null>(null)
  const sDernier = useRef(-1)
  const lumieres = useMemo(() => [0, 1, 2, 3].map((k) => courbe([[-2.2, (k - 1.5) * 0.12, (k % 2 - 0.5) * 0.1], [0, (k - 1.5) * 0.12 * 0.6, 0], [2.2, (k - 1.5) * 0.12, (k % 2 - 0.5) * 0.1]])), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    if (paroi.current && Math.abs(s - sDernier.current) > 0.02) {
      sDernier.current = s
      const bosse = variante === 'anevrisme' ? 0.75 * lisse(0.5, 3.8, s) : 0
      const g = tubeR(axe, (u) => 0.55 + bosse * Math.exp(-((u - 0.5) ** 2) / 0.02), 80, 32)
      geo.current?.dispose(); geo.current = g; paroi.current.geometry = g
      const m = paroi.current.material as unknown as { color: Color }
      m.color.set(variante === 'anevrisme' ? '#C96A5E' : '#C46257').lerp(new Color(variante === 'anevrisme' ? '#E7B8A8' : '#B9876F'), lisse(1, 4, s) * 0.6)
    }
    if (plaque.current) {
      const k = variante === 'athero' ? lisse(0.4, 2.8, s) : 0
      plaque.current.scale.set(0.9 * k + 0.0001, 0.62 * k + 0.0001, 0.42 * k + 0.0001)
    }
    if (caillot.current) {
      const k = variante === 'athero' ? lisse(3, 3.8, s) : 0
      caillot.current.scale.set(0.6 * k + 0.0001, 0.3 * k + 0.0001, 0.4 * k + 0.0001)
    }
    if (paroi.current && variante === 'anevrisme') paroi.current.rotation.x = s > 3.6 ? Math.sin(t * 20) * 0.004 : 0
  })
  return (
    <group rotation={[0.25, -0.5, 0]} scale={0.72}>
      <mesh ref={paroi}><meshPhysicalMaterial color="#C46257" roughness={0.5} transparent opacity={0.38} side={DoubleSide} depthWrite={false} /></mesh>
      <mesh ref={plaque} position={[0, 0.5, 0]}><sphereGeometry args={[1, 28, 18]} /><meshPhysicalMaterial color="#E8C24A" roughness={0.6} clearcoat={0.3} /></mesh>
      <mesh ref={caillot} position={[0.1, 0.12, 0]}><sphereGeometry args={[1, 20, 14]} /><meshPhysicalMaterial color="#5E1414" roughness={0.7} /></mesh>
      <Flux courbes={lumieres} n={9} vitesse={0.3} couleur="#B3241C" r={0.05} pouls={1.5} />
    </group>
  )
}
