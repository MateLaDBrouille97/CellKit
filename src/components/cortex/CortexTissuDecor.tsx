import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Edges, Html } from '@react-three/drei'
import { CatmullRomCurve3, DoubleSide, MeshPhysicalMaterial, Vector3, type Group } from 'three'
import { construisNeurone } from '@/components/NeuroneRealiste'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { AIRES, BLOC, CAPILLAIRES, capX, coucheHaut, type Aire } from '@/sim/cortex'
import type { SimModel } from '@/sim/engine'

/**
 * Le décor du tissu « Cortex » : le même bloc de verre à six couches que la
 * page Cortex moteur, dans les unités de la simulation. Les cellules, leurs
 * axones, la myéline et les étincelles restent ceux de la simulation ; le
 * décor ajoute ce qui ne bouge pas (couches, substance blanche, capillaires)
 * et l'arbre complet de chaque neurone pyramidal (dendrites, axone gainé),
 * dont le corps simulé, coloré par type ou par gène, occupe le soma.
 * Rien ici n'intercepte le pointeur : survol et clic restent aux cellules.
 */

const NUMEROS = ['I', 'II', 'III', 'IV', 'V', 'VI']

function Pyramidal({ x, y, z, taille, graine, couleur, gaine = '#F3EFE6' }: { x: number; y: number; z: number; taille: number; graine: number; couleur: string; gaine?: string }) {
  const g = useMemo(() => construisNeurone(graine), [graine])
  const mat = useMemo(() => new MeshPhysicalMaterial({ color: couleur, roughness: 0.45, sheen: 0.6, sheenColor: '#F4ECF7' }), [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { mat.color.set(couleur) }, [couleur])
  return (
    <group position={[x, y, z]} scale={taille}>
      <mesh geometry={g.corps} material={mat} />
      <mesh geometry={g.gaine}><meshPhysicalMaterial color={gaine} roughness={0.35} clearcoat={0.4} /></mesh>
      <mesh geometry={g.term}><meshStandardMaterial color="#E3B53E" roughness={0.4} /></mesh>
    </group>
  )
}

export function CortexTissuDecor({ model, gene, aire = 'moteur' }: { model: SimModel; gene: string | null; aire?: Aire }) {
  const A = AIRES[aire]
  const racine = useRef<Group>(null)
  const { W, D, Y0, H, BLANC } = BLOC
  const bas = Y0 - H
  const bandes = A.h.map((f, i) => ({ haut: coucheHaut(i, A.h), ep: f * H }))
  // la fibre qui monte du thalamus et s'ouvre dans la couche où elle arrive
  const [ci, cf] = A.entree
  const yEntree = bandes[ci].haut - bandes[ci].ep * cf
  const thalamus = useMemo(() => new CatmullRomCurve3([
    new Vector3(-6, bas - BLANC - 6, 16), new Vector3(-6.5, bas - BLANC / 2, 16), new Vector3(-5.5, bas + 6, 15), new Vector3(-5, yEntree, 15),
  ]), [bas, BLANC, yEntree])
  const branches = useMemo(() => [-1, 1].flatMap((s) => [0.6, 1].map((k) => new CatmullRomCurve3([
    new Vector3(-5, yEntree, 15), new Vector3(-5 + s * 5 * k, yEntree + 1.2, 15 - k * 2), new Vector3(-5 + s * 11 * k, yEntree - 0.6, 15 - k * 4),
  ]))), [yEntree])
  const capillaires = useMemo(() => CAPILLAIRES.map((_, k) => {
    const pts = Array.from({ length: 9 }, (_, i) => { const y = Y0 + 1 - (H + BLANC + 2) * i / 8; return new Vector3(capX(k, y), y, CAPILLAIRES[k][1]) })
    return new CatmullRomCurve3(pts)
  }), [Y0, H, BLANC])
  // les pyramidaux sont fixes : on les lit une fois
  const pyramidaux = useMemo(() => model.cells.filter((c) => c.type === 'pyramidal'), [model])
  const geneDef = gene ? model.genes?.find((g) => g.key === gene) : null

  // le décor ne doit jamais prendre le pointeur aux cellules
  useFrame(() => {
    const r = racine.current
    if (!r || r.userData.muet) return
    r.traverse((o) => { o.raycast = () => {} })
    r.userData.muet = true
  })

  return (
    <group ref={racine}>
      <Amorce />
      {bandes.map((b, i) => (
        <mesh key={i} position={[0, b.haut - b.ep / 2, 0]} renderOrder={-1}>
          <boxGeometry args={[W, b.ep, D]} />
          <meshPhysicalMaterial color={i === 3 ? '#B9CCF0' : i === 4 ? '#F2BCA6' : i % 2 ? '#F1DCD0' : '#F7E9E1'} transparent opacity={i === 3 || i === 4 ? 0.26 : 0.2} roughness={0.6} depthWrite={false} side={DoubleSide} />
          <Edges color="#B99C8C" />
        </mesh>
      ))}
      {/* substance blanche : les axones gainés qui quittent le cortex */}
      <mesh position={[0, bas - BLANC / 2, 0]} renderOrder={-1}>
        <boxGeometry args={[W, BLANC, D]} />
        <meshPhysicalMaterial color="#EFE6D2" transparent opacity={0.5} depthWrite={false} />
        <Edges color="#C2AE8A" />
      </mesh>
      {/* des faisceaux d'axones gainés qui courent dans la substance blanche */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={'f' + i} position={[0, bas - 1.4 - (i % 3) * 2.4, -D / 2 + 4 + i * 4]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.45, 0.45, W - 2, 8]} />
          <meshStandardMaterial color="#F4ECD6" roughness={0.5} transparent opacity={0.8} />
        </mesh>
      ))}
      {A.gennari && (
        <>
          {/* la strie de Gennari : des axones myélinisés qui courent à plat dans la couche IV */}
          <mesh position={[0, bandes[3].haut - bandes[3].ep * 0.38, 0]}>
            <boxGeometry args={[W - 0.4, bandes[3].ep * 0.12, D - 0.4]} />
            <meshStandardMaterial color="#FFFFFF" transparent opacity={0.72} depthWrite={false} roughness={0.5} />
          </mesh>
          <Etiquette position={[W / 2 - 13, bandes[3].haut - bandes[3].ep * 0.38, D / 2 + 1]}>strie de Gennari</Etiquette>
        </>
      )}
      <mesh><tubeGeometry args={[thalamus, 40, 0.55, 8, false]} /><meshStandardMaterial color="#D4542A" emissive="#D4542A" emissiveIntensity={0.35} /></mesh>
      {branches.map((b, i) => <mesh key={'b' + i}><tubeGeometry args={[b, 16, 0.32, 6, false]} /><meshStandardMaterial color="#D4542A" emissive="#D4542A" emissiveIntensity={0.35} /></mesh>)}
      <Etiquette position={[-6, bas - BLANC - 8, 16]} couleur="#B8431F">{`↑ du thalamus (${A.thalamus})`}</Etiquette>
      {/* pie-mère, sur le dessus */}
      <mesh position={[0, Y0 + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#E9C6B8" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      {capillaires.map((c, i) => (
        <mesh key={'c' + i}>
          <tubeGeometry args={[c, 60, 0.75, 10, false]} />
          <meshStandardMaterial color="#C0574B" roughness={0.4} transparent opacity={0.55} depthWrite={false} />
        </mesh>
      ))}
      {pyramidaux.map((c, k) => {
        const exprime = geneDef ? (c.expr[geneDef.key] ?? 0) > 0.5 : true
        // la gaine appartient à l'oligodendrocyte : en MBP, elle s'allume, pas le neurone
        const couleur = geneDef ? (exprime ? geneDef.color : '#DDD8D1') : '#A48CDF'
        return <Pyramidal key={c.id} x={c.x} y={c.y} z={c.z} taille={c.data.taille ?? 8} graine={k * 3 + 2} couleur={couleur}
          gaine={geneDef?.key === 'MBP' ? geneDef.color : '#F3EFE6'} />
      })}
      {bandes.map((b, i) => (
        <Html key={'n' + i} position={[-W / 2 - 4, b.haut - b.ep / 2, D / 2]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <span style={{ fontFamily: "'Spline Sans Mono', monospace", fontSize: 13, color: '#4A514E' }}>{NUMEROS[i]}</span>
        </Html>
      ))}
      <Etiquette position={[-W / 2 + 16, bas - BLANC / 2, D / 2 + 1]}>substance blanche</Etiquette>
      <Etiquette position={[W / 2 - 12, Y0 + 3, D / 2]}>surface (pie-mère)</Etiquette>
      <Etiquette position={[capX(2, Y0 + 6), Y0 + 6, CAPILLAIRES[2][1]]} couleur="#B8431F">capillaire</Etiquette>
    </group>
  )
}
