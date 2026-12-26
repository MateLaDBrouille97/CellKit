import { memo, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, type Group } from 'three'
import { Etiquette, Lueur } from '@/components/cortex/Cortex3D'
import { borne, Grains, opacite, pseudo, SceneModele, usePieces, vers, type P3 } from '@/components/kits/outils3d'
import { horlogeMol } from '@/components/fonction/KitMolecules'
import { Fleche, Maillon } from '@/components/fonction/Reperage'

/**
 * La synapse en deux échelles (entière, puis la fente agrandie) et le neurone
 * pyramidal. Modèles : outils/blender/neurones.py. La fusion de la vésicule est
 * une suite de clés de forme : amarrée → serrée → pore → oméga → plate.
 * Le temps vient de horlogeMol, écrit par la page Cortex.
 *
 * Sources : Südhof 2013 (10.1016/j.neuron.2013.10.022), Clements 1992
 * (10.1126/science.1359647), Nowak 1984 (10.1038/307462a0), Danbolt 2001
 * (10.1016/s0301-0082(00)00067-8), Watanabe 2013 (10.1038/nature12809).
 */

const SYN = 'fonctions/synapse', FEN = 'fonctions/fente', NEU = 'fonctions/neurone_pyramidal'
const GLU = '#D4542A', CA = '#22A7BD', NA = '#F2C230'
const matiere = (m: Mesh) => m.material as MeshStandardMaterial
const Nom = ({ p, on = false, children }: { p: P3; on?: boolean; children: string }) => <Etiquette position={p} fort={on} couleur={on ? '#B8431F' : '#151A1A'}>{children}</Etiquette>
/** Allume une pièce, en douceur. */
const allume = (m: Mesh | undefined, cible: number, dt: number, couleur = '#D4542A') => {
  if (!m) return
  const t = matiere(m); m.userData.a = vers(m.userData.a ?? 0, cible, dt, 5); t.emissive.set(couleur); t.emissiveIntensity = m.userData.a
}

/* ============================================================ la synapse entière */

const Entiere = memo(function Entiere({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces(SYN)
  const onde = useRef<Mesh>(null)
  const [repos, excite] = useMemo(() => [new Color('#F4D3B8'), new Color('#FFB27A')], [])
  useFrame((_, dt) => {
    const p = horlogeMol.p
    // le potentiel d'action descend l'axone, puis gagne tout le bouton
    if (onde.current) { onde.current.visible = etape === 0; const y = 5.0 - 4.4 * p; onde.current.position.set(y > 3.6 ? 0.1 : 0, y, y > 3.6 ? -0.82 : -0.3); onde.current.scale.setScalar(y > 3.6 ? 0.56 : 0.6 + 1.9 * Math.sin(Math.min(1, (3.6 - y) / 1.8) * Math.PI / 2)) }
    allume(pieces.Bouton, etape === 0 ? 0.22 * p : etape === 1 ? 0.12 : 0, dt)
    allume(pieces.Zone_active, etape === 1 || etape === 2 ? 0.7 : 0, dt)
    allume(pieces.Densite, etape === 3 || etape === 4 ? 0.35 : 0, dt)
    allume(pieces.Astrocyte, etape === 5 ? 0.3 : 0, dt, '#5FAE3F')
    // l'épine se dépolarise
    for (const n of ['Epine', 'Col']) { const m = pieces[n]; m.userData.v = vers(m.userData.v ?? 0, etape === 4 ? borne(p * 2) : etape === 5 ? 1 - p : 0, dt, 5); matiere(m).color.copy(repos).lerp(excite, m.userData.v) }
  })
  return (
    <group position={[-0.95, -0.55, 0]}>
      <primitive object={racine} />
      <mesh ref={onde} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1, 0.07, 12, 60]} /><meshStandardMaterial color={GLU} emissive={GLU} emissiveIntensity={0.8} /></mesh>
      {/* la zone que montre l'autre panneau */}
      <mesh position={[0, 0.2, 0.25]} scale={[1.75, 0.95, 1]}><torusGeometry args={[1, 0.022, 8, 90]} /><meshStandardMaterial color="#B8431F" /></mesh>
      <Nom p={[-2.3, 4.2, 0]} on={etape === 0}>bouton de l’axone</Nom>
      <Nom p={[-2.35, 1.3, 0.3]} on={etape === 2}>vésicules</Nom>
      <Nom p={[-2.9, -1.7, 0.2]} on={etape === 4}>épine dendritique</Nom>
      <Nom p={[4.7, 2.1, 0]} on={etape === 5}>astrocyte</Nom>
      <Nom p={[-2.6, -4.95, 0.6]}>dendrite du neurone suivant</Nom>
    </group>
  )
})

