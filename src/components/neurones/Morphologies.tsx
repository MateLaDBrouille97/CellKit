import { useMemo } from 'react'
import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { construisNeurone } from '@/components/NeuroneRealiste'
import { eventail } from '@/components/cortex/CerveletDecor'

/**
 * Une forme reconnaissable pour chaque type de neurone, construite en
 * géométrie (pas de modèle importé) : corps, dendrites, axone, gaine de
 * myéline, boutons. Quand c'est parlant, ses cibles sont dessinées en
 * fantôme : les corps que la cellule en panier enserre, les segments
 * initiaux que le chandelier inhibe, la fibre musculaire du motoneurone,
 * les photorécepteurs de la cellule bipolaire. Unités : ≈ 4 de haut.
 */

export type TypeNeurone = 'pyramidal' | 'etoile' | 'panier' | 'chandelier' | 'martinotti' | 'purkinje' | 'grain' | 'moto' | 'dopamine' | 'pseudo' | 'bipolaire'

const HAUT = new Vector3(0, 1, 0)
const v = (x: number, y: number, z = 0) => new Vector3(x, y, z)
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const seul = (g: BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; const o = new BufferGeometry(); o.setAttribute('position', n.getAttribute('position')); return o }
function seg(a: Vector3, b: Vector3, r0: number, r1 = r0) {
  const d = b.clone().sub(a)
  const g = new CylinderGeometry(r1, r0, Math.max(0.001, d.length()), 7, 1, true)
  g.applyQuaternion(new Quaternion().setFromUnitVectors(HAUT, d.clone().normalize()))
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  return g
}
function boule(p: Vector3, r: number, sx = 1, sy = 1, sz = 1) { const g = new SphereGeometry(r, 16, 12); g.scale(sx, sy, sz); g.translate(p.x, p.y, p.z); return g }
function courbe(pts: Vector3[], r0: number, r1: number, n = 12) {
  const c = new CatmullRomCurve3(pts), out: BufferGeometry[] = []
  for (let i = 0; i < n; i++) out.push(seg(c.getPointAt(i / n), c.getPointAt((i + 1) / n), r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n))
  return { geos: out, c }
}
/** Un arbre qui se divise : départ, direction, longueur, rayon, profondeur. */
function arbre(out: BufferGeometry[], p: Vector3, dir: Vector3, long: number, r: number, n: number, k: number, ecart = 0.55, plat = false) {
  const fin = p.clone().addScaledVector(dir, long)
  out.push(seg(p, fin, r, r * 0.75))
  if (n <= 0) return fin
  const axe = plat ? v(0, 0, 1) : v(dir.y + 0.3, -dir.x + 0.2, dir.z + 0.6).cross(dir).normalize()
  for (const s of [-1, 1]) arbre(out, fin, dir.clone().applyAxisAngle(axe, s * (ecart + 0.2 * hasard(k + s, n))).normalize(), long * 0.72, r * 0.72, n - 1, k * 2 + (s > 0 ? 1 : 0), ecart, plat)
  return fin
}
const fusion = (gs: BufferGeometry[]) => { if (!gs.length) return null; const g = mergeGeometries(gs.map(seul)); g.computeVertexNormals(); return g }

export interface Morpho { corps: BufferGeometry; gaine: BufferGeometry | null; boutons: BufferGeometry | null; fantomes: BufferGeometry | null; echelle: number }

