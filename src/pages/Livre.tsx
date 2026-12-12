import { TEINTES } from '@/lib/teintes'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Fleche as FlecheV3, useCompact, V3Frame, V3Langue } from '@/components/V3Shell'
import { Stage3D } from '@/components/Stage3D'
import { Body3D } from '@/components/Body3D'
import { Plant3D } from '@/components/Plant3D'
import { Specimen3D } from '@/components/Specimen3D'
import { useGo } from '@/lib/transition'
import { KINDS, MICRO, route, type Kind } from '@/lib/descent'

/**
 * La page de garde : un livre, CellKit.
 *
 * Fermé, il est posé en biais sur la table. « Ouvrir le livre » le redresse et
 * l'ouvre. Chaque double page est un organisme : à gauche, son modèle 3D (le
 * même que sur l'écran Organisme), un peu au-dessus du papier, avec son ombre
 * sur la feuille ; à droite,
 * le texte, et un lien pour entrer dans l'organisme. On tourne les pages par
 * les bords de l'écran, les pastilles du bas, ou les flèches du clavier.
 */

interface Page {
  kind: Kind | null
  teinte: string
  accent: string
  etiquette: string
  titre: string[]
  note: string
  textes: string[]
  lien: string
}

const PAGES: Page[] = [
  {
    kind: null, teinte: '#F1ECE2', accent: '#B4472F', etiquette: 'CellKit · mode d’emploi',
    titre: ['Avant de', 'commencer'], note: 'cinq échelles, un seul fil',
    textes: [
      'Chaque page de ce livre est un organisme. Ouvre-la, puis descends : l’organe, le tissu, la cellule, la molécule.',
      'Rien n’est figé : les cellules bougent, se divisent, meurent. Tout ce qui est affirmé renvoie à ses sources.',
    ],
    lien: 'Tourner la page',
  },
  {
    kind: 'humain', teinte: TEINTES.humain, accent: '#B4472F', etiquette: 'Humain · 1,7 m',
    titre: ['Le corps', 'humain'], note: 'de la peau au gène',
    textes: [
      'Douze organes à explorer, de la peau aux os du bras. Dans chacun, des tissus vivants où chaque cellule est simulée.',
      'Des planches suivent un Doliprane ou un vaccin dans le corps, et l’embryon jusqu’à sa forme en C.',
    ],
    lien: 'Entrer dans le corps',
  },
  {
    kind: 'vegetal', teinte: TEINTES.vegetal, accent: '#4E7A38', etiquette: 'Végétal · ≈ 1 m',
    titre: ['Le lis'], note: 'une plante, du bulbe à la fleur',
    textes: [
      'Fleur, feuille, tige, racine : la cellule végétale garde sa paroi, ses chloroplastes et sa grande vacuole.',
      'On y suit le grain de pollen, le sac embryonnaire et la double fécondation, jusqu’à la capsule.',
    ],
    lien: 'Entrer dans la plante',
  },
  {
    kind: 'bacterie', teinte: TEINTES.bacterie, accent: '#8A6A10', etiquette: 'Bactéries · boîte de 9 cm',
    titre: ['Les', 'bactéries'], note: 'une boîte de Petri',
    textes: [
      'Ici l’échelle change : population, colonie, communauté. Une cellule sans noyau, qui se divise en deux.',
      'Une colonie d’E. coli et le biofilm de B. subtilis, cellule par cellule.',
    ],
    lien: 'Entrer dans la boîte',
  },
  {
    kind: 'champignon', teinte: TEINTES.champignon, accent: '#6B4E34', etiquette: 'Champignons · ≈ 12 cm',
    titre: ['Les', 'champignons'], note: 'ce qu’on voit, ce qu’on ne voit pas',
    textes: [
      'Le chapeau n’est qu’une petite partie : le mycélium s’étend sous terre sur des mètres.',
      'Une paroi de chitine, la levure qui bourgeonne, et la mycorhize qui nourrit les racines.',
    ],
    lien: 'Entrer dans le champignon',
  },
]

const MEMOIRE = 'ck-livre-page'

const lire = (): number | null => {
  try { const v = sessionStorage.getItem(MEMOIRE); return v === null ? null : Math.max(0, Math.min(PAGES.length - 1, +v)) } catch { return null }
}
const ecrire = (p: number) => { try { sessionStorage.setItem(MEMOIRE, String(p)) } catch { /* navigation privée */ } }

