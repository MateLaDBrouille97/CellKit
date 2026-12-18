import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, Color, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Vector3, type Group, type MeshPhysicalMaterial } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { tissueMaterial } from '@/components/Organ3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { Bande, Jauge } from './Infarctus4'
import { useCompact } from '@/components/V3Shell'

/**
 * La maladie cœliaque sur le gabarit en 4 bandes (comme l'infarctus) : le
 * corps, l'intestin en 3D, les villosités en 3D, la cellule.
 *
 * Chez les porteurs de HLA-DQ2 ou DQ8 (Sollid et al. 1989,
 * doi:10.1084/jem.169.1.345), des peptides du gluten résistent à la digestion,
 * passent l'épithélium, sont modifiés par la transglutaminase tissulaire
 * (Molberg et al. 1998, doi:10.1038/nm0698-713), présentés aux lymphocytes T
 * CD4 ; la transglutaminase devient aussi la cible des anticorps qu'on dose
 * (Dieterich et al. 1997, doi:10.1038/nm0797-797). Les lymphocytes
 * intra-épithéliaux se multiplient et tuent des entérocytes : les villosités
 * s'aplatissent, les cryptes s'allongent, surtout dans le duodénum et le
 * jéjunum. Seul traitement : le régime sans gluten, à vie (Lindfors et al.
 * 2019, doi:10.1038/s41572-018-0054-z).
 */

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

export interface EtatCoeliaque { s: number; gluten: boolean; atrophie: number; immun: number; surface: number; anticorps: number; fer: number }
/** s : 0 sain → 3 atrophie totale ; le régime sans gluten fait redescendre la réaction. */
export function etatCoeliaque(s: number, regime: boolean): EtatCoeliaque {
  const gluten = !regime && s > 0.5
  const atrophie = lisse(1.2, 3, s) * (regime ? 0.15 : 1)
  const immun = (regime ? 0.1 : 1) * lisse(0.6, 2, s)
  return {
    s, gluten, atrophie, immun,
    surface: Math.round(100 - 85 * atrophie),
    anticorps: regime ? 0.1 * lisse(0.6, 2, s) : lisse(0.8, 2.2, s),
    fer: 1 - 0.6 * lisse(2, 3, s) * (regime ? 0.2 : 1),
  }
}

/* ============================================================ l'intestin en 3D */

const URL = '/models/organes/intestin.glb'
function Intestin({ e }: { e: EtatCoeliaque }) {
  const { scene } = useGLTF(URL)
  const g = useRef<Group>(null)
  const c = useMemo(() => {
    scene.updateMatrixWorld(true)
    const modele = scene.clone(true)
    modele.updateMatrixWorld(true)
    const atteints: MeshStandardMaterial[] = []
    let duo: Vector3 | null = null, jej: Vector3 | null = null
    modele.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      const m = o as Mesh
      const mat = (tissueMaterial(m, m.material as MeshStandardMaterial) as MeshStandardMaterial).clone()
      mat.emissive = new Color('#D4542A'); mat.emissiveIntensity = 0
      m.material = mat
      if (o.name.startsWith('O_grele_Duodenum')) { atteints.push(mat); duo = new Box3().setFromObject(m).getCenter(new Vector3()) }
      if (o.name.startsWith('O_grele_Jejunum')) { atteints.push(mat); jej = new Box3().setFromObject(m).getCenter(new Vector3()) }
    })
    const b = new Box3().setFromObject(modele)
    return { modele, atteints, duo: duo as Vector3 | null, jej: jej as Vector3 | null, centre: b.getCenter(new Vector3()), taille: b.getSize(new Vector3()).length() }
  }, [scene])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    c.atteints.forEach((m) => { m.emissiveIntensity = (0.25 + 0.55 * e.immun) * (e.immun > 0.05 ? 0.75 + 0.25 * Math.sin(t * 2) : 0) })
    if (g.current) g.current.rotation.y = Math.sin(t * 0.2) * 0.2
  })
  return (
    <group scale={5 / c.taille}>
      <group ref={g} position={c.centre}>
        <group position={[-c.centre.x, -c.centre.y, -c.centre.z]}>
          <Amorce />
          <primitive object={c.modele} />
          {c.duo && <Etiquette position={[c.duo.x, c.duo.y + c.taille * 0.06, c.duo.z + c.taille * 0.1]} couleur={e.immun > 0.05 ? '#B8431F' : undefined} fort={e.immun > 0.05}>duodénum</Etiquette>}
          {c.jej && <Etiquette position={[c.jej.x, c.jej.y, c.jej.z + c.taille * 0.12]} couleur={e.immun > 0.05 ? '#B8431F' : undefined}>jéjunum</Etiquette>}
        </group>
      </group>
    </group>
  )
}