/* ============================================================ la fente agrandie */

const YE = -1.5
const ETATS = ['base', 'serree', 'pore', 'omega', 'plate'] as const
/** Où en est la fusion : 0 amarrée, 1 SNARE serrés, 2 pore, 3 oméga, 4 membrane plate. */
const fusion = (e: number, p: number) => e < 2 ? 0 : e === 2 ? (p < 0.35 ? p / 0.35 : p < 0.55 ? 1 + (p - 0.35) / 0.2 : 2 + (p - 0.55) / 0.45) : e === 3 ? 3 + borne((p - 0.55) / 0.45) : 4
const poids = (m: Mesh, noms: readonly string[], f: number) => {
  const d = m.morphTargetDictionary, w = m.morphTargetInfluences
  if (!d || !w) return
  const i = Math.min(noms.length - 2, Math.floor(f)), q = f - i
  noms.forEach((n, k) => { if (n in d) w[d[n]] = k === i ? 1 - q : k === i + 1 ? q : 0 })
}

const NG = 54, NC = 26
const alea = (i: number, k: number) => pseudo(i * 7 + k * 131 + 1)
const RECEPTEURS = [-2.45, -1.22, 0, 1.22, 2.45]

/** Le glutamate et le calcium : une position par grain, à tout instant du récit. */
function Messagers({ etape }: { etape: number }) {
  const glu = useRef<InstancedMesh>(null), ca = useRef<InstancedMesh>(null)
  const [gg, gc] = useMemo(() => [new SphereGeometry(0.085, 12, 9), new SphereGeometry(0.08, 12, 9)], [])
  const o = useMemo(() => new Object3D(), [])
  useFrame(() => {
    const { p, t } = horlogeMol
    if (glu.current) {
      const f = fusion(etape, p), centre = f <= 1 ? 3.02 - 0.28 * f : f <= 2 ? 2.74 + 0.06 * (f - 1) : f <= 3 ? 2.8 - 0.29 * (f - 2) : 2.51
      for (let i = 0; i < NG; i++) {
        // dans la vésicule, le grain tremble sur place
        const th = alea(i, 1) * 6.283, r = 0.86 * Math.cbrt(alea(i, 2)), c = 2 * alea(i, 3) - 1, s = Math.sqrt(1 - c * c)
        const x0 = r * s * Math.cos(th) + 0.03 * Math.sin(t * 5 + i), y0 = centre + r * c + 0.03 * Math.cos(t * 4 + i * 2), z0 = -Math.abs(r * s * Math.sin(th)) * 0.9 + 0.05
        // dans la fente, il finit près d'un récepteur
        const k = i % 5, x1 = RECEPTEURS[k] + (alea(i, 4) - 0.5) * 0.9 + 0.05 * Math.sin(t * 6 + i), y1 = -0.35 + 0.35 * alea(i, 5) + 0.05 * Math.cos(t * 5 + i), z1 = 0.35 - 1.1 * alea(i, 6)
        const depart = 0.55 + 0.6 * alea(i, 7), u = etape < 2 ? 0 : etape === 2 ? borne((p - depart) / 0.9) : etape === 3 ? borne((1 + p - depart) / 0.75) : 1
        let x = x0, y = y0, z = z0, taille = 1
        if (u > 0) { // par le pore, puis en éventail
          const a = borne(u / 0.35), b = borne((u - 0.35) / 0.65), e = b * b * (3 - 2 * b), px = (alea(i, 8) - 0.5) * 0.5
          x = b > 0 ? px + (x1 - px) * e : x0 + (px - x0) * a; y = b > 0 ? 0.95 + (y1 - 0.95) * e : y0 + (0.95 - y0) * a; z = b > 0 ? -0.1 + (z1 + 0.1) * e : z0 + (-0.1 - z0) * a
        }
        if (etape === 5) { // vers les transporteurs de l'astrocyte
          const q = borne((p - 0.35 * alea(i, 9)) / 0.6), ty = [1.0, -0.05, -1.1][i % 3], e = q * q * (3 - 2 * q)
          x += (5.95 - x) * e; y += (ty - y) * borne(e * 1.6); z += (0.1 - z) * e; taille = borne((1 - q) * 6)
        }
        o.position.set(x, y, z); o.scale.setScalar(Math.max(1e-4, taille)); o.updateMatrix(); glu.current.setMatrixAt(i, o.matrix)
      }
      glu.current.instanceMatrix.needsUpdate = true
    }
    if (ca.current) {
      for (let i = 0; i < NC; i++) {
        const s = i % 2 ? 1 : -1, d = alea(i, 11) * 0.45, u = etape === 0 ? 0 : etape === 1 ? borne((p - d) / 0.5) : 1
        const x0 = s * 3.45 + (alea(i, 12) - 0.5) * 1.1, y0 = 0.2 + 0.45 * alea(i, 13)
        // dehors → pore du canal → synaptotagmine
        const x2 = s * 1.95 + (alea(i, 14) - 0.5) * 0.9, y2 = (etape >= 2 ? 2.55 : 2.95) + (alea(i, 15) - 0.5) * 0.7
        const a = borne(u / 0.5), b = borne((u - 0.5) / 0.5)
        const x = b > 0 ? s * 3.45 + (x2 - s * 3.45) * b : x0 + (s * 3.45 - x0) * a, y = b > 0 ? 2.0 + (y2 - 2.0) * b : y0 + (2.0 - y0) * a
        o.position.set(x + 0.04 * Math.sin(t * 5 + i), y + 0.04 * Math.cos(t * 6 + i), 0.5 + 0.12 * alea(i, 16))
        o.scale.setScalar(Math.max(1e-4, etape < 3 ? 1 : etape === 3 ? 1 - p : 0)); o.updateMatrix(); ca.current.setMatrixAt(i, o.matrix)
      }
      ca.current.instanceMatrix.needsUpdate = true
    }
  })
  return (
    <>
      <instancedMesh ref={glu} args={[gg, undefined, NG]} frustumCulled={false}><meshStandardMaterial color={GLU} emissive={GLU} emissiveIntensity={0.3} roughness={0.35} /></instancedMesh>
      <instancedMesh ref={ca} args={[gc, undefined, NC]} frustumCulled={false}><meshStandardMaterial color={CA} emissive={CA} emissiveIntensity={0.35} roughness={0.35} /></instancedMesh>
    </>
  )
}

