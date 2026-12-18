import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, DoubleSide, Object3D, Vector3, type InstancedMesh } from 'three'
import { Etiquette } from '@/components/cortex/Cortex3D'
import { hasard, lisse, tubeR } from '@/components/repro/Lis3D'
import { Flux } from '@/components/organes/Organes3D'
import type { Pilote } from './PathoScene'

/**
 * Les tissus des pathologies ajoutées : îlot de Langerhans (diabètes),
 * paroi artérielle (athérosclérose, anévrisme), et les maladies dues aux
 * bactéries et aux champignons (résistance, infection urinaire, biofilm sur
 * cathéter, candidose, aspergillose, intoxication par l'amanite).
 * Repère commun : surface vers +y, un bloc d'environ 4 × 2,6 × 1,2.
 */

const o = new Object3D()
const col = new Color()
type Geo = 'sphere' | 'capsule' | 'box' | 'cyl' | 'ico'
/** Un lot d'instances, reposé à chaque image par `pose` ; `false` cache l'instance. */
function Lot({ v, n, geo = 'sphere', couleur, pose, rough = 0.5, couleurs, opacite = 1 }:
  { v: Pilote; n: number; geo?: Geo; couleur: string; pose: (i: number, o: Object3D, s: number, t: number) => boolean | void; rough?: number; couleurs?: (i: number, s: number) => string; opacite?: number }) {
  const m = useRef<InstancedMesh>(null)
  useFrame(({ clock }) => {
    if (!m.current) return
    const s = v.current
    for (let i = 0; i < n; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1)
      const ok = pose(i, o, s, clock.elapsedTime)
      if (ok === false) o.scale.setScalar(0.0001)
      o.updateMatrix(); m.current.setMatrixAt(i, o.matrix)
      if (couleurs) m.current.setColorAt(i, col.set(couleurs(i, s)))
    }
    m.current.instanceMatrix.needsUpdate = true
    if (couleurs && m.current.instanceColor) m.current.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={m} args={[undefined, undefined, n]}>
      {geo === 'sphere' && <sphereGeometry args={[1, 12, 10]} />}
      {geo === 'capsule' && <capsuleGeometry args={[0.5, 1, 4, 8]} />}
      {geo === 'box' && <boxGeometry />}
      {geo === 'cyl' && <cylinderGeometry args={[1, 1, 1, 8]} />}
      {geo === 'ico' && <icosahedronGeometry args={[1, 1]} />}
      <meshPhysicalMaterial color={couleurs ? '#ffffff' : couleur} roughness={rough} transparent={opacite < 1} opacity={opacite} />
    </instancedMesh>
  )
}

const C = (pts: [number, number, number][]) => new CatmullRomCurve3(pts.map((p) => new Vector3(...p)))

/* ======================================================= îlot de Langerhans */

