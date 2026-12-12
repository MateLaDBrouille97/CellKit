import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Etiquettes, Pastille } from '@/components/Parcours3D'
import { CatmullRomCurve3, Color, DoubleSide, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3, type Group, type Mesh } from 'three'

/**
 * Le cortex de l'ovaire, vu en coupe, au fil d'un cycle (jour 1 à 28) :
 * - sous la surface, la réserve de follicules primordiaux, au repos ;
 * - une cohorte de follicules à antrum grandit, un seul domine, les autres
 *   dégénèrent (atrésie) ;
 * - vers J14, le dominant se rompt et libère l'ovocyte entouré du cumulus ;
 * - sa paroi devient le corps jaune, qui régresse en fin de cycle sans grossesse.
 * Les cellules de la granulosa bougent en permanence : le tissu est vivant même
 * quand le curseur est à l'arrêt. Schéma, pas un atlas : tailles relatives
 * compressées pour tenir dans le cadre.
 */
export interface Pilote { current: number }
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

const COHORTE = [
  { x: 0, y: -0.35 },     // le futur dominant
  { x: -2.3, y: -0.6 },
  { x: 2.2, y: -0.5 },
  { x: -1.1, y: -1.25 },
  { x: 1.3, y: -1.3 },
]
const PAR_FOLLICULE = [180, 70, 70, 60, 60]
const SURFACE = 1.55

/** Ce que fait le follicule dominant au jour j : rayon, position, ouverture, corps jaune. */
export function etatDominant(j: number) {
  const croissance = lisse(1, 7, j)
  const dominance = lisse(7, 13.5, j)
  const ovulation = lisse(13.8, 14.8, j)
  const luteal = lisse(14.8, 17.5, j)
  const regression = lisse(23.5, 28, j)
  const rayon = j < 14.8 ? 0.2 + 0.3 * croissance + 0.6 * dominance : 0.55 + 0.35 * luteal - 0.45 * regression
  const y = COHORTE[0].y + 0.75 * dominance - 0.35 * luteal
  return { croissance, dominance, ovulation, luteal, regression, rayon, y }
}

/**
 * Le développement d'un follicule, en sept étapes que la scène numérote.
 * Gougeon 1986 (Hum Reprod, doi:10.1093/oxfordjournals.humrep.a136365) : le
 * follicule qui ovulera vient d'une cohorte de follicules préantraux engagés
 * environ 85 jours plus tôt ; il est recruté à la fin de la phase lutéale
 * précédente parmi des follicules de 2 à 5 mm, et ne se distingue d'abord que
 * par sa taille avant de dominer quelques jours après le début du cycle.
 */
export const ETAPES_OVAIRE: { label: string; texte: string; jour: number }[] = [
  { label: 'La réserve', jour: 2,
    texte: 'Sous la surface, des milliers de follicules primordiaux attendent, parfois des dizaines d’années : un ovocyte bloqué en prophase I depuis la vie fœtale, entouré d’une seule couche de cellules plates.' },
  { label: 'Croissance', jour: 3.5,
    texte: 'Certains se réveillent et s’enfoncent en grandissant : leurs cellules deviennent cubiques, se multiplient en plusieurs couches (la granulosa) et s’entourent d’une thèque. Cette croissance prend des mois ; la cohorte du cycle a été recrutée à la fin du cycle précédent.' },
  { label: 'Un seul domine', jour: 9,
    texte: 'Sous l’effet de la FSH, une cavité de liquide (l’antrum) se creuse. Quelques jours après le début du cycle, un follicule prend l’avance : il fabrique l’œstradiol et grossit en remontant vers la surface.' },
  { label: 'Les autres dégénèrent', jour: 11.5,
    texte: 'Les autres follicules de la cohorte s’arrêtent et dégénèrent (atrésie, en gris) : c’est le sort de presque tous les follicules.' },
  { label: 'Ovulation', jour: 14.4,
    texte: 'Le pic de LH relance la méiose de l’ovocyte : il achève la méiose I, expulse un premier globule polaire, puis s’arrête en métaphase II. Le follicule se rompt à la surface et libère l’ovocyte entouré de sa corona radiata.' },
  { label: 'Corps jaune', jour: 19,
    texte: 'La paroi restée dans l’ovaire devient le corps jaune : ses cellules se chargent de lipides et fabriquent la progestérone qui prépare l’endomètre.' },
  { label: 'Corps blanc', jour: 26,
    texte: 'Sans grossesse, le corps jaune régresse en une cicatrice blanche (corps blanc). La progestérone chute, les règles commencent, une nouvelle cohorte prend le relais.' },
]
/** L'étape que montre le cycle au jour j (la réserve et l'atrésie s'atteignent en les choisissant). */
export function etapeOvaire(j: number) {
  return j < 5 ? 1 : j < 13.8 ? 2 : j < 15.5 ? 4 : j < 23.5 ? 5 : 6
}
/** Le chemin du follicule dans la coupe : de la réserve, en profondeur, puis à la surface. */
const CHEMIN = new CatmullRomCurve3([
  new Vector3(-3.48, 1.05, 0.75), new Vector3(-2.7, 0.05, 0.75), new Vector3(-1.6, -1.05, 0.75),
  new Vector3(-0.55, -1.05, 0.75), new Vector3(0.02, -0.35, 0.75), new Vector3(0.05, 0.75, 0.75), new Vector3(0.32, 2.05, 0.75),
], false, 'centripetal')

