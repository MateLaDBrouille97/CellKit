import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, type Group, type MeshStandardMaterial } from 'three'
import { Grains, Nom, SceneModele, V, borne, opacite, trouver, usePieces, vers, type P3 } from '@/components/kits/outils3d'

/**
 * Les pages « kit » en vraie 3D : le modèle Blender (outils/blender/kits_vivants.py),
 * en pièces nommées, que les réglages de la page font bouger.
 */
export interface VueKit {
  /** Niveau courant, de 0 à 100. */
  now?: number
  a?: number
  b?: number
  has?: (id: string) => boolean
  /** Choix faits sur les pages « serrure ». */
  c?: number[]
  aff?: number
  pam?: boolean
  coupe?: boolean
  /** CRISPR : un guide est-il écrit ? */
  guide?: boolean
  /** Neurone : pas de temps entre deux potentiels (0 = silence) et myéline en %. */
  periode?: number
  myeline?: number
  recepteurs?: boolean
  joue?: boolean
}
// ------------------------------------------------------------------ neurone

const axone = (x: number) => V(x, 0.22 * Math.sin(x * 0.7), 0.12 * Math.sin(x * 0.45 + 1))
const NOEUDS = [-3.2, ...Array.from({ length: 6 }, (_, k) => -1.95 + k * 1.06 + 0.01), 4.6]
const BOUTONS: P3[] = [[5.39, 1.25, 0.36], [6.25, 0.93, -0.34], [6.65, 0.09, 0.06], [6.26, -0.83, -0.26], [5.43, -1.21, 0.36]]

function Neurone({ v }: { v: VueKit }) {
  const { racine, pieces } = usePieces('kits/neurone')
  const g = useRef<Group>(null)
  const pouls = useRef<{ t: number }[]>([])
  const minuteur = useRef(0); const lueur = useRef(0); const my = useRef(1)
  const myel = (v.myeline ?? 100) / 100
  useFrame((_, dt0) => {
    const dt = v.joue === false ? 0 : Math.min(dt0, 0.1)
    my.current = vers(my.current, myel, dt0)
    for (let k = 0; k < 7; k++) {
      const m = pieces[`Myeline_${k}`]; if (!m) continue
      opacite(m, borne(my.current * 7 - k * 0.35, 0, 1) * (0.25 + 0.75 * my.current))
    }
    if (v.periode) {
      minuteur.current += dt
      if (minuteur.current > v.periode * 0.055) { minuteur.current = 0; pouls.current.push({ t: 0 }) }
    }
    const duree = 0.55 + 2.6 * (1 - myel)
    lueur.current = Math.max(0, lueur.current - dt * 3)
    pouls.current.forEach((p) => { const a = p.t; p.t += dt / duree; if (a < 1 && p.t >= 1) lueur.current = 1 })
    pouls.current = pouls.current.filter((p) => p.t < 1.05)
    g.current?.children.forEach((o, i) => {
      const p = pouls.current[i]; o.visible = !!p
      if (!p) return
      // gaine intacte : le signal saute d'un nœud à l'autre ; sans gaine, il glisse
      const x = -3.2 + 7.8 * p.t
      const saut = NOEUDS.reduce((m, q) => (Math.abs(q - x) < Math.abs(m - x) ? q : m), NOEUDS[0])
      o.position.copy(axone(myel > 0.5 ? saut : x))
    })
    const b = pieces.Boutons
    if (b) { const m = b.material as MeshStandardMaterial; m.emissive.set('#FF7A2A'); m.emissiveIntensity = lueur.current * 0.9 }
  })
  return (
    <group>
      <primitive object={racine} />
      <group ref={g}>{Array.from({ length: 8 }, (_, i) => <mesh key={i} visible={false}><sphereGeometry args={[0.36, 20, 16]} /><meshStandardMaterial color="#FF8A3A" emissive="#FF6A1A" emissiveIntensity={1.1} transparent opacity={0.72} depthWrite={false} /></mesh>)}</group>
      <Grains trajets={BOUTONS.map((b) => [b, [b[0] + 0.5, b[1] * 1.1, b[2]], [b[0] + 1.1, b[1] * 1.25, b[2]]])} couleur="#E2B23A" r={0.06} n={30} vitesse={0.7} part={v.periode ? 0.9 : 0} />
      <Grains trajets={[[-7.9, 3.4, 0], [-8.6, 0.6, 0], [-7.2, -3.2, 0], [-5.6, 4.4, 0]].map((q) => [[q[0] * 1.08, q[1] * 1.12, 0.3], [(q[0] - 5) / 2, q[1] / 2, 0.2], [-5, 0.1, 0.7]] as P3[])} couleur="#7B5EA7" r={0.06} n={18} vitesse={0.5} part={v.recepteurs === false ? 0 : 0.8} />
      <Nom p={[-5, -1.75, 0.8]}>corps cellulaire</Nom><Nom p={[-8.1, 4.5, 0]}>dendrites</Nom>
      <Nom p={[0.7, 1.05, 0]}>{myel > 0.05 ? 'gaine de myéline' : 'axone nu'}</Nom>{myel > 0.05 && <Nom p={[1.75, -0.85, 0.2]}>nœud de Ranvier</Nom>}<Nom p={[6.1, 1.95, 0]}>boutons</Nom>
    </group>
  )
}