export function TissuIlot({ v, variante }: { v: Pilote; variante: 't1' | 't2' }) {
  // autour, le pancréas exocrine : des acini (grappes de cellules qui sécrètent les enzymes)
  const ACINI = useMemo(() => {
    const a: { c: [number, number, number] }[] = []
    for (let i = 0; i < 40; i++) {
      const x = (hasard(i, 1) - 0.5) * 3.8, y = (hasard(i, 2) - 0.5) * 2.2, z = (hasard(i, 3) - 0.5) * 1.0
      if (Math.hypot(x, y * 1.1) < 1.15) continue
      a.push({ c: [x, y, z] })
    }
    return a
  }, [])
  // l'îlot : chez l'humain, β, α et δ sont mélangées, le long des capillaires (Cabrera 2006)
  const ILOT = useMemo(() => Array.from({ length: 130 }, (_, i) => {
    const u = hasard(i, 10) * 2 - 1, th = hasard(i, 11) * Math.PI * 2, r = 0.95 * Math.cbrt(hasard(i, 12))
    const s = Math.sqrt(1 - u * u)
    const type = hasard(i, 13) < 0.55 ? 'b' : hasard(i, 13) < 0.88 ? 'a' : 'd'
    return { p: [r * s * Math.cos(th), r * u * 0.85, r * s * Math.sin(th) * 0.55] as [number, number, number], type }
  }), [])
  const capillaire = useMemo(() => C([[-2, -0.8, 0.1], [-0.6, -0.2, 0.25], [0, 0.1, 0.1], [0.7, 0.25, -0.1], [2, 0.6, 0]]), [])
  const capGeo = useMemo(() => tubeR(capillaire, () => 0.07, 80, 10), [capillaire])
  const t1 = variante === 't1'
  // une cellule β disparaît (t1 : tuée ; t2 : épuisée) selon son rang
  const perdue = (i: number, s: number) => t1 ? hasard(i, 20) < lisse(0.6, 3.6, s) * 0.95 : hasard(i, 20) < lisse(1.8, 4, s) * 0.55
  return (
    <group>
      <Lot v={v} n={ACINI.length * 7} couleur="#CDA9CB" rough={0.55} pose={(i, o) => {
        const a = ACINI[Math.floor(i / 7)], k = i % 7, th = (k / 7) * Math.PI * 2
        o.position.set(a.c[0] + 0.14 * Math.cos(th), a.c[1] + 0.14 * Math.sin(th), a.c[2]); o.rotation.set(0, 0, th); o.scale.set(0.09, 0.06, 0.08)
      }} />
      {/* les grains de zymogène, au pôle de chaque cellule acineuse */}
      <Lot v={v} n={ACINI.length * 7} couleur="#E8A94A" pose={(i, o) => {
        const a = ACINI[Math.floor(i / 7)], k = i % 7, th = (k / 7) * Math.PI * 2
        o.position.set(a.c[0] + 0.08 * Math.cos(th), a.c[1] + 0.08 * Math.sin(th), a.c[2] + 0.04); o.scale.setScalar(0.025)
      }} />
      <mesh scale={[1.05, 0.92, 0.6]}><sphereGeometry args={[1, 32, 24]} /><meshPhysicalMaterial color="#F4E9DD" transparent opacity={0.22} depthWrite={false} roughness={0.6} /></mesh>
      <mesh geometry={capGeo}><meshPhysicalMaterial color="#C0392B" roughness={0.4} transparent opacity={0.7} /></mesh>
      <Flux courbes={[capillaire]} n={10} vitesse={0.15} couleur="#9E1F1A" r={0.04} />
      <Lot v={v} n={ILOT.length} couleur="#ffffff" couleurs={(i, s) => {
        const c = ILOT[i]
        if (c.type === 'a') return '#E07A3F'
        if (c.type === 'd') return '#4F7FC0'
        // t2 : les β s'épuisent avant de disparaître ; t1 : elles sont attaquées
        return t1 ? (s > 1.2 && hasard(i, 21) < 0.5 ? '#7FA866' : '#3E9B5A') : (s > 1 ? '#8DB86F' : '#3E9B5A')
      }} pose={(i, o, s, t) => {
        const c = ILOT[i]
        if (c.type === 'b' && perdue(i, s)) return false
        const gonfle = !t1 && c.type === 'b' ? 1 + 0.25 * lisse(0.5, 1.5, s) * (1 - lisse(2.5, 4, s)) : 1
        o.position.set(c.p[0], c.p[1], c.p[2]); o.scale.setScalar(0.11 * gonfle * (1 + 0.03 * Math.sin(t * 2 + i)))
      }} />
      {/* les grains d'insuline, libérés vers le capillaire */}
      <Lot v={v} n={80} couleur="#2F7B49" pose={(i, o, s, t) => {
        const nb = t1 ? 1 - lisse(0.8, 3.4, s) : 1 - 0.7 * lisse(1.5, 4, s)
        if (hasard(i, 30) > nb) return false
        const ph = (t * 0.25 + hasard(i, 31)) % 1
        const c = ILOT[Math.floor(hasard(i, 32) * ILOT.length)]
        o.position.set(c.p[0] * (1 - ph) + (ph * (hasard(i, 33) - 0.5) * 0.6), c.p[1] * (1 - ph), c.p[2] * (1 - ph) + 0.2 * ph); o.scale.setScalar(0.022)
      }} />
      {t1 ? (
        // type 1 : des lymphocytes T entrent dans l'îlot (insulite) et tuent les cellules β
        <Lot v={v} n={70} couleur="#2D3E8C" pose={(i, o, s, t) => {
          const n = Math.round(70 * lisse(0.4, 2.6, s) * (1 - 0.6 * lisse(3.2, 4, s)))
          if (i >= n) return false
          const th = hasard(i, 40) * Math.PI * 2, r = 1.25 - 0.85 * lisse(0.5, 2.8, s) * hasard(i, 41)
          o.position.set(r * Math.cos(th), r * Math.sin(th) * 0.8, (hasard(i, 42) - 0.5) * 0.5 + 0.03 * Math.sin(t + i)); o.scale.setScalar(0.07)
        }} />
      ) : (
        // type 2 : des dépôts d'amyloïde (IAPP) entre les cellules
        <Lot v={v} n={40} geo="ico" couleur="#E6B9C9" rough={0.8} pose={(i, o, s) => {
          const k = lisse(1.5, 3.8, s)
          if (hasard(i, 50) > k) return false
          o.position.set((hasard(i, 51) - 0.5) * 1.5, (hasard(i, 52) - 0.5) * 1.3, (hasard(i, 53) - 0.5) * 0.8); o.scale.setScalar(0.07 + 0.09 * hasard(i, 54) * k)
        }} />
      )}
      <Etiquette position={[0, 1.15, 0]} fort>Îlot de Langerhans</Etiquette>
      <Etiquette position={[-1.75, -1.25, 0]} couleur="#7A4A7A">Acini (enzymes)</Etiquette>
      <Etiquette position={[1.7, 0.85, 0]} couleur="#A2342B">Capillaire</Etiquette>
      <Etiquette position={[1.75, -1.25, 0]} couleur="#2F7B49">β · insuline</Etiquette>
    </group>
  )
}

/* ============================================================ paroi artérielle */