/** Le bouchon de magnésium des récepteurs NMDA : il part quand l'épine est dépolarisée. */
function Magnesium({ etape }: { etape: number }) {
  const g = useRef<Group>(null)
  useFrame(({ clock }, dt) => {
    if (!g.current) return
    const parti = etape === 4 && horlogeMol.p > 0.5 ? 1 : 0
    g.current.children.forEach((m, i) => { const u = (m.userData.u = vers(m.userData.u ?? 0, parti, dt, 4)); m.position.set((i ? 1.22 : -1.22) + (i ? 0.45 : -0.45) * u, YE + 0.42 + 1.25 * u + 0.02 * Math.sin(clock.elapsedTime * 4), 0.42) })
  })
  return <group ref={g}>{[0, 1].map((i) => <mesh key={i}><sphereGeometry args={[0.13, 18, 14]} /><meshStandardMaterial color="#4A514E" roughness={0.35} /></mesh>)}</group>
}

const NA_TRAJETS: P3[][] = [-2.45, 0, 2.45].map((x) => [[x + 0.35, -0.2, 0.5], [x, -0.75, 0.42], [x, YE, 0.36], [x + 0.1, YE - 0.8, 0.45], [x - 0.35, YE - 1.5, 0.5]])
const NMDA_TRAJETS: P3[][] = [-1.22, 1.22].map((x) => [[x + 0.3, -0.2, 0.5], [x, -0.75, 0.42], [x, YE, 0.36], [x - 0.1, YE - 0.8, 0.45], [x + 0.3, YE - 1.5, 0.5]])

