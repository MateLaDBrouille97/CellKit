import { createContext, useContext, useMemo, useRef } from 'react'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, CylinderGeometry, Quaternion, Vector3, type Group, type Mesh, type Object3D } from 'three'
import type { Anatomie, Cote } from './RiggedHand'

/**
 * Le bras de l'opérateur.
 *
 * Une main au bout d'un morceau de manche ne peut pas être juste : elle n'est
 * reliée à rien. Ici chaque main appartient à un bras — épaule, bras, coude,
 * avant-bras, poignet — et les deux épaules sont celles d'un même opérateur,
 * assis devant la paillasse, sous ses propres yeux.
 *
 * Le coude est résolu à chaque image (IK à deux segments) : il se place sur le
 * cercle des positions possibles, là où l'avant-bras s'aligne le mieux avec
 * l'axe naturel de la main — c'est ce qui garde le poignet dans ses
 * amplitudes — avec une préférence pour un coude bas et vers l'extérieur, et
 * jamais sous la paillasse. Si la main est trop loin, l'opérateur se penche :
 * l'épaule avance vers elle.
 *
 * Mesures (unités de scène, 1 = 10 cm) : bras 29 cm, avant-bras 25,5 cm.
 */

const L_BRAS = 2.9
const L_AVANT = 2.55
const SOL_COUDE = 0.42

export interface Operateur { epaules: Record<Cote, Vector3> }

/** Les épaules, d'après l'endroit où se tiennent les yeux et ce qu'ils regardent. */
export function operateurDepuis(oeil: [number, number, number], cible: [number, number, number]): Operateur {
  const e = new Vector3(...oeil)
  const c = new Vector3(...cible)
  const f = c.clone().sub(e)
  f.y = 0
  if (f.lengthSq() < 1e-6) f.set(0, 0, -1)
  f.normalize()
  const droite = new Vector3().crossVectors(f, new Vector3(0, 1, 0)).normalize()
  // l'opérateur est assis au poste : épaules à 35 cm en retrait du centre de travail,
  // 36 cm au-dessus de la paillasse, 35 cm d'écart — quelle que soit la caméra, souvent plus reculée
  const base = new Vector3(c.x, 3.6, c.z).sub(f.clone().multiplyScalar(3.5))
  return {
    epaules: {
      droite: base.clone().add(droite.clone().multiplyScalar(1.75)),
      gauche: base.clone().add(droite.clone().multiplyScalar(-1.75)),
    },
  }
}

const defaut = operateurDepuis([1.5, 5.3, 5.6], [0, 1, 0])
export const OperateurCtx = createContext<Operateur>(defaut)
export const useEpaule = (cote: Cote) => useContext(OperateurCtx).epaules[cote]

/** Les axes de la main dans le monde : doigts, face palmaire, vers le pouce (côté radial). */
export interface AxesMain { d: Vector3; n: Vector3; tr: Vector3 }

/**
 * Amplitudes articulaires de référence (adulte, actif), en degrés :
 * prono-supination 90-0-70 (Lockard), extension-flexion du poignet 70-0-80,
 * déviation radiale-ulnaire 20-0-30 (Ryu). On garde une marge : un geste de
 * paillasse ne travaille jamais en butée.
 */
/**
 * Amplitudes maximales : un mur, jamais une cible (examen clinique, pas geste).
 * − flexion / + extension, − radiale / + ulnaire, − supination / + pronation.
 */
export const AMPLITUDES = {
  prono: [-75, 85] as const,
  ext: [-70, 60] as const,
  ulnaire: [-17, 30] as const,
  coude: [15, 140] as const, // flexion : jamais tendu à fond, jamais replié en butée
}

/**
 * La zone où un humain travaille vraiment, d'après les études de mouvement :
 * poignet 5° de flexion à 30° d'extension, 10° radial à 15° ulnaire (Palmer
 * et al. 1985, doi:10.1016/s0363-5023(85)80246-x) ; 40° de flexion-extension
 * reste acceptable (Ryu et al. 1991, doi:10.1016/0363-5023(91)90006-w) ;
 * avant-bras surtout dans ±50° (Morrey et al. 1981, PMID 7240327), pronation
 * prolongée pour les gestes paume en bas.
 */
export const ZONE = {
  ext: [-5, 30] as const,
  extTolere: [-40, 42] as const,
  ulnaire: [-10, 15] as const,
  ulnaireTolere: [-15, 25] as const,
  prono: [-45, 75] as const,
}

const DEG = 180 / Math.PI