export function TissuArtere({ v, variante }: { v: Pilote; variante: 'athero' | 'anevrisme' }) {
  const at = variante === 'athero'
  // coupe de paroi : lumière en haut, puis intima, média (muscle lisse en couches, lames élastiques), adventice
  const Y_LUM = 0.9, Y_INT = 0.75, Y_MED = -0.45, Y_ADV = -1.2
  return (
    <group>
      {/* la lumière, avec le sang qui passe */}
      <Flux courbes={[0, 1, 2].map((k) => C([[-2, Y_LUM + 0.12 + k * 0.12, (k - 1) * 0.3], [2, Y_LUM + 0.12 + k * 0.12, (k - 1) * 0.3]]))} n={8} vitesse={0.25} couleur="#B3241C" r={0.06} pouls={1.5} />
      {/* l'endothélium */}
      <mesh position={[0, Y_INT + 0.07, 0]}><boxGeometry args={[4, 0.03, 1.2]} /><meshPhysicalMaterial color="#F4CFC7" roughness={0.4} /></mesh>
      {/* les lames élastiques de la média : l'anévrisme les fragmente */}
      <Lot v={v} n={6 * 24} geo="box" couleur="#F3E3A8" pose={(i, o, s) => {
        const lame = Math.floor(i / 24), k = i % 24
        const casse = !at && hasard(i, 60) < lisse(0.6, 3.6, s) * 0.8
        if (casse) return false
        const ep = at ? 1 : 1 - 0.45 * lisse(1, 4, s) // la média s'amincit
        o.position.set(-2 + (k + 0.5) * (4 / 24), Y_INT - 0.1 - lame * 0.2 * ep, 0); o.scale.set(4 / 24 * 0.95, 0.018, 1.15)
      }} />
      {/* les cellules musculaires lisses, en fuseaux entre les lames */}
      <Lot v={v} n={110} couleur="#B5524A" pose={(i, o, s, t) => {
        const mort = !at && hasard(i, 70) < lisse(1, 3.8, s) * 0.6
        if (mort) return false
        const ep = at ? 1 : 1 - 0.45 * lisse(1, 4, s)
        // athérome : certaines migrent vers l'intima et forment la chape fibreuse
        const migre = at && hasard(i, 71) < 0.2 ? lisse(1.4, 2.6, s) : 0
        const y0 = Y_INT - 0.2 - hasard(i, 72) * (Y_INT - Y_MED - 0.3) * ep
        const x = (hasard(i, 73) - 0.5) * 3.9
        const yc = Y_INT + 0.05 + 0.35 * lisse(0.4, 2.8, s) * Math.exp(-(x * x) / 1.2)
        o.position.set(x, y0 + (yc - y0) * migre, (hasard(i, 74) - 0.5) * 1.0); o.rotation.set(0, 0, 0.1 * Math.sin(t * 0.5 + i)); o.scale.set(0.2, 0.035, 0.05)
      }} />
      {/* l'adventice : tissu lâche, fibres et vasa vasorum */}
      <mesh position={[0, (Y_MED + Y_ADV) / 2, 0]}><boxGeometry args={[4, Y_MED - Y_ADV, 1.2]} /><meshPhysicalMaterial color="#E9CBA6" transparent opacity={0.45} depthWrite={false} roughness={0.8} /></mesh>
      <mesh position={[0, (Y_INT + Y_MED) / 2, 0]}><boxGeometry args={[4, Y_INT - Y_MED, 1.2]} /><meshPhysicalMaterial color="#D78E86" transparent opacity={0.22} depthWrite={false} side={DoubleSide} /></mesh>
      {at ? (
        <>
          {/* LDL qui entre dans l'intima, s'y oxyde */}
          <Lot v={v} n={90} couleur="#F2C14E" pose={(i, o, s, t) => {
            if (hasard(i, 80) > lisse(0.1, 1.6, s)) return false
            const x = (hasard(i, 81) - 0.5) * 2.4
            const ph = (t * 0.15 + hasard(i, 82)) % 1
            o.position.set(x, Y_LUM + 0.4 - ph * 0.55 * (1 + lisse(0.5, 2.5, s)), (hasard(i, 83) - 0.5) * 0.9); o.scale.setScalar(0.03)
          }} />
          {/* le cœur lipidique : macrophages gorgés de lipides (cellules spumeuses) */}
          <Lot v={v} n={45} couleur="#F0D27A" rough={0.35} pose={(i, o, s, t) => {
            const k = lisse(0.8, 2.8, s)
            if (hasard(i, 90) > k) return false
            const x = (hasard(i, 91) - 0.5) * 2.2 * k
            const h = 0.35 * k * Math.exp(-(x * x) / 1.2)
            o.position.set(x, Y_INT + 0.05 + h * hasard(i, 92), (hasard(i, 93) - 0.5) * 0.9); o.scale.setScalar((0.08 + 0.04 * hasard(i, 94)) * (1 + 0.04 * Math.sin(t * 2 + i)))
          }} />
          {/* la rupture de la chape, puis le caillot (plaquettes, fibrine) */}
          <Lot v={v} n={50} couleur="#6E1616" pose={(i, o, s) => {
            const k = lisse(3, 3.8, s)
            if (hasard(i, 95) > k) return false
            o.position.set((hasard(i, 96) - 0.5) * 0.9, Y_INT + 0.42 + hasard(i, 97) * 0.35 * k, (hasard(i, 98) - 0.5) * 0.8); o.scale.setScalar(0.06 + 0.03 * hasard(i, 99))
          }} />
          <Etiquette position={[0, Y_INT + 0.75, 0]} couleur="#8A6A10">Plaque d’athérome</Etiquette>
        </>
      ) : (
        // anévrisme : des macrophages et leurs protéases (MMP) dégradent l'élastine
        <Lot v={v} n={40} couleur="#7A5FA8" pose={(i, o, s, t) => {
          if (hasard(i, 100) > lisse(0.3, 2.5, s)) return false
          o.position.set((hasard(i, 101) - 0.5) * 3.6, Y_MED - 0.1 - hasard(i, 102) * 0.6 + 0.02 * Math.sin(t + i), (hasard(i, 103) - 0.5) * 0.9); o.scale.setScalar(0.08)
        }} />
      )}
      <Etiquette position={[-2.45, Y_LUM + 0.25, 0]} couleur="#A2342B">Lumière</Etiquette>
      <Etiquette position={[-2.45, Y_INT + 0.05, 0]}>Intima</Etiquette>
      <Etiquette position={[-2.45, (Y_INT + Y_MED) / 2, 0]} couleur="#7A2E27">Média</Etiquette>
      <Etiquette position={[-2.45, (Y_MED + Y_ADV) / 2, 0]} couleur="#8A6A40">Adventice</Etiquette>
    </group>
  )
}

/* ======================================================== bactéries : résistance */

