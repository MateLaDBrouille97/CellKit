import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { AdditiveBlending, Box3, BufferAttribute, Color, Mesh, MeshStandardMaterial, Vector3, type Group } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { tissueMaterial } from '@/components/Organ3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { MyocardeArythmie } from '@/components/fonction/Tissus3D'

/**
 * L'arythmie ventriculaire en 3D (planche R2 « Arythmie-3D ») : le vrai cœur,
 * son rythme, une cicatrice d'infarctus, l'onde qui tourne autour (réentrée,
 * tachycardie), puis qui éclate en vaguelettes (fibrillation) ; le choc remet
 * tout à zéro. À côté : le tissu au même instant, l'ECG, et l'impact sur le corps.
 * Mécanismes : Nagpal et al. 2024 (doi:10.7759/cureus.66549) ; Purkinje :
 * Nogami et al. 2023 (doi:10.1016/j.jacep.2023.05.040).
 */

const URL = '/models/organes/coeur.glb'
useGLTF.preload(URL)
const CORAIL = '#D4542A'

interface Etat { cicatrice: boolean; tv: boolean; fv: boolean }
export function etatArythmie(stade: number, choc: boolean): Etat {
  const s = choc && stade >= 2.5 ? 0 : stade
  return { cicatrice: stade >= 0.5, tv: s >= 1.5 && s < 2.5, fv: s >= 2.5 }
}

