import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, DoubleSide, Quaternion, TubeGeometry, Vector3, type Group, type Mesh, type MeshPhysicalMaterial } from 'three'
import type { Pilote } from './Scenes'
import { Etiquette } from '@/components/cortex/Cortex3D'
import { Scanne } from './Embryon3D'

/**
 * Le fœtus, de la 9e à la 38e semaine après la fécondation. Le corps est la
 * reconstruction de l’embryon de 8 semaines (Carnegie 23, NIH 3D, CC-BY), agrandie :
 * ses proportions ne suivent pas celles du fœtus plus âgé (la tête, la moitié du
 * corps à 8 semaines, n'en fait plus qu'un quart à la naissance). Le cœur bat ;
 * le tout grandit dans la poche des eaux,
 * reliée au placenta par le cordon. La taille réelle est donnée à côté :
 * environ 3 cm de la tête au siège à 8 semaines (Papageorghiou et al. 2014,
 * doi:10.1002/uog.13448), environ 50 cm de la tête aux pieds à la naissance.
 */

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export function SceneFoetus({ v }: { v: Pilote }) {
  const tout = useRef<Group>(null)
  const corps = useRef<Group>(null)
  const coeur = useRef<Mesh>(null)
  // le placenta, collé à la paroi de la poche, et le cordon qui part du ventre
  const PLAC = useMemo(() => new Vector3(-0.55, 0.75, -0.6).normalize().multiplyScalar(1.12), [])
  const cordon = useMemo(() => {
    const c = new CatmullRomCurve3([new Vector3(0.2, -0.22, 0.08), new Vector3(0.42, -0.55, 0.3), new Vector3(0.05, -0.8, -0.15), new Vector3(-0.6, -0.45, -0.55), new Vector3(-0.8, 0.25, -0.65), PLAC.clone().multiplyScalar(0.96)])
    return new TubeGeometry(c, 70, 0.03, 8, false)
  }, [PLAC])

  const orient = useMemo(() => new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), PLAC.clone().normalize()), [PLAC])

  useFrame(({ clock }) => {
    const w = Math.min(38, Math.max(8, v.current))
    const t = clock.elapsedTime
    const f = lisse(8, 38, w)
    // il grandit : l'échelle à l'écran suit la racine de la taille réelle, sinon il sortirait du cadre
    if (tout.current) tout.current.scale.setScalar(0.62 + 0.55 * Math.sqrt(f))
    if (tout.current) tout.current.rotation.y = -0.25 + 0.12 * Math.sin(t * 0.3)
    // il bouge : de petits mouvements, plus amples au milieu de la grossesse
    if (corps.current) corps.current.rotation.z = 0.06 * Math.sin(t * 0.7) * (0.4 + lisse(12, 22, w))
    // le cœur bat : vers 160 battements par minute au début, 140 en fin de grossesse
    if (coeur.current) {
      const bpm = 165 - 25 * f
      const ph = (t * bpm / 60) % 1
      coeur.current.scale.setScalar(1 + 0.28 * Math.exp(-ph * 9))
      ;(coeur.current.material as MeshPhysicalMaterial).emissiveIntensity = 0.4 + 0.8 * Math.exp(-ph * 9)
      ;(coeur.current.material as MeshPhysicalMaterial).opacity = 0.95 - 0.55 * f
    }
  })

  return (
    <group ref={tout}>
      {/* la poche des eaux */}
      <mesh raycast={() => null}>
        <sphereGeometry args={[1.25, 56, 40]} />
        <meshPhysicalMaterial color="#F3E7DA" roughness={0.08} transmission={0.4} thickness={0.2} transparent opacity={0.13} depthWrite={false} side={DoubleSide} />
      </mesh>
      <mesh position={PLAC} quaternion={orient} scale={[1, 0.22, 1]} raycast={() => null}>
        <sphereGeometry args={[0.5, 40, 24]} />
        <meshPhysicalMaterial color="#B84A45" roughness={0.65} sheen={0.5} sheenColor="#F2A39A" />
      </mesh>
      <mesh geometry={cordon} raycast={() => null}>
        <meshPhysicalMaterial color="#E9DCEB" roughness={0.3} sheen={0.6} sheenColor="#FFFFFF" />
      </mesh>
      <Etiquette position={[PLAC.x - 0.1, PLAC.y + 0.3, PLAC.z]}>placenta</Etiquette>
      <Etiquette position={[0.55, -0.75, 0.4]}>cordon</Etiquette>
      <Etiquette position={[-1.05, -0.9, 0.3]}>poche des eaux</Etiquette>
      {/* le fœtus : la reconstruction de l'embryon de 8 semaines (Carnegie 23), recroquevillé dans la poche */}
      <group ref={corps} position={[-0.05, -0.1, 0]} rotation={[0, 0, 0.5]}>
        <Scanne url="/models/embryon/embryon_cs23.glb" rot={[0, -Math.PI / 2, 0]} taille={1.55} />
      </group>
    </group>
  )
}
