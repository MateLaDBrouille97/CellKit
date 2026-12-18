import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Titres } from '@/components/Parcours3D'
import { CatmullRomCurve3, Color, DoubleSide, Object3D, TubeGeometry, Vector3, type Group, type InstancedMesh, type Mesh, type MeshStandardMaterial } from 'three'

/**
 * L'appareil génital masculin (schéma) : testicule ouvert sur ses tubes
 * séminifères, épididyme, canal déférent, vésicule séminale, prostate, et
 * le tube séminifère vu en coupe pour la spermatogenèse. Les scènes de
 * pathologie réutilisent ces pièces.
 */
export interface Pilote { current: number }
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Les tubes séminifères pelotonnés : des boucles serrées dans la moitié ouverte du testicule. */
function useTubes() {
  return useMemo(() => Array.from({ length: 9 }).map((_, k) => {
    const pts: Vector3[] = []
    for (let i = 0; i <= 40; i++) {
      const t = i / 40
      const y = -0.85 + 1.7 * (k + 0.5) / 9
      pts.push(new Vector3(Math.sin(t * Math.PI * 6) * 0.45 * Math.sqrt(1 - y * y), y + Math.sin(t * 20) * 0.04, 0.15 + Math.cos(t * Math.PI * 6) * 0.12))
    }
    return new CatmullRomCurve3(pts)
  }), [])
}

/** Vue d'ensemble : testicule, épididyme, déférent, vésicule séminale, prostate. */
export function Masculin3D({ petit = false, masse = 0, nodule = 0, fibrose = 0 }: { petit?: boolean; masse?: number; nodule?: number; fibrose?: number }) {
  const tubes = useTubes()
  const deferent = useMemo(() => new CatmullRomCurve3([
    new Vector3(-0.55, -0.9, -0.2), new Vector3(-0.8, -0.2, -0.3), new Vector3(-0.9, 1.2, -0.2), new Vector3(-0.4, 2.3, 0), new Vector3(0.5, 2.6, 0.1), new Vector3(1.2, 2.2, 0.1),
  ]), [])
  const epididyme = useMemo(() => new CatmullRomCurve3([
    new Vector3(-0.2, 1.0, -0.45), new Vector3(-0.6, 0.6, -0.5), new Vector3(-0.7, 0.0, -0.45), new Vector3(-0.6, -0.6, -0.35), new Vector3(-0.55, -0.9, -0.2),
  ]), [])
  const s = petit ? 0.6 : 1
  const tubeCouleur = new Color('#E9B7A2').lerp(new Color('#C9C3B6'), fibrose)
  return (
    <group position={[-0.6, -0.6, 0]}>
      <group scale={[0.72 * s, 1 * s, 0.62 * s]}>
        {/* l'albuginée, ouverte à l'avant */}
        <mesh><sphereGeometry args={[1, 40, 28, Math.PI * 0.85, Math.PI * 1.3]} /><meshPhysicalMaterial color="#EFE7E0" roughness={0.6} side={DoubleSide} /></mesh>
        {tubes.map((c, i) => (
          <mesh key={i}><tubeGeometry args={[c, 120, 0.05, 8, false]} /><meshStandardMaterial color={tubeCouleur} roughness={0.5} /></mesh>
        ))}
        {masse > 0 && (
          <mesh position={[0.2, -0.25, 0.25]} scale={0.25 + 0.45 * masse}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#F2EEE4" roughness={0.7} /></mesh>
        )}
      </group>
      <mesh><tubeGeometry args={[epididyme, 40, 0.13, 10, false]} /><meshPhysicalMaterial color="#D9A08F" roughness={0.55} /></mesh>
      <mesh><tubeGeometry args={[deferent, 60, 0.05, 8, false]} /><meshPhysicalMaterial color="#E3C2B4" roughness={0.5} /></mesh>
      {/* la vésicule séminale et la prostate, sous la vessie (non montrée) */}
      <mesh position={[1.55, 2.55, -0.15]} rotation={[0, 0, 0.9]} scale={[0.5, 0.17, 0.2]}><sphereGeometry args={[1, 20, 14]} /><meshPhysicalMaterial color="#D7B49B" roughness={0.6} /></mesh>
      <group position={[1.25, 1.85, 0.1]}>
        <mesh scale={[0.42, 0.33, 0.35]}><sphereGeometry args={[1, 28, 20]} /><meshPhysicalMaterial color="#C98E7A" roughness={0.6} /></mesh>
        {nodule > 0 && <mesh position={[0.18, -0.08, 0.22]} scale={0.06 + 0.16 * nodule}><sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color="#F0E6D2" roughness={0.7} /></mesh>}
      </group>
    </group>
  )
}

