import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Box3, DoubleSide, Mesh, Quaternion, Raycaster, Vector3, type Material, type Object3D, type SkinnedMesh } from 'three'

/**
 * ?audit=1 (avec ?fige=1) : un relevé de tout ce qui est physiquement faux à
 * cet instant. Imprimé une fois en console, en JSON, préfixé « [audit] » :
 *  - main dans objet : sommets de main à l'intérieur d'un volume d'objet ;
 *  - main dans main : sommets des deux mains à moins de 3 mm ;
 *  - sous paillasse : sommets de main sous le plan ;
 *  - poignet : pli réel main/avant-bras (au-delà de ~70° : impossible) ;
 *  - flottant : objet dont rien ne porte le dessous, et qu'aucune main ne tient ;
 *  - disparaît : objet transparent placé derrière un matériau à transmission
 *    (il n'est pas dessiné dans la transmission : il s'efface).
 */
type Rapport = Record<string, unknown>

function estDecor(m: Mesh, b: Box3) {
  const t = b.getSize(new Vector3())
  return t.x > 4 || t.z > 4 || (m.material as Material & { opacity?: number }).opacity === 0
}
function dansBras(o: Object3D) { for (let p: Object3D | null = o; p; p = p.parent) if (p.userData?.bras) return true; return false }