// ------------------------------------------------------------------ énergie

function Mitochondrie({ v }: { v: VueKit }) {
  const { racine, pieces } = usePieces('kits/mitochondrie')
  const n = (v.now ?? 0) / 100, has = v.has ?? (() => false)
  const atp = has('oligo') || has('fccp') || has('rot') ? 0.08 : n
  useFrame(({ clock }) => {
    for (const m of trouver(pieces, 'atps')) { const t = m.material as MeshStandardMaterial; t.emissive.set('#E2B23A'); t.emissiveIntensity = atp * (0.22 + 0.14 * Math.sin(clock.elapsedTime * 7)) }
  })
  const X = [-2, -1.2, -0.4, 0.4, 1.2, 2]
  const pompe = useMemo(() => X.flatMap((x) => [1, -1].map((s): P3[] => { const h = Math.sqrt(1 - (x / 3) ** 2); return [[x + 0.25, s * 0.45 * h, 0.05], [x + 0.25, s * 1.0 * h, 0.12], [x + 0.3, s * 1.32 * h, 0.1]] })), []) // eslint-disable-line react-hooks/exhaustive-deps
  const fuite = useMemo(() => pompe.map((t) => [...t].reverse()), [pompe])
  const sortie = useMemo(() => X.map((x, i): P3[] => { const s = i % 2 ? 1 : -1; return [[x, s * 0.2, 0.1], [x * 1.1, s * 0.9, 0.35], [x * 1.25, s * 2.1, 0.5]] }), []) // eslint-disable-line react-hooks/exhaustive-deps
  const oxy = useMemo(() => X.map((x, i): P3[] => { const s = i % 2 ? -1 : 1; return [[x * 1.4, s * 2.2, 0.6], [x * 1.1, s * 1, 0.3], [x * 0.9, s * 0.3, 0.05]] }), []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      <primitive object={racine} />
      <Grains trajets={pompe} couleur="#D4542A" r={0.055} n={60} vitesse={0.5} part={has('rot') ? 0 : n} />
      <Grains trajets={fuite} couleur="#D4542A" r={0.055} n={60} vitesse={0.8} part={has('fccp') && !has('rot') ? 0.9 : 0.05} />
      <Grains trajets={oxy} couleur="#4F86D9" r={0.075} n={24} vitesse={0.3} part={n} />
      <Grains trajets={sortie} couleur="#E2B23A" r={0.08} n={24} vitesse={0.3} part={atp} />
      <Nom p={[-2.6, 1.75, 0]}>membrane externe</Nom><Nom p={[0.2, -1.8, 0.2]}>crêtes · ATP synthases</Nom>
    </group>
  )
}

