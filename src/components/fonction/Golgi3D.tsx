import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, Object3D, TubeGeometry, Vector3, type InstancedMesh } from 'three'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { hasard, lisse } from '@/components/repro/Lis3D'

/**
 * L'appareil de Golgi en coupe : le réticulum en bas, des vésicules qui
 * montent jusqu'à la face cis, cinq citernes de cis à trans, et à la sortie
 * trois routes : la membrane, le lysosome (étiquette mannose-6-phosphate),
 * la sécrétion (grains de sécrétion, où la proinsuline est coupée en insuline).
 * Les protéines montent de citerne en citerne et se couvrent de sucres.
 *
 * etape : 0 arrivée, 1 sucres, 2 progression, 3 tri, 4 proinsuline → insuline.
 * sansEtiquette : la phosphorylation du mannose manque ; les enzymes du
 * lysosome partent par la sécrétion.
 */

const o = new Object3D()
const col = new Color()
const N_CIT = 5
const Y_CIT = (k: number) => -1.2 + k * 0.62
const TEINTES = ['#E9C35A', '#E5AE47', '#DE9A3E', '#D48638', '#C77134']

function citerne(k: number) {
  const larg = 2.3 - Math.abs(k - 2) * 0.12
  const pts: Vector3[] = []
  for (let i = 0; i <= 24; i++) { const u = i / 24, x = -larg + u * 2 * larg; pts.push(new Vector3(x, Y_CIT(k) + 0.32 * (1 - ((x / larg) ** 2)), 0)) }
  return { geo: new TubeGeometry(new CatmullRomCurve3(pts), 60, 0.16, 12), larg }
}

/** Où se trouve une protéine à l'instant u (0 → 1) de son trajet, et vers quelle route. */
function trajet(u: number, route: number, i: number, out: Vector3) {
  const z = (hasard(i, 9) - 0.5) * 0.4
  if (u < 0.18) {
    // du réticulum à la face cis, dans une vésicule
    const k = u / 0.18
    out.set(-1.4 + hasard(i, 1) * 2.8, -2.5 + k * (Y_CIT(0) + 2.5 - 0.1), z)
  } else if (u < 0.72) {
    // de citerne en citerne
    const k = (u - 0.18) / 0.54, c = k * (N_CIT - 1)
    const x = -1.5 + hasard(i, 2) * 3
    out.set(x, Y_CIT(c) + 0.3 * (1 - (x / 2.3) ** 2), z)
  } else {
    // à la sortie : membrane (gauche, en haut), lysosome (droite), sécrétion (centre, en haut)
    const k = (u - 0.72) / 0.28
    const dep = new Vector3(-1 + hasard(i, 3) * 2, Y_CIT(N_CIT - 1) + 0.3, z)
    const fin = route === 0 ? new Vector3(-2.6, 2.9, 0) : route === 1 ? new Vector3(2.8, 1.6, 0) : new Vector3(0.2, 3.2, 0)
    out.copy(dep).lerp(fin, k)
  }
}

