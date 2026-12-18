import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Edges, Html } from '@react-three/drei'
import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, MeshPhysicalMaterial, Quaternion, SphereGeometry, Vector3, type Group } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { CERV, CERV_COUCHES, GRIMPEE, PURKINJE, Y_PURKINJE } from '@/sim/cervelet'
import type { SimModel } from '@/sim/engine'

/**
 * Le décor du cortex cérébelleux, dans le même bloc de verre que le cortex
 * cérébral : trois couches au lieu de six. Il dessine ce que la simulation
 * ne montre pas : l'éventail plat de chaque cellule de Purkinje (tendu dans le
 * plan x-y, en travers des fibres parallèles qui courent selon z), son axone
 * vers la substance blanche, une fibre grimpante enroulée sur un éventail et
 * des fibres moussues terminées en rosettes. Rien n'intercepte le pointeur.
 */

const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const HAUT = new Vector3(0, 1, 0)

function segment(a: Vector3, b: Vector3, r0: number, r1: number) {
  const d = b.clone().sub(a)
  const g = new CylinderGeometry(r1, r0, d.length(), 6, 1, true)
  g.applyQuaternion(new Quaternion().setFromUnitVectors(HAUT, d.clone().normalize()))
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  return g.index ? g.toNonIndexed() : g
}
const seul = (g: BufferGeometry) => { const o = new BufferGeometry(); o.setAttribute('position', g.getAttribute('position')); return o }

/** L'éventail : un tronc qui monte, puis des branches qui se divisent dans le plan, jusqu'à la surface. */
export function eventail(graine: number, hauteur: number) {
  const parts: BufferGeometry[] = []
  const pousse = (p: Vector3, angle: number, long: number, r: number, n: number, k: number) => {
    const fin = p.clone().add(new Vector3(Math.sin(angle) * long, Math.cos(angle) * long, (hasard(k, graine) - 0.5) * 0.6))
    if (fin.y > hauteur) fin.y = hauteur
    parts.push(segment(p, fin, r, r * 0.72))
    if (n >= 6 || fin.y >= hauteur - 0.2) return
    for (const s of [-1, 1]) pousse(fin, angle * 0.55 + s * (0.32 + 0.18 * hasard(k + s, graine)), long * 0.8, r * 0.72, n + 1, k * 2 + (s > 0 ? 1 : 0))
  }
  const soma = new SphereGeometry(2.1, 16, 12); soma.scale(1, 1.15, 0.9)
  parts.push(soma.toNonIndexed())
  const tronc = new Vector3(0, 4.2, 0)
  parts.push(segment(new Vector3(0, 1.6, 0), tronc, 0.95, 0.75))
  pousse(tronc, -0.5, 5.2, 0.65, 0, 1)
  pousse(tronc, 0.5, 5.2, 0.65, 0, 2)
  const g = mergeGeometries(parts.map(seul)); g.computeVertexNormals()
  return g
}