function Chloroplaste({ v }: { v: VueKit }) {
  const { racine, pieces } = usePieces('kits/chloroplaste')
  const n = (v.now ?? 0) / 100, has = v.has ?? (() => false), lum = (v.a ?? 0) / 100, co2 = (v.b ?? 0) / 100
  useFrame(({ clock }) => {
    for (const m of trouver(pieces, 'thyla')) { const t = m.material as MeshStandardMaterial; t.emissive.set('#8FD14A'); t.emissiveIntensity = lum * (has('dcmu') ? 0.05 : 0.16 + 0.06 * Math.sin(clock.elapsedTime * 5)) }
  })
  const [ph, ox, gaz, sucre] = useMemo(() => {
    const X = [-2.2, -1.1, 0, 1.1, 2.2]
    return [
      X.map((x): P3[] => [[x + 1.6, 2.9, 1.4], [x + 0.8, 1.6, 0.6], [x, 0.4, -0.1]]),
      X.map((x): P3[] => [[x, 0.3, 0.05], [x - 0.2, 1.2, 0.5], [x - 0.6, 2.4, 0.8]]),
      X.map((x): P3[] => [[x * 1.4, -2.4, 1], [x * 1.1, -1.2, 0.5], [x + 0.4, -0.5, 0]]),
      X.map((x): P3[] => [[x + 0.4, -0.4, 0.05], [x + 0.9, -1.1, 0.5], [x * 1.3 + 1, -2.2, 0.8]]),
    ]
  }, [])
  return (
    <group>
      <primitive object={racine} />
      <Grains trajets={ph} couleur="#F2C230" r={0.06} n={40} vitesse={0.9} part={lum} />
      <Grains trajets={ox} couleur="#4F86D9" r={0.075} n={26} vitesse={0.3} part={has('dcmu') ? 0 : n} />
      <Grains trajets={gaz} couleur="#7E8582" r={0.075} n={26} vitesse={0.3} part={has('co2') ? 1 : co2} />
      <Grains trajets={sucre} couleur="#E8925A" r={0.09} n={20} vitesse={0.25} part={n} />
      <Nom p={[-2.4, 1.75, 0]}>enveloppe</Nom><Nom p={[1.2, 1.25, 0.2]}>grana · thylakoïdes</Nom><Nom p={[-0.3, -1.65, 0]}>grain d’amidon</Nom>
    </group>
  )
}

// ------------------------------------------------------------------ membrane, enzyme, bactérie

function Membrane({ v }: { v: VueKit }) {
  const { racine, pieces } = usePieces('kits/membrane')
  const has = v.has ?? (() => false), bloque = has('ouab') || (v.a ?? 0) <= 5
  const act = bloque ? 0 : borne(((v.a ?? 0) / 100) * (0.35 + (v.b ?? 0) / 150))
  useFrame(({ clock }) => {
    const p = pieces.Pompe
    if (p) {
      const t = p.material as MeshStandardMaterial; t.emissive.set('#5F86D1'); t.emissiveIntensity = act * (0.12 + 0.12 * Math.sin(clock.elapsedTime * 4))
      p.scale.y = 1 + 0.015 * act * Math.sin(clock.elapsedTime * 4)
    }
    const a = pieces.Aquaporine
    if (a) (a.material as MeshStandardMaterial).color.set(has('aqp') ? '#A79FB5' : '#7B5EA7')
  })
  const [na, k, eau, ent] = useMemo(() => {
    const pore = [[0.37, 0.37], [-0.37, 0.37], [0.37, -0.37], [-0.37, -0.37]]
    return [
      [0, 1, 2].map((i): P3[] => [[2.2 + i * 0.5, -3.6, 0.4], [3.1 + i * 0.1, -1.6, 0.85], [3.2, 0, 0.85], [3.1 + i * 0.2, 1.7, 0.7], [2.4 + i * 0.8, 3.4, 0.4]]),
      [0, 1].map((i): P3[] => [[3.8 + i * 0.5, 3.4, 0.2], [3.5, 1.4, 0.8], [3.4, 0, 0.88], [3.6, -1.6, 0.8], [4.2 + i * 0.4, -3.6, 0.3]]),
      pore.flatMap(([x, z], i): P3[][] => [i % 2 ? [[x * 3, -3.2, z], [x, -1.4, z], [x, 1.4, z], [x * 3, 3.2, z]] : [[x * 3, 3.2, z], [x, 1.4, z], [x, -1.4, z], [x * 3, -3.2, z]]]),
      pore.map(([x, z]): P3[] => [[x * 3, 3.2, z], [x, 1.4, z], [x, -1.4, z], [x * 3, -3.2, z]]),
    ]
  }, [])
  return (
    <group>
      <primitive object={racine} />
      <Grains trajets={na} couleur="#E8783A" r={0.13} n={15} vitesse={0.25} part={act} />
      <Grains trajets={k} couleur="#8E5BC0" r={0.15} n={10} vitesse={0.25} part={act} />
      <Grains trajets={eau} couleur="#4F9BE8" r={0.09} n={26} vitesse={0.4} part={has('aqp') ? 0 : 0.7} />
      <Grains trajets={ent} couleur="#4F9BE8" r={0.09} n={34} vitesse={0.6} part={has('hypo') && !has('aqp') ? 1 : 0} />
      <Nom p={[-3.3, 1.9, 0]}>dehors</Nom><Nom p={[-3.3, -1.9, 0]}>cytosol</Nom>
      <Nom p={[0, 1.95, 0.9]}>{has('aqp') ? 'aquaporine · fermée' : 'aquaporine · eau'}</Nom><Nom p={[3.2, -3.0, 0.9]}>{bloque ? 'pompe arrêtée' : 'pompe : 3 Na⁺ sortent, 2 K⁺ entrent'}</Nom>
    </group>
  )
}