/* ============================================= le tube séminifère en coupe */

const STADES = ['spermatogonie', 'spermatocyte I', 'spermatocytes II', 'spermatides', 'spermatozoïdes'] as const

const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
/** Rayons du tube : membrane basale, lumière ; épaisseur de la tranche. */
const RB = 1.72, RL = 0.42, EP = 0.56

/** Une couche de cellules de même type, en instances : corps + noyau, posés en volume dans la tranche. */
function Couche({ n, r, dr, taille, allonge = 1, couleur, noyau, tn = 0.55, decal = 0, graine, visible = true }: {
  n: number; r: number; dr: number; taille: number; allonge?: number; couleur: string; noyau: string; tn?: number; decal?: number; graine: number; visible?: boolean
}) {
  const corps = useRef<InstancedMesh>(null)
  const noyaux = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const o = new Object3D()
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hasard(i, graine) * 0.25
      const rr = r + (hasard(i, graine + 1) - 0.5) * dr
      const z = (hasard(i, graine + 2) - 0.5) * (EP - 0.12)
      const t = taille * (0.85 + 0.3 * hasard(i, graine + 3))
      o.position.set(Math.cos(a) * rr, Math.sin(a) * rr, z)
      o.rotation.set(0, 0, a)
      o.scale.set(t * allonge, t, t)
      o.updateMatrix(); corps.current?.setMatrixAt(i, o.matrix)
      // le noyau, un peu vers la base ou vers la lumière selon le type, et vers l'avant pour se voir
      o.position.set(Math.cos(a) * (rr + decal * t), Math.sin(a) * (rr + decal * t), z + t * 0.62)
      o.scale.set(t * tn * allonge, t * tn, t * tn)
      o.updateMatrix(); noyaux.current?.setMatrixAt(i, o.matrix)
    }
    if (corps.current) corps.current.instanceMatrix.needsUpdate = true
    if (noyaux.current) noyaux.current.instanceMatrix.needsUpdate = true
  }, [n, r, dr, taille, allonge, tn, decal, graine])
  return (
    <group visible={visible}>
      <instancedMesh ref={corps} args={[undefined, undefined, n]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color={couleur} roughness={0.55} clearcoat={0.25} /></instancedMesh>
      <instancedMesh ref={noyaux} args={[undefined, undefined, n]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={noyau} roughness={0.35} /></instancedMesh>
    </group>
  )
}

/**
 * Une tranche de tube séminifère, vue en volume. De la paroi vers la lumière :
 * membrane basale et cellules myoïdes, spermatogonies, (barrière
 * hémato-testiculaire), spermatocytes I, spermatides rondes puis allongées,
 * spermatozoïdes libérés. Les cellules de Sertoli traversent toute
 * l'épaisseur. Dehors, l'interstitium : capillaires et cellules de Leydig.
 * `v` : jours depuis l'entrée en spermatogenèse (0 à 64). La cohorte suivie
 * est en couleur vive ; les autres générations, en pâle, coexistent en couches.
 * `arret` : stade auquel la lignée s'arrête (0 = plus de cellules germinales,
 * 5 = pas d'arrêt). `fibrose` : paroi épaissie, tube vidé (Klinefelter).
 */
export function TubeSeminifere({ v, arret = 5, fibrose = 0, titres = true }: { v: Pilote; arret?: number; fibrose?: number; titres?: boolean }) {
  const cohorte = useRef<Group>(null)
  const tranche = useRef<Group>(null)
  const N = 12
  const germes = arret > 0 && fibrose < 0.5
  const paroi = 0.09 + 0.22 * fibrose
  const couleurEpi = useMemo(() => new Color('#F4E4DA').lerp(new Color('#E4DDD3'), fibrose), [fibrose])
  // la queue des spermatozoïdes dans la lumière : des filaments qui ondulent
  const queues = useMemo(() => Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * Math.PI * 2 + hasard(i, 9) * 0.2
    const z = (hasard(i, 10) - 0.5) * (EP - 0.15)
    const pts = Array.from({ length: 8 }, (_, k) => new Vector3(Math.cos(a) * (0.66 - k * 0.07), Math.sin(a) * (0.66 - k * 0.07), z))
    return { a, z, geo: new TubeGeometry(new CatmullRomCurve3(pts), 16, 0.009, 4, false) }
  }), [])
  // les capillaires de l'interstitium, et les cellules de Leydig groupées autour
  const capillaires = useMemo(() => [[2.25, 1.0], [-2.15, -1.05], [0.75, -2.25], [-1.0, 2.2]].map(([x, y], i) => ({
    x, y, geo: new TubeGeometry(new CatmullRomCurve3([new Vector3(x - 0.5, y + 0.25, -0.3), new Vector3(x, y, 0.05), new Vector3(x + 0.45, y - 0.3, -0.2)].map((p) => p.applyAxisAngle(new Vector3(0, 0, 1), i * 0.4))), 20, 0.06, 8, false),
  })), [])

  useFrame(({ clock }) => {
    const j = v.current, t = clock.elapsedTime
    if (tranche.current) tranche.current.rotation.y = Math.sin(t * 0.25) * 0.12
    const g = cohorte.current
    if (!g) return
    g.visible = germes
    // le stade atteint par la cohorte au jour j (≈ 16 jours par stade)
    const st = Math.min(arret === 5 ? 4.99 : Math.max(0, arret - 0.01), j / 16)
    const k = Math.floor(st)
    // nombre de cellules filles : 1, puis 2 après la méiose I, 4 après la méiose II
    const filles = st < 1.85 ? 1 : st < 2.25 ? 2 : 4
    const lib = lisse(4.45, 4.95, st) // libération dans la lumière
    g.children.forEach((c, i) => {
      const lignee = i % N, f = Math.floor(i / N)
      const a0 = (lignee / N) * Math.PI * 2 + 0.13
      c.visible = f < filles
      if (!c.visible) return
      const ecart = filles === 1 ? 0 : (f - (filles - 1) / 2) * 0.09
      const r = 1.56 - 1.06 * lisse(0, 4.4, st) - 0.42 * lib
      const a = a0 + ecart * (1 + 0.6 * lib) + lib * 0.1 * Math.sin(t * 3 + i)
      c.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.16 + (f % 2) * 0.05)
      c.rotation.z = a
      const corps = c.children[0] as Mesh, noyau = c.children[1] as Mesh, queue = c.children[2] as Mesh
      const tailles = [0.12, 0.19, 0.14, 0.085, 0.06]
      const tt = tailles[k] + (tailles[Math.min(4, k + 1)] - tailles[k]) * (st - k)
      const allong = lisse(3.1, 4.1, st)
      // le corps cellulaire se réduit quand la spermatide s'allonge (le cytoplasme est éliminé)
      corps.scale.set(tt * (1 + 0.4 * allong), tt * (1 - 0.35 * allong), tt)
      corps.visible = st < 4.3
      ;(corps.material as MeshStandardMaterial).color.set(['#C59BDD', '#A77BC4', '#8E6AB8', '#6C86C4', '#3A6FB0'][k])
      // le noyau se compacte en tête allongée, pointée vers la paroi
      noyau.position.set(0.02 * allong, 0, tt * 0.4 * (1 - allong))
      noyau.scale.set(tt * (0.6 + 0.55 * allong), tt * (0.6 - 0.25 * allong), tt * (0.6 - 0.2 * allong))
      ;(noyau.material as MeshStandardMaterial).color.set(allong > 0.5 ? '#21457A' : ['#5B3D86', '#4E2F78', '#45306E', '#2F4F8C', '#21457A'][k])
      // le flagelle pousse vers la lumière puis bat
      queue.visible = st > 3.4
      const lq = 0.5 * lisse(3.4, 4.3, st)
      queue.scale.set(1, Math.max(0.01, lq), 1)
      queue.position.set(-lq / 2 - 0.05, 0, 0)
      queue.rotation.z = Math.PI / 2 + lib * 0.25 * Math.sin(t * 8 + i)
    })
  })

  return (
    <group position={[0, 0.3, 0]}>
      <group ref={tranche} rotation={[-0.18, 0, 0]}>
        {/* la paroi : membrane basale, cellules myoïdes ; elle s'épaissit dans la fibrose */}
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[RB + paroi, RB + paroi, EP, 96, 1, true]} /><meshPhysicalMaterial color={new Color('#D9B3A4').lerp(new Color('#CBC4B8'), fibrose)} roughness={0.55} side={DoubleSide} /></mesh>
        <mesh position={[0, 0, EP / 2]}><ringGeometry args={[RB, RB + paroi, 96]} /><meshPhysicalMaterial color={new Color('#E7C6B8').lerp(new Color('#D8D1C6'), fibrose)} roughness={0.6} side={DoubleSide} /></mesh>
        <mesh position={[0, 0, EP / 2 + 0.002]}><ringGeometry args={[RB - 0.012, RB + 0.012, 96]} /><meshStandardMaterial color="#B98575" /></mesh>
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2 + 0.2
          return <mesh key={`m${i}`} position={[Math.cos(a) * (RB + paroi * 0.55), Math.sin(a) * (RB + paroi * 0.55), EP / 2 + 0.01]} rotation={[0, 0, a + Math.PI / 2]} scale={[0.22, 0.03, 0.03]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#B87C6C" /></mesh>
        })}
        {/* le fond de la tranche : le cytoplasme des cellules de Sertoli qui remplit l'épithélium */}
        <mesh position={[0, 0, -EP / 2]}><ringGeometry args={[RL, RB, 96]} /><meshPhysicalMaterial color={couleurEpi} roughness={0.8} side={DoubleSide} /></mesh>
        <mesh position={[0, 0, -EP / 2 + 0.01]}><circleGeometry args={[RL, 48]} /><meshStandardMaterial color="#FBF4EF" /></mesh>
        {/* les cellules de Sertoli : des colonnes de la base à la lumière, noyau clair près de la base */}
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2 + 0.38
          const h = RB - RL - 0.15
          const rm = RL + 0.1 + h / 2
          return (
            <group key={`s${i}`} rotation={[0, 0, a]}>
              <mesh position={[rm, 0, -0.06]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.045, 0.13, h, 12]} /><meshPhysicalMaterial color="#F1DCCD" roughness={0.6} transparent opacity={0.92} /></mesh>
              <mesh position={[RB - 0.32, 0, 0.02]} scale={[0.13, 0.08, 0.07]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#D9C2B5" /></mesh>
              <mesh position={[RB - 0.32, 0, 0.09]} scale={0.022}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#6F4E44" /></mesh>
            </group>
          )
        })}
        {/* les générations qui coexistent, en couches de la base vers la lumière (en pâle) */}
        <Couche visible={germes && arret >= 1} n={40} r={1.58} dr={0.08} taille={0.095} couleur="#DCC6EA" noyau="#6B4E98" tn={0.62} graine={1} />
        <Couche visible={germes && arret >= 2} n={26} r={1.3} dr={0.14} taille={0.15} couleur="#D6C2EA" noyau="#8466B4" tn={0.62} graine={2} />
        <Couche visible={germes && arret >= 4} n={50} r={0.98} dr={0.14} taille={0.07} couleur="#CAD8F0" noyau="#4F70AE" tn={0.55} graine={3} />
        <Couche visible={germes && arret >= 5} n={48} r={0.66} dr={0.1} taille={0.07} allonge={1.9} couleur="#BFD0EC" noyau="#2E5596" tn={0.7} decal={0.35} graine={4} />
        {germes && arret >= 5 && queues.map((q, i) => <mesh key={`q${i}`} geometry={q.geo}><meshStandardMaterial color="#8FA6CC" /></mesh>)}
        {/* la barrière hémato-testiculaire : les jonctions serrées entre cellules de Sertoli, au-dessus des spermatogonies */}
        <mesh position={[0, 0, EP / 2 - 0.02]}><torusGeometry args={[1.44, 0.01, 6, 120]} /><meshStandardMaterial color="#8E6AB8" transparent opacity={0.8} /></mesh>

        {/* la cohorte suivie */}
        <group ref={cohorte}>
          {Array.from({ length: N * 4 }).map((_, i) => (
            <group key={i}>
              <mesh><sphereGeometry args={[1, 18, 14]} /><meshPhysicalMaterial color="#C59BDD" roughness={0.35} clearcoat={0.4} emissive="#3A2550" emissiveIntensity={0.12} /></mesh>
              <mesh><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#5B3D86" roughness={0.3} /></mesh>
              <mesh><cylinderGeometry args={[0.008, 0.004, 1, 5]} /><meshStandardMaterial color="#3A6FB0" /></mesh>
            </group>
          ))}
        </group>
      </group>

      {/* l'interstitium : capillaires et cellules de Leydig */}
      {capillaires.map((c, i) => (
        <group key={`c${i}`}>
          <mesh geometry={c.geo}><meshPhysicalMaterial color="#B83A35" roughness={0.4} clearcoat={0.4} /></mesh>
          {Array.from({ length: 4 }, (_, k) => (
            <group key={k} position={[c.x + (hasard(i * 4 + k, 5) - 0.5) * 0.5, c.y + (hasard(i * 4 + k, 6) - 0.5) * 0.5, 0.1]}>
              <mesh scale={0.13}><icosahedronGeometry args={[1, 1]} /><meshPhysicalMaterial color="#E9A53A" roughness={0.5} sheen={0.4} sheenColor="#FFE2A8" /></mesh>
              <mesh scale={0.05} position={[0, 0, 0.1]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#8A5A1E" /></mesh>
            </group>
          ))}
        </group>
      ))}

      {titres && <Titres items={[
        { pos: [-2.05, 1.35, 0], titre: 'Lame basale', sous: 'paroi du tube, cellules myoïdes' },
        { pos: [1.85, -1.5, 0], titre: 'Barrière hémato-testiculaire', sous: 'jonctions entre cellules de Sertoli' },
        { pos: [0.05, 0.05, 0.4], titre: 'Lumière du tube', sous: 'les spermatozoïdes y sont libérés' },
        { pos: [2.45, 1.4, 0], titre: 'Cellules de Leydig', sous: 'entre les tubes, près des capillaires : testostérone' },
        { pos: [-1.55, -1.95, 0], titre: 'En couleur : la cohorte suivie', sous: 'en pâle : les générations suivantes et précédentes' },
        { pos: [-2.3, 0.1, 0], titre: 'Cellules de Sertoli', sous: 'de la paroi à la lumière, elles nourrissent la lignée' },
      ]} />}
    </group>
  )
}

export const NOMS_STADES = STADES
