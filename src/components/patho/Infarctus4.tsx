import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, BufferAttribute, Color, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Vector3, type Group } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { tissueMaterial } from '@/components/Organ3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'
import { Illustre } from '@/components/d2/Illustre'

/**
 * L'infarctus du myocarde, la planche modèle (R2 « Patho-modele ») : quatre
 * bandes qu'un seul curseur fait avancer ensemble. Le corps (douleur, ECG,
 * fraction d'éjection, troponine), le cœur en 3D (caillot dans l'artère
 * interventriculaire antérieure, zone privée de sang, zone morte), le tissu
 * (la mort progresse de l'endocarde vers l'épicarde) et la cellule (plus
 * d'oxygène, plus d'ATP, le calcium s'accumule, la membrane cède).
 *
 * La part de la zone à risque qui meurt suit le « front d'onde » mesuré chez
 * le chien : 38 % à 40 min, 57 % à 3 h, 71 % à 6 h, 85 % à 24 h
 * (Reimer & Jennings 1977, doi:10.1161/01.cir.56.5.786). Déboucher l'artère
 * fige la mort à ce qu'elle était : le reste de la zone pâle est sauvé.
 * Réparation : inflammation puis cicatrice (Frangogiannis 2014,
 * doi:10.1038/nrcardio.2014.28) ; troponine : définition universelle
 * (Thygesen et al. 2018, doi:10.1016/j.jacc.2018.08.1038).
 */

const URL = '/models/organes/coeur.glb'
useGLTF.preload(URL)
const INK = '#151A1A', CORAIL = '#D4542A'
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Le curseur (0 → 6) en minutes depuis l'occlusion ; avant 1, l'artère est encore ouverte. */
const ANCRES: [number, number][] = [[0, -30], [1, 0], [2, 40], [3, 180], [4, 360], [5, 1440], [6, 30240]]
export function minutesDe(u: number) {
  for (let k = 0; k < ANCRES.length - 1; k++) {
    const [a, ma] = ANCRES[k], [b, mb] = ANCRES[k + 1]
    if (u <= b) return ma + (mb - ma) * Math.max(0, (u - a) / (b - a))
  }
  return ANCRES[ANCRES.length - 1][1]
}
/** La part de la zone à risque déjà morte après m minutes d'occlusion (Reimer & Jennings 1977). */
function morteA(m: number) {
  const P: [number, number][] = [[20, 0], [40, 0.38], [180, 0.57], [360, 0.71], [1440, 0.85]]
  if (m <= P[0][0]) return 0
  for (let k = 0; k < P.length - 1; k++) if (m <= P[k + 1][0]) return P[k][1] + (P[k + 1][1] - P[k][1]) * (m - P[k][0]) / (P[k + 1][0] - P[k][0])
  return 0.85
}

export interface EtatInfarctus {
  m: number; occlus: boolean; reperfuse: boolean; morte: number; ischemie: number; cicatrice: number; inflammation: number
  fe: number; troponine: number; douleur: boolean
}
export function etatInfarctus(u: number, reperfU: number | null): EtatInfarctus {
  const m = minutesDe(u)
  const occlus = m >= 0
  const mr = reperfU !== null && u >= reperfU ? minutesDe(reperfU) : null
  const reperfuse = mr !== null && mr >= 0
  const morte = occlus ? morteA(reperfuse ? mr! : m) : 0
  // ce qui est encore vivant mais sans sang : la zone pâle, sauvable
  // après un jour, ce qui n'est pas mort survit grâce aux petites artères voisines (collatérales)
  const ischemie = occlus && !reperfuse ? (1 - morte) * (1 - lisse(720, 1440, m)) : 0
  const cicatrice = lisse(2 * 1440, 21 * 1440, m)
  const inflammation = lisse(6 * 60, 24 * 60, m) * (1 - 0.7 * cicatrice)
  // la part du sang éjectée à chaque battement : ≈ 60 % ; elle baisse avec le muscle qui ne se contracte plus
  const fe = Math.round(60 - 22 * morte - 10 * ischemie * lisse(0, 5, m))
  // la troponine sort des cellules mortes : elle monte en quelques heures, culmine vers un jour, redescend en une à deux semaines
  const troponine = morte > 0 ? lisse(60, 600, m) * (1 - lisse(3 * 1440, 14 * 1440, m)) * (0.5 + morte) : 0
  return { m, occlus, reperfuse, morte, ischemie, cicatrice, inflammation, fe, troponine, douleur: occlus && !reperfuse && m < 1440 }
}
export const lireTemps = (u: number) => {
  const m = minutesDe(u)
  if (m < 0) return 'avant'
  if (m < 60) return `${Math.round(m)} min`
  if (m < 1440) return `${(m / 60).toFixed(m < 600 ? 1 : 0).replace('.', ',')} h`
  if (m < 7 * 1440) return `${Math.round(m / 1440)} j`
  return `${Math.round(m / 10080)} semaines`
}

