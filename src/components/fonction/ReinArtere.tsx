import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, BufferAttribute, CatmullRomCurve3, Mesh, MeshStandardMaterial, Vector3, type Group } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { tissueMaterial } from '@/components/Organ3D'
import { Amorce, Etiquette, Lueur } from '@/components/cortex/Cortex3D'

/**
 * L'artère rénale, jusqu'au filtre (planche R2 « Rein-artere ») : le rein réel,
 * translucide ; l'arbre artériel, construit dans sa forme, se colore branche par
 * branche : artère rénale → segmentaires → interlobaires → arquées →
 * interlobulaires → artérioles et glomérule (encart 2D).
 * Marsh et al. 2019 (doi:10.1152/ajprenal.00484.2018).
 */

const URL = '/models/organes/rein.glb'
useGLTF.preload(URL)
const ROUGE = '#C62A22'

interface Branche { courbe: CatmullRomCurve3; niveau: number; r: number }

function Rein({ etape, t }: { etape: number; t: number }) {
  const { scene } = useGLTF(URL)
  const g = useRef<Group>(null)
  const c = useMemo(() => {
    scene.updateMatrixWorld(true)
    const modele = scene.clone(true)
    modele.updateMatrixWorld(true)
    let rein: Box3 | null = null
    const artere: Vector3[] = []
    const retirer: Mesh[] = []
    modele.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      const m = o as Mesh
      const n = o.name.replace(/[\s.]/g, '_')
      const droit = /Right/.test(n) || /(Kidney|Ureter|gland)[._]?r$/.test(o.name)
      if (!droit || n.startsWith('C_ureter')) { retirer.push(m); return }
      const mat = tissueMaterial(m, m.material as MeshStandardMaterial) as MeshStandardMaterial
      if (n.startsWith('O_rein')) { mat.transparent = true; mat.opacity = 0.3; mat.depthWrite = false; rein = new Box3().setFromObject(m) }
      if (n.startsWith('O_surrenale')) { mat.transparent = true; mat.opacity = 0.35; mat.depthWrite = false }
      if (n.startsWith('A_artere')) {
        const pos = m.geometry.getAttribute('position') as BufferAttribute
        for (let k = 0; k < pos.count; k += 3) artere.push(new Vector3().fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld))
      }
      m.material = mat
    })
    // retirés, pas seulement cachés : le cadrage automatique compte aussi les objets invisibles
    retirer.forEach((m) => m.removeFromParent())
    const b = (rein as Box3 | null) ?? new Box3().setFromObject(modele)
    const centre = b.getCenter(new Vector3()), demi = b.getSize(new Vector3()).multiplyScalar(0.5)
    // le hile : le point de l'artère le plus proche du centre du rein
    const hile = artere.length ? artere.reduce((a, v) => (v.distanceTo(centre) < a.distanceTo(centre) ? v : a)) : centre.clone()
    const versHile = new Vector3(Math.sign(hile.x - centre.x) || 1, 0, 0)
    const P = (ang: number, f: number) => new Vector3(centre.x - versHile.x * Math.cos(ang) * demi.x * f, centre.y + Math.sin(ang) * demi.y * f, centre.z)
    const branches: Branche[] = []
    const add = (pts: Vector3[], niveau: number, r: number) => branches.push({ courbe: new CatmullRomCurve3(pts), niveau, r })
    const entree = hile.clone().lerp(centre, 0.35)
    add([hile, entree], 1, 1)
    const angles = [-1.15, -0.55, 0, 0.55, 1.15]
    angles.forEach((a) => {
      const s = P(a, 0.3)
      add([entree, entree.clone().lerp(s, 0.5), s], 1, 0.8) // segmentaires
      ;[-0.22, 0.22].forEach((d) => {
        const i = P(a + d, 0.62)
        add([s, P(a + d * 0.6, 0.45), i], 2, 0.6) // interlobaires, entre les pyramides
        add([P(a + d - 0.18, 0.64), i, P(a + d + 0.18, 0.64)], 3, 0.45) // arquées, à la frontière cortex-médulla
        ;[-0.12, 0.12].forEach((e) => add([P(a + d + e, 0.64), P(a + d + e * 1.1, 0.92)], 4, 0.3)) // interlobulaires
      })
    })
    const vis = new Box3(); modele.traverse((o) => { if ((o as Mesh).isMesh && o.visible) vis.expandByObject(o) })
    const taille = vis.getSize(new Vector3()).length()
    return { modele, centre, demi, hile, branches, taille, glom: P(0.22, 0.92) }
  }, [scene])
  useFrame(({ clock }) => { if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 0.2) * 0.35 })
  const r0 = c.taille * 0.006
  // l'onde de sang qui descend l'arbre jusqu'au niveau de l'étape
  const niveau = Math.min(4, etape)
  const goutte = c.branches.filter((b) => b.niveau === Math.max(1, niveau))[0]?.courbe.getPointAt((t * 0.5) % 1)
  return (
    <group scale={5 / c.taille}>
      <group ref={g} position={c.centre}>
        <group position={[-c.centre.x, -c.centre.y, -c.centre.z]}>
          <Amorce />
          <primitive object={c.modele} />
          {c.branches.map((b, i) => {
            const on = b.niveau <= Math.max(1, niveau)
            const vif = b.niveau === Math.max(1, niveau)
            return (
              <mesh key={i} renderOrder={5}>
                <tubeGeometry args={[b.courbe, 16, r0 * b.r * (vif ? 1.25 : 1), 8, false]} />
                <meshStandardMaterial color={on ? (vif ? '#E0413A' : ROUGE) : '#D9B4AE'} emissive={ROUGE} emissiveIntensity={vif ? 0.45 : 0} transparent opacity={on ? 1 : 0.35} depthTest={false} />
              </mesh>
            )
          })}
          {goutte && <Lueur position={goutte} r={r0 * 1.6} couleur="#FF6B5E" />}
          {etape >= 5 && <mesh position={c.glom} renderOrder={6}><torusGeometry args={[c.taille * 0.03, c.taille * 0.004, 10, 40]} /><meshBasicMaterial color="#D4542A" depthTest={false} /></mesh>}
          <Etiquette position={[c.hile.x, c.hile.y + c.taille * 0.06, c.hile.z]} couleur={etape === 0 ? '#B8431F' : '#151A1A'} fort={etape === 0}>artère rénale, au hile</Etiquette>
          {etape >= 1 && <Etiquette position={[c.centre.x, c.centre.y - c.demi.y * 1.05, c.centre.z]} couleur="#B8431F" fort>
            {['', 'segmentaires', 'interlobaires : entre les pyramides', 'arquées : frontière cortex-médulla', 'interlobulaires : montent dans le cortex', 'vers un glomérule'][Math.min(5, etape)]}
          </Etiquette>}
        </group>
      </group>
    </group>
  )
}

