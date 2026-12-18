import { memo, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Quaternion, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { Etiquette, Proteine, materiau } from '@/components/Fourche3D'
import { Perle, Soupe, horlogeMol, lisse } from '@/components/fonction/KitMolecules'

/**
 * La maturation d'une glycoprotéine, au niveau moléculaire (proportions
 * approchées). Les sucres suivent les couleurs de la nomenclature des glycanes
 * (SNFG) : N-acétylglucosamine bleu foncé, mannose vert, glucose bleu clair,
 * galactose jaune, acide sialique violet, fucose rouge ; le phosphate en orange.
 *
 * 1. Dans le réticulum, l'oligosaccharyltransférase (OST) pose en bloc
 *    Glc3Man9GlcNAc2 sur une asparagine d'un site N-X-S/T.
 * 2. Les glucosidases retirent les glucoses ; la calnexine retient la protéine
 *    tant qu'elle n'est pas bien repliée.
 * 3. Golgi cis : des mannosidases taillent le bouquet.
 * 4. Les enzymes du lysosome reçoivent le mannose-6-phosphate.
 * 5. Golgi médian et trans : on ajoute GlcNAc, galactose, acide sialique, fucose.
 * 6. Réseau trans : tri dans des vésicules ; la proinsuline (sans site de
 *    glycosylation) est coupée dans le grain de sécrétion.
 *
 * Sources : Aebi 2013 (N-glycosylation dans le réticulum) ; Braulke &
 * Bonifacino 2009 (le mannose-6-phosphate) ; Steiner 2011 (la proinsuline).
 */

type Noeud = { k: string; pos: [number, number]; c: string; parent?: string; quand: (e: number, p: number, o: number) => boolean }

const GLCNAC = '#2F6DB5', MAN = '#2E9C5A', GLC = '#7FB6E6', GAL = '#E9C23A', SIA = '#9B4E9E', FUC = '#D9443A', PHOS = '#E0703A'

const arrive = (e: number, p: number) => e > 0 || p > 0.35
const sansGlc = (e: number, p: number) => e > 1 || (e === 1 && p > 0.45)
const taille = (e: number, p: number, o: number) => o === 0 && (e > 2 || (e === 2 && p > 0.35))
const ajoute = (seuil: number) => (e: number, p: number, o: number) => o === 0 && (e > 4 || (e === 4 && p > seuil))

const NOEUDS: Noeud[] = [
  { k: 'g1', pos: [0, 4], c: GLCNAC, quand: arrive },
  { k: 'g2', pos: [0, 5.6], c: GLCNAC, parent: 'g1', quand: arrive },
  { k: 'm0', pos: [0, 7.2], c: MAN, parent: 'g2', quand: arrive },
  { k: 'a1', pos: [-1.8, 8.6], c: MAN, parent: 'm0', quand: arrive },
  { k: 'a2', pos: [-2.8, 10.1], c: MAN, parent: 'a1', quand: (e, p, o) => arrive(e, p) && !taille(e, p, o) },
  { k: 'a3', pos: [-3.4, 11.7], c: MAN, parent: 'a2', quand: (e, p, o) => arrive(e, p) && !taille(e, p, o) },
  { k: 'c1', pos: [-3.6, 13.3], c: GLC, parent: 'a3', quand: (e, p) => arrive(e, p) && !sansGlc(e, p) },
  { k: 'c2', pos: [-3.8, 14.9], c: GLC, parent: 'c1', quand: (e, p) => arrive(e, p) && !sansGlc(e, p) },
  { k: 'c3', pos: [-4, 16.5], c: GLC, parent: 'c2', quand: (e, p) => arrive(e, p) && !sansGlc(e, p) },
  { k: 'b0', pos: [1.8, 8.6], c: MAN, parent: 'm0', quand: arrive },
  { k: 'b1', pos: [1.1, 10.2], c: MAN, parent: 'b0', quand: (e, p, o) => arrive(e, p) && !taille(e, p, o) },
  { k: 'b2', pos: [0.8, 11.8], c: MAN, parent: 'b1', quand: (e, p, o) => arrive(e, p) && !taille(e, p, o) },
  { k: 'b3', pos: [3.0, 10.1], c: MAN, parent: 'b0', quand: (e, p, o) => arrive(e, p) && !taille(e, p, o) },
  { k: 'b4', pos: [3.6, 11.7], c: MAN, parent: 'b3', quand: (e, p, o) => arrive(e, p) && !taille(e, p, o) },
  { k: 'ph1', pos: [-4.7, 12.5], c: PHOS, parent: 'a3', quand: (e, p, o) => o === 1 && (e > 3 || (e === 3 && p > 0.4)) },
  { k: 'ph2', pos: [4.9, 12.5], c: PHOS, parent: 'b4', quand: (e, p, o) => o === 1 && (e > 3 || (e === 3 && p > 0.6)) },
  { k: 'n1', pos: [-3.0, 10.0], c: GLCNAC, parent: 'a1', quand: ajoute(0.12) },
  { k: 'n2', pos: [3.0, 10.0], c: GLCNAC, parent: 'b0', quand: ajoute(0.2) },
  { k: 'ga1', pos: [-3.7, 11.5], c: GAL, parent: 'n1', quand: ajoute(0.4) },
  { k: 'ga2', pos: [3.7, 11.5], c: GAL, parent: 'n2', quand: ajoute(0.45) },
  { k: 's1', pos: [-4.2, 13.0], c: SIA, parent: 'ga1', quand: ajoute(0.7) },
  { k: 's2', pos: [4.2, 13.0], c: SIA, parent: 'ga2', quand: ajoute(0.75) },
  { k: 'fu', pos: [1.5, 3.7], c: FUC, parent: 'g1', quand: ajoute(0.55) },
]

/** Un sucre et son lien vers son parent ; grossit ou fond selon `quand`. */
function Sucre({ n, refs }: { n: Noeud; refs: React.MutableRefObject<Record<string, Group | null>> }) {
  const parent = NOEUDS.find((x) => x.k === n.parent)
  const de = new Vector3(...(parent?.pos ?? [0, 2.6]), 0)
  const a = new Vector3(...n.pos, 0)
  const milieu = de.clone().add(a).multiplyScalar(0.5)
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), a.clone().sub(de).normalize())
  const mat = useMemo(() => materiau(n.c, { roughness: 0.45 }), [n.c])
  const lien = useMemo(() => materiau('#8A8F8C'), [])
  return (
    <group ref={(g) => { refs.current[n.k] = g }} position={a.toArray()} scale={0.001}>
      <mesh material={lien} position={milieu.clone().sub(a).toArray()} quaternion={q}><cylinderGeometry args={[0.12, 0.12, de.distanceTo(a), 6]} /></mesh>
      <mesh material={mat}><sphereGeometry args={[0.62, 16, 12]} /></mesh>
    </group>
  )
}