const Fente = memo(function Fente({ etape }: { etape: number }) {
  const { racine, pieces } = usePieces(FEN)
  const neuve = useRef<Group>(null)
  // les pièces à clés de forme : chaque page a ses propres réglages
  const formes = useMemo(() => {
    const l = Object.values(pieces); l.forEach((m) => { if (m.morphTargetInfluences) m.morphTargetInfluences = m.morphTargetInfluences.map(() => 0) })
    return { membrane: [pieces.Membrane_pre, pieces.Vesicule], snare: l.filter((m) => /^(Synaptobrevine|Syntaxine|SNAP25|Synaptotagmine)/.test(m.name) || /^(Synaptobrevine|Syntaxine|SNAP25|Synaptotagmine)/.test(m.parent?.name ?? '')) }
  }, [pieces])
  const objetNeuf = useMemo(() => { const m = pieces.Vesicule_neuve; m.visible = false; return { geometry: m.geometry, material: m.material } }, [pieces])
  const groupe = (nom: string): Mesh[] => { const o = racine.getObjectByName(nom); const l: Mesh[] = []; o?.traverse((m) => { if (m instanceof Mesh) l.push(m) }); return l }
  const lots = useMemo(() => ({ ampa: [0, 1, 2].flatMap((k) => groupe(`AMPA_${k}`)), nmda: [0, 1].flatMap((k) => groupe(`NMDA_${k}`)), eaat: [0, 1, 2].flatMap((k) => groupe(`EAAT_${k}`)), canal: [...groupe('Canal_G'), ...groupe('Canal_D')] }), [racine]) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => {
    const p = horlogeMol.p, f = fusion(etape, p)
    formes.membrane.forEach((m) => poids(m, ETATS, f))
    formes.snare.forEach((m) => { const g = f <= 1 ? f : Math.min(2, 1 + (f - 1) / 1.4); if (m.morphTargetDictionary && 'bascule' in m.morphTargetDictionary) poids(m, ['base', 'serree', 'bascule', 'debout'], g <= 1 ? g : 1 + 2 * (g - 1)); else poids(m, ['base', 'serree', 'debout'], g) })
    const a = (l: Mesh[], v: number, c?: string) => l.forEach((m) => allume(m, v, dt, c))
    a(lots.canal, etape === 1 ? 0.55 : 0, '#22A7BD'); a(lots.ampa, etape === 4 ? 0.4 : 0, '#5FD05F'); a(lots.nmda, etape === 4 && p > 0.5 ? 0.45 : 0, '#8A5FD6'); a(lots.eaat, etape === 5 ? 0.5 : 0, '#E8A020')
    if (neuve.current) { // la membrane est reprise à côté de la zone active
      const u = etape === 5 ? borne((p - 0.1) / 0.8) : 0; neuve.current.visible = u > 0.01
      neuve.current.position.set(-4.35, 1.9 + 2.1 * u, 0.05); neuve.current.scale.setScalar(0.2 + 0.45 * borne(u * 1.8))
    }
  })
  return (
    <group position={[-0.95, -0.95, 0]}>
      <primitive object={racine} />
      <group ref={neuve}><mesh geometry={objetNeuf.geometry} material={objetNeuf.material} /></group>
      <Messagers etape={etape} />
      <Magnesium etape={etape} />
      <Grains page trajets={NA_TRAJETS} couleur={NA} r={0.085} n={30} vitesse={0.7} part={etape === 4 ? 1 : 0} />
      <NaNmda etape={etape} />
      {etape <= 2 && <Nom p={[-0.05, 4.55, 0]} on={etape === 0}>vésicule amarrée</Nom>}
      {etape !== 5 && <Nom p={[-4.6, 0.62, 0.3]} on={etape === 1}>canal Ca²⁺</Nom>}
      {etape <= 2 && <Nom p={[3.15, 2.95, 0.4]} on={etape === 2}>synaptotagmine : le capteur</Nom>}
      {etape <= 3 && <Nom p={[-2.55, etape === 3 ? 3.4 : 2.45, 0.4]} on={etape === 2}>SNARE</Nom>}
      {etape === 3 && <Nom p={[0, 0.55, 0.6]} on>glutamate</Nom>}
      {etape !== 3 && <Nom p={[-0.4, 0.62, 0.3]}>fente ≈ 20 nm</Nom>}
      <Nom p={[-3.55, -0.75, 0.3]} on={etape === 4}>AMPA</Nom>
      <Nom p={[1.22, 0.02, 0.5]} on={etape === 4}>NMDA</Nom>
      {etape === 4 && <Nom p={[-0.1, -3.35, 0.4]} on>Na⁺ : l’épine se dépolarise</Nom>}
      {etape !== 4 && <Nom p={[-0.1, -3.05, 0.4]}>densité postsynaptique</Nom>}
      <Nom p={[6.1, 3.95, 0]} on={false}>astrocyte</Nom>
      {etape === 5 && <Nom p={[4.9, -2.1, 0.4]} on>EAAT : recapture</Nom>}
      {etape === 5 && <Nom p={[-4.4, 1.15, 0.4]} on>membrane reprise à côté</Nom>}
    </group>
  )
})
/** Le NMDA s'ouvre en second : ses ions passent quand le magnésium est parti. */
function NaNmda({ etape }: { etape: number }) {
  const g = useRef<Group>(null)
  useFrame(() => { if (g.current) g.current.visible = etape === 4 && horlogeMol.p > 0.62 })
  return <group ref={g}><Grains page trajets={NMDA_TRAJETS} couleur={CA} r={0.08} n={14} vitesse={0.7} /></group>
}

