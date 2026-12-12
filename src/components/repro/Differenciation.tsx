import { Fleche } from '@/components/V3Shell'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Titres } from '@/components/Parcours3D'
import { CatmullRomCurve3, Color, InstancedMesh, Object3D, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three'

/**
 * De l'embryon aux organes. Le curseur avance en semaines après la fécondation :
 * - S1-S2 : la masse cellulaire interne s'aplatit en disque à deux couches ;
 * - S3 : gastrulation, des cellules de la couche du dessus plongent par la
 *   ligne primitive et forment le mésoderme et l'endoderme définitif ;
 * - S4-S8 : chaque feuillet fournit ses organes ; des flux de cellules partent
 *   des feuillets vers les organes de l'application, cliquables.
 * Les cellules bougent en permanence. Schéma : un seul organe représentatif
 * par feuillet d'origine, alors que la plupart des organes mêlent plusieurs
 * feuillets (épithélium d'un feuillet, conjonctif et vaisseaux du mésoderme).
 */
export interface Pilote { current: number }
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

export type Feuillet = 'ectoderme' | 'mesoderme' | 'endoderme'
export const FEUILLETS: Record<Feuillet, { nom: string; couleur: string; y: number }> = {
  ectoderme: { nom: 'Ectoderme', couleur: '#3E7CC4', y: 0.36 },
  mesoderme: { nom: 'Mésoderme', couleur: '#C8503C', y: 0 },
  endoderme: { nom: 'Endoderme', couleur: '#D9A520', y: -0.36 },
}

/** Les organes de l'application, rangés par feuillet d'origine de leur tissu principal. */
export const ORGANES: { key: string; nom: string; f: Feuillet; note: string }[] = [
  { key: 'cerveau', nom: 'Cerveau', f: 'ectoderme', note: 'le tube neural se ferme vers la 4e semaine' },
  { key: 'peau', nom: 'Peau', f: 'ectoderme', note: 'épiderme ; le derme vient du mésoderme' },
  { key: 'coeur', nom: 'Cœur', f: 'mesoderme', note: 'le tube cardiaque bat dès la 4e semaine' },
  { key: 'quadriceps', nom: 'Quadriceps', f: 'mesoderme', note: 'muscle squelettique, issu des somites' },
  { key: 'sternum', nom: 'Os et moelle', f: 'mesoderme', note: 'sternum : mésoderme latéral ; vertèbres : somites ; os des membres : bourgeons' },
  { key: 'rein', nom: 'Rein', f: 'mesoderme', note: 'mésoderme intermédiaire' },
  { key: 'gonades', nom: 'Gonades', f: 'mesoderme', note: 'cellules de soutien ; les cellules germinales viennent d’ailleurs et y migrent' },
  { key: 'intestin', nom: 'Intestin', f: 'endoderme', note: 'épithélium ; la musculeuse vient du mésoderme' },
  { key: 'estomac', nom: 'Estomac', f: 'endoderme', note: 'épithélium et glandes' },
  { key: 'foie', nom: 'Foie', f: 'endoderme', note: 'hépatocytes, bourgeon de l’intestin primitif' },
  { key: 'poumon', nom: 'Poumon', f: 'endoderme', note: 'épithélium des bronches et des alvéoles' },
]

const DISQUE = new Vector3(-2.3, 0, 0)
/** Le disque mesure environ 2,5 ; l'embryon formé est dessiné plus grand, pour qu'on voie ses ébauches. */
const ECHELLE_EMBRYON = 1.6
const R = 1.25
const PAR_COUCHE = 110
const PLONGEURS = 70
const FLUX = 7

function placeOrgane(i: number) {
  // un arc à droite, de haut en bas, regroupé par feuillet
  const a = 1.1 - (i / (ORGANES.length - 1)) * 2.2
  return new Vector3(0.9 + Math.cos(a) * 0.9, Math.sin(a) * 2.5, 0)
}

/*
 * L'embryon en forme de C (vu de profil, tête en haut à droite), dans le repère du disque.
 * AXE : l'axe du corps, de la tête à la queue. Le dos est du côté convexe.
 */
const AXE = new CatmullRomCurve3([
  new Vector3(0.32, 0.72, 0), new Vector3(-0.05, 0.38, 0), new Vector3(-0.24, -0.08, 0), new Vector3(-0.18, -0.55, 0), new Vector3(0.12, -0.86, 0), new Vector3(0.32, -0.8, 0),
])
const CREUX = new Vector3(0.32, -0.05, 0)
const TETE = new Vector3(0.32, 0.74, 0)
function dos(u: number, out = new Vector3()) { AXE.getPoint(u, out); return out.sub(CREUX).setZ(0).normalize() }
const rayon = (u: number) => u < 0.12 ? 0.3 : 0.3 * (1 - lisse(0.6, 1, u) * 0.75)
/** Les ébauches : où se rassemblent les cellules progénitrices de chaque tissu. */
const EBAUCHES = {
  cerveau: new Vector3(0.24, 0.84, 0),
  peau: new Vector3(0.58, 0.98, 0.15),
  coeur: new Vector3(0.38, 0.12, 0),
  somites: AXE.getPoint(0.5).add(dos(0.5).multiplyScalar(0.2)),
  bras: AXE.getPoint(0.34).add(new Vector3(0.05, 0, 0.36)),
  jambe: AXE.getPoint(0.78).add(new Vector3(0.05, 0, 0.34)),
  intermediaire: AXE.getPoint(0.62).add(new Vector3(0, 0, 0.12)),
  paroi: AXE.getPoint(0.42).add(dos(0.42).multiplyScalar(-0.26)),
  intestin: AXE.getPoint(0.7).add(dos(0.7).multiplyScalar(-0.08)),
  estomac: AXE.getPoint(0.46).add(dos(0.46).multiplyScalar(-0.1)),
  foie: new Vector3(0.22, -0.22, 0.06),
  poumon: AXE.getPoint(0.3).add(dos(0.3).multiplyScalar(-0.08)),
}
type Ebauche = keyof typeof EBAUCHES
/** D'où part, dans l'embryon, chaque organe de l'application. */
const SOURCE: Record<string, Ebauche> = {
  cerveau: 'cerveau', peau: 'peau', coeur: 'coeur', quadriceps: 'jambe', bras: 'bras', sternum: 'paroi', rein: 'intermediaire', gonades: 'intermediaire',
  intestin: 'intestin', estomac: 'estomac', foie: 'foie', poumon: 'poumon',
}
const tmp = new Vector3()
/** La place finale de la cellule i d'un feuillet dans l'embryon. */
function cible(f: Feuillet, i: number, g: Vector3): Vector3 {
  const h = (k: number) => hasard(i, k)
  if (f === 'ectoderme') {
    if (Math.abs(g.x) < 0.42) {
      // plaque neurale → tube neural le long du dos, et vésicules cérébrales dans la tête
      const u = (g.z + R) / (2 * R)
      if (u < 0.3) return TETE.clone().add(new Vector3((h(1) - 0.6) * 0.34, (h(2) - 0.3) * 0.34, (h(3) - 0.5) * 0.3))
      const w = 0.12 + (u - 0.3) / 0.7 * 0.83
      return AXE.getPoint(w).add(dos(w, tmp).multiplyScalar(rayon(w) * 0.6))
    }
    // ectoderme de surface : la peau qui enveloppe tout
    const u = h(1), a = h(2) * Math.PI * 2
    if (u < 0.22) { const d = new Vector3(Math.cos(a), Math.sin(a), (h(3) - 0.5) * 1.6).normalize(); return TETE.clone().add(d.multiplyScalar(0.46)) }
    const w = 0.12 + (u - 0.22) / 0.78 * 0.86, d = dos(w, tmp)
    return AXE.getPoint(w).add(d.multiplyScalar(Math.cos(a) * rayon(w))).add(new Vector3(0, 0, Math.sin(a) * rayon(w)))
  }
  if (f === 'mesoderme') {
    const k = h(3), j = () => new Vector3((h(4) - 0.5) * 0.14, (h(5) - 0.5) * 0.14, (h(6) - 0.5) * 0.14)
    if (k < 0.38) { // somites : des blocs pairs de part et d'autre du tube neural
      const b = Math.floor(h(1) * 14), w = 0.16 + b * 0.058, side = h(2) < 0.5 ? -1 : 1
      return AXE.getPoint(w).add(dos(w, tmp).multiplyScalar(rayon(w) * 0.35)).add(new Vector3((h(4) - 0.5) * 0.03, (h(5) - 0.5) * 0.03, side * (0.12 + h(6) * 0.04)))
    }
    if (k < 0.52) return EBAUCHES.coeur.clone().add(j())
    if (k < 0.64) return EBAUCHES.bras.clone().add(j())
    if (k < 0.76) return EBAUCHES.jambe.clone().add(j())
    if (k < 0.87) return EBAUCHES.intermediaire.clone().add(new Vector3((h(4) - 0.5) * 0.06, (h(5) - 0.5) * 0.3, (h(6) < 0.5 ? -1 : 1) * 0.12 - 0.12 * (h(6) < 0.5 ? 1 : 0)))
    return EBAUCHES.paroi.clone().add(j())
  }
  const k = hasard(i, 3)
  if (k < 0.55) { const w = 0.22 + h(1) * 0.72; return AXE.getPoint(w).add(dos(w, tmp).multiplyScalar(-0.06)).add(new Vector3(0, 0, (h(2) - 0.5) * 0.08)) }
  if (k < 0.72) return EBAUCHES.foie.clone().add(new Vector3((h(4) - 0.5) * 0.16, (h(5) - 0.5) * 0.12, (h(6) - 0.5) * 0.12))
  if (k < 0.86) return EBAUCHES.poumon.clone().add(new Vector3((h(4) - 0.5) * 0.1, (h(5) - 0.5) * 0.1, (h(6) - 0.5) * 0.14))
  return EBAUCHES.estomac.clone().add(new Vector3((h(4) - 0.5) * 0.12, (h(5) - 0.5) * 0.1, (h(6) - 0.5) * 0.1))
}

export function SceneDifferenciation({ v, onOrgane }: { v: Pilote; onOrgane: (key: string) => void }) {
  const couches = useRef<Record<Feuillet, InstancedMesh | null>>({ ectoderme: null, mesoderme: null, endoderme: null })
  const plongeurs = useRef<InstancedMesh>(null)
  const flux = useRef<InstancedMesh>(null)
  const organes = useRef<Group>(null)
  const tube = useRef<Mesh>(null)
  const ligne = useRef<Mesh>(null)
  const disque = useRef<Group>(null)
  const o = useMemo(() => new Object3D(), [])
  const etiquettes = useRef<(HTMLButtonElement | null)[]>([])
  const teintes = useMemo(() => ORGANES.map((og) => new Color(FEUILLETS[og.f].couleur)), [])
  // les cellules du disque : une grille un peu irrégulière dans un cercle
  const grille = useMemo(() => Array.from({ length: PAR_COUCHE }).map((_, i) => {
    const r = Math.sqrt((i + 0.5) / PAR_COUCHE) * R, a = i * 2.39996
    return new Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)
  }), [])
  // chaque organe est relié à l'ébauche d'où partent ses cellules, dans l'embryon formé
  const chemins = useMemo(() => ORGANES.map((og, i) => {
    const dep = EBAUCHES[SOURCE[og.key]].clone().multiplyScalar(ECHELLE_EMBRYON).add(DISQUE)
    const fin = placeOrgane(i)
    return new CatmullRomCurve3([
      dep, new Vector3(dep.x + 0.6, dep.y + (fin.y - dep.y) * 0.25, 0.35), new Vector3((dep.x + fin.x) / 2 + 0.4, (dep.y + fin.y) / 2, 0.25), fin,
    ])
  }), [])
  const cibles = useMemo(() => ({
    ectoderme: grille.map((g, i) => cible('ectoderme', i, g)),
    mesoderme: grille.map((g, i) => cible('mesoderme', i, g)),
    endoderme: grille.map((g, i) => cible('endoderme', i, g)),
  }), [grille])
  const peau = useRef<Group>(null)

  useFrame(({ clock }) => {
    const s = v.current
    const t = clock.elapsedTime
    const gastr = lisse(2.2, 3.2, s)
    const organo = lisse(5.8, 7.2, s)
    // plicature (S4-S6) : le disque se replie et s'allonge ; chaque cellule rejoint sa place dans l'embryon en C
    const forme = lisse(4.2, 5.8, s)
    // le disque se forme (S1 → S2), puis se replie un peu en tube (S4)
    if (disque.current) {
      disque.current.scale.setScalar((0.45 + 0.55 * lisse(1, 2, s)) * (1 + (ECHELLE_EMBRYON - 1) * forme))
      disque.current.rotation.x = 0.32 * (1 - forme)
      disque.current.rotation.y = Math.sin(t * 0.25) * 0.08 * (1 - forme) + 0.15 * forme * Math.sin(t * 0.2)
    }
    ;(Object.keys(FEUILLETS) as Feuillet[]).forEach((f) => {
      const m = couches.current[f]
      if (!m) return
      // le mésoderme se remplit au fil de la gastrulation ; l'endoderme définitif remplace l'hypoblaste
      const present = f === 'mesoderme' ? gastr : 1
      const n = Math.round(PAR_COUCHE * present)
      grille.forEach((g, i) => {
        const vie = 0.02 * Math.sin(t * 1.6 + i * 0.7)
        // repli du tube neural : le centre de l'ectoderme se soulève et s'enroule
        const pli = f === 'ectoderme' ? lisse(3.3, 4.3, s) * Math.max(0, 1 - Math.abs(g.x) / 0.45) * 0.35 : 0
        const c = cibles[f][i]
        o.position.set(g.x + vie, FEUILLETS[f].y + pli + vie, g.z)
        if (forme > 0) o.position.lerp(c, forme).addScalar(vie * 0.4)
        o.scale.setScalar(i < n ? 0.085 - 0.045 * forme : 0.0001)
        o.updateMatrix(); m.setMatrixAt(i, o.matrix)
      })
      m.instanceMatrix.needsUpdate = true
    })
    // la gastrulation : des cellules quittent l'épiblaste, filent vers la ligne primitive, plongent et s'étalent
    const pl = plongeurs.current
    if (pl) {
      for (let i = 0; i < PLONGEURS; i++) {
        const d = 2.2 + hasard(i) * 0.9
        const u = lisse(d, d + 0.35, s)
        const vers = hasard(i, 1) < 0.6 ? FEUILLETS.mesoderme.y : FEUILLETS.endoderme.y
        const g = grille[(i * 7) % PAR_COUCHE]
        const zLigne = (hasard(i, 2) - 0.5) * R * 1.4
        let x: number, y: number, z: number
        if (u < 0.4) { const w = u / 0.4; x = g.x * (1 - w); y = FEUILLETS.ectoderme.y; z = g.z + (zLigne - g.z) * w }
        else if (u < 0.6) { const w = (u - 0.4) / 0.2; x = 0; y = FEUILLETS.ectoderme.y + (vers - FEUILLETS.ectoderme.y) * w; z = zLigne }
        else { const w = (u - 0.6) / 0.4; x = (hasard(i, 3) - 0.5) * 2 * R * 0.8 * w; y = vers; z = zLigne }
        o.position.set(x + Math.sin(t * 3 + i) * 0.015, y, z)
        o.scale.setScalar(u > 0.01 && u < 0.99 ? 0.07 : 0.0001)
        o.updateMatrix(); pl.setMatrixAt(i, o.matrix)
      }
      pl.instanceMatrix.needsUpdate = true
    }
    if (ligne.current) { ligne.current.visible = s > 2.1 && s < 3.6; ligne.current.scale.set(1, 1, 0.3 + 0.7 * lisse(2.1, 2.6, s)) }
    if (tube.current) { const u = lisse(3.6, 4.4, s) * (1 - lisse(4.2, 4.8, s)); tube.current.visible = u > 0.02; tube.current.scale.set(u, u, u) }
    if (peau.current) {
      peau.current.visible = forme > 0.02
      peau.current.traverse((m) => { const mat = (m as Mesh).material as MeshStandardMaterial | undefined; if (mat && 'opacity' in mat) mat.opacity = (mat.userData.op ?? 0.4) * forme })
    }
    if (plongeurs.current) plongeurs.current.visible = s < 4.4
    // l'organogenèse : des flux de cellules vers chaque organe, qui grossit à mesure
    const fl = flux.current
    if (fl) {
      chemins.forEach((c, k) => {
        for (let q = 0; q < FLUX; q++) {
          const idx = k * FLUX + q
          const u = (t * 0.18 + q / FLUX + hasard(k)) % 1
          c.getPoint(u, o.position)
          o.scale.setScalar(organo > 0.02 ? 0.055 * Math.sin(u * Math.PI) + 0.01 : 0.0001)
          o.updateMatrix(); fl.setMatrixAt(idx, o.matrix)
          fl.setColorAt(idx, teintes[k])
        }
      })
      fl.instanceMatrix.needsUpdate = true
      if (fl.instanceColor) fl.instanceColor.needsUpdate = true
    }
    organes.current?.children.forEach((m, i) => {
      const u = lisse(6 + i * 0.08, 7.3 + i * 0.05, s)
      m.scale.setScalar(Math.max(0.0001, u) * (1 + 0.05 * Math.sin(t * 1.5 + i)))
      m.visible = u > 0.01
      const e = etiquettes.current[i]
      if (e) { e.style.opacity = String(u); e.style.pointerEvents = u > 0.5 ? 'auto' : 'none' }
    })
  })

  // nommer les couches du disque, selon la semaine
  const sem = v.current
  const bilaminaire = sem < 2.1
  const x0 = DISQUE.x - R - 0.25
  const titresDisque: { pos: [number, number, number]; titre: string; sous?: string }[] = bilaminaire
    ? [
        { pos: [x0 - 0.2, FEUILLETS.ectoderme.y + 0.3, 0], titre: 'Épiblaste', sous: 'donnera les trois feuillets' },
        { pos: [x0 - 0.2, FEUILLETS.endoderme.y - 0.3, 0], titre: 'Hypoblaste', sous: 'annexes (vésicule vitelline)' },
      ]
    : [
        { pos: [x0 - 0.2, FEUILLETS.ectoderme.y + 0.42, 0], titre: 'Ectoderme (bleu)' },
        { pos: [x0 - 0.35, FEUILLETS.mesoderme.y, 0], titre: 'Mésoderme (rouge)' },
        { pos: [x0 - 0.2, FEUILLETS.endoderme.y - 0.42, 0], titre: 'Endoderme (jaune)' },
      ]
  if (sem > 2.1 && sem < 3.6) titresDisque.push({ pos: [DISQUE.x + 0.4, FEUILLETS.ectoderme.y + 1.05, 0], titre: 'Ligne primitive', sous: 'les cellules y plongent : gastrulation' })
  if (sem >= 3.6 && sem < 4.4) titresDisque.push({ pos: [DISQUE.x + 0.4, FEUILLETS.ectoderme.y + 1.25, 0], titre: 'Tube neural', sous: 'se ferme vers la 4e semaine' })
  const enEmbryon = sem >= 4.9
  const W = (e: Ebauche, dx: number, dy: number): [number, number, number] => { const p = EBAUCHES[e].clone().multiplyScalar(ECHELLE_EMBRYON).add(DISQUE); return [p.x + dx, p.y + dy, 0] }
  const titresEmbryon: { pos: [number, number, number]; titre: string; sous?: string }[] = enEmbryon ? [
    { pos: W('cerveau', -0.55, 0.75), titre: 'Tube neural et cerveau', sous: 'ectoderme' },
    { pos: W('somites', -0.95, -0.12), titre: 'Somites', sous: 'muscles, vertèbres, derme' },
    { pos: W('bras', -1.1, 0.5), titre: 'Bourgeon du bras', sous: 'os et muscles du membre' },
    { pos: W('jambe', -0.95, -0.25), titre: 'Bourgeon de la jambe' },
    ...(sem < 6.2 ? [
      { pos: W('coeur', 0.75, 0.1) as [number, number, number], titre: 'Cœur', sous: 'il bat depuis la 4e semaine' },
      { pos: W('foie', 0.7, -0.35) as [number, number, number], titre: 'Intestin primitif', sous: 'endoderme : foie, poumons, estomac' },
    ] : []),
  ] : []
  const titresVus = enEmbryon ? titresEmbryon : titresDisque
  return (
    <group position={[0, 0.3, 0]}>
      <Titres items={titresVus} />
      <group position={DISQUE} ref={disque} rotation={[0.32, 0, 0]}>
        {(Object.keys(FEUILLETS) as Feuillet[]).map((f) => (
          <instancedMesh key={f} ref={(el) => { couches.current[f] = el }} args={[undefined, undefined, PAR_COUCHE]}>
            <sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={FEUILLETS[f].couleur} roughness={0.5} />
          </instancedMesh>
        ))}
        <instancedMesh ref={plongeurs} args={[undefined, undefined, PLONGEURS]}>
          <sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#B35A9E" roughness={0.5} />
        </instancedMesh>
        {/* la ligne primitive : le sillon par lequel les cellules plongent */}
        <mesh ref={ligne} position={[0, FEUILLETS.ectoderme.y + 0.06, 0]} visible={false}><boxGeometry args={[0.07, 0.04, R * 1.5]} /><meshStandardMaterial color="#7A3E70" /></mesh>
        {/* le tube neural, qui se ferme au-dessus de l'ectoderme */}
        <mesh ref={tube} position={[0, FEUILLETS.ectoderme.y + 0.42, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <cylinderGeometry args={[0.13, 0.13, R * 1.6, 20, 1, true]} /><meshStandardMaterial color="#2F67AA" roughness={0.45} />
        </mesh>
        {/* l'embryon vers 7-8 semaines, vu de profil : grosse tête, yeux, arcs pharyngiens, bourgeons des membres, queue qui régresse */}
        <group ref={peau} visible={false}>
          <mesh><tubeGeometry args={[AXE, 60, 0.31, 18, false]} /><meshStandardMaterial color="#F0C9B8" roughness={0.55} transparent opacity={0} depthWrite={false} /></mesh>
          <mesh position={TETE} scale={[0.5, 0.48, 0.44]}><sphereGeometry args={[1, 32, 22]} /><meshStandardMaterial color="#F0C9B8" roughness={0.55} transparent opacity={0} depthWrite={false} /></mesh>
          <mesh position={[0.62, 0.7, 0.24]}><sphereGeometry args={[0.055, 14, 10]} /><meshStandardMaterial color="#2B2B33" transparent opacity={0} userData={{ op: 0.9 }} /></mesh>
          {[EBAUCHES.bras, EBAUCHES.jambe].map((p, i) => (
            <mesh key={i} position={[p.x, p.y, p.z + 0.05]} rotation={[0, 0, i ? -0.5 : 0.4]} scale={[0.1, 0.2, 0.1]}><sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color="#F0C9B8" roughness={0.55} transparent opacity={0} userData={{ op: 0.45 }} /></mesh>
          ))}
          {[0, 1, 2].map((k) => <mesh key={k} position={[0.36 + k * 0.03, 0.3 - k * 0.1, 0.18]} rotation={[0, 0, 0.9]} scale={[0.09, 0.025, 0.05]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#E6B0A0" transparent opacity={0} userData={{ op: 0.6 }} /></mesh>)}
          {/* cordon ombilical, côté ventral */}
          <mesh position={[0.42, -0.35, 0]} rotation={[0, 0, -1.1]}><cylinderGeometry args={[0.07, 0.07, 0.45, 12]} /><meshStandardMaterial color="#E9D3C9" transparent opacity={0} userData={{ op: 0.5 }} /></mesh>
        </group>
      </group>
      <instancedMesh ref={flux} args={[undefined, undefined, ORGANES.length * FLUX]}>
        <sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#FFFFFF" />
      </instancedMesh>
      <group ref={organes}>
        {ORGANES.map((og, i) => (
          <mesh key={og.key} position={placeOrgane(i)}>
            <sphereGeometry args={[0.2, 24, 16]} /><meshPhysicalMaterial color={FEUILLETS[og.f].couleur} roughness={0.35} clearcoat={0.4} />
          </mesh>
        ))}
      </group>
      <group>
        {/* drei ouvre une racine React par <Html> et la première reste vide ici : une sentinelle la prend */}
        <Html><span /></Html>
        {ORGANES.map((og, i) => {
          const p = placeOrgane(i)
          return (
            <Html key={og.key} position={[p.x + 0.3, p.y, 0]} distanceFactor={9} zIndexRange={[5, 0]}>
              <button ref={(el) => { etiquettes.current[i] = el }} type="button" onClick={() => onOrgane(og.key)}
                style={{ whiteSpace: 'nowrap', font: '500 13px/1.2 Archivo, system-ui, sans-serif', color: '#151A1A', background: 'rgba(244,242,236,0.92)', border: '1px solid rgba(21,26,26,0.18)', borderLeft: `3px solid ${FEUILLETS[og.f].couleur}`, borderRadius: 2, padding: '3px 8px', cursor: 'pointer', transform: 'translateY(-50%)', opacity: 0, transition: 'opacity 0.2s' }}>
                {og.nom} <Fleche taille="s" />
              </button>
            </Html>
          )
        })}
      </group>
    </group>
  )
}