function Petase({ v }: { v: VueKit }) {
  const { racine, pieces } = usePieces('kits/petase')
  const n = (v.now ?? 0) / 100, has = v.has ?? (() => false)
  const f = useRef(0)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const agit = borne((v.a ?? 0) / 100) * 0.03
    const e = pieces.Enzyme
    f.current = vers(f.current, has('cleft') ? 1 : 0, dt)
    if (e) { e.position.set(agit * Math.sin(t * 13), agit * Math.sin(t * 17), agit * Math.sin(t * 11)); e.scale.set(1, 1 - 0.05 * f.current, 1 - 0.07 * f.current) }
    for (const m of [...trouver(pieces, 'PET_chaine'), ...trouver(pieces, 'ring')]) m.position.x = 0.12 * n * Math.sin(t * 2.2)
    for (const m of trouver(pieces, 'triad')) { opacite(m, has('triad') ? 0.25 : 1); const mt = m.material as MeshStandardMaterial; mt.emissive.set('#FF5A2A'); mt.emissiveIntensity = has('triad') ? 0 : n * (0.35 + 0.25 * Math.sin(t * 6)) }
  })
  const tr = useMemo(() => [[2.4, 2.8], [3.2, 1.8], [1.2, 3.1], [3.4, 0.6]].map(([x, y]): P3[] => [[0.3, 1.3, 1.1], [(x + 0.3) / 2, (y + 1.3) / 2 + 0.3, 1.9], [x, y, 2.4]]), [])
  return (
    <group>
      <primitive object={racine} />
      <Grains trajets={tr} couleur="#E8783A" r={0.13} n={14} vitesse={0.28} part={n} />
      <Grains trajets={[...tr].reverse()} couleur="#7E8582" r={0.08} n={14} vitesse={0.33} part={n} />
      <Nom p={[-3.4, 2.25, 1.2]}>chaîne de PET</Nom><Nom p={[0.6, -2.2, 0.5]}>enzyme</Nom><Nom p={[1.9, 2.05, 1.6]}>{has('triad') ? 'triade incomplète' : 'triade · la coupure'}</Nom>
    </group>
  )
}

function Bacterie({ v }: { v: VueKit }) {
  const { racine, pieces } = usePieces('kits/bacterie')
  const n = (v.now ?? 0) / 100, has = v.has ?? (() => false)
  const resiste = (v.b ?? 0) >= 40 || has('conj')
  const atteinte = has('atb') && !resiste && !has('stop')
  const f = useRef(0)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    for (const m of trouver(pieces, 'Flagelle')) m.rotation.x = -t * (atteinte ? 0.5 : 2 + 5 * n)
    f.current = vers(f.current, atteinte ? 1 : 0, dt, 1.5)
    for (const m of trouver(pieces, 'wall')) { opacite(m, 1 - 0.55 * f.current); m.scale.setScalar(1 + 0.05 * f.current + 0.006 * f.current * Math.sin(t * 9)) }
    for (const m of trouver(pieces, 'plasmid')) { const mt = m.material as MeshStandardMaterial; mt.emissive.set('#9B4E9E'); mt.emissiveIntensity = resiste ? 0.5 + 0.3 * Math.sin(t * 4) : 0 }
  })
  const [atb, pl] = useMemo(() => [
    [-2.4, -1.2, 0, 1.2, 2.4].flatMap((x) => [1, -1].map((s): P3[] => [[x * 1.2, s * 2.8, 1.2], [x, s * 1.9, 0.5], [x, s * 1.42, 0.05]])),
    [0, 1, 2].map((i): P3[] => [[4.6, 1.8 - i, 0.8], [3.4, 0.7 - i * 0.4, 0.4], [1.8, 0.1, 0]]),
  ], [])
  return (
    <group position={[4.1, 0, 0]}>
      <primitive object={racine} />
      <Grains trajets={atb} couleur="#D4542A" r={0.08} n={44} vitesse={0.35} part={has('atb') && !has('stop') ? 1 : 0} />
      <Grains trajets={pl} couleur="#9B4E9E" r={0.13} n={9} vitesse={0.25} part={has('conj') ? 1 : 0} />
      <Nom p={[0, 1.85, 0]}>{atteinte ? 'paroi fragilisée' : 'paroi et membranes'}</Nom><Nom p={[0.4, -1.85, 0.2]}>chromosome</Nom><Nom p={[-7.2, 0.95, 0]}>flagelle</Nom>
      {resiste && <Nom p={[2.7, -1.35, 0.3]}>plasmide de résistance</Nom>}
    </group>
  )
}

