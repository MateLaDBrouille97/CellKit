import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Edges } from '@react-three/drei'
import { CatmullRomCurve3, DoubleSide, MeshPhysicalMaterial, Vector3, type Group } from 'three'
import { construisNeurone } from '@/components/NeuroneRealiste'
import { Amorce, Etiquette, Lueur } from '@/components/cortex/Cortex3D'
import { COURBE_CA, COURBE_GD, HILE, HIPPO, U_CA } from '@/sim/hippocampe'
import type { SimCell, SimModel } from '@/sim/engine'

/**
 * Le décor de l'hippocampe : une tranche transversale dans un bloc de verre.
 * La couche des pyramidaux (corne d'Ammon, en C) et celle des grains (gyrus
 * denté, en V) sont des rubans ; chaque pyramidal est dessiné en entier, sa
 * dendrite apicale tournée vers l'intérieur du C. La voie perforante arrive
 * du cortex entorhinal, et une salve parcourt le circuit trisynaptique.
 * Rien n'intercepte le pointeur.
 */

const CENTRE = new Vector3(4, 30, 0)

function Pyramidal({ c, graine, couleur }: { c: SimCell; graine: number; couleur: string }) {
  const g = useMemo(() => construisNeurone(graine), [graine])
  const mat = useMemo(() => new MeshPhysicalMaterial({ color: couleur, roughness: 0.45, sheen: 0.6, sheenColor: '#F4ECF7' }), [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { mat.color.set(couleur) }, [couleur])
  const d = CENTRE.clone().sub(new Vector3(c.x, c.y, 0))
  return (
    <group position={[c.x, c.y, c.z]} rotation={[0, 0, Math.atan2(-d.x, d.y)]} scale={8}>
      <mesh geometry={g.corps} material={mat} />
      <mesh geometry={g.gaine}><meshPhysicalMaterial color="#F3EFE6" roughness={0.35} /></mesh>
      <mesh geometry={g.term}><meshStandardMaterial color="#E3B53E" roughness={0.4} /></mesh>
    </group>
  )
}

export function HippocampeDecor({ model, gene }: { model: SimModel; gene: string | null }) {
  const racine = useRef<Group>(null)
  const { W, D, Y0, BAS } = HIPPO
  const pyramidaux = useMemo(() => model.cells.filter((c) => c.type === 'ca1' || c.type === 'ca3'), [model])
  const geneDef = gene ? model.genes?.find((g) => g.key === gene) : null

  const perforante = useMemo(() => new CatmullRomCurve3([[-54, 6], [-40, 12], [-20, 16], [-6, 20], [-3, 24]].map(([x, y]) => new Vector3(x, y, 5))), [])
  // la salve : cortex entorhinal → gyrus denté → (fibre moussue) CA3 → (Schaffer) CA1 → subiculum
  const circuit = useMemo(() => {
    const pts = [...perforante.getPoints(6), COURBE_GD.getPointAt(0.45).setZ(3), HILE.clone().setZ(2), COURBE_CA.getPointAt(0.93).setZ(2), COURBE_CA.getPointAt(0.75).setZ(3),
      new Vector3(4, 40, 4), COURBE_CA.getPointAt(0.3).setZ(3), COURBE_CA.getPointAt(0.12).setZ(3), COURBE_CA.getPointAt(0.01).setZ(3)]
    return new CatmullRomCurve3(pts)
  }, [perforante])
  const salve = useRef<Group>(null)
  useFrame(({ clock }) => {
    const r = racine.current
    if (r && !r.userData.muet) { r.traverse((o) => { o.raycast = () => {} }); r.userData.muet = true }
    const u = (clock.elapsedTime / 6) % 1
    salve.current?.position.copy(circuit.getPointAt(u))
  })
  const etiquetteCA = (u: number, decal: number) => { const p = COURBE_CA.getPointAt(u); const n = p.clone().sub(CENTRE).normalize().multiplyScalar(decal); return [p.x + n.x, p.y + n.y, D / 2 + 1] as [number, number, number] }

  return (
    <group ref={racine}>
      <Amorce />
      <mesh position={[0, (Y0 + BAS) / 2, 0]} renderOrder={-1}>
        <boxGeometry args={[W, Y0 - BAS, D]} />
        <meshPhysicalMaterial color="#F6ECE6" transparent opacity={0.22} roughness={0.6} depthWrite={false} side={DoubleSide} />
        <Edges color="#B99C8C" />
      </mesh>
      {/* les deux rubans de corps cellulaires */}
      <mesh><tubeGeometry args={[COURBE_CA, 80, 3.4, 12, false]} /><meshPhysicalMaterial color="#D9C9F2" transparent opacity={0.4} depthWrite={false} /></mesh>
      <mesh><tubeGeometry args={[COURBE_GD, 60, 2.6, 12, false]} /><meshPhysicalMaterial color="#CFE0BF" transparent opacity={0.5} depthWrite={false} /></mesh>
      {/* la voie perforante, du cortex entorhinal à la couche moléculaire du gyrus denté */}
      <mesh><tubeGeometry args={[perforante, 40, 0.6, 8, false]} /><meshStandardMaterial color="#D4542A" emissive="#D4542A" emissiveIntensity={0.3} /></mesh>
      <group ref={salve}><Lueur position={[0, 0, 0]} r={1.1} /></group>
      {pyramidaux.map((c, k) => {
        const exprime = geneDef ? (c.expr[geneDef.key] ?? 0) > 0.5 : true
        const couleur = geneDef ? (exprime ? geneDef.color : '#DDD8D1') : c.type === 'ca1' ? '#B6A2E6' : '#CDA3DF'
        return <Pyramidal key={c.id} c={c} graine={k * 3 + 4} couleur={couleur} />
      })}
      <Etiquette position={etiquetteCA(0.25, 9)} fort>CA1</Etiquette>
      <Etiquette position={etiquetteCA(U_CA.ca2 + 0.04, 9)} fort>CA2</Etiquette>
      <Etiquette position={etiquetteCA(0.78, 9)} fort>CA3</Etiquette>
      <Etiquette position={etiquetteCA(0.02, 8)}>subiculum</Etiquette>
      <Etiquette position={[-2, 8, D / 2 + 1]} fort>gyrus denté</Etiquette>
      <Etiquette position={[HILE.x, HILE.y, D / 2 + 1]}>hile</Etiquette>
      <Etiquette position={[-48, 2, D / 2 + 1]} couleur="#B8431F">cortex entorhinal → voie perforante</Etiquette>
      <Etiquette position={[33, 20, D / 2 + 1]} couleur="#4E7A3A">fibres moussues</Etiquette>
      <Etiquette position={[8, 44, D / 2 + 1]} couleur="#6B4FA8">collatérales de Schaffer</Etiquette>
    </group>
  )
}
