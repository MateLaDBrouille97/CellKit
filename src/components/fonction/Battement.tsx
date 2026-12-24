import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { AdditiveBlending, Box3, CatmullRomCurve3, Color, Mesh, MeshStandardMaterial, Vector3, type Group, type Object3D } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { tissueMaterial } from '@/components/Organ3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { horlogeMol } from './KitMolecules'
import { MyocardeBattement } from './Tissus3D'

/**
 * Le battement (gabarit v3, planche R3 · 3) : le vrai cœur en 3D, son tissu de
 * conduction en surimpression, et deux encarts au bon ratio — le myocarde au
 * même instant, puis l'ECG et le potentiel d'une cellule ventriculaire.
 *
 * Ordre : nœud sinusal → oreillettes → pause au nœud AV → faisceau de His et
 * réseau de Purkinje → ventricules, de la pointe vers la base → relâchement.
 */

const URL = '/models/organes/coeur.glb'
useGLTF.preload(URL)
const CORAIL = '#D4542A'
const OR = '#F6B73C'
const INK = '#151A1A'

const nom = (o: Object3D) => o.name.replace(/[\s.]/g, '_')
const lisse = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

function Coeur3D({ etape, p }: { etape: number; p: number }) {
  const { scene } = useGLTF(URL)
  const tout = useRef<Group>(null)
  const onde = useRef<Mesh>(null)

  const { modele, oreillettes, ventricules, chemins, points, taille, centre } = useMemo(() => {
    scene.updateMatrixWorld(true)
    const modele = scene.clone(true)
    modele.updateMatrixWorld(true)
    const oreillettes: MeshStandardMaterial[] = [], ventricules: MeshStandardMaterial[] = []
    const boite: Record<string, Box3> = {}
    modele.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      const m = o as Mesh
      const mat = tissueMaterial(m, m.material as MeshStandardMaterial) as MeshStandardMaterial
      mat.emissive = new Color(CORAIL); mat.emissiveIntensity = 0
      m.material = mat
      const n = nom(o)
      if (/atrium/i.test(n)) oreillettes.push(mat)
      if (/ventricle/i.test(n)) ventricules.push(mat)
      for (const k of ['Right_atrium', 'Left_atrium', 'Right_ventricle', 'Left_ventricle', 'Superior_vena_cava']) if (n.includes(k)) boite[k] = new Box3().setFromObject(m)
    })
    const tout = new Box3().setFromObject(modele)
    const taille = tout.getSize(new Vector3()).length()
    const c = (k: string) => boite[k]?.getCenter(new Vector3()) ?? tout.getCenter(new Vector3())
    const vent = new Box3(); if (boite.Right_ventricle) vent.union(boite.Right_ventricle); if (boite.Left_ventricle) vent.union(boite.Left_ventricle)
    const vc = vent.isEmpty() ? tout.getCenter(new Vector3()) : vent.getCenter(new Vector3())
    const vs = vent.isEmpty() ? tout.getSize(new Vector3()) : vent.getSize(new Vector3())
    // les repères du tissu de conduction, tirés des cavités elles-mêmes
    const svc = boite.Superior_vena_cava
    const sa = svc ? new Vector3(c('Superior_vena_cava').x, svc.min.y, c('Superior_vena_cava').z).lerp(c('Right_atrium'), 0.2) : c('Right_atrium')
    // le nœud AV : au bas de l'oreillette droite, contre la cloison
    const ra = boite.Right_atrium
    const av = c('Right_atrium').lerp(c('Right_ventricle'), 0.5)
    if (ra) av.y = ra.min.y + (ra.max.y - ra.min.y) * 0.22
    const apex = new Vector3(vc.x + (c('Left_ventricle').x - vc.x) * 0.5, vent.isEmpty() ? tout.min.y : vent.min.y + vs.y * 0.06, vc.z)
    const his = av.clone().lerp(apex, 0.28)
    const bas = (k: string) => { const v = c(k); v.y = vc.y - vs.y * 0.18; return v }
    const gauche = bas('Left_ventricle'), droite = bas('Right_ventricle')
    const remonte = (v: Vector3, k: number) => v.clone().add(new Vector3(0, vs.y * k, 0))
    const chemins = [
      new CatmullRomCurve3([sa, sa.clone().lerp(av, 0.5).add(new Vector3(0, 0, vs.z * 0.08)), av]), // 0 · oreillettes vers le nœud AV
      new CatmullRomCurve3([av, his, his.clone().lerp(gauche, 0.5), gauche, apex.clone().lerp(gauche, 0.4)]), // 1 · branche gauche
      new CatmullRomCurve3([his, his.clone().lerp(droite, 0.5), droite, apex.clone().lerp(droite, 0.4)]), // 2 · branche droite
      new CatmullRomCurve3([apex, remonte(gauche, 0.1).lerp(apex, 0.3), remonte(gauche, 0.32)]), // 3 · Purkinje, remonte la paroi gauche
      new CatmullRomCurve3([apex, remonte(droite, 0.1).lerp(apex, 0.3), remonte(droite, 0.32)]), // 4 · Purkinje, paroi droite
    ]
    return { modele, oreillettes, ventricules, chemins, points: { sa, av, apex, his }, taille, centre: tout.getCenter(new Vector3()) }
  }, [scene])

  const r = taille * 0.0042
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // les cavités s'allument et se serrent quand l'onde les atteint
    const o = etape === 1 ? Math.sin(Math.PI * Math.min(1, p * 1.2)) : etape === 2 ? 0.15 * (1 - p) : 0
    const v = etape === 4 ? lisse(0, 0.35, p) : etape === 5 ? 1 - lisse(0, 0.5, p) : 0
    oreillettes.forEach((m) => { m.emissiveIntensity = 0.55 * o })
    ventricules.forEach((m) => { m.emissiveIntensity = 0.5 * v })
    if (tout.current) {
      const k = 1 - 0.035 * v - 0.012 * o
      tout.current.scale.set(1 + 0.01 * v, k, 1 + 0.01 * v)
      tout.current.rotation.y = 0.85 + Math.sin(t * 0.15) * 0.15 // de face : la caméra regarde depuis la droite
    }
    // l'onde, une petite lumière qui suit le tissu de conduction
    if (onde.current) {
      let pos: Vector3 | null = null
      if (etape === 0) pos = points.sa
      else if (etape === 1) pos = chemins[0].getPointAt(Math.min(1, p))
      else if (etape === 2) pos = points.av
      else if (etape === 3) pos = p < 0.5 ? chemins[1].getPointAt(p * 1.6) : chemins[3].getPointAt(Math.min(1, (p - 0.5) * 2))
      onde.current.visible = !!pos
      if (pos) { onde.current.position.copy(pos); onde.current.scale.setScalar(1 + 0.35 * Math.sin(t * 12)) }
    }
  })

  const actif = (k: number) => (k === 0 ? etape <= 1 : k <= 2 ? etape === 3 : etape === 3 || etape === 4)
  // les organes sont modélisés en mètres : on ramène le cœur à une taille de scène (≈ 5 unités)
  const echelle = 5 / taille
  return (
    <group scale={echelle}>
    <group ref={tout} position={centre}>
        <group position={[-centre.x, -centre.y, -centre.z]}>
          <Amorce />
          <primitive object={modele} />
          {/* le tissu de conduction : visible à travers le muscle */}
          {chemins.map((c, i) => (
            <mesh key={i} renderOrder={10}>
              <tubeGeometry args={[c, 48, r * (i === 0 ? 0.9 : 1.1), 8, false]} />
              <meshBasicMaterial color={actif(i) ? '#FFD27A' : OR} transparent opacity={actif(i) ? 1 : 0.75} depthTest={false} />
            </mesh>
          ))}
          {[points.sa, points.av].map((q, i) => (
            <group key={i} position={q}>
              <mesh renderOrder={11}><sphereGeometry args={[r * (i ? 3.4 : 2.8), 20, 14]} /><meshBasicMaterial color={(i === 0 && etape === 0) || (i === 1 && etape === 2) ? CORAIL : OR} depthTest={false} /></mesh>
              <mesh renderOrder={11}><sphereGeometry args={[r * 4.5, 20, 14]} /><meshBasicMaterial color="#FFD27A" transparent opacity={0.2} depthTest={false} blending={AdditiveBlending} /></mesh>
            </group>
          ))}
          <mesh ref={onde} renderOrder={12} position={points.sa}><sphereGeometry args={[r * 4, 20, 14]} /><meshBasicMaterial color="#FFF2C9" transparent opacity={0.95} depthTest={false} /></mesh>
          <Etiquette position={points.sa.clone().add(new Vector3(-taille * 0.12, taille * 0.03, 0)).toArray() as [number, number, number]} couleur={etape === 0 ? '#B8431F' : INK} fort={etape === 0}>nœud sinusal</Etiquette>
          <Etiquette position={points.av.clone().add(new Vector3(taille * 0.26, -taille * 0.02, 0)).toArray() as [number, number, number]} couleur={etape === 2 ? '#B8431F' : INK} fort={etape === 2}>nœud AV · pause ≈ 0,1 s</Etiquette>
          <Etiquette position={points.apex.clone().add(new Vector3(taille * 0.12, -taille * 0.08, 0)).toArray() as [number, number, number]} couleur={etape === 3 ? '#B8431F' : INK} fort={etape === 3}>His → Purkinje, vers la pointe</Etiquette>
        </group>
    </group>
    </group>
  )
}