const MEMBRANE = ['#E9B949', '#E9B949', '#D9A441', '#D9A441', '#C98A5A', '#B87A50']
const LIEU = ['réticulum', 'réticulum', 'Golgi cis', 'Golgi cis', 'Golgi médian et trans', 'réseau trans du Golgi']

export const GolgiMoleculaire3D = memo(function GolgiMoleculaire3D({ etape, option }: { etape: number; option: number }) {
  const refs = useRef<Record<string, Group | null>>({})
  const glyco = useRef<Group>(null)
  const ves = useRef<Mesh>(null)
  const pepC = useRef<Group>(null)
  const recep = useRef<Group>(null)
  const mats = useRef<MeshStandardMaterial[]>([])
  const proinsuline = option === 2

  // la proinsuline : chaîne B (haut), peptide C (boucle), chaîne A (bas)
  const chaines = useMemo(() => {
    const B = Array.from({ length: 8 }, (_, i) => [-4 + i, 1.6] as [number, number])
    const A = Array.from({ length: 6 }, (_, i) => [-3 + i, -0.6] as [number, number])
    const C = Array.from({ length: 11 }, (_, i) => {
      const th = 0.4 - ((i + 0.5) / 11) * (Math.PI + 0.6)
      return [4.6 * Math.cos(th), -1.6 + 2.8 * Math.sin(th)] as [number, number]
    })
    return { A, B, C }
  }, [])

  useFrame(() => {
    const { p } = horlogeMol
    const e = etape
    for (const n of NOEUDS) {
      const g = refs.current[n.k]
      if (!g) continue
      const cible = !proinsuline && n.quand(e, p, option) ? 1 : 0.001
      const s = g.scale.x + (cible - g.scale.x) * 0.12
      g.scale.setScalar(s)
      g.visible = s > 0.01
    }
    mats.current.forEach((m) => m.color.set(MEMBRANE[e] ?? '#E9B949'))
    // le tri : la protéine part dans une vésicule (étape 6)
    const part = e === 5 ? lisse(p * 1.6) : 0
    if (ves.current) { ves.current.visible = e === 5; ves.current.scale.setScalar(0.2 + 0.8 * part) }
    if (glyco.current) glyco.current.position.y = (option === 0 ? -2.2 : 0) + (e === 5 ? 3 * lisse((p - 0.5) / 0.5) : 0)
    if (pepC.current) {
      const coupe = e === 5 ? lisse((p - 0.45) / 0.4) : 0
      pepC.current.position.set(5 * coupe, 4 * coupe, 3 * coupe)
      pepC.current.visible = coupe < 0.98
    }
    if (recep.current) { recep.current.visible = option === 1 && e === 5 }
  })

  const actif = (k: number) => etape === k
  const enzyme: [string, [number, number, number], string][] = [
    ['OST · pose le bloc sur une asparagine (N-X-S/T)', [-7, 4, 2], '#3E8F84'],
    ['glucosidases · calnexine (contrôle du repli)', [-8, 15, 2], '#5E86C2'],
    [option === 0 ? 'mannosidases · taillent le bouquet' : 'mannosidases', [6.5, 13, 2], '#7B5EA7'],
    [option === 1 ? 'phosphotransférase · étiquette M6P' : 'phosphotransférase · ne la reconnaît pas', [-8, 13, 2], '#E0703A'],
    ['glycosyltransférases · ajoutent un sucre à la fois', [7.5, 14, 2], '#9C86C2'],
    [option === 0 ? 'vésicule vers la membrane' : option === 1 ? 'récepteur du M6P · vésicule vers le lysosome' : 'convertases · coupent la proinsuline', [-9, 9, 2], '#C8453A'],
  ]
  const [texte, pos, coul] = enzyme[etape] ?? enzyme[0]
  return (
    <group scale={0.24} position={[0.2, -1.2, 0]}>
      {/* la membrane de la citerne : le côté lumière (intérieur) est en haut */}
      {[-5.4, -6.8].map((y, i) => (
        <mesh key={i} position={[0, y, -2]}><boxGeometry args={[70, 1, 14]} />
          <meshStandardMaterial ref={(m) => { if (m) mats.current[i] = m }} color="#E9B949" roughness={0.7} />
        </mesh>
      ))}
      <Etiquette position={[-20, -4, 4]} actif={false}>{`membrane · ${LIEU[etape] ?? ''}`}</Etiquette>
      <group ref={glyco}>
        {proinsuline ? (
          <group position={[0, 1, 0]}>
            {chaines.B.map((v, i) => <Perle key={'b' + i} c="#E9B949" r={0.55} position={[v[0], v[1], 0]} />)}
            {chaines.A.map((v, i) => <Perle key={'a' + i} c="#E0703A" r={0.55} position={[v[0], v[1], 0]} />)}
            {[-1.5, 1.2].map((x) => <mesh key={x} position={[x, 0.5, 0]}><cylinderGeometry args={[0.1, 0.1, 2.2, 6]} /><meshStandardMaterial color="#C9A227" /></mesh>)}
            <group ref={pepC}>
              {chaines.C.map((v, i) => <Perle key={'c' + i} c="#9AA3A0" r={0.5} position={[v[0], v[1], 0.4]} />)}
              <Etiquette position={[4.5, -3.5, 0]} actif={actif(5)}>peptide C</Etiquette>
            </group>
            <Etiquette position={[-6.5, 2.6, 0]} actif={false}>chaîne B</Etiquette>
            <Etiquette position={[-6, -0.8, 0]} actif={false}>chaîne A</Etiquette>
          </group>
        ) : (
          <group>
            <group position={[0, option === 0 ? -1 : 0, 0]}>
              <Proteine c={option === 0 ? '#E8A890' : '#D9878A'} n={11} r={option === 0 ? 3.6 : 3.2} seed={option === 0 ? 71 : 73} />
            </group>
            {NOEUDS.map((n) => <Sucre key={n.k} n={n} refs={refs} />)}
            <Etiquette position={[6.5, 1.5, 2]} actif={false}>{option === 0 ? 'SGLT1 · protéine de membrane' : 'enzyme du lysosome'}</Etiquette>
            <Etiquette position={[0, 18.5, 0]} actif={actif(0) || actif(4)}>glycane lié à l’asparagine</Etiquette>
          </group>
        )}
      </group>
      {!(proinsuline && etape < 5) && (
        <group position={pos}>
          <Proteine c={coul} n={7} r={2.2} seed={80 + etape} />
          <Etiquette position={[0, 3.4, 0]} actif>{texte}</Etiquette>
        </group>
      )}
      {proinsuline && etape < 5 && <Etiquette position={[0, 9, 0]} actif>{etape === 0 ? 'pas de site N-X-S/T : pas de bouquet de sucres' : 'la proinsuline traverse sans sucres'}</Etiquette>}
      <group ref={recep} position={[0, -4.6, 0]}><Proteine c="#7B5EA7" n={6} r={2} seed={91} /></group>
      <mesh ref={ves} position={[0, 4, 0]}><sphereGeometry args={[11, 32, 24]} /><meshPhysicalMaterial color="#F3E3C8" transparent opacity={0.18} roughness={0.3} depthWrite={false} /></mesh>
      <Soupe n={60} couleur="#C9A227" r={0.3} boite={[60, 36, 20]} graine={5} />
    </group>
  )
})