export function TissuResistance({ v }: { v: Pilote }) {
  // une gélose vue de près : E. coli (gris-vert), Klebsiella (violet) ; le plasmide de résistance (vert vif)
  const B = useMemo(() => Array.from({ length: 220 }, (_, i) => {
    const r = 1.7 * Math.sqrt(hasard(i, 1)), th = hasard(i, 2) * Math.PI * 2
    return { x: r * Math.cos(th), z: r * Math.sin(th) * 0.55, a: hasard(i, 3) * Math.PI, kleb: i % 5 === 0, resistante: i % 23 === 0, receveuse: hasard(i, 4) < 0.4 }
  }), [])
  // à s ≥ 1 l'antibiotique arrive ; les sensibles meurent ; les résistantes repeuplent ; le plasmide passe aux voisines
  const etat = (i: number, s: number) => {
    const b = B[i]
    const porte = b.resistante || (b.receveuse && s > 2.6 && hasard(i, 5) < lisse(2.6, 4, s))
    const meurt = !porte && s > 1 && hasard(i, 6) < lisse(1, 1.9, s)
    const repousse = porte || (s > 2 && b.resistante)
    return { porte, meurt, repousse }
  }
  return (
    <group>
      <mesh position={[0, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.6, 1]}><circleGeometry args={[2, 64]} /><meshPhysicalMaterial color="#E8D9A8" roughness={0.7} /></mesh>
      <Lot v={v} n={B.length} geo="capsule" couleur="#ffffff" couleurs={(i, s) => {
        const e = etat(i, s)
        if (e.meurt) return '#C9C1B4'
        return e.porte ? '#2FAE5B' : B[i].kleb ? '#7C5AA6' : '#8FA39A'
      }} pose={(i, o, s, t) => {
        const b = B[i], e = etat(i, s)
        // les mortes éclatent (lyse) puis disparaissent
        if (e.meurt && hasard(i, 7) < lisse(1.6, 2.4, s)) return false
        // les porteuses se divisent et occupent la place libérée
        const k = e.porte && s > 1.8 ? 1 + 0.6 * lisse(1.8, 3, s) : 1
        o.position.set(b.x * (e.porte ? 1 : 1), 0.04, b.z); o.rotation.set(0, b.a + 0.05 * Math.sin(t + i), Math.PI / 2)
        o.scale.set(0.07, 0.11 * k * (e.meurt ? 0.9 : 1), 0.07)
      }} />
      {/* les filles des porteuses, autour d'elles */}
      <Lot v={v} n={180} geo="capsule" couleur="#2FAE5B" pose={(i, o, s) => {
        const src = B.filter((_, k) => etat(k, s).porte)
        if (!src.length || hasard(i, 8) > lisse(1.8, 3.6, s)) return false
        const b = src[i % src.length]
        const th = hasard(i, 9) * Math.PI * 2, r = 0.12 + 0.3 * hasard(i, 10) * lisse(1.8, 3.6, s)
        o.position.set(b.x + r * Math.cos(th), 0.04, b.z + r * Math.sin(th) * 0.6); o.rotation.set(0, th, Math.PI / 2); o.scale.set(0.07, 0.11, 0.07)
      }} />
      {/* l'antibiotique, en pluie fine */}
      <Lot v={v} n={120} couleur="#E05A47" pose={(i, o, s, t) => {
        if (s < 0.9) return false
        const ph = (t * 0.4 + hasard(i, 11)) % 1
        o.position.set((hasard(i, 12) - 0.5) * 3.4, 1.4 - ph * 1.4, (hasard(i, 13) - 0.5) * 1.8); o.scale.setScalar(0.022)
      }} />
      <Etiquette position={[0, 1.55, 0]} couleur="#B4472F">Antibiotique</Etiquette>
      <Etiquette position={[-0.6, -0.55, 0.9]} couleur="#2F7B49">Porteuses du plasmide</Etiquette>
    </group>
  )
}

/* ==================================================== infection urinaire (E. coli) */

export function TissuVessie({ v }: { v: Pilote }) {
  const PARAP = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: -1.8 + i * 0.45, z: 0 })), [])
  return (
    <group>
      {/* l'urothélium : couches basale et intermédiaire, et les grandes cellules en ombrelle à la surface */}
      <Lot v={v} n={60} couleur="#E6C4B8" pose={(i, o) => { o.position.set(-1.9 + (i % 20) * 0.2, -0.75 + Math.floor(i / 20) * 0.2, 0); o.scale.set(0.09, 0.09, 0.3) }} />
      <Lot v={v} n={PARAP.length} couleur="#ffffff" couleurs={(i, s) => (hasard(i, 1) < lisse(2.4, 3.6, s) * 0.5 ? '#F3D9D0' : '#EFCFC2')} pose={(i, o, s, t) => {
        const c = PARAP[i]
        // les cellules infectées se détachent (exfoliation) : la défense de l'hôte
        const part = hasard(i, 1) < lisse(2.4, 3.6, s) * 0.5 ? lisse(2.4, 3.8, s) : 0
        o.position.set(c.x, -0.05 + part * 1.1, c.z); o.rotation.set(0, 0, part * 0.6 * (hasard(i, 2) - 0.5)); o.scale.set(0.24, 0.16 + 0.01 * Math.sin(t + i), 0.45)
      }} />
      {/* les E. coli uropathogènes : s'accrochent par les fimbriae (FimH), entrent, forment des communautés intracellulaires */}
      <Lot v={v} n={160} geo="capsule" couleur="#6E8C5A" pose={(i, o, s, t) => {
        const cible = PARAP[i % PARAP.length]
        const arrive = lisse(0, 1, s - hasard(i, 3) * 0.5)
        if (arrive <= 0.01) return false
        const dedans = hasard(i, 4) < lisse(1.2, 2.6, s) * 0.7
        const y = dedans ? -0.05 + (hasard(i, 5) - 0.5) * 0.14 : 0.13 + (1 - arrive) * 1.2 + 0.02 * Math.sin(t * 3 + i)
        const r = dedans ? 0.16 : 0.22
        o.position.set(cible.x + (hasard(i, 6) - 0.5) * r * 2, y, (hasard(i, 7) - 0.5) * (dedans ? 0.3 : 0.8)); o.rotation.set(0, hasard(i, 8) * 3, Math.PI / 2 + hasard(i, 9)); o.scale.set(0.045, 0.07, 0.045)
      }} />
      {/* les neutrophiles arrivent du chorion */}
      <Lot v={v} n={24} couleur="#F2E6F2" pose={(i, o, s, t) => {
        if (hasard(i, 10) > lisse(1.5, 3, s)) return false
        o.position.set((hasard(i, 11) - 0.5) * 3.6, -1.1 + 0.9 * lisse(1.5, 3.5, s) * hasard(i, 12) + 0.03 * Math.sin(t + i), (hasard(i, 13) - 0.5) * 0.6); o.scale.setScalar(0.09)
      }} />
      <Etiquette position={[0, 1.05, 0]} couleur="#4E6B3E">E. coli uropathogènes</Etiquette>
      <Etiquette position={[-2.4, -0.05, 0]}>Cellules en ombrelle</Etiquette>
      <Etiquette position={[-2.4, -0.65, 0]}>Urothélium</Etiquette>
    </group>
  )
}

