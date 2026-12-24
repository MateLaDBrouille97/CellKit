import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, BufferAttribute, CatmullRomCurve3, Color, Mesh, MeshStandardMaterial, Vector3, type Group } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { tissueMaterial } from '@/components/Organ3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { horlogeMol } from './KitMolecules'
import { ParoiEstomac } from './Tissus3D'

/**
 * L'estomac (planche R2 « Estomac-organe ») : le modèle réel redécoupé en
 * régions par le calcul (fundus, corps, antre, pylore), une onde de
 * contraction qui part du corps vers l'antre, le contenu qui bute contre le
 * pylore presque fermé et repart en arrière ; seule une petite part passe.
 * Schubert 2009 (doi:10.1097/MOG.0b013e328331b62a) ; Maurer 2020 (doi:10.1016/j.gtc.2020.04.006).
 */

const URL = '/models/organes/estomac.glb'
useGLTF.preload(URL)
export const REGIONS = [
  { nom: 'Fundus', role: 'se relâche : stocker', c: '#EBC3A0' },
  { nom: 'Corps', role: 'acide et pepsine', c: '#E39A8A' },
  { nom: 'Antre', role: 'broyer', c: '#CF7B6A' },
  { nom: 'Pylore', role: 'doser la sortie', c: '#9E4A3C' },
]

function Estomac3D({ etape, t, survol }: { etape: number; t: number; survol: number }) {
  const { scene } = useGLTF(URL)
  const g = useRef<Group>(null)
  const c = useMemo(() => {
    scene.updateMatrixWorld(true)
    const modele = scene.clone(true)
    modele.updateMatrixWorld(true)
    let estomac: Mesh | null = null, duo: Box3 | null = null
    modele.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      const m = o as Mesh
      if (o.name.startsWith('O_estomac')) {
        m.geometry = m.geometry.clone()
        const mat = tissueMaterial(m, m.material as MeshStandardMaterial) as MeshStandardMaterial
        mat.vertexColors = true; mat.color = new Color('#ffffff'); mat.transparent = true; mat.opacity = 0.84
        m.material = mat; estomac = m
      } else {
        m.material = tissueMaterial(m, m.material as MeshStandardMaterial)
        duo = new Box3().setFromObject(m)
      }
    })
    const m = estomac as unknown as Mesh
    const pos = m.geometry.getAttribute('position') as BufferAttribute
    const monde = Array.from({ length: pos.count }, (_, k) => new Vector3().fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld))
    const b = new Box3().setFromPoints(monde)
    // le pylore : le point de l'estomac le plus proche du duodénum ; le fundus : le point le plus haut
    const dc = (duo as Box3 | null)?.getCenter(new Vector3()) ?? new Vector3(b.max.x, b.min.y, b.max.z)
    const pylore = monde.reduce((a, v) => (v.distanceTo(dc) < a.distanceTo(dc) ? v : a))
    const fundus = monde.reduce((a, v) => (v.y > a.y ? v : a))
    const L = fundus.distanceTo(pylore)
    // chaque sommet reçoit une région, selon sa distance au pylore
    const region = monde.map((v) => { const u = v.distanceTo(pylore) / L; return u < 0.14 ? 3 : u < 0.42 ? 2 : u < 0.78 ? 1 : 0 })
    const dist = monde.map((v) => v.distanceTo(pylore) / L)
    const couleurs = new BufferAttribute(new Float32Array(pos.count * 3), 3)
    m.geometry.setAttribute('color', couleurs)
    // l'axe du contenu : moyenne des sommets par tranche de distance
    const tranches = [0.9, 0.7, 0.5, 0.32, 0.18, 0.04].map((u) => {
      const sel = monde.filter((_, k) => Math.abs(dist[k] - u) < 0.06)
      return sel.reduce((a, v) => a.add(v), new Vector3()).divideScalar(Math.max(1, sel.length))
    })
    const axe = new CatmullRomCurve3([...tranches, pylore.clone(), dc.clone()])
    const tout = new Box3().setFromObject(modele)
    return { modele, couleurs, region, dist, axe, taille: tout.getSize(new Vector3()).length(), centre: tout.getCenter(new Vector3()), fundus, pylore, b }
  }, [scene])

  const tmp = useMemo(() => new Color(), [])
  const pale = useMemo(() => new Color('#F1E4DC'), []), rouge = useMemo(() => new Color('#C0392B'), [])
  const teintes = useMemo(() => REGIONS.map((r) => new Color(r.c)), [])
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 0.15) * 0.2 // de face : la caméra est placée devant
    // l'onde de contraction : du corps (u ≈ 0.75) vers le pylore, toutes les 3 s environ (accéléré)
    const onde = etape >= 2 ? 0.78 - ((t * 0.33) % 1) * 0.7 : -1
    const actif = survol >= 0 ? survol : etape === 0 ? 0 : etape === 1 ? 1 : etape === 3 ? 2 : etape === 4 ? 3 : -1
    const a = c.couleurs.array as Float32Array
    for (let k = 0; k < c.region.length; k++) {
      const r = c.region[k]
      tmp.copy(teintes[r])
      if (actif >= 0 && r !== actif) tmp.lerp(pale, 0.4)
      const w = onde >= 0 ? Math.exp(-((c.dist[k] - onde) ** 2) / 0.0025) : 0
      if (w > 0.01) tmp.lerp(rouge, Math.min(1, w))
      a[k * 3] = tmp.r; a[k * 3 + 1] = tmp.g; a[k * 3 + 2] = tmp.b
    }
    c.couleurs.needsUpdate = true
  })

  // le contenu : il avance avec l'onde, bute contre le pylore et repart ; à la dernière étape, un peu passe
  const chyme = Array.from({ length: 9 }, (_, i) => {
    const ph = (t * 0.33 + i / 9) % 1
    // l'axe va du fundus (0) au pylore puis au duodénum (1) : va-et-vient entre le corps et l'antre
    let u = 0.42 + 0.36 * Math.abs(Math.sin(Math.PI * ph))
    if (etape <= 1) u = 0.12 + i * 0.05
    if (etape === 4 && i < 2) u = 0.86 + ((t * 0.2 + i * 0.5) % 1) * 0.14
    return c.axe.getPointAt(Math.min(1, u))
  })
  return (
    <group scale={5 / c.taille}>
      <group ref={g}>
        <group position={[-c.centre.x, -c.centre.y, -c.centre.z]}>
          <Amorce />
          <primitive object={c.modele} />
          {chyme.map((q, i) => <mesh key={i} position={q} renderOrder={4}><sphereGeometry args={[c.taille * (etape <= 1 ? 0.03 : 0.02), 14, 10]} /><meshStandardMaterial color="#C9A227" roughness={0.6} /></mesh>)}
          <Etiquette position={[c.fundus.x, c.fundus.y + c.taille * 0.06, c.fundus.z]} fort={etape === 0}>fundus</Etiquette>
          <Etiquette position={[c.pylore.x - c.taille * 0.1, c.pylore.y + c.taille * 0.1, c.pylore.z]} couleur={etape >= 3 ? '#B8431F' : '#151A1A'} fort={etape >= 3}>pylore : presque fermé</Etiquette>
          {etape >= 2 && <Etiquette position={[c.centre.x + c.taille * 0.12, c.b.min.y + c.taille * 0.12, c.centre.z]} couleur="#B8431F" fort>onde de contraction</Etiquette>}
        </group>
      </group>
    </group>
  )
}