/* ============================================================ les villosités en 3D */

function Muqueuse({ e }: { e: EtatCoeliaque }) {
  const villi = useMemo(() => {
    const out: { x: number; z: number; h: number; k: number }[] = []
    let k = 0
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) {
      out.push({ x: -4.1 + i * 1.02 + (j % 2) * 0.5 + (hasard(k) - 0.5) * 0.2, z: -1.6 + j * 1.05 + (hasard(k, 1) - 0.5) * 0.2, h: 1.6 + hasard(k, 2) * 0.4, k })
      k++
    }
    return out
  }, [])
  const refs = useRef<(Group | null)[]>([])
  const iel = useRef<InstancedMesh>(null)
  const peptides = useRef<InstancedMesh>(null)
  const base = useRef<Mesh>(null)
  const matV = useRef<MeshPhysicalMaterial>(null)
  const o = useMemo(() => new Object3D(), [])
  const NI = 140, NP = 40
  const sain = useMemo(() => new Color('#F2BFAE'), [])
  const enflamme = useMemo(() => new Color('#E07A68'), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // les villosités s'aplatissent ; la muqueuse s'épaissit (les cryptes s'allongent)
    const hauteur = 1 - 0.88 * e.atrophie
    villi.forEach((v, i) => {
      const g = refs.current[i]
      if (!g) return
      g.scale.set(1 + 0.35 * e.atrophie, hauteur, 1 + 0.35 * e.atrophie)
      g.rotation.z = -0.06 * Math.sin(t * 1.2 - v.x * 0.6)
    })
    if (base.current) { base.current.scale.y = 1 + 2.2 * e.atrophie; base.current.position.y = -0.12 + 0.12 * 2.2 * e.atrophie / 2 }
    if (matV.current) matV.current.color.copy(sain).lerp(enflamme, e.immun * 0.8)
    // les lymphocytes intra-épithéliaux, violets, dans le revêtement des villosités
    if (iel.current) {
      const n = Math.round(8 + (NI - 8) * e.immun)
      for (let i = 0; i < NI; i++) {
        const v = villi[i % villi.length]
        const a = hasard(i, 3) * Math.PI * 2, y = hasard(i, 4) * v.h * hauteur
        o.position.set(v.x + Math.cos(a) * 0.29 * (1 + 0.35 * e.atrophie), y + 0.05 + 0.24 * e.atrophie, v.z + Math.sin(a) * 0.29 * (1 + 0.35 * e.atrophie))
        o.scale.setScalar(i < n ? 0.075 : 0)
        o.updateMatrix(); iel.current.setMatrixAt(i, o.matrix)
      }
      iel.current.instanceMatrix.needsUpdate = true
    }
    // les peptides du gluten dans la lumière, qui descendent vers la paroi
    if (peptides.current) {
      for (let i = 0; i < NP; i++) {
        const f = (t * 0.12 + hasard(i, 5)) % 1
        o.position.set(-4.6 + hasard(i, 6) * 9.2, 3.2 - f * (2.6 - 1.4 * e.atrophie), -1.8 + hasard(i, 7) * 3.6)
        o.scale.setScalar(e.gluten ? 0.07 : 0)
        o.updateMatrix(); peptides.current.setMatrixAt(i, o.matrix)
      }
      peptides.current.instanceMatrix.needsUpdate = true
    }
  })
  return (
    <group position={[0, -0.9, 0]}>
      <Amorce />
      <mesh ref={base} position={[0, -0.12, 0]}><boxGeometry args={[10.4, 0.24, 4.6]} /><meshPhysicalMaterial color="#E9B3A3" roughness={0.55} sheen={0.4} sheenColor="#FFE5DA" /></mesh>
      {villi.map((v, i) => (
        <group key={i} position={[v.x, 0, v.z]} ref={(g) => { refs.current[i] = g }}>
          <mesh position={[0, v.h / 2, 0]}><cylinderGeometry args={[0.26, 0.3, v.h, 20, 1, true]} /><meshPhysicalMaterial ref={i === 0 ? matV : undefined} color="#F2BFAE" roughness={0.42} sheen={0.7} sheenColor="#FFF0E8" /></mesh>
          <mesh position={[0, v.h, 0]}><sphereGeometry args={[0.26, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#F2BFAE" roughness={0.42} sheen={0.7} sheenColor="#FFF0E8" /></mesh>
        </group>
      ))}
      <instancedMesh ref={iel} args={[undefined, undefined, NI]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#6A4C93" emissive="#6A4C93" emissiveIntensity={0.25} />
      </instancedMesh>
      <instancedMesh ref={peptides} args={[undefined, undefined, NP]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#D9A23A" emissive="#D9A23A" emissiveIntensity={0.3} />
      </instancedMesh>
      <Etiquette position={[-3.2, 2.6 - 1.6 * e.atrophie, 2.2]}>{e.atrophie > 0.6 ? 'villosités presque disparues' : e.atrophie > 0.2 ? 'villosités raccourcies' : 'villosités'}</Etiquette>
      {e.immun > 0.2 && <Etiquette position={[2.6, 1.6 - 1.0 * e.atrophie, 2.3]} couleur="#4F3F7A" fort>lymphocytes dans l’épithélium</Etiquette>}
      {e.gluten && <Etiquette position={[0.5, 3.4, 0]} couleur="#8A6A10">peptides du gluten</Etiquette>}
      {e.atrophie > 0.4 && <Etiquette position={[3.4, 0.2, 2.4]}>cryptes allongées</Etiquette>}
    </group>
  )
}

/* ============================================================ le corps */

function Corps({ e, regime }: { e: EtatCoeliaque; regime: boolean }) {
  const vecu = regime ? 'Sans gluten, les symptômes disparaissent en quelques semaines ; l’intestin se répare en quelques mois.'
    : e.s < 0.5 ? 'Rien : la personne va bien.'
    : e.s < 1.5 ? 'Souvent rien encore, parfois des ballonnements après les repas.'
    : e.s < 2.5 ? 'Diarrhée, ventre gonflé, fatigue.'
    : 'Amaigrissement, anémie par manque de fer, grande fatigue ; chez l’enfant, la croissance ralentit.'
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <p className="w-[280px] flex-none text-[13px] font-medium leading-snug text-ink">{vecu}</p>
      <Jauge nom="Surface d’absorption" val={`${e.surface} %`} k={e.surface / 100} couleur={e.surface < 60 ? '#B8431F' : '#2F6B3A'} note="ce qui reste de la surface des villosités" />
      <Jauge nom="Anticorps anti-transglutaminase" val={e.anticorps < 0.1 ? 'absents' : e.anticorps < 0.6 ? 'présents' : 'élevés'} k={e.anticorps} couleur={e.anticorps > 0.1 ? '#B8431F' : '#2F6B3A'} note="on les dose dans le sang pour le diagnostic" />
      <Jauge nom="Fer dans le sang" val={e.fer > 0.85 ? 'normal' : 'bas'} k={e.fer} couleur={e.fer < 0.85 ? '#B8431F' : '#2F6B3A'} note="le duodénum, c’est là que le fer est absorbé" />
    </div>
  )
}

/* ============================================================ la cellule */

function Cellule({ e }: { e: EtatCoeliaque }) {
  const f = (x: number) => x > 0.05
  const tue = e.immun > 0.6
  const phrase = !e.gluten && e.immun < 0.2 ? 'Sans gluten, rien ne déclenche la réaction : les entérocytes vivent leurs quelques jours et se renouvellent normalement.'
    : e.immun < 0.5 ? 'Des fragments du gluten résistent à la digestion et passent l’épithélium. La transglutaminase les modifie ; une cellule qui porte HLA-DQ2 les présente à un lymphocyte T.'
    : 'Le lymphocyte T activé entretient l’inflammation ; des plasmocytes fabriquent les anticorps anti-transglutaminase, et les lymphocytes de l’épithélium tuent des entérocytes.'
  const ent = [30, 76, 122, 168, 214, 260]
  return (
    <div className="flex h-full items-center gap-4 max-[1023px]:flex-col max-[1023px]:items-stretch">
      <svg viewBox="0 0 330 130" className="h-full max-h-[140px] w-[330px] flex-none max-[1023px]:h-auto max-[1023px]:w-full" role="img" aria-label={phrase}>
        <rect x="0" y="0" width="330" height="22" fill="#F6EBD3" />
        <text x="4" y="14" fontSize={10} fill="#7A5A00">lumière de l’intestin</text>
        {e.gluten && [60, 150, 240].map((x) => <path key={x} d={`M${x} 9 l6 -4 l6 4 l-6 4 z`} fill="#D9A23A" />)}
        {/* les entérocytes, serrés par leurs jonctions */}
        {ent.map((x, i) => {
          const mort = tue && i === 2
          return (
            <g key={x}>
              <rect x={x - 20} y={24} width={40} height={56} rx={5} fill={mort ? '#E8E1D8' : '#F3C9BE'} stroke={mort ? '#B9ADA6' : '#B4705E'} strokeDasharray={mort ? '4 3' : undefined} />
              <path d={`M${x - 18} 24 v-3 M${x - 12} 24 v-3 M${x - 6} 24 v-3 M${x} 24 v-3 M${x + 6} 24 v-3 M${x + 12} 24 v-3 M${x + 18} 24 v-3`} stroke="#B4705E" strokeWidth={1.2} />
              <ellipse cx={x} cy={58} rx={7} ry={5} fill="#6A4C93" opacity={mort ? 0.2 : 0.75} />
            </g>
          )
        })}
        {/* un fragment passe entre deux cellules, la transglutaminase le modifie */}
        {e.gluten && <path d="M99 26 l5 -3 l5 3 l-5 3 z" fill="#D9A23A" />}
        {e.gluten && <path d="M99 86 l5 -3 l5 3 l-5 3 z" fill="#B8431F" />}
        {f(e.immun) && <circle cx="122" cy="90" r={6} fill="#5FAE5F" stroke="#2F6B3A" />}
        {/* sous l'épithélium : la cellule qui présente (HLA-DQ2) et le lymphocyte T */}
        {f(e.immun) && <g><circle cx="170" cy="104" r={11} fill="#E3B53E" stroke="#8C6A10" /><circle cx="198" cy="104" r={10} fill="#6FA8D6" stroke="#2C4A7A" /><path d="M181 104 h7" stroke="#151A1A" strokeWidth={1.5} /></g>}
        {e.immun > 0.5 && <g fill="none" stroke="#B8431F" strokeWidth={1.4}>{[0, 1, 2].map((k) => <path key={k} d={`M${232 + k * 18} 118 v-8 m0 0 l-5 -5 m5 5 l5 -5`} />)}</g>}
        {/* un lymphocyte intra-épithélial, violet, contre la cellule qu'il tue */}
        {e.immun > 0.3 && <circle cx="140" cy="48" r={7} fill="#6A4C93" stroke="#3D2B5E" />}
        <text x="4" y="126" fontSize={9.5} fill="#4A514E">entérocytes · lymphocytes · anticorps</text>
      </svg>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-[13px] leading-snug text-ink">{phrase}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-muted">
          <span><span className="mr-1 inline-block h-2 w-2 rotate-45 bg-[#D9A23A]" />gluten</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#5FAE5F]" />transglutaminase</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#E3B53E]" />cellule HLA-DQ2</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#6FA8D6]" />lymphocyte T</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#6A4C93]" />lymphocyte de l’épithélium</span>
        </div>
      </div>
    </div>
  )
}

/* ============================================================ la planche */

export function Coeliaque4({ s, regime }: { s: number; regime: boolean }) {
  const e = etatCoeliaque(s, regime)
  const compact = useCompact()
  return (
    <div className="flex h-full w-full flex-col gap-2 max-[1023px]:h-auto">
      <Bande n="1" titre="Le corps : ce que vit la personne" className="flex-none"><Corps e={e} regime={regime} /></Bande>
      <div className="flex min-h-0 flex-1 gap-2 max-[1023px]:flex-col">
        <Bande n="2" titre="L’intestin, en 3D" className="flex-1 max-[1023px]:h-[320px] max-[1023px]:flex-none">
          <Stage3D className="h-full w-full" shadows={false} margin={0.95} maxDistance={60}><Intestin e={e} /></Stage3D>
        </Bande>
        <Bande n="3" titre="Le tissu : les villosités" className="flex-[1.25] max-[1023px]:h-[320px] max-[1023px]:flex-none">
          <Stage3D className="h-full w-full" shadows={false} fit={false} camera={compact ? [1.5, 5.5, 14] : [1.5, 4.2, 8.6]} maxDistance={24}><Muqueuse e={e} /></Stage3D>
        </Bande>
      </div>
      <Bande n="4" titre="La cellule : le mécanisme" className="h-[160px] flex-none max-[1023px]:h-auto"><Cellule e={e} /></Bande>
      <span className="sr-only">{`surface d’absorption ${e.surface} %`}</span>
    </div>
  )
}
