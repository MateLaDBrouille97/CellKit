import { useMemo, useRef, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { regneRetenu, retiensRegne } from '@/lib/chemin'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, Group, Vector3 } from 'three'
import { Go, useCompact, V3Bar, V3Frame, V3Header, V3Strip } from '@/components/V3Shell'
import { Stage3D } from '@/components/Stage3D'
import { Body3D, type BodyLayer } from '@/components/Body3D'
import { Organ3D } from '@/components/Organ3D'
import { Plant3D, regionHandlers } from '@/components/Plant3D'
import { HoverLens, type LensContent } from '@/components/HoverLens'
import { useGo } from '@/lib/transition'
import { Specimen3D } from '@/components/Specimen3D'
import { KINDS, MICRO, isolated, organOf, organsOf, regionPrefix, route, thumbOrgan, type Kind } from '@/lib/descent'

/** De gauche à droite : du plus familier au plus petit. */
const ORDER: Kind[] = ['humain', 'vegetal', 'champignon', 'bacterie']
const PREFIX: Record<Kind, string> = { humain: 'H', vegetal: 'V', champignon: 'C', bacterie: 'B' }

/**
 * Niveau 01 : la page de garde.
 *
 * Quatre organismes côte à côte — le corps, un lis, un champignon, une
 * boîte de bactéries — en volume. On approche le curseur de l'un ou de l'autre : la région survolée
 * s'allume et la loupe montre l'organe, un cran plus bas. Au clic, l'organisme
 * choisi s'avance et occupe tout le cadre, la caméra plonge vers la région,
 * puis on passe à l'organe.
 */

const litFor = (key: string | null): string[] | null =>
  key === null ? null : key === 'peau' ? ['Corps'] : regionPrefix(key)

/** La peau n'a pas de pièce à isoler : la loupe montre l'épiderme. */
function LensSkin() {
  const parts = ['cells', 'corne', 'lamina']
  const gltfs = useGLTF(parts.map((p) => `/models/tissus/peau_${p}.glb`))
  const group = useMemo(() => {
    const g = new Group()
    gltfs.forEach((x) => g.add(x.scene.clone(true)))
    const box = new Box3().setFromObject(g)
    const c = box.getCenter(new Vector3())
    const d = box.getSize(new Vector3())
    g.position.copy(c).multiplyScalar(-1)
    const w = new Group()
    w.add(g)
    w.scale.setScalar(9 / Math.max(d.x, d.y, d.z))
    w.rotation.y = Math.atan2(6, 9)
    return w
  }, [gltfs])
  return <primitive object={group} />
}

/** La caméra plonge vers le point choisi. */
function Dolly({ target }: { target: Vector3 | null }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as unknown as { target: Vector3; update: () => void } | null
  const goal = useRef(new Vector3())
  useFrame((_, dt) => {
    if (!target) return
    const k = 1 - Math.exp(-dt * 3.2)
    const dir = camera.position.clone().sub(target).normalize()
    goal.current.copy(target).addScaledVector(dir, 2.6)
    camera.position.lerp(goal.current, k)
    if (controls) { controls.target.lerp(target, k); controls.update() }
    else camera.lookAt(target)
  })
  return null
}

interface Chosen { kind: Kind; key: string; point: Vector3 }

/** Le livre se rouvre à la page de l'organisme qu'on quitte (voir Livre : même clé de session). */
const PAGE_DU_REGNE: Record<Kind, number> = { humain: 1, vegetal: 2, bacterie: 3, champignon: 4 }
function rouvrirLivre(k: Kind) { try { sessionStorage.setItem('ck-livre-page', String(PAGE_DU_REGNE[k])) } catch { /* navigation privée */ } }

