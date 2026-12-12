import { Fleche } from '@/components/V3Shell'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { createRoot, type Root } from 'react-dom/client'
import type { ReactNode } from 'react'
import { CatmullRomCurve3, Group, Vector3, type Mesh } from 'three'
import type { SimModel, SimCell } from '@/sim/engine'
import type { Choix, Parcours } from '@/lib/parcours'

/**
 * Le parcours, dans la scène : une pastille numérotée par étape, posée sur une
 * cellule vivante du bon type et qui la suit ; la pastille de l'étape en cours
 * grossit et porte son nom. Quand le tissu a un sens, une flèche courbe va de
 * la première étape à la dernière, avec des chevrons qui avancent.
 */
const ACCENT = '#B4472F'

/**
 * La cellule que suit une étape. Pour que l'histoire se lise d'un trait, chaque étape prend la
 * cellule de son type la plus proche de celle de l'étape d'avant (dans la même crypte, le même
 * tube) ; « haut » et « bas » se limitent d'abord au quart le plus haut (ou le plus bas).
 */
function choisir(cells: SimCell[], choix: Choix = 'centre', pres?: { x: number; y: number } | null): SimCell | null {
  const vivantes = cells.filter((c) => c.dying < 0.2)
  let l = vivantes.length ? vivantes : cells
  if (!l.length) return null
  if (choix === 'haut' || choix === 'bas') {
    const ys = l.map((c) => c.y).sort((a, b) => a - b)
    const seuil = choix === 'haut' ? ys[Math.floor(ys.length * 0.75)] : ys[Math.ceil(ys.length * 0.25) - 1] ?? ys[0]
    l = l.filter((c) => (choix === 'haut' ? c.y >= seuil : c.y <= seuil))
    if (!pres) return l.reduce((a, b) => ((choix === 'haut' ? b.y > a.y : b.y < a.y) ? b : a))
  }
  if (choix === 'gauche') return l.reduce((a, b) => (b.x < a.x ? b : a))
  if (choix === 'droite') return l.reduce((a, b) => (b.x > a.x ? b : a))
  const cx = pres ? pres.x : l.reduce((s, c) => s + c.x, 0) / l.length
  const cy = pres ? pres.y : l.reduce((s, c) => s + c.y, 0) / l.length
  return l.reduce((a, b) => (Math.hypot(b.x - cx, b.y - cy) < Math.hypot(a.x - cx, a.y - cy) ? b : a))
}

/**
 * Des étiquettes HTML collées à des points de la scène. Une seule racine React pour toutes
 * (drei/Html en crée une par étiquette, et la première restait parfois vide), posée sur le
 * parent du canevas dès la première image ; chaque image, on projette les points à l'écran.
 */
export function Etiquettes({ n, ou, contenu, deps, cote }: {
  n: number
  /** Le côté du libellé (1 à droite du point, -1 à gauche) ; sans lui, le contenu est centré sur le point. */
  cote?: (i: number, x: number) => 1 | -1
  /** Le point de l'étiquette i (faux : la cacher). */
  ou: (i: number, out: Vector3) => boolean
  contenu: (i: number) => ReactNode
  deps: unknown[]
}) {
  const gl = useThree((st) => st.gl)
  const camera = useThree((st) => st.camera)
  const hote = useRef<HTMLDivElement | null>(null)
  const racine = useRef<Root | null>(null)
  const v = useMemo(() => new Vector3(), [])
  const dessine = () => racine.current?.render(
    <>{Array.from({ length: n }, (_, i) => (
      <div key={i} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'auto', willChange: 'transform', display: 'none' }}>
        <div style={{ transform: 'translate(-50%, -50%)' }}>{contenu(i)}</div>
      </div>
    ))}</>,
  )
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(dessine, deps)
  useEffect(() => () => {
    const r = racine.current, h = hote.current
    racine.current = null; hote.current = null
    window.setTimeout(() => { r?.unmount(); h?.remove() }, 0)
  }, [])
  useFrame(() => {
    if (!hote.current) {
      const p = gl.domElement.parentElement
      if (!p) return
      const h = document.createElement('div')
      h.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:15;overflow:hidden'
      h.className = 'ck-etiquettes'
      p.appendChild(h)
      hote.current = h
      racine.current = createRoot(h)
      dessine()
      return
    }
    const w = gl.domElement.clientWidth, hgt = gl.domElement.clientHeight
    const els = hote.current.children
    for (let i = 0; i < n; i++) {
      const el = els[i] as HTMLElement | undefined
      if (!el) continue
      if (!ou(i, v)) { el.style.display = 'none'; continue }
      v.project(camera)
      if (v.z > 1) { el.style.display = 'none'; continue }
      el.style.display = 'block'
      const sx = ((v.x + 1) / 2) * w
      el.style.transform = `translate(${sx}px, ${((1 - v.y) / 2) * hgt}px)`
      if (cote) {
        // le numéro reste sur le point ; le libellé part vers l'extérieur de l'objet
        const inner = el.firstElementChild as HTMLElement | null
        let c = cote(i, sx / w)
        // un libellé qui sortirait du cadre passe de l'autre côté
        const lw = inner?.offsetWidth ?? 0
        if (c > 0 && sx + lw - 13 > w) c = -1
        else if (c < 0 && sx - lw + 13 < 0) c = 1
        if (inner && inner.dataset.cote !== String(c)) {
          inner.dataset.cote = String(c)
          inner.style.transform = c > 0 ? 'translate(-13px, -50%)' : 'translate(calc(-100% + 13px), -50%)'
          const b = inner.querySelector('button') as HTMLElement | null
          if (b) b.style.flexDirection = c > 0 ? 'row' : 'row-reverse'
        }
      }
    }
  })
  return null
}