// ------------------------------------------------------------------ clé et serrure

function Insuline({ v }: { v: VueKit }) {
  const { racine, pieces } = usePieces('kits/insuline')
  const aff = (v.aff ?? 0) / 100, c = v.c ?? [0, 0, 0]
  const e = useRef({ y: 2, a: 0 })
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, s = e.current
    s.y = vers(s.y, 2.2 - 2.75 * borne(aff / 0.79), dt, 2); s.a = vers(s.a, c[0] === 1 ? 1 : 0, dt, 2)
    const flotte = 0.08 * (1 - aff) * Math.sin(t * 2)
    for (const k in pieces) {
      const m = pieces[k]
      if (k === 'Recepteur') {
        const mt = m.material as MeshStandardMaterial
        mt.color.lerp(new Color(c[2] === 1 ? '#A9AFB4' : '#7FA2D6'), 0.06)
        mt.emissive.set('#5FD18A'); mt.emissiveIntensity = aff >= 0.7 ? 0.14 + 0.1 * Math.sin(t * 4) : 0
        continue
      }
      // « 001 » : la chaîne A ; elle s'écarte quand le pont A7–B7 est rompu
      const A = k.includes('001') || k === 'Pont_0'
      m.position.set(A ? 1.1 * s.a : -0.2 * s.a, s.y + 0.6 + flotte + (A ? 0.5 * s.a : 0), 0)
    }
    // Pont_0 = A6–A11 (dans la chaîne A) · Pont_1 = A7–B7 · Pont_2 = A20–B19
    if (pieces.Pont_0) pieces.Pont_0.visible = c[0] !== 2
    if (pieces.Pont_1) pieces.Pont_1.visible = c[0] !== 1
    if (pieces.Pont_2) pieces.Pont_2.visible = s.a < 0.3
  })
  return (
    <group position={[0, 0.7, 0]}>
      <primitive object={racine} />
      <Grains trajets={[[[-0.75, -3, 0.6], [-0.8, -4, 0.7], [-0.9, -5.3, 0.6]], [[0.75, -3, 0.6], [0.8, -4, 0.7], [0.9, -5.3, 0.6]]]} couleur="#2F8F6B" r={0.13} n={10} vitesse={0.5} part={aff >= 0.7 ? 1 : 0} />
      <Nom p={[-3.1, 2.6, 0]}>chaîne B</Nom><Nom p={[3.1, 2.3, 0]}>chaîne A</Nom><Nom p={[0, -2.75, 1.9]}>{c[2] === 1 ? 'récepteur peu sensible' : 'récepteur'}</Nom>
      {aff >= 0.7 && <Nom p={[2.1, -4.8, 0]}>signal transmis</Nom>}
    </group>
  )
}