function CheminFollicule({ jour }: { jour: Pilote }) {
  const chev = useRef<Group>(null)
  const ici = useRef<Mesh>(null)
  const t = useRef(0)
  useFrame((_, dt) => {
    t.current += dt
    chev.current?.children.forEach((m, k, all) => {
      const f = (t.current * 0.1 + k / all.length) % 1
      m.position.copy(CHEMIN.getPointAt(f))
      m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), CHEMIN.getTangentAt(f))
      m.scale.setScalar(Math.min(1, f * 8, (1 - f) * 8))
    })
    // où en est le follicule de ce cycle sur son chemin
    if (ici.current) {
      const j = jour.current
      ici.current.visible = j < 15.5
      const u = j < 14.4 ? 0.28 + 0.69 * Math.min(1, Math.max(0, (j - 1) / 13.4)) : 1
      ici.current.position.copy(CHEMIN.getPointAt(u))
      ici.current.scale.setScalar(1 + 0.25 * Math.sin(t.current * 4))
    }
  })
  return (
    <group>
      <mesh raycast={() => null}><tubeGeometry args={[CHEMIN, 120, 0.018, 8, false]} /><meshStandardMaterial color="#B4472F" transparent opacity={0.45} depthWrite={false} /></mesh>
      <group ref={chev}>
        {Array.from({ length: 9 }).map((_, k) => (
          <mesh key={k} raycast={() => null}><coneGeometry args={[0.05, 0.1, 12]} /><meshStandardMaterial color="#B4472F" emissive="#B4472F" emissiveIntensity={0.4} /></mesh>
        ))}
      </group>
      <mesh position={CHEMIN.getPointAt(1)} raycast={() => null}
        onUpdate={(m) => m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), CHEMIN.getTangentAt(1))}>
        <coneGeometry args={[0.08, 0.17, 16]} /><meshStandardMaterial color="#B4472F" />
      </mesh>
      <mesh ref={ici} raycast={() => null}><sphereGeometry args={[0.05, 16, 12]} /><meshStandardMaterial color="#FFFFFF" emissive="#B4472F" emissiveIntensity={0.9} /></mesh>
    </group>
  )
}

/** Où poser la pastille de chaque étape, au jour j. */
function ancreEtape(i: number, j: number, out: Vector3) {
  const d = etatDominant(j)
  switch (i) {
    case 0: return out.set(-3.48, 1.32, 0.6)
    case 1: return out.set(COHORTE[3].x, COHORTE[3].y - 0.42, 0.6)
    case 2: return out.set(COHORTE[0].x - d.rayon - 0.15, d.y, 0.6)
    case 3: return out.set(COHORTE[2].x, COHORTE[2].y - 0.45, 0.6)
    case 4: return out.set(COHORTE[0].x + 0.75, SURFACE + 0.45, 0.6)
    default: return out.set(COHORTE[0].x + Math.max(0.35, d.rayon) + 0.12, d.y - 0.1, 0.6)
  }
}