export function Audit() {
  const { scene } = useThree()
  const actif = useMemo(() => new URLSearchParams(window.location.search).get('audit') === '1', [])
  const t = useRef(0)
  const fait = useRef(false)
  if (actif) (window as unknown as { __poignets?: Map<object, unknown> }).__poignets ??= new Map()
  useFrame((_, dt) => {
    if (!actif || fait.current) return
    t.current += dt
    if (t.current < 2.5) return
    fait.current = true
    scene.updateMatrixWorld(true)
    const mains: { m: SkinnedMesh; v: Vector3[]; os: string[] }[] = []
    const objets: { m: Mesh; b: Box3 }[] = []
    scene.traverse((o) => {
      if (!o.visible) return
      let vu = true
      for (let p: Object3D | null = o; p; p = p.parent) if (!p.visible) { vu = false; break }
      if (!vu) return
      const sm = o as SkinnedMesh
      if (sm.isSkinnedMesh) {
        const v: Vector3[] = []
        const os: string[] = []
        const n = sm.geometry.attributes.position.count
        const si = sm.geometry.attributes.skinIndex, sw = sm.geometry.attributes.skinWeight
        for (let i = 0; i < n; i += 2) {
          const p = new Vector3(); sm.getVertexPosition(i, p); v.push(p.applyMatrix4(sm.matrixWorld))
          let b = 0, w = -1
          for (let c = 0; c < 4; c++) if (sw.getComponent(i, c) > w) { w = sw.getComponent(i, c); b = si.getComponent(i, c) }
          os.push(sm.skeleton.bones[b]?.name ?? '?')
        }
        mains.push({ m: sm, v, os })
        return
      }
      const m = o as Mesh
      if (!m.isMesh || dansBras(m) || m.renderOrder >= 999) return
      const b = new Box3().setFromObject(m)
      if (b.isEmpty() || estDecor(m, b)) return
      objets.push({ m, b })
    })
    const rc = new Raycaster()
    const sides = new Map<Material, number>()
    for (const { m } of objets) for (const mat of ([] as Material[]).concat(m.material)) { sides.set(mat, mat.side); mat.side = DoubleSide }
    const nom = (m: Mesh) => `${m.geometry.type.replace('Geometry', '')}@${m.getWorldPosition(new Vector3()).toArray().map((x) => x.toFixed(2)).join(',')}`
    const rapport: Rapport = {}

    // mains dans les objets : parité sur trois directions
    const dirs = [new Vector3(0, 1, 0), new Vector3(1, 0.3, 0.2).normalize(), new Vector3(-0.2, 0.4, 1).normalize()]
    const dedans: Record<string, number> = {}
    const parOs: Record<string, number> = {}
    mains.forEach(({ v, os }, h) => {
      for (const { m, b } of objets) {
        const bb = b.clone().expandByScalar(0.001)
        let n = 0
        for (let iv = 0; iv < v.length; iv++) {
          const p = v[iv]
          if (!bb.containsPoint(p)) continue
          let votes = 0
          for (const d of dirs) { rc.set(p, d); rc.far = 20; if (rc.intersectObject(m, false).length % 2 === 1) votes++ }
          if (votes >= 2) { n++; parOs[`main${h}:${os[iv]}`] = (parOs[`main${h}:${os[iv]}`] ?? 0) + 1 }
        }
        if (n >= 3) dedans[`main${h}→${nom(m)}`] = n
      }
    })
    rapport.mainDansObjet = dedans
    rapport.parOs = parOs

    // main contre main
    if (mains.length >= 2) {
      let n = 0
      for (const p of mains[0].v) for (const q of mains[1].v) if (p.distanceToSquared(q) < 0.0009) { n++; break }
      rapport.mainContreMain = n
    }
    rapport.sousPaillasse = mains.map(({ v }) => v.filter((p) => p.y < -0.004).length)
    const sousOs: Record<string, number> = {}
    mains.forEach(({ v, os }, h) => v.forEach((p, i) => { if (p.y < -0.004) sousOs[`main${h}(${mains[h].m.name}):${os[i]}`] = (sousOs[`main${h}(${mains[h].m.name}):${os[i]}`] ?? 0) + 1 }))
    rapport.sousOs = sousOs

    const reg = (window as unknown as { __poignets?: Map<object, Rapport> }).__poignets
    rapport.poignets = reg ? [...reg.values()] : []

    // flottants : on lance un rayon sous l'objet ; s'il ne rencontre rien de proche et qu'aucune main n'est près
    const flott: string[] = []
    const tous = objets.map((o) => o.m)
    const sol = 0
    for (const { m, b } of objets) {
      if (b.min.y < 0.02) continue
      const c = b.getCenter(new Vector3())
      let porte = false
      for (const [dx, dz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) {
        const p = new Vector3(c.x + (b.max.x - b.min.x) * dx, b.min.y + 0.004, c.z + (b.max.z - b.min.z) * dz)
        rc.set(p, new Vector3(0, -1, 0)); rc.far = 0.06
        const h = rc.intersectObjects(tous.filter((x) => x !== m), false)
        if (h.length || p.y - sol < 0.06) { porte = true; break }
      }
      if (porte) continue
      const tenu = mains.some(({ v }) => v.some((p) => b.distanceToPoint(p) < 0.12))
      // un objet enfant d'un autre (bouchon, étiquette) est porté par lui
      const voisin = objets.some((o) => o.m !== m && o.b.clone().expandByScalar(0.01).intersectsBox(b))
      if (!tenu && !voisin) flott.push(`${nom(m)} bas=${b.min.y.toFixed(2)}`)
    }
    rapport.flottants = flott

    // transparents derrière une transmission
    const trans = objets.filter((o) => ([] as Material[]).concat(o.m.material).some((x) => (x as Material & { transmission?: number }).transmission! > 0))
    const transp = objets.filter((o) => ([] as Material[]).concat(o.m.material).some((x) => x.transparent && (x as Material & { opacity: number }).opacity > 0.05))
    const efface: string[] = []
    for (const a of transp) for (const tr of trans) if (a.m !== tr.m && tr.b.clone().expandByScalar(0.05).intersectsBox(a.b)) efface.push(`${nom(a.m)} derrière ${nom(tr.m)}`)
    rapport.disparait = [...new Set(efface)].slice(0, 12)

    for (const [mat, s] of sides) mat.side = s as typeof mat.side
    console.info('[audit] ' + JSON.stringify(rapport))
  })
  return null
}

/**
 * ?cadre=k,az,el[,d] : la caméra vise la main n° k (0, 1…) depuis l'azimut et
 * l'élévation donnés (degrés), à d fois sa taille. Pour regarder une prise de près.
 */
export function Cadrage() {
  const { scene, camera, controls } = useThree() as unknown as {
    scene: Object3D; camera: import('three').PerspectiveCamera; controls?: { target: Vector3; update: () => void }
  }
  const arg = useMemo(() => new URLSearchParams(window.location.search).get('cadre'), [])
  const t = useRef(0)
  useFrame((_, dt) => {
    if (!arg) return
    t.current += dt
    if (t.current < 1.2) return
    const [k, az, el, d = 2.4] = arg.split(',').map(Number)
    const mains: SkinnedMesh[] = []
    scene.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh && o.visible) mains.push(o as SkinnedMesh) })
    const m = mains[k]
    if (!m) return
    const b = new Box3()
    const v = new Vector3()
    const n = m.geometry.attributes.position.count
    for (let i = 0; i < n; i += 4) { m.getVertexPosition(i, v); b.expandByPoint(v.applyMatrix4(m.matrixWorld)) }
    const c = b.getCenter(new Vector3())
    const r = b.getSize(new Vector3()).length() * d
    const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180
    camera.position.set(c.x + Math.sin(a) * Math.cos(e) * r, c.y + Math.sin(e) * r, c.z + Math.cos(a) * Math.cos(e) * r)
    camera.lookAt(c)
    if (controls) { controls.target.copy(c); controls.update() }
  })
  return null
}

