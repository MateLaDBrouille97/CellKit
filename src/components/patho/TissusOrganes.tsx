import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, Object3D, Vector3, type Group, type InstancedMesh, type Mesh, type MeshPhysicalMaterial } from 'three'
import { Etiquette } from '@/components/cortex/Cortex3D'
import { hasard, lisse, tubeR } from '@/components/repro/Lis3D'
import type { Pilote } from './PathoScene'

/**
 * Des tissus propres à chaque organe, à la place du bloc d'épithélium commun :
 * la peau (épiderme stratifié, derme, papilles, mélanocytes), le côlon
 * (cryptes, cellules caliciformes), l'estomac (cryptes gastriques, couche de
 * mucus), les bronches (épithélium cilié, mucus qui avance) et le rein
 * (tubules, capillaires). Chaque maladie y pose ce qu'elle change.
 * Repère : la surface du tissu vers +y, un bloc d'environ 4 × 2,6 × 1,2.
 */

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const o = new Object3D()

/** Pose une liste fixe de cellules en instances (une fois). */
function Fixes({ items, couleur, geo = 'sphere', rough = 0.5 }: { items: { p: [number, number, number]; s: [number, number, number]; r?: number }[]; couleur: string; geo?: 'sphere' | 'ico' | 'box'; rough?: number }) {
  const m = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    items.forEach((it, i) => { o.position.set(...it.p); o.rotation.set(0, 0, it.r ?? 0); o.scale.set(...it.s); o.updateMatrix(); m.current?.setMatrixAt(i, o.matrix) })
    if (m.current) m.current.instanceMatrix.needsUpdate = true
  }, [items])
  return (
    <instancedMesh ref={m} args={[undefined, undefined, items.length]}>
      {geo === 'sphere' ? <sphereGeometry args={[1, 12, 10]} /> : geo === 'ico' ? <icosahedronGeometry args={[1, 1]} /> : <boxGeometry />}
      <meshPhysicalMaterial color={couleur} roughness={rough} flatShading={geo === 'ico'} />
    </instancedMesh>
  )
}

/* ================================================================ la peau */

const LARG = 4, PROF = 1.1