/** Le glomérule, entre deux artérioles : la pression y pousse le plasma dans le tube. */
function Glomerule({ etape, t }: { etape: number; t: number }) {
  const actif = etape >= 5
  return (
    <svg viewBox="0 0 400 230" className="h-auto w-full" role="img" aria-label="Un glomérule : l’artériole afférente entre, la pelote de capillaires filtre le plasma dans la capsule de Bowman, l’artériole efférente sort.">
      <path d="M30 70 L150 100" stroke="#C62A22" strokeWidth="14" strokeLinecap="round" />
      <path d="M150 140 L40 175" stroke="#A2342B" strokeWidth="9" strokeLinecap="round" />
      <circle cx="210" cy="120" r="78" fill="#FBF6EF" stroke="#151A1A" strokeWidth="2" />
      {[[190, 100], [212, 92], [232, 108], [200, 124], [222, 132], [184, 132], [208, 150]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="15" fill={i % 2 ? '#C9473C' : '#B23A30'} stroke="#7A1E12" />)}
      <path d="M286 120 L376 120" stroke="#EDD9B4" strokeWidth="16" strokeLinecap="round" />
      {actif && [0, 1, 2, 3, 4].map((k) => { const f = (t * 0.7 + k / 5) % 1; return <circle key={k} cx={240 + f * 130} cy={112 + (k % 3) * 8} r="4" fill="#E2B23A" /> })}
      <g fontSize="12.5" fill="#151A1A">
        <text x="16" y="58">artériole afférente (large)</text>
        <text x="16" y="200">artériole efférente (étroite)</text>
        <text x="290" y="104">vers le tubule</text>
        <text x="150" y="222" fill="#4A514E">capsule de Bowman</text>
      </g>
    </svg>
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

export function ReinArtere({ etape, t, cadre }: { etape: number; t: number; cadre: (n: ReactNode) => ReactNode }) {
  return (
    <div className="relative flex h-full w-full gap-4 max-[1023px]:flex-col">
      <div className="relative min-h-[360px] min-w-0 flex-[1.1] max-[1023px]:h-[380px] max-[1023px]:flex-none">
        <Stage3D className="h-full w-full" shadows={false} margin={0.95} maxDistance={60}>
          <Rein etape={etape} t={t} />
        </Stage3D>
        <span className="pointer-events-none absolute bottom-1 left-2 font-mono text-[11px] text-ink-muted">3D · rein droit translucide ; l’arbre artériel se colore branche par branche</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 overflow-auto py-1">
        <Carte titre="Zoom : un glomérule">{cadre(<Glomerule etape={etape} t={t} />)}</Carte>
        <Carte titre="Le fait">
          <p className="text-[13px] leading-snug text-ink-soft">Les reins reçoivent environ <b className="text-ink">un cinquième</b> du sang pompé par le cœur, bien plus que leurs besoins : ce sang vient pour être filtré.</p>
        </Carte>
      </div>
    </div>
  )
}