function Purkinje({ x, z, graine, couleur, eclat }: { x: number; z: number; graine: number; couleur: string; eclat: { current: number } }) {
  const geo = useMemo(() => eventail(graine, CERV.Y0 - 0.8 - Y_PURKINJE), [graine])
  const mat = useMemo(() => new MeshPhysicalMaterial({ color: couleur, roughness: 0.45, sheen: 0.5, emissive: '#F2C14E', emissiveIntensity: 0 }), [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { mat.color.set(couleur) }, [couleur])
  useFrame(() => { mat.emissiveIntensity = Math.min(1, eclat.current) * 0.9 })
  // l'axone descend jusqu'à la substance blanche, gainé
  const axone = useMemo(() => new CatmullRomCurve3([new Vector3(0, -1.8, 0), new Vector3(0.6, -10, 0.3), new Vector3(-0.4, -20, -0.2), new Vector3(0.3, -(Y_PURKINJE + CERV.BLANC - 2), 0)]), [])
  return (
    <group position={[x, Y_PURKINJE, z]}>
      <mesh geometry={geo} material={mat} />
      <mesh><tubeGeometry args={[axone, 30, 0.35, 6, false]} /><meshStandardMaterial color="#F3EFE6" roughness={0.4} /></mesh>
    </group>
  )
}

export function CerveletDecor({ model, gene }: { model: SimModel; gene: string | null }) {
  const racine = useRef<Group>(null)
  const { W, D, Y0, BLANC } = CERV
  const bas = CERV_COUCHES[2].bas
  const purk = useMemo(() => model.cells.filter((c) => c.type === 'purkinje'), [model])
  const geneDef = gene ? model.genes?.find((g) => g.key === gene) : null
  const eclats = useMemo(() => PURKINJE.map(() => ({ current: 0 })), [])
  const grimpe = useRef<Group>(null)
  useFrame(() => {
    const r = racine.current
    if (r && !r.userData.muet) { r.traverse((o) => { o.raycast = () => {} }); r.userData.muet = true }
    purk.forEach((c, i) => { eclats[i].current = (c.data.depuisCS ?? 9) < 0.7 ? 1 - (c.data.depuisCS ?? 0) / 0.7 : 0 })
    // la fibre grimpante s'allume avec le pic complexe de sa cellule
    const c = purk[GRIMPEE]
    const on = c && (c.data.depuisCS ?? 9) < 0.7
    grimpe.current?.traverse((o) => { const m = (o as unknown as { material?: { emissiveIntensity: number } }).material; if (m) m.emissiveIntensity = on ? 1.2 : 0.25 })
  })

  // fibre grimpante : monte de la substance blanche et s'enroule sur l'éventail
  const [gx, gz] = PURKINJE[GRIMPEE]
  const grimpante = useMemo(() => {
    const pts = [new Vector3(gx - 6, bas - BLANC - 4, gz + 2), new Vector3(gx - 4, bas, gz + 1.5), new Vector3(gx - 1.5, Y_PURKINJE - 2, gz + 1)]
    for (let i = 0; i <= 14; i++) { const y = Y_PURKINJE + 2 + i * 1.6; pts.push(new Vector3(gx + Math.sin(i * 1.4) * 1.1, y, gz + Math.cos(i * 1.4) * 0.9)) }
    return new CatmullRomCurve3(pts)
  }, [gx, gz, bas, BLANC])
  // fibres moussues : de la substance blanche jusqu'aux rosettes, parmi les grains
  const moussues = useMemo(() => [[-30, -10, 16], [4, 12, 20], [30, -6, 14]].map(([x, z, y]) => ({
    courbe: new CatmullRomCurve3([new Vector3(x - 3, bas - BLANC - 4, z), new Vector3(x - 1, bas + 2, z), new Vector3(x, y, z)]), bout: new Vector3(x, y, z),
  })), [bas, BLANC])

  return (
    <group ref={racine}>
      <Amorce />
      {CERV_COUCHES.map((c, i) => (
        <mesh key={i} position={[0, (c.haut + c.bas) / 2, 0]} renderOrder={-1}>
          <boxGeometry args={[W, c.haut - c.bas, D]} />
          <meshPhysicalMaterial color={i === 0 ? '#F7EEE6' : i === 1 ? '#DCD3F2' : '#E6EBDA'} transparent opacity={0.24} roughness={0.6} depthWrite={false} side={DoubleSide} />
          <Edges color="#B99C8C" />
        </mesh>
      ))}
      <mesh position={[0, bas - BLANC / 2, 0]} renderOrder={-1}>
        <boxGeometry args={[W, BLANC, D]} />
        <meshPhysicalMaterial color="#EFE6D2" transparent opacity={0.5} depthWrite={false} />
        <Edges color="#C2AE8A" />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={'f' + i} position={[0, bas - 1.4 - (i % 3) * 2.4, -D / 2 + 4 + i * 4]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.45, 0.45, W - 2, 8]} />
          <meshStandardMaterial color="#F4ECD6" roughness={0.5} transparent opacity={0.8} />
        </mesh>
      ))}
      <mesh position={[0, Y0 + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#E9C6B8" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      {PURKINJE.map(([x, z], i) => {
        const c = purk[i]
        const exprime = geneDef && c ? (c.expr[geneDef.key] ?? 0) > 0.5 : true
        const couleur = geneDef ? (exprime ? geneDef.color : '#DDD8D1') : '#9E8EE0'
        return <Purkinje key={i} x={x} z={z} graine={i * 5 + 3} couleur={couleur} eclat={eclats[i]} />
      })}
      <group ref={grimpe}>
        <mesh><tubeGeometry args={[grimpante, 120, 0.42, 6, false]} /><meshStandardMaterial color="#D4542A" emissive="#D4542A" emissiveIntensity={0.25} /></mesh>
      </group>
      {moussues.map((m, i) => (
        <group key={'m' + i}>
          <mesh><tubeGeometry args={[m.courbe, 24, 0.5, 6, false]} /><meshStandardMaterial color="#3E8F84" roughness={0.5} /></mesh>
          <mesh position={m.bout}><icosahedronGeometry args={[1.5, 1]} /><meshStandardMaterial color="#3E8F84" roughness={0.6} /></mesh>
        </group>
      ))}
      {CERV_COUCHES.map((c, i) => (
        <Html key={'n' + i} position={[-W / 2 - 3, (c.haut + c.bas) / 2, D / 2]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <span style={{ fontFamily: "'Spline Sans Mono', monospace", fontSize: 12, color: '#4A514E', whiteSpace: 'nowrap', display: 'block', transform: 'translateX(-50%)' }}>{c.nom}</span>
        </Html>
      ))}
      <Etiquette position={[-W / 2 + 16, bas - BLANC / 2, D / 2 + 1]}>substance blanche</Etiquette>
      <Etiquette position={[W / 2 - 12, Y0 + 3, D / 2]}>surface (pie-mère)</Etiquette>
      <Etiquette position={[gx - 8, bas - BLANC - 7, gz + 2]} couleur="#B8431F">↑ fibre grimpante (olive inférieure)</Etiquette>
      <Etiquette position={[8, bas - BLANC - 7, 12]} couleur="#2F6F66">↑ fibres moussues (moelle, pont)</Etiquette>
      <Etiquette position={[PURKINJE[3][0] + 6, bas - BLANC - 3, PURKINJE[3][1] + 8]} couleur="#5B4BB0">↓ vers les noyaux profonds</Etiquette>
      <Etiquette position={[PURKINJE[2][0] + 2, Y0 - 3, D / 2 + 1]}>fibres parallèles (le long de la lamelle)</Etiquette>
    </group>
  )
}
