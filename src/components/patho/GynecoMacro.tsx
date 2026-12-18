import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, IcosahedronGeometry, TubeGeometry, Vector3, type BufferAttribute, type Group } from 'three'
import { BASAL, Cycle3D, EXT, interp } from '@/components/repro/Cycle3D'
import { Etiquette } from '@/components/cortex/Cortex3D'
import type { VarianteFeminin } from './Feminin3D'

/**
 * Les pathologies gynécologiques au niveau de l'organe, sur le même appareil
 * que la planche du cycle (Cycle3D) : même utérus en coupe, mêmes trompes,
 * mêmes ovaires, le cycle qui continue de tourner. Chaque pathologie y ajoute
 * ce qu'on verrait à l'œil nu (cœlioscopie, chirurgie) : foyers, kyste,
 * nodules et adhérences pour l'endométriose ; fibromes ; îlots et gros utérus
 * pour l'adénomyose ; gros ovaires en couronne pour les ovaires polykystiques ;
 * lésion de la frange, masse ovarienne et semis péritonéal pour le cancer.
 */

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hasard = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

/** Une boule un peu irrégulière (kyste, nodule, masse). */
function bosselee(graine: number, force = 0.12) {
  const g = new IcosahedronGeometry(1, 4)
  const p = g.attributes.position as BufferAttribute
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    v.multiplyScalar(1 + force * Math.sin(v.x * 4 + graine) * Math.sin(v.y * 5 + 2 * graine) * Math.sin(v.z * 3 + graine))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

/** Un cordon entre deux points (adhérences, pédicule). */
function Cordon({ de, a, r = 0.035, couleur = '#EDE4D6', courbe = 0.3 }: { de: [number, number, number]; a: [number, number, number]; r?: number; couleur?: string; courbe?: number }) {
  const geo = useMemo(() => {
    const A = new Vector3(...de), B = new Vector3(...a)
    const M = A.clone().add(B).multiplyScalar(0.5).add(new Vector3(0, -courbe, 0.15))
    return new TubeGeometry(new CatmullRomCurve3([A, M, B]), 24, r, 8, false)
  }, [de, a, r, courbe])
  return <mesh geometry={geo}><meshPhysicalMaterial color={couleur} roughness={0.6} transparent opacity={0.9} /></mesh>
}

/* ---------------------------------------------------------------- endométriose */

function Endometriose({ s, jour }: { s: number; jour: { current: number } }) {
  const superficiels = lisse(0.6, 1.4, s), kyste = lisse(1.9, 2.7, s), profond = lisse(3.0, 3.8, s)
  const g = useRef<Group>(null)
  const geoKyste = useMemo(() => bosselee(3, 0.06), [])
  const geoNodule = useMemo(() => bosselee(7, 0.25), [])
  // les foyers : des taches noires « brûlures de poudre », des vésicules rouges, des plaques blanches cicatricielles
  const FOYERS = useMemo(() => Array.from({ length: 22 }, (_, i) => {
    const zone = i % 4, c = i % 2 ? 1 : -1
    // posés sur des surfaces : le bord de l'utérus (séreuse), le cul-de-sac derrière le col, autour des ovaires et des trompes
    const ys = -0.6 + hasard(i, 1) * 2.0
    const p: [number, number, number] = zone <= 1 ? [c * (interp(EXT, ys) + 0.02), ys, 0.06 + 0.12 * hasard(i)]
      : zone === 2 ? [c * (0.58 + hasard(i) * 0.45), -1.3 - hasard(i, 1) * 0.6, 0.3]
      : [c * (2.25 + hasard(i) * 0.5), 0.25 + hasard(i, 1) * 0.5, 0.25]
    return { p, type: i % 3, r: 0.05 + 0.06 * hasard(i, 2) }
  }), [])
  useFrame(() => {
    // les foyers saignent avec les règles : ils gonflent et foncent en début de cycle
    const j = jour.current
    const regles = j <= 5 ? 1 : 0
    g.current?.children.forEach((c, i) => {
      const f = FOYERS[i], k = (0.35 + 0.65 * superficiels) * (1 + 0.25 * regles * (i % 2)) * f.r
      if (f.type === 2) c.scale.set(k * 1.6, k * 0.9, k * 0.4); else c.scale.setScalar(k)
    })
  })
  return (
    <group>
      <group ref={g}>
        {FOYERS.map((f, i) => (
          <mesh key={i} position={f.p} scale={0.001}>
            <sphereGeometry args={[1, 14, 10]} />
            <meshStandardMaterial color={f.type === 0 ? '#2E0D12' : f.type === 1 ? '#B3242E' : '#E9DDD0'} roughness={0.4} emissive={f.type === 1 ? '#6A0E14' : '#000000'} emissiveIntensity={0.3} />
          </mesh>
        ))}
      </group>
      {/* l'endométriome : un kyste rempli de vieux sang qui déforme l'ovaire gauche */}
      {kyste > 0.02 && (
        <mesh geometry={geoKyste} position={[-3.05, 0.5, 0.3]} scale={0.55 * kyste}>
          <meshPhysicalMaterial color="#4B1F14" roughness={0.25} clearcoat={0.7} clearcoatRoughness={0.2} sheen={0.3} sheenColor="#8A4A30" />
        </mesh>
      )}
      {/* l'endométriose profonde : un nodule fibreux sous l'utérus, et des adhérences qui collent les organes */}
      {profond > 0.02 && (
        <group>
          <mesh geometry={geoNodule} position={[0.35, -1.35, 0.42]} scale={0.32 * profond}>
            <meshPhysicalMaterial color="#D8CFC4" roughness={0.75} />
          </mesh>
          {[[-1.3, -1.25, 0.45], [0.95, -1.5, 0.48], [0.1, -1.7, 0.5]].map((p, i) => (
            <mesh key={i} position={p as [number, number, number]} scale={0.09 * profond}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#2E0D12" /></mesh>
          ))}
          <Cordon de={[-2.55, 0.25, 0.25]} a={[-1.05, -0.2, 0.3]} courbe={0.25} />
          <Cordon de={[-2.7, 0.0, 0.3]} a={[-1.2, -0.9, 0.35]} courbe={0.1} r={0.028} />
          <Cordon de={[2.55, 0.15, 0.25]} a={[1.15, -0.4, 0.3]} courbe={0.2} r={0.028} />
          <Cordon de={[-3.4, 1.0, 0.25]} a={[-3.1, 0.55, 0.35]} courbe={-0.1} r={0.03} />
        </group>
      )}
      {superficiels > 0.3 && <Etiquette position={[2.6, -0.95, 0.4]} couleur="#5A0E16" fort>foyers sur le péritoine</Etiquette>}
      {kyste > 0.3 && <Etiquette position={[-3.1, 1.3, 0.4]} couleur="#4B1F14" fort>endométriome : kyste « chocolat »</Etiquette>}
      {profond > 0.3 && <Etiquette position={[0.4, -2.05, 0.5]} couleur="#4A514E" fort>nodule profond (derrière le col)</Etiquette>}
      {profond > 0.3 && <Etiquette position={[-1.9, -0.75, 0.5]} couleur="#4A514E">adhérences : les organes se collent</Etiquette>}
    </group>
  )
}

/* ---------------------------------------------------------------- fibrome */

function Fibrome({ s }: { s: number }) {
  const intra = lisse(0.8, 1.9, s), autres = lisse(2.6, 3.6, s)
  const geo = useMemo(() => bosselee(5, 0.05), [])
  // dans l'épaisseur du muscle, à mi-hauteur du corps : entre la cavité et la surface
  const y = 0.5, xm = (interp(BASAL, y) + interp(EXT, y)) / 2
  const Nodule = ({ p, r }: { p: [number, number, number]; r: number }) => (
    <mesh geometry={geo} position={p} scale={r}>
      <meshPhysicalMaterial color="#EDE3D6" roughness={0.55} sheen={0.6} sheenColor="#FFFFFF" />
    </mesh>
  )
  return (
    <group>
      {intra > 0.02 && <Nodule p={[xm, y, 0.02]} r={0.42 * intra} />}
      {autres > 0.02 && <Nodule p={[-0.42, 0.95, 0.03]} r={0.32 * autres} />}
      {autres > 0.02 && (<group><Cordon de={[-1.2, 1.55, -0.1]} a={[-1.75, 2.05, 0.1]} r={0.07} couleur="#D48A80" courbe={-0.05} /><Nodule p={[-1.95, 2.25, 0.12]} r={0.4 * autres} /></group>)}
      {intra > 0.3 && <Etiquette position={[2.5, -0.15, 0.3]} fort>fibrome intramural, dans le muscle</Etiquette>}
      {autres > 0.3 && <Etiquette position={[-2.1, -0.05, 0.3]}>sous-muqueux : il déforme la cavité</Etiquette>}
      {autres > 0.3 && <Etiquette position={[-2.6, 2.75, 0.2]}>sous-séreux, au bout d’un pédicule</Etiquette>}
    </group>
  )
}

/* ---------------------------------------------------------------- adénomyose */

function Adenomyose({ s }: { s: number }) {
  const ilots = lisse(0.8, 2.2, s)
  const POS = useMemo(() => Array.from({ length: 26 }, (_, i) => {
    const y = -0.5 + hasard(i) * 1.9
    const a = interp(BASAL, y), b = interp(EXT, y)
    const r = a + (b - a) * (0.2 + 0.6 * hasard(i, 1))
    return [(i % 2 ? 1 : -1) * r, y, 0.015] as [number, number, number]
  }), [])
  return (
    <group>
      {POS.map((p, i) => (
        <mesh key={i} position={p} rotation={[Math.PI / 2, 0, 0]} scale={(0.05 + 0.04 * hasard(i, 2)) * ilots}>
          <cylinderGeometry args={[1, 1, 0.3, 14]} />
          <meshStandardMaterial color={i % 3 ? '#7A1E24' : '#B3242E'} roughness={0.4} />
        </mesh>
      ))}
      {ilots > 0.3 && <Etiquette position={[1.95, 0.2, 0.3]} fort>îlots d’endomètre dans le muscle</Etiquette>}
      {s > 2.5 && <Etiquette position={[0, 2.35, 0.3]}>utérus gros et globuleux</Etiquette>}
    </group>
  )
}

/* ---------------------------------------------------------------- ovaires polykystiques */

function Sopk({ s }: { s: number }) {
  const n = lisse(0.8, 3.4, s)
  return (
    <group>
      {[1, -1].map((c) => Array.from({ length: 24 }).map((_, i) => {
        const a = (i / 24) * Math.PI * 2
        return (
          <mesh key={`${c}${i}`} position={[c * 3.0 + Math.cos(a) * 0.9, 0.42 + Math.sin(a) * 0.48, 0.32 + 0.06 * Math.sin(a * 3)]} scale={0.085 * n * (0.8 + 0.4 * hasard(i, c))}>
            <sphereGeometry args={[1, 14, 10]} /><meshPhysicalMaterial color="#F7F0F4" roughness={0.15} transmission={0.35} thickness={0.2} clearcoat={0.6} />
          </mesh>
        )
      }))}
      {n > 0.3 && <Etiquette position={[3.0, 1.35, 0.4]} fort>gros ovaire, follicules en couronne</Etiquette>}
      {n > 0.3 && <Etiquette position={[-3.0, -0.45, 0.4]}>pas de follicule dominant : pas d’ovulation</Etiquette>}
    </group>
  )
}

/* ---------------------------------------------------------------- cancer séreux */

function Sereux({ s }: { s: number }) {
  const stic = lisse(0.6, 1.4, s), masse = lisse(1.9, 2.8, s), semis = lisse(3.0, 3.8, s)
  const geo = useMemo(() => bosselee(11, 0.22), [])
  const NOD = useMemo(() => Array.from({ length: 34 }, (_, i) => [(hasard(i) - 0.5) * 6.2, -1.9 + hasard(i, 1) * 3.9, 0.3 + 0.25 * hasard(i, 2)] as [number, number, number]), [])
  return (
    <group>
      {stic > 0.02 && <mesh position={[3.78, 0.62, 0.32]} scale={0.07 * stic}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#C0392B" emissive="#C0392B" emissiveIntensity={0.4} /></mesh>}
      {masse > 0.02 && (
        <mesh geometry={geo} position={[3.0, 0.35, 0.25]} scale={0.85 * masse}>
          <meshPhysicalMaterial color="#E8D6CC" roughness={0.6} sheen={0.4} sheenColor="#FFFFFF" />
        </mesh>
      )}
      {semis > 0.02 && NOD.map((p, i) => <mesh key={i} position={p} scale={(0.05 + 0.06 * hasard(i, 3)) * semis}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#F1E9DD" roughness={0.6} /></mesh>)}
      {/* l'ascite : du liquide qui remplit le bas du ventre */}
      {semis > 0.02 && (
        <mesh position={[0, -2.2, 0.2]} scale={[3.6, 0.55 * semis, 1.2]}>
          <sphereGeometry args={[1, 40, 20]} /><meshPhysicalMaterial color="#F2E6B8" roughness={0.05} transmission={0.7} thickness={0.5} transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
      {stic > 0.3 && masse < 0.3 && <Etiquette position={[2.7, 1.35, 0.4]} couleur="#B8431F" fort>lésion au bout de la trompe (STIC)</Etiquette>}
      {masse > 0.3 && <Etiquette position={[3.0, 1.45, 0.4]} couleur="#B8431F" fort>masse de l’ovaire</Etiquette>}
      {semis > 0.3 && <Etiquette position={[-2.4, 1.1, 0.5]}>nodules sur le péritoine</Etiquette>}
      {semis > 0.3 && <Etiquette position={[0, -2.75, 0.5]}>ascite</Etiquette>}
    </group>
  )
}

/** L'appareil génital de la planche du cycle, avec la pathologie posée dessus. */
export function GynecoMacro({ variante, s, jour }: { variante: VarianteFeminin; s: number; jour: { current: number } }) {
  const ovulation = variante === 'sopk' ? s < 0.8 : variante !== 'sereux'
  return (
    <Cycle3D jour={jour} foyers={false} etiquettes={false} ovulation={ovulation}
      ovaires={variante === 'sopk' ? 1 + 0.45 * lisse(0.8, 3.4, s) : 1}
      uterusEchelle={variante === 'adenomyose' ? [1 + 0.22 * lisse(2.2, 3.6, s), 1 + 0.1 * lisse(2.2, 3.6, s), 1 + 0.35 * lisse(2.2, 3.6, s)] : variante === 'fibrome' ? [1 + 0.1 * lisse(0.8, 3.6, s), 1 + 0.08 * lisse(0.8, 3.6, s), 1] : undefined}
      enfants={
        variante === 'endometriose' ? <Endometriose s={s} jour={jour} />
          : variante === 'fibrome' ? <Fibrome s={s} />
          : variante === 'adenomyose' ? <Adenomyose s={s} />
          : variante === 'sopk' ? <Sopk s={s} />
          : <Sereux s={s} />
      } />
  )
}
