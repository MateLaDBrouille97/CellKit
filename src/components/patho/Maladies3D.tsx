import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, InstancedMesh, LatheGeometry, Mesh, MeshStandardMaterial, Object3D, Vector2, type Group } from 'three'
import { borne, Grains, Nom, opacite, pseudo, SceneModele, usePieces, type P3, type Pieces } from '@/components/kits/outils3d'
import type { Pilote } from './PathoScene'

/**
 * Les maladies dont la scène montrait la lésion au mauvais endroit : ici la
 * plaque est dans la paroi de l'artère, les poches et le mucus sont dans le
 * poumon ouvert, les kystes naissent des tubules du rein, et l'amanite tue le
 * foie en partant de la veine centrale. Modèles : outils/blender/maladies.py.
 * Les sources sont celles de reglagesGeneriques.ts.
 */

type On = Record<string, boolean>
interface Props { v: Pilote; s: number; on: On }
const lisse = (a: number, b: number, x: number) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const matiere = (m: Mesh) => m.material as MeshStandardMaterial
const cle = (m: Mesh, nom: string, x: number) => { const i = m.morphTargetDictionary?.[nom]; if (i !== undefined && m.morphTargetInfluences) m.morphTargetInfluences[i] = x }
/** Passe d'un volume au suivant : le nouveau apparaît d'abord, l'ancien s'efface ensuite. */
const fondu = (p: Pieces, noms: string[], x: number) => {
  const i = Math.min(noms.length - 2, Math.floor(x)), f = x - i
  noms.forEach((n, k) => opacite(p[n], k === i ? 1 - borne((f - 0.5) * 2) : k === i + 1 ? borne(f * 2) : 0))
}
const cloche = (x: number, l: number) => Math.exp(-((x / l) ** 2))
/** Un globule rouge : un disque creusé des deux côtés. */
const globule = () => new LatheGeometry([[0, 0.022], [0.04, 0.026], [0.075, 0.042], [0.1, 0.034], [0.11, 0], [0.1, -0.034], [0.075, -0.042], [0.04, -0.026], [0, -0.022]].map(([x, y]) => new Vector2(x, y)), 20)

/* ================================================================ l'artère */

