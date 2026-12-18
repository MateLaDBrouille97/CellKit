import { useMemo } from 'react'
import { CatmullRomCurve3, DoubleSide, Vector3 } from 'three'
import { Stage3D } from '@/components/Stage3D'
import { Amorce, Etiquette } from '@/components/cortex/Cortex3D'

/**
 * Du gène à la protéine, en quatre temps, dans le noyau puis le cytoplasme :
 *  1. l'ARN polymérase II recopie le gène en ARN pré-messager (exons et introns) ;
 *  2. le spliceosome retire chaque intron en lasso et soude les exons
 *     (Wilkinson et al. 2020, doi:10.1146/annurev-biochem-091719-064225) ;
 *     sauter l'exon 3, c'est l'épissage alternatif (Lee & Rio 2015,
 *     doi:10.1146/annurev-biochem-060614-034316) ;
 *  3. une coiffe à l'avant, une queue poly-A à l'arrière, puis l'ARNm sort par un pore ;
 *  4. un ribosome lit l'ARNm trois lettres à la fois, et la chaîne d'acides aminés s'allonge.
 * Les introns ne comptent qu'ici : la réplication, elle, copie tout l'ADN.
 */

interface Morceau { nom: string; long: number; couleur: string; exon: boolean }
export const GENE: Morceau[] = [
  { nom: 'exon 1', long: 2, couleur: '#3E7CB1', exon: true },
  { nom: 'intron', long: 1.8, couleur: '#B8B3AA', exon: false },
  { nom: 'exon 2', long: 1.8, couleur: '#E3B53E', exon: true },
  { nom: 'intron', long: 2.2, couleur: '#B8B3AA', exon: false },
  { nom: 'exon 3', long: 1.4, couleur: '#D4542A', exon: true },
  { nom: 'intron', long: 1.4, couleur: '#B8B3AA', exon: false },
  { nom: 'exon 4', long: 1.6, couleur: '#4E7A38', exon: true },
]
const X0 = -10.5
const Y_ADN = 3.2
const X_PORE = 8
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const lisse = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Un bout de tube droit entre deux x, à une hauteur et une profondeur données. */
function Tube({ x0, x1, y, z = 0, r, couleur, opacite = 1 }: { x0: number; x1: number; y: number; z?: number; r: number; couleur: string; opacite?: number }) {
  const l = x1 - x0
  if (l <= 0.01) return null
  return (
    <mesh position={[(x0 + x1) / 2, y, z]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[r, r, l, 12]} />
      <meshStandardMaterial color={couleur} roughness={0.45} transparent={opacite < 1} opacity={opacite} />
    </mesh>
  )
}

function Adn() {
  const brins = useMemo(() => [0, Math.PI].map((ph) => new CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => {
    const x = X0 - 1.5 + i * 0.2
    return new Vector3(x, Y_ADN + Math.cos(x * 1.85 + ph) * 0.5, Math.sin(x * 1.85 + ph) * 0.5)
  }))), [])
  return (
    <group>
      {brins.map((c, i) => <mesh key={i}><tubeGeometry args={[c, 240, 0.1, 6, false]} /><meshStandardMaterial color="#6F7774" roughness={0.5} /></mesh>)}
      {/* le gène, repéré sur l'ADN : exons en couleur, introns en gris */}
      {(() => { let x = X0; return GENE.map((m, i) => { const a = x; x += m.long; return <Tube key={i} x0={a + 0.05} x1={x - 0.05} y={Y_ADN} r={0.62} couleur={m.couleur} opacite={0.22} /> }) })()}
    </group>
  )
}

/** Un gros complexe protéique : des sphères mêlées. */
function Complexe({ position, couleur, r = 1, opacite = 0.75 }: { position: [number, number, number]; couleur: string; r?: number; opacite?: number }) {
  const bosses = useMemo(() => Array.from({ length: 9 }, (_, i) => [Math.sin(i * 2.3) * 0.5, Math.cos(i * 1.7) * 0.45, Math.sin(i * 3.1) * 0.4, 0.55 + 0.25 * Math.abs(Math.sin(i * 1.3))]), [])
  return (
    <group position={position} scale={r}>
      {bosses.map(([x, y, z, s], i) => <mesh key={i} position={[x, y, z]}><sphereGeometry args={[s, 16, 12]} /><meshPhysicalMaterial color={couleur} roughness={0.5} transparent opacity={opacite} depthWrite={opacite >= 1} /></mesh>)}
    </group>
  )
}

function Ribosome({ x, y }: { x: number; y: number }) {
  return (
    <group position={[x, y, 0]}>
      <mesh position={[0, 0.85, 0]} scale={[1.25, 0.95, 1.05]}><sphereGeometry args={[1, 24, 18]} /><meshPhysicalMaterial color="#8C6BB8" roughness={0.5} transparent opacity={0.82} /></mesh>
      <mesh position={[0, -0.55, 0]} scale={[1.05, 0.6, 0.9]}><sphereGeometry args={[1, 24, 18]} /><meshPhysicalMaterial color="#B7A2DA" roughness={0.5} transparent opacity={0.82} /></mesh>
    </group>
  )
}