export const SynapseEnAction = memo(function SynapseEnAction({ etape }: { etape: number }) {
  return (
    <div className="flex h-full w-full items-stretch gap-1 max-[1023px]:flex-col">
      <Maillon titre="1 · La synapse entière" legende="bouton ≈ 1 µm, ouvert ; l’anneau rouge marque la zone agrandie" actif={etape === 0} className="max-[1023px]:min-h-[380px]" style={{ flexGrow: 0.72, flexBasis: 0 }}>
        <SceneModele demi={[5.9, 6.0]} dir={[0.16, 0.1, 1]} aide="La synapse entière, ouverte : le bouton et ses vésicules, l’épine du neurone suivant, l’astrocyte."><Entiere etape={etape} /></SceneModele>
      </Maillon>
      <Fleche facteur="× 10" />
      <Maillon titre="2 · La fente, agrandie" legende="orange : glutamate · turquoise : calcium · jaune : sodium · gris : magnésium" actif={etape > 0} className="max-[1023px]:min-h-[400px]" style={{ flexGrow: 1.28, flexBasis: 0 }}>
        <SceneModele demi={[6.4, 4.75]} dir={[0.1, 0.12, 1]} aide="La fente synaptique en coupe : la vésicule fusionne, le glutamate traverse, les récepteurs s’ouvrent, l’astrocyte recapte."><Fente etape={etape} /></SceneModele>
      </Maillon>
    </div>
  )
})

/* ============================================================ le neurone pyramidal */

const NOEUDS = [-1.0, -0.3, 0.4, 1.1, 1.8, 2.5]
const ABIMES = [2, 3]
const PSP: P3[][] = [[[-3.2, 3.2, 0], [-2.62, 2.2, 0.12], [-2.6, 1.1, 0.16], [-2.6, 0.2, 0.34]], [[-2.0, 3.2, 0], [-2.55, 2.2, 0.12], [-2.58, 1.1, 0.16], [-2.5, 0.1, 0.34]], [[-3.6, -0.6, 0.35], [-3.1, -0.4, 0.25], [-2.75, -0.1, 0.34]], [[-3.45, 1.5, 0.2], [-2.9, 1.15, 0.1], [-2.6, 0.7, 0.18], [-2.6, 0.1, 0.34]]]

