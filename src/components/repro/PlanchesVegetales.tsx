import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, DoubleSide, ExtrudeGeometry, MeshPhysicalMaterial, Path, Shape, Vector3, type Group, type Mesh } from 'three'
import { Titres } from '@/components/Parcours3D'
import { Enveloppe, Etamine, OvuleCoupe, PistilLis, PlanteLis, Tepales, grainGeo, hasard, lisse, type Profil } from './Lis3D'
const V3 = (x: number, y: number, z: number) => new Vector3(x, y, z)

/**
 * Les planches végétales (lis), refaites au même niveau que les planches
 * humaines : V4 du pistil au fruit, S1 sexuée ou asexuée. Les réglages
 * (curseurs, étapes, textes) sont ceux de Planche.tsx, inchangés.
 */
export interface Pilote { current: number }

/* ============================================== V4 du pistil à la capsule */

export function SceneFruit({ v, graines }: { v: Pilote; graines: boolean }) {
  const tepales = useRef<Group>(null)
  const etamines = useRef<Group>(null)
  const pistil = useRef<Group>(null)
  const capsule = useRef<Group>(null)
  const semences = useRef<Group>(null)
  const matTepale = useMemo(() => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, sheen: 0.7, sheenColor: new Color('#FFFFFF'), side: DoubleSide }), [])
  const matValve = useMemo(() => new MeshPhysicalMaterial({ color: '#86B356', roughness: 0.55, clearcoat: 0.25, side: DoubleSide }), [])
  const vert = useMemo(() => new Color('#86B356'), []), brun = useMemo(() => new Color('#A88A5E'), [])
  const blanc = useMemo(() => new Color('#FFFFFF'), []), fane = useMemo(() => new Color('#C8AE8E'), [])
  // les graines : plates, empilées en deux colonnes dans chacune des trois loges
  const SEM = useMemo(() => Array.from({ length: 36 }, (_, i) => {
    const loge = i % 3, col = Math.floor(i / 3) % 2, rang = Math.floor(i / 6)
    const a = (loge / 3) * Math.PI * 2 + (col ? 0.28 : -0.28)
    return { a, y: 0.12 + rang * 0.17, dx: hasard(i, 1), dy: hasard(i, 2) }
  }), [])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    const fan = lisse(1, 1.8, s)
    matTepale.color.copy(blanc).lerp(fane, fan)
    tepales.current?.children[0]?.children.forEach((g, i) => {
      const d = hasard(i, 7) * 0.35
      const c = lisse(1.8 + d, 2.4 + d, s)
      g.visible = c < 0.99
      g.position.set(0, -c * 2.2, 0)
      g.rotation.set(c * 1.2 * (i % 2 ? 1 : -1), (i / 6) * Math.PI * 2 + c * 0.6, 0)
      const inner = g.children[0] as Group
      if (inner) inner.rotation.x = 0.55 + 0.6 * fan + 0.15 * Math.sin(t * 0.8 + i) * (1 - fan) * 0.2
    })
    etamines.current?.children.forEach((g, i) => {
      const d = hasard(i, 9) * 0.3
      const c = lisse(1.6 + d, 2.3 + d, s)
      g.visible = c < 0.99
      g.position.y = -c * 2
      g.rotation.z = c * 0.8
      g.scale.setScalar(1 - 0.3 * fan)
    })
    // l'ovaire devient le fruit ; sans graines il reste petit, jaunit et tombe
    const croit = graines ? lisse(1.8, 3.4, s) : 0.15 * lisse(1.8, 2.6, s)
    const tombe = graines ? 0 : lisse(3, 3.6, s)
    if (pistil.current) pistil.current.visible = croit < 0.12 && tombe < 0.5
    if (capsule.current) {
      capsule.current.visible = croit >= 0.12 || (!graines && s > 1.8)
      capsule.current.scale.set(0.38 + 0.5 * croit, 0.38 + 0.62 * croit, 0.38 + 0.5 * croit)
      capsule.current.position.y = -2.6 * tombe
      capsule.current.rotation.z = tombe * 1.2
    }
    matValve.color.copy(vert).lerp(brun, graines ? lisse(3.3, 3.8, s) : lisse(2.4, 3, s))
    const ouvre = graines ? lisse(3.6, 4, s) : 0
    capsule.current?.children.forEach((c, k) => {
      if (k > 2) return
      const valve = c.children[0] as Group
      if (valve) valve.rotation.x = 0.38 * ouvre
    })
    semences.current?.children.forEach((g, i) => {
      const S = SEM[i]
      g.visible = graines && croit > 0.4
      const vol = Math.max(0, ouvre * 1.6 - S.dx * 0.6)
      const r = 0.12 + vol * (0.9 + S.dy)
      g.position.set(Math.sin(S.a) * r + Math.sin(t + i) * 0.03 * vol, S.y + vol * (0.9 + 1.4 * S.dy), Math.cos(S.a) * r)
      g.rotation.set(vol * (t * 1.5 + i), S.a, vol * 0.7)
    })
  })
  return (
    <group position={[0, -0.55, 0]} scale={0.85}>
      {/* la tige et le pédoncule */}
      <mesh position={[0, -1.6, 0]}><cylinderGeometry args={[0.035, 0.05, 3.2, 12]} /><meshPhysicalMaterial color="#5E8A3A" roughness={0.5} /></mesh>
      <group scale={1.9} rotation={[0.35, 0, 0]}>
        <group ref={tepales}>
          <Tepales materiau={matTepale} />
        </group>
        <group ref={etamines}>
          {Array.from({ length: 6 }, (_, i) => <group key={i} rotation={[0, (i / 6) * Math.PI * 2 + 0.52, 0]}><group><Etamine hauteur={0.95 + 0.05 * (i % 2)} ecart={0.36} /></group></group>)}
        </group>
        <group ref={pistil}><PistilLis /></group>
        {/* la capsule : trois valves qui s'ouvrent depuis le sommet, des graines plates empilées */}
        <group ref={capsule}>
          {[0, 1, 2].map((k) => (
            <group key={k} rotation={[0, (k / 3) * Math.PI * 2, 0]}>
              <group position={[0, 0.02, 0]}>
                <mesh position={[0, 0.5, 0]} scale={[0.24, 0.55, 0.24]} material={matValve}>
                  <sphereGeometry args={[1, 26, 18, Math.PI / 6, (2 * Math.PI) / 3]} />
                </mesh>
                {/* la côte au milieu de chaque valve */}
                <mesh position={[0, 0.5, 0.235]} scale={[0.025, 0.5, 0.025]} material={matValve}><sphereGeometry args={[1, 8, 12]} /></mesh>
              </group>
            </group>
          ))}
          <group ref={semences}>
            {SEM.map((_, i) => <mesh key={i} scale={[0.075, 0.008, 0.06]}><cylinderGeometry args={[1, 1, 1, 16]} /><meshPhysicalMaterial color="#8A6A45" roughness={0.6} /></mesh>)}
          </group>
        </group>
      </group>
      <Titres items={[
        { pos: [1.75, 1.9, 0], titre: 'Tépales', sous: 'fanent et tombent après la fécondation' },
        { pos: [-1.8, 1.6, 0], titre: 'Étamines', sous: 'anthères chargées de pollen' },
        { pos: [1.2, -0.2, 0], titre: 'Ovaire → fruit', sous: 'une capsule à trois loges' },
      ]} />
    </group>
  )
}