function Anticorps({ v }: { v: VueKit }) {
  const { racine, pieces } = usePieces('kits/anticorps')
  const aff = (v.aff ?? 0) / 100, c = v.c ?? [0, 0, 0]
  const d = useRef(1)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    d.current = vers(d.current, 1 - borne(aff / 0.79), dt, 2)
    for (const [k, s] of [['Antigene_G', -1], ['Antigene_D', 1]] as const) {
      const m = pieces[k]; if (!m) continue
      const e = 0.95 * d.current + 0.05 * (0.3 + d.current) * Math.sin(t * 2.4 + s)
      m.position.set(s * 0.72 * e, 0.7 * e, 0)
      ;(m.material as MeshStandardMaterial).color.lerp(new Color(c[0] === 2 ? '#9AA3A0' : c[0] === 1 ? '#D9A0C4' : '#E8925A'), 0.06)
    }
    const b = pieces.Boucles
    if (b) { const m = b.material as MeshStandardMaterial; m.color.lerp(new Color(c[1] === 0 ? '#E2B23A' : c[1] === 1 ? '#CDB57A' : '#B9B4A6'), 0.06) }
    for (const k of ['Fc', 'Sucres']) if (pieces[k]) opacite(pieces[k], c[2] === 1 ? 0.12 : 1)
  })
  return (
    <group position={[0, -0.5, 0]}>
      <primitive object={racine} />
      <Nom p={[-2.0, 4.35, 0]}>{c[0] === 2 ? 'protéine sans rapport' : c[0] === 1 ? 'antigène muté' : 'antigène'}</Nom><Nom p={[3.95, 1.5, 0.6]}>boucles du site de liaison</Nom>
      <Nom p={[-2.6, 0.5, 0.6]}>bras (Fab)</Nom><Nom p={[1.75, -2.2, 0.5]}>{c[2] === 1 ? 'Fc retiré' : 'fragment constant (Fc)'}</Nom>
    </group>
  )
}

function Virus({ v }: { v: VueKit }) {
  const { racine, pieces } = usePieces('kits/virus')
  const aff = (v.aff ?? 0) / 100, c = v.c ?? [0, 0, 0]
  const e = useRef({ y: 2, s: 0, a: 0, r: 1 })
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, s = e.current
    s.y = vers(s.y, 1.7 - 1.95 * borne(aff / 0.75), dt, 2); s.s = vers(s.s, c[2] === 1 ? 1 : 0, dt, 1.6)
    s.a = vers(s.a, c[1] === 0 ? 0 : c[1] === 1 ? 0.6 : 1, dt, 2); s.r = vers(s.r, c[0] === 2 ? 0 : 1, dt, 2)
    const y = s.y + 0.07 * (1.1 - aff) * Math.sin(t * 1.8)
    for (const k in pieces) {
      const m = pieces[k]
      if (k === 'Hote') continue
      if (k === 'Recepteurs') { opacite(m, s.r); (m.material as MeshStandardMaterial).color.lerp(new Color(c[0] === 1 ? '#C9A27A' : '#5F86D1'), 0.06); continue }
      m.position.y = y
      if (k.includes('envelope')) { opacite(m, 1 - 0.95 * s.s); m.scale.setScalar(1 + 0.12 * s.s) }
      if (k.includes('spike')) { m.rotation.z = Math.PI; m.scale.setScalar(1 + 0.42 * s.s); opacite(m, 1 - 0.5 * s.s) }
      if (k === 'Anticorps') { m.scale.setScalar(1.35 - 0.35 * Math.max(0.001, s.a)); opacite(m, borne(s.a * 1.2)) }
    }
  })
  return (
    <group position={[0, 1.0, 0]}>
      <primitive object={racine} />
      <Nom p={[-3.9, 2.9, 0]}>{c[2] === 1 ? 'enveloppe dissoute' : 'enveloppe et spicules'}</Nom><Nom p={[4.1, -3.3, 0.8]}>{c[0] === 2 ? 'aucun récepteur' : 'récepteurs'}</Nom><Nom p={[-3.9, -5.2, 2.4]}>cellule</Nom>
      {c[1] > 0 && <Nom p={[4.2, -0.4, 0.6]}>anticorps</Nom>}
    </group>
  )
}