/** ECG et potentiel d'action, au bon ratio, avec le curseur du temps commun. */
function Traces({ etape, p }: { etape: number; p: number }) {
  const x = 60 + ((etape + p) / 6) * 420
  const curseur = <line x1={x} y1="0" x2={x} y2="100" stroke={CORAIL} strokeDasharray="3 3" />
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-3">
        <span className="w-[86px] flex-none text-[11.5px] leading-tight text-ink-muted">ECG<br />tout le cœur</span>
        <svg viewBox="0 0 480 86" className="h-auto w-full max-w-[480px]" role="img" aria-label="Électrocardiogramme : onde P, complexe QRS, onde T">
          <path d="M0 58 L70 58 C82 58 86 46 100 46 C114 46 118 58 130 58 L250 58 L258 64 L266 10 L274 74 L282 58 L360 58 C380 58 388 36 408 36 C428 36 434 58 452 58 L480 58" fill="none" stroke={INK} strokeWidth="1.8" />
          <g fontSize="11" fill="#4A514E"><text x="94" y="38">P</text><text x="256" y="9" textAnchor="end">QRS</text><text x="402" y="28">T</text></g>
          {curseur}
        </svg>
      </div>
      <div className="flex items-center gap-3">
        <span className="w-[86px] flex-none text-[11.5px] leading-tight text-ink-muted">Potentiel<br />une cellule</span>
        <svg viewBox="0 0 480 80" className="h-auto w-full max-w-[480px]" role="img" aria-label="Potentiel d’action d’une cellule ventriculaire : montée, plateau, retour au repos">
          <path d="M0 68 L258 68 L264 10 L274 18 C310 20 350 22 380 30 C396 46 408 68 430 68 L480 68" fill="none" stroke={CORAIL} strokeWidth="1.8" />
          <g fontSize="11" fill="#4A514E"><text x="276" y="12">Na⁺ entre</text><text x="300" y="38">plateau : Ca²⁺</text><text x="420" y="60" textAnchor="end">K⁺ : repos</text></g>
          {curseur}
        </svg>
      </div>
    </div>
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

export function Battement({ etape, p, t }: { etape: number; p: number; t: number }) {
  horlogeMol.t = t; horlogeMol.p = p; horlogeMol.etape = etape
  return (
    <div className="relative flex h-full w-full gap-4 max-[1023px]:flex-col">
      <div className="relative min-h-[360px] flex-[1.05] max-[1023px]:h-[380px] max-[1023px]:flex-none">
        <Stage3D className="h-full w-full" shadows={false} margin={0.9} maxDistance={60}>
          <Coeur3D etape={etape} p={p} />
        </Stage3D>
        <span className="pointer-events-none absolute bottom-1 left-2 font-mono text-[11px] text-ink-muted">3D · tourne le cœur ; les cavités s’allument quand l’onde les atteint</span>
      </div>
      <div className="flex flex-1 flex-col justify-center gap-3 overflow-auto py-1">
        <Carte titre="Au même instant, dans le muscle"><div className="relative h-[290px] w-full"><MyocardeBattement etape={etape} /></div></Carte>
        <Carte titre="Un battement, mesuré"><Traces etape={etape} p={p} /></Carte>
      </div>
    </div>
  )
}
