import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, BufferAttribute, Color, Mesh, MeshStandardMaterial, Vector3, type Group } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { tissueMaterial } from '@/components/Organ3D'
import { Amorce, Etiquette, Lueur } from '@/components/cortex/Cortex3D'
import { useTemps } from '@/components/patho/PathoSvg'

/**
 * La sclérose en plaques en 3D (planche R2 « Patho-SEP ») : le cerveau réel,
 * cortex translucide, la substance blanche où naissent les plaques (autour des
 * ventricules, juste sous le cortex) ; à côté, un axone dans la plaque, la
 * myéline détruite par les macrophages, les lymphocytes T, l'influx qui ralentit
 * puis s'arrête ; et ce que la personne ressent selon l'endroit.
 * Reich, Lucchinetti & Calabresi 2018 (doi:10.1056/NEJMra1401483) ;
 * Nave & Werner 2014 (doi:10.1146/annurev-cellbio-100913-013101).
 */

const URL = '/models/organes/cerveau.glb'
useGLTF.preload(URL)
const CORAIL = '#D4542A'
const clamp = (x: number) => Math.min(1, Math.max(0, x))

/** L'état de la gaine de chaque entre-nœud, comme dans le schéma 2D : 1 intacte, 0 détruite. */
export function gaineSep(stade: number, k: number) {
  if (stade < 0.5) return 1
  const touche = k === 2 || k === 3 || (stade > 1.6 && k === 5)
  if (!touche) return 1
  if (stade < 1.5) return clamp(1 - (stade - 0.5) * 1.6)
  if (stade < 2.5) return 0.45
  return 0
}

function Cerveau({ stade }: { stade: number }) {
  const { scene } = useGLTF(URL)
  const tout = useRef<Group>(null)
  const c = useMemo(() => {
    scene.updateMatrixWorld(true)
    const modele = scene.clone(true)
    modele.updateMatrixWorld(true)
    const cortex: MeshStandardMaterial[] = []
    const blanche: Vector3[] = []
    modele.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      const m = o as Mesh
      const mat = tissueMaterial(m, m.material as MeshStandardMaterial) as MeshStandardMaterial
      if (o.name.startsWith('O_cortex')) { mat.transparent = true; mat.opacity = 0.22; mat.depthWrite = false; cortex.push(mat) }
      if (o.name.startsWith('O_blanche')) {
        mat.color = new Color('#F1E6D2')
        const pos = m.geometry.getAttribute('position') as BufferAttribute
        const pas = Math.max(1, Math.floor(pos.count / 1500))
        for (let k = 0; k < pos.count; k += pas) blanche.push(new Vector3().fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld))
      }
      m.material = mat
    })
    const b = new Box3().setFromObject(modele)
    const centre = b.getCenter(new Vector3())
    const taille = b.getSize(new Vector3()).length()
    // la substance blanche : ses points les plus proches du centre bordent les ventricules,
    // les plus éloignés touchent le cortex
    const tries = [...blanche].sort((a, d) => a.distanceTo(centre) - d.distanceTo(centre))
    const pick = (liste: Vector3[], n: number, graine: number) => Array.from({ length: n }, (_, i) => liste[Math.floor(((i * 131 + graine * 17) % 997) / 997 * liste.length)] ?? centre)
    const peri = pick(tries.slice(0, Math.floor(tries.length * 0.12)), 6, 3)
    const juxta = pick(tries.slice(Math.floor(tries.length * 0.85)), 5, 7)
    return { modele, cortex, centre, taille, plaques: [peri[0], peri[1], juxta[0], peri[2], juxta[1], peri[3], juxta[2], peri[4], juxta[3], peri[5], juxta[4]] }
  }, [scene])

  // combien de plaques, et dans quel état : actives (corail vif), éteintes (pâles), cicatrices (grises)
  const n = stade < 0.5 ? 0 : stade < 1.5 ? 3 : stade < 2.5 ? 6 : 11
  useFrame(({ clock }) => {
    if (!tout.current) return
    const atrophie = stade > 2.5 ? 0.035 * clamp((stade - 2.5) * 2) : 0
    tout.current.scale.setScalar(1 - atrophie)
    tout.current.rotation.y = -0.9 + Math.sin(clock.elapsedTime * 0.15) * 0.25 // de trois quarts, le front à gauche
  })
  const r = c.taille * 0.018
  return (
    <group scale={5 / c.taille}>
      <group ref={tout} position={c.centre}>
        <group position={[-c.centre.x, -c.centre.y, -c.centre.z]}>
          <Amorce />
          <primitive object={c.modele} />
          {c.plaques.slice(0, n).map((q, i) => {
            const active = stade < 1.5 || (stade < 2.5 && i >= 3) || (stade >= 2.5 && i >= 9)
            const couleur = active ? CORAIL : stade >= 2.5 ? '#9C9590' : '#E7A792'
            return (
              <mesh key={i} position={q} renderOrder={5}>
                <sphereGeometry args={[r * (1 + 0.3 * (i % 3)), 20, 14]} />
                <meshStandardMaterial color={couleur} emissive={couleur} emissiveIntensity={active ? 0.5 : 0.1} transparent opacity={0.92} depthTest={false} />
              </mesh>
            )
          })}
          {n > 0 && <Etiquette position={[c.centre.x, c.centre.y + c.taille * 0.34, c.centre.z]} couleur="#B8431F" fort>plaques : autour des ventricules et juste sous le cortex</Etiquette>}
        </group>
      </group>
    </group>
  )
}