function Carte({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-[3px] border border-hairline bg-canvas px-4 pb-3 pt-3 shadow-[0_2px_10px_rgba(21,26,26,0.06)]">
      <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-muted">{titre}</div>
      {children}
    </div>
  )
}

export function Estomac({ etape, t }: { etape: number; t: number }) {
  horlogeMol.t = t; horlogeMol.etape = etape
  const [survol, setSurvol] = useState(-1)
  return (
    <div className="relative flex h-full w-full gap-4 max-[1023px]:flex-col">
      <div className="relative min-h-[360px] min-w-0 flex-[1.1] max-[1023px]:h-[380px] max-[1023px]:flex-none">
        <Stage3D className="h-full w-full" shadows={false} fit={false} camera={[0, 0.8, 7.4]} maxDistance={30}>
          <Estomac3D etape={etape} t={t} survol={survol} />
        </Stage3D>
        <span className="pointer-events-none absolute bottom-1 left-2 font-mono text-[11px] text-ink-muted">3D · l’estomac redécoupé en régions ; l’onde et le contenu sont animés</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 overflow-auto py-1">
        <Carte titre="Les régions · survoler">
          <ul className="flex flex-col gap-1">
            {REGIONS.map((r, i) => (
              <li key={r.nom} onMouseEnter={() => setSurvol(i)} onMouseLeave={() => setSurvol(-1)} onFocus={() => setSurvol(i)} onBlur={() => setSurvol(-1)} tabIndex={0}
                className="flex cursor-default items-center gap-2.5 rounded-[2px] px-2 py-[5px] text-[13px]" style={{ background: survol === i ? 'rgba(212,84,42,0.10)' : undefined }}>
                <span className="h-3 w-3 flex-none rounded-full" style={{ background: r.c }} />
                <b className="w-[60px] font-medium text-ink">{r.nom}</b><span className="text-ink-soft">{r.role}</span>
              </li>
            ))}
          </ul>
        </Carte>
        <Carte titre="La paroi, couche par couche"><div className="relative h-[260px] w-full"><ParoiEstomac etape={etape} /></div></Carte>
      </div>
    </div>
  )
}
