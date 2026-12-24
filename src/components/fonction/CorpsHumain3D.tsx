import { memo, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, InstancedMesh, Object3D, SphereGeometry, TubeGeometry, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { Etiquette } from '@/components/cortex/Cortex3D'
import { horlogeMol } from '@/components/fonction/KitMolecules'
import { Fleche, Maillon } from '@/components/fonction/Reperage'
import { CellSim } from '@/components/CellSim'
import { SIM_VIEWS } from '@/components/SimDecor'
import { Stage3D } from '@/components/Stage3D'
import { SIMS } from '@/sim'
import { Grains, SceneModele, V, borne, opacite, usePieces, vers, type P3 } from '@/components/kits/outils3d'

/**
 * Corps humain, en 3D : du nerf à la fibre, la glande gastrique, le lobule du
 * foie, le thymus, la fabrique du sang. Modèles : outils/blender/corps_humain.py.
 * Le temps vient de horlogeMol, écrit par la page à chaque image : la pause et la
 * vitesse de la page commandent donc toute la scène.
 */

const matDe = (m?: Mesh) => m?.material as MeshStandardMaterial | undefined
const luire = (m: Mesh | undefined, c: string, k: number) => { const t = matDe(m); if (t) { t.emissive.set(c); t.emissiveIntensity = k } }
const teinte = (m: Mesh | undefined, c: Color, dt: number) => { matDe(m)?.color.lerp(c, 1 - Math.exp(-5 * dt)) }
const bat = (v = 5) => 0.5 + 0.5 * Math.sin(horlogeMol.t * v)
const Nom = ({ p, on = false, children }: { p: P3; on?: boolean; children: string }) => <Etiquette position={p} fort={on} couleur={on ? '#B8431F' : '#151A1A'}>{children}</Etiquette>
const Panneau = ({ children, haut = '' }: { children: ReactNode; haut?: string }) => <div className={`relative h-full w-full ${haut}`}>{children}</div>

// ------------------------------------------------------------------ du nerf à la fibre

const TRONC: P3[] = [[-7, 0.5, 0.1], [-5.6, -0.7, 0.35], [-4.2, 0.1, 0.5], [-2.6, 1.3, 0.5]]
const PLAQUES: [number, P3, P3][] = [[1, [1.4, 1.87, 0], [0, 1.27, 0]], [3, [0.7, -0.93, 1.63], [0, -0.635, 1.1]], [6, [2.4, 1.2, -1.05], [0, 0.635, -1.1]]]
const UNITE = PLAQUES.map(([k]) => k)
const TYPES = ['#97281F', '#D4705A', '#F2AE93']

const Unite = memo(function Unite({ etape, option }: { etape: number; option: number }) {
  const { racine, pieces } = usePieces('fonctions/unite')
  const pouls = useRef<Group>(null); const ondes = useRef<Group>(null)
  const chemins = useMemo(() => PLAQUES.map(([, f]) => new CatmullRomCurve3([...TRONC, [(f[0] - 2.6) / 2, (f[1] + 1.3) / 2 + 0.3, (f[2] + 0.5) / 2] as P3, f].map((q) => V(...q)))), [])
  const s = useRef(0)
  useFrame((_, dt) => {
    const { p } = horlogeMol
    pouls.current?.children.forEach((o, i) => { o.visible = etape === 0; chemins[i].getPointAt(borne(p * 1.05), o.position) })
    ondes.current?.children.forEach((o, i) => {
      const [, f, c] = PLAQUES[i >> 1]; o.visible = etape === 3
      o.position.set(f[0] + (i % 2 ? 1 : -1) * p * 6, c[1], c[2]); if (o.position.x < -0.9 || o.position.x > 6.9) o.visible = false
    })
    s.current = vers(s.current, etape === 4 ? 1 : 0, dt, 4)
    const col = new Color(option >= 0 ? TYPES[option] : '#D4664A'), gris = new Color('#CBC7C0')
    for (let k = 0; k < 7; k++) {
      const u = UNITE.indexOf(k)
      for (const m of [pieces[`Fibre_${k}`], pieces[`Myofibrilles_${k}`]]) {
        if (!m) continue
        const e = u < 0 ? 0 : s.current, x0 = u < 0 ? 0 : PLAQUES[u][1][0], c = u < 0 ? [0, 0, 0] : PLAQUES[u][2]
        const sx = 1 - 0.12 * e, sr = 1 + 0.07 * e
        m.scale.set(sx, sr, sr); m.position.set(x0 * (1 - sx), c[1] * (1 - sr), c[2] * (1 - sr))
      }
      teinte(pieces[`Fibre_${k}`], u < 0 ? gris : col, dt)
      if (u < 0) teinte(pieces[`Myofibrilles_${k}`], new Color('#EDE6DC'), dt)
      luire(pieces[`Fibre_${k}`], '#FF8A4A', u >= 0 && (etape === 3 || etape === 4) ? 0.12 : 0)
    }
    luire(pieces.Motoneurone, '#FF7A2A', etape === 0 ? 0.5 * (1 - horlogeMol.p) : 0)
  })
  return (
    <group position={[1.7, -0.4, 0]}>
      <primitive object={racine} />
      <group ref={pouls}>{chemins.map((_, i) => <mesh key={i}><sphereGeometry args={[0.26, 20, 16]} /><meshStandardMaterial color="#FF7A2A" emissive="#FF5A1A" emissiveIntensity={1} transparent opacity={0.8} /></mesh>)}</group>
      <group ref={ondes}>{Array.from({ length: 6 }, (_, i) => <mesh key={i} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.66, 0.09, 10, 36]} /><meshStandardMaterial color="#FFB45A" emissive="#FF8A2A" emissiveIntensity={0.9} /></mesh>)}</group>
      <Nom p={[-7.6, 3.25, 0]}>moelle épinière</Nom><Nom p={[-6.3, -1.55, 0.4]} on={etape === 0}>motoneurone</Nom>
      <Nom p={[-3.2, 2.35, 0.5]}>axone et sa gaine</Nom><Nom p={[0.9, 3.0, 0]} on={etape >= 1 && etape <= 2}>plaque motrice</Nom>
      <Nom p={[5.9, 2.7, 0]} on={etape === 3 || etape === 4}>fibres de l’unité</Nom><Nom p={[3.6, -2.55, 0.6]}>fibres grises : un autre motoneurone</Nom>
    </group>
  )
})