export function Organism() {
  const go = useGo()
  const compact = useCompact()
  const [hover, setHover] = useState<{ kind: Kind; key: string } | null>(null)
  const [chosen, setChosen] = useState<Chosen | null>(null)
  const [layer, setLayer] = useState<BodyLayer>('organes')
  // venu du livre : un seul organisme, celui de la page qu'on a quittée
  const [params] = useSearchParams()
  const r = params.get('regne') as Kind | null
  const seul: Kind | null = r && (ORDER as string[]).includes(r) ? r : null
  const montres: Kind[] = seul ? [seul] : ORDER
  if (seul) retiensRegne(seul)

  const pick = (kind: Kind) => (key: string, point: Vector3, screen: { x: number; y: number }) => {
    const organ = organOf(key)
    if (!organ) return
    setChosen({ kind, key, point })
    setHover(null)
    go(route.organe(key), {
      dir: 'down', delay: 900, x: screen.x, y: screen.y,
      label: organ.name, scale: organ.size,
    })
  }

  const handlers = useMemo(() => Object.fromEntries(ORDER.map((kind) => [kind,
    regionHandlers(kind, (k) => setHover((h) =>
      k ? (h?.key === k ? h : { kind, key: k }) : h?.kind === kind ? null : h), pick(kind))])) as unknown as Record<Kind, Record<string, unknown>>,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  []) 

  const organ = organOf(hover?.key)
  const all = montres.flatMap((k) => organsOf(k))

  const lens: LensContent | null = chosen || !organ ? null : {
    key: organ.key,
    title: organ.name,
    sub: `${organ.size} · ${organ.tissues.length} tissu${organ.tissues.length > 1 ? 's' : ''}`,
    hint: 'Clique pour descendre à l’organe ↓',
    scene: organ.body
      ? <LensSkin />
      : <Organ3D key={organ.key} {...isolated(organ)}
          size={organ.kind === 'humain' ? 7.5 : 8.5} spin={0.5} />,
  }

  // Le côté choisi s'avance et prend tout le cadre ; l'autre s'efface.
  const half = (kind: Kind): React.CSSProperties => {
    if (seul) return { left: 0, top: 0, width: '100%', height: '100%', zIndex: 2 }
    const i = ORDER.indexOf(kind)
    const mine = chosen?.kind === kind
    const other = chosen && !mine
    const ci = chosen ? ORDER.indexOf(chosen.kind) : 0
    // sur tablette et téléphone, quatre colonnes seraient trop étroites : un damier de 2 × 2
    if (compact) return {
      left: mine ? 0 : `${(i % 2) * 50}%`, top: mine ? 0 : `${Math.floor(i / 2) * 50}%`,
      width: mine ? '100%' : '50%', height: mine ? '100%' : '50%',
      opacity: other ? 0 : 1,
      transition: 'all 700ms cubic-bezier(.6,0,.2,1)', zIndex: mine ? 2 : 1,
    }
    return {
      left: mine ? 0 : `${i * 25}%`,
      width: mine ? '100%' : '25%',
      opacity: other ? 0 : hover && hover.kind !== kind ? 0.45 : 1,
      transform: other ? `translateX(${i < ci ? '-30%' : '30%'})` : hover?.kind === kind ? 'scale(1.015)' : 'none',
      transition: 'left 800ms cubic-bezier(.6,0,.2,1), width 800ms cubic-bezier(.6,0,.2,1), opacity 380ms ease, transform 500ms ease',
      zIndex: mine ? 2 : 1,
    }
  }

  // l'écran aux quatre organismes n'existe plus : on va à celui qu'on a ouvert en dernier, sinon au livre
  if (!seul) {
    const r0 = regneRetenu()
    return <Navigate to={r0 && (ORDER as string[]).includes(r0) ? `${route.organisme}?regne=${r0}` : '/'} replace />
  }

  return (
    <V3Frame>
      <div className="absolute inset-0" style={{ cursor: hover ? 'pointer' : 'default' }}>
        {montres.map((kind) => {
          const litOf = chosen?.kind === kind ? litFor(chosen.key) : hover?.kind === kind ? litFor(hover.key) : null
          const spin = hover?.kind === kind || chosen ? 0 : 0.12
          const h = chosen ? undefined : handlers[kind]
          return (
            <div key={kind} className={compact ? 'absolute' : 'absolute bottom-0 top-0'} style={half(kind)}
              onMouseLeave={() => setHover((x) => (x?.kind === kind ? null : x))}>
              <Stage3D fit={false} controls background="#FBFAF7" className="h-full w-full">
                {kind === 'humain' && <Body3D sites={[]} spin={spin} lit={litOf} handlers={h} layer={layer} />}
                {kind === 'vegetal' && <Plant3D spin={spin} lit={litOf} handlers={h} />}
                {kind === 'champignon' && <Specimen3D url={MICRO.champignon} spin={spin} lit={litOf} handlers={h} scale={0.44} position={[0, -0.9, 0]} />}
                {kind === 'bacterie' && <Specimen3D url={MICRO.bacteries} spin={spin * 0.6} lit={litOf} handlers={h} scale={0.3} position={[0, -0.2, 0]} tilt={0.5} />}
                <Dolly target={chosen?.kind === kind ? chosen.point : null} />
              </Stage3D>
            </div>
          )
        })}
        {!compact && !seul && [1, 2, 3].map((k) => (
          <div key={k} aria-hidden className="pointer-events-none absolute top-[110px] w-px bg-hairline"
            style={{ bottom: 'calc(var(--v3-bas, 150px) + 30px)', left: `${k * 25}%`, opacity: chosen ? 0 : 1, transition: 'opacity 300ms' }} />
        ))}

        {montres.map((k, i) => (
          <div key={k} className={`pointer-events-none absolute z-10 ${compact ? '' : 'top-[100px]'}`}
            style={{ ...(seul ? { left: compact ? 12 : 28, top: compact ? 10 : undefined } : compact ? { left: `calc(${(i % 2) * 50}% + 12px)`, top: `calc(${Math.floor(i / 2) * 50}% + 10px)`, transform: 'scale(0.78)', transformOrigin: '0 0' } : { left: `calc(${i * 25}% + 28px)` }), opacity: chosen ? (chosen.kind === k ? 1 : 0) : hover && hover.kind !== k ? 0.45 : 1, transition: 'opacity 300ms' }}>
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
              {KINDS[k].ladder[0]} · {KINDS[k].size}
            </div>
            <div className="mt-1 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink">{KINDS[k].organism}</div>
            <div className="mt-1.5 text-[12.5px] text-ink-muted">
              {chosen?.kind === k ? `→ ${organOf(chosen.key)?.name}` : `${organsOf(k).length} régions à explorer`}
            </div>
            {k === 'humain' && !chosen && (
              <div className="pointer-events-auto mt-2.5 flex gap-1">
                {([['peau', 'Peau'], ['muscles', 'Muscles'], ['organes', 'Organes']] as [BodyLayer, string][]).map(([v, l]) => (
                  <button key={v} type="button" onClick={() => setLayer(v)}
                    className="rounded-[2px] px-2.5 py-[4px] text-[11.5px]"
                    style={{ border: `1px solid rgba(21,26,26,${layer === v ? 0.45 : 0.15})`, background: layer === v ? 'var(--color-well)' : 'rgba(251,250,247,0.9)' }}>
                    {l}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <HoverLens content={lens} />

      <V3Header active="Organisme"
        meta={seul
          ? <span className="flex items-center gap-3 font-mono text-[12px] text-ink-muted">
              <a href="/" onClick={(e) => { e.preventDefault(); rouvrirLivre(seul); go('/', { dir: 'up', label: 'Le livre' }) }} className="text-ink-soft underline decoration-hairline-strong underline-offset-[3px] hover:text-ink">← le livre</a>
            </span>
          : <span className="font-mono text-[12px] text-ink-muted">échelle 01 · organisme</span>} />

      <div className="v3-large pointer-events-none absolute left-1/2 top-[84px] z-30 -translate-x-1/2 rounded-[2px] border border-hairline bg-[rgba(244,242,236,0.96)] px-4 py-2 text-[12.5px] text-ink-soft shadow-[0_2px_10px_rgba(21,26,26,0.07)]"
        style={{ opacity: chosen ? 0 : 1, transition: 'opacity 300ms' }}>
        Survole une région pour l’agrandir · clique pour descendre
      </div>

      {seul === 'humain' && <p className="v3-flux absolute left-4 z-30"
        style={{
          bottom: 'calc(var(--v3-bas, 150px) + 7px)', margin: 0, whiteSpace: 'nowrap',
          font: '400 10px/1.5 "Spline Sans Mono", ui-monospace, monospace', color: '#8A908D',
        }}>
        Corps : base MakeHuman, CC0 · Viscères :{' '}
        <a href="https://lifesciencedb.jp/bp3d/" target="_blank" rel="noreferrer" style={{ color: '#6B716E' }}>BodyParts3D</a>,
        CC-BY-SA 2.1 JP, via{' '}
        <a href="https://www.z-anatomy.com/" target="_blank" rel="noreferrer" style={{ color: '#6B716E' }}>Z-Anatomy</a>, CC-BY-SA 4.0
      </p>}

      {/* des parcours qui traversent les niveaux, visibles dès l'accueil */}
      {(!seul || seul === 'humain') && <V3Bar>
        <span className="px-1 font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-muted">Parcours</span>
        {([['/planche/doliprane', 'Suivre un Doliprane'], ['/planche/vaccin', 'Suivre un vaccin'], ['/planche/differenciation', 'Du zygote aux organes'], ['/division', 'Une cellule se divise']] as [string, string][]).map(([to, l]) => (
          <Go key={to} to={to} dir="down" label={l} className="rounded-[2px] border border-hairline-strong bg-canvas px-[11px] py-[6px] text-[12px] text-ink hover:bg-well">{l}</Go>
        ))}
      </V3Bar>}

      <V3Strip grow min={84} items={all.map((o) => ({
        key: o.key, n: `${PREFIX[o.kind]}${organsOf(o.kind).indexOf(o) + 1}`,
        label: o.name, sub: o.size, img: thumbOrgan(o.key),
        under: KINDS[o.kind].color,
        on: o.key === hover?.key,
        onHover: (on) => setHover(on ? { kind: o.kind, key: o.key } : null),
        onPick: () => go(route.organe(o.key), { dir: 'down', label: o.name, scale: o.size }),
      }))} />
    </V3Frame>
  )
}