/* ============================================================ le cœur en 3D */

function Coeur({ e }: { e: EtatInfarctus }) {
  const { scene } = useGLTF(URL)
  const tout = useRef<Group>(null)
  const flux = useRef<InstancedMesh>(null)
  const zone = useRef<Mesh>(null)
  const mort = useRef<Mesh>(null)
  const o = useMemo(() => new Object3D(), [])
  const c = useMemo(() => {
    scene.updateMatrixWorld(true)
    const modele = scene.clone(true)
    modele.updateMatrixWorld(true)
    const ventricules: MeshStandardMaterial[] = []
    let lad: Vector3[] = []
    let vg: Box3 | null = null
    const surface: Vector3[] = []
    // les vaisseaux qui partent loin (veine cave inférieure, artères du cou) : on les retire, sinon le cœur est cadré tout petit
    const aRetirer: Mesh[] = []
    modele.traverse((x) => { if ((x as Mesh).isMesh && /Inferior_vena_cava|Inferior vena cava|carotid|subclavian|Brachiocephalic/i.test(x.name)) aRetirer.push(x as Mesh) })
    aRetirer.forEach((x) => x.removeFromParent())
    modele.traverse((x) => {
      if (!(x as Mesh).isMesh) return
      const m = x as Mesh
      const n = x.name.replace(/[\s.]/g, '_')
      const mat = tissueMaterial(m, m.material as MeshStandardMaterial) as MeshStandardMaterial
      mat.emissive = new Color(CORAIL); mat.emissiveIntensity = 0
      m.material = mat
      if (/ventricle/i.test(n)) {
        ventricules.push(mat)
        if (n.includes('Left_ventricle')) {
          vg = new Box3().setFromObject(m)
          const pos = m.geometry.getAttribute('position') as BufferAttribute
          const pas = Math.max(1, Math.floor(pos.count / 600))
          for (let k = 0; k < pos.count; k += pas) surface.push(new Vector3().fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld))
        }
      }
      if (/Anterior_interventricular/i.test(n)) {
        // l'artère interventriculaire antérieure, que l'on suit de sa base à la pointe du cœur
        const pos = m.geometry.getAttribute('position') as BufferAttribute
        const pts: Vector3[] = []
        const pas = Math.max(1, Math.floor(pos.count / 300))
        for (let k = 0; k < pos.count; k += pas) pts.push(new Vector3().fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld))
        pts.sort((a, b) => b.y - a.y)
        lad = pts
        mat.color.set('#C62A22')
      }
    })
    const b = new Box3().setFromObject(modele)
    const taille = b.getSize(new Vector3()).length()
    const centre = b.getCenter(new Vector3())
    // un trajet le long de l'artère, en tranches de hauteur égales (les sommets sont plus serrés vers la base)
    const N = 24, trajet: Vector3[] = []
    const yh = lad[0]?.y ?? centre.y, yb = lad[lad.length - 1]?.y ?? centre.y
    for (let k = 0; k < N; k++) {
      const y1 = yh - (yh - yb) * k / N, y2 = yh - (yh - yb) * (k + 1) / N
      const paquet = lad.filter((p) => p.y <= y1 && p.y >= y2)
      if (paquet.length) trajet.push(paquet.reduce((s, p) => s.add(p), new Vector3()).multiplyScalar(1 / paquet.length))
    }
    const caillot = trajet[Math.floor(trajet.length * 0.22)] ?? centre
    // la zone qu'irrigue l'artère en aval du caillot : la paroi avant, le long de l'artère, vers la pointe
    void vg; void surface
    const cible = (trajet[Math.floor(trajet.length * 0.72)] ?? centre).clone()
    return { modele, ventricules, taille, centre, trajet, caillot, cible }
  }, [scene])

  const r = c.taille * 0.05
  const NB = 18
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // il bat, un peu plus faiblement quand une partie du muscle ne se contracte plus
    const ph = (t % (60 / 80)) / (60 / 80)
    const v = Math.exp(-((ph - 0.3) ** 2) / 0.006)
    const force = 0.035 * (1 - 0.55 * (e.morte + 0.5 * e.ischemie) * (e.occlus ? 1 : 0))
    if (tout.current) { tout.current.scale.set(1, 1 - force * v, 1); tout.current.rotation.y = -0.35 + Math.sin(t * 0.15) * 0.08 }
    c.ventricules.forEach((m) => { m.emissiveIntensity = 0.35 * v })
    // le sang dans l'artère : il circule jusqu'au caillot, puis s'arrête ; il repart si on débouche
    if (flux.current) {
      const k0 = Math.floor(c.trajet.length * 0.22)
      for (let i = 0; i < NB; i++) {
        let f = ((t * 0.35 + i / NB) % 1)
        const bloque = e.occlus && !e.reperfuse
        if (bloque) f = Math.min(f, (k0 - 0.5) / c.trajet.length) * (0.6 + 0.4 * ((i * 7) % NB) / NB)
        const x = f * (c.trajet.length - 1), a = Math.floor(x), w = x - a
        const p = c.trajet[a] ?? c.centre, q = c.trajet[a + 1] ?? p
        o.position.copy(p).lerp(q, w)
        o.scale.setScalar(bloque && f * c.trajet.length > k0 - 2 ? 0.7 : 1)
        o.updateMatrix(); flux.current.setMatrixAt(i, o.matrix)
      }
      flux.current.instanceMatrix.needsUpdate = true
    }
    if (zone.current) {
      zone.current.visible = e.ischemie > 0.02
      ;(zone.current.material as MeshStandardMaterial).opacity = 0.55 + 0.15 * Math.sin(t * 3)
    }
    if (mort.current) {
      mort.current.visible = e.morte > 0.01
      mort.current.scale.set(1.25 * Math.sqrt(e.morte), 1.05 * Math.sqrt(e.morte), 0.4)
      const m = mort.current.material as MeshStandardMaterial
      m.color.set(e.cicatrice > 0.5 ? '#E9E4DA' : e.inflammation > 0.3 ? '#C9B7A8' : '#B9ADA6')
    }
  })

  const enAval = e.occlus && !e.reperfuse
  // le cœur centré sur l'origine, pour une caméra fixe (le cadrage automatique le coupait)
  const k = 5 / c.taille
  return (
    <group position={[-c.centre.x * k, -c.centre.y * k + 0.45, -c.centre.z * k]}>
    <group scale={k}>
      <group ref={tout} position={c.centre}>
        <group position={[-c.centre.x, -c.centre.y, -c.centre.z]}>
          <Amorce />
          <primitive object={c.modele} />
          <instancedMesh ref={(im) => {
            // toutes les gouttes partent du caillot : sinon, posées à l'origine, elles faussent le cadrage
            flux.current = im
            if (im && !im.userData.pret) { o.position.copy(c.caillot); o.scale.setScalar(1); o.updateMatrix(); for (let i = 0; i < NB; i++) im.setMatrixAt(i, o.matrix); im.computeBoundingBox(); im.computeBoundingSphere(); im.userData.pret = true }
          }} args={[undefined, undefined, NB]} renderOrder={8}>
            <sphereGeometry args={[c.taille * 0.008, 10, 8]} />
            <meshBasicMaterial color="#FF6B57" depthTest={false} />
          </instancedMesh>
          {e.occlus && (
            <mesh position={c.caillot} renderOrder={9}>
              <sphereGeometry args={[c.taille * (e.reperfuse ? 0.009 : 0.016), 16, 12]} />
              <meshStandardMaterial color={e.reperfuse ? '#7A8A8A' : '#3A1414'} roughness={0.6} depthTest={false} />
            </mesh>
          )}
          {/* la zone à risque : pâle, encore vivante tant qu'elle n'est pas morte */}
          <mesh ref={zone} position={c.cible} scale={[1.35, 1.15, 0.35]} renderOrder={6}>
            <sphereGeometry args={[r, 32, 20]} />
            <meshStandardMaterial color="#F4D9D2" transparent opacity={0.6} roughness={0.7} depthWrite={false} />
          </mesh>
          <mesh ref={mort} position={[c.cible.x, c.cible.y, c.cible.z + c.taille * 0.004]} renderOrder={7}>
            <sphereGeometry args={[r, 32, 20]} />
            <meshStandardMaterial color="#B9ADA6" roughness={0.85} />
          </mesh>
          {e.occlus && <Etiquette position={[c.caillot.x + c.taille * 0.17, c.caillot.y + c.taille * 0.04, c.caillot.z]} couleur={e.reperfuse ? '#2F6B3A' : '#B8431F'} fort>{e.reperfuse ? 'artère débouchée' : 'caillot : l’artère est bouchée'}</Etiquette>}
          {enAval && e.ischemie > 0.05 && <Etiquette position={[c.cible.x - c.taille * 0.2, c.cible.y + c.taille * 0.1, c.cible.z]} couleur={INK}>zone pâle : sans sang, encore vivante</Etiquette>}
          {e.morte > 0.1 && <Etiquette position={[c.cible.x + c.taille * 0.2, c.cible.y - c.taille * 0.02, c.cible.z]} couleur="#4A514E">{e.cicatrice > 0.5 ? 'cicatrice : ne se contracte pas' : 'muscle mort'}</Etiquette>}
        </group>
      </group>
    </group>
    </group>
  )
}

