import { memo, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, type Group, type Mesh, type MeshStandardMaterial, type Object3D } from 'three'
import { Etiquette } from '@/components/cortex/Cortex3D'
import { TubePousse, horlogeMol } from '@/components/fonction/KitMolecules'
import { Fleche, Maillon } from '@/components/fonction/Reperage'
import { Grains, SceneModele, V, borne, opacite, usePieces, vers, type P3 } from '@/components/kits/outils3d'
import { SceneMycelium } from '@/components/repro/PlanchesMicrobes'
import { SceneDoubleFecondationPistil } from '@/components/repro/PlanchesVegetales'

/**
 * Plantes et champignons, en 3D : la racine, la mycorhize, les multiplications
 * sans fleur, la double fécondation et l'hyphe. Modèles :
 * outils/blender/plantes_champignons.py. Le temps vient de horlogeMol.
 * Les pages « double fécondation » et « hyphe » réunissent l'ancienne page
 * Fonction et l'ancienne planche (V3, F3) : la vue d'ensemble à gauche, le gros plan à droite.
 */

const matDe = (m?: Mesh) => m?.material as MeshStandardMaterial | undefined
const luire = (m: Mesh | undefined, c: string, k: number) => { const t = matDe(m); if (t) { t.emissive.set(c); t.emissiveIntensity = k } }
const bat = (v = 5) => 0.5 + 0.5 * Math.sin(horlogeMol.t * v)
const Nom = ({ p, on = false, children }: { p: P3; on?: boolean; children: string }) => <Etiquette position={p} fort={on} couleur={on ? '#B8431F' : '#151A1A'}>{children}</Etiquette>
const Panneau = ({ children, haut = '' }: { children: ReactNode; haut?: string }) => <div className={`relative h-full w-full ${haut}`}>{children}</div>
function Legende({ items, note }: { items: [string, string][]; note?: string }) {
  return (
    <div className="pointer-events-none absolute bottom-2 left-2 flex max-w-[250px] flex-col gap-[3px] rounded-[3px] border border-hairline bg-[rgba(251,250,247,0.92)] px-2.5 py-2 text-[11.5px] text-ink">
      {items.map(([c, l]) => <div key={l} className="flex items-center gap-2"><span className="inline-block h-[9px] w-[9px] flex-none rounded-full" style={{ background: c }} /><span>{l}</span></div>)}
      {note && <div className="mt-1 border-t border-hairline pt-1 leading-snug text-ink-soft">{note}</div>}
    </div>
  )
}

// ------------------------------------------------------------------ la racine

/** La coupe est en escalier : plus on va vers le centre, plus la couche avance. */
const zR = (r: number) => (r > 3 ? -1.12 : r > 2.7 ? -0.85 : r > 2.2 ? -0.5 : r > 1.8 ? -0.28 : r > 1.48 ? -0.05 : r > 1.1 ? 0.24 : r > 0.9 ? 0.45 : 0.8)
const rayon = (deg: number, rs: number[]): P3[] => rs.map((r) => { const a = (deg * Math.PI) / 180; return [r * Math.cos(a), r * Math.sin(a), zR(r)] })
// 20 cellules d'endoderme : une paroi tous les 18°, décalée de 9°
const PAROIS = [9, 63, 117, 153, 189, 243, 297, 333], CELLULES_E = [0, 54, 108, 162, 198, 252, 306, 342]