/** La flèche tracée à la main : la même que dans toute l'application (V3Shell), en plus grand ici. */
function Fleche({ sens = 1, petite = false, grande = false }: { sens?: 1 | -1; petite?: boolean; grande?: boolean }) {
  return <FlecheV3 sens={sens < 0 ? 'gauche' : 'droite'} taille={grande ? 'xl' : petite ? 'm' : 'l'} />
}

/** L'organisme se tient un peu au-dessus du papier, immobile ; son ombre est sur la feuille. */
function Flotte({ children, base = 0.35 }: { children: ReactNode; base?: number }) {
  return <group position={[0, base, 0]}>{children}</group>
}

function Organisme3D({ kind }: { kind: Kind }) {
  return (
    <Flotte base={kind === 'bacterie' ? 0.35 : 0.2}>
      {kind === 'humain' && <Body3D sites={[]} spin={0.1} layer="organes" />}
      {kind === 'vegetal' && <Plant3D spin={0.1} />}
      {kind === 'champignon' && <Specimen3D url={MICRO.champignon} spin={0.1} scale={0.44} position={[0, -0.9, 0]} />}
      {kind === 'bacterie' && <Specimen3D url={MICRO.bacteries} spin={0.06} scale={0.3} position={[0, -0.2, 0]} tilt={0.5} />}
    </Flotte>
  )
}

/** Les cinq échelles emboîtées : le dessin de la première page. */
function Echelles() {
  const s = { stroke: '#151A1A', strokeWidth: 2.2, fill: 'none', strokeLinecap: 'round' as const }
  const mot = (x: number, y: number, t: string, c = '#151A1A', r = -5) => (
    <text x={x} y={y} transform={`rotate(${r} ${x} ${y})`} fontFamily="Caveat, cursive" fontWeight={700} fontSize={26} fill={c}>{t}</text>
  )
  return (
    <svg viewBox="0 0 460 460" className="h-full max-h-[420px] w-auto" role="img" aria-label="Cinq échelles emboîtées, de l’organisme à la molécule">
      <circle cx="230" cy="230" r="200" {...s} strokeDasharray="2 8" />
      <circle cx="250" cy="250" r="150" {...s} strokeDasharray="2 8" />
      <circle cx="268" cy="268" r="104" {...s} />
      <circle cx="284" cy="284" r="62" {...s} fill="#F3D9C8" />
      <circle cx="296" cy="296" r="24" fill="#D4542A" stroke="#151A1A" strokeWidth={2.2} />
      <path d="M286 296c6-8 14 8 20 0" stroke="#FBFAF7" strokeWidth={2} fill="none" />
      {mot(40, 70, 'organisme', '#151A1A', -8)}{mot(70, 150, 'organe', '#151A1A', -6)}{mot(120, 210, 'tissu', '#151A1A', -4)}
      {mot(170, 262, 'cellule', '#151A1A', -3)}{mot(330, 360, 'molécule', '#D4542A', 6)}
      <path d="M330 345 q-10 -20 -24 -36" {...s} />
    </svg>
  )
}