const VESICULES: P3[] = Array.from({ length: 18 }, (_, i) => [-1.75 + (i % 6) * 0.68 + (i > 11 ? 0.3 : 0), 0.62 + Math.floor(i / 6) * 0.42 + 0.3 * ((-1.75 + (i % 6) * 0.68) / 1.75) ** 2, -0.18 - 0.16 * (i % 3)])

const Plaque = memo(function Plaque({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces('fonctions/plaque')
  const pouls = useRef<Mesh>(null); const ves = useRef<InstancedMesh>(null)
  const descente = useMemo(() => new CatmullRomCurve3([V(1.2, 5.6, -0.6), V(0.5, 4.6, -0.5), V(0.1, 3.6, -0.4), V(0, 2.5, -0.2), V(0, 1.2, -0.1)]), [])
  const geo = useMemo(() => new SphereGeometry(0.17, 18, 14), []); const o = useMemo(() => new Object3D(), [])
  const g = useRef({ glisse: 0, rec: 0 })
  useFrame((_, dt) => {
    const { p, t } = horlogeMol, s = g.current
    if (pouls.current) { pouls.current.visible = etape === 0; descente.getPointAt(borne(p), pouls.current.position) }
    const im = ves.current
    if (im) {
      VESICULES.forEach((q, i) => {
        // la rangée du bas descend et fusionne avec la membrane
        const bas = i < 6 ? (etape === 1 ? borne(p * 1.6 - (i % 3) * 0.2) : 0) : 0
        const sol = 1.35 - 1.42 * Math.sqrt(1 - (q[0] / 2.75) ** 2)
        o.position.set(q[0], q[1] + (sol - q[1]) * bas + 0.02 * Math.sin(t * 3 + i), q[2] + 0.1); o.scale.setScalar(Math.max(0.01, bas > 0.85 ? (1 - bas) / 0.15 : 1)); o.updateMatrix(); im.setMatrixAt(i, o.matrix)
      })
      im.instanceMatrix.needsUpdate = true
    }
    s.rec = vers(s.rec, etape >= 2 && etape <= 4 ? 1 : 0, dt, 5)
    teinte(pieces.Recepteurs, new Color(s.rec > 0.5 ? '#4E9A4E' : '#7B5EA7'), dt)
    luire(pieces.Recepteurs, '#5FD16A', 0.35 * s.rec)
    luire(pieces.Sarcolemme, '#FF7A2A', etape === 3 ? 0.4 + 0.5 * bat(9) : 0)
    s.glisse = vers(s.glisse, etape === 4 ? 1 : 0, dt, 2.5)
    pieces.Actine_G?.position.setX(0.62 * s.glisse); pieces.Actine_D?.position.setX(-0.62 * s.glisse)
  })
  const [ach, na, ca, fin] = useMemo(() => {
    const X = [-1.9, -1.25, -0.6, 0.05, 0.7, 1.35, 1.95], sol = (x: number) => 1.35 - 1.5 * Math.sqrt(1 - (x / 2.6) ** 2)
    return [
      X.flatMap((x) => [-0.02, -0.5].map((z): P3[] => [[x, sol(x) + 0.05, z], [x + 0.08, sol(x) - 0.12, z + 0.06], [x - 0.05, sol(x) - 0.26, z + 0.08]])),
      X.map((x): P3[] => [[x + 0.2, sol(x) - 0.15, 0.1], [x + 0.25, sol(x) - 0.55, 0.12], [x + 0.3, sol(x) - 1.2, 0.18]]),
      [-3.6, -2.4, 2.4, 3.6].flatMap((x) => [0, 1].map((k): P3[] => [[x, -1.0 - k * 0.2, 0.2], [x * 0.7, -1.7 - k * 0.4, 0.3], [x * 0.3, -2.1 - k * 0.5, 0.32]])),
      X.map((x): P3[] => [[x, sol(x) - 0.2, 0.06], [x * 1.2, sol(x) - 0.12, 0.1], [x * 1.5 + 0.2, 1.1, 0.3]]),
    ]
  }, [])
  return (
    <group position={[0, -0.7, 0]}>
      <primitive object={racine} />
      <mesh ref={pouls}><sphereGeometry args={[0.36, 20, 16]} /><meshStandardMaterial color="#FF7A2A" emissive="#FF5A1A" emissiveIntensity={1} transparent opacity={0.75} /></mesh>
      <instancedMesh ref={ves} args={[geo, undefined, VESICULES.length]} frustumCulled={false}><meshStandardMaterial color="#6FA3DC" roughness={0.35} /></instancedMesh>
      <Grains page trajets={ach} couleur="#2F6DB5" r={0.055} n={56} vitesse={0.9} part={etape === 1 || etape === 2 ? 1 : 0} />
      <Grains page trajets={na} couleur="#E8783A" r={0.075} n={24} vitesse={0.6} part={etape === 2 || etape === 3 ? 1 : 0} />
      <Grains page trajets={ca} couleur="#E2B23A" r={0.09} n={30} vitesse={0.5} part={etape === 4 ? 1 : 0} />
      <Grains page trajets={fin} couleur="#9AA3A0" r={0.05} n={28} vitesse={0.4} part={etape === 5 ? 1 : 0} />
      <Nom p={[2.6, 3.4, 0]} on={etape <= 1}>bouton terminal</Nom><Nom p={[-2.9, 2.3, 0.2]} on={etape === 1}>vésicules d’ACh</Nom>
      <Nom p={[3.6, 1.05, 0.3]} on={etape === 2}>récepteurs de l’ACh</Nom><Nom p={[-3.35, -0.05, 0.3]} on={etape === 3}>plis de la membrane</Nom>
      <Nom p={[0, -3.75, 0.4]} on={etape === 4}>{etape === 4 ? 'le Ca²⁺ arrive : actine et myosine glissent' : 'actine (bleu) et myosine (rouge)'}</Nom>
      {etape === 5 && <Nom p={[3.1, 1.9, 0.4]} on>ACh détruite</Nom>}
    </group>
  )
})

export function JonctionMotrice({ etape, option }: { etape: number; option: number }) {
  const zoom = etape === 1 || etape === 2 || etape === 5
  return (
    <div className="flex h-full w-full gap-2 max-[1023px]:flex-col">
      <Maillon titre="1 · Une unité motrice" legende="un motoneurone et toutes ses fibres" actif={!zoom} className="min-h-[300px]" style={{ flex: 1.15 }}>
        <Panneau><SceneModele demi={[7.7, 4.6]} dir={[-0.75, 0.5, 1]} aide="Un motoneurone de la moelle épinière et les trois fibres musculaires qu’il commande."><Unite etape={etape} option={option} /></SceneModele></Panneau>
      </Maillon>
      <Fleche facteur="× 100" />
      <Maillon titre="2 · La plaque motrice, en coupe" legende="≈ 30 µm : le bouton du nerf posé sur la fibre" actif={zoom} className="min-h-[320px]" style={{ flex: 1 }}>
        <Panneau><SceneModele demi={[4.9, 5]} dir={[0.18, 0.2, 1]} aide="La plaque motrice en coupe : bouton terminal, vésicules, récepteurs, plis de la membrane et filaments."><Plaque etape={etape} /></SceneModele></Panneau>
      </Maillon>
    </div>
  )
}

// ------------------------------------------------------------------ la glande gastrique

const COUL_GLANDE: Record<string, string> = { Mucus: '#EFE4D2', Souche: '#8CC27A', Parietale: '#E58C74', Endocrine: '#E2B93E', Principale: '#8F9BD6', Antre_mucus: '#EFE4D2', Antre_G: '#E2B93E' }
const VIF_GLANDE: Record<number, string[]> = { 0: ['Mucus', 'Antre_mucus'], 1: ['Souche'], 2: ['Parietale'], 3: ['Principale'], 4: ['Parietale', 'Endocrine', 'Antre_G'] }

const Glande = memo(function Glande({ etape, antre }: { etape: number; antre: boolean }) {
  const { racine, pieces } = usePieces('fonctions/glande')
  const pale = useMemo(() => Object.fromEntries(Object.entries(COUL_GLANDE).map(([k, c]) => [k, new Color(c).lerp(new Color('#F3E6DE'), 0.62)])), [])
  const vif = useMemo(() => Object.fromEntries(Object.entries(COUL_GLANDE).map(([k, c]) => [k, new Color(c)])), [])
  useFrame((_, dt) => {
    for (const k in COUL_GLANDE) {
      const m = pieces[k]; if (!m) continue
      const on = VIF_GLANDE[etape].includes(k)
      const vu = k.startsWith('Antre') ? antre : antre ? k === 'Mucus' || k === 'Souche' : true
      m.visible = vu; const n = pieces[k + '_noyaux']; if (n) n.visible = vu
      teinte(m, on ? vif[k] : pale[k], dt); luire(m, COUL_GLANDE[k], on ? 0.1 + 0.12 * bat(3) : 0)
    }
    if (pieces.Gel) { opacite(pieces.Gel, etape === 0 ? 0.62 : 0.32); luire(pieces.Gel, '#8FC0E0', etape === 0 ? 0.15 : 0) }
    luire(pieces.Capillaires, '#FF4A2A', etape === 4 ? 0.3 * bat(4) : 0)
  })
  const [acide, pep, souche, ordre, mucus] = useMemo(() => {
    const cote = (a: number): P3 => [0.45 * Math.cos(a), 0, 0.45 * Math.sin(a)]
    const montee = (y0: number, n: number): P3[][] => Array.from({ length: n }, (_, i) => { const a = 2.6 + (i / n) * 4, c = cote(a), y = y0 - (i % 4) * 0.8; return [[c[0], y, c[2]], [c[0] * 0.4, y + 0.6, c[2] * 0.3 + 0.1], [0, 2.6, 0.15], [0.3 * Math.cos(i), 5.9, 0.4]] })
    return [
      montee(0.2, 12), montee(-3.9, 10),
      [160, 200, 340, 380].map((d): P3[] => { const a = (d * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [[1.1 * c, 1.2, 1.1 * s + 0.35], [1.35 * c, 3.2, 1.35 * s + 0.4], [2 * c, 4.5, 2 * s + 0.35], [3.3 * c, 4.7, 3.3 * s + 0.35]] }),
      [200, 255, 300, 345].map((d): P3[] => { const a = (d * Math.PI) / 180; return [[2.05 * Math.cos(a), 1.4, 2.05 * Math.sin(a) + 0.25], [1.9 * Math.cos(a), -0.3, 1.9 * Math.sin(a) + 0.4], [1.45 * Math.cos(a), -1.4, 1.45 * Math.sin(a) + 0.5]] }),
      Array.from({ length: 8 }, (_, i): P3[] => { const a = 2.7 + i * 0.5; return [[1.9 * Math.cos(a), 4.4, 1.9 * Math.sin(a)], [2.2 * Math.cos(a), 4.95, 2.2 * Math.sin(a) + 0.2], [3 * Math.cos(a), 5.1, 3 * Math.sin(a) + 0.3]] }),
    ]
  }, [])
  return (
    <group position={[0, 0.25, 0]}>
      <primitive object={racine} />
      <Grains page trajets={acide} couleur="#D4542A" r={0.085} n={36} vitesse={0.4} part={antre ? 0 : etape === 2 ? 1 : etape >= 3 ? 0.35 : 0} />
      <Grains page trajets={pep} couleur="#4F5DB8" r={0.11} n={24} vitesse={0.3} part={!antre && etape === 3 ? 1 : 0} />
      <Grains page trajets={souche} couleur="#5FAE4A" r={0.13} n={16} vitesse={0.22} part={etape === 1 ? 1 : 0} />
      <Grains page trajets={ordre} couleur="#E2B23A" r={0.1} n={20} vitesse={0.45} part={etape === 4 ? 1 : 0} />
      <Grains page trajets={mucus} couleur="#8FC0E0" r={0.1} n={20} vitesse={0.35} part={etape === 0 ? 1 : 0} />
      <Nom p={[-1.6, 5.75, 0.4]}>lumière de l’estomac · pH 1 à 2</Nom><Nom p={[2.9, 5.0, 1.6]} on={etape === 0}>gel de mucus + bicarbonate</Nom>
      <Nom p={[3.1, 2.75, 0.6]} on={etape === 0}>fossette : cellules à mucus</Nom><Nom p={[3.0, 1.15, 0.6]} on={etape === 1}>isthme : cellules souches</Nom>
      {antre ? <Nom p={[3.1, -1.4, 0.6]} on>cellules G : gastrine</Nom> : <>
        <Nom p={[2.95, -0.45, 0.6]} on={etape === 2 || etape === 4}>pariétales : acide</Nom><Nom p={[-3.1, -1.35, 0.6]} on={etape === 4}>endocrine : histamine</Nom><Nom p={[3.05, -4.5, 0.6]} on={etape === 3}>principales : pepsinogène</Nom>
      </>}
    </group>
  )
})

const Parietale = memo(function Parietale({ etape, antre }: { etape: number; antre: boolean }) {
  const { racine, pieces } = usePieces('fonctions/parietale')
  const on = !antre && (etape === 2 || etape === 4)
  useFrame(() => {
    luire(pieces.Pompes, '#4F9BFF', on ? 0.25 + 0.4 * bat(7) : 0); luire(pieces.Mitochondries, '#FF9A3A', on ? 0.12 + 0.1 * bat(5) : 0)
    for (const k in pieces) opacite(pieces[k], antre ? 0.25 : 1)
  })
  const [h, k] = useMemo(() => {
    const pts: [number, number][] = [[0.05, 2.0], [0, 1.0], [0, 0.2], [0.9, 0.95], [-0.95, 0.75], [0.85, -0.2], [-0.85, -0.1]]
    return [pts.map(([x, y]): P3[] => [[x + (x >= 0 ? 0.45 : -0.45), y - 0.15, 0.1], [x, y, 0.05], [x * 0.4, Math.max(y, 1.1), 0.12], [0, 2.6, 0.12], [0.2 * x, 3.5, 0.3]]), pts.map(([x, y]): P3[] => [[x, y, 0.1], [x + (x >= 0 ? 0.3 : -0.3), y + 0.1, 0.15], [x + (x >= 0 ? 0.6 : -0.6), y + 0.15, 0.1]])]
  }, [])
  return (
    <group position={[0, -0.2, 0]}>
      <primitive object={racine} />
      <Grains page trajets={h} couleur="#D4542A" r={0.085} n={on ? 40 : 14} vitesse={0.4} part={antre ? 0 : on ? 1 : 0.6} />
      <Grains page trajets={k} couleur="#8E5BC0" r={0.075} n={21} vitesse={0.7} part={on ? 0.9 : 0} />
      <Nom p={[1.5, 3.1, 0.2]} on={on}>H⁺ sort dans la lumière</Nom><Nom p={[-2.5, 2.55, 0.2]} on={on}>pompe H⁺/K⁺ (bleu)</Nom>
      <Nom p={[-1.7, -2.75, 0.2]}>mitochondries : pomper coûte cher</Nom><Nom p={[1.2, -1.9, 0.4]}>noyau</Nom>
    </group>
  )
})

export function GlandeGastrique({ etape, option }: { etape: number; option: number }) {
  const antre = option === 1
  return (
    <div className="flex h-full w-full gap-2 max-[1023px]:flex-col">
      <Maillon titre={antre ? '1 · Une glande de l’antre, ouverte' : '1 · Une glande, ouverte'} legende="≈ 0,5 mm de profondeur ; la pièce est coupée devant pour voir dedans" actif={etape !== 2 || antre} className="min-h-[460px]" style={{ flex: 1.25 }}>
        <Panneau><SceneModele demi={[4.7, 7.3]} dir={[0.1, 0.24, 1]} aide="Une glande gastrique ouverte, de la surface au fond : cellules à mucus, souches, pariétales, endocrines, principales."><Glande etape={etape} antre={antre} /></SceneModele></Panneau>
      </Maillon>
      <Fleche facteur="× 20" />
      <div className="flex min-w-0 flex-col gap-2" style={{ flex: 1 }}>
        <Maillon titre="2 · Une cellule pariétale" legende={antre ? 'presque absente de l’antre' : 'elle échange un H⁺ contre un K⁺'} actif={etape === 2 && !antre} className="min-h-[300px]" style={{ flex: 1 }}>
          <Panneau><SceneModele demi={[3.7, 3.7]} dir={[0.12, 0.18, 1]} aide="Une cellule pariétale ouverte : canalicule, pompes à protons, mitochondries, noyau."><Parietale etape={etape} antre={antre} /></SceneModele></Panneau>
        </Maillon>
        <div className={`flex-none rounded-[3px] border bg-[rgba(251,250,247,0.94)] px-3 py-2 text-[12.5px] leading-snug text-ink ${etape === 4 ? 'border-accent' : 'border-hairline'}`}>
          <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-ink-muted">Qui commande l’acide ?</div>
          <div className="mt-1"><b className="text-[#2F6B3A]">plus :</b> <span>nerf vague (acétylcholine), gastrine, histamine</span></div>
          <div><b className="text-[#A1301C]">moins :</b> <span>somatostatine</span></div>
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ le lobule hépatique

const rad = (d: number) => (d * Math.PI) / 180
const bordHex = (a: number) => (5 * Math.cos(Math.PI / 6)) / Math.cos(((((a + Math.PI / 6) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6)
const COUL_ZONE: Record<number, string> = { 1: '#EDB8A2', 2: '#DB9C86', 3: '#C4826E' }

const Lobule = memo(function Lobule({ etape, option }: { etape: number; option: number }) {
  const { racine, pieces } = usePieces('fonctions/lobule')
  useFrame((_, dt) => {
    for (const z of [1, 2, 3]) {
      const mort = option === 2 && z === 3
      teinte(pieces[`Zone_${z}`], new Color(mort ? '#A9A49E' : COUL_ZONE[z]), dt)
      if (pieces[`Noyaux_${z}`]) pieces[`Noyaux_${z}`].visible = !mort
      luire(pieces[`Zone_${z}`], '#E2B23A', option < 0 && z !== 3 && (etape === 2 || etape === 3) ? 0.1 + 0.14 * bat(4) : 0)
    }
    luire(pieces.Canalicules, '#5FD14A', option === 1 || (option < 0 && etape === 5) ? 0.6 : 0)
    luire(pieces.Sinusoides, '#FF4A2A', option === 0 || (option < 0 && etape <= 1) ? 0.15 + 0.15 * bat(4) : 0)
  })
  const [porte, artere, nh3, uree, bile] = useMemo(() => {
    const coin = (k: number) => { const a = rad(30 + 60 * k); return [4.9 * Math.cos(a), 4.9 * Math.sin(a)] }
    const sang = (dec: number): P3[][] => Array.from({ length: 24 }, (_, i) => {
      const a = rad(15 * i), R = bordHex(a) - 0.25, [cx, cz] = coin(Math.round((15 * i - 30) / 60))
      return [[cx, 0.95, cz], [cx * 0.97 + dec, 0.45, cz * 0.97], [R * Math.cos(a), 0.3, R * Math.sin(a)], [2.9 * Math.cos(a), 0.3, 2.9 * Math.sin(a)], [1.3 * Math.cos(a), 0.3, 1.3 * Math.sin(a)], [0.2 * Math.cos(a), 0.4, 0.2 * Math.sin(a)], [0, 1.5, 0]]
    })
    return [
      sang(0.05), sang(-0.05),
      sang(0).map((q, i): P3[] => { const a = rad(15 * i + 7.5); return [q[0], q[1], q[2], [3.7 * Math.cos(rad(15 * i)), 0.45, 3.7 * Math.sin(rad(15 * i))], [3.5 * Math.cos(a), 0.55, 3.5 * Math.sin(a)]] }),
      sang(0).map((q, i): P3[] => { const a = rad(15 * i + 7.5); return [[3.5 * Math.cos(a), 0.6, 3.5 * Math.sin(a)], q[3], q[4], q[5], q[6]] }),
      Array.from({ length: 24 }, (_, i): P3[] => { const a = rad(15 * i + 7.5), R = bordHex(a) - 0.15, b = rad(30 + 60 * Math.round((15 * i + 7.5 - 30) / 60)); return [[1.3 * Math.cos(a), 0.6, 1.3 * Math.sin(a)], [3 * Math.cos(a), 0.62, 3 * Math.sin(a)], [R * Math.cos(a), 0.62, R * Math.sin(a)], [4.7 * Math.cos(b) + 0.47 * Math.sin(b), 0.7, 4.7 * Math.sin(b) - 0.47 * Math.cos(b)], [4.7 * Math.cos(b) + 0.47 * Math.sin(b), 1.5, 4.7 * Math.sin(b) - 0.47 * Math.cos(b)]] }),
    ]
  }, [])
  const sang = option === 0 ? 1 : option > 0 ? 0.25 : etape <= 1 ? 1 : 0.3
  return (
    <group position={[0, 0, -0.95]}>
      <primitive object={racine} />
      <Grains page trajets={porte} couleur="#7B5EA7" r={0.1} n={96} vitesse={0.22} part={sang} />
      <Grains page trajets={artere} couleur="#E0352A" r={0.085} n={72} vitesse={0.25} part={sang} />
      <Grains page trajets={nh3} couleur="#F2C230" r={0.12} n={60} vitesse={0.4} part={option < 0 && (etape === 2 || etape === 3) ? 0.9 : 0} />
      <Grains page trajets={uree} couleur="#F5E3B0" r={0.12} n={60} vitesse={0.35} part={option < 0 && etape === 4 ? 1 : 0} />
      <Grains page trajets={bile} couleur="#4E9A2E" r={0.1} n={84} vitesse={0.25} part={option === 1 || (option < 0 && etape === 5) ? 1 : 0} />
      <Nom p={[0, 1.55, 0]} on={etape === 4 && option < 0}>veine centrale</Nom>
      <Nom p={[3.6, 1.9, -3.6]} on={etape === 0 && option < 0}>veine porte · artère · canal biliaire</Nom>
      <Nom p={[-3.7, 0.9, 1.0]}>zone 1 · riche en O₂</Nom><Nom p={[-1.35, 0.95, 1.25]} on={option === 2}>{option === 2 ? 'zone 3 · nécrose' : 'zone 3'}</Nom>
      <Nom p={[2.2, 0.75, 3.0]} on={etape === 1 && option < 0}>sinusoïde</Nom>
      {(option === 1 || (option < 0 && etape === 5)) && <Nom p={[-2.2, 0.9, -2.9]} on>bile, vers les coins</Nom>}
    </group>
  )
})

const BOITES = [['NH₃ + CO₂', 'ammoniac'], ['cycle de l’urée', 'mitochondrie'], ['urée', 'peu toxique'], ['sang → rein', 'urine']]
export function LobuleHepatique({ etape, option }: { etape: number; option: number }) {
  const u = Math.max(0, Math.min(3, etape - 2)), on = etape >= 2 && etape <= 4
  return (
    <Panneau haut="max-[1023px]:h-[430px]">
      <SceneModele demi={[6.3, 5.6]} dir={[0.12, 1, 0.78]} aide={`Lobule hépatique en volume, étape ${etape + 1} : le sang va des coins vers la veine centrale, la bile en sens inverse.`}><Lobule etape={etape} option={option} /></SceneModele>
      <div className="pointer-events-none absolute inset-x-3 bottom-2 flex items-center gap-1.5">
        {BOITES.map(([a, b], i) => (
          <div key={a} className="flex min-w-0 flex-1 items-center gap-1.5">
            <div className={`min-w-0 flex-1 rounded-[3px] border px-2.5 py-1.5 ${on && i === u ? 'border-accent' : 'border-hairline'}`} style={{ background: on && i <= u ? '#F6E7CF' : 'rgba(251,250,247,0.92)' }}>
              <div className="truncate text-[12.5px] max-[1023px]:whitespace-normal max-[1023px]:text-[11px] font-semibold text-ink">{a}</div><div className="truncate text-[11px] text-ink-muted max-[1023px]:hidden">{b}</div>
            </div>
            {i < 3 && <span aria-hidden className="text-ink-muted">→</span>}
          </div>
        ))}
      </div>
    </Panneau>
  )
}

// ------------------------------------------------------------------ le thymus

const PARCOURS_T: P3[][] = [
  [[-0.4, -4.7, 0.35], [-1.2, -2.5, 0.35], [-1.75, -0.7, 0.35]],
  [[-1.75, -0.7, 0.35], [-3.0, 0, 0.4], [-3.5, 1.0, 0.4], [-2.7, 1.55, 0.4]],
  [[-2.7, 1.55, 0.4], [-1.4, 2.2, 0.45], [-0.35, 2.0, 0.45]],
  [[-0.35, 2.0, 0.45], [0.2, 1.3, 0.45], [0.75, 0.1, 0.45]],
  [[0.75, 0.1, 0.45], [1.5, -1.5, 0.4], [2.9, -1.9, 0.4], [4.3, -3.5, 0.4]],
]
function Thymocyte({ k, etape }: { k: number; etape: number }) {
  const g = useRef<Group>(null); const courbes = useMemo(() => PARCOURS_T.map((q) => new CatmullRomCurve3(q.map((v) => V(...v)))), [])
  const corps = useRef<Mesh>(null)
  useFrame(() => {
    const { p, t } = horlogeMol, o = g.current
    if (!o) return
    const fin = k === 1 ? 2 : k === 2 ? 3 : 9                 // l'étape où il est éliminé
    const mort = etape > fin ? 1 : etape === fin ? borne((p - 0.55) / 0.35) : 0
    const e = Math.min(etape, fin), f = etape > fin ? 0.6 : etape === fin ? Math.min(p, 0.6) : p
    courbes[e].getPointAt(borne(f), o.position)
    o.position.x += [0, -0.55, 0.42][k]; o.position.y += [0, 0.28, 0.36][k] + 0.03 * Math.sin(t * 3 + k)
    o.scale.setScalar(1 - 0.45 * mort)
    const c = corps.current?.material as MeshStandardMaterial | undefined
    if (c) { c.color.set('#F0C040').lerp(new Color('#8A908D'), mort); c.emissiveIntensity = 0.25 * (1 - mort) }
    // ses récepteurs : aucun, puis CD4 et CD8, puis un seul des deux
    o.children.forEach((m, i) => { if (i > 0) { const cd4 = i % 2 === 0; m.visible = mort < 0.5 && (etape === 1 || etape === 2 || (etape >= 3 && cd4)) } })
  })
  return (
    <group ref={g}>
      <mesh ref={corps}><sphereGeometry args={[0.24, 24, 18]} /><meshStandardMaterial color="#F0C040" emissive="#E2A020" roughness={0.4} /></mesh>
      {Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return <mesh key={i} position={[0.29 * Math.cos(a), 0.29 * Math.sin(a), 0.04]}><sphereGeometry args={[0.062, 12, 10]} /><meshStandardMaterial color={i % 2 ? '#E0522A' : '#2F7FC1'} /></mesh> })}
    </group>
  )
}

const ThymusOuvert = memo(function ThymusOuvert({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces('fonctions/thymus')
  useFrame(() => {
    luire(pieces.Cellules_nourricieres, '#4FE0B8', etape === 2 ? 0.2 + 0.35 * bat(5) : 0)
    luire(pieces.Cellules_presentatrices, '#FF7A2A', etape === 3 ? 0.2 + 0.35 * bat(5) : 0)
    luire(pieces.Vaisseaux, '#FF4A2A', etape === 0 || etape === 4 ? 0.25 : 0)
  })
  return (
    <group position={[-0.1, 0.25, 0]}>
      <primitive object={racine} />
      {[0, 1, 2].map((k) => <Thymocyte key={k} k={k} etape={etape} />)}
      <Nom p={[-4.1, 3.15, 0.3]}>capsule</Nom><Nom p={[-4.3, 2.0, 0.5]} on={etape === 1 || etape === 2}>{etape === 2 ? 'cortex : sélection positive' : 'cortex'}</Nom>
      <Nom p={[3.35, 0.35, 0.5]} on={etape === 3}>{etape === 3 ? 'médulla : sélection négative' : 'médulla'}</Nom>
      <Nom p={[2.7, -0.5, 0.4]}>corpuscule de Hassall</Nom>
      <Nom p={[0.75, 3.1, 0.4]} on={etape === 2}>cellule nourricière</Nom>
      {etape === 3 && <Nom p={[1.75, 1.05, 0.6]} on>cellule présentatrice</Nom>}
      <Nom p={[-1.9, -3.95, 0.4]} on={etape === 0}>entrée par le sang</Nom><Nom p={[4.35, -3.0, 0.4]} on={etape === 4}>sortie</Nom>
    </group>
  )
})

export function ThymusLobule({ etape }: { etape: number }) {
  const etat = ['sans CD4 ni CD8', 'CD4⁺ et CD8⁺', 'ceux qui ne reconnaissent pas le CMH meurent', 'ceux qui attaquent le soi sont éliminés', 'un seul des deux : ici CD4'][etape]
  const items: [string, string][] = [['#F0C040', 'les trois lymphocytes suivis'], ['#2F7FC1', 'CD4'], ['#E0522A', 'CD8'], ['#8A908D', 'éliminé']]
  return (
    <Panneau haut="max-[1023px]:h-[580px]">
      <SceneModele demi={[6.4, 4.7]} dir={[0.1, 0.12, 1]} aide={`Lobule du thymus ouvert, étape ${etape + 1} sur 5 : trois lymphocytes T traversent le cortex puis la médulla.`}><ThymusOuvert etape={etape} /></SceneModele>
      <div className="pointer-events-none absolute bottom-2 left-2 flex max-w-[240px] flex-col gap-[3px] rounded-[3px] border border-hairline bg-[rgba(251,250,247,0.92)] px-2.5 py-2 text-[11.5px] text-ink">
        {items.map(([c, l]) => <div key={l} className="flex items-center gap-2"><span className="inline-block h-[9px] w-[9px] flex-none rounded-full" style={{ background: c }} /><span>{l}</span></div>)}
        <div className="mt-1 border-t border-hairline pt-1 leading-snug text-ink-soft">{etat}</div>
      </div>
    </Panneau>
  )
}

// ------------------------------------------------------------------ la fabrique du sang

const SOUCHE = V(0, 3.75, 0), PROG = [V(-3.55, 0.95, 0), V(4.72, 0.95, 0)]
const LIGNEES: [string, string, number][] = [['Rouge', 'Globule rouge', 0], ['Plaquettes', 'Plaquettes', 0], ['Granulocyte', 'Granulocyte', 0], ['Monocyte', 'Monocyte', 0], ['Lympho_B', 'Lymphocyte B', 1], ['Precurseur_T', 'Précurseur T', 1], ['Cellule_NK', 'Cellule NK', 1]]
const placeF = (i: number) => V(-7.08 + i * 2.36, -2.55, 0)
const CIBLES: number[][] = [[], [], [0], [1], [2, 3, 4, 6], [5]]
const lien = (a: Vector3, b: Vector3) => new CatmullRomCurve3([a.clone().add(V(0, -0.9, -0.3)), V(a.x + (b.x - a.x) * 0.18, a.y - 1.45, -0.3), V(b.x - (b.x - a.x) * 0.12, b.y + 1.6, -0.3), b.clone().add(V(0, 0.95, -0.3))])

const Arbre = memo(function Arbre({ etape }: { etape: number }) {
  const { racine } = usePieces('fonctions/sang')
  const cel = useMemo(() => { const c = (n: string) => racine.getObjectByName(n)!.clone(true); return { souche: c('Souche'), fille: c('Souche'), prog: [c('Prog_myeloide'), c('Prog_lymphoide')], mega: c('Megacaryocyte'), feuilles: LIGNEES.map(([n]) => c(n)) } }, [racine])
  const liens = useMemo(() => [...PROG.map((q) => lien(SOUCHE, q)), ...LIGNEES.map(([, , b], i) => lien(PROG[b], placeF(i)))], [])
  const tubes = useMemo(() => liens.map((c) => new TubeGeometry(c, 40, 0.075, 8, false)), [liens])
  const mats = useRef<(MeshStandardMaterial | null)[]>([]); const grains = useRef<Group>(null)
  const souche = useRef<Group>(null), fille = useRef<Group>(null), mega = useRef<Group>(null), noyau = useRef<Mesh>(null); const feuilles = useRef<(Group | null)[]>([])
  useFrame((_, dt) => {
    const { p, t } = horlogeMol, cib = CIBLES[etape]
    if (souche.current) souche.current.scale.setScalar(1.05 + (etape === 0 ? 0.05 * Math.sin(t * 6) : 0))
    if (fille.current) { fille.current.visible = etape === 0; fille.current.position.set(0.3 + 2.3 * borne(p * 1.4), 3.75, 0.1); fille.current.scale.setScalar(0.5 + 0.4 * borne(p * 1.4)) }
    mats.current.forEach((m, i) => {
      if (!m) return
      const on = i < 2 ? etape === 1 || cib.some((c) => LIGNEES[c][2] === i) : cib.includes(i - 2)
      m.color.lerp(new Color(on ? '#E58A62' : '#DDD3C8'), 1 - Math.exp(-6 * dt)); m.emissive.set('#D4542A'); m.emissiveIntensity = on ? 0.25 : 0
    })
    grains.current?.children.forEach((o, i) => {
      const f = (t * 0.45 + (i % 3) / 3) % 1, k = Math.floor(i / 3)
      const c = i < 6 ? (etape === 1 || cib.some((q) => LIGNEES[q][2] === k) ? liens[k] : null) : cib.includes(k - 2) ? liens[k] : null
      o.visible = !!c; if (c) { c.getPointAt(f, o.position); o.position.z = 0.05 }
    })
    feuilles.current.forEach((g, i) => {
      if (!g) return
      const on = cib.includes(i); let s = on ? 1.12 + 0.03 * Math.sin(t * 4) : 0.92
      if (i === 1 && etape === 3) s *= 0.25 + 0.75 * borne((p - 0.35) / 0.5)
      g.scale.setScalar(vers(g.scale.x, s, dt, 8)); g.position.x = placeF(i).x + (i === 5 && etape === 5 ? 1.0 * p : 0); g.position.y = -2.55 - (i === 5 && etape === 5 ? 0.9 * p : 0)
    })
    // le mégacaryocyte s'émiette en plaquettes ; le futur globule rouge expulse son noyau
    if (mega.current) { mega.current.visible = etape === 3 && p < 0.8; mega.current.scale.setScalar(Math.max(0.01, 1 - borne((p - 0.35) / 0.4))) }
    if (noyau.current) { noyau.current.visible = etape === 2 && p < 0.95; noyau.current.position.set(-7.08 + 1.35 * borne((p - 0.2) * 1.5), -2.5 + 0.8 * borne((p - 0.2) * 1.5), 0.75) }
  })
  return (
    <group position={[0, -0.35, 0]}>
      {tubes.map((g, i) => <mesh key={i} geometry={g}><meshStandardMaterial ref={(m) => { mats.current[i] = m }} color="#DDD3C8" roughness={0.6} /></mesh>)}
      <group ref={grains}>{Array.from({ length: 27 }, (_, i) => <mesh key={i}><sphereGeometry args={[0.15, 14, 10]} /><meshStandardMaterial color="#D4542A" emissive="#D4542A" emissiveIntensity={0.4} /></mesh>)}</group>
      <group ref={souche} position={SOUCHE}><primitive object={cel.souche} /></group><group ref={fille}><primitive object={cel.fille} /></group>
      {PROG.map((q, i) => <group key={i} position={q}><primitive object={cel.prog[i]} /></group>)}
      {LIGNEES.map(([n], i) => <group key={n} ref={(g) => { feuilles.current[i] = g }} position={placeF(i)}><primitive object={cel.feuilles[i]} /></group>)}
      <group ref={mega} position={placeF(1)}><primitive object={cel.mega} /></group>
      <mesh ref={noyau}><sphereGeometry args={[0.36, 20, 16]} /><meshStandardMaterial color="#6E4FA0" roughness={0.4} /></mesh>
      <Nom p={[-2.7, 4.0, 0]} on={etape === 0}>cellule souche</Nom>
      <Nom p={[-6.2, 1.15, 0]} on={etape === 1}>progéniteur myéloïde</Nom><Nom p={[2.25, 0.75, 0]} on={etape === 1}>progéniteur lymphoïde</Nom>
      {LIGNEES.map(([n, l], i) => <Nom key={n} p={[placeF(i).x, -4.15 - (i % 2 ? 0.55 : 0), 0.3]} on={CIBLES[etape].includes(i)}>{i === 1 && etape === 3 ? 'Mégacaryocyte → plaquettes' : l}</Nom>)}
      {etape === 5 && <Nom p={[6.6, -5.3, 0.3]} on>vers le thymus →</Nom>}
    </group>
  )
})

const FOCUS_MOELLE: (string[] | null)[] = [['hsc'], null, null, ['megacaryocyte'], null, null]
const MoelleVivante = memo(function MoelleVivante({ etape }: { etape: number }) {
  const sim = useMemo(() => SIMS.moelle(), [])
  return (
    <Stage3D fit={false} controls maxDistance={900} shadows={false} className="h-full w-full">
      <CellSim model={sim} view={{ ...(sim.view ?? SIM_VIEWS.moelle), w: 58, h: 62 }} gene={null} playing speed={2} focus={FOCUS_MOELLE[etape]} />
    </Stage3D>
  )
})

export function FabriqueDuSang({ etape }: { etape: number }) {
  return (
    <div className="flex h-full w-full gap-2 max-[1023px]:flex-col">
      <Maillon titre="1 · La moelle, vivante" legende="chaque cellule est simulée : elle naît, mûrit, puis passe dans le sang" className="min-h-[300px]" style={{ flex: 0.75 }}><MoelleVivante etape={etape} /></Maillon>
      <Fleche facteur="× 10" />
      <Maillon titre="2 · L’arbre des lignées" legende="les cellules sont ouvertes pour montrer leur noyau" actif className="min-h-[420px]" style={{ flex: 1.5 }}>
        <Panneau><SceneModele demi={[8.6, 5.7]} dir={[0.04, 0.1, 1]} aide={`Hématopoïèse, étape ${etape + 1} : de la cellule souche aux cellules du sang.`}><Arbre etape={etape} /></SceneModele></Panneau>
      </Maillon>
    </div>
  )
}