export function TissuPeau({ v, variante }: { v: Pilote; variante: 'melanome' | 'psoriasis' | 'basal' }) {
  const ps = variante === 'psoriasis'
  // la jonction épiderme-derme ondule (crêtes) ; le psoriasis les allonge
  const kerat = useRef<InstancedMesh>(null), basales = useRef<InstancedMesh>(null), corne = useRef<InstancedMesh>(null)
  const melano = useRef<InstancedMesh>(null), lympho = useRef<InstancedMesh>(null), nids = useRef<InstancedMesh>(null)
  const capillaires = useRef<Mesh>(null), capMat = useRef<MeshPhysicalMaterial>(null)
  const KER = useMemo(() => Array.from({ length: 220 }, (_, i) => ({ x: (hasard(i) - 0.5) * LARG, z: (hasard(i, 1) - 0.5) * PROF, h: hasard(i, 2) })), [])
  const BAS = useMemo(() => Array.from({ length: 90 }, (_, i) => ({ x: -LARG / 2 + ((i % 45) + 0.5) * (LARG / 45), z: i < 45 ? -0.25 : 0.25 })), [])
  const COR = useMemo(() => Array.from({ length: 70 }, (_, i) => ({ x: (hasard(i, 5) - 0.5) * LARG, z: (hasard(i, 6) - 0.5) * PROF, k: i % 3 })), [])
  const MEL = useMemo(() => Array.from({ length: 70 }, (_, i) => ({ x: (hasard(i, 7) - 0.5) * LARG * 0.9, z: (hasard(i, 8) - 0.5) * PROF * 0.8, d: hasard(i, 9) })), [])
  const geoCap = useMemo(() => {
    // des anses capillaires qui montent dans chaque papille
    const pts: Vector3[] = []
    for (let k = 0; k < 7; k++) {
      const x = -1.75 + k * 0.58
      pts.push(V(x - 0.12, -0.9, 0.3), V(x - 0.05, 0.05, 0.3), V(x + 0.05, 0.05, 0.3), V(x + 0.12, -0.9, 0.3))
    }
    return tubeR(new CatmullRomCurve3(pts), () => 0.035, 400, 8)
  }, [])
  const FIBRES = useMemo(() => Array.from({ length: 50 }, (_, i) => ({ p: [(hasard(i, 40) - 0.5) * LARG * 0.95, -0.25 - hasard(i, 41) * 0.8, (hasard(i, 42) - 0.5) * PROF] as [number, number, number], s: [0.18, 0.015, 0.015] as [number, number, number], r: hasard(i, 43) * Math.PI })), [])
  const jonction = (x: number, s: number) => {
    const amp = 0.12 + (ps ? 0.4 * lisse(1, 3.5, s) : 0)
    return 0.1 - amp * (0.5 + 0.5 * Math.cos(x * (2 * Math.PI / 0.58)))
  }
  const haut = (s: number) => 1.0 + (ps ? 0.55 * lisse(1, 3.5, s) : 0)
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const top = haut(s)
    if (kerat.current) {
      KER.forEach((k, i) => {
        const yb = jonction(k.x, s) + 0.14
        const y = yb + (top - 0.25 - yb) * k.h
        const aplat = lisse(0.55, 1, k.h) // vers la surface, les cellules s'aplatissent (couche granuleuse)
        o.position.set(k.x, y, k.z); o.rotation.set(0, 0, hasard(i, 4)); o.scale.set(0.085 + 0.03 * aplat, 0.075 - 0.035 * aplat, 0.08); o.updateMatrix()
        kerat.current!.setMatrixAt(i, o.matrix)
      })
      kerat.current.instanceMatrix.needsUpdate = true
    }
    if (basales.current) {
      BAS.forEach((b, i) => { o.position.set(b.x, jonction(b.x, s) + 0.06, b.z); o.rotation.set(0, 0, 0); o.scale.set(0.04, 0.07, 0.05); o.updateMatrix(); basales.current!.setMatrixAt(i, o.matrix) })
      basales.current.instanceMatrix.needsUpdate = true
    }
    if (corne.current) {
      // la couche cornée : des lamelles ; dans le psoriasis, des squames qui se soulèvent
      COR.forEach((c, i) => {
        const sq = ps ? lisse(2, 3.5, s) : 0
        o.position.set(c.x, top - 0.12 + c.k * 0.045 + sq * hasard(i, 10) * 0.18, c.z)
        o.rotation.set(sq * (hasard(i, 11) - 0.5), 0, sq * (hasard(i, 12) - 0.5) * 0.6)
        o.scale.set(0.2, 0.012, 0.16); o.updateMatrix(); corne.current!.setMatrixAt(i, o.matrix)
      })
      corne.current.instanceMatrix.needsUpdate = true
    }
    // les mélanocytes : quelques-uns dans la couche basale ; le mélanome les multiplie, s'étale, plonge, puis part dans un vaisseau
    if (melano.current) {
      const nb = variante === 'melanome' ? Math.round(6 + 64 * lisse(0.5, 3, s)) : 6
      MEL.forEach((m, i) => {
        let x = m.x, y = jonction(m.x, s) + 0.07, z = m.z
        if (variante === 'melanome') {
          if (i >= 6) x = m.x * lisse(0.5, 2, s) // ils s'étalent le long de la couche basale
          const plonge = i % 3 === 0 ? lisse(2, 3, s) * (0.3 + 0.6 * m.d) : 0
          y -= plonge
          if (i % 9 === 0 && s > 3.2) { x = -1.75 + 0.58 * 3 + Math.sin(t + i) * 0.05; y = -0.9 + ((t * 0.3 + m.d) % 1) * 0.9; z = 0.3 }
        }
        o.position.set(x, y, z); o.rotation.set(0, 0, 0)
        const atyp = variante === 'melanome' && i >= 6 ? 1.3 : 1
        o.scale.setScalar(i < nb ? 0.06 * atyp : 0.0001); o.updateMatrix(); melano.current!.setMatrixAt(i, o.matrix)
      })
      melano.current.instanceMatrix.needsUpdate = true
    }
    // psoriasis : des lymphocytes T dans le derme ; des capillaires dilatés
    if (lympho.current) {
      const n = ps ? Math.round(50 * lisse(0.7, 2.5, s)) : 0
      for (let i = 0; i < 50; i++) {
        o.position.set((hasard(i, 20) - 0.5) * LARG * 0.9, -0.15 - hasard(i, 21) * 0.8 + Math.sin(t + i) * 0.01, (hasard(i, 22) - 0.5) * PROF * 0.8)
        o.scale.setScalar(i < n ? 0.05 : 0.0001); o.updateMatrix(); lympho.current.setMatrixAt(i, o.matrix)
      }
      lympho.current.instanceMatrix.needsUpdate = true
    }
    if (capillaires.current) capillaires.current.scale.set(1, 1, 1 + (ps ? 0.6 * lisse(1.5, 3, s) : 0))
    if (capMat.current) capMat.current.color.set(ps && s > 1.5 ? '#C93A33' : '#B8433C')
    // basocellulaire : des nids de cellules basales sombres qui bourgeonnent dans le derme, en palissade
    if (nids.current) {
      const g = variante === 'basal' ? lisse(0.6, 3.6, s) : 0
      for (let i = 0; i < 160; i++) {
        const nid = i % 4, cx = -1.2 + nid * 0.8, a = hasard(i, 30) * Math.PI * 2, r = Math.sqrt(hasard(i, 31))
        const R = 0.05 + 0.32 * g * (0.7 + 0.3 * hasard(nid, 32))
        o.position.set(cx + Math.cos(a) * R * r, 0.05 - R * 0.9 - Math.sin(a) * R * r * 0.7, (hasard(i, 33) - 0.5) * 0.5)
        o.scale.setScalar(g > 0.02 && i < 160 * Math.min(1, g * 1.5) ? 0.05 : 0.0001); o.updateMatrix(); nids.current.setMatrixAt(i, o.matrix)
      }
      nids.current.instanceMatrix.needsUpdate = true
    }
  })
  return (
    <group position={[0, -0.1, 0]}>
      {/* le derme : un bloc de collagène, ses fibres */}
      <mesh position={[0, -0.55, 0]}><boxGeometry args={[LARG, 1.1, PROF]} /><meshPhysicalMaterial color="#F1D4C8" roughness={0.8} transparent opacity={0.55} depthWrite={false} /></mesh>
      <Fixes couleur="#E8BCAE" geo="sphere" items={FIBRES} />
      <mesh ref={capillaires} geometry={geoCap}><meshPhysicalMaterial ref={capMat} color="#B8433C" roughness={0.35} clearcoat={0.4} /></mesh>
      <instancedMesh ref={basales} args={[undefined, undefined, 90]}><sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#C98E7A" roughness={0.5} /></instancedMesh>
      <instancedMesh ref={kerat} args={[undefined, undefined, 220]}><icosahedronGeometry args={[1, 1]} /><meshPhysicalMaterial color="#EFCFBE" roughness={0.55} flatShading /></instancedMesh>
      <instancedMesh ref={corne} args={[undefined, undefined, 70]}><boxGeometry /><meshPhysicalMaterial color="#F4E6D6" roughness={0.7} /></instancedMesh>
      <instancedMesh ref={melano} args={[undefined, undefined, 70]}><icosahedronGeometry args={[1, 1]} /><meshPhysicalMaterial color="#3B2A24" roughness={0.4} /></instancedMesh>
      <instancedMesh ref={lympho} args={[undefined, undefined, 50]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#6A4C93" /></instancedMesh>
      <instancedMesh ref={nids} args={[undefined, undefined, 160]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#5E3E6E" /></instancedMesh>
      <Etiquette position={[-1.75, 0.6, 0.3]}>épiderme</Etiquette>
      <Etiquette position={[-1.75, -0.6, 0.3]}>derme</Etiquette>
      <Etiquette position={[2.3, -0.5, 0.4]} couleur="#9E3A33">capillaires</Etiquette>
      {variante === 'melanome' && <Etiquette position={[2.1, 0.35, 0.4]} couleur="#3B2A24" fort>mélanocytes</Etiquette>}
      {variante === 'psoriasis' && <Etiquette position={[2.1, -1.0, 0.4]} couleur="#6A4C93" fort>lymphocytes T</Etiquette>}
      {variante === 'basal' && <Etiquette position={[0, -1.15, 0.4]} couleur="#5E3E6E" fort>nids de cellules basales</Etiquette>}
    </group>
  )
}

/* ================================================================ le côlon */

const CRYPTES = Array.from({ length: 10 }, (_, i) => ({ x: -1.6 + (i % 5) * 0.8, z: i < 5 ? -0.25 : 0.3 }))

export function TissuColon({ v, variante }: { v: Pilote; variante: 'colorectal' | 'crohn' }) {
  const parois = useRef<InstancedMesh>(null), calici = useRef<InstancedMesh>(null)
  const tumeur = useRef<InstancedMesh>(null), imm = useRef<InstancedMesh>(null), bact = useRef<InstancedMesh>(null), granulome = useRef<InstancedMesh>(null)
  const NC = 24 * 10 // cellules de crypte : 24 par crypte
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const ulcere = variante === 'crohn' ? lisse(1.8, 2.8, s) : 0
    if (parois.current && calici.current) {
      CRYPTES.forEach((c, k) => {
        const perdue = ulcere > 0 && Math.abs(c.x) < 0.9 ? ulcere : 0
        for (let j = 0; j < 24; j++) {
          const i = k * 24 + j, a = (j % 8) / 8 * Math.PI * 2, y = 0.85 - Math.floor(j / 8) * 0.42 - 0.12
          const vis = 1 - perdue
          o.position.set(c.x + Math.cos(a) * 0.17, y, c.z + Math.sin(a) * 0.17); o.rotation.set(0, -a, 0)
          o.scale.set(0.05 * vis + 0.0001, 0.12 * vis + 0.0001, 0.06 * vis + 0.0001); o.updateMatrix()
          if (j % 3 === 1) { calici.current!.setMatrixAt(i, o.matrix); o.scale.setScalar(0.0001); o.updateMatrix(); parois.current!.setMatrixAt(i, o.matrix) }
          else { parois.current!.setMatrixAt(i, o.matrix); o.scale.setScalar(0.0001); o.updateMatrix(); calici.current!.setMatrixAt(i, o.matrix) }
        }
      })
      parois.current.instanceMatrix.needsUpdate = true; calici.current.instanceMatrix.needsUpdate = true
    }
    // cancer colorectal : une crypte prolifère (APC), un polype bombe (KRAS), puis la tumeur traverse (TP53)
    if (tumeur.current) {
      const n = variante === 'colorectal' ? Math.round(200 * lisse(0.6, 3.4, s)) : 0
      const polype = lisse(1, 2.6, s), invasion = lisse(2.8, 3.8, s)
      for (let i = 0; i < 200; i++) {
        const a = hasard(i, 50) * Math.PI * 2, r = Math.sqrt(hasard(i, 51))
        let x = 0 + Math.cos(a) * 0.45 * polype * r, y = 1.0 + Math.abs(Math.sin(a)) * 0.6 * polype * r * (1 - r * 0.3), z = (hasard(i, 52) - 0.5) * 0.6 * (0.3 + polype)
        if (polype < 0.1) { x = Math.cos(a) * 0.17; y = 0.85 - hasard(i, 53) * 1.2; z = -0.25 + Math.sin(a) * 0.17 }
        if (i % 4 === 0 && invasion > 0) { y -= invasion * (0.9 + hasard(i, 54) * 0.6); x += (hasard(i, 55) - 0.5) * 0.6 * invasion }
        if (i % 25 === 0 && s > 3.5) { x = -2 + ((t * 0.3 + hasard(i)) % 1) * 4; y = -1.05; z = 0.45 }
        o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(i < n ? 0.065 : 0.0001); o.updateMatrix(); tumeur.current.setMatrixAt(i, o.matrix)
      }
      tumeur.current.instanceMatrix.needsUpdate = true
    }
    // Crohn : bactéries en surface qui passent ; cellules immunitaires dans toute l'épaisseur ; un granulome
    if (bact.current) {
      for (let i = 0; i < 60; i++) {
        const passe = variante === 'crohn' && i % 3 === 0 ? lisse(0.8 + hasard(i) * 0.5, 1.8 + hasard(i) * 0.5, s) : 0
        o.position.set((hasard(i, 60) - 0.5) * 3.8 + Math.sin(t * 0.7 + i) * 0.03, 1.12 + hasard(i, 61) * 0.15 - passe * (0.6 + hasard(i, 62) * 0.8), (hasard(i, 63) - 0.5) * 1)
        o.rotation.set(0, hasard(i, 64) * 3, Math.PI / 2); o.scale.setScalar(variante === 'crohn' ? 1 : 0.0001); o.updateMatrix(); bact.current.setMatrixAt(i, o.matrix)
      }
      bact.current.instanceMatrix.needsUpdate = true
    }
    if (imm.current) {
      const n = variante === 'crohn' ? Math.round(120 * lisse(0.8, 3, s)) : Math.round(20 * lisse(2, 3.5, s))
      for (let i = 0; i < 120; i++) {
        const prof = variante === 'crohn' ? lisse(2.5, 3.6, s) : 0
        o.position.set((hasard(i, 70) - 0.5) * 3.9, 0.8 - hasard(i, 71) * (1.2 + 0.7 * prof), (hasard(i, 72) - 0.5) * 1)
        o.scale.setScalar(i < n ? 0.045 : 0.0001); o.updateMatrix(); imm.current.setMatrixAt(i, o.matrix)
      }
      imm.current.instanceMatrix.needsUpdate = true
    }
    if (granulome.current) {
      const g = variante === 'crohn' ? lisse(2.8, 3.6, s) : 0
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2 * 2, r = i < 10 ? 0.08 : 0.2
        o.position.set(1.2 + Math.cos(a) * r, -0.75 + Math.sin(a) * r * 0.8, 0.2 + (hasard(i, 80) - 0.5) * 0.15)
        o.scale.setScalar(g > 0.02 ? (i < 10 ? 0.09 : 0.07) * g : 0.0001); o.updateMatrix(); granulome.current.setMatrixAt(i, o.matrix)
      }
      granulome.current.instanceMatrix.needsUpdate = true
    }
  })
  return (
    <group position={[0, -0.15, 0]}>
      {/* la muqueuse (lamina propria), la musculaire muqueuse, la sous-muqueuse */}
      <mesh position={[0, 0.2, 0]}><boxGeometry args={[4, 1.0, 1.1]} /><meshPhysicalMaterial color="#F3D3CC" roughness={0.8} transparent opacity={0.45} depthWrite={false} /></mesh>
      <mesh position={[0, -0.38, 0]}><boxGeometry args={[4, 0.12, 1.1]} /><meshPhysicalMaterial color="#C9696A" roughness={0.6} /></mesh>
      <mesh position={[0, -0.85, 0]}><boxGeometry args={[4, 0.8, 1.1]} /><meshPhysicalMaterial color="#F6E4DA" roughness={0.8} transparent opacity={0.4} depthWrite={false} /></mesh>
      <mesh position={[0, -1.05, 0.45]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 4, 16]} /><meshPhysicalMaterial color="#B8433C" roughness={0.35} /></mesh>
      <instancedMesh ref={parois} args={[undefined, undefined, NC]}><capsuleGeometry args={[1, 1, 4, 8]} /><meshPhysicalMaterial color="#E9B9A8" roughness={0.5} /></instancedMesh>
      <instancedMesh ref={calici} args={[undefined, undefined, NC]}><capsuleGeometry args={[1, 1, 4, 8]} /><meshPhysicalMaterial color="#F7F2EA" roughness={0.3} /></instancedMesh>
      <instancedMesh ref={tumeur} args={[undefined, undefined, 200]}><icosahedronGeometry args={[1, 1]} /><meshPhysicalMaterial color="#8E4A7A" roughness={0.45} flatShading /></instancedMesh>
      <instancedMesh ref={imm} args={[undefined, undefined, 120]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#6A4C93" /></instancedMesh>
      <instancedMesh ref={bact} args={[undefined, undefined, 60]}><capsuleGeometry args={[0.018, 0.06, 4, 8]} /><meshStandardMaterial color="#2F9E5A" /></instancedMesh>
      <instancedMesh ref={granulome} args={[undefined, undefined, 30]}><sphereGeometry args={[1, 12, 10]} /><meshPhysicalMaterial color="#E9D9B5" roughness={0.5} /></instancedMesh>
      <Etiquette position={[-1.75, 0.75, 0.3]}>cryptes</Etiquette>
      <Etiquette position={[-1.75, 0.3, 0.3]} couleur="#8A8070">cellules caliciformes (mucus)</Etiquette>
      <Etiquette position={[-1.75, -0.4, 0.3]} couleur="#9E3A33">musculaire muqueuse</Etiquette>
      {variante === 'colorectal' && <Etiquette position={[0.9, 1.75, 0.4]} couleur="#8E4A7A" fort>cellules de la tumeur</Etiquette>}
      {variante === 'crohn' && <Etiquette position={[1.2, -1.25, 0.4]} couleur="#8A7A4A" fort>granulome</Etiquette>}
      {variante === 'crohn' && <Etiquette position={[0, 1.6, 0.4]} couleur="#2F9E5A">bactéries de l’intestin</Etiquette>}
    </group>
  )
}