/* ================================================== biofilm sur un cathéter */

export function TissuCatheter({ v }: { v: Pilote }) {
  const amas = useMemo(() => [-1.4, -0.5, 0.4, 1.3].map((x, k) => ({ x, z: (k % 2 - 0.5) * 0.4 })), [])
  return (
    <group>
      {/* la paroi du cathéter (vue de près, plastique) */}
      <mesh position={[0, -0.35, 0]}><boxGeometry args={[4.2, 0.5, 1.3]} /><meshPhysicalMaterial color="#DCE6EC" roughness={0.15} clearcoat={0.8} /></mesh>
      {/* le film de protéines de l'hôte qui le recouvre : les bactéries s'y accrochent */}
      <mesh position={[0, -0.09, 0]}><boxGeometry args={[4.2, 0.02, 1.3]} /><meshStandardMaterial color="#F0D9B8" transparent opacity={0.8} /></mesh>
      {/* la matrice des amas : elle grossit, protège, se détache */}
      <Lot v={v} n={amas.length} couleur="#9CC79A" opacite={0.42} pose={(i, o, s, t) => {
        const k = lisse(0.4, 2.4, s)
        if (k < 0.02) return false
        const a = amas[i]
        o.position.set(a.x, -0.08, a.z); o.scale.set(0.45 * k + 0.05, 0.55 * k * (1 + 0.03 * Math.sin(t + i)), 0.4 * k + 0.05)
      }} />
      <Lot v={v} n={amas.length * 40} geo="capsule" couleur="#ffffff" couleurs={(i, s) => {
        // les persistantes (dormantes) tolèrent l'antibiotique : elles brillent
        if (s > 2 && hasard(i, 20) < 0.08) return '#F2C14E'
        return s > 2 && hasard(i, 21) < lisse(2, 2.8, s) * 0.25 ? '#C9C1B4' : '#4E8C5A'
      }} pose={(i, o, s, t) => {
        const a = amas[Math.floor(i / 40)], k = lisse(0.4, 2.4, s)
        if (hasard(i, 22) > Math.max(0.05, k)) return false
        const u = hasard(i, 23), th = hasard(i, 24) * Math.PI * 2
        // à la fin, des grappes se détachent et partent dans le sang
        const part = s > 3.2 && i % 40 < 6 ? lisse(3.2, 4, s) : 0
        o.position.set(a.x + 0.4 * k * Math.sqrt(u) * Math.cos(th) + part * 1.2, -0.06 + 0.45 * k * hasard(i, 25) + part * 1.3 + 0.01 * Math.sin(t + i), a.z + 0.35 * k * Math.sqrt(u) * Math.sin(th))
        o.rotation.set(hasard(i, 26) * 3, 0, hasard(i, 27) * 3); o.scale.set(0.05, 0.08, 0.05)
      }} />
      {/* les bactéries libres et l'antibiotique, qui tue surtout celles-là */}
      <Lot v={v} n={60} geo="capsule" couleur="#4E8C5A" pose={(i, o, s, t) => {
        if (s > 2 && hasard(i, 30) < lisse(2, 2.6, s)) return false
        const ph = (t * 0.2 + hasard(i, 31)) % 1
        o.position.set(-2 + ph * 4, 0.6 + hasard(i, 32) * 0.8, (hasard(i, 33) - 0.5) * 1.0); o.rotation.set(0, 0, t + i); o.scale.set(0.05, 0.08, 0.05)
      }} />
      <Lot v={v} n={100} couleur="#E05A47" pose={(i, o, s, t) => {
        if (s < 1.9) return false
        const ph = (t * 0.35 + hasard(i, 34)) % 1
        o.position.set(-2 + ph * 4, 0.2 + hasard(i, 35) * 1.2, (hasard(i, 36) - 0.5) * 1.1); o.scale.setScalar(0.02)
      }} />
      <Etiquette position={[-2.6, -0.35, 0]}>Cathéter</Etiquette>
      <Etiquette position={[0.4, 0.85, 0.2]} couleur="#2F6B3A">Biofilm</Etiquette>
    </group>
  )
}