/* ============================================================ le corps */

function Ecg({ e }: { e: EtatInfarctus }) {
  // un battement : P, QRS, ST, T. Sus-décalage de ST quand l'artère est bouchée ; onde Q quand le muscle est mort
  const st = e.occlus && !e.reperfuse && e.m < 1440 ? 12 : e.occlus ? 3 * (1 - e.cicatrice) : 0
  const q = e.morte > 0.3 && e.m > 360 ? 9 : 0
  const tinv = e.m > 1440 ? -1 : 1
  const un = (x: number) => `L${x} 30 q4 -5 8 0 L${x + 16} 30 l2 ${q} l3 ${-26 - q} l3 ${34} l3 ${-8 - st} L${x + 40} ${30 - st} q8 ${-10 * tinv - st * 0.2} 16 ${st}`
  return (
    <svg viewBox="0 0 200 48" className="h-[44px] w-[200px] flex-none" role="img" aria-label={st > 6 ? 'ECG : segment ST surélevé' : q ? 'ECG : onde Q' : 'ECG normal'}>
      <path d={`M0 30 ${un(6)} L70 30 ${un(74)} L138 30 ${un(142)} L200 30`} fill="none" stroke={st > 6 ? '#B8431F' : INK} strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  )
}

export function Jauge({ nom, val, k, couleur, note }: { nom: string; val: string; k: number; couleur: string; note?: string }) {
  return (
    <div className="flex min-w-[150px] flex-1 flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2 text-[12px]"><span className="text-ink-muted">{nom}</span><b style={{ color: couleur }}>{val}</b></div>
      <span className="h-1.5 overflow-hidden rounded-full bg-[rgba(21,26,26,0.1)]"><span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(2, Math.min(100, k * 100))}%`, background: couleur }} /></span>
      {note && <span className="text-[11px] leading-tight text-ink-muted">{note}</span>}
    </div>
  )
}

function Corps({ e }: { e: EtatInfarctus }) {
  const vecu = !e.occlus ? 'Rien : la personne va bien.'
    : e.reperfuse ? 'La douleur cède quand le sang revient.'
    : e.douleur ? 'Douleur qui serre la poitrine, souvent vers le bras ou la mâchoire ; sueurs, essoufflement.'
    : e.cicatrice > 0.4 ? 'La douleur est passée ; le cœur pompe moins bien, l’effort essouffle plus vite.'
    : 'La douleur s’estompe, le muscle mort ne fait plus mal.'
  const tropo = e.troponine < 0.03 ? 'normale' : e.troponine < 0.4 ? 'en hausse' : e.m > 3 * 1440 ? 'en baisse' : 'très élevée'
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <p className="w-[260px] flex-none text-[13px] font-medium leading-snug text-ink">{vecu}</p>
      <div className="flex flex-col items-start"><span className="text-[11px] text-ink-muted">ECG</span><Ecg e={e} /></div>
      <Jauge nom="Fraction d’éjection" val={`${e.fe} %`} k={e.fe / 70} couleur={e.fe < 50 ? '#B8431F' : '#2F6B3A'} note="part du sang éjectée à chaque battement" />
      <Jauge nom="Troponine dans le sang" val={tropo} k={e.troponine / 1.35} couleur={e.troponine > 0.03 ? '#B8431F' : '#2F6B3A'} note="elle sort des cellules mortes" />
    </div>
  )
}

/* ============================================================ le tissu */

/** Une coupe de la paroi : l'endocarde en bas, l'épicarde en haut ; la mort monte de bas en haut. */
function Tissu({ e }: { e: EtatInfarctus }) {
  const L = 7, H = 6
  return (
    <svg viewBox="0 0 330 300" className="h-full w-full" role="img" aria-label="La paroi du ventricule en coupe : les cardiomyocytes meurent d’abord près de l’endocarde, puis le front avance vers l’épicarde ; une cicatrice remplace le muscle mort.">
      <text x="8" y="16" fontSize={12} fill="#4A514E">épicarde (dehors)</text>
      <text x="8" y="292" fontSize={12} fill="#4A514E">endocarde (côté cavité)</text>
      {Array.from({ length: H }).map((_, rg) => Array.from({ length: L }).map((__, cl) => {
        const x = 12 + cl * 44 + (rg % 2 ? 10 : 0), y = 30 + (H - 1 - rg) * 40
        // la rangée rg (0 = endocarde) meurt quand le front d'onde l'atteint
        const seuil = (rg + 0.5) / H
        const centre = Math.abs(cl - 3) < 2.6 // le centre de la zone à risque ; les bords sont nourris par des collatérales
        const morte = centre && e.morte > seuil * 0.95
        const pale = centre && !morte && e.ischemie > 0
        const cic = morte && e.cicatrice > 0.5
        if (cl === L - 1 && rg % 2) return null
        return (
          <g key={`${rg}-${cl}`}>
            {cic ? (
              <path d={`M${x} ${y + 8} q10 -6 20 0 t20 0 M${x} ${y + 16} q10 -6 20 0 t20 0 M${x} ${y + 24} q10 -6 20 0 t20 0`} fill="none" stroke="#B9B1A3" strokeWidth={2.2} />
            ) : (
              <>
                <rect x={x} y={y} width={38} height={30} rx={6} fill={morte ? '#E8E1D8' : pale ? '#F3C9BE' : '#D98C79'} stroke={morte ? '#B9ADA6' : '#98412B'} strokeWidth={0.8} />
                {/* les stries du sarcomère */}
                {!morte && [8, 15, 22, 29].map((s) => <line key={s} x1={x + s} x2={x + s} y1={y + 5} y2={y + 25} stroke="#A9523E" strokeWidth={0.8} opacity={0.45} />)}
                {!morte && <ellipse cx={x + 19} cy={y + 15} rx={5} ry={3} fill="#6A4C93" opacity={0.75} />}
              </>
            )}
            {morte && !cic && e.inflammation > 0.3 && (cl + rg) % 2 === 0 && <circle cx={x + 30} cy={y + 8} r={5} fill="#E3B53E" stroke="#8C6A10" strokeWidth={0.8} />}
          </g>
        )
      }))}
    </svg>
  )
}

/* ============================================================ la cellule */

function Cellule({ e }: { e: EtatInfarctus }) {
  const dansZone = e.occlus
  const morte = dansZone && e.morte > 0.5
  const sansO2 = dansZone && !e.reperfuse && !morte
  const atp = !dansZone ? 1 : morte ? 0 : e.reperfuse ? 0.85 : Math.max(0.12, 1 - lisse(0, 15, e.m) * 0.85)
  const ca = morte ? 1 : sansO2 ? lisse(5, 30, e.m) * 0.8 : 0.1
  const phrase = !dansZone ? 'Le sang apporte l’oxygène : les mitochondries font l’ATP qui fait battre la cellule.'
    : e.reperfuse && !morte ? 'Le sang revient : les mitochondries refont de l’ATP, la cellule reprend vie.'
    : morte ? 'La membrane cède : la cellule meurt et sa troponine passe dans le sang, où on la dose.'
    : 'Sans oxygène, les mitochondries ne font plus d’ATP ; les pompes s’arrêtent, le calcium s’accumule. Encore réversible.'
  return (
    <div className="flex h-full items-center gap-4 max-[1023px]:flex-col max-[1023px]:items-stretch">
      <svg viewBox="0 0 300 120" className="h-full max-h-[130px] w-[300px] flex-none max-[1023px]:h-auto max-[1023px]:w-full" role="img" aria-label={phrase}>
        <rect x="6" y="14" width="230" height="92" rx="22" fill={morte ? '#E8E1D8' : sansO2 ? '#F0C2B6' : '#D98C79'} stroke={morte ? '#B9ADA6' : '#98412B'} strokeWidth={1.2} strokeDasharray={morte ? '6 5' : undefined} />
        {[[50, 40], [110, 76], [170, 40], [80, 84], [190, 82]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx={17} ry={7} fill={atp > 0.6 ? '#7FB08A' : atp > 0.2 ? '#B9C7AE' : '#B5B2AA'} stroke="#4E7A38" strokeWidth={0.8} />
        ))}
        {Array.from({ length: Math.round(ca * 16) }).map((_, i) => <circle key={i} cx={22 + ((i * 53) % 200)} cy={26 + ((i * 37) % 70)} r={2.6} fill="#E3B53E" />)}
        <ellipse cx="140" cy="58" rx="13" ry="7" fill="#6A4C93" opacity={morte ? 0.25 : 0.8} />
        {/* le capillaire, à droite : la troponine y passe quand la cellule meurt */}
        <rect x="252" y="8" width="40" height="104" rx="18" fill="#F6D7D2" stroke="#C24A3A" strokeWidth={1} />
        {(dansZone && !e.reperfuse ? [] : [0, 1, 2]).map((k) => <ellipse key={k} cx={272} cy={28 + k * 32} rx={9} ry={5} fill="#C8322A" />)}
        {morte && [0, 1, 2, 3].map((k) => <circle key={k} cx={240 + k * 9} cy={44 + k * 10} r={3.4} fill={CORAIL} />)}
        <text x="10" y="10" fontSize={11} fill="#4A514E">cardiomyocyte</text>
      </svg>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-[13px] leading-snug text-ink">{phrase}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-muted">
          <span><b style={{ color: atp > 0.6 ? '#2F6B3A' : '#B8431F' }}>ATP {Math.round(atp * 100)} %</b></span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#E3B53E]" />calcium</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: CORAIL }} />troponine</span>
          <span><span className="mr-1 inline-block h-2 w-3 rounded-full bg-[#7FB08A]" />mitochondrie</span>
        </div>
      </div>
    </div>
  )
}

/* ============================================================ la planche */

export function Bande({ n, titre, children, className = '' }: { n: string; titre: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`relative flex min-w-0 flex-col rounded-[3px] border border-hairline bg-canvas px-3 pb-2 pt-2 shadow-[0_2px_10px_rgba(21,26,26,0.05)] ${className}`}>
      <h3 className="mb-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-muted"><span className="text-[#B8431F]">{n}</span> · {titre}</h3>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  )
}

export function Infarctus4({ u, reperfU }: { u: number; reperfU: number | null }) {
  const e = etatInfarctus(u, reperfU)
  return (
    <div className="flex h-full w-full flex-col gap-2 max-[1023px]:h-auto">
      <Bande n="1" titre="Le corps : ce que vit la personne" className="flex-none"><Corps e={e} /></Bande>
      <div className="flex min-h-0 flex-1 gap-2 max-[1023px]:flex-col">
        <Bande n="2" titre="Le cœur, en 3D" className="flex-[1.35] max-[1023px]:h-[340px] max-[1023px]:flex-none">
          <Stage3D className="h-full w-full" shadows={false} fit={false} camera={[0.2, 0.7, 5.4]} maxDistance={30}><Coeur e={e} /></Stage3D>
        </Bande>
        <Bande n="3" titre="Le tissu : la paroi en coupe" className="flex-1 max-[1023px]:h-[320px] max-[1023px]:flex-none">
          <Illustre><Tissu e={e} /></Illustre>
        </Bande>
      </div>
      <Bande n="4" titre="La cellule : le mécanisme" className="h-[150px] flex-none max-[1023px]:h-auto">
        <Cellule e={e} />
      </Bande>
      <span className="sr-only">{`${lireTemps(u)} ; ${Math.round(e.morte * 100)} % de la zone à risque est morte`}</span>
    </div>
  )
}
