import { useLayoutEffect, useRef, type ReactNode } from 'react'

/**
 * La charte « 2D illustrée » appliquée à n'importe quel dessin SVG, sans toucher à sa logique.
 *
 * Même lumière que les scènes 3D (en haut à gauche) :
 * - chaque aplat devient un dégradé de sa propre teinte (volume) ; les ronds, un dégradé radial (reflet) ;
 * - plus de contour noir sur la matière : une teinte plus sombre de la même couleur ;
 * - les grandes formes posent une ombre douce ;
 * - les textes sombres sont détourés de clair et ne descendent pas sous 11,5 px à l'écran.
 *
 * Le traitement repasse après chaque rendu : quand React change une couleur, elle est reprise.
 * Un élément marqué `data-brut` (ou dans un SVG marqué ainsi, ou tracé « preserveAspectRatio none »,
 * comme les courbes) est laissé tel quel.
 */

const ENCRES = new Set(['#151a1a', '#4a514e', '#2c3330', '#5e6461', '#3e5c9a', '#6a4c93', '#b8431f'])
const CLAIRS = new Set(['#fbfaf7', '#ffffff', '#fff'])
const NS = 'http://www.w3.org/2000/svg'
const TEXTE_MIN = 11.5

function versHex(c: string): string | null {
  c = c.trim().toLowerCase()
  if (/^#[0-9a-f]{6}$/.test(c)) return c
  if (/^#[0-9a-f]{3}$/.test(c)) return '#' + c.slice(1).split('').map((x) => x + x).join('')
  return null
}

function hsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h / 6, s, l]
}

/** La même teinte, plus claire ou plus sombre. */
export function nuance(hex: string, dl: number): string {
  const [h, s, l0] = hsl(hex)
  const l = Math.min(1, Math.max(0, l0 + dl))
  return `hsl(${(h * 360).toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`
}

function el(nom: string, attrs: Record<string, string | number>) {
  const e = document.createElementNS(NS, nom)
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v))
  return e
}

function defsDe(svg: SVGSVGElement): SVGDefsElement {
  let d = svg.querySelector(':scope > defs[data-illustre]') as SVGDefsElement | null
  if (!d) {
    d = el('defs', { 'data-illustre': '1' }) as SVGDefsElement
    const f = el('filter', { id: `${svg.dataset.illustreId}-ombre`, x: '-20%', y: '-20%', width: '140%', height: '150%' })
    f.appendChild(el('feDropShadow', { dx: 0, dy: 3, stdDeviation: 3, 'flood-color': '#151A1A', 'flood-opacity': 0.16 }))
    d.appendChild(f)
    svg.insertBefore(d, svg.firstChild)
  }
  return d
}

function degrade(svg: SVGSVGElement, hex: string, rond: boolean): string {
  const id = `${svg.dataset.illustreId}-${rond ? 'r' : 'l'}${hex.slice(1)}`
  if (!svg.querySelector(`#${CSS.escape(id)}`)) {
    const d = defsDe(svg)
    const g = rond
      ? el('radialGradient', { id, cx: 0.36, cy: 0.32, r: 0.75 })
      : el('linearGradient', { id, x1: 0, y1: 0, x2: 0.35, y2: 1 })
    const stops: [number, string][] = rond
      ? [[0, nuance(hex, 0.16)], [0.55, hex], [1, nuance(hex, -0.1)]]
      : [[0, nuance(hex, 0.1)], [1, nuance(hex, -0.1)]]
    for (const [o, c] of stops) g.appendChild(el('stop', { offset: o, 'stop-color': c }))
    d.appendChild(g)
  }
  return `url(#${id})`
}

let compteur = 0

function traiter(svg: SVGSVGElement) {
  if (svg.hasAttribute('data-brut') || svg.getAttribute('preserveAspectRatio') === 'none') return
  if (!svg.dataset.illustreId) svg.dataset.illustreId = `il${++compteur}`
  const formes = svg.querySelectorAll('path, rect, circle, ellipse, polygon')
  let ombres = 0
  formes.forEach((n) => {
    if (n.closest('[data-brut]') || n.closest('defs') || n.closest('marker')) return
    const fill = n.getAttribute('fill')
    if (!fill || fill.startsWith('url(')) return
    const hex = versHex(fill)
    if (!hex || CLAIRS.has(hex)) return
    const tag = n.tagName
    if (tag === 'rect' && Number(n.getAttribute('width')) < 20) return
    const rond = tag === 'circle' || tag === 'ellipse'
    n.setAttribute('fill', degrade(svg, hex, rond))
    const st = n.getAttribute('stroke')
    if (st && versHex(st) === '#151a1a') n.setAttribute('stroke', nuance(hex, -0.28))
    const r = Number(n.getAttribute('r') ?? n.getAttribute('rx') ?? 0)
    const sw = Number(n.getAttribute('stroke-width') ?? 0)
    // une ombre pour les formes principales seulement : au-delà, le coût du filtre ne vaut plus l'effet
    if (ombres < 30 && !n.hasAttribute('filter') && ((rond && r >= 9) || (sw >= 2 && tag !== 'rect'))) {
      n.setAttribute('filter', `url(#${svg.dataset.illustreId}-ombre)`)
      ombres++
    }
  })
  const echelle = svg.getScreenCTM()?.a ?? 1
  svg.querySelectorAll('text').forEach((t) => {
    if (t.closest('[data-brut]')) return
    const f = versHex(t.getAttribute('fill') ?? '#151a1a')
    if ((!f || ENCRES.has(f)) && !t.hasAttribute('stroke')) {
      t.setAttribute('stroke', '#FBFAF7'); t.setAttribute('stroke-width', String(3 / echelle))
      t.setAttribute('stroke-linejoin', 'round'); t.setAttribute('paint-order', 'stroke')
    }
    const fs = Number(t.getAttribute('font-size') ?? 0)
    if (fs && echelle && fs * echelle < TEXTE_MIN && !t.dataset.taille) {
      t.dataset.taille = String(fs)
      t.setAttribute('font-size', (TEXTE_MIN / echelle).toFixed(2))
    }
  })
}

export function Illustre({ children, className = 'h-full w-full' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    ref.current?.querySelectorAll('svg').forEach((s) => traiter(s as SVGSVGElement))
  })
  return <div ref={ref} className={className}>{children}</div>
}
