import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, Mesh, MeshStandardMaterial, Vector3, type Group } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { tissueMaterial } from '@/components/Organ3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'

/**
 * L'échange gazeux (gabarit v3, planche R3 · 4) : on part des poumons réels,
 * qui respirent au rythme du récit, puis on zoome sur une grappe d'alvéoles,
 * puis sur la paroi alvéole-capillaire. Les conditions (repos, effort,
 * altitude, fibrose) changent la courbe de l'O₂ le long du capillaire.
 */

const URL = '/models/organes/poumon.glb'
useGLTF.preload(URL)
const CORAIL = '#D4542A'
const INK = '#151A1A'

/** Ce que la scène reçoit de la page : l'étape, son avancement, l'option choisie, et la paroi à dessiner. */
export interface EchangesProps { etape: number; p: number; t: number; option: number; paroi: ReactNode }

function respiration(etape: number, p: number) {
  return etape === 0 ? p : etape === 4 ? 1 - p : 1
}

function Poumons3D({ etape, p }: { etape: number; p: number }) {
  const { scene } = useGLTF(URL)
  const g = useRef<Group>(null)
  const { modele, taille, centre, loupe } = useMemo(() => {
    scene.updateMatrixWorld(true)
    const modele = scene.clone(true)
    modele.updateMatrixWorld(true)
    let lobe: Box3 | null = null
    modele.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      const m = o as Mesh
      const mat = tissueMaterial(m, m.material as MeshStandardMaterial) as MeshStandardMaterial
      if (o.name.startsWith('O_poumon')) { mat.transparent = true; mat.opacity = 0.62; mat.depthWrite = false }
      m.material = mat
      if (/Inferior_lobe_of_left_lung|Inferior lobe of left lung/.test(o.name)) lobe = new Box3().setFromObject(m)
    })
    const b = new Box3().setFromObject(modele)
    const lb = lobe as Box3 | null
    const loupe = lb ? new Vector3(lb.max.x - (lb.max.x - lb.min.x) * 0.18, lb.min.y + (lb.max.y - lb.min.y) * 0.3, lb.max.z - (lb.max.z - lb.min.z) * 0.2) : b.getCenter(new Vector3())
    return { modele, taille: b.getSize(new Vector3()).length(), centre: b.getCenter(new Vector3()), loupe }
  }, [scene])
  useFrame(() => {
    // l'inspiration gonfle le thorax : surtout en largeur et vers le bas
    const k = respiration(etape, p)
    if (g.current) { g.current.scale.set(1 + 0.04 * k, 1 + 0.03 * k, 1 + 0.04 * k); g.current.rotation.y = 0.59 } // de face pour la caméra
  })
  const e = 5 / taille
  return (
    <group scale={e}>
      <group ref={g} position={centre}>
        <group position={[-centre.x, -centre.y, -centre.z]}>
          <Amorce />
          <primitive object={modele} />
          <mesh position={loupe}><torusGeometry args={[taille * 0.035, taille * 0.004, 10, 40]} /><meshBasicMaterial color={CORAIL} depthTest={false} /></mesh>
          <Etiquette position={[centre.x, centre.y + taille * 0.38, centre.z]}>trachée</Etiquette>
          <Etiquette position={[loupe.x, loupe.y - taille * 0.07, loupe.z]} couleur="#B8431F" fort>ici, les alvéoles</Etiquette>
        </group>
      </group>
    </group>
  )
}

/** Une grappe d'alvéoles et son filet de capillaires. */
function Grappe({ etape, p }: { etape: number; p: number }) {
  const k = respiration(etape, p)
  const charge = etape >= 2 ? 1 : etape === 1 ? p : 0
  const pts: [number, number][] = [[140, 120], [98, 140], [182, 140], [80, 186], [124, 178], [166, 182], [206, 188], [100, 228], [146, 226], [190, 230], [124, 266], [170, 266]]
  const r = 25 + 3 * k
  const rouge = `rgb(${Math.round(126 + (198 - 126) * charge)}, ${Math.round(47 + (42 - 47) * charge)}, ${Math.round(78 + (34 - 78) * charge)})`
  return (
    <svg viewBox="40 -6 210 310" className="h-full max-h-[420px] w-full" role="img" aria-label="Une grappe d’alvéoles au bout d’une bronchiole, entourée de capillaires.">
      <defs>
        <radialGradient id="ech-al" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stopColor="#FCE7E4" /><stop offset="0.6" stopColor="#F2C2BD" /><stop offset="1" stopColor="#D99A93" /></radialGradient>
        <filter id="ech-om"><feDropShadow dx="0" dy="3" stdDeviation="3" floodOpacity="0.18" /></filter>
      </defs>
      <path d="M140 -4 L140 88" stroke="#E2D6C8" strokeWidth="16" strokeLinecap="round" />
      <path d="M140 -4 L140 88" stroke="#FBF6EF" strokeWidth="9" strokeLinecap="round" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} fill="url(#ech-al)" stroke="#C98C84" strokeWidth="1" filter="url(#ech-om)" />)}
      {pts.map(([x, y], i) => (
        <path key={'c' + i} d={`M${x - r + 2} ${y + 6} q${r / 2} -14 ${r} -4 t${r} 2`} fill="none" stroke={i % 2 ? '#3E6FB0' : rouge} strokeWidth="1.8" opacity="0.85" />
      ))}
      <circle cx="206" cy="188" r={r + 5} fill="none" stroke={CORAIL} strokeWidth="2.5" />
    </svg>
  )
}