export function Golgi3D({ etape = 3, sansEtiquette = false, noms = true }: { etape?: number; sansEtiquette?: boolean; noms?: boolean }) {
  const cits = useMemo(() => Array.from({ length: N_CIT }, (_, k) => citerne(k)), [])
  const reticulum = useMemo(() => {
    const pts = [new Vector3(-2.8, -2.5, 0), new Vector3(-1, -2.8, 0), new Vector3(1, -2.45, 0), new Vector3(2.8, -2.75, 0)]
    return new TubeGeometry(new CatmullRomCurve3(pts), 60, 0.22, 12)
  }, [])
  const N = 36
  const prot = useRef<InstancedMesh>(null), vesic = useRef<InstancedMesh>(null), sucres = useRef<InstancedMesh>(null), m6p = useRef<InstancedMesh>(null)
  const pos = useMemo(() => new Vector3(), [])
  // 0 membrane, 1 lysosome, 2 sécrétion
  const routes = useMemo(() => Array.from({ length: N }, (_, i) => (i % 3) as 0 | 1 | 2), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (let i = 0; i < N; i++) {
      const u = (t * 0.05 + i / N) % 1
      // sans étiquette, les enzymes du lysosome (route 1) partent dehors avec la sécrétion
      const route = routes[i] === 1 && sansEtiquette ? 2 : routes[i]
      trajet(u, route, i, pos)
      const dansVesicule = u < 0.18 || u > 0.72
      o.position.copy(pos); o.rotation.set(0, 0, u * 6); o.scale.setScalar(0.07); o.updateMatrix()
      prot.current?.setMatrixAt(i, o.matrix)
      // couleur de la protéine selon sa destination, révélée au tri
      const dest = routes[i] === 0 ? '#2F7B49' : routes[i] === 1 ? '#7A5FA8' : '#B8431F'
      prot.current?.setColorAt(i, col.set(u > 0.6 ? dest : '#C9C1B4'))
      o.scale.setScalar(dansVesicule ? 0.17 : 0.0001); o.updateMatrix(); vesic.current?.setMatrixAt(i, o.matrix)
      vesic.current?.setColorAt(i, col.set(u < 0.18 ? '#9DB7D9' : route === 0 ? '#8FC79F' : route === 1 ? '#B7A3D9' : '#E7A08E'))
      // les sucres : 3 petites perles qui apparaissent de citerne en citerne
      for (let s = 0; s < 3; s++) {
        const vu = u > 0.2 + s * 0.15
        o.position.copy(pos).add(new Vector3(0.06 * Math.cos(s * 2.1), 0.08 + 0.03 * s, 0.06 * Math.sin(s * 2.1)))
        o.scale.setScalar(vu ? 0.03 : 0.0001); o.updateMatrix(); sucres.current?.setMatrixAt(i * 3 + s, o.matrix)
      }
      // l'étiquette du lysosome (mannose-6-phosphate) : posée dans les citernes cis, absente si la voie est en panne
      const etiq = routes[i] === 1 && !sansEtiquette && u > 0.3
      o.position.copy(pos).add(new Vector3(-0.09, -0.05, 0)); o.scale.setScalar(etiq ? 0.04 : 0.0001); o.updateMatrix(); m6p.current?.setMatrixAt(i, o.matrix)
    }
    for (const m of [prot.current, vesic.current, sucres.current, m6p.current]) {
      if (!m) continue
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  })
  // le grain de sécrétion : la proinsuline y est coupée (étape 4)
  const grain = useRef<InstancedMesh>(null)
  useFrame(({ clock }) => {
    if (!grain.current) return
    const k = etape >= 4 ? lisse(0, 1, (clock.elapsedTime * 0.3) % 1.4) : 0
    for (let i = 0; i < 6; i++) {
      // la chaîne unique (B-C-A) se sépare : insuline (B + A) d'un côté, peptide C de l'autre
      const c = i % 3
      o.position.set(0.2 + (c - 1) * 0.15 * (1 + k * (c === 1 ? 2.2 : 0.4)), 3.2 + (i < 3 ? 0.08 : -0.08) + (c === 1 ? 0.25 * k : 0), 0.05)
      o.scale.set(0.12, 0.05, 0.05); o.rotation.set(0, 0, 0); o.updateMatrix(); grain.current.setMatrixAt(i, o.matrix)
      grain.current.setColorAt(i, col.set(c === 1 ? '#E2B93B' : '#B8431F'))
    }
    grain.current.instanceMatrix.needsUpdate = true
    if (grain.current.instanceColor) grain.current.instanceColor.needsUpdate = true
  })
  const accent = (k: number) => (etape === 1 || etape === 2 ? 0.25 : 0) * (k / (N_CIT - 1))
  return (
    <group>
      <Amorce />
      <mesh geometry={reticulum}><meshPhysicalMaterial color="#3E7CB1" roughness={0.45} clearcoat={0.3} /></mesh>
      {cits.map((c, k) => (
        <mesh key={k} geometry={c.geo}><meshPhysicalMaterial color={TEINTES[k]} roughness={0.45} clearcoat={0.4} emissive={TEINTES[k]} emissiveIntensity={accent(k)} /></mesh>
      ))}
      <instancedMesh ref={vesic} args={[undefined, undefined, N]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#ffffff" transparent opacity={0.45} roughness={0.2} depthWrite={false} /></instancedMesh>
      <instancedMesh ref={prot} args={[undefined, undefined, N]}><icosahedronGeometry args={[1, 1]} /><meshPhysicalMaterial color="#ffffff" roughness={0.4} flatShading /></instancedMesh>
      <instancedMesh ref={sucres} args={[undefined, undefined, N * 3]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#5FA77A" /></instancedMesh>
      <instancedMesh ref={m6p} args={[undefined, undefined, N]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#E58A1F" emissive="#E58A1F" emissiveIntensity={0.4} /></instancedMesh>
      {/* les arrivées : la membrane, le lysosome, le grain de sécrétion */}
      <mesh position={[-2.6, 3.15, 0]} scale={[1.3, 0.08, 0.8]}><boxGeometry /><meshStandardMaterial color="#C98A64" /></mesh>
      <mesh position={[2.8, 1.6, 0]}><sphereGeometry args={[0.42, 24, 18]} /><meshPhysicalMaterial color="#8E6A9E" transparent opacity={0.55} roughness={0.3} /></mesh>
      <mesh position={[0.2, 3.2, 0]}><sphereGeometry args={[0.38, 24, 18]} /><meshPhysicalMaterial color="#F2C9B8" transparent opacity={0.4} roughness={0.3} depthWrite={false} /></mesh>
      <instancedMesh ref={grain} args={[undefined, undefined, 6]}><boxGeometry /><meshStandardMaterial color="#ffffff" /></instancedMesh>
      {noms && (
        <>
          <Etiquette position={[0, -3.15, 0]} couleur="#2E5C8A">Réticulum</Etiquette>
          <Etiquette position={[2.75, Y_CIT(0), 0]} couleur="#8A6A10">cis</Etiquette>
          <Etiquette position={[2.7, Y_CIT(2), 0]} couleur="#8A5A10">médian</Etiquette>
          <Etiquette position={[2.65, Y_CIT(4), 0]} couleur="#8A4A10">trans</Etiquette>
          <Etiquette position={[-2.6, 3.55, 0]} couleur="#2F7B49">vers la membrane</Etiquette>
          <Etiquette position={[2.8, 2.25, 0]} couleur="#5F4B8B">lysosome</Etiquette>
          <Etiquette position={[0.2, 3.85, 0]} couleur="#B8431F">grain de sécrétion</Etiquette>
        </>
      )}
    </group>
  )
}
