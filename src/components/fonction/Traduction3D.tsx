import { memo, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Color, CylinderGeometry, InstancedMesh, Object3D, Vector3, type Group } from 'three'
import { Etiquette, Proteine, materiau } from '@/components/Fourche3D'
import { Perle, Soupe, horlogeMol, lisse } from '@/components/fonction/KitMolecules'

/**
 * La traduction, au niveau moléculaire (proportions approchées : les codons
 * sont un peu écartés pour qu'on les lise).
 *
 * La petite sous-unité, chargée de l'ARNt initiateur (méthionine), se pose
 * près de la coiffe et glisse jusqu'au premier AUG ; la grande sous-unité la
 * rejoint. À chaque cycle, un ARNt chargé entre au site A, la grande sous-unité
 * transfère la chaîne du site P sur l'acide aminé du site A (c'est l'ARN du
 * ribosome qui catalyse), puis le ribosome avance d'un codon. Au codon stop, un
 * facteur de libération entre au site A et la protéine est relâchée.
 *
 * Option : une protéine du cytoplasme, ou une protéine destinée à la membrane
 * ou au Golgi, que la particule SRP amène, ribosome compris, sur le réticulum.
 *
 * Sources : Hinnebusch 2014 (le balayage jusqu'à l'AUG) ; Nissen et al. 2000
 * (le site actif de la grande sous-unité est de l'ARN) ; Akopian et al. 2013
 * (la particule SRP).
 */

const S = 3.2                      // écart entre deux codons dans la scène
const NT = S / 3
const AMORCE = 12                  // nucléotides avant l'AUG
const SEQ = 'GCCGCCACCAUGGCUAAAGGUUUCUGGAUUCCAGAAUAAGCAGCCGCUUGAAAA'
const STOP = 9                     // index du codon UAA (0 = AUG)
const COUL: Record<string, string> = { A: '#E0703A', U: '#E9B949', G: '#3E8F84', C: '#5E86C2' }
const AA = ['#7B5EA7', '#E0703A', '#3E8F84', '#C8453A', '#5E86C2', '#E2B23A', '#9C86C2', '#5FA79A']
const mrnaX = (c: number) => -(AMORCE + 3 * c + 1) * NT   // décalage qui met le codon c au site P

/** Un ARN de transfert simplifié : un corps, un coude, l'anticodon en bas, l'acide aminé en haut. */
function ARNt({ refExt, charge = true, couleurAA = '#7B5EA7' }: { refExt: React.MutableRefObject<Group | null>; charge?: boolean; couleurAA?: string }) {
  const mat = useMemo(() => materiau('#7FA2D6'), [])
  return (
    <group ref={(g) => { refExt.current = g }}>
      <mesh material={mat} position={[0, -1.6, 0]}><cylinderGeometry args={[0.8, 0.8, 6.2, 10]} /></mesh>
      <mesh material={mat} position={[-1.3, 0.6, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.7, 0.7, 2.8, 10]} /></mesh>
      <mesh material={mat} position={[0, -4.9, 0]}><sphereGeometry args={[0.95, 12, 10]} /></mesh>
      {charge && <Perle c={couleurAA} r={0.85} position={[0, 2.4, 0]} />}
    </group>
  )
}