const Racine = memo(function Racine({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces('fonctions/racine')
  const goutte = useRef<Mesh>(null)
  const trajet = useMemo(() => [
    [5.6, 4.6, 3.1], [3.1, 2.7, 2.2, 1.6], [1.6, 1.52, 1.5, 1.56], [1.56, 1.32, 1.02], [1.02, 0.7, 0.3],
  ].map((rs, i) => new CatmullRomCurve3([...rayon(i === 1 ? 4 : 2, rs), ...(i === 4 ? [[0.1, 0.03, 1.3], [0.05, 0.02, 3.4]] as P3[] : [])].map((q) => V(...q)))), [])
  useFrame(() => {
    const { p } = horlogeMol
    if (goutte.current) trajet[etape].getPointAt(borne(p), goutte.current.position)
    luire(pieces.Poils, '#4F9BE8', etape === 0 ? 0.12 + 0.12 * bat(3) : 0)
    luire(pieces.Caspary, '#FF4A1A', etape === 2 ? 0.4 + 0.5 * bat(5) : etape === 3 ? 0.2 : 0)
    luire(pieces.Endoderme, '#FFB040', etape === 3 ? 0.15 + 0.15 * bat(4) : 0)
    luire(pieces.Xyleme, '#4F9BFF', etape === 4 ? 0.25 + 0.25 * bat(5) : 0)
  })
  const [poils, cortex, bute, passe, monte, rejete] = useMemo(() => {
    const tour = Array.from({ length: 24 }, (_, i) => i * 15)
    return [
      tour.map((a) => rayon(a, [4.9, 4.2, 3.5, 3.0])), tour.map((a) => rayon(a + 5, [3.0, 2.72, 2.3, 1.87, 1.52])),
      PAROIS.map((a) => rayon(a, [2.2, 1.85, 1.5, 1.42, 1.5, 1.62])), CELLULES_E.map((a) => rayon(a, [1.9, 1.52, 1.3, 1.12, 0.95])),
      Array.from({ length: 12 }, (_, i): P3[] => { const a = (i * 30 * Math.PI) / 180, k = (Math.round(i / 3) * Math.PI) / 2, d = (i % 3) * 0.36; return [[1.0 * Math.cos(a), 1.0 * Math.sin(a), 0.45], [d * Math.cos(k), d * Math.sin(k), 0.85], [d * Math.cos(k), d * Math.sin(k), 1.9], [d * Math.cos(k), d * Math.sin(k), 3.1]] }),
      PAROIS.map((a) => rayon(a + 9, [2.0, 1.58, 1.5, 1.75, 2.0])),
    ]
  }, [])
  return (
    <group position={[-0.3, 0.1, 1.6]}>
      <primitive object={racine} />
      <Grains page trajets={poils} couleur="#4F9BE8" r={0.075} n={72} vitesse={0.35} part={etape === 0 ? 1 : 0.45} />
      <Grains page trajets={cortex} couleur="#4F9BE8" r={0.065} n={72} vitesse={0.35} part={etape === 1 ? 1 : etape > 1 ? 0.4 : 0} />
      <Grains page trajets={cortex} couleur="#E8923A" r={0.05} n={36} vitesse={0.3} part={etape >= 1 ? 0.7 : 0} />
      <Grains page trajets={bute} couleur="#4F9BE8" r={0.065} n={32} vitesse={0.45} part={etape === 2 ? 1 : 0} />
      <Grains page trajets={passe} couleur="#4F9BE8" r={0.065} n={32} vitesse={0.4} part={etape === 3 ? 1 : etape === 4 ? 0.6 : 0} />
      <Grains page trajets={rejete} couleur="#8A3FA0" r={0.07} n={16} vitesse={0.4} part={etape === 3 ? 1 : 0} />
      <Grains page trajets={monte} couleur="#4F9BE8" r={0.075} n={48} vitesse={0.4} part={etape === 4 ? 1 : 0} />
      <mesh ref={goutte}><sphereGeometry args={[0.17, 24, 18]} /><meshPhysicalMaterial color="#2F7FE0" emissive="#2F7FE0" emissiveIntensity={0.35} roughness={0.1} clearcoat={1} /></mesh>
      <Nom p={[5.3, 0.75, -1]} on={etape === 0}>poil absorbant</Nom><Nom p={[-3.7, 2.6, -0.8]}>épiderme</Nom>
      <Nom p={[-2.35, -2.35, -0.2]} on={etape === 1}>cortex</Nom><Nom p={[2.3, 2.0, 0.5]} on={etape === 2 || etape === 3}>l’endoderme</Nom>
      {(etape === 2 || etape === 3) && <Nom p={[-2.3, 1.15, 0.6]} on>bande de Caspary</Nom>}
      <Nom p={[-1.6, -1.0, 0.7]}>péricycle</Nom><Nom p={[0.75, -1.05, 1.0]} on={etape === 4}>xylème</Nom><Nom p={[1.5, 0.75, 0.9]}>phloème</Nom>
      {etape === 4 && <Nom p={[-0.9, 0.55, 2.4]} on>vers la tige</Nom>}
    </group>
  )
})
export function RacineCoupe({ etape }: { etape: number }) {
  const note = ['la surface est multipliée par les poils', 'entre les cellules, ou à travers elles', 'la bande bouche l’espace entre les cellules', 'il faut traverser une cellule vivante : elle trie', 'l’eau quitte la coupe et monte'][etape]
  return (
    <Panneau haut="max-[1023px]:h-[560px]">
      <SceneModele demi={[6.0, 4.5]} dir={[0.38, 0.28, 1]} aide={`Racine coupée en escalier, étape ${etape + 1} sur 5 : l’eau entre par les poils absorbants et doit traverser l’endoderme.`}><Racine etape={etape} /></SceneModele>
      <Legende items={[['#2F7FE0', 'eau'], ['#E8923A', 'sels minéraux'], ['#8A3FA0', 'refusé à l’entrée'], ['#C8431F', 'bande de Caspary']]} note={note} />
    </Panneau>
  )
}

// ------------------------------------------------------------------ la mycorhize

const HYPHE: P3[] = [[-7.6, -2.5, 0], [-5.4, -1.7, 0.35], [-3.2, -0.5, 0.42], [-1.6, 0, 0.46], [0.4, 0, 0.46]]
const VERS_A: P3[] = [[1.15, 0.05, 0.46], [1.15, 0.7, 0.15], [1.05, 1.5, 0.3]], VERS_B: P3[] = [[2.5, 0, 0.46], [3.95, -0.05, 0.46], [3.95, -0.7, 0.15], [4.05, -1.5, 0.3]]
const Mycorhize = memo(function Mycorhize({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces('fonctions/mycorhize')
  const g = useRef(0)
  useFrame((_, dt) => {
    const { p } = horlogeMol
    g.current = etape === 0 ? 0.08 : etape === 1 ? 0.08 + 0.92 * borne(p * 1.3) : vers(g.current, 1, dt, 4)
    // l'arbuscule pousse depuis le point d'entrée, sur l'hyphe
    ;([['Arbuscule_A', 1.15], ['Arbuscule_B', 3.95]] as const).forEach(([n, x]) => { const m = pieces[n]; if (m) { m.scale.setScalar(g.current); m.position.set(x * (1 - g.current), 0, 0.3 * (1 - g.current)); luire(m, '#FF8A1A', etape === 1 ? 0.25 : etape >= 2 ? 0.1 * bat(4) : 0) } })
    luire(pieces.Hyphes, '#FFC04A', etape === 0 ? 0.15 + 0.2 * bat(3) : 0)
  })
  const [azote, carbone] = useMemo(() => {
    const sources: P3[] = [[-7.9, -0.6, 0.2], [-5.8, 0.6, 0.2], [-3.9, 1.6, 0.1], [-4.7, -3.1, 0.2], [-7.6, -2.5, 0.1]]
    const entre: P3[][] = [HYPHE.slice(1), HYPHE.slice(1), HYPHE.slice(2), HYPHE.slice(2), HYPHE.slice(1)]
    const aller = sources.flatMap((s, i) => [VERS_A, VERS_B].map((q): P3[] => [s, ...entre[i], ...q]))
    return [aller, aller.map((q) => [...q].reverse())]
  }, [])
  const debit = etape === 4 ? 0.35 : 1
  return (
    <group position={[1.1, 0.3, 0]}>
      <primitive object={racine} />
      <Grains page trajets={azote} couleur="#2F7FE0" r={0.1} n={60} vitesse={0.16} part={etape >= 2 ? debit : 0} />
      <Grains page trajets={carbone} couleur="#D4542A" r={0.1} n={60} vitesse={0.16} part={etape >= 3 ? debit : 0} />
      <Nom p={[-7.2, 2.95, 0]}>le sol</Nom><Nom p={[-5.6, -3.9, 0.3]} on={etape === 0}>hyphes : plus loin que la racine</Nom><Nom p={[-7.0, 2.2, 0.3]}>spore</Nom>
      <Nom p={[-1.05, 3.3, 0.2]}>épiderme</Nom><Nom p={[2.6, 3.25, 0.2]}>cortex de la racine</Nom>
      <Nom p={[1.2, 2.55, 0.5]} on={etape === 1}>arbuscule</Nom><Nom p={[4.9, 0.45, 0.6]}>hyphe entre les cellules</Nom><Nom p={[6.1, -3.2, 0.2]}>l’endoderme</Nom>
      {etape === 4 && <Nom p={[2.6, -3.35, 0.5]} on>la plante règle le débit selon ses besoins</Nom>}
    </group>
  )
})
export function MarcheDesRacines({ etape }: { etape: number }) {
  return (
    <Panneau haut="max-[1023px]:h-[470px]">
      <SceneModele demi={[8.7, 4.3]} dir={[0.12, 0.16, 1]} aide={`Mycorhize à arbuscules, étape ${etape + 1} sur 5 : le champignon livre phosphore et azote, la plante paie en carbone.`}><Mycorhize etape={etape} /></SceneModele>
      <Legende items={[['#2F7FE0', 'phosphore, azote → plante'], ['#D4542A', 'carbone de la photosynthèse → champignon'], ['#D6A24A', 'le champignon']]} />
    </Panneau>
  )
}

// ------------------------------------------------------------------ se reproduire sans fleur

const MODES: { k: string; titre: string; dy: number }[] = [{ k: 'S', titre: 'Stolon · fraisier', dy: 0.35 }, { k: 'T', titre: 'Tubercule · pomme de terre', dy: -0.25 }, { k: 'B', titre: 'Bouture', dy: -0.45 }, { k: 'A', titre: 'Apomixie · pissenlit', dy: 0.45 }]
const YEUX: P3[] = [[-0.75, -0.86, 0.4], [0, -0.62, 0.4], [0.7, -0.82, 0.4]]
const SansFleur = memo(function SansFleur({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces('fonctions/asexuee')
  const lots = useMemo(() => MODES.map(({ k }) => racine.children.filter((o) => o.name.startsWith(k + '_'))), [racine])
  const groupes = useRef<(Group | null)[]>([])
  const n = (nom: string): Object3D | undefined => lots.flat().find((o) => o.name === nom)
  const total = useRef(0)
  useEffect(() => { if (pieces.B_verre) opacite(pieces.B_verre, 0.28); if (pieces.B_eau) opacite(pieces.B_eau, 0.45); total.current = pieces.S_stolon?.geometry.index?.count ?? 0 }, [pieces])
  useFrame((_, dt) => {
    const { p, t } = horlogeMol, q = (k: number) => (k === etape ? borne(p * 1.15) : k < etape ? 1 : 0.35)
    MODES.forEach(({ dy }, k) => {
      const g = groupes.current[k]; if (!g) return
      const actif = k === etape, rang = [0, 1, 2, 3].filter((i) => i !== etape).indexOf(k)
      const s = vers(g.scale.x, actif ? 1.12 : 0.4, dt, 5)
      g.scale.setScalar(s); g.position.set(vers(g.position.x, actif ? -1.7 : 5.6, dt, 5), vers(g.position.y, actif ? -0.1 + dy : 2.75 - rang * 2.75 + dy * 0.3, dt, 5), 0)
    })
    const s = q(0), st = pieces.S_stolon
    if (st) st.geometry.setDrawRange(0, Math.floor((total.current * borne(s * 1.6)) / 6) * 6)
    const pousse = (o: Object3D | undefined, e: number, pos: P3) => { if (o) { o.scale.setScalar(Math.max(0.001, e)); o.position.set(...pos); o.visible = e > 0.01 } }
    const f = borne((s - 0.55) / 0.45); pousse(n('S_fille'), f, [2.1, 0.06, 0.15]); pousse(n('S_racines'), f, [2.1, 0.0, 0.42])
    YEUX.forEach((y, i) => pousse(n(`T_pousse_${i}`), borne(q(1) * 1.25 - i * 0.12), y))
    pousse(n('B_racines'), q(2), [0.05, -0.95, 0])
    const a = q(3), e = borne((a - 0.3) / 0.7)
    pousse(n('A_oosphere'), a < 0.45 ? 1 : 0, [0.85, -1.1, -0.1]); pousse(n('A_embryon'), a < 0.45 ? 0 : 0.6 + 0.85 * e, [0.85, -0.6, -0.12]); pousse(n('A_pollen'), 0.85 + 0.05 * Math.sin(t * 3), [2.75, 1.35, 0.4])
  })
  return (
    <group>
      {MODES.map(({ k, titre }, i) => (
        <group key={k} ref={(g) => { groupes.current[i] = g }} position={[i === 0 ? -1.7 : 5.6, 0, 0]} scale={0.4}>
          {lots[i].map((o) => <primitive key={o.name} object={o} />)}
          <Nom p={[k === 'A' ? -0.4 : 0, k === 'S' ? 2.35 : k === 'T' ? 3.0 : k === 'B' ? 3.35 : 2.7, 0]} on={i === etape}>{titre}</Nom>
        </group>
      ))}
      {etape === 0 && <><Nom p={[-4.6, 2.15, 0.5]}>plante mère</Nom><Nom p={[-1.5, 1.15, 0.6]}>stolon</Nom><Nom p={[1.0, 1.75, 0.5]} on>plante fille</Nom></>}
      {etape === 1 && <><Nom p={[-4.1, 1.2, 0.5]}>pousses</Nom><Nom p={[0.9, -1.0, 1.2]} on>« œil » : un bourgeon</Nom><Nom p={[-1.8, -2.75, 0.6]}>tubercule : une tige enterrée</Nom></>}
      {etape === 2 && <><Nom p={[-3.9, 1.2, 0]}>fragment de tige</Nom><Nom p={[0.4, -1.8, 0.6]} on>racines nouvelles</Nom></>}
      {etape === 3 && <><Nom p={[1.6, 1.15, 0.6]} on>sans pollen</Nom><Nom p={[-0.8, -2.55, 0.4]} on>embryon : un clone</Nom></>}
    </group>
  )
})
export function SansFleurPage({ etape }: { etape: number }) {
  return (
    <Panneau haut="max-[1023px]:h-[470px]">
      <SceneModele demi={[7.6, 4.75]} dir={[0.06, 0.24, 1]} aide="Quatre façons de se reproduire sans fécondation, une à la fois en grand : stolon, tubercule, bouture, apomixie."><SansFleur etape={etape} /></SceneModele>
      <div className="pointer-events-none absolute bottom-2 left-2 max-w-[330px] rounded-[3px] bg-ink px-3 py-2 text-canvas">
        <div className="text-[12.5px] font-semibold leading-snug">Aucune fécondation : les nouvelles cellules naissent par mitose.</div>
        <div className="mt-0.5 text-[11.5px] leading-snug opacity-80">La plante fille a exactement l’ADN de la mère : c’est un clone.</div>
      </div>
    </Panneau>
  )
}

// ------------------------------------------------------------------ la double fécondation

const ENTREE = [V(1.1, -5.0, 0.4), V(0.3, -4.0, 0.15), V(0, -3.2, 0.0), V(-0.15, -2.5, 0.12), V(-0.5, -1.75, 0.3)]
const Ovule = memo(function Ovule({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces('fonctions/ovule')
  const g1 = useRef<Group>(null), g2 = useRef<Group>(null)
  const tube = useMemo(() => new CatmullRomCurve3(ENTREE), [])
  const vers1 = useMemo(() => new CatmullRomCurve3([ENTREE[4], V(-0.45, -1.2, 0.5), V(0.05, -0.75, 0.45)]), []), vers2 = useMemo(() => new CatmullRomCurve3([ENTREE[4], V(-0.75, -0.9, 0.55), V(-0.5, 0, 0.5), V(0, 0.3, 0.3)]), [])
  const k = useRef(0); const syn = useMemo(() => racine.getObjectByName('Synergide_G'), [racine])
  useFrame((_, dt) => {
    const { p, t } = horlogeMol
    const f1 = etape === 3 ? borne(p * 1.4) : etape > 3 ? 1 : 0, f2 = etape === 4 ? borne(p * 1.4) : 0
    ;[g1.current, g2.current].forEach((g, i) => {
      if (!g) return
      const fini = i === 0 ? f1 >= 1 : f2 >= 1
      g.visible = etape >= 1 && !fini
      if (etape <= 2) tube.getPointAt(borne((etape === 1 ? 0.35 * p : etape === 2 ? 0.35 + 0.65 * borne(p * 1.3) : 0) - i * 0.05), g.position)
      else (i === 0 ? vers1 : vers2).getPointAt(i === 0 ? f1 : f2, g.position)
      if (i === 1 && etape === 3) g.position.set(-0.55, -1.45, 0.45)
      g.rotation.z = 0.3 * Math.sin(t * 3 + i)
    })
    if (pieces.Oosphere) { const o = pieces.Oosphere; o.position.set(0, -0.98, -0.05); o.scale.setScalar(1 + 0.12 * (f1 >= 1 ? 1 : 0)); luire(o, '#FF3A5A', etape === 3 ? 0.35 * f1 : 0); matDe(o)?.color.lerp(new Color(f1 >= 1 ? '#E0506E' : '#EE9BB0'), 0.08) }
    if (pieces.Oosphere_noyau) { pieces.Oosphere_noyau.position.set(0, -0.98, -0.02); pieces.Oosphere_noyau.scale.setScalar(1 + 0.3 * f1) }
    k.current = vers(k.current, f2 >= 1 ? 1 : 0, dt, 4)
    const n = pieces.Noyaux_polaires
    if (n) { const s = 1 - 0.45 * k.current; n.scale.set(s, 1 + 0.2 * k.current, 1 + 0.2 * k.current); n.position.y = 0.3 * (1 - (1 + 0.2 * k.current)); luire(n, '#FF5A1A', 0.6 * k.current) }
    luire(pieces.Cellule_centrale, '#FFA020', etape === 4 ? 0.1 + 0.25 * f2 : 0)
    if (syn) syn.scale.setScalar(etape >= 2 ? 0.9 - 0.12 * borne(etape - 2 + p) : 1)
  })
  const appat = useMemo(() => [0, 1, 2, 3].map((i): P3[] => [[(i % 2 ? 0.4 : -0.4), -1.9, 0.2], [0, -2.9, 0.1], [0.3 + 0.2 * i, -3.8, 0.2], [0.6 + 0.5 * i, -4.7, 0.3]]), [])
  const part = () => (etape === 0 ? 0 : etape === 1 ? 0.35 * horlogeMol.p : etape === 2 ? 0.35 + 0.65 * borne(horlogeMol.p * 1.3) : 1)
  return (
    <group position={[-0.6, 0.65, 0]}>
      <primitive object={racine} />
      <TubePousse points={ENTREE} rayon={0.17} couleur="#F2B630" part={part} />
      <Grains page trajets={appat} couleur="#4E9A4E" r={0.06} n={24} vitesse={0.4} part={etape <= 1 ? 1 : 0} />
      {[g1, g2].map((r, i) => <group key={i} ref={r}><mesh scale={[0.13, 0.19, 0.13]}><sphereGeometry args={[1, 18, 14]} /><meshStandardMaterial color="#FF8A5A" emissive="#D4542A" emissiveIntensity={0.4} /></mesh><mesh position={[0, 0, 0.09]}><sphereGeometry args={[0.07, 12, 10]} /><meshStandardMaterial color="#7A1E12" /></mesh></group>)}
      <Nom p={[1.55, 2.2, 0.4]}>antipodes</Nom><Nom p={[1.75, 0.55, 0.5]} on={etape === 4}>{etape === 4 ? 'futur albumen' : 'cellule centrale'}</Nom>
      <Nom p={[1.45, -0.75, 0.6]} on={etape === 3}>{etape === 3 ? 'zygote (2n)' : 'oosphère'}</Nom><Nom p={[1.7, -1.75, 0.5]} on={etape === 1}>{etape <= 1 ? 'synergides : elles attirent le tube' : 'synergides'}</Nom>
      <Nom p={[-1.35, -3.5, 0.3]} on={etape === 2}>micropyle</Nom><Nom p={[-2.6, 2.6, 0.3]}>téguments</Nom><Nom p={[3.6, -2.85, 0]}>vers le pistil</Nom>
      {etape >= 1 && etape <= 2 && <Nom p={[2.0, -4.6, 0.5]} on>tube pollinique</Nom>}
      {etape >= 2 && etape <= 4 && <Nom p={[-2.1, -1.5, 0.7]} on={etape === 2}>gamètes mâles</Nom>}
    </group>
  )
})
const Graine = memo(function Graine() {
  const { racine, pieces } = usePieces('fonctions/graine')
  useFrame(() => { const e = pieces.Embryon; if (e) { const s = 0.55 + 0.45 * borne(horlogeMol.p * 1.4); e.scale.setScalar(s); e.position.set(0, -0.6 * (1 - s), 0) } })
  return (
    <group>
      <primitive object={racine} />
      <Nom p={[1.75, 0.2, 0.6]} on>embryon (2n)</Nom><Nom p={[-2.3, 2.1, 0.6]} on>albumen : la réserve</Nom><Nom p={[2.7, -2.6, 0.5]}>tégument</Nom>
    </group>
  )
})
const Pistil = memo(function Pistil({ etape }: { etape: number }) {
  const v = useRef(0)
  // l'ensemble s'arrête à l'arrivée à l'ovule : la suite se passe dans le gros plan
  useFrame(() => { const { p } = horlogeMol; v.current = etape === 0 ? 0.08 * p : etape === 1 ? 0.08 + 0.52 * p : 0.6 })
  return <group position={[0.95, 0.15, 0]}><SceneDoubleFecondationPistil v={v} /></group>
})
export function DoubleFecondation({ etape }: { etape: number }) {
  return (
    <div className="flex h-full w-full gap-2 max-[1023px]:flex-col">
      <Maillon titre="1 · Le pistil, ouvert" legende="le pollen se pose en haut, l’ovule attend en bas" actif={etape <= 1} className="min-h-[380px]" style={{ flex: 0.72 }}>
        <Panneau><SceneModele demi={[1.75, 2.85]} dir={[0.2, 0.15, 1]} aide="Le pistil du lis ouvert : stigmate, style creux, ovaire et ses ovules."><Pistil etape={etape} /></SceneModele></Panneau>
      </Maillon>
      <Fleche facteur="× 20" />
      <Maillon titre={etape === 5 ? '2 · L’ovule est devenu graine' : '2 · Un ovule, ouvert'} legende={etape === 5 ? 'l’ovaire, lui, devient le fruit' : 'le sac embryonnaire : sept cellules'} actif={etape >= 2} className="min-h-[420px]" style={{ flex: 1.3 }}>
        <Panneau>{etape === 5
          ? <SceneModele key="g" demi={[4.2, 4.1]} dir={[0.15, 0.15, 1]} aide="Une graine ouverte : l’embryon au milieu de l’albumen, sous le tégument."><Graine /></SceneModele>
          : <SceneModele key="o" demi={[4.9, 4.9]} dir={[0.12, 0.12, 1]} aide={`Un ovule ouvert, étape ${etape + 1} sur 6 : le tube pollinique livre deux gamètes mâles.`}><Ovule etape={etape} /></SceneModele>}</Panneau>
      </Maillon>
    </div>
  )
}

// ------------------------------------------------------------------ l'hyphe

const Hyphe = memo(function Hyphe({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces('fonctions/hyphe')
  const pointe = useRef<Mesh>(null)
  useFrame((_, dt) => {
    const { p, t } = horlogeMol
    luire(pieces.Golgi, '#FFC04A', etape === 0 ? 0.3 + 0.4 * bat(5) : 0)
    luire(pieces.Microtubules, '#9A6AFF', etape === 1 ? 0.35 + 0.3 * bat(4) : 0); luire(pieces.Actine, '#4F9BFF', etape === 1 ? 0.5 : 0)
    luire(pieces.Spitz_macro, '#FFB020', etape === 2 ? 0.2 + 0.3 * bat(5) : 0); luire(pieces.Spitz_micro, '#FF4A1A', etape === 2 ? 0.3 + 0.3 * bat(5) : 0)
    for (const k of ['Spitz_macro', 'Spitz_micro']) { const m = pieces[k]; if (m) { const a = 0.05 * Math.sin(t * 2.2); m.rotation.x = a; m.position.y = 0.04 * Math.sin(t * 1.7) } }
    const b = pieces.Branche; if (b) { const e = etape === 4 ? borne(p * 1.2) : 0; b.visible = e > 0.02; b.scale.set(0.7 + 0.3 * e, Math.max(0.01, e), 0.7 + 0.3 * e); b.position.set(-1.0, -1.25, -0.3) }
    if (pointe.current) { const m = pointe.current.material as MeshStandardMaterial; m.opacity = vers(m.opacity, etape === 3 ? 0.35 + 0.25 * bat(5) : 0, dt, 6); pointe.current.visible = m.opacity > 0.01 }
  })
  const [roule, fusion, depart, reste] = useMemo(() => {
    const L: [number, number][] = [[0.42, 0.06], [0.14, 0.22], [-0.16, 0.2], [-0.46, 0.06]]
    return [
      L.flatMap(([y, z]) => [-7.2, -4.2, -1].map((x): P3[] => [[x, y + 0.1, z], [(x + 3) / 2, y + 0.1, z], [3.2, y * 0.7 + 0.08, z], [5.2, y * 0.2, 0.15]])),
      [-1, -0.6, -0.2, 0.2, 0.6, 1].map((a): P3[] => [[5.5, 0, 0.1], [5.95, 0.45 * Math.sin(a), 0.2], [6.35 - 0.25 * a * a, 0.95 * Math.sin(a), 0.15]]),
      ([[-3.6, -0.4], [-0.5, 0.3], [1.7, 0]] as const).flatMap(([x, y]) => [0, 1, 2].map((i): P3[] => [[x, y, -0.4], [x + 0.35 + 0.2 * i, y + 0.15, 0], [x + 1.0 + 0.3 * i, 0.15 - 0.15 * i, 0.22]])),
      [-1, 0, 1].map((a): P3[] => [[-2.5, -0.2 + 0.1 * a, 0.2], [-1.4, -0.7, 0.2], [-0.95, -1.4, 0.1], [-0.7 + 0.1 * a, -2.7, 0]]),
    ]
  }, [])
  return (
    <group position={[0.3, 0.35, 0]}>
      <primitive object={racine} />
      <Grains page trajets={depart} couleur="#E2B23A" r={0.095} n={27} vitesse={0.45} part={etape === 0 ? 1 : 0.4} />
      <Grains page trajets={roule} couleur="#E2B23A" r={0.09} n={48} vitesse={0.28} part={etape === 0 ? 0.25 : 1} />
      <Grains page trajets={roule} couleur="#D4542A" r={0.06} n={36} vitesse={0.32} part={etape === 0 ? 0.2 : 0.8} />
      <Grains page trajets={fusion} couleur="#D4542A" r={0.085} n={36} vitesse={0.6} part={etape === 3 ? 1 : 0.2} />
      <Grains page trajets={reste} couleur="#E2B23A" r={0.08} n={15} vitesse={0.4} part={etape === 4 ? 1 : 0} />
      <mesh ref={pointe} position={[5.35, 0, -0.2]} scale={[1.45, 1.35, 1.3]}><sphereGeometry args={[1, 32, 24]} /><meshStandardMaterial color="#FF7A3A" emissive="#FF5A1A" emissiveIntensity={0.6} transparent opacity={0} depthWrite={false} /></mesh>
      <Nom p={[-6.4, 2.05, 0]}>paroi de chitine</Nom><Nom p={[-4.2, -2.0, 0.3]}>septum à pore</Nom><Nom p={[0.9, -1.95, 0.3]}>noyau</Nom>
      <Nom p={[-2.6, 2.05, 0]} on={etape === 0}>Golgi : il fabrique les vésicules</Nom><Nom p={[1.9, 2.05, 0.2]} on={etape === 1}>microtubules et actine : les rails</Nom>
      <Nom p={[5.4, 1.95, 0.2]} on={etape === 2}>Spitzenkörper</Nom>
      {etape === 3 && <Nom p={[5.9, -1.95, 0.3]} on>la paroi s’étend ici</Nom>}
      {etape === 4 && <Nom p={[0.9, -3.1, 0.3]} on>une branche</Nom>}
    </group>
  )
})
const Reseau = memo(function Reseau({ etape }: { etape: number }) {
  const v = useRef(0)
  useFrame(() => { v.current = Math.min(4, ((etape + horlogeMol.p) / 5) * 4.4) })
  return <SceneMycelium v={v} fusion={etape >= 3} />
})
export function HyphePointe({ etape }: { etape: number }) {
  return (
    <div className="flex h-full w-full flex-col gap-2">
      <Maillon titre="1 · L’hyphe, ouverte" legende="≈ 10 µm de large ; elle ne grandit que par la pointe, à droite" actif className="min-h-[300px]" style={{ flex: 1.05 }}>
        <Panneau>
          <SceneModele demi={[8.2, 3.3]} dir={[0.08, 0.2, 1]} aide={`Hyphe ouverte, étape ${etape + 1} sur 5 : les vésicules vont vers la pointe, s’y regroupent et fusionnent.`}><Hyphe etape={etape} /></SceneModele>
        </Panneau>
      </Maillon>
      <Maillon titre="2 · De la spore au réseau" legende="la même croissance, vue de loin : la spore germe, les hyphes se ramifient et fusionnent en mycélium" className="min-h-[250px]" style={{ flex: 1 }}>
        <Panneau><SceneModele demi={[2.7, 1.62]} dir={[0.12, 1.1, 1]} aide="Une spore germe et donne un réseau d’hyphes, le mycélium."><Reseau etape={etape} /></SceneModele></Panneau>
      </Maillon>
    </div>
  )
}