function PastillesOvaire({ jour, etape, onEtape }: { jour: Pilote; etape: number; onEtape: (i: number) => void }) {
  const lisses = useMemo(() => ETAPES_OVAIRE.map(() => new Vector3()), [])
  const poses = useRef(ETAPES_OVAIRE.map(() => false))
  const parent = useRef<Group>(null)
  const v = useMemo(() => new Vector3(), [])
  return (
    <group ref={parent}>
      <Etiquettes n={ETAPES_OVAIRE.length} deps={[etape]}
        ou={(i, out) => {
          // corps jaune et corps blanc occupent la même place : on ne montre que celui du moment
          if ((i === 5 && etape === 6) || (i === 6 && etape !== 6)) return false
          ancreEtape(i, jour.current, v)
          if (!poses.current[i]) { lisses[i].copy(v); poses.current[i] = true } else lisses[i].lerp(v, 0.3)
          if (!parent.current) return false
          out.copy(lisses[i]).applyMatrix4(parent.current.matrixWorld)
          return true
        }}
        contenu={(i) => <Pastille n={i + 1} label={ETAPES_OVAIRE[i].label} actif={i === etape} onClick={() => onEtape(i)} />} />
    </group>
  )
}

export function CortexOvarien({ jour, etape = -1, onEtape }: { jour: Pilote; etape?: number; onEtape?: (i: number) => void }) {
  const N = PAR_FOLLICULE.reduce((a, b) => a + b, 0)
  const granulosa = useRef<InstancedMesh>(null)
  const fluide = useRef<Mesh>(null)
  const theques = useRef<Group>(null)
  const ovocytes = useRef<Group>(null)
  const libere = useRef<Group>(null)
  const primordiaux = useRef<Group>(null)
  const stroma = useRef<InstancedMesh>(null)

  // chaque cellule : son follicule, sa direction sur la sphère, une profondeur (pour remplir le corps jaune)
  const cellules = useMemo(() => {
    const out: { f: number; dir: Vector3; prof: number; cumulus: boolean }[] = []
    PAR_FOLLICULE.forEach((n, f) => {
      for (let i = 0; i < n; i++) {
        const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996
        const dir = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
        // le cumulus : un monticule de cellules du côté où se tient l'ovocyte (en bas à gauche)
        const cumulus = dir.dot(new Vector3(-0.6, -0.55, 0.58).normalize()) > 0.72
        out.push({ f, dir, prof: 0.25 + 0.75 * hasard(out.length, 3), cumulus })
      }
    })
    return out
  }, [])
  const vaisseaux = useMemo(() => [
    new CatmullRomCurve3([new Vector3(-4.4, -1.9, -0.8), new Vector3(-2.8, -1.5, -0.8), new Vector3(-1.6, -1.9, -0.8), new Vector3(0.2, -1.6, -0.8), new Vector3(1.8, -2.0, -0.8), new Vector3(4.4, -1.7, -0.8)]),
    new CatmullRomCurve3([new Vector3(-1.6, -1.9, -0.8), new Vector3(-1.9, -1.0, -0.8), new Vector3(-1.4, -0.2, -0.8), new Vector3(-1.8, 0.6, -0.8)]),
    new CatmullRomCurve3([new Vector3(1.8, -2.0, -0.8), new Vector3(2.4, -1.1, -0.8), new Vector3(1.9, -0.3, -0.8), new Vector3(2.5, 0.5, -0.8)]),
  ], [])
  const tmp = useMemo(() => ({ o: new Object3D(), m: new Matrix4(), c: new Color(), q: new Quaternion(), v: new Vector3() }), [])
  const COUL = useMemo(() => ({
    granulosa: new Color('#E9B98C'), atresie: new Color('#BDB3A8'), luteine: new Color('#E8BD45'), albicans: new Color('#EDE7DC'),
  }), [])

  useFrame(({ clock }) => {
    const j = jour.current
    const t = clock.elapsedTime
    const d = etatDominant(j)
    const atresie = lisse(7, 12, j)
    const g = granulosa.current
    if (g) {
      cellules.forEach((c, i) => {
        const vie = Math.sin(t * 1.7 + i * 0.9) * 0.025 + Math.sin(t * 0.6 + i) * 0.015
        let cx: number, cy: number, r: number, taille = 0.075, coul = COUL.granulosa
        let pos: Vector3
        if (c.f === 0) {
          cx = COHORTE[0].x; cy = d.y; r = d.rayon
          if (j < 14.8) {
            // paroi du follicule (et cumulus plus épais), ouverte vers la surface à l'ovulation
            const haut = c.dir.y > 0.55
            const ouvre = haut ? d.ovulation : 0
            const rr = r * (c.cumulus ? 0.78 : 1) * (1 + vie) + ouvre * 1.2
            pos = tmp.v.set(cx + c.dir.x * rr, cy + c.dir.y * rr, c.dir.z * rr * 0.8)
            taille = 0.075 * (1 - ouvre * 0.9) * (0.7 + 0.5 * d.croissance)
            // la coupe : la calotte avant est retirée dès que l'antrum se creuse, on voit dedans
            if (c.dir.z > 0.35 && j > 5) taille = 0
          } else {
            // corps jaune : les cellules remplissent la cavité et se chargent de lipides (jaunes)
            const rr = r * c.prof * (1 + vie)
            pos = tmp.v.set(cx + c.dir.x * rr, cy + c.dir.y * rr, c.dir.z * rr * 0.8)
            taille = 0.09 * (1 - 0.4 * d.regression)
            coul = tmp.c.copy(COUL.luteine).lerp(COUL.albicans, d.regression)
          }
        } else {
          const p = COHORTE[c.f]
          cx = p.x; cy = p.y
          r = (0.2 + 0.3 * d.croissance) * (1 - 0.7 * atresie)
          const rr = r * (1 + vie)
          pos = tmp.v.set(cx + c.dir.x * rr, cy + c.dir.y * rr, c.dir.z * rr * 0.8)
          taille = 0.06 * (1 - 0.8 * atresie)
          if (c.dir.z > 0.45 && j > 5) taille = 0
          coul = tmp.c.copy(COUL.granulosa).lerp(COUL.atresie, atresie)
        }
        tmp.o.position.copy(pos)
        tmp.o.scale.setScalar(Math.max(0.001, taille))
        tmp.o.updateMatrix()
        g.setMatrixAt(i, tmp.o.matrix)
        g.setColorAt(i, coul)
      })
      g.instanceMatrix.needsUpdate = true
      if (g.instanceColor) g.instanceColor.needsUpdate = true
    }
    // le liquide de l'antrum : il apparaît vers J5, gonfle, et s'écoule à l'ovulation
    if (fluide.current) {
      const a = lisse(4, 8, j) * (1 - d.ovulation)
      fluide.current.visible = a > 0.02
      fluide.current.position.set(COHORTE[0].x + 0.08, d.y + 0.05, 0)
      fluide.current.scale.set(d.rayon * 0.82 * a, d.rayon * 0.8 * a * (1 + 0.02 * Math.sin(t * 2)), d.rayon * 0.6 * a)
    }
    // les thèques : une enveloppe vascularisée autour de chaque follicule en croissance
    theques.current?.children.forEach((m, f) => {
      const r = f === 0 ? d.rayon : (0.2 + 0.3 * d.croissance) * (1 - 0.7 * atresie)
      m.position.set(COHORTE[f].x, f === 0 ? d.y : COHORTE[f].y, 0)
      m.scale.set(r * 1.18, r * 1.18, r * 0.95)
      m.visible = (f === 0 ? j < 14.8 : atresie < 0.95) && j > 1.5
    })
    // les ovocytes : ils tournent lentement dans leur cumulus
    ovocytes.current?.children.forEach((m, f) => {
      const r = f === 0 ? d.rayon : (0.2 + 0.3 * d.croissance) * (1 - 0.7 * atresie)
      const o = new Vector3(-0.6, -0.55, 0.58).normalize().multiplyScalar(r * 0.45)
      m.position.set(COHORTE[f].x + o.x, (f === 0 ? d.y : COHORTE[f].y) + o.y, o.z)
      m.rotation.y = t * 0.3 + f
      m.scale.setScalar(f === 0 ? 1 : 0.8 * (1 - atresie))
      m.visible = f === 0 ? j < 13.9 : atresie < 0.9
    })
    // à l'ovulation, l'ovocyte et sa corona sortent de l'ovaire en tournoyant
    if (libere.current) {
      const o = lisse(13.9, 15.5, j)
      libere.current.visible = j >= 13.9 && j < 18
      libere.current.position.set(COHORTE[0].x + 0.4 * o + Math.sin(t) * 0.05, d.y + 0.2 + o * (SURFACE - d.y + 0.9), 0.3)
      libere.current.rotation.set(t * 0.4, t * 0.25, 0)
      libere.current.scale.setScalar(1 - lisse(16, 18, j))
    }
    // la réserve : des follicules primordiaux qui « respirent » à peine
    primordiaux.current?.children.forEach((m, i) => { m.scale.setScalar(1 + 0.04 * Math.sin(t * 0.8 + i)) })
    // le stroma : des fibroblastes fusiformes qui ondulent
    const s = stroma.current
    if (s) {
      for (let i = 0; i < 90; i++) {
        tmp.o.position.set(-4.2 + hasard(i, 5) * 8.4 + Math.sin(t * 0.3 + i) * 0.03, -1.9 + hasard(i, 6) * 3.2, -0.6 + hasard(i, 7) * 0.3)
        tmp.o.rotation.set(0, 0, hasard(i, 8) * Math.PI + Math.sin(t * 0.4 + i) * 0.08)
        tmp.o.scale.set(0.16, 0.035, 0.035)
        tmp.o.updateMatrix()
        s.setMatrixAt(i, tmp.o.matrix)
      }
      s.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {/* le fond de la coupe : le stroma, et l'épithélium de surface */}
      <mesh position={[0, -0.25, -0.9]}><planeGeometry args={[9.2, 3.9]} /><meshStandardMaterial color="#EFD6CA" roughness={0.9} /></mesh>
      <mesh position={[0, SURFACE + 0.05, -0.3]}><boxGeometry args={[9.2, 0.12, 1.4]} /><meshStandardMaterial color="#E4C2B2" roughness={0.6} /></mesh>
      {Array.from({ length: 46 }).map((_, i) => (
        <mesh key={i} position={[-4.5 + i * 0.2, SURFACE + 0.17, 0.2]}><boxGeometry args={[0.17, 0.13, 0.17]} /><meshStandardMaterial color="#E9CBBE" roughness={0.5} /></mesh>
      ))}
      <instancedMesh ref={stroma} args={[undefined, undefined, 90]}>
        <sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#DDB9A9" roughness={0.8} />
      </instancedMesh>
      {/* des vaisseaux qui serpentent dans le stroma, couchés sur le fond de la coupe */}
      {vaisseaux.map((c, i) => (
        <mesh key={i}><tubeGeometry args={[c, 80, 0.035, 8, false]} /><meshStandardMaterial color="#B9473B" roughness={0.5} /></mesh>
      ))}

      {/* la réserve de follicules primordiaux sous la surface */}
      <group ref={primordiaux}>
        {Array.from({ length: 16 }).map((_, i) => (
          <group key={i} position={[-4 + i * 0.52 + (hasard(i) - 0.5) * 0.15, 1.05 + (hasard(i, 1) - 0.5) * 0.3, 0]}>
            <mesh><sphereGeometry args={[0.1, 14, 10]} /><meshPhysicalMaterial color="#F6E9DC" roughness={0.4} /></mesh>
            <mesh><sphereGeometry args={[0.035, 8, 6]} /><meshStandardMaterial color="#9E6FA8" /></mesh>
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <mesh key={k} position={[Math.cos(k) * 0.13, Math.sin(k) * 0.13, 0]} rotation={[0, 0, k]} scale={[0.05, 0.02, 0.04]}>
                <sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#E6B48E" />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* la cohorte : thèques, liquide, granulosa, ovocytes */}
      <group ref={theques}>
        {COHORTE.map((_, f) => (
          <mesh key={f}><sphereGeometry args={[1, 32, 20]} /><meshPhysicalMaterial color="#D79C88" roughness={0.6} transparent opacity={0.22} depthWrite={false} side={DoubleSide} /></mesh>
        ))}
      </group>
      <mesh ref={fluide}><sphereGeometry args={[1, 32, 20]} /><meshPhysicalMaterial color="#F7EFC9" roughness={0.1} transmission={0.4} transparent opacity={0.55} depthWrite={false} /></mesh>
      <instancedMesh ref={granulosa} args={[undefined, undefined, N]}>
        <sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial roughness={0.6} />
      </instancedMesh>
      <group ref={ovocytes}>
        {COHORTE.map((_, f) => (
          <group key={f}>
            <mesh><sphereGeometry args={[0.16, 24, 16]} /><meshPhysicalMaterial color="#F7EDE2" roughness={0.35} /></mesh>
            <mesh><sphereGeometry args={[0.2, 24, 16]} /><meshPhysicalMaterial color="#E3DCF0" transparent opacity={0.35} depthWrite={false} /></mesh>
            <mesh position={[0.05, 0.03, 0.05]}><sphereGeometry args={[0.055, 12, 8]} /><meshStandardMaterial color="#9E6FA8" /></mesh>
          </group>
        ))}
      </group>
      {/* l'ovocyte libéré, entouré de sa corona radiata */}
      <group ref={libere} visible={false}>
        <mesh><sphereGeometry args={[0.16, 24, 16]} /><meshPhysicalMaterial color="#F7EDE2" roughness={0.35} /></mesh>
        <mesh><sphereGeometry args={[0.2, 24, 16]} /><meshPhysicalMaterial color="#E3DCF0" transparent opacity={0.35} depthWrite={false} /></mesh>
        {Array.from({ length: 22 }).map((_, i) => {
          const y = 1 - (i / 21) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996
          return <mesh key={i} position={[Math.cos(a) * r * 0.28, y * 0.28, Math.sin(a) * r * 0.28]}><sphereGeometry args={[0.055, 8, 6]} /><meshStandardMaterial color="#E9B98C" /></mesh>
        })}
      </group>

      {/* le sens du développement : le chemin du follicule, et ses étapes numérotées */}
      <CheminFollicule jour={jour} />
      {onEtape && <PastillesOvaire jour={jour} etape={etape} onEtape={onEtape} />}
    </group>
  )
}

/** La phrase du tissu au jour j du cycle. */
export function phraseOvaire(j: number) {
  if (j < 5) return 'Début du cycle : sous la surface, la réserve de follicules primordiaux attend ; une cohorte de follicules, recrutés depuis des semaines, se met à grandir sous l’effet de la FSH.'
  if (j < 10) return 'Les follicules de la cohorte creusent une cavité remplie de liquide (l’antrum). Un seul prend l’avance et devient dominant ; les autres dégénèrent (atrésie, en gris).'
  if (j < 13.8) return 'Le follicule dominant grossit et remonte vers la surface. Ses cellules de la granulosa (orange) fabriquent l’œstradiol ; l’ovocyte se tient dans le cumulus, sur le côté.'
  if (j < 15.5) return 'Ovulation : le pic de LH relance la méiose de l’ovocyte (fin de la méiose I, premier globule polaire, arrêt en métaphase II), puis le follicule se rompt et l’ovocyte, entouré de sa corona radiata, quitte l’ovaire.'
  if (j < 23.5) return 'La paroi restée en place devient le corps jaune (jaune) : ses cellules se chargent de lipides et fabriquent la progestérone qui prépare l’endomètre.'
  return 'Sans grossesse, le corps jaune régresse en une cicatrice blanche (corps blanc). La progestérone chute, les règles commencent, une nouvelle cohorte démarre.'
}
