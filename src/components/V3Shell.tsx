import { choisirLangue, useLangue, type Langue } from '@/lib/langue'
import { choisirVitesse, LIBELLE_VITESSE, useVitesse, vitesseSuivante } from '@/lib/vitesse'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useGo, useTransition, type Dir } from '@/lib/transition'
import { adresses } from '@/lib/chemin'
import { Link } from 'react-router-dom'

/**
 * La coque V3 : la scène occupe tout le cadre, l'interface flotte dessus.
 *
 * Les panneaux restent du papier — même fond, même filet, une ombre douce —
 * et non du verre : c'est ce qui garde l'identité V2 tout en réglant la
 * lisibilité par-dessus une scène 3D.
 */

/**
 * Les éléments flottants s'empilent sans se chevaucher : la bande du bas
 * mesure sa hauteur et la publie sur le cadre (--v3-bas), la barre centrale
 * se pose au-dessus et publie à son tour son sommet (--v3-barre). Les
 * panneaux latéraux s'arrêtent avant la bande, les commandes ajoutées par une
 * page (V3Dessus) se posent au-dessus de la barre.
 */
function usePublie(nom: string, calcul: (el: HTMLElement) => number) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    const cadre = el?.parentElement
    if (!el || !cadre) return
    const maj = () => cadre.style.setProperty(nom, `${Math.ceil(calcul(el))}px`)
    maj()
    const ro = new ResizeObserver(maj)
    ro.observe(el)
    window.addEventListener('resize', maj)
    return () => { ro.disconnect(); window.removeEventListener('resize', maj); cadre.style.removeProperty(nom) }
  }, [nom])
  return ref
}

/** Tablette et téléphone (moins de 1024 px) : la coque devient une page qui défile (voir index.css). */
export function useCompact() {
  const q = '(max-width: 1023px)'
  const [c, setC] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setC(m.matches)
    f(); m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return c
}

const PANEL =
  'bg-[rgba(244,242,236,0.96)] border border-hairline rounded-[3px] shadow-[0_2px_12px_rgba(21,26,26,0.08)]'

/** Les cinq niveaux de la descente, puis les deux ateliers hors échelle. */
// Les adresses d'Organe, Tissu et Cellule suivent le chemin en cours (voir lib/chemin).
const NAV = [
  { to: '/organisme', label: 'Organisme' },
  { to: 'organe', label: 'Organe' },
  { to: 'tissu', label: 'Tissu' },
  { to: 'cellule', label: 'Cellule' },
  { to: '/molecule', label: 'Molécule' },
]
const NAV_AUX = [
  { to: '/division', label: 'Division' },
  { to: '/methodes', label: 'Méthodes' },
]

export function V3Header({ active, meta }: { active: string; meta?: ReactNode }) {
  return (
    <header data-v3="header"
      className={`absolute left-4 right-4 top-4 z-30 flex h-[52px] items-center gap-6 px-5 ${PANEL} shadow-[0_2px_10px_rgba(21,26,26,0.07)]`}
    >
      <Link to="/" className="text-[17px] font-bold tracking-[-0.02em] text-ink">CellKit</Link>
      <nav aria-label="Niveaux" className="v3-nav flex flex-1 items-center gap-[22px] text-[13.5px]">
        {NAV.map((n, i) => {
          const here = NAV.findIndex((x) => x.label === active)
          const ici = adresses()
          const to = n.label === 'Organisme' ? ici.organisme : n.to === 'organe' ? ici.organe : n.to === 'tissu' ? ici.tissu : n.to === 'cellule' ? ici.cellule : n.to
          return (
            <Go
              key={n.label}
              to={to}
              dir={here < 0 || i === here ? 'side' : i > here ? 'down' : 'up'}
              label={n.label}
              className={n.label === active ? 'font-semibold text-ink' : 'text-ink-muted'}
              style={n.label === active ? { boxShadow: 'inset 0 -2px 0 var(--color-accent)' } : undefined}
            >
              <span className="mr-1.5 font-mono text-[10.5px] text-ink-faint">0{i + 1}</span>
              {n.label}
            </Go>
          )
        })}
        <span aria-hidden className="h-4 w-px bg-hairline-strong" />
        {NAV_AUX.map((n) => (
          <Link
            key={n.label}
            to={n.to}
            className={n.label === active ? 'font-semibold text-ink' : 'text-ink-muted'}
            style={n.label === active ? { boxShadow: 'inset 0 -2px 0 var(--color-accent)' } : undefined}
          >
            {n.label}
          </Link>
        ))}
      </nav>
      <span className="ml-auto flex items-center gap-4">
        {meta}
        <V3Langue />
      </span>
    </header>
  )
}