/* ============================================================ candidose */

export function TissuCandidose({ v }: { v: Pilote }) {
  // un épithélium malpighien (bouche, vagin) : cellules empilées, aplaties vers la surface
  const CEL = useMemo(() => Array.from({ length: 168 }, (_, i) => ({ x: -1.9 + (Math.floor(i / 7) % 12) * 0.34 + ((i % 7) % 2) * 0.17, y: -1 + (i % 7) * 0.22, z: Math.floor(i / 84) * 0.45 - 0.22 })), [])
  const HY = useMemo(() => Array.from({ length: 9 }, (_, k) => {
    const x0 = -1.6 + k * 0.4, pts: [number, number, number][] = []
    for (let j = 0; j <= 8; j++) pts.push([x0 + 0.08 * Math.sin(j + k), 0.5 - j * 0.16, (hasard(k, 2) - 0.5) * 0.6 + 0.05 * Math.cos(j)])
    return C(pts)
  }), [])
  const pos = useMemo(() => new Vector3(), [])
  return (
    <group>
      <Lot v={v} n={CEL.length} couleur="#ffffff" couleurs={(i, s) => {
        // les cellules touchées par la candidalysine sont endommagées
        const c = CEL[i]
        const abime = c.y > 0.1 - lisse(1.6, 3.6, s) * 1.0 && hasard(i, 3) < lisse(1.6, 3.4, s) * 0.6
        return abime ? '#E3A79B' : '#EFD3C4'
      }} pose={(i, o) => {
        const c = CEL[i], h = (c.y + 1) / 1.4
        o.position.set(c.x, c.y, c.z); o.scale.set(0.17 + 0.05 * h, 0.1 - 0.04 * h, 0.21 + 0.03 * h)
      }} />
      {/* les levures à la surface */}
      <Lot v={v} n={40} couleur="#E2CF62" pose={(i, o, s) => {
        o.position.set((hasard(i, 4) - 0.5) * 3.6, 0.5 + hasard(i, 5) * 0.1, (hasard(i, 6) - 0.5) * 0.9); o.scale.set(0.09, 0.11, 0.09)
        if (s > 2.5 && hasard(i, 7) < 0.4) return false
      }} />
      {/* elles passent en filaments (hyphes) qui s'enfoncent entre les cellules */}
      <Lot v={v} n={HY.length * 24} couleur="#D9BF3E" pose={(i, o, s) => {
        const h = HY[Math.floor(i / 24)], u = (i % 24) / 23
        if (u > lisse(0.8, 3.2, s) * (0.6 + 0.4 * hasard(Math.floor(i / 24), 8))) return false
        h.getPointAt(u, pos); o.position.copy(pos); o.scale.setScalar(0.055)
      }} />
      {/* la candidalysine sécrétée à la pointe */}
      <Lot v={v} n={60} couleur="#D9534F" pose={(i, o, s, t) => {
        if (s < 1.6) return false
        const h = HY[i % HY.length], u = Math.min(1, lisse(0.8, 3.2, s) * 0.9)
        h.getPointAt(u, pos)
        const ph = (t * 0.6 + hasard(i, 9)) % 1
        o.position.set(pos.x + (hasard(i, 10) - 0.5) * 0.4 * ph, pos.y + (hasard(i, 11) - 0.5) * 0.4 * ph, pos.z); o.scale.setScalar(0.018 * (1 - ph) + 0.002)
      }} />
      <Lot v={v} n={20} couleur="#F2E6F2" pose={(i, o, s, t) => {
        if (hasard(i, 12) > lisse(2, 3.4, s)) return false
        o.position.set((hasard(i, 13) - 0.5) * 3.4, -0.9 + 1.2 * lisse(2, 3.8, s) * hasard(i, 14) + 0.03 * Math.sin(t + i), (hasard(i, 15) - 0.5) * 0.8); o.scale.setScalar(0.09)
      }} />
      <Etiquette position={[-1.2, 1.0, 0]} couleur="#8A7A30">Candida albicans</Etiquette>
      <Etiquette position={[-2.5, -0.5, 0]}>Épithélium</Etiquette>
    </group>
  )
}

/* ============================================================ aspergillose */