function Crispr({ v }: { v: VueKit }) {
  const { racine, pieces } = usePieces('kits/crispr')
  // ces pièces ont plusieurs matières : ce sont des groupes, pas des maillages
  const [guide, gauche, droite] = useMemo(() => ['Guide', 'ADN_gauche', 'ADN_droite'].map((k) => racine.getObjectByName(k)), [racine])
  const e = useRef({ o: 0, c: 0 })
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, s = e.current
    // sans PAM, la Cas9 ne s'ancre pas : elle glisse le long de l'ADN
    s.o = vers(s.o, v.pam === false ? 1 : 0, dt, 2); s.c = vers(s.c, v.coupe ? 1 : 0, dt, 1.6)
    const x = s.o * 1.3 * Math.sin(t * 0.9)
    pieces.Lobe_REC?.position.set(x, 0.75 * s.o, -0.6 * s.o)
    pieces.Lobe_NUC?.position.set(x, -0.75 * s.o, -0.6 * s.o)
    if (guide) { guide.visible = !!v.guide; guide.position.set(x, -0.9 * s.o, 0.5 * s.o) }
    droite?.position.set(0.75 * s.c, 0, 0); gauche?.position.set(-0.35 * s.c, 0, 0)
    const ci = pieces.Ciseaux
    if (ci) { ci.visible = v.pam !== false; const m = ci.material as MeshStandardMaterial; m.emissive.set('#FF4A1A'); m.emissiveIntensity = s.c * (0.6 + 0.4 * Math.sin(t * 6)) }
  })
  return (
    <group>
      <primitive object={racine} />
      <Nom p={[-1.2, 3.5, 0.8]}>Cas9 · lobe qui reconnaît</Nom><Nom p={[1.4, -3.3, 0.8]}>Cas9 · lobe qui coupe</Nom>
      {v.guide && <Nom p={[-4.6, -2.3, 0]}>ARN guide</Nom>}<Nom p={[3.3, 1.75, 0.8]}>{v.pam === false ? 'pas de PAM' : 'PAM'}</Nom><Nom p={[-5.3, 1.6, 0]}>ADN</Nom>
      {v.coupe && <Nom p={[1.9, -1.6, 2.4]}>double brin coupé</Nom>}
    </group>
  )
}

const KITS: Record<string, { vue: (p: { v: VueKit }) => ReactNode; demi: [number, number]; dir: P3; aide: string }> = {
  neurone: { vue: Neurone, demi: [9.3, 5], dir: [0.12, 0.12, 1], aide: 'Un neurone : corps, dendrites, axone gainé de myéline et boutons ; un signal le parcourt.' },
  mitochondrie: { vue: Mitochondrie, demi: [3.7, 2.5], dir: [0.25, 0.3, 1], aide: 'Une mitochondrie ouverte : crêtes, ATP synthases, protons pompés et ATP qui sort.' },
  chloroplaste: { vue: Chloroplaste, demi: [3.7, 2.6], dir: [0.2, 0.3, 1], aide: 'Un chloroplaste ouvert : piles de thylakoïdes, lumière captée, oxygène et sucres produits.' },
  membrane: { vue: Membrane, demi: [5.6, 3.6], dir: [0.12, 0.28, 1], aide: 'Une membrane : bicouche de lipides, aquaporine et pompe sodium-potassium.' },
  petase: { vue: Petase, demi: [5.4, 3], dir: [0.1, 0.35, 1], aide: 'La PETase et une chaîne de plastique engagée dans sa fente.' },
  bacterie: { vue: Bacterie, demi: [8.6, 3.2], dir: [0.22, 0.25, 1], aide: 'Une bactérie ouverte : paroi, chromosome, ribosomes et flagelle qui tourne.' },
  insuline: { vue: Insuline, demi: [4.6, 5.1], dir: [0.15, 0.3, 1], aide: 'L’insuline, ses deux chaînes et ses ponts, face à son récepteur.' },
  anticorps: { vue: Anticorps, demi: [5.6, 5], dir: [0.12, 0.15, 1], aide: 'Un anticorps en Y : deux bras, leurs boucles face à l’antigène, et le fragment constant.' },
  virus: { vue: Virus, demi: [5.8, 5.6], dir: [0.1, 0.22, 1], aide: 'Un virus ouvert, au-dessus d’une cellule qui porte des récepteurs.' },
  crispr: { vue: Crispr, demi: [6.8, 4], dir: [0.1, 0.18, 1], aide: 'La Cas9 autour de l’ADN, son ARN guide apparié au site visé.' },
}

export function KitVivant({ id, vue }: { id: string; vue: VueKit }) {
  const k = KITS[id]
  if (!k) return null
  const Vue = k.vue
  return <SceneModele demi={k.demi} dir={k.dir} aide={k.aide}><Vue v={vue} /></SceneModele>
}