/** La couverture : noire, le titre, les notes manuscrites. Ses tailles suivent la largeur de la couverture (unités cqw). */
function FaceCouverture() {
  return (
    <div className="absolute inset-0 flex flex-col justify-between rounded-[22px] bg-ink px-[11%] py-[12%]" style={{ containerType: 'inline-size', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)' }}>
      <div className="font-mono uppercase tracking-[0.16em] text-[#C9C4B8]" style={{ fontSize: 'clamp(10px, 2.6cqw, 14px)' }}>ÖTOMATA AGENCY</div>
      <div className="relative">
        <h1 className="m-0 font-extrabold leading-[0.9] tracking-[-0.04em] text-canvas" style={{ fontSize: '24cqw' }}>Cell<br />Kit</h1>
        <span className="absolute left-[52%] top-[-10%] block -rotate-[8deg] font-bold text-[#E8835E]" style={{ fontFamily: 'Caveat, cursive', fontSize: '8.5cqw' }}>du vivant</span>
        <span className="absolute left-[47%] top-[56%] block -rotate-[4deg] font-bold text-[#E8835E]" style={{ fontFamily: 'Caveat, cursive', fontSize: '8.5cqw' }}>à la molécule</span>
      </div>
      <div className="leading-snug text-[#C9C4B8]" style={{ fontSize: 'clamp(12px, 3.3cqw, 17px)' }}>Un livre à explorer en 3D,<br />de l’organisme à la molécule.</div>
    </div>
  )
}

type Etat = 'ferme' | 'redresse' | 'ouvert'
const DUREE_REDRESSE = 750
const DUREE_OUVRE = 950

export function Livre() {
  const go = useGo()
  const compact = useCompact()
  const memo = useMemo(lire, [])
  // fermé (posé en biais) → redressé (face à nous) → ouvert ; « lu » : le livre est posé ouvert, on peut lire
  // une visite déjà faite rouvre le livre à sa page
  const [etat, setEtat] = useState<Etat>(memo === null ? 'ferme' : 'ouvert')
  const [lu, setLu] = useState(memo !== null)
  const [page, setPage] = useState(memo ?? 0)
  const [feuille, setFeuille] = useState<{ sens: 1 | -1; de: number; cle: number } | null>(null)
  const p = PAGES[page]
  const minuteurs = useRef<number[]>([])
  const plus_tard = (f: () => void, ms: number) => { minuteurs.current.push(window.setTimeout(f, ms)) }
  useEffect(() => () => minuteurs.current.forEach((t) => window.clearTimeout(t)), [])

  const ouvrir = () => {
    if (etat !== 'ferme') return
    if (compact) { setEtat('ouvert'); setLu(true); return }
    setEtat('redresse')
    plus_tard(() => setEtat('ouvert'), DUREE_REDRESSE)
    plus_tard(() => setLu(true), DUREE_REDRESSE + DUREE_OUVRE - 120)
  }
  const fermer = () => {
    ecrire(0)
    if (compact) { setLu(false); setEtat('ferme'); setPage(0); return }
    setLu(false)
    plus_tard(() => setEtat('redresse'), 180)
    plus_tard(() => { setEtat('ferme'); setPage(0) }, 180 + DUREE_OUVRE)
  }
  const tourner = (vers: number) => {
    if (vers < 0) { fermer(); return }
    if (vers >= PAGES.length || vers === page) return
    setFeuille({ sens: vers > page ? 1 : -1, de: page, cle: Date.now() })
    setPage(vers)
    ecrire(vers)
  }
  useEffect(() => {
    if (!feuille) return
    const t = window.setTimeout(() => setFeuille(null), 760)
    return () => window.clearTimeout(t)
  }, [feuille])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select')) return
      if (!lu) { if (e.key === 'ArrowRight' || e.key === 'Enter') ouvrir(); return }
      if (e.key === 'ArrowRight') tourner(page + 1)
      if (e.key === 'ArrowLeft') tourner(page - 1)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const entrer = () => {
    if (!p.kind) { tourner(1); return }
    ecrire(page)
    go(`${route.organisme}?regne=${p.kind}`, { dir: 'down', label: KINDS[p.kind].organism, scale: KINDS[p.kind].size })
  }

  // cliquer sur l'organisme y entre ; le faire tourner à la souris ne compte pas comme un clic
  const depart = useRef<{ x: number; y: number } | null>(null)
  const sur3D = {
    onPointerDown: (e: React.PointerEvent) => { depart.current = { x: e.clientX, y: e.clientY } },
    onPointerUp: (e: React.PointerEvent) => {
      const d = depart.current; depart.current = null
      if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) entrer()
    },
  }
  // au doigt : glisser sur la page de texte tourne la page (sur l'organisme, le doigt le fait tourner)
  const glisse = useRef<number | null>(null)
  const surTexte = {
    onTouchStart: (e: React.TouchEvent) => { glisse.current = e.touches[0].clientX },
    onTouchEnd: (e: React.TouchEvent) => {
      const x0 = glisse.current; glisse.current = null
      if (x0 === null) return
      const dx = e.changedTouches[0].clientX - x0
      if (Math.abs(dx) > 60) tourner(page + (dx < 0 ? 1 : -1))
    },
  }

  /* ---------------------------------------------------------------- pages */
  const pageGauche = (
    <>
      <span className="absolute left-9 top-7 z-10 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-soft">{p.etiquette}</span>
      {p.kind ? (
        <>
          <div aria-hidden className="absolute bottom-[11%] left-1/2 h-[30px] w-[240px] -translate-x-1/2 rounded-[50%]"
            style={{ background: 'radial-gradient(closest-side, rgba(21,26,26,.24), rgba(21,26,26,0))', filter: 'blur(2px)' }} />
          <div key={p.kind} className="livre-modele absolute inset-0 cursor-pointer" {...sur3D}
            role="link" aria-label={`${p.lien} : ${KINDS[p.kind].organism}`} tabIndex={-1}>
            <Stage3D fit={false} controls shadows={false} background="transparent" maxDistance={16} className="h-full w-full">
              <Organisme3D kind={p.kind} />
            </Stage3D>
          </div>
        </>
      ) : (
        <div className="livre-modele flex h-full items-center justify-center p-10"><Echelles /></div>
      )}
    </>
  )
  const pageDroite = (
    <div key={page} {...surTexte} className="livre-texte relative flex h-full flex-col gap-4 px-[clamp(28px,5vw,80px)] pb-12 pt-[clamp(56px,7vh,88px)]">
      <div aria-hidden className="absolute bottom-0 left-0 top-0 w-10 max-[1023px]:hidden" style={{ background: 'linear-gradient(90deg, rgba(21,26,26,0.10), rgba(21,26,26,0))' }} />
      <span className="font-mono text-[11.5px] uppercase tracking-[0.12em]" style={{ color: p.accent }}>Page {String(page + 1).padStart(2, '0')} / {String(PAGES.length).padStart(2, '0')}</span>
      <div className="flex flex-col gap-2">
        <h2 className="m-0 text-[clamp(36px,4.2vw,64px)] font-extrabold leading-none tracking-[-0.03em] text-ink">
          {p.titre.map((l, i) => <span key={i} className="block">{l}</span>)}
        </h2>
        <span className="block origin-left -rotate-2 text-[clamp(28px,2.4vw,36px)] font-bold leading-none" style={{ color: p.accent, fontFamily: 'Caveat, cursive' }}>{p.note}</span>
      </div>
      {p.textes.map((t) => <p key={t} className="m-0 max-w-[52ch] text-[clamp(15.5px,1.25vw,18px)] leading-normal text-[#2C3330]">{t}</p>)}
      <div className="flex-1" />
      <button type="button" onClick={entrer} className="flex min-h-[44px] items-center gap-3.5 self-start text-[17px] font-medium text-ink">
        {p.lien}<Fleche />
      </button>
    </div>
  )
  const accueil = (
    <div className="flex flex-col items-center gap-5" style={{ opacity: etat === 'ferme' ? 1 : 0, pointerEvents: etat === 'ferme' ? 'auto' : 'none', transition: etat === 'ferme' ? 'opacity 450ms ease 550ms' : 'opacity 250ms ease' }}>
      <button type="button" onClick={ouvrir}
        className="flex items-center gap-2.5 rounded-full bg-ink px-6 py-3.5 text-[15px] font-medium text-canvas">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FBFAF7" strokeWidth="1.6" aria-hidden><path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1V19c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6.5V20" /></svg>
        Ouvrir le livre
      </button>
      <p className="m-0 text-center text-[15px] leading-normal text-ink-soft">
        <span className="text-[24px] font-bold text-[#B4472F]" style={{ fontFamily: 'Caveat, cursive' }}>Pour les curieux,</span><br />
        quatre organismes à ouvrir, page après page :<br />le corps humain, le lis, les bactéries, les champignons.
      </p>
    </div>
  )
  const pastilles = (
    <nav aria-label="Pages du livre" className="flex items-center justify-center gap-3" style={{ opacity: lu ? 1 : 0, pointerEvents: lu ? 'auto' : 'none', transition: 'opacity 400ms ease' }}>
      <button type="button" aria-label={page === 0 ? 'Refermer le livre' : 'Page précédente'} onClick={() => tourner(page - 1)} className="flex h-10 w-11 items-center justify-center text-ink opacity-75 hover:opacity-100"><Fleche sens={-1} petite /></button>
      {PAGES.map((x, i) => (
        <button key={i} type="button" aria-label={x.titre.join(' ')} aria-current={i === page ? 'page' : undefined} onClick={() => tourner(i)}
          className="flex h-9 w-6 items-center justify-center">
          <span className="block rounded-full transition-all duration-300" style={{
            width: i === page ? 14 : 10, height: i === page ? 14 : 10,
            background: ['#C9BFAE', '#C98A7A', '#7FA36A', '#C9A23C', '#9C7A5C'][i],
            boxShadow: i === page ? '0 0 0 3px #FBFAF7, 0 0 0 4px #151A1A' : 'none',
          }} />
        </button>
      ))}
      <button type="button" aria-label="Page suivante" onClick={() => tourner(page + 1)} disabled={page === PAGES.length - 1} className="flex h-10 w-11 items-center justify-center text-ink opacity-75 hover:opacity-100 disabled:opacity-20"><Fleche petite /></button>
    </nav>
  )
  const titre = (
    <a href="/" onClick={(e) => { e.preventDefault(); if (lu) fermer() }}
      className="absolute left-1/2 top-[22px] z-20 -translate-x-1/2 font-mono text-[13px] uppercase tracking-[0.18em] text-ink max-[1023px]:relative max-[1023px]:left-auto max-[1023px]:top-auto max-[1023px]:block max-[1023px]:translate-x-0 max-[1023px]:py-3 max-[1023px]:text-center">
      CellKit
    </a>
  )
  const langue = <V3Langue className="absolute right-5 top-[16px] z-30 max-[1023px]:right-3 max-[1023px]:top-2" />

  /* ------------------------------------------------- téléphone et tablette */
  if (compact) {
    return (
      <V3Frame>
        <div className="v3-libre absolute inset-0">
          {titre}
          {langue}
          {!lu ? (
            <div className="flex flex-col items-center gap-8 py-6">
              <div className="relative w-[min(420px,78vw)]" style={{ aspectRatio: '3 / 4' }}><FaceCouverture /></div>
              {accueil}
            </div>
          ) : (
            <>
              <div className="livre-ouvre overflow-hidden rounded-[24px]" style={{ background: p.teinte, boxShadow: '0 30px 60px -30px rgba(21,26,26,0.45)', transition: 'background-color 500ms ease' }}>
                <div className="relative h-[360px]">{pageGauche}</div>
                <div className="border-t border-hairline">{pageDroite}</div>
              </div>
              <div className="py-4">{pastilles}</div>
            </>
          )}
        </div>
      </V3Frame>
    )
  }

  /* ------------------------------------------------------------- grand écran */
  // Le livre garde sa taille du début à la fin : fermé, c'est la couverture, posée sur la moitié droite
  // de la double page ; pour l'ouvrir, il se redresse, glisse pour mettre sa reliure au centre, et la
  // couverture pivote sur la reliure jusqu'à devenir la page de gauche. Pour le fermer, l'inverse.
  const ferme = etat === 'ferme', ouvert = etat === 'ouvert'
  const livre: CSSProperties = {
    position: 'absolute', left: '50%', top: 'calc(50% - 4px)',
    width: 'min(1520px, calc(100% - 196px))', height: 'var(--livre-h)',
    transformOrigin: '75% 50%', transformStyle: 'preserve-3d',
    transform: `translate(-50%, -50%) translateX(${ouvert ? '0%' : '-25%'}) translateY(${ferme ? -9 : 0}%) rotateX(${ferme ? 44 : 0}deg) rotateZ(${ferme ? -14 : 0}deg) scale(${ferme ? 0.78 : 1})`,
    transition: `transform ${ferme || etat === 'redresse' && !lu ? DUREE_REDRESSE : DUREE_OUVRE}ms cubic-bezier(.65,0,.25,1)`,
  }
  const papier = (cote: 'g' | 'd'): CSSProperties => ({
    background: p.teinte, transition: 'background-color 500ms ease',
    borderRadius: cote === 'g' ? '24px 0 0 24px' : '0 24px 24px 0',
    boxShadow: '0 40px 70px -30px rgba(21,26,26,0.45), 0 2px 0 rgba(21,26,26,0.08)',
  })

  return (
    <V3Frame>
      <div className="v3-libre absolute inset-0" style={{ ['--livre-h' as string]: 'clamp(420px, calc(100% - 150px), 820px)', perspective: 4200 }}>
        {titre}
        {langue}
        <div style={livre}>
          {/* l'épaisseur du livre fermé : la tranche des pages, sous la couverture */}
          <div aria-hidden className="absolute bottom-0 left-1/2 top-0 w-1/2 rounded-[22px] bg-[#D9D2C4]"
            style={{ transform: 'translateZ(-20px)', opacity: ouvert ? 0 : 1, transition: 'opacity 400ms ease', boxShadow: '0 60px 80px -20px rgba(21,26,26,0.45)' }} />
          <div aria-hidden className="absolute bottom-0 left-1/2 top-0 w-1/2 rounded-[22px]"
            style={{ transform: 'translateZ(-10px)', opacity: ouvert ? 0 : 1, transition: 'opacity 400ms ease', background: 'repeating-linear-gradient(0deg,#F4EFE6 0 2px,#E2DACB 2px 3px)' }} />
          {/* page de gauche : le revers de la couverture, une fois ouverte */}
          <div className="absolute bottom-0 left-0 top-0 w-1/2 overflow-hidden" style={{ ...papier('g'), visibility: lu ? 'visible' : 'hidden' }}>
            {lu && pageGauche}
          </div>
          {/* page de droite */}
          <div className="absolute bottom-0 right-0 top-0 w-1/2 overflow-hidden" style={papier('d')}>
            {lu && pageDroite}
          </div>
          {/* la couverture, qui pivote sur la reliure */}
          <div className="absolute bottom-0 left-1/2 top-0 w-1/2" style={{
            transformOrigin: 'left center', transformStyle: 'preserve-3d',
            transform: `rotateY(${ouvert ? -180 : 0}deg)`, transition: `transform ${DUREE_OUVRE}ms cubic-bezier(.6,0,.25,1)`,
            visibility: lu ? 'hidden' : 'visible', pointerEvents: ferme ? 'auto' : 'none', cursor: ferme ? 'pointer' : 'default',
          }} onClick={ouvrir}>
            <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}><FaceCouverture /></div>
            <div className="absolute inset-0" style={{ ...papier('g'), boxShadow: 'none', backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }} />
          </div>
          {/* la feuille qui tourne */}
          {feuille && lu && (
            <div key={feuille.cle} aria-hidden className={`pointer-events-none absolute bottom-0 top-0 z-20 w-1/2 ${feuille.sens > 0 ? 'left-1/2 livre-feuille-av' : 'left-0 livre-feuille-ar'}`}
              style={{ transformStyle: 'preserve-3d', transformOrigin: feuille.sens > 0 ? 'left center' : 'right center' }}>
              <div className="absolute inset-0" style={{ background: PAGES[feuille.de].teinte, backfaceVisibility: 'hidden', borderRadius: feuille.sens > 0 ? '0 24px 24px 0' : '24px 0 0 24px', boxShadow: 'inset 24px 0 30px -20px rgba(21,26,26,0.18)' }} />
              <div className="absolute inset-0" style={{ background: p.teinte, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: feuille.sens > 0 ? '24px 0 0 24px' : '0 24px 24px 0', boxShadow: 'inset -24px 0 30px -20px rgba(21,26,26,0.18)' }} />
            </div>
          )}
        </div>

        {/* sous le livre : l'invitation à l'ouvrir, puis les pastilles */}
        <div className="absolute left-0 right-0 z-10 flex justify-center" style={{ top: 'calc(50% - 4px + var(--livre-h) / 2 + 8px)' }}>
          {pastilles}
        </div>
        <div className="absolute left-0 right-0 z-10 flex justify-center" style={{ bottom: 40 }}>
          {accueil}
        </div>

        {/* comme dans le livre de référence : tout le bord de l'écran tourne la page */}
        {lu && (
          <>
            <button type="button" aria-label={page === 0 ? 'Refermer le livre' : 'Page précédente'} onClick={() => tourner(page - 1)}
              className="absolute bottom-0 left-0 top-0 z-20 flex w-[84px] items-center justify-center text-ink opacity-80 transition hover:-translate-x-1 hover:opacity-100"><Fleche sens={-1} grande /></button>
            {page < PAGES.length - 1 && (
              <button type="button" aria-label="Page suivante" onClick={() => tourner(page + 1)}
                className="absolute bottom-0 right-0 top-0 z-20 flex w-[84px] items-center justify-center text-ink opacity-80 transition hover:translate-x-1 hover:opacity-100"><Fleche grande /></button>
            )}
          </>
        )}
      </div>
    </V3Frame>
  )
}