export function construis(type: TypeNeurone): Morpho {
  const c: BufferGeometry[] = [], g: BufferGeometry[] = [], b: BufferGeometry[] = [], f: BufferGeometry[] = []
  const gaine = (cv: CatmullRomCurve3, de: number, a: number, n: number, r: number) => {
    for (let i = 0; i < n; i++) { const u0 = de + i * (a - de) / n, u1 = u0 + (a - de) / n * 0.82; g.push(...courbe([cv.getPointAt(u0), cv.getPointAt((u0 + u1) / 2), cv.getPointAt(u1)], r, r, 4).geos) }
  }
  switch (type) {
    case 'pyramidal': {
      const n = construisNeurone(5)
      return { corps: n.corps, gaine: n.gaine, boutons: n.term, fantomes: null, echelle: 1.6 }
    }
    case 'etoile': {
      c.push(boule(v(0, 0), 0.16))
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, e = (hasard(k) - 0.5) * 0.8
        const fin = arbre(c, v(Math.cos(a) * 0.12, Math.sin(a) * 0.12, e * 0.1), v(Math.cos(a), Math.sin(a), e).normalize(), 0.45, 0.03, 1, k)
        for (let s = 0; s < 4; s++) b.push(boule(fin.clone().lerp(v(0, 0), 0.2 + s * 0.15).add(v(0, 0, 0.03)), 0.014))
      }
      // l'axone reste local : il remonte et se ramifie dans les couches voisines
      const ax = courbe([v(0, 0.15), v(0.1, 0.55), v(-0.05, 0.95)], 0.014, 0.01)
      c.push(...ax.geos); arbre(c, v(-0.05, 0.95), v(0.2, 1, 0).normalize(), 0.25, 0.012, 2, 3, 0.8)
      return { corps: fusion(c)!, gaine: null, boutons: fusion(b), fantomes: null, echelle: 1.8 }
    }
    case 'panier': {
      c.push(boule(v(0, 0.6), 0.14))
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; arbre(c, v(0, 0.6), v(Math.cos(a), Math.sin(a) * 0.6 + 0.3, Math.sin(a + 1)).normalize(), 0.4, 0.025, 1, k) }
      // l'axone court à l'horizontale et forme un « panier » autour de chaque corps cible
      const cibles = [v(-1.1, -0.5), v(0, -0.7, 0.3), v(1.1, -0.45)]
      c.push(...courbe([v(0, 0.48), v(0, 0.1), v(-1.1, -0.1), v(-1.1, -0.3)], 0.014, 0.012).geos)
      c.push(...courbe([v(0, 0.1), v(0.6, 0), v(1.1, -0.2)], 0.012, 0.01).geos)
      c.push(...courbe([v(0, 0.1), v(0, -0.4, 0.3)], 0.012, 0.01).geos)
      for (const p of cibles) {
        f.push(boule(p, 0.22, 1, 1.2, 1))
        const t = new TorusGeometry(0.26, 0.012, 6, 24); t.rotateX(Math.PI / 2); t.translate(p.x, p.y, p.z); c.push(t)
        const t2 = new TorusGeometry(0.26, 0.012, 6, 24); t2.rotateY(Math.PI / 2); t2.translate(p.x, p.y, p.z); c.push(t2)
        for (let s = 0; s < 6; s++) { const a = s * 1.05; b.push(boule(p.clone().add(v(Math.cos(a) * 0.26, 0.05 * (s % 2), Math.sin(a) * 0.26)), 0.03)) }
      }
      return { corps: fusion(c)!, gaine: null, boutons: fusion(b), fantomes: fusion(f), echelle: 1.6 }
    }
    case 'chandelier': {
      c.push(boule(v(0, 0.9), 0.13))
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; arbre(c, v(0, 0.9), v(Math.cos(a), 0.6 + Math.sin(a) * 0.5, Math.sin(a)).normalize(), 0.35, 0.022, 1, k) }
      // l'axone se ramifie en « bougies » : des rangées verticales de boutons, chacune sur un segment initial d'axone
      c.push(...courbe([v(0, 0.78), v(0, 0.3), v(0, 0.05)], 0.013, 0.011).geos)
      for (let k = 0; k < 5; k++) {
        const x = -1 + k * 0.5, z = (k % 2) * 0.25
        c.push(...courbe([v(0, 0.05), v(x * 0.6, -0.05, z * 0.5), v(x, -0.25, z)], 0.01, 0.008, 6).geos)
        c.push(seg(v(x, -0.25, z), v(x, -0.8, z), 0.008))
        for (let s = 0; s < 6; s++) b.push(boule(v(x + 0.035, -0.3 - s * 0.09, z), 0.026))
        // le corps cible et son segment initial, en fantôme
        f.push(boule(v(x, -1.25, z), 0.18, 1, 1.25, 1))
        f.push(seg(v(x, -1.03, z), v(x, -0.25, z), 0.03, 0.02))
      }
      return { corps: fusion(c)!, gaine: null, boutons: fusion(b), fantomes: fusion(f), echelle: 1.5 }
    }
    case 'martinotti': {
      c.push(boule(v(0, -1.1), 0.13, 1, 1.3, 1))
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; arbre(c, v(0, -1.1), v(Math.cos(a), -0.3 + Math.sin(a) * 0.3, Math.sin(a)).normalize(), 0.35, 0.022, 1, k) }
      // l'axone monte jusqu'à la couche I et s'y étale à l'horizontale
      const ax = courbe([v(0, -0.96), v(0.05, 0), v(-0.05, 1.0), v(0, 1.5)], 0.013, 0.011, 16)
      c.push(...ax.geos)
      for (const s of [-1, 1]) for (const z of [-0.3, 0.3]) {
        const br = courbe([v(0, 1.5), v(s * 0.6, 1.6, z * 0.5), v(s * 1.4, 1.55, z)], 0.01, 0.008, 8)
        c.push(...br.geos)
        for (let i = 1; i < 6; i++) b.push(boule(br.c.getPointAt(i / 6), 0.022))
      }
      return { corps: fusion(c)!, gaine: null, boutons: fusion(b), fantomes: null, echelle: 1.5 }
    }
    case 'purkinje': {
      return { corps: eventail(4, 24), gaine: null, boutons: null, fantomes: null, echelle: 0.16 }
    }
    case 'grain': {
      c.push(boule(v(0, -1.2), 0.09))
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.3
        const fin = v(Math.cos(a) * 0.3, -1.3 - 0.05 * k, Math.sin(a) * 0.3)
        c.push(seg(v(0, -1.2), fin, 0.012)); b.push(boule(fin, 0.035, 1, 0.6, 1)) // la « griffe » sur une rosette moussue
      }
      // l'axone monte, puis se divise en T : la fibre parallèle
      c.push(...courbe([v(0, -1.1), v(0.05, 0), v(0, 1.2)], 0.008, 0.008, 12).geos)
      c.push(seg(v(0, 1.2, -1.6), v(0, 1.2, 1.6), 0.007))
      for (let i = 0; i < 10; i++) b.push(boule(v(0, 1.2, -1.5 + i * 0.33), 0.018))
      return { corps: fusion(c)!, gaine: null, boutons: fusion(b), fantomes: null, echelle: 1.5 }
    }
    case 'moto': {
      c.push(boule(v(0, 1.0), 0.26, 1.1, 1, 0.9))
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; arbre(c, v(0, 1.0), v(Math.cos(a), Math.sin(a) * 0.8, Math.sin(a * 2) * 0.6).normalize(), 0.45, 0.05, 2, k, 0.5) }
      // un axone long et gainé, jusqu'à la plaque motrice sur une fibre musculaire
      const ax = courbe([v(0, 0.75), v(0.1, 0), v(-0.1, -1.0), v(0, -1.7)], 0.03, 0.025, 20)
      c.push(...ax.geos); gaine(ax.c, 0.12, 0.92, 5, 0.06)
      for (let k = 0; k < 5; k++) { const x = -0.3 + k * 0.15; c.push(seg(v(0, -1.7), v(x, -1.9, 0.1), 0.012)); b.push(boule(v(x, -1.92, 0.1), 0.04, 1.2, 0.5, 1)) }
      f.push(...[seg(v(-1.6, -2.05, 0), v(1.6, -2.05, 0), 0.14)])
      return { corps: fusion(c)!, gaine: fusion(g), boutons: fusion(b), fantomes: fusion(f), echelle: 1.3 }
    }
    case 'dopamine': {
      c.push(boule(v(0, 1.2), 0.2, 1.2, 0.9, 1))
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.5; arbre(c, v(0, 1.2), v(Math.cos(a), Math.sin(a) * 0.4 - 0.2, Math.sin(a)).normalize(), 0.7, 0.035, 1, k, 0.4) }
      // un axone fin, non gainé, qui se ramifie énormément dans le striatum
      c.push(...courbe([v(0, 1.0), v(0.1, 0.4), v(0, -0.3)], 0.012, 0.01, 10).geos)
      const tmp: BufferGeometry[] = []
      arbre(tmp, v(0, -0.3), v(0, -1, 0), 0.42, 0.018, 5, 1, 0.65)
      c.push(...tmp)
      for (let i = 0; i < 60; i++) b.push(boule(v((hasard(i) - 0.5) * 2.2, -0.9 - hasard(i, 1) * 1.1, (hasard(i, 2) - 0.5) * 1.6), 0.022))
      return { corps: fusion(c)!, gaine: null, boutons: fusion(b), fantomes: null, echelle: 1.4 }
    }
    case 'pseudo': {
      c.push(boule(v(0, 0.8), 0.22))
      // un seul prolongement, qui se divise en T : une branche vers la peau, une vers la moelle
      c.push(...courbe([v(0, 0.58), v(0.05, 0.3), v(0, 0)], 0.025, 0.025, 6).geos)
      const peau = courbe([v(0, 0), v(-1, -0.05), v(-2, 0)], 0.025, 0.02, 14)
      const moelle = courbe([v(0, 0), v(1, -0.05), v(2, 0.05)], 0.025, 0.02, 14)
      c.push(...peau.geos, ...moelle.geos)
      gaine(peau.c, 0.08, 0.85, 4, 0.05); gaine(moelle.c, 0.08, 0.85, 4, 0.05)
      for (let k = 0; k < 5; k++) c.push(seg(v(-2, 0), v(-2.3 - 0.1 * (k % 2), -0.3 + k * 0.15, (k - 2) * 0.08), 0.008)) // terminaisons libres dans la peau
      for (let k = 0; k < 3; k++) b.push(boule(v(2.15, -0.15 + k * 0.15), 0.035))
      return { corps: fusion(c)!, gaine: fusion(g), boutons: fusion(b), fantomes: null, echelle: 1.3 }
    }
    case 'bipolaire': {
      c.push(boule(v(0, 0), 0.13, 0.8, 1.5, 0.8))
      // une dendrite vers les photorécepteurs, un axone vers la cellule ganglionnaire
      c.push(...courbe([v(0, 0.18), v(0.03, 0.8), v(0, 1.3)], 0.02, 0.012, 8).geos)
      for (let k = 0; k < 4; k++) c.push(seg(v(0, 1.3), v((k - 1.5) * 0.12, 1.45, (k % 2) * 0.1), 0.008))
      c.push(...courbe([v(0, -0.18), v(-0.03, -0.8), v(0, -1.3)], 0.018, 0.012, 8).geos)
      for (let k = 0; k < 3; k++) b.push(boule(v((k - 1) * 0.1, -1.38, 0), 0.03))
      for (let k = 0; k < 4; k++) f.push(seg(v((k - 1.5) * 0.12, 1.5, (k % 2) * 0.1), v((k - 1.5) * 0.12, 2.0, (k % 2) * 0.1), 0.045)) // bâtonnets
      f.push(boule(v(0, -1.65), 0.2))
      return { corps: fusion(c)!, gaine: null, boutons: fusion(b), fantomes: fusion(f), echelle: 1.5 }
    }
  }
}

export function NeuroneType3D({ type, couleur }: { type: TypeNeurone; couleur: string }) {
  const m = useMemo(() => construis(type), [type])
  return (
    <group scale={m.echelle} position={type === 'purkinje' ? [0, -2.6, 0] : [0, 0, 0]}>
      <mesh geometry={m.corps}><meshPhysicalMaterial color={couleur} roughness={0.45} sheen={0.6} sheenColor="#F4ECF7" /></mesh>
      {m.gaine && <mesh geometry={m.gaine}><meshPhysicalMaterial color="#F3EFE6" roughness={0.35} clearcoat={0.4} /></mesh>}
      {m.boutons && <mesh geometry={m.boutons}><meshStandardMaterial color="#E3B53E" roughness={0.4} /></mesh>}
      {m.fantomes && <mesh geometry={m.fantomes}><meshStandardMaterial color="#C9C3BB" transparent opacity={0.35} depthWrite={false} /></mesh>}
    </group>
  )
}