export const Traduction3D = memo(function Traduction3D({ etape, reticulum }: { etape: number; reticulum: boolean }) {
  const arnm = useRef<Group>(null)
  const petite = useRef<Group>(null)
  const grande = useRef<Group>(null)
  const tP = useRef<Group | null>(null)
  const tA = useRef<Group | null>(null)
  const efTu = useRef<Group>(null)
  const rf = useRef<Group>(null)
  const chaine = useRef<Group>(null)
  const srp = useRef<Group>(null)
  const bases = useRef<InstancedMesh>(null)

  const n = SEQ.length
  const geoBase = useMemo(() => new CylinderGeometry(0.22, 0.22, 1.6, 6), [])
  const remplir = (im: InstancedMesh | null) => {
    if (!im || im.userData.ok) return
    const o = new Object3D(); const col = new Color()
    for (let i = 0; i < n; i++) {
      o.position.set(i * NT, 0.8, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix)
      col.set(COUL[SEQ[i]] ?? '#999'); im.setColorAt(i, col)
    }
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    im.userData.ok = true
  }
  const matDos = useMemo(() => materiau('#C8453A'), [])
  // le tunnel de sortie, puis le cytoplasme ou le translocon du réticulum
  const tunnel = useMemo(() => new CatmullRomCurve3(reticulum
    ? [new Vector3(0, 3, 0), new Vector3(-0.5, 7, -1), new Vector3(0.5, 11, -1), new Vector3(1.5, 14, 0), new Vector3(1.5, 18, 0), new Vector3(1, 24, 0)]
    : [new Vector3(0, 3, 0), new Vector3(-0.5, 9, -1), new Vector3(0.5, 14, -1), new Vector3(4, 18, 1), new Vector3(10, 20, 2), new Vector3(16, 19, 2)]), [reticulum])
  const N_AA = 14

  useFrame(() => {
    const { p } = horlogeMol
    const e = etape
    // l'ARN messager : AUG au site P, puis un codon plus loin, puis le stop au site A
    const c = e < 4 ? 0 : e === 4 ? lisse(p) : STOP - 1
    if (arnm.current) arnm.current.position.x = mrnaX(c)
    // la petite sous-unité glisse depuis la coiffe ; à la fin, les sous-unités se séparent
    const fin = e === 5 ? lisse((p - 0.55) / 0.45) : 0
    if (petite.current) petite.current.position.set(e === 0 ? -26 * (1 - lisse(p)) : 0, -9.5 - 6 * fin, -13)
    if (grande.current) {
      grande.current.visible = e >= 1
      const y = e === 1 ? 26 * (1 - lisse(p)) : 0
      grande.current.position.set(0, 3.5 + y + 8 * fin, -14)
    }
    // l'ARNt initiateur voyage avec la petite sous-unité, puis passe au site E
    if (tP.current) {
      const x = e === 0 ? -26 * (1 - lisse(p)) : e === 4 ? -S * lisse(p) : 0
      const part = e === 4 ? lisse((p - 0.6) / 0.4) : 0
      tP.current.position.set(x - 6 * part, -0.4 + 10 * part, 0.5 + 4 * part)
      tP.current.visible = e < 5 && !(e === 4 && p > 0.97)
    }
    if (tA.current) {
      const arrive = e === 2 ? lisse(p) : e >= 3 ? 1 : 0
      const x = e === 4 ? S - S * lisse(p) : e === 5 ? 0 : S
      tA.current.visible = e >= 2
      tA.current.position.set(x + 16 * (1 - arrive), -0.4 + 16 * (1 - arrive) + 10 * fin, 0.5 + 6 * (1 - arrive))
      const aa = tA.current.children[3]
      if (aa) aa.visible = e === 2 || (e === 3 && p < 0.5)
    }
    if (efTu.current) {
      efTu.current.visible = e === 2 && p < 0.85
      if (tA.current) efTu.current.position.copy(tA.current.position).add(new Vector3(2.4, 2.6, 1.2))
    }
    if (rf.current) {
      rf.current.visible = e === 5
      rf.current.position.set(S + 12 * (1 - lisse(p * 2.2)), -0.4 + 12 * (1 - lisse(p * 2.2)), 0.5)
    }
    // la chaîne : le dernier acide aminé est au sommet de l'ARNt qui la porte
    const g = chaine.current
    if (g) {
      const nb = e <= 2 ? 1 : e <= 4 ? 2 : N_AA
      const surA = e === 3 ? lisse((p - 0.3) / 0.4) : 0
      const ancreX = e === 4 ? S * (1 - lisse(p)) : surA * S
      const lache = e === 5 ? lisse((p - 0.35) / 0.4) : 0
      const debut = e === 0 ? -26 * (1 - lisse(p)) : 0
      g.children.forEach((m, j) => {
        m.visible = j < nb
        const q = tunnel.getPointAt(Math.min(1, j * 0.07))
        const poids = Math.max(0, 1 - j * 0.35)
        m.position.set(q.x + (ancreX + debut) * poids + 3 * lache, q.y - 0.6 + 12 * lache, q.z + 2 * lache)
      })
    }
    if (srp.current) {
      srp.current.visible = reticulum && (e === 2 || e === 3)
    }
  })

  const actif = (k: number) => etape === k
  return (
    <group scale={0.15} position={[0.4, -0.6, 0]}>
      {/* l'ARN messager : un brin, ses bases colorées, la coiffe à gauche */}
      <group ref={arnm} position={[mrnaX(0), -6.6, 1.5]}>
        <mesh material={matDos} position={[(n * NT) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.32, 0.32, n * NT, 8]} /></mesh>
        <instancedMesh ref={(im) => { bases.current = im; remplir(im) }} args={[geoBase, undefined, n]}><meshStandardMaterial roughness={0.5} /></instancedMesh>
        <Perle c="#E2B23A" r={1} position={[-0.8, 0, 0]} />
        <Etiquette position={[(AMORCE + 1) * NT, -2.6, 0]} actif={actif(0) || actif(1)}>AUG · départ</Etiquette>
        <Etiquette position={[(AMORCE + 3 * STOP + 1) * NT, -2.6, 0]} actif={actif(5)}>UAA · stop</Etiquette>
        <Etiquette position={[-2, -2.6, 0]} actif={actif(0)}>coiffe</Etiquette>
      </group>
      <group ref={petite}>
        <Proteine c={actif(0) ? '#C9A27A' : '#D9C2A0'} n={12} r={7.5} seed={51} />
        <Etiquette position={[0, -7.5, 12]} actif={actif(0)}>petite sous-unité</Etiquette>
      </group>
      {etape >= 1 && (
        <group ref={grande}>
          <Proteine c={actif(3) ? '#B88A5E' : '#C9A27A'} n={15} r={10} seed={53} />
          <Etiquette position={[-10, 8, 12]} actif={actif(1) || actif(3)}>grande sous-unité</Etiquette>
        </group>
      )}
      <ARNt refExt={tP} charge={false} />
      <ARNt refExt={tA} couleurAA={AA[1]} />
      <group ref={efTu}><Proteine c="#3E8F84" n={5} r={1.8} seed={57} /></group>
      <group ref={rf}><Proteine c="#E0703A" n={6} r={2.2} seed={59} /></group>
      <group ref={chaine}>
        {Array.from({ length: N_AA }, (_, j) => <Perle key={j} c={AA[j % AA.length]} r={0.85} />)}
      </group>
      {/* le réticulum : membrane, translocon, et la SRP qui a amené le ribosome */}
      {reticulum && (
        <group>
          <mesh position={[0, 14.2, -2]}><boxGeometry args={[110, 1.1, 34]} /><meshStandardMaterial color="#E9B949" roughness={0.7} /></mesh>
          <mesh position={[0, 16, -2]}><boxGeometry args={[110, 1.1, 34]} /><meshStandardMaterial color="#E9B949" roughness={0.7} /></mesh>
          <mesh position={[1.5, 15.1, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[2.4, 0.9, 10, 24]} /><meshStandardMaterial color="#5FA79A" roughness={0.5} /></mesh>
          <Etiquette position={[-24, 18.5, 0]} actif={false}>membrane du réticulum</Etiquette>
          <Etiquette position={[9, 19, 0]} actif={actif(3) || actif(4)}>translocon</Etiquette>
          {(etape === 2 || etape === 3) && (
            <group ref={srp} position={[11, 7, 3]}>
              <Proteine c="#D9878A" n={7} r={2.6} seed={61} />
              <Etiquette position={[4, -3, 0]} actif>particule SRP</Etiquette>
            </group>
          )}
        </group>
      )}
      <Soupe n={70} couleur="#9C86C2" r={0.35} graine={3} />
      <Etiquette position={[-S - 1, -1, 5]} actif={actif(4)}>E</Etiquette>
      <Etiquette position={[0, -1, 5]} actif={actif(1) || actif(3)}>P</Etiquette>
      <Etiquette position={[S + 1, -1, 5]} actif={actif(2) || actif(5)}>A</Etiquette>
      {etape === 2 && <Etiquette position={[18, 16, 6]} actif>ARNt chargé · facteur d’élongation</Etiquette>}
      {etape === 3 && <Etiquette position={[-9, 4, 6]} actif>liaison peptidique</Etiquette>}
      {etape === 5 && <Etiquette position={[15, 9, 2]} actif>facteur de libération</Etiquette>}
      {etape >= 3 && <Etiquette position={reticulum ? [-8, 23, 0] : [16, 22, 2]} actif={actif(5)}>{reticulum ? 'chaîne · entre dans le réticulum' : 'chaîne · sort dans le cytoplasme'}</Etiquette>}
    </group>
  )
})