function CoeurArythmie({ stade, choc }: { stade: number; choc: boolean }) {
  const { scene } = useGLTF(URL)
  const tout = useRef<Group>(null)
  const onde = useRef<Mesh>(null)
  const eclats = useRef<Group>(null)
  const flash = useRef({ t: -10, avant: false })
  const { cicatrice, tv, fv } = etatArythmie(stade, choc)

  const c = useMemo(() => {
    scene.updateMatrixWorld(true)
    const modele = scene.clone(true)
    modele.updateMatrixWorld(true)
    const oreillettes: MeshStandardMaterial[] = [], ventricules: MeshStandardMaterial[] = []
    const surface: Vector3[] = []
    let vg: Box3 | null = null
    modele.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      const m = o as Mesh
      const mat = tissueMaterial(m, m.material as MeshStandardMaterial) as MeshStandardMaterial
      mat.emissive = new Color(CORAIL); mat.emissiveIntensity = 0
      m.material = mat
      const n = o.name.replace(/[\s.]/g, '_')
      if (/atrium/i.test(n)) oreillettes.push(mat)
      if (/ventricle/i.test(n)) {
        ventricules.push(mat)
        // des points de la surface des ventricules, pour les vaguelettes de la fibrillation
        const pos = m.geometry.getAttribute('position') as BufferAttribute
        const pas = Math.max(1, Math.floor(pos.count / 400))
        for (let k = 0; k < pos.count; k += pas) surface.push(new Vector3().fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld))
        if (n.includes('Left_ventricle')) vg = new Box3().setFromObject(m)
      }
    })
    const b = new Box3().setFromObject(modele)
    const taille = b.getSize(new Vector3()).length()
    const centre = b.getCenter(new Vector3())
    // la cicatrice : sur la face avant du ventricule gauche, dans son tiers inférieur
    const lv = vg as Box3 | null
    const bas = lv ? lv.min.y + (lv.max.y - lv.min.y) * 0.45 : centre.y
    const devant = surface.filter((v) => v.y < bas && (!lv || (v.x > lv.min.x && v.x < lv.max.x)))
    devant.sort((a, d) => d.z - a.z)
    const cic = (devant[0] ?? centre).clone()
    // devant : pour la fibrillation, garder les points tournés vers nous
    const zm = [...surface].sort((a, d) => a.z - d.z)[Math.floor(surface.length * 0.5)]?.z ?? centre.z
    const face = surface.filter((v) => v.z >= zm)
    return { modele, oreillettes, ventricules, taille, centre, cic, face }
  }, [scene])

  const r = c.taille * 0.036
  const eclatsPos = useMemo(() => Array.from({ length: 26 }, (_, i) => c.face[Math.floor(((i * 97) % 101) / 101 * c.face.length)] ?? c.centre), [c])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (choc && stade >= 2.5 && !flash.current.avant) flash.current.t = t
    flash.current.avant = choc && stade >= 2.5
    const f = Math.max(0, 1 - (t - flash.current.t) / 0.6) // l'éclair du choc
    let o = 0, v = 0, k = 1
    if (fv) {
      // les ventricules tremblent sans se contracter
      v = 0.25 + 0.15 * Math.sin(t * 37)
      k = 1 + 0.006 * Math.sin(t * 41)
    } else {
      const periode = tv ? 60 / 190 : 60 / 70
      const ph = (t % periode) / periode
      o = tv ? 0 : Math.exp(-((ph - 0.05) ** 2) / 0.004)
      v = Math.exp(-((ph - (tv ? 0.3 : 0.3)) ** 2) / (tv ? 0.02 : 0.006))
      k = 1 - (tv ? 0.015 : 0.035) * v
    }
    c.oreillettes.forEach((m) => { m.emissiveIntensity = 0.5 * o + 1.2 * f })
    c.ventricules.forEach((m) => { m.emissiveIntensity = 0.5 * v + 1.2 * f; m.emissive.set(f > 0.05 ? '#FFFFFF' : CORAIL) })
    if (tout.current) { tout.current.scale.set(1, k, 1); tout.current.rotation.y = 0.85 + Math.sin(t * 0.15) * 0.12 }
    // la réentrée : l'onde tourne autour de la cicatrice
    if (onde.current) {
      onde.current.visible = tv
      const a = t * 2 * Math.PI * (190 / 60)
      onde.current.position.set(c.cic.x + Math.cos(a) * r * 2.1, c.cic.y + Math.sin(a) * r * 1.6, c.cic.z + c.taille * 0.01)
    }
    if (eclats.current) {
      eclats.current.visible = fv
      eclats.current.children.forEach((e, i) => { e.visible = Math.sin(t * (9 + (i % 5)) + i * 1.7) > 0.35 })
    }
  })

  return (
    <group scale={5 / c.taille}>
      <group ref={tout} position={c.centre}>
        <group position={[-c.centre.x, -c.centre.y, -c.centre.z]}>
          <Amorce />
          <primitive object={c.modele} />
          {cicatrice && (
            <mesh position={c.cic} scale={[1.3, 0.9, 0.35]}>
              <sphereGeometry args={[r, 24, 16]} />
              <meshStandardMaterial color="#B3B7B5" roughness={0.8} />
            </mesh>
          )}
          <mesh ref={onde} renderOrder={10} position={c.cic}>
            <sphereGeometry args={[c.taille * 0.014, 16, 12]} />
            <meshBasicMaterial color="#FFF2C9" depthTest={false} />
          </mesh>
          {tv && (
            <mesh position={[c.cic.x, c.cic.y, c.cic.z + c.taille * 0.01]} scale={[2.1, 1.6, 1]} renderOrder={9}>
              <torusGeometry args={[r, c.taille * 0.003, 8, 48]} />
              <meshBasicMaterial color="#FFD27A" transparent opacity={0.7} depthTest={false} />
            </mesh>
          )}
          <group ref={eclats}>
            {eclatsPos.map((q, i) => (
              <mesh key={i} position={q} renderOrder={9}>
                <sphereGeometry args={[c.taille * 0.012, 10, 8]} />
                <meshBasicMaterial color="#FFE2A0" transparent opacity={0.85} depthTest={false} blending={AdditiveBlending} />
              </mesh>
            ))}
          </group>
          {cicatrice && <Etiquette position={[c.cic.x + c.taille * 0.16, c.cic.y - c.taille * 0.05, c.cic.z]} couleur="#4A514E">cicatrice : ne conduit pas</Etiquette>}
          {tv && <Etiquette position={[c.cic.x, c.cic.y + c.taille * 0.14, c.cic.z]} couleur="#B8431F" fort>l’onde tourne en rond</Etiquette>}
          {fv && <Etiquette position={[c.centre.x, c.centre.y + c.taille * 0.28, c.centre.z]} couleur="#B8431F" fort>mille vaguelettes : les ventricules tremblent</Etiquette>}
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

/** L'impact sur le corps : pouls, débit du cœur, conscience. */
function Corps({ etat }: { etat: Etat }) {
  const lignes: [string, string, number, string][] = etat.fv
    ? [['Pouls', 'aucun', 0, '#A1301C'], ['Débit du cœur', '≈ 0', 0.02, '#A1301C'], ['Conscience', 'perdue en quelques secondes', 0, '#A1301C']]
    : etat.tv
    ? [['Pouls', '≈ 190 / min', 0.95, '#B8431F'], ['Débit du cœur', 'chute', 0.4, '#B8431F'], ['Conscience', 'malaise, vertige', 0.5, '#B8431F']]
    : [['Pouls', '≈ 70 / min', 0.35, '#2F6B3A'], ['Débit du cœur', '≈ 5 L/min', 1, '#2F6B3A'], ['Conscience', 'normale', 1, '#2F6B3A']]
  return (
    <div className="flex flex-col gap-2">
      {lignes.map(([nom, val, k, coul]) => (
        <div key={nom} className="flex items-center gap-3 text-[12.5px]">
          <span className="w-[100px] flex-none text-ink-muted">{nom}</span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[rgba(21,26,26,0.1)]"><span className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.max(2, k * 100)}%`, background: coul }} /></span>
          <span className="w-[150px] flex-none text-right font-medium" style={{ color: coul }}>{val}</span>
        </div>
      ))}
    </div>
  )
}

export function Arythmie3D({ stade, choc, ecg }: { stade: number; choc: boolean; ecg: ReactNode }) {
  const etat = etatArythmie(stade, choc)
  return (
    <div className="relative flex h-full w-full gap-4 max-[1023px]:flex-col">
      <div className="relative min-h-[360px] min-w-0 flex-[1.05] max-[1023px]:h-[380px] max-[1023px]:flex-none">
        <Stage3D className="h-full w-full" shadows={false} margin={0.9} maxDistance={60}>
          <CoeurArythmie stade={stade} choc={choc} />
        </Stage3D>
        <span className="pointer-events-none absolute bottom-1 left-2 font-mono text-[11px] text-ink-muted">3D · le vrai cœur : son rythme, et l’onde quand elle se dérègle</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 overflow-auto py-1">
        <Carte titre="Le tissu et l’ECG, au même instant">
          <div className="relative h-[200px] w-full"><MyocardeArythmie cicatrice={etat.cicatrice} tv={etat.tv} fv={etat.fv} /></div>
          <p className="text-[12.5px] leading-snug text-ink">{choc && stade >= 2.5 ? 'Le choc a remis toutes les cellules à zéro en même temps : le nœud sinusal reprend la main.' : etat.fv ? 'des dizaines de petites ondes sans ordre' : etat.tv ? 'réentrée : l’onde contourne la cicatrice et revient' : etat.cicatrice ? 'la cicatrice ne conduit pas ; l’onde passe encore autour' : 'l’onde traverse le tissu d’un bloc'}<span className="text-ink-muted"> · {etat.cicatrice ? 'autour : jonctions mal réparties, onde ralentie' : 'jonctions bien alignées aux disques intercalaires'}</span></p>
          <div className="mx-auto w-full max-w-[330px]">{ecg}</div>
        </Carte>
        <Carte titre="Le corps">
          <Corps etat={etat} />
          {etat.fv && <p className="text-[12px] leading-snug text-[#8E3522]">Le geste qui sauve : un choc électrique remet toutes les cellules au repos en même temps (défibrillateur).</p>}
        </Carte>
      </div>
    </div>
  )
}