/** La preuve : la pression d'O₂ du sang le long du capillaire, selon les conditions. */
const CONDITIONS = [
  { nom: 'Repos', air: 100, entree: 40, fin: 100, k: 9 },
  { nom: 'Effort', air: 100, entree: 25, fin: 96, k: 3.2 },
  { nom: 'Altitude 3 800 m', air: 55, entree: 28, fin: 53, k: 3.8 },
  { nom: 'Fibrose', air: 100, entree: 40, fin: 97, k: 2.3 },
]
function Preuve({ option, avance }: { option: number; avance: number }) {
  const c = CONDITIONS[option + 1] ?? CONDITIONS[0]
  const W = 344, H = 104, y = (po2: number) => 96 - (po2 / 110) * 86
  const pts = Array.from({ length: 41 }, (_, i) => {
    const u = i / 40
    const v = c.entree + (c.fin - c.entree) * (1 - Math.exp(-c.k * u)) / (1 - Math.exp(-c.k))
    return `${(u * W).toFixed(1)} ${y(v).toFixed(1)}`
  })
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-[440px]" role="img" aria-label={`Pression d’O₂ du sang le long du capillaire, ${c.nom.toLowerCase()} : de ${c.entree} à ${c.fin} mmHg, air à ${c.air}.`}>
      <line x1="0" y1={y(c.air)} x2={W} y2={y(c.air)} stroke="#3E7CB1" strokeDasharray="4 4" />
      <text x={W - 4} y={y(c.air) - 4} textAnchor="end" fontSize="11" fill="#2C4A7A">air : {c.air} mmHg</text>
      <path d={'M' + pts.join(' L')} fill="none" stroke="#C62A22" strokeWidth="3" strokeLinecap="round" />
      <circle cx={avance * W} cy={y(c.entree + (c.fin - c.entree) * (1 - Math.exp(-c.k * avance)) / (1 - Math.exp(-c.k)))} r="5" fill="#C62A22" stroke="#FBFAF7" strokeWidth="1.5" />
      <text x="4" y={Math.min(H - 4, y(c.entree) + 14)} fontSize="11" fill={INK}>entrée ≈ {c.entree} mmHg</text>
      <text x={W - 4} y={H - 4} textAnchor="end" fontSize="11" fill="#4A514E">début → fin du capillaire (≈ 0,75 s au repos)</text>
    </svg>
  )
}

function Carte({ titre, children, actif }: { titre: string; children: ReactNode; actif?: boolean }) {
  return (
    <div className={`flex flex-col gap-2 rounded-[3px] border bg-canvas px-4 pb-3 pt-3 shadow-[0_2px_10px_rgba(21,26,26,0.06)] ${actif ? 'border-accent' : 'border-hairline'}`}>
      <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-muted">{titre}</div>
      {children}
    </div>
  )
}

/** Une flèche de zoom entre deux échelles. */
function Zoom({ facteur }: { facteur: string }) {
  return (
    <div aria-hidden className="flex flex-none flex-col items-center justify-center gap-1 px-1 text-accent max-[1023px]:hidden">
      <svg width="26" height="60" viewBox="0 0 26 60"><path d="M2 2 L22 30 L2 58" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 3" /></svg>
      <span className="font-mono text-[10px]">{facteur}</span>
    </div>
  )
}

export function Echanges({ etape, p, option, paroi }: EchangesProps) {
  const echelle = etape === 0 || etape === 4 ? 0 : 2
  return (
    <div className="relative flex h-full w-full items-stretch gap-1 max-[1023px]:flex-col">
      <div className={`relative min-h-[340px] min-w-0 rounded-[3px] max-[1023px]:h-[360px] max-[1023px]:flex-none transition-[flex-grow] duration-700 ${echelle === 0 ? 'ring-1 ring-accent' : ''}`} style={{ flexGrow: echelle === 0 ? 1.25 : 0.72, flexBasis: 0 }}>
        <Stage3D className="h-full w-full" shadows={false} margin={1.12} maxDistance={60}>
          <Poumons3D etape={etape} p={p} />
        </Stage3D>
        <span className="pointer-events-none absolute left-2 top-2 rounded-[2px] bg-[rgba(251,250,247,0.9)] px-2 py-1 text-[12.5px] font-semibold text-ink">Les poumons</span>
        <span className="pointer-events-none absolute bottom-2 left-2 font-mono text-[11px] text-ink-muted">3D · ils respirent au rythme du récit</span>
      </div>
      <Zoom facteur="× 1 000" />
      <div className="flex min-w-0 flex-col items-center justify-center gap-2 transition-[flex-grow] duration-700" style={{ flexGrow: echelle === 0 ? 0.75 : 0.5, flexBasis: 0 }}>
        <span className="rounded-[2px] bg-[rgba(251,250,247,0.9)] px-2 py-1 text-[12.5px] font-semibold text-ink">Une grappe d’alvéoles</span>
        <Grappe etape={etape} p={p} />
        <span className="max-w-[220px] text-center text-[12px] leading-snug text-ink-soft">≈ 480 millions d’alvéoles ; le sang arrive en bleu et repart chargé d’O₂</span>
      </div>
      <Zoom facteur="× 100" />
      <div className="flex min-w-0 flex-col justify-center gap-3 overflow-auto py-1 transition-[flex-grow] duration-700" style={{ flexGrow: echelle === 0 ? 1 : 1.75, flexBasis: 0 }}>
        <Carte titre="La paroi, moins d’un micromètre" actif={echelle === 2}>{paroi}</Carte>
        <Carte titre="La preuve : l’O₂ du sang le long du capillaire">
          <Preuve option={option} avance={etape === 2 ? p : etape > 2 ? 1 : 0} />
        </Carte>
      </div>
    </div>
  )
}