/* ================================================================ l'estomac */

export function TissuEstomac({ v, variante, on }: { v: Pilote; variante: 'ulcere' | 'diffus'; on: Record<string, boolean> }) {
  const mucus = useRef<Mesh>(null)
  const hp = useRef<InstancedMesh>(null), acide = useRef<InstancedMesh>(null), imm = useRef<InstancedMesh>(null), bague = useRef<InstancedMesh>(null)
  const epi = useRef<InstancedMesh>(null), parietales = useRef<InstancedMesh>(null)
  const fibrose = useRef<Mesh>(null)
  const GL = useMemo(() => Array.from({ length: 7 }, (_, i) => -1.65 + i * 0.55), [])
  useFrame(({ clock }) => {
    const s0 = v.current, t = clock.elapsedTime
    const s = variante === 'ulcere' && on.eradication ? Math.min(s0, 0.8) : s0
    const cratere = variante === 'ulcere' ? lisse(2.7, 3.7, s) : 0
    if (mucus.current) mucus.current.scale.set(1, Math.max(0.05, 1 - (variante === 'ulcere' ? 0.75 * lisse(1.5, 3, s) : 0)), 1)
    // l'épithélium de surface et des cryptes ; l'ulcère creuse au milieu
    if (epi.current && parietales.current) {
      let i = 0
      GL.forEach((gx) => {
        const creuse = Math.abs(gx) < 0.6 ? cratere : 0
        for (let j = 0; j < 30; j++) {
          const sideX = j % 2 ? 0.1 : -0.1, y = 0.95 - Math.floor(j / 2) * 0.1
          o.position.set(gx + sideX, y - creuse * 0.5, (hasard(i, 90) - 0.5) * 0.2); o.rotation.set(0, 0, 0)
          o.scale.set(0.05, 0.05, 0.08).multiplyScalar(1 - creuse + 0.0001); o.updateMatrix()
          const par = j > 14 && j % 3 === 0
          ;(par ? parietales.current! : epi.current!).setMatrixAt(i, o.matrix)
          o.scale.setScalar(0.0001); o.updateMatrix(); (par ? epi.current! : parietales.current!).setMatrixAt(i, o.matrix)
          i++
        }
      })
      epi.current.instanceMatrix.needsUpdate = true; parietales.current.instanceMatrix.needsUpdate = true
    }
    // Helicobacter pylori sous le mucus, son uréase en halo
    if (hp.current) {
      const n = variante === 'ulcere' ? Math.round(50 * lisse(0.6, 1.8, s0) * (on.eradication && s0 > 1 ? 0 : 1)) : 0
      for (let i = 0; i < 50; i++) {
        o.position.set((hasard(i, 100) - 0.5) * 3.6 + Math.sin(t + i) * 0.03, 1.03 + hasard(i, 101) * 0.08, (hasard(i, 102) - 0.5) * 0.9)
        o.rotation.set(t + i, hasard(i, 103) * 3, 1.2); o.scale.setScalar(i < n ? 1 : 0.0001); o.updateMatrix(); hp.current.setMatrixAt(i, o.matrix)
      }
      hp.current.instanceMatrix.needsUpdate = true
    }
    // l'acide de la lumière ; il atteint la paroi quand le mucus cède
    if (acide.current) {
      for (let i = 0; i < 80; i++) {
        const desc = variante === 'ulcere' && i % 3 === 0 ? cratere * 0.8 : 0
        o.position.set((hasard(i, 110) - 0.5) * (desc ? 1 : 3.8), 1.45 + hasard(i, 111) * 0.35 + Math.sin(t * 2 + i) * 0.03 - desc, (hasard(i, 112) - 0.5) * 1)
        o.scale.setScalar(0.025); o.updateMatrix(); acide.current.setMatrixAt(i, o.matrix)
      }
      acide.current.instanceMatrix.needsUpdate = true
    }
    if (imm.current) {
      const n = variante === 'ulcere' ? Math.round(60 * lisse(1.3, 3, s)) : 0
      for (let i = 0; i < 60; i++) { o.position.set((hasard(i, 120) - 0.5) * 3.8, 0.6 - hasard(i, 121) * 0.9, (hasard(i, 122) - 0.5) * 0.9); o.scale.setScalar(i < n ? 0.045 : 0.0001); o.updateMatrix(); imm.current.setMatrixAt(i, o.matrix) }
      imm.current.instanceMatrix.needsUpdate = true
    }
    // cancer diffus : des cellules en bague à chaton, isolées, qui s'égaillent dans toute la paroi
    if (bague.current) {
      const n = variante === 'diffus' ? Math.round(70 * lisse(0.6, 3.5, s)) : 0
      const prof = lisse(1, 3.5, s)
      for (let i = 0; i < 70; i++) { o.position.set((hasard(i, 130) - 0.5) * 3.7, 0.5 - hasard(i, 131) * 1.6 * prof, (hasard(i, 132) - 0.5) * 0.9); o.scale.setScalar(i < n ? 0.075 : 0.0001); o.updateMatrix(); bague.current.setMatrixAt(i, o.matrix) }
      bague.current.instanceMatrix.needsUpdate = true
    }
    if (fibrose.current) { const f = variante === 'diffus' ? lisse(2.5, 4, s) : 0; fibrose.current.visible = f > 0.02; fibrose.current.scale.set(1, 0.4 + f, 1) }
  })
  return (
    <group position={[0, -0.2, 0]}>
      {/* la muqueuse, la musculeuse (épaisse dans l'estomac) */}
      <mesh position={[0, 0.25, 0]}><boxGeometry args={[4, 1.5, 1.1]} /><meshPhysicalMaterial color="#F3D3CC" roughness={0.8} transparent opacity={0.4} depthWrite={false} /></mesh>
      <mesh position={[0, -0.9, 0]}><boxGeometry args={[4, 0.6, 1.1]} /><meshPhysicalMaterial color="#C9696A" roughness={0.6} /></mesh>
      <mesh ref={fibrose} position={[0, -0.55, 0]}><boxGeometry args={[4, 0.5, 1.12]} /><meshPhysicalMaterial color="#EEE6D8" roughness={0.8} transparent opacity={0.7} /></mesh>
      {/* la couche de mucus et de bicarbonate */}
      <group position={[0, 1.02, 0]}><mesh ref={mucus} position={[0, 0.1, 0]}><boxGeometry args={[4, 0.2, 1.1]} /><meshPhysicalMaterial color="#EDE6C4" roughness={0.1} transparent opacity={0.55} depthWrite={false} clearcoat={1} /></mesh></group>
      <instancedMesh ref={epi} args={[undefined, undefined, 210]}><sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#F2E6DA" roughness={0.4} /></instancedMesh>
      <instancedMesh ref={parietales} args={[undefined, undefined, 210]}><sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#E58A8A" roughness={0.4} /></instancedMesh>
      <instancedMesh ref={hp} args={[undefined, undefined, 50]}><torusGeometry args={[0.04, 0.012, 6, 12, Math.PI * 1.3]} /><meshStandardMaterial color="#8A6A50" /></instancedMesh>
      <instancedMesh ref={acide} args={[undefined, undefined, 80]}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color="#C0392B" emissive="#C0392B" emissiveIntensity={0.3} /></instancedMesh>
      <instancedMesh ref={imm} args={[undefined, undefined, 60]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#6A4C93" /></instancedMesh>
      <instancedMesh ref={bague} args={[undefined, undefined, 70]}><sphereGeometry args={[1, 12, 10]} /><meshPhysicalMaterial color="#D9A0C4" roughness={0.3} transparent opacity={0.85} /></instancedMesh>
      <Etiquette position={[-1.75, 1.2, 0.3]} couleur="#8A8050">mucus</Etiquette>
      <Etiquette position={[-1.75, 1.75, 0.3]} couleur="#C0392B">acide</Etiquette>
      <Etiquette position={[-1.75, 0.35, 0.3]}>cryptes et glandes</Etiquette>
      <Etiquette position={[2.3, 0.0, 0.4]} couleur="#C05A5A">cellules pariétales (acide)</Etiquette>
      {variante === 'ulcere' && <Etiquette position={[1.3, 1.6, 0.4]} couleur="#8A6A50" fort>H. pylori</Etiquette>}
      {variante === 'diffus' && <Etiquette position={[1.6, -1.35, 0.4]} couleur="#A0508A" fort>cellules isolées, en bague à chaton</Etiquette>}
    </group>
  )
}

/* ================================================================ les bronches */

export function TissuBronche({ v, variante, on }: { v: Pilote; variante: 'muco' | 'cancer'; on: Record<string, boolean> }) {
  const cils = useRef<InstancedMesh>(null), particules = useRef<InstancedMesh>(null), cl = useRef<InstancedMesh>(null)
  const bact = useRef<InstancedMesh>(null), neutro = useRef<InstancedMesh>(null), tumeur = useRef<InstancedMesh>(null)
  const mucus = useRef<Mesh>(null), mucusMat = useRef<MeshPhysicalMaterial>(null)
  const CELL = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ x: -1.95 + i * 0.1, cal: i % 5 === 2 })), [])
  const COL = useMemo(() => CELL.flatMap((c, i) => [-0.25, 0.25].map((z) => ({ p: [c.x, 0.55, z] as [number, number, number], s: [0.045, 0.32, 0.12] as [number, number, number], cal: c.cal, i }))), [CELL])
  const CILIEES = useMemo(() => COL.filter((c) => !c.cal).map((c) => ({ p: c.p, s: c.s })), [COL])
  const CALICI = useMemo(() => COL.filter((c) => c.cal).map((c) => ({ p: [c.p[0], 0.62, c.p[2]] as [number, number, number], s: [0.06, 0.26, 0.13] as [number, number, number] })), [COL])
  const BASALES = useMemo(() => CELL.map((c) => ({ p: [c.x, 0.27, 0] as [number, number, number], s: [0.05, 0.04, 0.4] as [number, number, number] })), [CELL])
  const muc = useMemo(() => new Color('#F2EBD0'), []), epaisse = useMemo(() => new Color('#D9CB7E'), [])
  useFrame(({ clock }) => {
    const s0 = v.current, t = clock.elapsedTime
    const s = variante === 'muco' && on.modulateur ? Math.min(s0, 0.6) : s0
    const deshydrate = variante === 'muco' ? lisse(0.8, 2.6, s) : 0
    // les cils battent en vague ; dans un mucus déshydraté, ils battent de plus en plus mal
    if (cils.current) {
      let n = 0
      COL.forEach((c) => {
        if (c.cal) return
        for (let k = 0; k < 4; k++) {
          const ph = c.p[0] * 6 - t * 6, amp = 0.45 * (1 - 0.8 * deshydrate)
          o.position.set(c.p[0] + (k - 1.5) * 0.015 + Math.sin(ph) * 0.03 * amp, 0.95, c.p[2] + (k - 1.5) * 0.04)
          o.rotation.set(0, 0, Math.sin(ph) * amp); o.scale.set(1, 1, 1); o.updateMatrix(); cils.current!.setMatrixAt(n++, o.matrix)
        }
      })
      cils.current.instanceMatrix.needsUpdate = true
    }
    if (mucus.current) mucus.current.scale.set(1, 1 + 1.8 * deshydrate, 1)
    if (mucusMat.current) { mucusMat.current.color.copy(muc).lerp(epaisse, deshydrate); mucusMat.current.opacity = 0.45 + 0.3 * deshydrate }
    // le tapis roulant : des poussières dans le mucus avancent… de moins en moins vite
    if (particules.current) {
      for (let i = 0; i < 40; i++) {
        const vit = 0.25 * (1 - 0.9 * deshydrate)
        const x = -2 + ((hasard(i, 140) + t * vit) % 1) * 4
        o.position.set(x, 1.12 + hasard(i, 141) * 0.12 * (1 + 1.5 * deshydrate), (hasard(i, 142) - 0.5) * 0.9); o.scale.setScalar(0.022); o.updateMatrix(); particules.current.setMatrixAt(i, o.matrix)
      }
      particules.current.instanceMatrix.needsUpdate = true
    }
    // le chlorure qui sort par CFTR : de moins en moins
    if (cl.current) {
      const n = Math.round(30 * (1 - deshydrate))
      for (let i = 0; i < 30; i++) {
        const u = (t * 0.4 + hasard(i, 150)) % 1
        o.position.set(-1.9 + (i / 30) * 3.8, 0.92 + u * 0.18, (hasard(i, 151) - 0.5) * 0.6); o.scale.setScalar(i < n ? 0.02 : 0.0001); o.updateMatrix(); cl.current.setMatrixAt(i, o.matrix)
      }
      cl.current.instanceMatrix.needsUpdate = true
    }
    if (bact.current && neutro.current) {
      const nb = variante === 'muco' ? Math.round(60 * lisse(2.4, 3.6, s)) : 0
      for (let i = 0; i < 60; i++) {
        const amas = i % 4, cx = -1.2 + amas * 0.8
        o.position.set(cx + (hasard(i, 160) - 0.5) * 0.3, 1.2 + hasard(i, 161) * 0.2, (hasard(i, 162) - 0.5) * 0.5); o.rotation.set(0, hasard(i, 163) * 3, 1.5)
        o.scale.setScalar(i < nb ? 1 : 0.0001); o.updateMatrix(); bact.current.setMatrixAt(i, o.matrix)
      }
      const nn = variante === 'muco' ? Math.round(30 * lisse(2.8, 3.8, s)) : 0
      for (let i = 0; i < 30; i++) { o.position.set((hasard(i, 170) - 0.5) * 3.6, 0.2 + hasard(i, 171) * 1.1, (hasard(i, 172) - 0.5) * 0.8); o.rotation.set(0, 0, 0); o.scale.setScalar(i < nn ? 0.05 : 0.0001); o.updateMatrix(); neutro.current.setMatrixAt(i, o.matrix) }
      bact.current.instanceMatrix.needsUpdate = true; neutro.current.instanceMatrix.needsUpdate = true
    }
    // cancer bronchique : une masse naît de l'épithélium, envahit dessous, puis des cellules prennent le vaisseau
    if (tumeur.current) {
      const n = variante === 'cancer' ? Math.round(220 * lisse(0.6, 3.3, s)) : 0
      const g = lisse(0.8, 3, s), inv = lisse(2.2, 3.4, s)
      for (let i = 0; i < 220; i++) {
        const a = hasard(i, 180) * Math.PI * 2, r = Math.sqrt(hasard(i, 181))
        let x = Math.cos(a) * 0.65 * g * r, y = 0.7 + Math.sin(a) * 0.45 * g * r, z = (hasard(i, 182) - 0.5) * 0.8 * (0.3 + g)
        if (i % 3 === 0) y -= inv * (0.5 + hasard(i, 183) * 0.8)
        if (i % 30 === 0 && s > 3.5) { x = -2 + ((t * 0.3 + hasard(i)) % 1) * 4; y = -0.85; z = 0.4 }
        o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(i < n ? 0.06 : 0.0001); o.updateMatrix(); tumeur.current.setMatrixAt(i, o.matrix)
      }
      tumeur.current.instanceMatrix.needsUpdate = true
    }
  })
  return (
    <group position={[0, -0.25, 0]}>
      {/* le chorion, ses glandes, un vaisseau, le cartilage */}
      <mesh position={[0, -0.25, 0]}><boxGeometry args={[4, 1.1, 1.1]} /><meshPhysicalMaterial color="#F3DCD2" roughness={0.8} transparent opacity={0.45} depthWrite={false} /></mesh>
      <mesh position={[0, -1.0, 0]}><boxGeometry args={[4, 0.35, 1.1]} /><meshPhysicalMaterial color="#D9E3E8" roughness={0.3} /></mesh>
      <mesh position={[0, -0.85, 0.4]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 4, 16]} /><meshPhysicalMaterial color="#B8433C" roughness={0.35} /></mesh>
      {/* l'épithélium : cellules ciliées, caliciformes (mucus), basales */}
      <Fixes couleur="#EBC6B6" items={CILIEES} />
      <Fixes couleur="#F8F4EC" items={CALICI} />
      <Fixes couleur="#C98E7A" items={BASALES} />
      <instancedMesh ref={cils} args={[undefined, undefined, 32 * 2 * 4]}><cylinderGeometry args={[0.004, 0.004, 0.16, 4]} /><meshStandardMaterial color="#C9A0A0" /></instancedMesh>
      <group position={[0, 1.08, 0]}><mesh ref={mucus} position={[0, 0.06, 0]}><boxGeometry args={[4, 0.12, 1.1]} /><meshPhysicalMaterial ref={mucusMat} color="#F2EBD0" roughness={0.1} transparent opacity={0.45} depthWrite={false} clearcoat={1} /></mesh></group>
      <instancedMesh ref={particules} args={[undefined, undefined, 40]}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#5A5048" /></instancedMesh>
      <instancedMesh ref={cl} args={[undefined, undefined, 30]}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color="#2F9E5A" emissive="#2F9E5A" emissiveIntensity={0.3} /></instancedMesh>
      <instancedMesh ref={bact} args={[undefined, undefined, 60]}><capsuleGeometry args={[0.02, 0.06, 4, 8]} /><meshStandardMaterial color="#8A6A50" /></instancedMesh>
      <instancedMesh ref={neutro} args={[undefined, undefined, 30]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#6A4C93" /></instancedMesh>
      <instancedMesh ref={tumeur} args={[undefined, undefined, 220]}><icosahedronGeometry args={[1, 1]} /><meshPhysicalMaterial color="#8E4A5A" roughness={0.45} flatShading /></instancedMesh>
      <Etiquette position={[-1.75, 0.65, 0.3]}>épithélium cilié</Etiquette>
      <Etiquette position={[-1.75, 1.25, 0.3]} couleur="#8A8050">mucus qui avance →</Etiquette>
      <Etiquette position={[-1.75, -1.0, 0.3]} couleur="#6E8A9A">cartilage</Etiquette>
      {variante === 'muco' && <Etiquette position={[2.25, 0.95, 0.4]} couleur="#2F9E5A">chlorure (par CFTR)</Etiquette>}
      {variante === 'muco' && <Etiquette position={[1.6, 1.75, 0.4]} couleur="#8A6A50" fort>bactéries</Etiquette>}
      {variante === 'cancer' && <Etiquette position={[0.9, 1.55, 0.4]} couleur="#8E4A5A" fort>cellules de la tumeur</Etiquette>}
    </group>
  )
}

