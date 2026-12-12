import {
  Box3, BufferAttribute, BufferGeometry, Group, Mesh, Vector3,
  type Material, type Object3D,
} from 'three'

/**
 * Découpe un maillage fusionné en ses morceaux.
 *
 * Les pièces Blender regroupent toutes les cellules d'un tissu (ou toutes les
 * mitochondries d'une cellule) dans un seul objet : c'est léger à charger,
 * mais rien ne peut bouger seul. On retrouve ici les morceaux connexes — une
 * cellule, un noyau, une mitochondrie — pour pouvoir les animer un à un.
 *
 * Les sommets dupliqués aux arêtes vives (normales séparées) sont soudés par
 * position avant le calcul, sinon une sphère lisse en sortirait en lanières.
 */
export interface Piece {
  mesh: Mesh
  box: Box3
  center: Vector3
  size: Vector3
  volume: number
}

function find(p: Int32Array, i: number): number {
  while (p[i] !== i) { p[i] = p[p[i]]; i = p[i] }
  return i
}

export function splitMesh(src: Mesh): Piece[] {
  const g = src.geometry as BufferGeometry
  const pos = g.getAttribute('position') as BufferAttribute
  const nor = g.getAttribute('normal') as BufferAttribute | undefined
  const idx = g.getIndex()
  const n = pos.count
  const parent = new Int32Array(n)
  for (let i = 0; i < n; i++) parent[i] = i
  const union = (a: number, b: number) => {
    const ra = find(parent, a), rb = find(parent, b)
    if (ra !== rb) parent[ra] = rb
  }
  // soudure par position
  const seen = new Map<string, number>()
  for (let i = 0; i < n; i++) {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`
    const j = seen.get(k)
    if (j === undefined) seen.set(k, i)
    else union(i, j)
  }
  const tri = idx ? Array.from(idx.array as ArrayLike<number>) : Array.from({ length: n }, (_, i) => i)
  for (let t = 0; t < tri.length; t += 3) { union(tri[t], tri[t + 1]); union(tri[t], tri[t + 2]) }

  // groupes de faces → matériau de chaque face
  const mats = Array.isArray(src.material) ? src.material : [src.material]
  const faceMat = new Int32Array(tri.length / 3)
  for (const gr of g.groups) {
    for (let f = gr.start / 3; f < (gr.start + gr.count) / 3; f++) faceMat[f] = gr.materialIndex ?? 0
  }

  const byRoot = new Map<number, number[]>()
  for (let f = 0; f < tri.length / 3; f++) {
    const r = find(parent, tri[f * 3])
    const list = byRoot.get(r)
    if (list) list.push(f)
    else byRoot.set(r, [f])
  }

  const out: Piece[] = []
  for (const faces of byRoot.values()) {
    const remap = new Map<number, number>()
    const P: number[] = [], N: number[] = [], I: number[] = []
    for (const f of faces) {
      for (let k = 0; k < 3; k++) {
        const v = tri[f * 3 + k]
        let j = remap.get(v)
        if (j === undefined) {
          j = remap.size
          remap.set(v, j)
          P.push(pos.getX(v), pos.getY(v), pos.getZ(v))
          if (nor) N.push(nor.getX(v), nor.getY(v), nor.getZ(v))
        }
        I.push(j)
      }
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
    if (nor) geo.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3))
    else geo.computeVertexNormals()
    geo.setIndex(I)
    geo.computeBoundingBox()
    const box = geo.boundingBox!.clone()
    const center = box.getCenter(new Vector3())
    // On recentre la géométrie : le morceau peut alors tourner et
    // s'étirer autour de son propre centre.
    geo.translate(-center.x, -center.y, -center.z)
    const m = mats[faceMat[faces[0]]] ?? mats[0]
    const mesh = new Mesh(geo, (m as Material).clone())
    mesh.position.copy(center)
    mesh.name = src.name
    mesh.castShadow = true
    const size = box.getSize(new Vector3())
    out.push({ mesh, box, center, size, volume: size.x * size.y * size.z })
  }
  return out
}

/** Tous les maillages d'une scène glTF, dans le repère de la scène. */
export function meshesOf(root: Object3D): Mesh[] {
  root.updateMatrixWorld(true)
  const list: Mesh[] = []
  root.traverse((o) => {
    if (o instanceof Mesh) {
      const m = o.clone()
      m.geometry = o.geometry.clone().applyMatrix4(o.matrixWorld)
      m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1)
      list.push(m)
    }
  })
  return list
}

/**
 * Range les morceaux en « cellules » : un grand morceau et tout ce que sa
 * boîte contient (noyau, mitochondries, granules). Chaque cellule devient un
 * groupe centré sur elle, qu'on peut faire battre, briller ou glisser.
 */
export interface Unit { group: Group; body: Mesh; center: Vector3; size: Vector3; children: Mesh[] }

export function groupUnits(pieces: Piece[], minShare = 0.02): Unit[] {
  const maxVol = Math.max(...pieces.map((p) => p.volume), 1e-9)
  const big = pieces.filter((p) => p.volume > maxVol * minShare)
    .sort((a, b) => b.volume - a.volume)
  const units: Unit[] = []
  const owner = new Map<Piece, Unit>()
  for (const p of big) {
    // un grand morceau contenu dans une cellule déjà retenue en est l'enfant
    const host = units.find((u) => u.body && new Box3().setFromCenterAndSize(u.center, u.size).expandByScalar(0.01)
      .containsPoint(p.center) && p.volume < u.size.x * u.size.y * u.size.z * 0.6)
    if (host) { owner.set(p, host); continue }
    const group = new Group()
    group.position.copy(p.center)
    p.mesh.position.set(0, 0, 0)
    group.add(p.mesh)
    const u: Unit = { group, body: p.mesh, center: p.center.clone(), size: p.size.clone(), children: [] }
    units.push(u)
    owner.set(p, u)
  }
  for (const p of pieces) {
    let u = owner.get(p)
    if (!u) {
      u = units.find((x) => new Box3().setFromCenterAndSize(x.center, x.size).containsPoint(p.center))
    }
    if (!u) {
      // morceau isolé : il devient sa propre unité
      const group = new Group()
      group.position.copy(p.center)
      p.mesh.position.set(0, 0, 0)
      group.add(p.mesh)
      units.push({ group, body: p.mesh, center: p.center.clone(), size: p.size.clone(), children: [] })
      continue
    }
    if (p.mesh.parent === u.group) continue
    p.mesh.position.copy(p.center).sub(u.center)
    u.group.add(p.mesh)
    u.children.push(p.mesh)
  }
  return units
}