/**
 * Les angles anatomiques d'un bras posé : flexion du coude, prono-supination
 * de l'avant-bras (0 = pouce en haut), extension et déviation du poignet.
 */
export function anglesAnatomiques(S: Vector3, E: Vector3, W: Vector3, m: AxesMain, cote: Cote) {
  const fa = W.clone().sub(E).normalize()
  const u = E.clone().sub(S).normalize()
  const ext = Math.atan2(fa.dot(m.n), fa.dot(m.d)) * DEG
  const ulnaire = Math.atan2(fa.dot(m.tr), fa.dot(m.d)) * DEG
  let charniere = new Vector3().crossVectors(u, fa)
  // coude presque tendu : le plan de flexion n'est plus défini, on prend la verticale
  if (charniere.lengthSq() < 0.01) charniere = new Vector3().crossVectors(new Vector3(0, -1, 0), fa)
  charniere.normalize()
  const np = m.n.clone().sub(fa.clone().multiplyScalar(m.n.dot(fa))).normalize()
  const ref = cote === 'droite' ? charniere.clone().negate() : charniere.clone()
  const brut = Math.atan2(new Vector3().crossVectors(ref, np).dot(fa), ref.dot(np)) * DEG
  const prono = cote === 'droite' ? -brut : brut
  // flexion du coude : 0 bras tendu, 90 à angle droit
  const coude = Math.acos(Math.max(-1, Math.min(1, u.dot(fa)))) * DEG
  return { ext, ulnaire, prono, coude }
}

const depasse = (x: number, [lo, hi]: readonly [number, number]) => (x < lo ? lo - x : x > hi ? x - hi : 0)

/**
 * Le coût anatomique d'une posture : nul dans la zone fonctionnelle, modéré
 * jusqu'à la zone tolérée, très cher au-delà, prohibitif après les amplitudes
 * maximales.
 */
export function coutAnatomique(a: ReturnType<typeof anglesAnatomiques>) {
  return depasse(a.ext, ZONE.ext) * 1.2 + depasse(a.ext, ZONE.extTolere) * 6 + depasse(a.ext, AMPLITUDES.ext) * 20
    + depasse(a.ulnaire, ZONE.ulnaire) * 1.6 + depasse(a.ulnaire, ZONE.ulnaireTolere) * 8 + depasse(a.ulnaire, AMPLITUDES.ulnaire) * 20
    + depasse(a.prono, ZONE.prono) * 1.0 + depasse(a.prono, AMPLITUDES.prono) * 12
    + depasse(a.coude, AMPLITUDES.coude) * 1.0
    // dans la zone : un léger rappel vers la posture de travail (≈ 15° d'extension, demi-pronation)
    + 0.03 * Math.abs(a.ext - 15) + 0.04 * Math.abs(a.ulnaire - 3) + 0.03 * Math.abs(a.prono - 35)
}

const angleDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d }

/**
 * Le bras complet, pour une épaule, un poignet et une orientation de main.
 *
 * À main fixée, le seul degré de liberté du bras est la rotation du coude
 * autour de l'axe épaule-poignet (l'angle « swivel »). On le choisit pour que
 * la prono-supination et le poignet restent dans leurs amplitudes ; à coût
 * égal, coude bas et un peu écarté. `precedent` : l'angle à l'image
 * d'avant, pour que le coude ne saute pas d'une solution à une autre.
 * θ = 0 : coude à la verticale sous l'axe épaule-poignet ; θ > 0 : vers l'extérieur.
 */