export function ParcoursSim({ model, parcours, actif, onChoisir }: {
  model: SimModel; parcours: Parcours; actif: number; onChoisir: (i: number) => void
}) {
  // les cellules migrent : la flèche se trace une fois le tissu en place, et chaque étape
  // revoit régulièrement quelle cellule elle suit (la plus haute d'il y a une minute ne l'est plus)
  const [pret, setPret] = useState(0)
  useEffect(() => { const id = window.setInterval(() => setPret((x) => x + 1), 4000); return () => window.clearInterval(id) }, [])
  const revue = useRef(0)
  // chaque étape suit une cellule ; on la garde tant qu'elle existe et reste du bon type
  const suivies = useRef<(number | null)[]>(parcours.etapes.map(() => null))
  const ancres = useRef<Group[]>([])
  const trouve = (i: number): SimCell | null => {
    const e = parcours.etapes[i]
    const id = suivies.current[i]
    let c = id != null ? model.cells.find((x) => x.id === id) ?? null : null
    if (!c || !e.types.includes(c.type) || c.dying > 0.6 || revue.current > 1.5) {
      const avant = i > 0 ? model.cells.find((x) => x.id === suivies.current[i - 1]) ?? null : null
      c = choisir(model.cells.filter((x) => e.types.includes(x.type)), e.choix, avant)
      suivies.current[i] = c ? c.id : null
    }
    return c
  }
  // la flèche : de la première à la dernière étape, figée au montage (le tissu garde sa forme)
  const fleche = useMemo(() => {
    if (!parcours.sens) return null
    // une courbe qui passe par chaque étape (dans l'ordre), un peu devant les cellules
    let avant: SimCell | null = null
    const pts = parcours.etapes.map((e) => {
      const c = choisir(model.cells.filter((x) => e.types.includes(x.type)), e.choix, avant)
      if (c) avant = c
      return c ? new Vector3(c.x, c.y, c.z + 9) : null
    }).filter((p): p is Vector3 => !!p)
    // les étapes « à côté » (pigment, gardiens) qui reviendraient en arrière sont écartées de la courbe
    const ordonnes = pts.filter((p, i) => i === 0 || p.distanceTo(pts[0]) >= pts[i - 1].distanceTo(pts[0]) - 2)
    if (ordonnes.length < 2 || ordonnes[0].distanceTo(ordonnes[ordonnes.length - 1]) < 8) return null
    return new CatmullRomCurve3(ordonnes, false, 'centripetal')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, parcours, Math.min(pret, 1)])
  const chevrons = useRef<Group>(null)
  const t = useRef(0)
  useFrame((_, dt) => {
    t.current += dt
    revue.current += dt
    parcours.etapes.forEach((_, i) => {
      const g = ancres.current[i]
      if (!g) return
      const c = trouve(i)
      g.visible = !!c
      if (c) {
        const v = new Vector3(c.x, c.y, c.z + 6)
        // première pose : d'un coup ; ensuite la pastille suit la cellule en douceur
        if (!g.userData.pose) { g.position.copy(v); g.userData.pose = true } else g.position.lerp(v, 0.2)
      }
    })
    if (revue.current > 1.5) revue.current = 0
    if (fleche && chevrons.current) {
      chevrons.current.children.forEach((m, k, all) => {
        const f = (t.current * 0.12 + k / all.length) % 1
        const p = fleche.getPointAt(f), d = fleche.getTangentAt(f)
        m.position.copy(p)
        ;(m as Mesh).quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d)
        m.scale.setScalar(Math.min(1, f * 8, (1 - f) * 8))
      })
    }
  })
  return (
    <group>
      {fleche && (
        <group>
          <mesh raycast={() => null}><tubeGeometry args={[fleche, 120, 0.45, 8, false]} /><meshStandardMaterial color={ACCENT} transparent opacity={0.35} depthWrite={false} /></mesh>
          <group ref={chevrons}>
            {Array.from({ length: 7 }).map((_, k) => (
              <mesh key={k} raycast={() => null}><coneGeometry args={[1.3, 2.4, 16]} /><meshStandardMaterial color={ACCENT} emissive={ACCENT} emissiveIntensity={0.4} /></mesh>
            ))}
          </group>
          <mesh position={fleche.getPointAt(1)} quaternion={undefined} raycast={() => null}
            onUpdate={(m) => m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), fleche.getTangentAt(1))}>
            <coneGeometry args={[1.8, 3.6, 20]} /><meshStandardMaterial color={ACCENT} emissive={ACCENT} emissiveIntensity={0.3} />
          </mesh>
          {parcours.sens && (
            <Etiquettes n={1} deps={[fleche, parcours.sens]} ou={(_, out) => { out.copy(fleche.getPointAt(0.5)); const p = ancres.current[0]?.parent; if (p) out.applyMatrix4(p.matrixWorld); return true }} contenu={() => (
              <div style={{ transform: 'translate(0, -30px)', whiteSpace: 'nowrap', pointerEvents: 'none', background: 'rgba(251,250,247,0.94)', border: `1.5px solid ${ACCENT}`,
                borderRadius: 3, padding: '3px 8px', font: '500 11px/1.3 "Spline Sans Mono", ui-monospace, monospace', color: ACCENT, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {parcours.sens} <Fleche taille="s" />
              </div>
            )} />
          )}
        </group>
      )}
      {parcours.etapes.map((_, i) => <group key={i} ref={(g) => { if (g) ancres.current[i] = g }} />)}
      <Etiquettes n={parcours.etapes.length} deps={[actif, parcours]}
        ou={(i, out) => { const g = ancres.current[i]; if (!g || !g.visible || !g.userData.pose) return false; g.getWorldPosition(out); return true }}
        contenu={(i) => <Pastille n={i + 1} label={parcours.etapes[i].label} actif={i === actif} onClick={() => onChoisir(i)} />} />
    </group>
  )
}