export function TissuAspergillose({ v }: { v: Pilote }) {
  const ALV = useMemo(() => [[-1.2, 0.2, 0], [0.1, 0.35, -0.1], [1.3, 0.1, 0.05]] as [number, number, number][], [])
  const HY = useMemo(() => Array.from({ length: 6 }, (_, k) => {
    const c = ALV[k % 3], pts: [number, number, number][] = []
    let x = c[0] + (hasard(k) - 0.5) * 0.4, y = c[1] + (hasard(k, 1) - 0.5) * 0.3, a = hasard(k, 2) * Math.PI * 2
    for (let j = 0; j <= 10; j++) { pts.push([x, y, (hasard(k, 3) - 0.5) * 0.4]); a += (j % 3 === 0 ? 0.78 : 0) * (k % 2 ? 1 : -1); x += 0.15 * Math.cos(a); y += 0.15 * Math.sin(a) - 0.05 }
    return C(pts)
  }), [ALV])
  const capillaire = useMemo(() => C([[-2.1, -1.0, 0.1], [0, -0.85, 0.2], [2.1, -1.0, 0]]), [])
  const capGeo = useMemo(() => tubeR(capillaire, () => 0.12, 60, 12), [capillaire])
  const pos = useMemo(() => new Vector3(), [])
  return (
    <group>
      {ALV.map((p, i) => (
        <mesh key={i} position={p}><sphereGeometry args={[0.6, 32, 24]} /><meshPhysicalMaterial color="#F1C9C0" transparent opacity={0.3} side={DoubleSide} depthWrite={false} roughness={0.5} /></mesh>
      ))}
      <mesh geometry={capGeo}><meshPhysicalMaterial color="#C0392B" roughness={0.4} transparent opacity={0.6} /></mesh>
      <Flux courbes={[capillaire]} n={10} vitesse={0.15} couleur="#9E1F1A" r={0.05} />
      {/* les conidies inhalées (2 à 3 µm), puis leurs macrophages */}
      <Lot v={v} n={30} couleur="#7E8F5A" pose={(i, o, s) => {
        const a = ALV[i % 3]
        if (s > 1.5 && hasard(i, 4) < 0.5) return false
        o.position.set(a[0] + (hasard(i, 5) - 0.5) * 0.7, a[1] - 0.2 + (hasard(i, 6) - 0.5) * 0.4, a[2] + (hasard(i, 7) - 0.5) * 0.4); o.scale.setScalar(0.035)
      }} />
      <Lot v={v} n={6} couleur="#E9DCC8" pose={(i, o, s, t) => {
        // l'immunité baisse avec le stade : les macrophages se raréfient
        if (hasard(i, 8) < lisse(1, 2.5, s)) return false
        const a = ALV[i % 3]
        o.position.set(a[0] + 0.25 * Math.cos(t * 0.3 + i), a[1] - 0.25, a[2] + 0.2 * Math.sin(t * 0.3 + i)); o.scale.setScalar(0.13)
      }} />
      {/* immunité effondrée : les conidies germent, les hyphes se ramifient à angle aigu et percent vers le capillaire */}
      <Lot v={v} n={HY.length * 30} couleur="#8FA36A" pose={(i, o, s) => {
        const h = HY[Math.floor(i / 30)], u = (i % 30) / 29
        if (u > lisse(1.3, 3.6, s)) return false
        h.getPointAt(u, pos); o.position.copy(pos); o.scale.setScalar(0.035)
      }} />
      <Etiquette position={[0, 1.15, 0]}>Alvéoles</Etiquette>
      <Etiquette position={[2.3, -1.0, 0]} couleur="#A2342B">Capillaire</Etiquette>
      <Etiquette position={[-1.9, 0.95, 0]} couleur="#5A6B3A">Aspergillus fumigatus</Etiquette>
    </group>
  )
}

/* ==================================================== intoxication par l'amanite */

export function TissuAmanite({ v }: { v: Pilote }) {
  // des travées d'hépatocytes autour d'une veine centrale ; l'α-amanitine bloque l'ARN polymérase II
  const H = useMemo(() => {
    const a: { x: number; y: number; z: number; r: number }[] = []
    for (let k = 0; k < 8; k++) for (let j = 1; j <= 11; j++) {
      const th = (k / 8) * Math.PI * 2 + 0.15, r = 0.28 + j * 0.15
      a.push({ x: r * Math.cos(th), y: r * Math.sin(th) * 0.85, z: (hasard(k * 10 + j) - 0.5) * 0.3, r })
    }
    return a
  }, [])
  return (
    <group>
      <mesh><cylinderGeometry args={[0.2, 0.2, 1.0, 24]} /><meshPhysicalMaterial color="#3E5C9A" roughness={0.4} /></mesh>
      <Lot v={v} n={H.length} couleur="#ffffff" couleurs={(i, s) => {
        // la nécrose part du centre du lobule (autour de la veine centrale) et s'étend
        const h = H[i], atteint = lisse(0.5 + h.r * 1.2, 1.5 + h.r * 1.2, s)
        return new Color('#C98B6B').lerp(new Color('#E8DCCB'), atteint).getStyle()
      }} pose={(i, o, s) => {
        const h = H[i], atteint = lisse(0.5 + h.r * 1.2, 1.5 + h.r * 1.2, s)
        o.position.set(h.x, h.y, h.z); o.scale.set(0.085, 0.085, 0.12).multiplyScalar(1 - 0.35 * atteint)
      }} />
      {/* les noyaux : leur ARN messager n'est plus fabriqué */}
      <Lot v={v} n={H.length} couleur="#ffffff" couleurs={(i, s) => {
        const h = H[i]
        return lisse(0.4 + h.r * 1.2, 1.2 + h.r * 1.2, s) > 0.5 ? '#8A7C9C' : '#5B3F7E'
      }} pose={(i, o, s) => {
        const h = H[i], atteint = lisse(0.5 + h.r * 1.2, 1.5 + h.r * 1.2, s)
        if (atteint > 0.95) return false
        o.position.set(h.x, h.y, h.z + 0.08); o.scale.setScalar(0.035 * (1 - 0.5 * atteint))
      }} />
      {/* la toxine qui arrive par le sang et entre dans les hépatocytes */}
      <Lot v={v} n={90} couleur="#E58A1F" pose={(i, o, s, t) => {
        if (s < 0.3 || hasard(i, 40) > lisse(0.3, 1.5, s)) return false
        const h = H[Math.floor(hasard(i, 41) * H.length)], ph = (t * 0.2 + hasard(i, 42)) % 1
        o.position.set(h.x * (1.5 - 0.5 * ph), h.y * (1.5 - 0.5 * ph), h.z + 0.12); o.scale.setScalar(0.022)
      }} />
      <Etiquette position={[0, 0.65, 0.2]} couleur="#2F5389">Veine centrale</Etiquette>
      <Etiquette position={[1.9, 1.35, 0]} couleur="#8A5A3A">Hépatocytes</Etiquette>
      <Etiquette position={[-1.9, 1.35, 0]} couleur="#B5650F">α-amanitine</Etiquette>
    </group>
  )
}