/**
 * ?cinematique=1&pas=0.04 : enregistre, à chaque image et pour chaque main, les
 * angles anatomiques (coude, prono-supination, poignet, épaule), les positions
 * du coude et du poignet, et les flexions de chaque articulation des doigts.
 * Quand la boucle est faite une fois, tout est imprimé en console (« [cin] »).
 */
export function Cinematique({ duree }: { duree: () => number }) {
  const { scene } = useThree()
  const actif = useMemo(() => new URLSearchParams(window.location.search).get('cinematique') === '1', [])
  const pas = useMemo(() => Number(new URLSearchParams(window.location.search).get('pas') ?? 0.04), [])
  const fini = useRef(false)
  const w = window as unknown as { __cin?: { t: number; echantillons: Record<string, unknown>[] } }
  if (actif && !w.__cin) w.__cin = { t: 0, echantillons: [] }
  useFrame(() => {
    if (!actif || fini.current || !w.__cin) return
    const cin = w.__cin
    cin.t += pas
    // les doigts : angle entre segments successifs, pour chaque main
    const v = (b: Object3D) => b.getWorldPosition(new Vector3())
    scene.traverse((o) => {
      const sm = o as SkinnedMesh
      if (!sm.isSkinnedMesh || !sm.visible) return
      const os: Record<string, Object3D> = {}
      for (const b of sm.skeleton.bones) os[b.name] = b
      const doigts: Record<string, number[]> = {}
      for (const d of ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']) {
        const ch = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((p) => v(os[`${d}-${p}`]))
        const a: number[] = []
        for (let k = 1; k < 4; k++) {
          const s1 = ch[k].clone().sub(ch[k - 1]).normalize(), s2 = ch[k + 1].clone().sub(ch[k]).normalize()
          a.push(Math.round(Math.acos(Math.max(-1, Math.min(1, s1.dot(s2)))) * 57.3))
        }
        doigts[d] = a
      }
      const th = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'].map((p) => v(os[p]))
      const pouce: number[] = []
      for (let k = 1; k < 3; k++) {
        const s1 = th[k].clone().sub(th[k - 1]).normalize(), s2 = th[k + 1].clone().sub(th[k]).normalize()
        pouce.push(Math.round(Math.acos(Math.max(-1, Math.min(1, s1.dot(s2)))) * 57.3))
      }
      // pouce signé : flexion > 0 vers la paume, < 0 en hyperextension (+Y de chaque os = dorsal)
      const dorsal = (b: Object3D) => new Vector3(0, 1, 0).applyQuaternion(b.getWorldQuaternion(new Quaternion()))
      const pouceS: number[] = []
      const osP = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal']
      for (let k = 1; k < 3; k++) {
        const s1 = th[k].clone().sub(th[k - 1]).normalize(), s2 = th[k + 1].clone().sub(th[k]).normalize()
        const y = dorsal(os[osP[k - 1]])
        pouceS.push(Math.round(Math.atan2(-s2.dot(y), s2.dot(s1)) * 57.3))
      }
      // abduction de la colonne du pouce : angle entre métacarpiens du pouce et de l'index
      const mi = v(os['index-finger-phalanx-proximal']).sub(v(os['index-finger-metacarpal'])).normalize()
      const cmc = Math.round(Math.acos(Math.max(-1, Math.min(1, th[1].clone().sub(th[0]).normalize().dot(mi)))) * 57.3)
      // opposition : la pulpe du pouce regarde-t-elle la pulpe de l'index ? 0° = face à face
      const pulpeP = dorsal(os['thumb-phalanx-distal']).negate()
      const versIndex = v(os['index-finger-tip']).sub(th[3]).normalize()
      const opp = Math.round(Math.acos(Math.max(-1, Math.min(1, pulpeP.dot(versIndex)))) * 57.3)
      // contrôle du signe : flexion signée de la MCP de l'index (doit être > 0 quand le doigt est fléchi)
      const iP = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate'].map((q) => v(os[`index-finger-${q}`]))
      const i1 = iP[1].clone().sub(iP[0]).normalize(), i2 = iP[2].clone().sub(iP[1]).normalize()
      const idxS = Math.round(Math.atan2(-i2.dot(dorsal(os['index-finger-metacarpal'])), i2.dot(i1)) * 57.3)
      cin.echantillons.push({ t: cin.t, main: sm.uuid.slice(0, 6), doigts, pouce, pouceS, cmc, opp, idxS, poignetMonde: v(os.wrist).toArray().map((x) => +x.toFixed(3)) })
    })
    // un geste sans chronologie déclarée (manivelle continue…) : on relève 12 s
    const d = duree() || 12
    if (cin.t > d + pas) {
      fini.current = true
      console.info('[cin] ' + JSON.stringify({ duree: d, e: cin.echantillons }))
    }
  })
  return null
}