/** La pastille d'une étape : un numéro ; grossie et nommée quand c'est l'étape en cours. */
export function Pastille({ n, label, actif, onClick, sombre, toujours, ancre }: { n: number; label: string; actif: boolean; onClick?: () => void; sombre?: boolean; toujours?: boolean; ancre?: boolean }) {
  const [survol, setSurvol] = useState(false)
  const montre = actif || survol || !!toujours
  return (
    <button type="button" onClick={onClick} onMouseEnter={() => setSurvol(true)} onMouseLeave={() => setSurvol(false)}
      aria-label={`Étape ${n} : ${label}`}
      style={{
        display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', whiteSpace: 'nowrap',
        padding: montre ? (ancre ? '3px' : '3px 9px 3px 3px') : 0, borderRadius: 999,
        background: montre ? 'rgba(251,250,247,0.96)' : 'transparent',
        border: montre ? `1.5px solid ${ACCENT}` : 'none',
        boxShadow: montre ? '0 2px 10px rgba(21,26,26,0.15)' : 'none',
        transform: ancre ? undefined : `translate(${montre ? 'calc(50% - 13px)' : '0'}, 0)`,
        transition: 'all 200ms ease',
      }}>
      <span style={{
        width: actif ? 26 : 20, height: actif ? 26 : 20, borderRadius: 999, display: 'grid', placeItems: 'center',
        background: actif ? ACCENT : sombre ? '#151A1A' : 'rgba(251,250,247,0.95)', color: actif || sombre ? '#FBFAF7' : ACCENT,
        border: `1.5px solid ${ACCENT}`, font: `600 ${actif ? 13 : 11}px/1 "Spline Sans Mono", ui-monospace, monospace`,
        boxShadow: actif ? `0 0 0 6px rgba(180,71,47,0.18)` : '0 1px 4px rgba(21,26,26,0.18)',
        animation: actif ? 'ck-pouls 1.6s ease-in-out infinite' : undefined,
      }}>{n}</span>
      {montre && <span style={{ font: '600 12px/1.2 Archivo, system-ui, sans-serif', color: '#151A1A', padding: ancre ? '0 6px' : 0 }}>{label}</span>}
    </button>
  )
}

/** Un titre posé dans la scène, sur une de ses parties (« l'organe », « le tissu, grossi »). */
export function Titres({ items }: { items: { pos: [number, number, number]; titre: string; sous?: string }[] }) {
  const parent = useRef<Group>(null)
  return (
    <group ref={parent}>
      <Etiquettes n={items.length} deps={[items.map((x) => x.titre + (x.sous ?? '')).join('|')]}
        ou={(i, out) => { if (!parent.current) return false; out.set(...items[i].pos).applyMatrix4(parent.current.matrixWorld); return true }}
        contenu={(i) => (
          <div style={{ pointerEvents: 'none', whiteSpace: 'nowrap', textAlign: 'center', background: 'rgba(251,250,247,0.9)', border: '1px solid rgba(21,26,26,0.14)', borderRadius: 3, padding: '3px 8px' }}>
            <div style={{ font: '600 11px/1.2 "Spline Sans Mono", ui-monospace, monospace', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#151A1A' }}>{items[i].titre}</div>
            {items[i].sous && <div className="ck-sous" style={{ font: '400 10.5px/1.25 Archivo, system-ui, sans-serif', color: '#6B716E' }}>{items[i].sous}</div>}
          </div>
        )} />
    </group>
  )
}
