import { Link, Outlet, useLocation } from 'react-router-dom'
import { V3Header, Fleche } from '@/components/V3Shell'
import { atelierDe } from '@/lib/ateliers'

/**
 * Les ateliers gardent leur mise en page en colonnes, dans la même coque que
 * la descente. L'en-tête dit d'où l'on vient (↑, là où l'on remonte) et où
 * la même molécule sert ailleurs (→), pour qu'aucun atelier ne soit un cul-de-sac.
 */
export function Layout() {
  const { pathname } = useLocation()
  const a = atelierDe(pathname)
  return (
    <div className="relative min-h-dvh bg-ground text-ink">
      <V3Header active="Molécule"
        meta={a && (
          <span className="flex items-center gap-3 text-[12px] text-ink-muted">
            <Link to={a.parent.to} className="inline-flex items-center gap-1.5 hover:text-ink"><Fleche sens="haut" taille="s" />{a.parent.label}</Link>
            {a.liens.slice(0, 2).map((l) => <Link key={l.to} to={l.to} className="hidden items-center gap-1.5 hover:text-ink 2xl:inline-flex"><Fleche taille="s" />{l.label}</Link>)}
            <Link to="/molecule" className="font-mono text-[11.5px] hover:text-ink">toutes les molécules</Link>
          </span>
        )} />
      <main className="px-4 pb-4 pt-[84px]">
        <div className="flex min-h-[calc(100dvh-100px)] flex-col overflow-hidden rounded-[3px] border border-hairline bg-ground shadow-[0_2px_12px_rgba(21,26,26,0.08)]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
