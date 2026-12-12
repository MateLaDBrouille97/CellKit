import { forwardRef, useMemo, type ReactNode } from 'react'
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, IcosahedronGeometry, Vector3, type Group,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Un neurone pyramidal du cortex, construit d'après sa morphologie réelle :
 * - un corps cellulaire (soma) triangulaire, d'où part une dendrite apicale
 *   qui monte vers la surface et se ramifie en touffe ;
 * - des dendrites basales qui rayonnent autour du soma, se divisent deux à
 *   trois fois et s'amincissent, couvertes d'épines (les synapses) ;
 * - un cône d'émergence puis un axone, gainé de myéline par segments séparés
 *   par des nœuds de Ranvier, qui se termine en boutons synaptiques.
 * Les proportions sont compressées (un axone réel est bien plus long).
 * `graine` fait varier l'arborisation d'un neurone à l'autre.
 */
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

/** Un tube dont le rayon décroît le long de la courbe (une dendrite qui s'affine). */
function tubeEffile(c: CatmullRomCurve3, r0: number, r1: number, n = 18, rad = 7) {
  const cadres = c.computeFrenetFrames(n, false)
  const pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = c.getPointAt(u), N = cadres.normals[i], B = cadres.binormals[i], rr = r0 + (r1 - r0) * u
    for (let k = 0; k <= rad; k++) {
      const a = (k / rad) * Math.PI * 2
      pos.push(p.x + rr * (Math.cos(a) * N.x + Math.sin(a) * B.x), p.y + rr * (Math.cos(a) * N.y + Math.sin(a) * B.y), p.z + rr * (Math.cos(a) * N.z + Math.sin(a) * B.z))
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < rad; k++) {
    const a = i * (rad + 1) + k, b = a + rad + 1
    idx.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx)
  return g.toNonIndexed()
}

/** Ne garder que les positions : toutes les pièces doivent avoir les mêmes attributs pour être fusionnées. */
function seulPos(g: BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g
  const o = new BufferGeometry()
  o.setAttribute('position', n.getAttribute('position'))
  return o
}

function sphere(p: Vector3, r: number, d = 1) {
  const g = new IcosahedronGeometry(r, d)
  g.translate(p.x, p.y, p.z)
  return g.toNonIndexed()
}