/* =========================================== adénocarcinome du pancréas */

export function TissuCanalPancreas({ v }: { v: Pilote }) {
  // un canal en coupe (anneau de cellules cubiques autour d'une lumière), des acini autour
  const N = 26
  const ACINI = useMemo(() => {
    const a: [number, number, number][] = []
    for (let i = 0; i < 46; i++) {
      const x = (hasard(i, 1) - 0.5) * 4, y = (hasard(i, 2) - 0.5) * 2.4
      if (Math.hypot(x, y) < 1.05) continue
      a.push([x, y, (hasard(i, 3) - 0.5) * 0.8])
    }
    return a
  }, [])
  return (
    <group>
      <Lot v={v} n={ACINI.length * 6} couleur="#ffffff" couleurs={(i, s) => {
        // les acini envahis disparaissent sous la tumeur
        const a = ACINI[Math.floor(i / 6)]
        return Math.hypot(a[0], a[1]) < 0.9 + 1.4 * lisse(2, 3.8, s) ? '#C9B3A8' : '#B98AB8'
      }} pose={(i, o, s) => {
        const a = ACINI[Math.floor(i / 6)], k = i % 6, th = (k / 6) * Math.PI * 2
        if (Math.hypot(a[0], a[1]) < 0.9 + 1.4 * lisse(2.2, 3.8, s) && hasard(i, 4) < lisse(2.2, 3.8, s)) return false
        o.position.set(a[0] + 0.14 * Math.cos(th), a[1] + 0.14 * Math.sin(th), a[2]); o.rotation.set(0, 0, th); o.scale.set(0.1, 0.065, 0.09)
      }} />
      {/* l'épithélium du canal : cubique, puis haut et chargé de mucus (lésion précurseur), puis atypique */}
      <Lot v={v} n={N} couleur="#ffffff" couleurs={(i, s) => (s > 1.8 && hasard(i, 5) < lisse(1.8, 2.6, s) ? '#B4472F' : s > 0.8 ? '#E9D9C2' : '#EBC9B4')} pose={(i, o, s, t) => {
        const th = (i / N) * Math.PI * 2, haut = 1 + 1.2 * lisse(0.8, 1.8, s)
        o.position.set(0.62 * Math.cos(th), 0.62 * Math.sin(th), 0); o.rotation.set(0, 0, th + Math.PI / 2)
        o.scale.set(0.075, 0.07 * haut * (1 + 0.02 * Math.sin(t + i)), 0.3)
      }} geo="box" />
      {/* les cellules tumorales envahissent le stroma */}
      <Lot v={v} n={160} couleur="#B4472F" pose={(i, o, s, t) => {
        const k = lisse(2, 3.8, s)
        if (hasard(i, 6) > k) return false
        const th = hasard(i, 7) * Math.PI * 2, r = 0.7 + (0.2 + 1.3 * hasard(i, 8)) * k
        o.position.set(r * Math.cos(th), r * Math.sin(th) * 0.8, (hasard(i, 9) - 0.5) * 0.7 + 0.01 * Math.sin(t + i)); o.scale.setScalar(0.06 + 0.02 * hasard(i, 10))
      }} />
      {/* le stroma dense (desmoplasie) : fibres et cellules étoilées activées */}
      <Lot v={v} n={140} geo="cyl" couleur="#EADBC8" pose={(i, o, s) => {
        const k = lisse(1.6, 3.6, s)
        if (hasard(i, 11) > 0.15 + 0.85 * k) return false
        const th = hasard(i, 12) * Math.PI * 2, r = 0.8 + 1.4 * hasard(i, 13)
        o.position.set(r * Math.cos(th), r * Math.sin(th) * 0.8, (hasard(i, 14) - 0.5) * 0.8); o.rotation.set(0, 0, th + 1.4); o.scale.set(0.012, 0.35, 0.012)
      }} />
      {/* un vaisseau qui emporte des cellules : les métastases */}
      <Flux courbes={[C([[-2, -1.1, 0.3], [0, -1.0, 0.35], [2, -1.15, 0.3]])]} n={8} vitesse={0.2} couleur="#9E1F1A" r={0.05} />
      <Lot v={v} n={8} couleur="#B4472F" pose={(i, o, s, t) => {
        if (s < 3.2) return false
        const ph = (t * 0.2 + i / 8) % 1
        o.position.set(-2 + ph * 4, -1.0, 0.35); o.scale.setScalar(0.06)
      }} />
      <Etiquette position={[0, 0, 0.3]} couleur="#8A7420">Lumière du canal</Etiquette>
      <Etiquette position={[-1.75, 1.35, 0]} couleur="#7A4A7A">Acini</Etiquette>
      <Etiquette position={[2.3, -1.1, 0]} couleur="#A2342B">Vaisseau</Etiquette>
    </group>
  )
}

export function tissuMicrobe(cle: string, v: Pilote) {
  switch (cle) {
    case 'pancreas/0': return <TissuIlot v={v} variante="t1" />
    case 'pancreas/1': return <TissuIlot v={v} variante="t2" />
    case 'pancreas/2': return <TissuCanalPancreas v={v} />
    case 'vaisseaux/0': return <TissuArtere v={v} variante="athero" />
    case 'vaisseaux/1': return <TissuArtere v={v} variante="anevrisme" />
    case 'colonie/0': return <TissuResistance v={v} />
    case 'colonie/1': return <TissuVessie v={v} />
    case 'biofilm/0': return <TissuCatheter v={v} />
    case 'levure/0': return <TissuCandidose v={v} />
    case 'mycelium/0': return <TissuAspergillose v={v} />
    case 'carpophore/0': return <TissuAmanite v={v} />
    default: return null
  }
}