export function GeneProteine3D({ etape, p, option }: { etape: number; p: number; option: number }) {
  return (
    <Stage3D className="h-full w-full" shadows={false} fit={false} camera={[0.5, 2, 29]} maxDistance={55}>
      <GeneProteineScene etape={etape} p={p} option={option} />
    </Stage3D>
  )
}

/** La scène seule, sans son canevas : pour la mettre dans une loupe. */
export function GeneProteineScene({ etape, p, option }: { etape: number; p: number; option: number }) {
  const saute = option === 1
  // les morceaux qui partent à l'épissage, par groupe (un lasso par groupe)
  const groupes: number[][] = saute ? [[1], [3, 4, 5]] : [[1], [3], [5]]
  const qDe = (i: number) => {
    if (etape < 1) return 0
    if (etape > 1) return groupes.some((g) => g.includes(i)) ? 1 : 0
    const k = groupes.findIndex((g) => g.includes(i))
    return k < 0 ? 0 : clamp(p * groupes.length - k)
  }
  // la disposition de l'ARN : chaque morceau garde sa place, moins ce qui a été retiré avant lui
  const disposition = () => {
    let x = X0
    return GENE.map((m, i) => {
      const q = qDe(i)
      const garde = 1 - lisse(0.45, 1, q)
      const a = x; x += m.long * garde
      return { ...m, i, a, b: x, q }
    })
  }
  const arn = disposition()
  const fin = arn[arn.length - 1].b
  // transcription : la polymérase avance et l'ARN sort derrière elle
  const xPol = X0 + (fin - X0) * (etape === 0 ? p : 1)
  // export : l'ARNm glisse jusqu'au cytoplasme en passant par le pore
  const glisse = etape < 2 ? 0 : etape === 2 ? lisse(0.45, 1, p) * (X_PORE + 2.5 - X0) : X_PORE + 2.5 - X0
  const yArn = 0
  const coiffe = etape >= 2 ? (etape === 2 ? lisse(0, 0.2, p) : 1) : 0
  const polyA = etape >= 2 ? (etape === 2 ? lisse(0.2, 0.45, p) : 1) : 0
  const longArnm = fin - X0
  // traduction : le ribosome parcourt l'ARNm ; la chaîne grandit
  const lu = etape === 3 ? p : 0
  const xRibo = X0 + glisse + 0.3 + lu * (longArnm - 0.6)
  const perles = Math.floor(lu * longArnm * 2.2)
  const couleurAu = (x: number) => { const m = arn.find((s) => s.exon && s.q < 0.5 && x >= s.a - X0 && x <= s.b - X0); return m?.couleur ?? '#999' }

  return (
      <group position={[-5.5, 0, 0]}>
        <Amorce />
        {/* le noyau, à gauche, et son enveloppe double percée d'un pore */}
        <mesh position={[-2, 0, -3]}><planeGeometry args={[20, 13]} /><meshStandardMaterial color="#EDE6F4" transparent opacity={0.55} side={DoubleSide} /></mesh>
        {[-0.25, 0.25].map((d) => (
          <group key={d}>
            <mesh position={[X_PORE + d, 3.9, 0]}><boxGeometry args={[0.12, 6.2, 5]} /><meshPhysicalMaterial color="#C9B6DE" transparent opacity={0.45} depthWrite={false} /></mesh>
            <mesh position={[X_PORE + d, -3.9, 0]}><boxGeometry args={[0.12, 6.2, 5]} /><meshPhysicalMaterial color="#C9B6DE" transparent opacity={0.45} depthWrite={false} /></mesh>
          </group>
        ))}
        <mesh position={[X_PORE, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.85, 0.3, 12, 28]} /><meshStandardMaterial color="#7B5EA7" roughness={0.5} /></mesh>

        <Adn />
        {etape === 0 && <Complexe position={[xPol, Y_ADN - 0.2, 0.3]} couleur="#5E7FC4" r={1.15} />}

        {/* l'ARN : ses morceaux, les introns en boucle puis en lasso pendant l'épissage */}
        <group position={[glisse, 0, 0]}>
          {arn.map((m) => {
            const x0 = m.a, x1 = Math.min(m.b, etape === 0 ? xPol : m.b)
            if (x1 <= x0) return null
            if (!m.exon || (saute && m.i === 4)) {
              const q = m.q
              if (q >= 1 || (etape >= 2 && q > 0)) return null
              const boucle = lisse(0, 0.45, q)
              // l'intron se courbe en boucle sous l'ARN
              if (boucle > 0) {
                const c = new CatmullRomCurve3([new Vector3(x0, yArn, 0), new Vector3(x0 + 0.2, yArn - 1.4 * boucle, 0.3), new Vector3((x0 + x1) / 2, yArn - 2.1 * boucle, 0.5), new Vector3(x1 - 0.2, yArn - 1.4 * boucle, 0.3), new Vector3(x1, yArn, 0)])
                return <mesh key={m.i}><tubeGeometry args={[c, 30, 0.2, 8, false]} /><meshStandardMaterial color={m.couleur} roughness={0.45} transparent opacity={1 - lisse(0.6, 1, q)} /></mesh>
              }
              return <Tube key={m.i} x0={x0} x1={x1} y={yArn} r={0.22} couleur={m.couleur} />
            }
            return <Tube key={m.i} x0={x0} x1={x1} y={yArn} r={0.3} couleur={m.couleur} />
          })}
          {/* les lassos qui s'en vont, et le spliceosome au travail */}
          {etape === 1 && groupes.map((g, k) => {
            const q = clamp(p * groupes.length - k)
            if (q <= 0) return null
            const m = arn[g[0]], xm = (m.a + arn[g[g.length - 1]].b) / 2
            return (
              <group key={k}>
                {q < 0.75 && <Complexe position={[xm, -1.2, 0.4]} couleur="#9C82C9" r={0.95} opacite={0.35} />}
                {q > 0.45 && (
                  <mesh position={[xm, -2.2 - (q - 0.45) * 5, 0.5]}>
                    <torusGeometry args={[0.55, 0.16, 10, 26]} />
                    <meshStandardMaterial color={g.includes(4) ? '#C9A08F' : '#B8B3AA'} transparent opacity={1 - lisse(0.75, 1, q)} />
                  </mesh>
                )}
              </group>
            )
          })}
          {/* la coiffe et la queue poly-A */}
          {coiffe > 0 && <mesh position={[X0 - 0.45, yArn, 0]} scale={coiffe}><sphereGeometry args={[0.42, 18, 14]} /><meshStandardMaterial color="#2C3330" roughness={0.4} /></mesh>}
          {polyA > 0 && Array.from({ length: Math.round(polyA * 9) }, (_, i) => (
            <mesh key={'a' + i} position={[fin + 0.35 + i * 0.36, yArn - Math.sin(i * 0.7) * 0.1, 0]}><sphereGeometry args={[0.17, 12, 10]} /><meshStandardMaterial color="#D8D0BF" roughness={0.5} /></mesh>
          ))}
        </group>

        {/* la traduction : le ribosome, les ARNt, la chaîne d'acides aminés */}
        {etape === 3 && (
          <>
            <Ribosome x={xRibo} y={yArn} />
            <mesh position={[xRibo + 0.7, 2.6 + Math.sin(p * 40) * 0.2, 0.6]} rotation={[0, 0, 0.4]}>
              <cylinderGeometry args={[0.14, 0.14, 1.4, 8]} /><meshStandardMaterial color="#3E9CB5" />
            </mesh>
            {Array.from({ length: perles }, (_, i) => {
              const xs = (perles - 1 - i) / 2.2
              return (
                <mesh key={'p' + i} position={[xRibo - 0.2 + Math.sin(i * 0.9) * 0.6, 2.1 + i * 0.32, Math.cos(i * 0.9) * 0.6]}>
                  <sphereGeometry args={[0.2, 12, 10]} /><meshStandardMaterial color={couleurAu(xs)} roughness={0.5} />
                </mesh>
              )
            })}
          </>
        )}

        <Etiquette position={[-2, 6.2, 0]}>noyau</Etiquette>
        <Etiquette position={[14, 6.2, 0]}>cytoplasme</Etiquette>
        <Etiquette position={[X_PORE, -1.7, 1.5]}>pore nucléaire</Etiquette>
        <Etiquette position={[X0 - 1, Y_ADN + 1.3, 0]}>ADN · le gène</Etiquette>
        {etape === 0 && <Etiquette position={[xPol, Y_ADN + 1.7, 0.5]} fort>ARN polymérase II</Etiquette>}
        {etape === 0 && <Etiquette position={[X0 + 2, -1.1, 0]}>ARN pré-messager</Etiquette>}
        {etape === 1 && <Etiquette position={[X0 + 4, -4.4, 0.5]} couleur="#4F3F7A" fort>le spliceosome retire l’intron en lasso</Etiquette>}
        {etape === 2 && p < 0.5 && <Etiquette position={[X0 - 0.5, 1.2, 0]}>coiffe</Etiquette>}
        {etape === 2 && p < 0.5 && <Etiquette position={[fin + 1.6, 1.2, 0]}>queue poly-A</Etiquette>}
        {etape === 3 && <Etiquette position={[xRibo, -2, 0.5]} fort>ribosome</Etiquette>}
        {etape === 3 && perles > 3 && <Etiquette position={[xRibo - 3.2, 2.4 + perles * 0.16, 0.5]} couleur="#2F6F66">la protéine s’allonge</Etiquette>}
        {etape === 3 && <Etiquette position={[xRibo + 2.4, 3.4, 0.5]} couleur="#2F7F96">ARNt</Etiquette>}
      </group>
  )
}