/** L'arbre dendritique et le soma (une géométrie), la myéline (une autre), les boutons (une troisième). */
export function construisNeurone(graine: number) {
  const dendrites: BufferGeometry[] = []
  const epines: BufferGeometry[] = []
  const perpendiculaire = (d: Vector3) => new Vector3(d.y + 0.3, -d.x + 0.2, d.z + 0.5).cross(d).normalize()
  const branche = (depart: Vector3, dir: Vector3, long: number, r: number, niveau: number, k: number) => {
    const fin = depart.clone().addScaledVector(dir, long)
    const coude = depart.clone().lerp(fin, 0.5).addScaledVector(perpendiculaire(dir), long * 0.12 * (hasard(k, graine) - 0.5))
    const c = new CatmullRomCurve3([depart, coude, fin])
    dendrites.push(tubeEffile(c, r, r * 0.62))
    // des épines sur les branches fines : ce sont elles qui reçoivent les synapses
    if (niveau >= 1) for (let e = 0; e < 5; e++) {
      const p = c.getPointAt(0.2 + 0.15 * e)
      epines.push(sphere(p.addScaledVector(perpendiculaire(dir).applyAxisAngle(dir, e * 2.1), r * 0.9), 0.012, 0))
    }
    if (niveau >= 2) return
    for (const cote of [-1, 1]) {
      const nd = dir.clone().applyAxisAngle(perpendiculaire(dir), cote * (0.45 + 0.2 * hasard(k + cote, graine))).normalize()
      branche(fin, nd, long * 0.68, r * 0.62, niveau + 1, k * 3 + cote + 7)
    }
  }
  // le soma : une pyramide arrondie
  const soma = new IcosahedronGeometry(0.11, 3)
  const p = soma.attributes.position as BufferAttribute
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const pointe = Math.max(0, v.y / 0.11) * 0.06
    v.multiplyScalar(1 + 0.08 * Math.sin(v.x * 40 + graine) * Math.sin(v.z * 37))
    v.y += pointe
    p.setXYZ(i, v.x, v.y * 1.15, v.z)
  }
  dendrites.push(soma.toNonIndexed())
  // la dendrite apicale monte, puis sa touffe s'ouvre
  branche(new Vector3(0, 0.14, 0), new Vector3(0.05 * (hasard(graine) - 0.5), 1, 0.05).normalize(), 0.55, 0.028, 0, 1)
  // les dendrites basales rayonnent
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + hasard(k, graine)
    branche(new Vector3(Math.cos(a) * 0.08, -0.04, Math.sin(a) * 0.08), new Vector3(Math.cos(a), -0.35 - 0.3 * hasard(k, 2), Math.sin(a)).normalize(), 0.3, 0.02, 1, k + 20)
  }
  // le cône d'émergence et l'axone, qui descend
  const axe = new CatmullRomCurve3([new Vector3(0, -0.1, 0), new Vector3(0.03, -0.5, 0.02), new Vector3(-0.04, -0.95, 0.05), new Vector3(0.02, -1.35, 0)])
  dendrites.push(tubeEffile(new CatmullRomCurve3([new Vector3(0, -0.08, 0), new Vector3(0, -0.16, 0)]), 0.04, 0.014, 4))
  dendrites.push(tubeEffile(axe, 0.012, 0.01, 30))
  // la myéline : des manchons séparés par les nœuds de Ranvier
  const myeline: BufferGeometry[] = []
  for (let m = 0; m < 5; m++) {
    const u0 = 0.14 + m * 0.16, u1 = u0 + 0.13
    const seg = new CatmullRomCurve3([axe.getPointAt(u0), axe.getPointAt((u0 + u1) / 2), axe.getPointAt(u1)])
    myeline.push(tubeEffile(seg, 0.028, 0.028, 8, 10))
  }
  // l'arborisation terminale et ses boutons synaptiques
  const boutons: BufferGeometry[] = []
  const bout = axe.getPointAt(1)
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2
    const fin = bout.clone().add(new Vector3(Math.cos(a) * 0.12, -0.08 - 0.04 * hasard(b), Math.sin(a) * 0.12))
    dendrites.push(tubeEffile(new CatmullRomCurve3([bout, bout.clone().lerp(fin, 0.5).add(new Vector3(0, -0.02, 0)), fin]), 0.008, 0.006, 8))
    boutons.push(sphere(fin, 0.022, 1))
  }
  const corps = mergeGeometries([...dendrites, ...epines].map(seulPos))
  corps.computeVertexNormals()
  const gaine = mergeGeometries(myeline.map(seulPos)); gaine.computeVertexNormals()
  const term = mergeGeometries(boutons.map(seulPos)); term.computeVertexNormals()
  return { corps, gaine, term }
}

/** Le neurone prêt à poser ; les matériaux sont fournis par l'appelant (pour les faire clignoter ou pâlir). */
export const NeuroneRealiste = forwardRef<Group, { graine: number; couleur?: string; children?: ReactNode }>(function NeuroneRealiste({ graine, couleur = '#D9C7E0', children }, ref) {
  const g = useMemo(() => construisNeurone(graine), [graine])
  return (
    <group ref={ref}>
      <mesh geometry={g.corps}><meshPhysicalMaterial color={couleur} roughness={0.45} sheen={0.6} sheenColor="#F4ECF7" emissive="#F2C14E" emissiveIntensity={0} /></mesh>
      <mesh geometry={g.gaine}><meshPhysicalMaterial color="#F3EFE6" roughness={0.35} clearcoat={0.4} /></mesh>
      <mesh geometry={g.term}><meshStandardMaterial color="#E3B53E" roughness={0.4} /></mesh>
      {children}
    </group>
  )
})
