import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Color, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, type Group } from 'three'
import { Etiquette } from '@/components/cortex/Cortex3D'
import { Grains, opacite, pseudo, SceneModele, usePieces, vers, type P3 } from '@/components/kits/outils3d'
import { horlogeMol } from './KitMolecules'

/**
 * Les tissus en 3D des pages cœur, poumon et estomac : le myocarde (battement,
 * arythmie, infarctus), la grappe d'alvéoles, la paroi de l'estomac. Modèles :
 * outils/blender/tissus_vivants.py. Le temps vient de horlogeMol quand la page
 * a un récit ; les pathologies suivent l'horloge de la scène.
 */

const MYO = 'fonctions/myocarde', ALV = 'fonctions/alveoles', EST = 'fonctions/estomac_paroi'
useGLTF.preload(`/models/${MYO}.glb`)
const teinte = (m: Mesh) => m.material as MeshStandardMaterial
const Nom = ({ p, on = false, children }: { p: P3; on?: boolean; children: string }) => <Etiquette position={p} fort={on} couleur={on ? '#B8431F' : '#151A1A'}>{children}</Etiquette>

/* ============================================================ le myocarde */

/** L'état d'une cellule : excitée (0 → 1), sans sang, morte, remplacée par une cicatrice, visitée par un macrophage. */
export interface EtatCellule { on?: number; pale?: boolean; morte?: boolean; cicatrice?: boolean; macrophage?: boolean }
const REPOS = new Color('#D98C79'), EXCITEE = new Color('#FF7A3E'), PALE = new Color('#EDAFA3'), MORTE = new Color('#CDC5B9')
const PX = 2.13, PY = 0.88

/** Un bloc de muscle : des cardiomyocytes bout à bout, deux couches en quinconce. `etat(c, l)` est relu à chaque image (l = 0 en bas). */
function Muscle({ colonnes, lignes, etat }: { colonnes: number; lignes: number; etat: (c: number, l: number, t: number) => EtatCellule }) {
  const { pieces } = usePieces(MYO)
  const lire = useRef(etat); lire.current = etat
  const cases = useMemo(() => {
    const l: { c: number; l: number; x: number; y: number; z: number }[] = []
    for (let z = 0; z < 2; z++) for (let r = 0; r < lignes; r++) for (let c = 0; c < colonnes; c++) {
      l.push({ c, l: r, x: (c - (colonnes - 1) / 2) * PX + (r % 2 ? 0.45 : -0.45) + (z ? 0.8 : 0), y: (r - (lignes - 1) / 2) * PY + (z ? 0.3 : 0), z: z ? -0.72 : 0 })
    }
    return l
  }, [colonnes, lignes])
  const devant = colonnes * lignes
  const ponts = useMemo(() => cases.slice(0, devant).filter((k) => k.l < lignes - 1 && pseudo(k.c * 7 + k.l * 13) > 0.62), [cases, devant, lignes])
  const cel = useRef<InstancedMesh>(null), noy = useRef<InstancedMesh>(null), dis = useRef<InstancedMesh>(null), pon = useRef<InstancedMesh>(null), col = useRef<InstancedMesh>(null), mac = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), []), k = useMemo(() => new Color(), [])
  const vif = useRef(new Float32Array(cases.length)), mort = useRef(new Float32Array(cases.length))
  // les couleurs d'instance doivent exister avant la première image, sinon la matière est compilée sans elles
  useLayoutEffect(() => { for (const m of [cel.current, pon.current]) if (m) { for (let i = 0; i < m.count; i++) m.setColorAt(i, REPOS); m.instanceColor!.needsUpdate = true } }, [cases, ponts])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, d = Math.min(dt, 0.1)
    if (!cel.current || !noy.current || !dis.current || !pon.current || !col.current || !mac.current) return
    const pose = (m: InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => { o.rotation.set(0, 0, 0); o.position.set(x, y, z); o.scale.set(Math.max(1e-4, sx), Math.max(1e-4, sy), Math.max(1e-4, sz)); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
    cases.forEach((q, i) => {
      const e = lire.current(q.c, q.l, t)
      const a = vif.current[i] = vers(vif.current[i], e.morte ? 0 : e.on ?? 0, d, 12), b = mort.current[i] = vers(mort.current[i], e.morte ? 1 : 0, d, 4)
      const c = e.cicatrice ? 0 : 1
      k.copy(e.pale ? PALE : REPOS).lerp(EXCITEE, a).lerp(MORTE, b); if (q.z < 0) k.multiplyScalar(0.8)
      cel.current!.setColorAt(i, k)
      pose(cel.current!, i, q.x, q.y, q.z, c * (1 - 0.06 * a), c * (1 + 0.05 * a - 0.12 * b), c * (1 + 0.05 * a))
      pose(noy.current!, i, q.x + 0.1, q.y, q.z + 0.33, c * (1 - b) * 1)
      pose(dis.current!, i, q.x + PX / 2, q.y, q.z, q.c < colonnes - 1 ? c * (1 - 0.6 * b) : 0)
      pose(col.current!, i, q.x, q.y, q.z, e.cicatrice ? 1 : 0)
      pose(mac.current!, i, q.x + 0.62, q.y + 0.2, q.z + 0.42, e.macrophage && !q.z ? 1 : 0)
    })
    // rien à dessiner tant qu'il n'y a ni cicatrice ni macrophage
    const etats = cases.slice(0, devant).map((q) => lire.current(q.c, q.l, t))
    col.current.visible = etats.some((e) => e.cicatrice); mac.current.visible = etats.some((e) => e.macrophage)
    ponts.forEach((q, i) => {
      const n = q.l * colonnes + q.c, e = lire.current(q.c, q.l, t), f = lire.current(q.c, q.l + 1, t)
      k.copy(e.pale ? PALE : REPOS).lerp(EXCITEE, vif.current[n]).lerp(MORTE, mort.current[n]); pon.current!.setColorAt(i, k)
      pose(pon.current!, i, q.x + 0.45, q.y + PY / 2, 0.02, e.cicatrice || f.cicatrice || e.morte !== f.morte ? 0 : 0.92)
    })
    for (const m of [cel.current, noy.current, dis.current, pon.current, col.current, mac.current]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }
  })
  const im = (r: React.RefObject<InstancedMesh | null>, nom: string, n: number) => <instancedMesh ref={r} args={[pieces[nom].geometry, pieces[nom].material, n]} frustumCulled={false} />
  return <group>{im(cel, 'Cellule', cases.length)}{im(noy, 'Noyau', cases.length)}{im(dis, 'Disque', cases.length)}{im(pon, 'Pont', Math.max(1, ponts.length))}{im(col, 'Collagene', cases.length)}{im(mac, 'Macrophage', cases.length)}</group>
}