/** L'influx : il part du segment initial et saute de nœud en nœud ; sur une gaine abîmée il ralentit, puis s'éteint. */
function Influx({ etape, abime }: { etape: number; abime: boolean }) {
  const g = useRef<Group>(null)
  useFrame(() => {
    if (!g.current) return
    const u = horlogeMol.p; let x = -1.95, vu = etape > 0
    if (etape >= 2) {
      if (!abime) { const k = Math.floor(u * (NOEUDS.length + 1)); x = k === 0 ? -1.95 : NOEUDS[Math.min(k - 1, NOEUDS.length - 1)] }
      else if (u < 0.3) { const k = Math.floor((u / 0.3) * 3); x = k === 0 ? -1.95 : NOEUDS[k - 1] }
      else if (u < 0.75) x = NOEUDS[1] + (NOEUDS[3] - NOEUDS[1]) * Math.min(1, (u - 0.3) / 0.45) * 0.7
      else vu = false
    }
    g.current.visible = vu; g.current.position.set(x, -0.1, 0.05)
  })
  return <group ref={g}><Lueur position={[0, 0, 0]} r={0.11} /></group>
}

const Neurone = memo(function Neurone({ etape, abime }: { etape: number; abime: boolean }) {
  const { racine, pieces } = usePieces(NEU)
  useFrame((_, dt) => {
    allume(pieces.Corps, etape === 0 ? 0.16 : 0, dt); allume(pieces.Segment_initial, etape === 1 ? 1 : 0.1, dt); allume(pieces.Noeuds, etape === 2 ? 0.7 : 0.1, dt, '#2F7FC1'); allume(pieces.Oligodendrocyte, etape === 3 ? 0.35 : 0, dt, '#E8A020')
    for (const k of ABIMES) for (const n of [`Gaine_${k}`, `Bras_${k}`]) racine.getObjectByName(n)?.traverse((m) => { if (m instanceof Mesh) { m.userData.o = vers(m.userData.o ?? 1, abime ? 0.14 : 1, dt, 4); opacite(m, m.userData.o) } })
  })
  return (
    <group position={[0.1, -0.35, 0]}>
      <primitive object={racine} />
      <Grains page trajets={PSP} couleur={GLU} r={0.045} n={26} vitesse={0.45} part={etape === 0 ? 1 : 0} />
      <Influx etape={etape} abime={abime} />
      <Nom p={[-1.35, 2.85, 0]} on={etape === 0}>dendrites et épines : reçoivent</Nom>
      <Nom p={[-3.55, 0.3, 0.3]}>corps cellulaire</Nom>
      <Nom p={[-1.95, -0.55, 0.2]} on={etape === 1}>segment initial : décide</Nom>
      <Nom p={[-0.65, 0.3, 0.2]} on={etape === 2}>gaine de myéline</Nom>
      <Nom p={[1.8, 0.3, 0.2]} on={etape === 2}>nœud de Ranvier</Nom>
      <Nom p={[-0.75, -1.4, 0.2]} on={etape === 3}>oligodendrocyte</Nom>
      <Nom p={[1.75, -2.75, -0.4]} on={etape === 3}>axone voisin, gainé aussi</Nom>
      <Nom p={[3.55, 0.95, 0.1]}>boutons</Nom>
    </group>
  )
})
export const NeuronePyramidal = memo(function NeuronePyramidal({ etape, abime }: { etape: number; abime: boolean }) {
  return <SceneModele demi={[4.6, 3.35]} dir={[0.12, 0.1, 1]} aide="Un neurone pyramidal : dendrites hérissées d’épines, corps, segment initial, axone gainé de myéline par un oligodendrocyte."><Neurone etape={etape} abime={abime} /></SceneModele>
})