/** FR | EN : la langue de toute l'application, retenue d'une visite à l'autre. */
export function V3Langue({ className = '' }: { className?: string }) {
  const l = useLangue()
  const b = (x: Langue, t: string) => (
    <button type="button" onClick={() => choisirLangue(x)} aria-pressed={l === x} lang={x}
      className={`min-h-[28px] px-1.5 font-mono text-[11.5px] uppercase tracking-[0.06em] ${l === x ? 'font-semibold text-ink' : 'text-ink-muted hover:text-ink'}`}>{t}</button>
  )
  return (
    <span className={`flex flex-none items-center ${className}`} role="group" aria-label="Langue / Language">
      {b('fr', 'FR')}<span aria-hidden className="text-ink-faint">|</span>{b('en', 'EN')}
    </span>
  )
}

export function V3Panel({
  side,
  width = 330,
  children,
}: {
  side: 'left' | 'right'
  width?: number
  children: ReactNode
}) {
  return (
    <aside
      data-v3="panel" data-side={side}
      className={`absolute top-[84px] z-20 overflow-auto px-[22px] pb-[22px] pt-5 ${PANEL}`}
      style={{ width, [side]: 16, maxHeight: 'calc(100% - 84px - var(--v3-bas, 150px) - 30px)' }}
    >
      {children}
    </aside>
  )
}

export function V3Bar({ children, bottom }: { children: ReactNode; bottom?: number }) {
  // le sommet de la barre, mesuré depuis le bas du cadre
  const ref = usePublie('--v3-barre', (el) => (el.parentElement!.getBoundingClientRect().bottom - el.getBoundingClientRect().top))
  return (
    <div ref={ref} data-v3="bar"
      className={`absolute left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 px-[9px] py-[7px] ${PANEL} shadow-[0_3px_14px_rgba(21,26,26,0.11)]`}
      style={{ bottom: bottom ?? 'calc(var(--v3-bas, 150px) + 10px)' }}
    >
      {children}
    </div>
  )
}

/**
 * La flèche tracée à la main, la même partout (le livre, les liens, précédent / suivant).
 * Elle prend la couleur du texte qui l'entoure.
 */