export function resoutBras(epaule: Vector3, poignet: Vector3, main: AxesMain | null, cote: Cote, pas = 72, precedent: number | null = null) {
  let S = epaule.clone()
  let d = poignet.distanceTo(S)
  const maxi = L_BRAS + L_AVANT - 0.03
  // trop loin : l'opérateur se penche, l'épaule avance vers la main
  if (d > maxi) { S = poignet.clone().add(S.sub(poignet).normalize().multiplyScalar(maxi)); d = maxi }
  const mini = Math.abs(L_BRAS - L_AVANT) + 0.6
  if (d < mini) { S = poignet.clone().add(S.clone().sub(poignet).normalize().multiplyScalar(mini)); d = mini }
  const u = poignet.clone().sub(S).normalize()
  const a = (L_BRAS * L_BRAS - L_AVANT * L_AVANT + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, L_BRAS * L_BRAS - a * a))
  const C = S.clone().add(u.clone().multiplyScalar(a))
  // repère stable du cercle du coude : v1 = le bas projeté, v2 = vers l'extérieur
  let v1 = new Vector3(0, -1, 0).sub(u.clone().multiplyScalar(-u.y))
  if (v1.lengthSq() < 1e-4) v1 = new Vector3(0, 0, 1).sub(u.clone().multiplyScalar(u.z))
  v1.normalize()
  let v2 = new Vector3().crossVectors(u, v1).normalize()
  const dehors = new Vector3(cote === 'droite' ? 1 : -1, 0, 0)
  if (v2.dot(dehors) < 0) v2 = v2.negate()
  const coudeA = (t: number) => C.clone().add(v1.clone().multiplyScalar(Math.cos(t) * h)).add(v2.clone().multiplyScalar(Math.sin(t) * h))
  const cout = (t: number) => {
    const E = coudeA(t)
    let c = 0
    if (main) c += coutAnatomique(anglesAnatomiques(S, E, poignet, main, cote))
    // l'épaule : au-delà de ~75° d'élévation du bras, la posture devient pénible, puis impossible au-dessus de l'horizontale
    const elev = Math.acos(Math.max(-1, Math.min(1, -(E.y - S.y) / L_BRAS))) * DEG
    if (elev > 70) c += (elev - 70) * 1.6
    // au-dessus de l'horizontale, le bras ne travaille pas : un coude nettement plus haut que l’épaule est exclu
    if (elev > 90) c += (elev - 90) * 12
    // à coût anatomique égal : le coude bas, écarté d'une vingtaine de degrés (posture de repos)
    c += 8 * (1 - Math.cos(t - 0.35))
    // le coude ne rentre pas dans le corps (θ < −25°) et reste au-dessus de la paillasse
    if (t < -0.45) c += (-0.45 - t) * DEG * 2
    if (E.y < SOL_COUDE) c += 60 + (SOL_COUDE - E.y) * 200
    if (precedent !== null) c += 0.25 * Math.abs(angleDiff(t, precedent)) * DEG
    return c
  }
  let meilleur = { c: Infinity, t: 0 }
  for (let k = 0; k < pas; k++) {
    const t = -Math.PI + (k / pas) * Math.PI * 2
    const c = cout(t)
    if (c < meilleur.c) meilleur = { c, t }
  }
  // affinage autour du meilleur échantillon
  let pasT = (Math.PI * 2) / pas
  for (let it = 0; it < 6; it++) {
    pasT /= 2
    for (const t of [meilleur.t - pasT, meilleur.t + pasT]) { const c = cout(t); if (c < meilleur.c) meilleur = { c, t } }
  }
  const coude = coudeA(meilleur.t)
  return { coude, epaule: S, theta: meilleur.t, cout: meilleur.c, coudeA, angles: main ? anglesAnatomiques(S, coude, poignet, main, cote) : null }
}

/** Compatibilité : le coude seul, avec une direction d'avant-bras souhaitée (ignorée désormais). */
export function resoutCoude(epaule: Vector3, poignet: Vector3, _prefere: Vector3 | null, cote: Cote, pas = 48) {
  const r = resoutBras(epaule, poignet, null, cote, pas)
  return { coude: r.coude, epaule: r.epaule }
}

/* --------------------------------------------------------------- dessin */

const ANNEAUX = 12
const SEGMENTS = 40

/** Un tube ouvert dont les sommets sont recalculés à chaque image (la manchette du gant). */
function tubeVide() {
  const g = new BufferGeometry()
  const n = (ANNEAUX + 1) * (SEGMENTS + 1)
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3))
  const idx: number[] = []
  for (let k = 0; k < ANNEAUX; k++) for (let j = 0; j < SEGMENTS; j++) {
    const a = k * (SEGMENTS + 1) + j, b = a + SEGMENTS + 1
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  g.setIndex(idx)
  return g
}

/** La manche : un tronc de cône dont l'opacité tombe à zéro vers le coude (couleurs de sommets RGBA). */
function mancheFondue() {
  const g = new CylinderGeometry(0.36, 0.385, 1, 36, 8, true)
  const pos = g.attributes.position
  const col = new Float32Array(pos.count * 4)
  for (let i = 0; i < pos.count; i++) {
    const v = pos.getY(i) + 0.5 // 0 côté poignet (bas du cylindre posé de a vers b)… on oriente avec poseSegment : y monte vers b
    const a = v < 0.45 ? 1 : Math.max(0, 1 - (v - 0.45) / 0.55)
    col.set([1, 1, 1, a * a * (3 - 2 * a)], i * 4)
  }
  g.setAttribute('color', new BufferAttribute(col, 4))
  return g
}

const Y = new Vector3(0, 1, 0)
const _q = new Quaternion()