/** Un axone dans la plaque : la myéline, les cellules immunitaires, l'influx. */
function Axone({ stade, t }: { stade: number; t: number }) {
  const N = 7, L = 1.1, x0 = -N * L / 2
  const noeuds = Array.from({ length: N + 1 }, (_, k) => x0 + k * L)
  const perdu = stade > 2.6
  const poussee = stade >= 0.5 && stade < 1.5
  // l'influx : par sauts sur la myéline, lentement sur un segment dénudé, arrêté si l'axone est coupé
  const durees = Array.from({ length: N }, (_, k) => (gaineSep(stade, k) > 0.8 ? 1 : gaineSep(stade, k) > 0.3 ? 2.2 : 4.5))
  const total = durees.reduce((a, b) => a + b, 0)
  const cible = ((t % 2.8) / 2.8) * total
  let x = noeuds[0], visible = true, temps = 0
  for (let k = 0; k < N; k++) {
    if (perdu && k === 3) { visible = cible < temps + 1.5; x = noeuds[3]; break }
    if (cible <= temps + durees[k]) {
      const f = (cible - temps) / durees[k]
      x = gaineSep(stade, k) > 0.8 ? (f < 0.85 ? noeuds[k] : noeuds[k + 1]) : noeuds[k] + L * f
      break
    }
    temps += durees[k]; x = noeuds[k + 1]
  }
  return (
    <group>
      <Amorce />
      {/* l'axone, coupé au milieu dans la forme progressive */}
      {perdu ? (
        <>
          <mesh position={[(x0 + noeuds[3] - 0.15) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, noeuds[3] - 0.15 - x0, 14]} /><meshStandardMaterial color="#6A5A55" /></mesh>
          <mesh position={[(noeuds[4] + 0.15 + noeuds[N]) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, noeuds[N] - noeuds[4] - 0.15, 14]} /><meshStandardMaterial color="#6A5A55" transparent opacity={0.5} /></mesh>
        </>
      ) : (
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, N * L, 14]} /><meshStandardMaterial color="#6A5A55" /></mesh>
      )}
      {noeuds.slice(0, -1).map((a, k) => {
        const g = gaineSep(stade, k)
        if (g < 0.05) return null
        return (
          <mesh key={k} position={[a + L / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.1 + 0.12 * g, L - 0.42, 8, 20]} />
            <meshPhysicalMaterial color={g > 0.8 ? '#F1D27A' : '#EBDDB4'} roughness={0.35} clearcoat={0.4} transparent opacity={0.4 + 0.6 * g} />
          </mesh>
        )
      })}
      {noeuds.map((a) => <mesh key={a} position={[a, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.085, 0.022, 8, 20]} /><meshStandardMaterial color="#2F7FC1" /></mesh>)}
      {/* la poussée : lymphocytes T et macrophage qui dévore la gaine */}
      {poussee && [0, 1, 2].map((i) => (
        <mesh key={'t' + i} position={[noeuds[2] + 0.4 + i * 0.6, 0.55 + 0.1 * Math.sin(t * 2 + i), (i - 1) * 0.35]}>
          <sphereGeometry args={[0.13, 20, 14]} /><meshStandardMaterial color="#3E6FB0" roughness={0.4} />
        </mesh>
      ))}
      {(poussee || (stade >= 1.5 && stade < 2.5)) && (
        <group position={[noeuds[3] + 0.5, -0.42, 0.15]}>
          <mesh scale={[1.3, 0.8, 0.9]}><sphereGeometry args={[0.24, 24, 16]} /><meshStandardMaterial color="#8A6BB5" roughness={0.5} /></mesh>
          {[0, 1, 2].map((k) => <mesh key={k} position={[0.18 * Math.cos(k * 2.1 + t), 0.18, 0.12 * Math.sin(k * 2.1 + t)]}><sphereGeometry args={[0.06, 10, 8]} /><meshStandardMaterial color="#F1D27A" /></mesh>)}
        </group>
      )}
      {visible && <Lueur position={[x, 0, 0.12]} r={0.1} />}
      {poussee && <Etiquette position={[noeuds[3], 1.05, 0]} couleur="#3E6FB0">lymphocytes T</Etiquette>}
      {(poussee || (stade >= 1.5 && stade < 2.5)) && <Etiquette position={[noeuds[3] + 0.5, -0.95, 0]} couleur="#6B4E96">macrophage : mange la myéline</Etiquette>}
      {perdu && <Etiquette position={[noeuds[3] + 0.5, 0.6, 0]} couleur="#B8431F" fort>l’axone lui-même est perdu</Etiquette>}
      {stade >= 1.5 && stade < 2.5 && <Etiquette position={[noeuds[2] + 1, 0.65, 0]}>remyélinisation : gaine plus fine</Etiquette>}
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