export function Fleche({ sens = 'droite', taille = 'm', className = '' }: {
  sens?: 'droite' | 'gauche' | 'haut' | 'bas'; taille?: 's' | 'm' | 'l' | 'xl'; className?: string
}) {
  const w = { s: 16, m: 22, l: 30, xl: 58 }[taille]
  const rot = { droite: 0, gauche: 180, haut: -90, bas: 90 }[sens]
  return (
    <svg width={w} height={w * 0.4} viewBox="0 0 30 12" fill="none" stroke="currentColor"
      strokeWidth={taille === 'xl' ? 1.5 : taille === 's' ? 2 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden
      className={`inline-block flex-none align-middle ${className}`}
      style={{ transform: rot ? `rotate(${rot}deg)` : undefined, overflow: 'visible' }}>
      <path d="M1.5 6.4C6 5.6 10.5 6.6 15 6.1s9.2-.7 13.2-.2" />
      <path d="M22.6 1.8c2 1.6 3.9 2.9 5.6 4.1-2 1.2-3.8 2.6-5.3 4.3" />
    </svg>
  )
}

export function V3Pill({
  on,
  onClick,
  children,
  tone = 'plain',
}: {
  on?: boolean
  onClick?: () => void
  children: ReactNode
  tone?: 'plain' | 'go'
}) {
  if (tone === 'go') {
    return (
      <button
        type="button"
        onClick={onClick}
        className="rounded-[2px] border border-success bg-success px-4 py-[7px] text-[12.5px] font-medium text-canvas"
      >
        {children}
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className="rounded-[2px] px-[13px] py-[7px] text-[12.5px] text-ink"
      style={{
        border: `1px solid rgba(21,26,26,${on ? 0.4 : 0.2})`,
        background: on ? 'var(--color-well)' : 'var(--color-canvas)',
        fontWeight: on ? 600 : 400,
      }}
    >
      {children}
    </button>
  )
}

export interface StripItem {
  key: string
  n: string
  label: string
  sub?: string
  /** Liseré du bas : vert quand c'est acquis, ambre quand ça reste à faire. */
  under?: string
  on: boolean
  onPick: () => void
  /** Vignette de l'élément : on reconnaît une forme avant de lire un nom. */
  img?: string
  /** Survol : la page peut ouvrir sa loupe sur l'élément. */
  onHover?: (on: boolean) => void
  /** Estompé : hors du groupe que la page montre (le livre, à la page d'un organisme). */
  dim?: boolean
  /** Le groupe de l'élément, pour que la page fasse défiler la bande jusqu'à lui. */
  groupe?: string
}

export function V3Strip({ items, grow = false, min = 118, className = '' }: { items: StripItem[]; grow?: boolean; min?: number; className?: string }) {
  // la bande publie la place qu'elle occupe en bas (sa hauteur + sa marge de 16 px)
  const ref = usePublie('--v3-bas', (el) => el.offsetHeight + 16)
  return (
    <div ref={ref} data-v3="strip"
      className={`absolute bottom-4 left-4 right-4 z-30 flex gap-2 overflow-x-auto overflow-y-hidden px-[14px] py-3 ${PANEL} ${className}`}
    >
      {items.map((f) => (
        <button
          key={f.key}
          type="button"
          onClick={f.onPick}
          onMouseEnter={() => f.onHover?.(true)}
          onMouseLeave={() => f.onHover?.(false)}
          data-groupe={f.groupe}
          className={`${grow && items.length > 4 ? 'flex-1' : 'w-[210px] flex-none'} group rounded-[2px] px-2.5 pb-[9px] pt-2 text-left transition-transform duration-200 hover:-translate-y-0.5`}
          style={{
            border: `1px solid rgba(21,26,26,${f.on ? 0.4 : 0.12})`,
            borderBottom: `2px solid ${f.under ?? 'transparent'}`,
            minWidth: grow ? min : undefined,
            background: f.on ? 'var(--color-well)' : 'var(--color-canvas)',
            opacity: f.dim ? 0.42 : 1, transition: 'opacity 400ms ease, transform 200ms',
          }}
        >
          {f.img && (
            <div className="mb-1.5 h-[52px] overflow-hidden rounded-[2px] bg-[#FBFAF7]">
              <img src={f.img} alt="" loading="lazy" draggable={false}
                className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-110" />
            </div>
          )}
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-[10.5px] text-ink-faint">{f.n}</span>
            <span className="truncate text-[12.5px] leading-[1.25] text-ink" style={{ fontWeight: f.on ? 600 : 400 }}>
              {f.label}
            </span>
          </div>
          {f.sub && <div className="mt-0.5 truncate text-[11px] leading-snug text-ink-muted">{f.sub}</div>}
        </button>
      ))}
    </div>
  )
}

/** Des commandes propres à une page, posées au-dessus de la barre centrale, jamais dessus. */
export function V3Dessus({ children }: { children: ReactNode }) {
  return (
    <div data-v3="dessus"
      className={`absolute left-1/2 z-30 flex max-w-[calc(100%-780px)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 px-3 py-2 ${PANEL}`}
      style={{ bottom: 'calc(var(--v3-barre, 210px) + 10px)', minWidth: 280 }}>
      {children}
    </div>
  )
}

/** La liste de sous-gestes, reliée par un fil : ce qui se passe, dans l'ordre. */
export function V3Beats({ beats, actif = 0 }: { beats: string[]; /** Le temps que la scène est en train de montrer. */ actif?: number }) {
  return (
    <div className="relative pl-1">
      {beats.map((b, i) => (
        <div key={b} aria-current={i === actif ? 'step' : undefined} className="relative flex gap-3 py-[7px] pr-2">
          <span
            aria-hidden
            className="relative z-10 mt-0.5 h-[15px] w-[15px] flex-none rounded-full transition-colors duration-300"
            style={{
              border: `2px solid ${i <= actif ? 'var(--color-accent)' : 'rgba(21,26,26,0.3)'}`,
              background: i === actif ? 'var(--color-accent)' : 'var(--color-canvas)',
              boxShadow: '0 0 0 3px rgba(244,242,236,0.96)',
            }}
          />
          <span className={`text-[13px] leading-[1.4] transition-colors duration-300 ${i === actif ? 'font-medium text-ink' : 'text-ink-soft'}`}>{b}</span>
        </div>
      ))}
      <div
        aria-hidden
        className="absolute bottom-4 left-[11px] top-3.5 w-0.5"
        style={{ background: 'rgba(21,26,26,0.14)' }}
      />
    </div>
  )
}

export function V3Frame({ children }: { children: ReactNode }) {
  // Le cadre prend exactement la hauteur de la fenêtre : la bande du bas
  // reste collée au bord, sans vide en dessous sur un grand écran ni
  // défilement sur un petit. En deçà de 720 px, la page défile.
  // La page arrive en grossissant si l'on descend, en rétrécissant si l'on
  // remonte : la direction vient du dernier passage.
  const [dir] = useState(() => useTransition.getState().dir)
  const [seq] = useState(() => useTransition.getState().seq)
  return (
    <div className={`v3-cadre relative h-dvh min-h-[720px] overflow-hidden ${seq ? `ck-enter-${dir}` : ''}`}
      style={{ background: 'var(--ck-page, var(--color-ground))' }}>
      {children}
      <V3Credit />
    </div>
  )
}

/**
 * Le crédit de l'agence, comme sur le Bioscope : « Fait par ÖTOMATA AGENCY · Site web · @otomata_ag »,
 * avec la fleur sur engrenage qui « bouillonne ». Sur grand écran il tient dans la marge sous la bande
 * du bas ; sur tablette et téléphone il ferme la page.
 */
const SITE = 'https://xn--tomataagency-3ib.com/'
const INSTA = 'https://www.instagram.com/otomata_ag/'
export function V3Credit() {
  const lien = 'underline decoration-hairline-strong underline-offset-[3px] transition-colors hover:text-ink hover:decoration-ink'
  return (
    <div data-v3="credit"
      className="absolute bottom-0 right-5 z-30 flex h-4 items-center gap-x-2 whitespace-nowrap text-[9.5px] uppercase tracking-[0.14em] text-ink-muted">
      <span aria-hidden className="boil-logo block h-[13px] w-[9px] opacity-80" style={{ ['--sprite' as string]: `url(${import.meta.env.BASE_URL}brand/otomata-boil-dark.webp)` }} />
      <span>Fait par <a href={SITE} target="_blank" rel="noreferrer noopener" className="font-bold text-ink-soft hover:underline">ÖTOMATA AGENCY</a></span>
      <span aria-hidden>·</span>
      <a href={SITE} target="_blank" rel="noreferrer noopener" className={lien}>Site web</a>
      <span aria-hidden>·</span>
      <a href={INSTA} target="_blank" rel="noreferrer noopener" className={`${lien} normal-case tracking-normal`}>@otomata_ag</a>
      <span aria-hidden>·</span>
      <Link to="/mentions" className={lien}>Mentions légales</Link>
    </div>
  )
}

/**
 * Une légende posée en haut de la scène : l'étape en cours d'un récit (pathologie, parcours d'un tissu).
 * Elle tient entre les deux panneaux ; sur tablette et téléphone, elle prend la largeur de la scène.
 */
/**
 * Précédent / suivant dans une suite d'animations (les planches d'un organe, ses pathologies) :
 * on passe à la suivante sans revenir à l'organe. Posé au-dessus de la bande, au centre.
 */
/** Le bouton de vitesse des animations : lente → normale → rapide, retenu d'une visite à l'autre. */
export function V3Vitesse() {
  const v = useVitesse()
  return (
    <button type="button" onClick={() => choisirVitesse(vitesseSuivante(v))} title="Changer la vitesse de l’animation"
      className="pointer-events-auto rounded-[2px] border border-hairline-strong bg-canvas px-2.5 py-[5px] text-[12px] leading-none whitespace-nowrap text-ink-soft">
      <span className="max-[1439px]:hidden">Vitesse : </span><b className="font-medium text-ink">{LIBELLE_VITESSE[v]}</b>
    </button>
  )
}

export function V3Suite({ prec, suiv, rang, total }: {
  prec?: { label: string; onGo: () => void }; suiv?: { label: string; onGo: () => void }; rang: number; total: number
}) {
  const lien = 'pointer-events-auto group flex min-h-[44px] max-w-[280px] items-center gap-2.5 rounded-[3px] px-3 text-[13px] text-ink transition-colors hover:bg-[rgba(21,26,26,0.05)]'
  return (
    <nav data-v3="suite" aria-label="Animation précédente ou suivante"
      className="pointer-events-none absolute left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-[3px] border border-hairline bg-[rgba(244,242,236,0.96)] px-1.5 py-1 shadow-[0_2px_10px_rgba(21,26,26,0.07)] max-[1023px]:pointer-events-auto max-[1023px]:static max-[1023px]:mx-auto max-[1023px]:w-fit max-[1023px]:translate-x-0"
      style={{ bottom: 'calc(var(--v3-bas, 150px) + 10px)' }}>
      {prec
        ? <button type="button" className={lien} onClick={prec.onGo} title={`Précédente : ${prec.label}`}>
            <Fleche sens="gauche" taille="l" className="transition-transform group-hover:-translate-x-0.5" />
            <span className="truncate max-[640px]:hidden">{prec.label}</span>
          </button>
        : <span className="w-[44px]" />}
      <span className="px-1 font-mono text-[11px] text-ink-muted">{rang} / {total}</span>
      {suiv
        ? <button type="button" className={lien} onClick={suiv.onGo} title={`Suivante : ${suiv.label}`}>
            <span className="truncate max-[640px]:hidden">{suiv.label}</span>
            <Fleche taille="l" className="transition-transform group-hover:translate-x-0.5" />
          </button>
        : <span className="w-[44px]" />}
    </nav>
  )
}

export function V3Legende({ tete, couleur = '#B4472F', children, actions }: { tete: ReactNode; couleur?: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div data-v3="legende"
      className="pointer-events-none absolute left-1/2 top-[84px] z-20 -translate-x-1/2 rounded-[3px] border border-hairline bg-[rgba(244,242,236,0.96)] px-4 py-2 text-center shadow-[0_2px_10px_rgba(21,26,26,0.07)]"
      style={{ maxWidth: 'min(560px, calc(100% - 780px))', minWidth: 260 }}>
      <div className="font-mono text-[10.5px] uppercase tracking-[0.08em]" style={{ color: couleur }}>{tete}</div>
      {children && <div className="mt-0.5 text-[12.5px] leading-snug text-ink">{children}</div>}
      {actions && <div className="pointer-events-auto mt-1.5 flex flex-wrap items-center justify-center gap-1.5">{actions}</div>}
    </div>
  )
}

/**
 * Un lien de niveau à niveau : il déclenche le passage animé au lieu de
 * changer de page d'un coup.
 */
export function Go({
  to, dir, label, scale, className, style, children, onMouseEnter, onMouseLeave,
}: {
  to: string; dir: Dir; label?: string; scale?: string; className?: string
  style?: React.CSSProperties; children: ReactNode
  onMouseEnter?: () => void; onMouseLeave?: () => void
}) {
  const go = useGo()
  return (
    <a href={to} className={className} style={style} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        go(to, { dir, label, scale, x: e.clientX, y: e.clientY })
      }}>
      {children}
    </a>
  )
}