/* ============================================== S1 sexuée ou asexuée */

const PARENT_A = new Vector3(-0.8, 1.7, 0)
const PARENT_B = new Vector3(0.8, 1.7, 0)
const SEUL = new Vector3(0, 1.7, 0)
const teintes = ['#E0476B', '#F4F0FA', '#F2A93B', '#B56FD1', '#F7D6E0', '#E8664A']
const place = (rang: number, k: number) => new Vector3((k - 2.5) * 0.85, 0.55 - rang * 1.05, 0)

/** Des lis entiers : en sexué, chaque descendant mêle les couleurs de deux parents ; en asexué, des caïeux du bulbe donnent des clones. */
export function SceneSexualite({ v, sexuee }: { v: Pilote; sexuee: boolean }) {
  const enfants = useRef<Group>(null)
  const parents = useRef<Group>(null)
  const pollen = useRef<Group>(null)
  const N = 18
  const mats = useMemo(() => Array.from({ length: N + 2 }, () => new MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.55, sheen: 0.15, sheenColor: new Color('#FFFFFF'), side: DoubleSide })), [])
  const couleurs = useMemo(() => {
    const c: Color[] = []
    for (let rang = 0; rang < 3; rang++) for (let k = 0; k < 6; k++) {
      const a = rang === 0 ? new Color(teintes[0]) : c[(rang - 1) * 6 + k]
      const b = rang === 0 ? new Color(teintes[1]) : c[(rang - 1) * 6 + ((k + 1) % 6)]
      c.push(a.clone().lerp(b, 0.25 + 0.5 * hasard(rang * 6 + k)).lerp(new Color(teintes[(k * 5 + rang * 2) % 6]), 0.55))
    }
    return c
  }, [])
  const tmp = useMemo(() => new Vector3(), [])
  useFrame(({ clock }) => {
    const g = v.current, t = clock.elapsedTime
    parents.current?.children.forEach((p, i) => {
      p.visible = sexuee || i === 0
      p.position.copy(sexuee ? (i === 0 ? PARENT_A : PARENT_B) : SEUL)
      p.rotation.z = 0.03 * Math.sin(t * 0.8 + i)
      mats[N + i].color.set(sexuee ? teintes[i] : teintes[0])
    })
    enfants.current?.children.forEach((c, i) => {
      const rang = Math.floor(i / 6), k = i % 6
      const naissance = Math.min(1, Math.max(0, (g - rang) * 1.6))
      c.visible = naissance > 0.01
      const ici = place(rang, k)
      if (sexuee) {
        // la graine tombe entre les deux parents, germe et pousse
        const a = rang === 0 ? PARENT_A : place(rang - 1, k), b = rang === 0 ? PARENT_B : place(rang - 1, (k + 1) % 6)
        const depart = tmp.copy(a).add(b).multiplyScalar(0.5)
        c.position.copy(depart).lerp(ici, lisse(0, 0.5, naissance))
        c.scale.setScalar(Math.max(0.01, lisse(0.35, 1, naissance)))
        mats[i].color.copy(couleurs[i])
      } else {
        // un caïeu se forme sur le bulbe du parent, s'en détache et pousse : le même lis
        const parent = rang === 0 ? SEUL : place(rang - 1, k)
        c.position.copy(parent).add(new Vector3(0.18, -0.02, 0.1)).lerp(ici, lisse(0.3, 0.8, naissance))
        c.scale.setScalar(Math.max(0.01, 0.15 + 0.85 * lisse(0.4, 1, naissance)))
        mats[i].color.set(teintes[0])
      }
      c.rotation.z = 0.04 * Math.sin(t * 0.9 + i)
    })
    // le pollen qui passe d'un parent à l'autre (pollinisation croisée)
    pollen.current?.children.forEach((m, i) => {
      const u = (t * 0.25 + i / 8) % 1
      m.visible = sexuee && g < 1.2
      const de = i % 2 ? PARENT_A : PARENT_B, a = i % 2 ? PARENT_B : PARENT_A
      m.position.copy(de).lerp(a, u).add(new Vector3(0, 0.75 + Math.sin(u * Math.PI) * 0.35, 0.1))
    })
  })
  return (
    // tournée face à la caméra de la planche (placée en biais, en hauteur)
    <group position={[0, -0.45, 0]} scale={0.82} rotation={[0, 0.59, 0]}>
      {/* le sol */}
      {[1.7, 0.55, -0.5, -1.55].map((y, i) => <mesh key={i} position={[0, y - 0.02, -0.1]}><boxGeometry args={[5.4, 0.04, 0.3]} /><meshStandardMaterial color="#B89C74" roughness={0.9} /></mesh>)}
      <group ref={parents}>
        {[0, 1].map((i) => <group key={i} scale={0.85}><PlanteLis materiau={mats[N + i]} /></group>)}
      </group>
      <group ref={enfants}>
        {Array.from({ length: N }, (_, i) => <group key={i}><group scale={0.75}><PlanteLis materiau={mats[i]} /></group></group>)}
      </group>
      <group ref={pollen}>
        {Array.from({ length: 8 }, (_, i) => <mesh key={i} scale={0.035}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#D9772F" emissive="#D9772F" emissiveIntensity={0.3} /></mesh>)}
      </group>
      <Titres items={[
        { pos: [0, 2.75, 0], titre: sexuee ? 'Deux parents' : 'Un parent', sous: sexuee ? 'le pollen de l’un féconde l’autre' : 'son bulbe forme des caïeux' },
        { pos: [-2.85, 0.85, 0], titre: 'Génération 1', sous: sexuee ? 'couleurs mêlées : allèles des deux parents' : 'même couleur : des clones' },
        { pos: [-2.85, -0.2, 0], titre: 'Génération 2' },
        { pos: [-2.85, -1.25, 0], titre: 'Génération 3' },
      ]} />
    </group>
  )
}


/* ============================================== V2 le gamète femelle : le sac embryonnaire dans l'ovule */

const N1 = '#B56FD1', N3 = '#5B3A7A'

/**
 * Le sac embryonnaire se forme dans le nucelle d'un ovule anatrope (coupé en
 * long, micropyle en bas). `lis` : type Fritillaria (les quatre noyaux de la
 * méiose restent ensemble, trois fusionnent en un noyau 3n) ; sinon type
 * Polygonum (une seule mégaspore survit, trois mitoses).
 */
export function SceneSacOvule({ v, lis }: { v: Pilote; lis: boolean }) {
  const noyaux = useRef<Group>(null)
  const meg = useRef<Group>(null)
  const mere = useRef<Mesh>(null)
  const cellules = useRef<Group>(null)
  // position finale des 8 noyaux : oosphère, synergides, deux polaires, trois antipodes
  const fin = useMemo<[number, number, string, boolean][]>(() => [
    [0, -0.6, '#C0392B', false], [-0.15, -0.66, '#6C8EBF', false], [0.15, -0.66, '#6C8EBF', false],
    [-0.07, 0.02, '#E39C2E', false], [0.08, 0.08, lis ? '#C77A1E' : '#E39C2E', lis],
    [0, 0.78, '#7A6F86', lis], [-0.14, 0.68, '#7A6F86', lis], [0.14, 0.68, '#7A6F86', lis],
  ], [lis])
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    if (mere.current) { mere.current.visible = s < (lis ? 3.6 : 1); mere.current.scale.set(0.24, lis ? 0.4 + 0.42 * lisse(1, 2, s) : 0.36, 0.2) }
    meg.current?.children.forEach((m, i) => {
      m.visible = !lis && s >= 1 && s < 3
      const meurt = i < 3 ? lisse(1.6, 2.4, s) : 0
      m.scale.set(0.2 * (1 - 0.75 * meurt), 0.15 * (1 - 0.75 * meurt), 0.12)
      ;(((m as Group).children[0] as Mesh).material as MeshPhysicalMaterial).color.set(i < 3 && meurt > 0.3 ? '#A89D92' : '#F1DDC0')
      ;((m as Group).children[1] as Mesh).visible = !(i < 3 && meurt > 0.6)
    })
    const place = lisse(3.6, 4, s)
    cellules.current && (cellules.current.visible = place > 0.05)
    cellules.current?.scale.setScalar(Math.max(0.01, 0.6 + 0.4 * place))
    noyaux.current?.children.forEach((n, i) => {
      const mat = (n as Mesh).material as MeshPhysicalMaterial
      let x = 0, y = 0, r = 0.06, col = N1, vis = true
      if (lis) {
        if (s < 1) { vis = i === 0; r = 0.1 }
        else if (s < 2) { vis = i < 4; const u = lisse(1, 1.8, s); y = i === 0 ? -0.6 * u : 0.15 + (i - 1) * 0.16 * u + 0.4 * u; x = i === 0 ? 0 : (i - 2) * 0.1 * u }
        else if (s < 2.6) { vis = i < 4; const u = lisse(2, 2.5, s); y = i === 0 ? -0.6 : 0.6 + (1 - u) * ((i - 2) * 0.16); x = i === 0 ? 0 : (i - 2) * 0.1 * (1 - u); if (i > 0) { r = 0.06 + 0.035 * u; col = u > 0.6 ? N3 : N1 } if (i > 1 && u > 0.95) vis = false }
        else if (s < 3.3) { vis = i < 4; const bas = i < 2; y = bas ? -0.6 : 0.62; x = (i % 2 ? 1 : -1) * 0.1 * lisse(2.6, 3, s); r = bas ? 0.06 : 0.085; col = bas ? N1 : N3 }
        else { const f = fin[i], depart = f[3] ? 0.62 : -0.6; x = f[0] * place; y = depart + (f[1] - depart) * place; r = f[3] ? 0.08 : 0.06; col = place > 0.5 ? f[2] : (f[3] ? N3 : N1) }
      } else {
        // Polygonum : la cellule mère, puis 2, 4, 8 noyaux dans la mégaspore qui survit
        if (s < 1) { vis = i === 0; r = 0.1 }
        else { const nb = s < 3 ? (s >= 2.4 ? 1 : 0) : s < 3.33 ? 2 : s < 3.66 ? 4 : 8; vis = i < nb; const f = fin[i], pole = i < 4 ? -0.55 : 0.55; x = f[0] * place; y = nb === 1 ? 0.36 : f[1] * place + pole * (1 - place) * (nb > 1 ? 1 : 0); col = place > 0.5 ? f[2] : N1 }
      }
      n.visible = vis
      n.position.set(x + Math.sin(t * 2 + i) * 0.004, y, 0.2)
      n.scale.setScalar(r)
      mat.color.set(col)
    })
  })
  return (
    // face à la caméra de la planche (placée en biais, en hauteur)
    <group position={[0, 0.45, 0]} scale={1.3} rotation={[0.3, 0.55, 0]}>
      <OvuleCoupe />
      {/* la cellule mère (puis, chez le lis, la cellule unique qui garde les quatre noyaux) */}
      <mesh ref={mere} position={[0, 0.03, 0]}><sphereGeometry args={[1, 28, 20]} /><meshPhysicalMaterial color="#F3DFC6" roughness={0.4} transparent opacity={0.45} depthWrite={false} /></mesh>
      {/* type Polygonum : quatre mégaspores alignées, trois dégénèrent */}
      <group ref={meg}>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} position={[0, -0.6 + i * 0.32, 0.02]}>
            <mesh><sphereGeometry args={[1, 18, 14]} /><meshPhysicalMaterial color="#F1DDC0" roughness={0.45} /></mesh>
            <mesh position={[0, 0, 0.5]} scale={0.35}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={N1} /></mesh>
          </group>
        ))}
      </group>
      {/* le sac mûr : 7 cellules (oosphère, deux synergides, cellule centrale, trois antipodes) */}
      <group ref={cellules}>
        <group position={[0, -0.58, 0.03]}>
          <mesh scale={[0.1, 0.17, 0.09]}><sphereGeometry args={[1, 20, 14]} /><meshPhysicalMaterial color="#EFA79C" roughness={0.4} /></mesh>
        </group>
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.15, -0.66, 0.03]}>
            <mesh scale={[0.08, 0.15, 0.08]}><sphereGeometry args={[1, 18, 12]} /><meshPhysicalMaterial color="#AFC4E8" roughness={0.4} /></mesh>
            {/* l'appareil filiforme, au bout côté micropyle : il guide le tube pollinique */}
            {[0, 1, 2].map((k) => <mesh key={k} position={[(k - 1) * 0.018, -0.13, 0.02]} scale={[0.008, 0.035, 0.008]}><sphereGeometry args={[1, 6, 6]} /><meshStandardMaterial color="#5A79AD" /></mesh>)}
          </group>
        ))}
        <mesh position={[0, 0.08, 0.0]} scale={[0.26, 0.48, 0.18]}><sphereGeometry args={[1, 28, 20]} /><meshPhysicalMaterial color="#F4D9A4" roughness={0.3} transparent opacity={0.55} depthWrite={false} /></mesh>
        {[[0, 0.77], [-0.13, 0.68], [0.13, 0.68]].map(([x, y], k) => (
          <mesh key={k} position={[x, y, 0.02]} scale={[0.08, 0.07, 0.07]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#CFC6DC" roughness={0.45} /></mesh>
        ))}
      </group>
      <group ref={noyaux}>
        {fin.map((_, i) => <mesh key={i}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color={N1} roughness={0.35} clearcoat={0.4} /></mesh>)}
      </group>
      <Titres items={[
        { pos: [-1.35, 0.95, 0], titre: 'Deux téguments', sous: 'ils deviendront l’enveloppe de la graine' },
        { pos: [-1.35, 0.1, 0], titre: 'Nucelle', sous: 'le tissu où se forme le sac' },
        { pos: [-0.9, -1.45, 0], titre: 'Micropyle', sous: 'l’entrée du tube pollinique' },
        { pos: [1.65, -0.9, 0], titre: 'Funicule', sous: 'relie l’ovule au placenta' },
      ]} />
    </group>
  )
}