/* ================================================================ le rein (cancer à cellules claires) */

export function TissuReinClair({ v }: { v: Pilote }) {
  const claires = useRef<InstancedMesh>(null)
  const tub = useRef<InstancedMesh>(null)
  const vaisseaux = useRef<Group>(null)
  const TUB = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ x: -1.5 + (i % 4) * 1.0, y: 0.75 - Math.floor(i / 4) * 0.75 })), [])
  const geoVx = useMemo(() => [1.15, 0.38, -0.38, -1.12].map((y, k) => tubeR(new CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => V(-1.95 + (i / 15) * 3.9, y + Math.sin(i * 1.7 + k) * 0.07, 0.15 + Math.cos(i * 1.1 + k) * 0.08))), () => 0.022, 120, 6)), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const g = lisse(0.8, 3.4, s)
    if (tub.current) {
      let n = 0
      TUB.forEach((T) => {
        const mange = Math.hypot(T.x, T.y) < 1.4 * g ? 1 : 0
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2
          o.position.set(T.x + Math.cos(a) * 0.25, T.y + Math.sin(a) * 0.25, 0); o.rotation.set(0, 0, a)
          o.scale.set(0.05, 0.08, 0.1).multiplyScalar(1 - mange + 0.0001); o.updateMatrix(); tub.current!.setMatrixAt(n++, o.matrix)
        }
      })
      tub.current.instanceMatrix.needsUpdate = true
    }
    if (claires.current) {
      const nb = Math.round(180 * g)
      for (let i = 0; i < 180; i++) {
        const a = hasard(i, 190) * Math.PI * 2, r = Math.sqrt(hasard(i, 191)) * 1.4 * g
        let x = Math.cos(a) * r, y = Math.sin(a) * r * 0.75, z = (hasard(i, 192) - 0.5) * 0.6
        if (i % 30 === 0 && s > 3.5) { x = -1.95 + ((t * 0.3 + hasard(i)) % 1) * 3.9; y = 0.38; z = 0.15 }
        o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(i < nb ? 0.09 : 0.0001); o.updateMatrix(); claires.current.setMatrixAt(i, o.matrix)
      }
      claires.current.instanceMatrix.needsUpdate = true
    }
    if (vaisseaux.current) vaisseaux.current.scale.set(1, 1, 1 + 0.6 * lisse(1.5, 3, s))
  })
  return (
    <group>
      <mesh position={[0, 0, -0.35]}><boxGeometry args={[4, 2.4, 0.3]} /><meshPhysicalMaterial color="#F1DCCF" roughness={0.8} /></mesh>
      <instancedMesh ref={tub} args={[undefined, undefined, 144]}><sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color="#E9A99C" roughness={0.5} /></instancedMesh>
      <group ref={vaisseaux}>{geoVx.map((g, i) => <mesh key={i} geometry={g}><meshPhysicalMaterial color="#B8433C" roughness={0.35} clearcoat={0.4} /></mesh>)}</group>
      <instancedMesh ref={claires} args={[undefined, undefined, 180]}><icosahedronGeometry args={[1, 1]} /><meshPhysicalMaterial color="#F6EFD2" roughness={0.2} transparent opacity={0.85} flatShading /></instancedMesh>
      <Etiquette position={[-1.75, 1.2, 0.3]}>tubules</Etiquette>
      <Etiquette position={[2.25, -0.9, 0.3]} couleur="#9E3A33">capillaires</Etiquette>
      <Etiquette position={[0, -1.5, 0.4]} couleur="#9A8A3A" fort>cellules claires (lipides, glycogène)</Etiquette>
    </group>
  )
}

