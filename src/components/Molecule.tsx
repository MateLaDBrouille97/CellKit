import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  Color,
  CylinderGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Group,
  type InstancedMesh,
} from 'three'

/**
 * Une molécule réelle, atome par atome.
 *
 * Les coordonnées et la table de liaisons viennent du dictionnaire des
 * composants chimiques de la wwPDB — rien n'est dessiné à la main. Elles sont
 * livrées en JSON et non en maillage cuit : l'ATP pèse 1,7 Ko en données contre
 * 667 Ko en géométrie, et deux InstancedMesh suffisent à la dessiner au lieu de
 * plusieurs milliers d'appels.
 */

export interface MoleculeData {
  code: string
  label: string
  fullName: string
  hydrogens: boolean
  /** [élément, x, y, z] en ångströms, centré sur le barycentre. */
  atoms: [string, number, number, number][]
  /** [indice a, indice b, ordre de liaison] */
  bonds: [number, number, number][]
}

/** Convention CPK, accordée à la palette papier : la couleur dit l'élément. */
const CPK: Record<string, string> = {
  C: '#2B3131',
  H: '#EDEBE3',
  N: '#4F6EC2',
  O: '#C74329',
  P: '#D98D29',
  S: '#D9B838',
  FE: '#B35A2E',
  MG: '#61A06B',
  NA: '#8C6FD6',
  CL: '#5FA87A',
}

/** Rayons en ångströms : environ un quart du rayon de van der Waals. */
const RADIUS: Record<string, number> = {
  H: 0.3, C: 0.42, N: 0.42, O: 0.4, P: 0.56, S: 0.54, FE: 0.64, MG: 0.6,
}

const STICK = 0.16
const UP = new Vector3(0, 1, 0)

export function useMolecule(code: string) {
  const [data, setData] = useState<MoleculeData | null>(null)
  useEffect(() => {
    let alive = true
    fetch(`/molecules/${code.toLowerCase()}.json`)
      .then((r) => r.json())
      .then((d: MoleculeData) => { if (alive) setData(d) })
      .catch(() => { if (alive) setData(null) })
    return () => { alive = false }
  }, [code])
  return data
}

export function Molecule({
  data,
  scale = 0.16,
  spin = 0.35,
}: {
  data: MoleculeData | null
  /** Unités de scène par ångström. Le niveau moléculaire a sa propre échelle. */
  scale?: number
  spin?: number
}) {
  const group = useRef<Group>(null)
  const atomRef = useRef<InstancedMesh>(null)
  const bondRef = useRef<InstancedMesh>(null)

  const sphere = useMemo(() => new SphereGeometry(1, 16, 12), [])
  const cylinder = useMemo(() => new CylinderGeometry(STICK, STICK, 1, 8, 1), [])

  // Chaque liaison est dessinée en deux moitiés, chacune de la couleur de son
  // atome : c'est la convention, et elle rend la connectivité lisible.
  const halves = useMemo(() => (data ? data.bonds.length * 2 : 0), [data])

  useEffect(() => {
    if (!data || !atomRef.current || !bondRef.current) return
    const m = new Matrix4()
    const c = new Color()

    data.atoms.forEach(([el, x, y, z], i) => {
      const r = RADIUS[el] ?? 0.42
      m.makeScale(r, r, r).setPosition(x, y, z)
      atomRef.current!.setMatrixAt(i, m)
      c.set(CPK[el] ?? '#7A807D')
      atomRef.current!.setColorAt(i, c)
    })
    atomRef.current.instanceMatrix.needsUpdate = true
    if (atomRef.current.instanceColor) atomRef.current.instanceColor.needsUpdate = true

    const a = new Vector3(), b = new Vector3(), mid = new Vector3(), dir = new Vector3()
    const q = new Quaternion()
    let k = 0
    data.bonds.forEach(([ia, ib]) => {
      a.set(data.atoms[ia][1], data.atoms[ia][2], data.atoms[ia][3])
      b.set(data.atoms[ib][1], data.atoms[ib][2], data.atoms[ib][3])
      mid.addVectors(a, b).multiplyScalar(0.5)
      for (const [from, idx] of [[a, ia], [b, ib]] as const) {
        dir.subVectors(mid, from)
        const len = dir.length()
        if (len < 1e-6) { k++; continue }
        q.setFromUnitVectors(UP, dir.clone().normalize())
        m.compose(
          new Vector3().addVectors(from, mid).multiplyScalar(0.5),
          q,
          new Vector3(1, len, 1),
        )
        bondRef.current!.setMatrixAt(k, m)
        c.set(CPK[data.atoms[idx][0]] ?? '#7A807D')
        bondRef.current!.setColorAt(k, c)
        k++
      }
    })
    bondRef.current.instanceMatrix.needsUpdate = true
    if (bondRef.current.instanceColor) bondRef.current.instanceColor.needsUpdate = true
  }, [data])

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * spin
  })

  if (!data) return null

  return (
    <group ref={group} scale={scale}>
      <instancedMesh ref={atomRef} args={[sphere, undefined, data.atoms.length]}>
        <meshStandardMaterial roughness={0.38} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={bondRef} args={[cylinder, undefined, halves]}>
        <meshStandardMaterial roughness={0.42} metalness={0.05} />
      </instancedMesh>
    </group>
  )
}