/**
 * L'échelle, cliquable. Chaque barreau mène au niveau correspondant dans le
 * contexte courant : depuis l'intestin, « Tissu » mène à l'épithélium
 * intestinal, pas à un tissu quelconque.
 */
export function V3Ladder({
  at,
  rows,
}: {
  /** Index du niveau courant, de 0 (organisme) à 4 (molécule). */
  at: number
  rows: { name: string; size: string; to?: string; hint?: string }[]
}) {
  return (
    <div className="mt-[18px] border-t border-hairline pt-[15px]">
      <div className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">L’échelle</div>
      {rows.map((r, i) => {
        const here = i === at
        const inner = (
          <>
            <span aria-hidden className="mt-1 h-[9px] w-[9px] flex-none rounded-full"
              style={{
                background: here ? '#D4542A' : i < at ? 'rgba(21,26,26,0.45)' : 'rgba(21,26,26,0.18)',
                boxShadow: here ? '0 0 0 4px rgba(212,84,42,0.18)' : 'none',
              }} />
            <div className="flex-1">
              <div className="text-[13px]" style={{ fontWeight: here ? 600 : 400, color: here ? '#151A1A' : '#4A504D' }}>
                {r.name}
                {r.hint && !here && <span className="ml-1.5 text-[11.5px] text-ink-faint">· {r.hint}</span>}
              </div>
              <div className="font-mono text-[11px] text-ink-faint">{r.size}</div>
            </div>
            {here
              ? <span className="text-[11.5px] text-accent">ici</span>
              : r.to && <span className="text-ink-faint"><Fleche sens={i < at ? 'haut' : 'bas'} taille="s" /></span>}
          </>
        )
        const cls = 'flex items-start gap-3 rounded-[2px] px-1 py-[5px] -mx-1'
        return r.to && !here
          ? <Go key={r.name} to={r.to} dir={i < at ? 'up' : 'down'} label={`${r.name}${r.hint ? ' · ' + r.hint : ''}`}
              scale={r.size} className={`${cls} hover:bg-well`}>{inner}</Go>
          : <div key={r.name} className={cls}>{inner}</div>
      })}
    </div>
  )
}