/** Le disque intercalaire, agrandi : deux cellules ouvertes et leurs jonctions. */
const Jonction = memo(function Jonction({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces(MYO)
  const g = useMemo(() => {
    const t: Mesh[] = []
    for (const n of ['Bout_gauche', 'Bout_droit', 'Myofibrilles_gauche', 'Myofibrilles_droit']) t.push(pieces[n])
    void racine
    return t
  }, [racine, pieces])
  const ys = [-0.5, -0.17, 0.17, 0.5]
  const xs = [-0.03, 0.02, -0.02, 0.05]
  const trajets = ys.map((y, i) => [[-1.3, y * 0.75, 0.05], [-0.5, y, 0.05], [xs[i], y, 0.02], [0.5, y, 0.05], [1.4, y * 0.75, 0.05]] as P3[])
  useFrame((_, dt) => {
    const front = etape === 4 ? horlogeMol.p * 1.15 : -1
    for (const [m, s] of [[g[0], 0.4], [g[1], 0.62]] as [Mesh, number][]) {
      const m0 = teinte(m); const c = (m.userData.v = vers(m.userData.v ?? 0, front > s ? 1 : 0, dt, 6)); m0.color.copy(REPOS).lerp(EXCITEE, c)
    }
  })
  return (
    <group>
      {g.map((m) => <primitive key={m.name} object={m} />)}
      {ys.map((y, i) => <mesh key={y} geometry={pieces.Connexon.geometry} material={pieces.Connexon.material} position={[xs[i] + 0.02, y, 0]} scale={0.95} />)}
      <Grains page trajets={trajets} couleur="#F2C230" r={0.055} n={26} vitesse={0.55} part={etape === 4 ? 1 : 0} />
    </group>
  )
})

const COLS = 7
const MuscleQuiBat = memo(function MuscleQuiBat({ etape }: { etape: number }) {
  // l'onde passe de cellule en cellule, puis les cellules se relâchent dans le même ordre
  const etat = (c: number, _l: number): EtatCellule => {
    const p = horlogeMol.p, f = (c + 0.5) / COLS
    const front = etape === 4 ? p * 1.15 : etape === 5 ? 1.2 : -1, repol = etape === 5 ? p : 0
    return { on: front >= f && repol < f ? 1 : 0 }
  }
  return (
    <>
      <group position={[-0.35, 1.9, 0]}><Muscle colonnes={COLS} lignes={4} etat={etat} /></group>
      <group position={[0, -2.25, 0.4]} scale={1.5}><Jonction etape={etape} /></group>
      <Nom p={[-5.6, 4.1, 0]}>cardiomyocytes</Nom>
      <Nom p={[0, -0.45, 1]} on={etape === 4}>disque intercalaire, agrandi</Nom>
      <Nom p={[0, -4.0, 1]} on={etape === 4}>jonctions (Cx43) : les ions passent</Nom>
    </>
  )
})
export function MyocardeBattement({ etape }: { etape: number }) {
  return <SceneModele demi={[9.7, 4.4]} dir={[0.12, 0.16, 1]} aide="Des cardiomyocytes reliés par les disques intercalaires : l’onde passe de cellule en cellule."><MuscleQuiBat etape={etape} /></SceneModele>
}

/** Le tissu de l'arythmie : l'onde traverse, tourne autour de la cicatrice, ou éclate. */
export function MyocardeArythmie({ cicatrice, tv, fv }: { cicatrice: boolean; tv: boolean; fv: boolean }) {
  const C = 7, L = 7, cc = 3, cl = 3
  const boule = useRef<Mesh>(null)
  const etat = (c: number, l: number, t: number): EtatCellule => {
    if (cicatrice && Math.abs(c - cc) < 1.1 && Math.abs(l - cl) < 1.6 && !(Math.abs(c - cc) > 0.5 && Math.abs(l - cl) > 0.5)) return { cicatrice: true }
    if (fv) return { on: Math.sin(t * 7 + c * 1.7 + l * 2.3) * Math.cos(t * 4 + l * 1.1 - c) > 0.25 ? 1 : 0 }
    const u = (t % (tv ? 0.95 : 1.7)) / (tv ? 0.95 : 1.7)
    if (tv) { const d = Math.abs((((Math.atan2((l - cl) * PY, (c - cc) * PX) / (2 * Math.PI) - u) % 1) + 1.5) % 1 - 0.5); return { on: d < 0.12 ? 1 : 0 } }
    return { on: Math.abs(c / C - u * 1.6) < 0.12 ? 1 : 0 }
  }
  return (
    <SceneModele demi={[9.4, 3.8]} dir={[0.12, 0.14, 1]} aide={fv ? 'Le muscle en fibrillation : des petites ondes sans ordre.' : tv ? 'Réentrée : l’onde tourne autour de la cicatrice.' : 'Une onde ordonnée traverse le muscle.'}>
      <Muscle colonnes={C} lignes={L} etat={etat} />
      {tv && <Reentree boule={boule} />}
      {cicatrice && <Nom p={[0, 0, 1.2]}>cicatrice</Nom>}
    </SceneModele>
  )
}
/** Le trajet de la réentrée : un anneau, et l'onde qui le parcourt. */
function Reentree({ boule }: { boule: React.RefObject<Mesh | null> }) {
  useFrame(({ clock }) => { const a = ((clock.elapsedTime % 0.95) / 0.95) * 2 * Math.PI; boule.current?.position.set(4.3 * Math.cos(a), 2.25 * Math.sin(a), 0.75) })
  return (
    <group>
      <mesh scale={[4.3, 2.25, 1]} position={[0, 0, 0.7]}><torusGeometry args={[1, 0.018, 8, 90]} /><meshStandardMaterial color="#B8431F" /></mesh>
      <mesh ref={boule}><sphereGeometry args={[0.24, 20, 14]} /><meshStandardMaterial color="#FFE9C2" emissive="#FF8A3C" emissiveIntensity={0.9} /></mesh>
    </group>
  )
}

/** La paroi du ventricule pendant l'infarctus : la mort monte de l'endocarde (en bas) vers l'épicarde (en haut). */
export function MyocardeInfarctus({ morte, ischemie, cicatrice, inflammation }: { morte: number; ischemie: number; cicatrice: number; inflammation: number }) {
  const C = 5, L = 8
  const etat = (c: number, l: number): EtatCellule => {
    // le centre de la zone à risque ; les bords sont nourris par des collatérales
    const zone = c > 0 && c < C - 1
    const mort = zone && morte > ((l + 0.5) / L) * 0.95
    return { morte: mort, pale: zone && !mort && ischemie > 0, cicatrice: mort && cicatrice > 0.5, macrophage: mort && cicatrice <= 0.5 && inflammation > 0.3 && (c + l) % 2 === 0 }
  }
  return (
    <SceneModele demi={[6.6, 4.3]} dir={[0.14, 0.12, 1]} aide="La paroi du ventricule : les cardiomyocytes meurent d’abord près de l’endocarde, puis le front avance vers l’épicarde ; une cicatrice remplace le muscle mort.">
      <Muscle colonnes={C} lignes={L} etat={etat} />
    </SceneModele>
  )
}

/* ============================================================ la grappe d'alvéoles */

const Alveoles = memo(function Alveoles({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces(ALV)
  const sac = useRef<Group>(null)
  const [bleu, rouge] = useMemo(() => [new Color('#7E2F4E'), new Color('#C62A22')], [])
  useFrame((_, dt) => {
    const p = horlogeMol.p, k = etape === 0 ? p : etape === 4 ? 1 - p : 1
    // les alvéoles se gonflent un peu, la bronchiole reste en place
    if (sac.current) sac.current.scale.setScalar(0.95 + 0.06 * k)
    const r = pieces.Capillaires_rouges, charge = etape >= 2 ? 1 : etape === 1 ? p : 0
    const c = (r.userData.v = vers(r.userData.v ?? 0, charge, dt, 3)); teinte(r).color.copy(bleu).lerp(rouge, c); teinte(pieces.Veine).color.copy(teinte(r).color)
  })
  const entre: P3[][] = [[[0, 3.6, 0], [0, 1.6, 0], [0, 0.4, 0.05], [0.9, -0.3, 0.2]], [[0.08, 3.6, 0.05], [0, 1.4, 0], [0.05, -0.3, 0.1], [0.45, -1.5, 0.3]], [[-0.08, 3.6, 0], [0, 1.2, 0], [0, -0.8, 0.1], [-0.3, -1.2, 0.2]]]
  const sort = entre.map((t) => [...t].reverse())
  return (
    <group position={[0, -0.25, 0]}>
      <group ref={sac}><primitive object={racine} /></group>
      <Grains page trajets={entre} couleur="#5AA7E8" r={0.075} n={30} vitesse={0.5} part={etape <= 2 ? (etape === 0 ? 1 : 0.5) : 0} />
      <Grains page trajets={sort} couleur="#7C858C" r={0.075} n={30} vitesse={0.5} part={etape >= 3 ? (etape === 4 ? 1 : 0.5) : 0} />
      <Nom p={[1.05, -2.75, 1.2]} on={etape === 1 || etape === 2}>alvéole ouverte</Nom>
    </group>
  )
})
export const GrappeAlveoles = memo(function GrappeAlveoles({ etape }: { etape: number }) {
  return <SceneModele demi={[2.75, 3.75]} dir={[0.2, 0.12, 1]} aide="Une grappe d’alvéoles au bout d’une bronchiole, entourée de capillaires ; un quartier est ouvert."><Alveoles etape={etape} /></SceneModele>
})

/* ============================================================ la paroi de l'estomac */

const Couches = memo(function Couches({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces(EST)
  useFrame(() => {
    // l'onde de contraction : le muscle circulaire serre, les deux autres raccourcissent un peu
    const s = etape >= 2 ? 0.5 + 0.5 * Math.sin(horlogeMol.t * 2.1) : 0
    pieces.Circulaire.scale.set(1 - 0.05 * s, 1, 1); pieces.Oblique.scale.set(1 - 0.03 * s, 1, 1); pieces.Longitudinal.scale.set(1 - 0.03 * s, 1, 1)
    for (const [m, k] of [[pieces.Circulaire, 0.4], [pieces.Oblique, 0.18], [pieces.Longitudinal, 0.18]] as [Mesh, number][]) { const t = teinte(m); t.emissive.set('#D4542A'); t.emissiveIntensity = k * s }
    const g = teinte(pieces.Muqueuse); g.emissive.set('#E3B53E'); g.emissiveIntensity = etape === 1 ? 0.12 + 0.08 * Math.sin(horlogeMol.t * 3) : 0
    opacite(pieces.Muqueuse, 1)
  })
  const secretion = useMemo(() => [-2.32, -1.48, -0.64, 0.2, 1.04, 1.88].map((x) => [[x, 0.1, -0.12], [x, 0.6, -0.1], [x, 1.1, -0.1], [x + 0.15, 1.65, 0]] as P3[]), [])
  return (
    <group position={[-1.1, 0.45, 0]}>
      <primitive object={racine} />
      <Grains page trajets={secretion} couleur="#E3B53E" r={0.05} n={40} vitesse={0.35} part={etape === 1 ? 1 : 0} />
      <Nom p={[-1.9, 1.6, 0]} on={etape === 1}>muqueuse et glandes</Nom>
      <Nom p={[4.3, -0.2, 0.2]}>sous-muqueuse</Nom>
      <Nom p={[4.05, -0.72, 0.8]} on={etape >= 2}>muscle oblique</Nom>
      <Nom p={[4.0, -1.25, 1.3]} on={etape >= 2}>circulaire</Nom>
      <Nom p={[4.05, -1.85, 1.8]} on={etape >= 2}>longitudinal</Nom>
    </group>
  )
})
export const ParoiEstomac = memo(function ParoiEstomac({ etape }: { etape: number }) {
  return <SceneModele demi={[5.3, 2.75]} dir={[0.12, 0.42, 1]} aide="La paroi de l’estomac en bloc : muqueuse et glandes, sous-muqueuse, puis trois couches de muscle, oblique, circulaire et longitudinale."><Couches etape={etape} /></SceneModele>
})