/** Selon l'endroit de la plaque, ce que la personne ressent. */
function Symptomes({ stade }: { stade: number }) {
  const etat = (seuil: number, recup: boolean) => stade < seuil ? 'rien' : stade < 1.5 ? 'touché' : stade < 2.5 ? (recup ? 'récupère' : 'touché') : 'séquelles'
  const lignes: [string, string, string][] = [
    ['Nerf optique', 'baisse de la vision d’un œil', etat(0.5, true)],
    ['Tronc cérébral, cervelet', 'vertiges, équilibre', etat(1.6, true)],
    ['Moelle épinière', 'fourmillements, faiblesse, marche', etat(1.6, false)],
  ]
  const couleur: Record<string, string> = { rien: '#2F6B3A', touché: '#B8431F', récupère: '#8A5A00', séquelles: '#A1301C' }
  return (
    <ul className="flex flex-col gap-1.5">
      {lignes.map(([lieu, signe, e]) => (
        <li key={lieu} className="flex items-baseline gap-2 text-[12.5px]">
          <span className="h-2 w-2 flex-none rounded-full" style={{ background: couleur[e] }} />
          <span className="text-ink"><b className="font-medium">{lieu}</b> <span className="text-ink-muted">· {signe}</span></span>
          <span className="ml-auto flex-none font-medium" style={{ color: couleur[e] }}>{e}</span>
        </li>
      ))}
    </ul>
  )
}

export function Sep3D({ stade }: { stade: number }) {
  const t = useTemps()
  return (
    <div className="relative flex h-full w-full gap-4 max-[1023px]:flex-col">
      <div className="relative min-h-[360px] min-w-0 flex-[1.05] max-[1023px]:h-[380px] max-[1023px]:flex-none">
        <Stage3D className="h-full w-full" shadows={false} margin={0.95} maxDistance={60}>
          <Cerveau stade={stade} />
        </Stage3D>
        <span className="pointer-events-none absolute bottom-1 left-2 font-mono text-[11px] text-ink-muted">3D · cortex translucide ; les plaques sont dans la substance blanche</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 overflow-auto py-1">
        <Carte titre="Dans la plaque : un axone">
          <div className="h-[230px]">
            <Stage3D className="h-full w-full" shadows={false} fit={false} camera={[0, 1.4, 7.2]} maxDistance={20}>
              <Axone stade={stade} t={t} />
            </Stage3D>
          </div>
          <span className="text-[12px] leading-snug text-ink-soft">{stade < 0.5 ? 'Sain : l’influx saute de nœud en nœud.' : stade > 2.6 ? 'L’influx s’arrête là où l’axone est coupé.' : 'Sur la portion dénudée, l’influx ralentit, puis peut s’arrêter.'}</span>
        </Carte>
        <Carte titre="Selon l’endroit, ce que l’on ressent"><Symptomes stade={stade} /></Carte>
      </div>
    </div>
  )
}