const N_GR = 70
function Artere({ v, s, anevrisme }: { v: Pilote; s: number; anevrisme: boolean }) {
  const { racine, pieces } = usePieces('fonctions/artere')
  const im = useRef<InstancedMesh>(null)
  const geo = useMemo(globule, []), o = useMemo(() => new Object3D(), [])
  const x = useRef<Float32Array>(Float32Array.from({ length: N_GR }, (_, i) => pseudo(i + 9) * 6.2 - 3.1))
  useFrame((_, dt) => {
    const st = v.current
    const plaque = anevrisme ? 0 : lisse(0.5, 3, st), rupture = anevrisme ? 0 : lisse(3.2, 3.6, st), caillot = anevrisme ? 0 : lisse(3.4, 4, st), dilate = anevrisme ? lisse(1.2, 4, st) : 0
    cle(pieces.Intima, 'plaque', plaque * (1 - rupture)); cle(pieces.Intima, 'rupture', plaque * rupture); cle(pieces.Intima, 'anevrisme', dilate)
    cle(pieces.Coeur_lipidique, 'plaque', plaque * (1 - rupture)); cle(pieces.Coeur_lipidique, 'rupture', plaque * rupture)
    cle(pieces.Spumeuses, 'plaque', plaque); cle(pieces.Media, 'anevrisme', dilate); cle(pieces.Adventice, 'anevrisme', dilate)
    pieces.Coeur_lipidique.visible = pieces.Spumeuses.visible = plaque > 0.03
    pieces.Caillot.visible = caillot > 0.02; pieces.Caillot.scale.setScalar(Math.max(0.01, caillot))
    const m = im.current
    if (!m) return
    const d = Math.min(dt, 0.1)
    for (let i = 0; i < N_GR; i++) {
      const z = -0.12 - 0.6 * pseudo(i + 50), h = pseudo(i + 90), px = x.current[i]
      // le sang accélère dans le passage étroit, et s'arrête quand le caillot le bouche
      const serre = plaque * cloche(px, 1.25), large = dilate * 1.1 * cloche(px, 1.15)
      x.current[i] += d * 0.9 * (1 + 0.9 * serre) / (1 + large) * (1 - caillot * 0.985)
      if (x.current[i] > 3.1) x.current[i] = -3.1
      const r = Math.sqrt(Math.max(0.05, 1 - z * z)) * (1 + large) - 0.14, bas = Math.max(-r, -1 + 0.98 * serre + 0.16)
      o.position.set(px, bas + (r - bas) * h, z); o.rotation.set(pseudo(i) * 6 + px, pseudo(i + 7) * 6, px * 0.7)
      const cache = caillot > 0.3 && px > -0.7 && px < 1.05
      o.scale.setScalar(cache ? 0.001 : Math.min(1, (3.1 - Math.abs(px)) * 5 + 0.01)); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  const y = anevrisme ? 1.1 * lisse(1.2, 4, s) : 0
  return (
    <>
      <primitive object={racine} />
      <instancedMesh ref={im} args={[geo, undefined, N_GR]} frustumCulled={false}><meshStandardMaterial color="#C4312B" roughness={0.4} /></instancedMesh>
      <Nom p={[-2.4, 0.4, 0]}>lumière de l’artère</Nom>
      <Nom p={[2.6, 1.9, 0]}>adventice</Nom>
      <Nom p={[2.75, -1.25, 0]}>média (muscle)</Nom>
      {!anevrisme && s < 1 && <Nom p={[0, -0.85, 0]}>intima</Nom>}
      {!anevrisme && s >= 1.33 && s < 3.4 && <Nom p={[-1.35, -0.1, 0]}>chape fibreuse</Nom>}
      {!anevrisme && s >= 1.33 && <Nom p={[0.35, -0.8, 0.1]}>cœur lipidique</Nom>}
      {!anevrisme && s >= 3.6 && <Nom p={[0.2, 0.6, 0.3]}>caillot</Nom>}
      {anevrisme && s >= 2 && <Nom p={[0, 1.35 + y, 0]}>paroi amincie</Nom>}
    </>
  )
}

/* ============================================================== les poumons */

const respire = (g: Group | null, t: number, ampli: number, taille = 1) => g?.scale.setScalar(taille * (1 + ampli * Math.sin(t * 1.5)))

function PoumonMuco({ v, s, on }: Props) {
  const { racine, pieces } = usePieces('fonctions/poumon_muco')
  const g = useRef<Group>(null)
  useFrame(({ clock }) => {
    const st = v.current, dilate = lisse(1.6, 3.6, st)
    // le modulateur fluidifie le mucus ; une bronche déjà déformée le reste
    const m = on.modulateur ? 0.25 : 1
    fondu(pieces, ['Parenchyme_0', 'Parenchyme_1'], dilate); fondu(pieces, ['Bronches_0', 'Bronches_1'], dilate)
    opacite(pieces.Mucus_0, lisse(0.5, 1.4, st) * m * (1 - dilate)); opacite(pieces.Mucus_1, lisse(1.6, 3.2, st) * m)
    opacite(pieces.Bacteries, lisse(2.6, 3.4, st) * (on.modulateur ? 0.3 : 1))
    respire(g.current, clock.elapsedTime, 0.022 * (1 - 0.6 * lisse(1, 4, st)))
  })
  return (
    <group ref={g}>
      <primitive object={racine} />
      <Nom p={[0.55, 1.6, 0]}>trachée</Nom>
      {s >= 1 && <Nom p={[-1.5, 1.25, 0]}>mucus épais</Nom>}
      {s >= 2.4 && <Nom p={[1.45, -0.75, 0]}>bronches dilatées</Nom>}
      {s >= 3.2 && <Nom p={[-1.45, -0.75, 0]}>bactéries</Nom>}
    </group>
  )
}

function PoumonEmphyseme({ v, s }: Props) {
  const { racine, pieces } = usePieces('fonctions/poumon_emphyseme')
  const g = useRef<Group>(null)
  useFrame(({ clock }) => {
    const st = v.current
    fondu(pieces, ['Parenchyme_0', 'Parenchyme_1', 'Parenchyme_2'], lisse(1, 2.4, st) + lisse(2.4, 3.8, st))
    // distendu, le poumon bouge peu : l'air y reste piégé
    respire(g.current, clock.elapsedTime, 0.022 * (1 - 0.7 * lisse(1, 4, st)), 1 + 0.09 * lisse(1.5, 4, st))
  })
  return (
    <group ref={g}>
      <primitive object={racine} />
      <Nom p={[0.55, 1.6, 0]}>trachée</Nom>
      <Nom p={[-1.45, -0.75, 0]}>bronches</Nom>
      {s >= 2 && <Nom p={[1.45, 0.95, 0]}>poches d’air</Nom>}
    </group>
  )
}

const ELASTASE: P3[][] = [[[1.0, 0.2, 1.4], [0.7, 0.5, 1.2], [0.4, 0.9, 0.9]], [[1.3, -0.9, 1.4], [1.0, -0.6, 1.2], [0.9, -0.2, 0.9]], [[0.6, -1.5, 1.4], [0.9, -1.2, 1.2], [1.3, -1.0, 0.8]]]
const FUMEE: P3[][] = [[[0.1, 3.3, 0.1], [0.15, 2, 0.15], [0.4, 0.8, 0.8], [1.1, 0.2, 1.1]], [[-0.1, 3.3, 0.1], [-0.1, 2, 0.1], [0.4, 0, 0.8], [0.9, -1.4, 1.1]]]
const NEUTRO: P3[] = [[1.0, 0.2, 1.4], [1.3, -0.9, 1.45], [0.6, -1.5, 1.45], [0.45, -0.4, 1.5], [1.6, 0.75, 1.1]]
function AlveolesFumeur({ v, s, on }: Props) {
  const sain = usePieces('fonctions/alveoles'), mal = usePieces('fonctions/alveoles_emphyseme')
  const cellules = useRef<(Group | null)[]>([]), grains = useRef<Group>(null)
  useFrame(({ clock }) => {
    const st = v.current, x = lisse(1.4, 3.4, st)
    for (const n of Object.keys(sain.pieces)) opacite(sain.pieces[n], 1 - borne((x - 0.5) * 2))
    for (const n of Object.keys(mal.pieces)) if (n !== 'Neutrophile' && mal.pieces[n].parent?.name !== 'Neutrophile') opacite(mal.pieces[n], borne(x * 2))
    const la = lisse(0.7, 1.6, st) * (on.tabac ? 1 : 0.75)
    cellules.current.forEach((m, i) => { if (!m) return; const k = la * NEUTRO.length > i ? 1 : 0.001; const a = m.scale.x + (k - m.scale.x) * 0.08; m.scale.setScalar(a); m.position.y = NEUTRO[i][1] + 0.05 * Math.sin(clock.elapsedTime * 0.8 + i * 2) })
    if (grains.current) grains.current.visible = st > 1
  })
  return (
    <group position={[0, -0.3, 0]}>
      <primitive object={sain.racine} />
      <primitive object={mal.racine} />
      {NEUTRO.map((p, i) => <NeutroCopie key={i} racine={mal.racine} p={p} poser={(m) => { cellules.current[i] = m }} />)}
      <group ref={grains}><Grains trajets={ELASTASE} couleur="#E3B53E" r={0.045} n={24} vitesse={0.25} /></group>
      {on.tabac && <Grains trajets={FUMEE} couleur="#6B6B6B" r={0.04} n={46} vitesse={0.16} />}
      <Nom p={[-1.35, 2.6, 0]}>bronchiole</Nom>
      {s < 2 && <Nom p={[2.3, 0.4, 0.6]}>alvéoles</Nom>}
      {s >= 1.2 && <Nom p={[2.15, -1.6, 1.2]}>neutrophiles</Nom>}
      {s >= 2.4 && <Nom p={[2.3, 0.9, 0.6]}>cloisons détruites</Nom>}
    </group>
  )
}
/** Une copie du neutrophile du modèle ; l'original, lui, reste caché. */
function NeutroCopie({ racine, p, poser }: { racine: Object3D; p: P3; poser: (m: Group | null) => void }) {
  const copie = useMemo(() => { const o = racine.getObjectByName('Neutrophile')!; const c = o.clone(true); c.traverse((q) => { q.visible = true }); o.visible = false; return c }, [racine])
  return <group ref={poser} position={p} scale={0.001}><primitive object={copie} /></group>
}

/* ================================================================= le rein */

const TAILLES = [1, 1.1, 1.3, 1.55], REINS = ['Rein_0', 'Rein_1', 'Rein_2', 'Rein_3']
function Rein({ v, s }: Props) {
  const { racine, pieces } = usePieces('fonctions/rein_kystes')
  useFrame(() => {
    const x = borne((v.current - 0.5) / 3.1) * 3, i = Math.min(2, Math.floor(x)), f = x - i, e = TAILLES[i] + (TAILLES[i + 1] - TAILLES[i]) * f
    fondu(pieces, REINS, x); REINS.forEach((n, k) => pieces[n].scale.setScalar(e / TAILLES[k]))
    for (const n of ['Artere_renale', 'Veine_renale', 'Uretere']) pieces[n].position.x = (e - 1) * 0.75
  })
  return (
    <group position={[-0.45, 0, 0]}>
      <primitive object={racine} />
      {s < 2 && <><Nom p={[-1.35, 1.35, 0]}>cortex</Nom><Nom p={[-1.15, -1.45, 0]}>pyramides</Nom></>}
      {s >= 1.2 && <Nom p={[-1.75, 0.9 + 0.2 * s, 0.1]}>kystes</Nom>}
      <Nom p={[2.7, 0.95, 0]}>artère et veine rénales</Nom>
      <Nom p={[2.3 + 0.1 * s, -2.2, 0]}>uretère</Nom>
    </group>
  )
}

const URINE: P3[][] = [1.62, 0, -1.62].map((y) => [[-3.1, y, -0.05], [-1, y, -0.05], [1, y, -0.05], [3.1, y, -0.05]])
function Tubules({ v, s }: Props) {
  const { racine, pieces } = usePieces('fonctions/tubule_kyste')
  const flux = useRef<Group>(null)
  useFrame(() => {
    const x = lisse(0.8, 2.2, v.current) + lisse(2.2, 4, v.current)
    for (const n of ['Tubules', 'Noyaux', 'Cils']) { cle(pieces[n], 'debut', x <= 1 ? x : 2 - x); cle(pieces[n], 'kyste', Math.max(0, x - 1)) }
    opacite(pieces.Fibrose, lisse(2, 3.6, v.current))
    if (flux.current) flux.current.visible = x < 1.5
  })
  return (
    <>
      <primitive object={racine} />
      <group ref={flux}><Grains trajets={URINE} couleur="#D9B53A" r={0.045} n={42} vitesse={0.12} /></group>
      <Nom p={[2.2, 2.35, 0.2]}>{s < 1.6 ? 'tubule' : 'paroi du tubule'}</Nom>
      <Nom p={[-2.75, -0.62, 0.2]}>cil primaire</Nom>
      {s >= 2 && <Nom p={[1.2, 0, 0.5]}>kyste, plein de liquide</Nom>}
      {s >= 3 && <Nom p={[-2.4, 0.85, 0]}>fibrose</Nom>}
    </>
  )
}

/* ============================================================ l'amanite */

const TOXINE: P3[][] = [[[-1.7, 1.3, 0.6], [-0.4, 1.9, 0.9], [0.8, 1.4, 1.0], [1.9, 0.5, 0.7]], [[-1.6, 1.2, 0.8], [-0.2, 1.5, 1.2], [1.0, 1.0, 1.2], [2.4, 0.1, 0.7]]]
function AmaniteFoie({ v, s }: Props) {
  const champi = usePieces('fonctions/amanite'), foie = usePieces('organes/foie')
  const g = useRef<Group>(null), grains = useRef<Group>(null)
  const lobe = foie.pieces.O_foie_Liver
  const [sain, mort] = useMemo(() => [new Color('#9C3F2F'), new Color('#C9A05A')], [])
  useFrame(() => {
    const a = lisse(1.6, 4, v.current)
    if (lobe) { const t = matiere(lobe); if (t.vertexColors) { t.vertexColors = false; t.needsUpdate = true } t.color.copy(sain).lerp(mort, a) }
    g.current?.scale.setScalar(13.5 * (1 - 0.14 * a))
    if (grains.current) grains.current.visible = v.current > 0.3 && v.current < 3.4
  })
  return (
    <>
      <group position={[-1.75, 0, 0]}><primitive object={champi.racine} /></group>
      <group position={[1.9, 0.1, 0]}><group ref={g} scale={13.5}><group position={[0.01, -1.175, -0.025]}><primitive object={foie.racine} /></group></group></group>
      <group ref={grains}><Grains trajets={TOXINE} couleur="#E58A1F" r={0.05} n={26} vitesse={0.16} /></group>
      <Nom p={[-1.75, 2.45, 0]}>chapeau verdâtre</Nom>
      <Nom p={[-2.85, 1.2, 0.6]}>lames blanches</Nom>
      <Nom p={[-0.95, 0.75, 0.5]}>anneau</Nom>
      <Nom p={[-0.95, -0.85, 0.5]}>volve</Nom>
      {s < 2.6 ? <Nom p={[2, -1.55, 0]}>foie</Nom> : <Nom p={[2, -1.55, 0]}>foie nécrosé</Nom>}
      {s >= 0.4 && s < 3.4 && <Nom p={[0.35, 2.15, 1]}>α-amanitine</Nom>}
    </>
  )
}

/** Du sang porte, au bord, vers la veine centrale : par six rayons du lobule. */
const RAYONS: P3[][] = Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2 + 0.26; return [4.1, 2.8, 1.6, 0.6].map((r, i) => [r * Math.cos(a + i * 0.04), 0.62, r * Math.sin(a + i * 0.04)] as P3) })
function LobuleAmanite({ v, s }: Props) {
  const { racine, pieces } = usePieces('fonctions/lobule')
  const base = useMemo(() => Object.fromEntries(Object.keys(pieces).map((n) => [n, matiere(pieces[n]).color.clone()])), [pieces])
  const mort = useMemo(() => new Color('#DCCDB4'), [])
  const grains = useRef<Group>(null)
  useFrame(() => {
    // la zone 3, autour de la veine centrale, meurt la première
    ;[3, 2, 1].forEach((z, i) => {
      const a = lisse(1.4 + i * 0.75, 2.5 + i * 0.75, v.current), m = pieces[`Zone_${z}`], n = pieces[`Noyaux_${z}`]
      matiere(m).color.copy(base[`Zone_${z}`]).lerp(mort, a); opacite(n, 1 - a)
    })
    if (grains.current) grains.current.visible = v.current > 0.4
  })
  return (
    <>
      <primitive object={racine} />
      <group ref={grains}><Grains trajets={RAYONS} couleur="#E58A1F" r={0.075} n={72} vitesse={0.12} /></group>
      <Nom p={[0, 1.5, 0]}>veine centrale</Nom>
      <Nom p={[4.3, 1.35, -2.3]}>veine porte</Nom>
      {s >= 0.5 && <Nom p={[-3.6, 1.2, 2]}>α-amanitine</Nom>}
      {s >= 2 && <Nom p={[1.6, 0.95, 1.8]}>nécrose</Nom>}
      {s < 2 && <Nom p={[2, 0.95, 2.4]}>hépatocytes</Nom>}
    </>
  )
}

/* ================================================================ aiguillage */

const FACE: P3 = [0.12, 0.12, 1]
/** L'organe malade, s'il a sa propre scène. */
export function organeMalade(k: string, p: Props) {
  switch (k) {
    case 'vaisseaux/0': return <SceneModele demi={[3.75, 1.95]} dir={[0.12, 0.3, 1]} aide="Une artère ouverte en long, avec la plaque dans sa paroi"><Artere v={p.v} s={p.s} anevrisme={false} /></SceneModele>
    case 'vaisseaux/1': return <SceneModele demi={[3.75, 3]} dir={[0.12, 0.3, 1]} aide="Une aorte ouverte en long, dont la paroi se dilate"><Artere v={p.v} s={p.s} anevrisme /></SceneModele>
    case 'poumon/0': return <SceneModele demi={[1.95, 2.0]} dir={FACE} aide="Les poumons coupés de face, avec le mucus dans les bronches"><PoumonMuco {...p} /></SceneModele>
    case 'poumon/1': return <SceneModele demi={[2.0, 2.05]} dir={FACE} aide="Les poumons coupés de face, avec les poches d’air de l’emphysème"><PoumonEmphyseme {...p} /></SceneModele>
    case 'rein/0': return <SceneModele demi={[3.1, 3.4]} dir={FACE} aide="Un rein coupé de face, qui se remplit de kystes et grossit"><Rein {...p} /></SceneModele>
    case 'carpophore/0': return <SceneModele demi={[3.7, 2.75]} dir={[0.1, 0.02, 1]} aide="L’amanite phalloïde et le foie qu’elle abîme"><AmaniteFoie {...p} /></SceneModele>
    default: return null
  }
}
/** Le tissu malade, s'il a sa propre scène. */
export function tissuMalade(k: string, p: Props) {
  switch (k) {
    case 'poumon/1': return <SceneModele demi={[2.9, 3.3]} dir={[0.45, 0.12, 1]} aide="Une grappe d’alvéoles ouverte, dont les cloisons disparaissent"><AlveolesFumeur {...p} /></SceneModele>
    case 'rein/0': return <SceneModele demi={[3.4, 3.05]} dir={[0.1, 0.16, 1]} aide="Trois tubules du rein ouverts, dont la paroi se dilate en kyste"><Tubules {...p} /></SceneModele>
    case 'carpophore/0': return <SceneModele demi={[5.8, 5.3]} dir={[0.12, 1, 0.78]} aide="Un lobule du foie, où la nécrose part de la veine centrale"><LobuleAmanite {...p} /></SceneModele>
    default: return null
  }
}