/* ============================================== V3 la double fécondation */

const P_OVAIRE: { ext: Profil; int: Profil } = {
  ext: [[0.001, -1.98], [0.42, -1.85], [0.62, -1.3], [0.62, -0.55], [0.42, -0.12], [0.15, 0.06]],
  int: [[0.001, -1.86], [0.33, -1.75], [0.5, -1.3], [0.5, -0.55], [0.32, -0.18], [0.07, -0.02]],
}
const P_STYLE: { ext: Profil; int: Profil } = {
  ext: [[0.15, 0.0], [0.12, 0.6], [0.12, 1.7], [0.15, 2.2], [0.17, 2.3]],
  int: [[0.06, 0.0], [0.05, 0.6], [0.05, 1.7], [0.06, 2.2], [0.07, 2.3]],
}
/** La cible : le 3e ovule de la loge de droite, micropyle tourné vers l'axe. */
const CIBLE = new Vector3(0.24, -0.95, 0.04)
const MICROPYLE = new Vector3(0.1, -1.0, 0.06)

export function SceneDoubleFecondationPistil({ v }: { v: Pilote }) {
  const tubes = useRef<Group>(null)
  const pointes = useRef<Group>(null)
  const zoom = useRef<Group>(null)
  const zTube = useRef<Mesh>(null)
  const g1 = useRef<Mesh>(null), g2 = useRef<Mesh>(null)
  const zygote = useRef<Mesh>(null), albumen = useRef<Mesh>(null), synergide = useRef<Mesh>(null)
  const grain = useMemo(() => grainGeo(3), [])
  const [zoomOn, setZoomOn] = useState(false)
  // plusieurs tubes font la course dans le canal ; le premier gagne l'ovule visé
  const chemins = useMemo(() => [0, 1, 2, 3].map((i) => new CatmullRomCurve3([
    V3((i - 1.5) * 0.05, 2.36, 0.08), V3((i - 1.5) * 0.025, 2.0, 0.02), V3((i - 1.5) * 0.015, 1.2, 0.02), V3(0.0, 0.3, 0.03),
    V3(0.02, -0.3, 0.05), V3(0.05, -0.75, 0.06), i === 0 ? MICROPYLE.clone() : V3(0.04, -1.1 - i * 0.15, 0.06),
  ])), [])
  const vitesse = [1, 0.82, 0.7, 0.58]
  const papilles = useMemo(() => Array.from({ length: 60 }, (_, i) => {
    const lobe = i % 3, a = (lobe / 3) * Math.PI * 2 + (hasard(i) - 0.5) * 1.6, b = hasard(i, 1) * 1.2
    return { p: [Math.sin(a) * 0.12 + Math.sin(a) * Math.sin(b) * 0.1, 2.42 + Math.cos(b) * 0.1, Math.cos(a) * 0.12 + Math.cos(a) * Math.sin(b) * 0.1] as [number, number, number], a, b }
  }), [])
  // dans le zoom : le tube entre par le micropyle et éclate dans une synergide
  const zChemin = useMemo(() => new CatmullRomCurve3([V3(0.05, -1.75, 0.25), V3(0.03, -1.3, 0.22), V3(0.06, -0.95, 0.2), V3(0.14, -0.7, 0.2)]), [])
  useFrame(({ clock }) => {
    const p = v.current, t = clock.elapsedTime
    tubes.current?.children.forEach((m, i) => {
      const u = Math.min(1, lisse(0.08, 0.7, p) * vitesse[i])
      ;(m as Mesh).geometry.setDrawRange(0, Math.floor(Math.max(0.01, u) * 90 * 8 * 6))
      const tip = pointes.current?.children[i]
      if (tip) { tip.visible = p > 0.08; tip.position.copy(chemins[i].getPoint(Math.max(0.001, u))); tip.scale.setScalar(0.028 * (1 + 0.2 * Math.sin(t * 6 + i))) }
    })
    const z = lisse(0.62, 0.72, p)
    if ((z > 0.5) !== zoomOn) setZoomOn(z > 0.5)
    if (zoom.current) { zoom.current.visible = z > 0.01; zoom.current.scale.setScalar(0.85 * Math.max(0.01, z)) }
    const entre = lisse(0.7, 0.8, p)
    if (zTube.current) zTube.current.geometry.setDrawRange(0, Math.floor(Math.max(0.01, entre) * 40 * 8 * 6))
    const fus = lisse(0.82, 0.92, p)
    const bout = zChemin.getPoint(Math.max(0.001, entre))
    if (g1.current) { g1.current.visible = p > 0.7 && p < 0.93; g1.current.position.copy(bout).lerp(V3(0, -0.6, 0.22), fus) }
    if (g2.current) { g2.current.visible = p > 0.7 && p < 0.93; g2.current.position.copy(bout).add(V3(0.03, 0.04, 0)).lerp(V3(0.0, 0.05, 0.22), fus) }
    if (zygote.current) { zygote.current.scale.setScalar(0.065 * (1 + 0.5 * lisse(0.9, 1, p))); (zygote.current.material as MeshPhysicalMaterial).color.set(p > 0.92 ? '#A93226' : '#C0392B') }
    if (albumen.current) { albumen.current.scale.setScalar(p > 0.92 ? 0.1 + 0.03 * lisse(0.92, 1, p) : 0.075); (albumen.current.material as MeshPhysicalMaterial).color.set(p > 0.92 ? '#D98A1E' : '#E39C2E') }
    if (synergide.current) (synergide.current.material as MeshPhysicalMaterial).color.set(p > 0.8 ? '#7F8FA8' : '#AFC4E8')
  })
  return (
    <group rotation={[0.25, 0.55, 0]} position={[0, -0.3, 0]}>
      <group position={[-0.95, 0, 0]}>
        {/* l'ovaire ouvert : deux des trois loges, l'axe au milieu, les ovules en deux rangées */}
        <Enveloppe {...P_OVAIRE} couleur="#93BD63" tranche="#C6DC9C" />
        <mesh position={[0, -0.95, -0.05]} scale={[0.05, 0.85, 0.12]}><boxGeometry args={[1, 2, 1]} /><meshPhysicalMaterial color="#D7E6B4" roughness={0.6} /></mesh>
        {[-1, 1].flatMap((sx) => Array.from({ length: 6 }, (_, i) => {
          const y = -1.6 + i * 0.25
          const cible = sx === 1 && i === 2
          return (
            <group key={`${sx}${i}`} position={[sx * 0.24, y + 0.05 * (i % 2), 0.02]} rotation={[0, 0, sx * -0.5]}>
              <mesh scale={[0.11, 0.075, 0.07]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color={cible ? '#F7E7C4' : '#EFE3C8'} roughness={0.5} emissive={cible ? '#E3B53E' : '#000000'} emissiveIntensity={cible ? 0.25 : 0} /></mesh>
              <mesh position={[-sx * 0.1, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.02, 0.06, 0.02]}><cylinderGeometry args={[1, 1, 1, 8]} /><meshStandardMaterial color="#B9D38D" /></mesh>
            </group>
          )
        }))}
        {/* le style creux et son canal, bordé de cellules qui sécrètent la matrice où glissent les tubes */}
        <Enveloppe {...P_STYLE} couleur="#C9DE9C" tranche="#E2EDC0" />
        <mesh position={[0, 1.15, -0.02]} scale={[0.05, 1.15, 0.05]}><sphereGeometry args={[1, 12, 16, Math.PI / 2, Math.PI]} /><meshPhysicalMaterial color="#F3F1D2" roughness={0.15} clearcoat={1} side={DoubleSide} /></mesh>
        {/* le stigmate trilobé et ses papilles */}
        {[0, 1, 2].map((k) => {
          const a = (k / 3) * Math.PI * 2
          return <mesh key={k} position={[Math.sin(a) * 0.12, 2.4, Math.cos(a) * 0.12]} scale={[0.15, 0.11, 0.15]}><sphereGeometry args={[1, 20, 14]} /><meshPhysicalMaterial color="#C7C287" roughness={0.25} clearcoat={0.8} /></mesh>
        })}
        {papilles.map((q, i) => <mesh key={i} position={q.p} rotation={[Math.cos(q.a) * q.b, 0, -Math.sin(q.a) * q.b]} scale={[0.012, 0.03, 0.012]}><sphereGeometry args={[1, 6, 6]} /><meshStandardMaterial color="#E2DDA8" /></mesh>)}
        {/* les grains de pollen posés */}
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} geometry={grain} position={[(i - 2) * 0.09, 2.53 + (i % 2) * 0.02, 0.1 + (i % 3) * 0.03]} rotation={[i, i * 0.7, 0]} scale={0.055}>
            <meshPhysicalMaterial color="#E59A2E" roughness={0.55} />
          </mesh>
        ))}
        <group ref={tubes}>
          {chemins.map((c, i) => <mesh key={i}><tubeGeometry args={[c, 90, 0.016, 8, false]} /><meshPhysicalMaterial color={i ? '#EFE2A8' : '#F5CF5A'} roughness={0.3} clearcoat={0.5} /></mesh>)}
        </group>
        <group ref={pointes}>
          {chemins.map((_, i) => <mesh key={i}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={i ? '#E9D47E' : '#F2B630'} emissive={i ? '#000000' : '#F2B630'} emissiveIntensity={0.4} /></mesh>)}
        </group>
        {/* repère du zoom autour de l'ovule visé */}
        <mesh position={CIBLE} ><torusGeometry args={[0.17, 0.008, 6, 40]} /><meshStandardMaterial color="#B8431F" /></mesh>
      </group>

      {/* le zoom : l'ovule visé, son sac, et la double fécondation */}
      <group ref={zoom} position={[1.35, 0.15, 0.2]}>
        <OvuleCoupe />
        <mesh ref={synergide} position={[0.15, -0.66, 0.15]} scale={[0.08, 0.15, 0.08]}><sphereGeometry args={[1, 18, 12]} /><meshPhysicalMaterial color="#AFC4E8" roughness={0.4} /></mesh>
        <mesh position={[-0.15, -0.66, 0.15]} scale={[0.08, 0.15, 0.08]}><sphereGeometry args={[1, 18, 12]} /><meshPhysicalMaterial color="#AFC4E8" roughness={0.4} /></mesh>
        <mesh position={[0, -0.58, 0.12]} scale={[0.1, 0.17, 0.09]}><sphereGeometry args={[1, 18, 12]} /><meshPhysicalMaterial color="#EFA79C" roughness={0.4} /></mesh>
        <mesh position={[0, 0.08, 0.05]} scale={[0.26, 0.48, 0.18]}><sphereGeometry args={[1, 24, 18]} /><meshPhysicalMaterial color="#F4D9A4" roughness={0.3} transparent opacity={0.55} depthWrite={false} /></mesh>
        {[[0, 0.77], [-0.13, 0.68], [0.13, 0.68]].map(([x, y], k) => <mesh key={k} position={[x, y, 0.08]} scale={[0.08, 0.07, 0.07]}><sphereGeometry args={[1, 14, 10]} /><meshPhysicalMaterial color="#CFC6DC" roughness={0.45} /></mesh>)}
        <mesh ref={zygote} position={[0, -0.6, 0.22]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#C0392B" roughness={0.35} /></mesh>
        <mesh ref={albumen} position={[0.0, 0.05, 0.22]}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#E39C2E" roughness={0.35} /></mesh>
        <mesh ref={zTube}><tubeGeometry args={[zChemin, 40, 0.035, 8, false]} /><meshPhysicalMaterial color="#F5CF5A" roughness={0.3} /></mesh>
        <mesh ref={g1} scale={[0.035, 0.05, 0.035]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#3A6FB0" emissive="#3A6FB0" emissiveIntensity={0.3} /></mesh>
        <mesh ref={g2} scale={[0.035, 0.05, 0.035]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#3A6FB0" emissive="#3A6FB0" emissiveIntensity={0.3} /></mesh>
        {zoomOn && <Titres items={[
          { pos: [0.95, 0.35, 0], titre: 'L’ovule visé, grossi', sous: 'oosphère (rouge), cellule centrale (orange)' },
          { pos: [-0.75, -0.9, 0], titre: 'Deux gamètes mâles', sous: 'l’un → embryon, l’autre → albumen' },
        ]} />}
      </group>
      <Titres items={[
        { pos: [-0.25, 2.65, 0], titre: 'Stigmate', sous: 'le grain de pollen y germe' },
        { pos: [-0.35, 1.2, 0], titre: 'Style creux', sous: 'les tubes glissent dans le canal' },
        { pos: [-1.95, -0.9, 0], titre: 'Ovaire', sous: 'les ovules, sur l’axe' },
      ]} />
    </group>
  )
}

/* ============================================== V1 fabriquer le pollen : l'anthère en coupe */

/** Un sac pollinique : la paroi (assise mécanique, tapis) autour d'une cavité. */
function SacPollinique({ cote, haut }: { cote: number; haut: number }) {
  const geo = useMemo(() => {
    const sh = new Shape()
    sh.absarc(0, 0, 0.5, 0, Math.PI * 2, false)
    const trou = new Path(); trou.absarc(0, 0, 0.29, 0, Math.PI * 2, true)
    sh.holes.push(trou)
    return new ExtrudeGeometry(sh, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3, curveSegments: 48 })
  }, [])
  void cote; void haut
  return (
    <group>
      <mesh geometry={geo} position={[0, 0, -0.21]}><meshPhysicalMaterial color="#EAD893" roughness={0.6} sheen={0.4} sheenColor="#FFF4CC" /></mesh>
      {/* l'assise mécanique (endothécium) : un anneau à épaississements fibreux */}
      <mesh position={[0, 0, 0.255]}><ringGeometry args={[0.36, 0.42, 48]} /><meshStandardMaterial color="#C7A05C" side={DoubleSide} /></mesh>
      {Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2
        return <mesh key={i} position={[Math.cos(a) * 0.39, Math.sin(a) * 0.39, 0.258]} rotation={[0, 0, a]} scale={[0.05, 0.006, 0.004]}><boxGeometry /><meshStandardMaterial color="#8C6A35" /></mesh>
      })}
      {/* le fond de la cavité */}
      <mesh position={[0, 0, -0.2]}><circleGeometry args={[0.3, 40]} /><meshStandardMaterial color="#F7EFD9" /></mesh>
    </group>
  )
}