/** Oriente et étire un cylindre unitaire (hauteur 1, le long de Y) entre deux points. */
function poseSegment(m: Object3D | null, a: Vector3, b: Vector3) {
  if (!m) return
  const d = b.clone().sub(a)
  const l = d.length()
  if (l < 1e-5) { m.visible = false; return }
  m.visible = true
  m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.copy(_q.setFromUnitVectors(Y, d.divideScalar(l)))
  m.scale.set(1, l, 1)
}

/**
 * Le bras d'une main : dessiné dans le repère du monde (par un portail), mis
 * à jour à chaque image depuis la position réelle du poignet.
 */
export function BrasDeMain({ cote, anat, groupe }: {
  cote: Cote
  anat: Anatomie
  groupe: React.RefObject<Object3D | null>
}) {
  const { scene } = useThree()
  const epaule = useEpaule(cote)
  const gant = useRef<Mesh>(null)
  const bourrelet = useRef<Mesh>(null)
  const avant = useRef<Mesh>(null)
  const ourlet = useRef<Mesh>(null)
  const gantGeo = useMemo(() => tubeVide(), [])
  const mancheGeo = useMemo(() => mancheFondue(), [])
  const racine = useRef<Group>(null)

  const coton = useMemo(() => ({ color: '#F0EFE9', roughness: 0.95, metalness: 0 }), [])

  const theta = useRef<number | null>(null)
  useFrame((_, dtBrut) => {
    // en relevé à pas fixe, le temps avance d'un pas par image
    const pasFixe = Number(new URLSearchParams(window.location.search).get('pas') ?? 0)
    const dt = pasFixe > 0 ? pasFixe : Math.min(dtBrut, 0.1)
    const g = groupe.current
    if (!g || !racine.current) return
    // visible seulement si la main et tous ses parents le sont
    let vu = true
    for (let o: Object3D | null = g; o; o = o.parent) if (!o.visible) { vu = false; break }
    racine.current.visible = vu
    if (!vu) { theta.current = null; return }
    g.updateWorldMatrix(true, false)
    const M = g.matrixWorld
    const W = anat.poignet.clone().applyMatrix4(M)
    const b = anat.bras.clone().transformDirection(M)
    const axes: AxesMain = {
      d: anat.doigts.clone().transformDirection(M),
      n: anat.normale.clone().transformDirection(M),
      tr: anat.travers.clone().transformDirection(M),
    }
    const r = resoutBras(epaule, W, axes, cote, 72, theta.current)
    // le coude a une inertie : il rejoint sa position en ~0,12 s, il ne saute jamais
    const k = Math.min(1, dt * 9)
    theta.current = theta.current === null ? r.theta : theta.current + angleDiff(r.theta, theta.current) * k
    const coude = r.coudeA(theta.current)
    const S = r.epaule
    const f = coude.clone().sub(W).normalize()
    // relevé cinématique (?cinematique=1) : les angles anatomiques réels à chaque image
    const cin = (window as unknown as { __cin?: { t: number; echantillons: unknown[] } }).__cin
    if (cin) {
      const a = anglesAnatomiques(S, coude, W, axes, cote)
      const u = coude.clone().sub(S).normalize()
      cin.echantillons.push({
        t: cin.t, cote, ext: Math.round(a.ext), ulnaire: Math.round(a.ulnaire), prono: Math.round(a.prono),
        flexCoude: Math.round(a.coude), elev: Math.round(Math.acos(Math.max(-1, Math.min(1, -u.y))) * DEG),
        theta: Math.round(theta.current * DEG),
        coude: coude.toArray().map((x) => +x.toFixed(3)), poignet: W.toArray().map((x) => +x.toFixed(3)),
        penche: +S.distanceTo(epaule).toFixed(2),
      })
    }
    const reg = (window as unknown as { __poignets?: Map<object, unknown> }).__poignets
    if (reg) reg.set(racine.current, {
      cote, pli: Math.round(Math.acos(Math.max(-1, Math.min(1, b.dot(f)))) * 57.3),
      penche: +S.distanceTo(epaule).toFixed(2), coudeY: +coude.y.toFixed(2),
    })
    // le gant remonte sur l'avant-bras, jusque sous la manche : il part du poignet, quel que soit son pli
    // la manchette du gant : elle part de la vraie section du poignet (une ellipse, dans les axes de la main)
    // et s'arrondit sur l'avant-bras ; le nitrile fait de légers plis là où il se tasse
    const sec = anat.section
    const Ms = M.clone()
    const echelle = new Vector3().setFromMatrixScale(Ms).x
    const C0 = sec ? sec.centre.clone().applyMatrix4(Ms) : W.clone()
    const lg = (sec ? sec.large : 0.03) * echelle, ep = (sec ? sec.epais : 0.022) * echelle
    const tr = anat.travers.clone().transformDirection(Ms)
    const nr = anat.normale.clone().transformDirection(Ms)
    const L = 0.75
    const fin = W.clone().add(f.clone().multiplyScalar(L))
    const ctrl = C0.clone().add(b.clone().multiplyScalar(L * 0.45))
    const pos = gantGeo.attributes.position as BufferAttribute
    const rayonAvant = 0.285 // le nitrile serre l'avant-bras : environ 5,7 cm de diamètre
    for (let k = 0; k <= ANNEAUX; k++) {
      const u = k / ANNEAUX
      // centre : courbe de Bézier du poignet (dans l'axe de la main) vers l'avant-bras
      const c = C0.clone().multiplyScalar((1 - u) * (1 - u)).add(ctrl.clone().multiplyScalar(2 * u * (1 - u))).add(fin.clone().multiplyScalar(u * u))
      // on remonte un peu dans la main : la manchette recouvre le poignet sans jour
      if (k === 0) c.add(b.clone().multiplyScalar(-0.05))
      const dir = b.clone().multiplyScalar(1 - u).add(f.clone().multiplyScalar(u)).normalize()
      const a1 = tr.clone().sub(dir.clone().multiplyScalar(tr.dot(dir))).normalize()
      const a2 = new Vector3().crossVectors(dir, a1).normalize()
      if (a2.dot(nr) < 0) a2.negate()
      const r1 = lg * 1.04 * (1 - u) + rayonAvant * u + 0.012 * Math.sin(u * Math.PI)
      const r2 = ep * 1.08 * (1 - u) + rayonAvant * 0.86 * u + 0.012 * Math.sin(u * Math.PI)
      for (let j = 0; j <= SEGMENTS; j++) {
        const th = (j / SEGMENTS) * Math.PI * 2
        const pli = 1 + 0.022 * Math.sin(th * 7 + k * 1.3) * Math.sin(u * Math.PI) * (u < 0.8 ? 1 : 0.3)
        const p = c.clone().add(a1.clone().multiplyScalar(Math.cos(th) * r1 * pli)).add(a2.clone().multiplyScalar(Math.sin(th) * r2 * pli))
        pos.setXYZ(k * (SEGMENTS + 1) + j, p.x, p.y, p.z)
      }
      if (k === ANNEAUX && bourrelet.current) {
        bourrelet.current.position.copy(c)
        bourrelet.current.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), dir)
        bourrelet.current.scale.set(r1 / 0.33, r2 / 0.33, 1)
      }
    }
    pos.needsUpdate = true
    gantGeo.computeVertexNormals()
    gantGeo.computeBoundingSphere()
    // la manche de blouse : du poignet jusqu'à mi-avant-bras, où elle s'efface — on ne montre
    // que la main et l'avant-bras, l'expérience reste lisible
    // la manche descend jusqu'au poignet et le recouvre : seule la main sort de l'ourlet
    const bord = W.clone().add(b.clone().multiplyScalar(-0.06)).add(f.clone().multiplyScalar(0.06))
    poseSegment(avant.current, bord, W.clone().add(f.clone().multiplyScalar(1.9)))
    if (ourlet.current) {
      ourlet.current.position.copy(bord).add(f.clone().multiplyScalar(0.02))
      ourlet.current.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), f)
    }
    void coude; void S
  })

  return createPortal(
    <group ref={racine} userData={{ bras: true }}>
      <mesh ref={gant} geometry={gantGeo} castShadow frustumCulled={false}>
        <meshPhysicalMaterial color="#5F86CF" roughness={0.52} sheen={0.55} sheenColor="#C9D8F4" clearcoat={0.12} clearcoatRoughness={0.55} side={2} />
      </mesh>
      <mesh ref={bourrelet} castShadow>
        <torusGeometry args={[0.33, 0.026, 10, 40]} />
        <meshPhysicalMaterial color="#5A80C8" roughness={0.5} sheen={0.55} sheenColor="#C9D8F4" />
      </mesh>
      <mesh ref={avant} geometry={mancheGeo} receiveShadow>
        <meshStandardMaterial {...coton} vertexColors transparent depthWrite={false} side={2} />
      </mesh>
      <mesh ref={ourlet}>
        <torusGeometry args={[0.365, 0.028, 10, 40]} />
        <meshStandardMaterial {...coton} />
      </mesh>
    </group>,
    scene,
  )
}