export function ScenePollenAnthere({ v }: { v: Pilote }) {
  const lobes = useRef<Group>(null)
  const cellules = useRef<Group>(null)
  const grain = useMemo(() => grainGeo(3), [])
  const LOGES = useMemo(() => [[0.62, 0.36], [0.62, -0.36], [-0.62, 0.36], [-0.62, -0.36]] as [number, number][], [])
  // dans chaque loge, 6 cellules mères ; chacune donnera 4 microspores puis 4 grains
  const MERES = useMemo(() => [[0, 0], ...Array.from({ length: 5 }, (_, k) => [Math.cos(k * 1.256) * 0.15, Math.sin(k * 1.256) * 0.15])] as [number, number][], [])
  const LIBRES = useMemo(() => Array.from({ length: 24 }, (_, i) => {
    const a = hasard(i, 3) * Math.PI * 2, r = 0.2 * Math.sqrt(hasard(i, 4))
    return [Math.cos(a) * r, Math.sin(a) * r, (hasard(i, 5) - 0.5) * 0.25] as [number, number, number]
  }), [])
  const TETRA = [[0.04, 0.04, 0.02], [-0.04, 0.04, -0.02], [0.04, -0.04, -0.02], [-0.04, -0.04, 0.02]]
  useFrame(({ clock }) => {
    const s = v.current, t = clock.elapsedTime
    // la déhiscence : chaque thèque s'ouvre à la fente entre ses deux loges
    const ouvre = lisse(3.4, 3.9, s)
    lobes.current?.children.forEach((g, i) => {
      const [x, y] = LOGES[i]
      g.rotation.z = Math.sign(x) * Math.sign(y) * 0.32 * ouvre
    })
    // le tapis de chaque loge dégénère pendant que les grains mûrissent
    lobes.current?.children.forEach((g) => { const tp = g.children[0]?.children[1]; if (tp) tp.scale.setScalar(Math.max(0.01, 1 - lisse(2.3, 3.2, s))) })
    cellules.current?.children.forEach((loge, li) => {
      const [lx, ly] = LOGES[li]
      const rot = Math.sign(lx) * Math.sign(ly) * 0.32 * ouvre
      loge.children.forEach((c, ci) => {
        const [mx, my] = MERES[ci]
        const mere = c.children[0] as Mesh, callose = c.children[1] as Mesh
        mere.visible = s < 1
        mere.position.set(mx, my, 0.05)
        callose.visible = s >= 1 && s < 2.1
        callose.position.set(mx, my, 0.05)
        callose.scale.setScalar(0.1 * (1 + 0.1 * lisse(1, 1.3, s)) * (1 - 0.5 * lisse(1.85, 2.1, s)))
        for (let k = 0; k < 4; k++) {
          const g = c.children[2 + k] as Group
          g.visible = s >= 1
          const libre = lisse(2, 2.6, s)
          const L = LIBRES[ci * 4 + k]
          const tx = mx + TETRA[k][0], ty = my + TETRA[k][1], tz = 0.05 + TETRA[k][2]
          let x = tx + (L[0] - tx) * libre, y = ty + (L[1] - ty) * libre, z = tz + (L[2] + 0.05 - tz) * libre
          // à l'ouverture, les grains sortent par la fente et s'envolent
          const sortie = Math.max(0, ouvre * 1.4 - hasard(li * 24 + ci * 4 + k, 6) * 0.4)
          x += Math.sign(lx) * sortie * (0.7 + 0.6 * hasard(ci * 4 + k, 7)); y -= Math.sign(ly) * sortie * 0.2 - sortie * 0.5 * hasard(ci + k, 8); z += sortie * 0.6
          g.position.set(x + Math.sin(t * 1.3 + ci + k) * 0.004, y, z)
          void rot
          const micro = g.children[0] as Mesh, pg = g.children[1] as Mesh, veg = g.children[2] as Mesh, gen = g.children[3] as Mesh
          const devient = lisse(2.8, 3.2, s)
          micro.visible = devient < 0.5
          micro.scale.setScalar(0.042 + 0.012 * libre)
          pg.visible = devient >= 0.5
          pg.scale.setScalar(0.058)
          pg.rotation.set(t * 0.2 + k, ci, 0)
          veg.visible = s >= 1
          veg.position.set(0, 0, 0.045 + 0.02 * devient)
          veg.scale.setScalar(0.017)
          gen.visible = s >= 3
          gen.position.set(0.02, -0.01, 0.065)
          gen.scale.set(0.022, 0.011, 0.01)
        }
      })
    })
  })
  return (
    <group rotation={[0.3, 0.55, 0]} position={[0, 0.25, 0]} scale={1.45}>
      {/* le connectif, qui porte le faisceau conducteur, entre les deux thèques */}
      <mesh position={[0, 0, -0.17]} scale={[0.34, 0.5, 1]}>
        <cylinderGeometry args={[1, 1, 0.38, 40]} />
        <meshPhysicalMaterial color="#E2CF86" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.08, 0.08, 0.02, 24]} /><meshStandardMaterial color="#7FA84E" /></mesh>
      <group ref={lobes}>
        {LOGES.map(([x, y], i) => (
          <group key={i} position={[Math.sign(x) * 0.25, 0, 0]}>
            <group position={[x - Math.sign(x) * 0.25, y, 0]}>
              <SacPollinique cote={Math.sign(x)} haut={Math.sign(y)} />
              <group>
                {/* le tapis : des cellules denses qui nourrissent les grains, puis disparaissent */}
                {Array.from({ length: 20 }, (_, k) => {
                  const a = (k / 20) * Math.PI * 2
                  return <mesh key={k} position={[Math.cos(a) * 0.265, Math.sin(a) * 0.265, 0.02]} rotation={[0, 0, a]} scale={[0.045, 0.07, 0.34]}><boxGeometry /><meshPhysicalMaterial color="#B98BC2" roughness={0.5} /></mesh>
                })}
              </group>
            </group>
          </group>
        ))}
      </group>
      <group ref={cellules}>
        {LOGES.map(([x, y], li) => (
          <group key={li} position={[x, y, 0]}>
            {MERES.map((_, ci) => (
              <group key={ci}>
                <mesh scale={0.088}><icosahedronGeometry args={[1, 1]} /><meshPhysicalMaterial color="#F0DDB4" roughness={0.5} flatShading /></mesh>
                <mesh><sphereGeometry args={[1, 18, 14]} /><meshPhysicalMaterial color="#FFFFFF" roughness={0.2} transparent opacity={0.4} depthWrite={false} /></mesh>
                {[0, 1, 2, 3].map((k) => (
                  <group key={k}>
                    <mesh><sphereGeometry args={[1, 14, 10]} /><meshPhysicalMaterial color="#F2E4B9" roughness={0.45} /></mesh>
                    <mesh geometry={grain}><meshPhysicalMaterial color="#F0A93A" roughness={0.55} transparent opacity={0.9} /></mesh>
                    <mesh><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#8E5BB0" /></mesh>
                    <mesh><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#B23A33" /></mesh>
                  </group>
                ))}
              </group>
            ))}
          </group>
        ))}
      </group>
      <Titres items={[
        { pos: [0.62, 0.98, 0.2], titre: 'Sac pollinique', sous: 'l’anthère en a quatre' },
        { pos: [-1.45, -0.85, 0.2], titre: 'Tapis', sous: 'nourrit les grains, puis disparaît' },
        { pos: [1.45, -0.85, 0.2], titre: 'Assise mécanique', sous: 'en séchant, elle ouvre l’anthère' },
        { pos: [0, -0.75, 0.3], titre: 'Connectif', sous: 'et son faisceau conducteur' },
      ]} />
    </group>
  )
}
