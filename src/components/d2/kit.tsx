import type { ReactNode } from 'react'
import { nuance } from './Illustre'

/**
 * Le kit de formes de la « 2D illustrée » : mêmes matières et même lumière que les scènes 3D.
 * Toutes les vues 2D le partagent, pour qu'une cellule ait partout le même aspect.
 * Les formes sont marquées `data-brut` : elles portent déjà leur volume, Illustre ne les retouche pas.
 */

const INK = '#151A1A'

/** Un tube brillant (vaisseau, ARN, tubule) : base sombre, corps, reflet fin côté lumière. */
export function Tube({ d, couleur, largeur, opacite = 1 }: { d: string; couleur: string; largeur: number; opacite?: number }) {
  return (
    <g data-brut opacity={opacite} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={nuance(couleur, -0.18)} strokeWidth={largeur} />
      <path d={d} stroke={couleur} strokeWidth={largeur * 0.72} />
      <path d={d} stroke="#FFFFFF" strokeWidth={Math.max(1, largeur * 0.2)} opacity={0.5} transform={`translate(${-largeur * 0.14} ${-largeur * 0.16})`} />
    </g>
  )
}

/** Une sphère en relief (noyau, vésicule, cellule ronde). */
export function Sphere({ x, y, r, couleur, reflet = true, contour = true }: { x: number; y: number; r: number; couleur: string; reflet?: boolean; contour?: boolean }) {
  const id = `sph${couleur.slice(1)}`
  return (
    <g data-brut>
      <defs>
        <radialGradient id={id} cx="0.36" cy="0.32" r="0.75">
          <stop offset="0" stopColor={nuance(couleur, 0.16)} /><stop offset="0.55" stopColor={couleur} /><stop offset="1" stopColor={nuance(couleur, -0.12)} />
        </radialGradient>
      </defs>
      <circle cx={x} cy={y} r={r} fill={`url(#${id})`} stroke={contour ? nuance(couleur, -0.28) : 'none'} strokeWidth={0.8} />
      {reflet && r >= 3 && <ellipse cx={x - r * 0.35} cy={y - r * 0.38} rx={r * 0.32} ry={r * 0.22} fill="#FFFFFF" opacity={0.6} />}
    </g>
  )
}

/** Globule rouge biconcave, vu de biais ; sa couleur dit sa charge en oxygène. */
export function Globule({ x, y, angle = 0, couleur = '#C62A22', echelle = 1 }: { x: number; y: number; angle?: number; couleur?: string; echelle?: number }) {
  return (
    <g data-brut transform={`translate(${x} ${y}) rotate(${angle}) scale(${echelle})`}>
      <ellipse cx="0" cy="3" rx="22" ry="11" fill="rgba(60,10,10,0.16)" />
      <ellipse cx="0" cy="0" rx="22" ry="12" fill={couleur} stroke={nuance(couleur, -0.25)} strokeWidth="1" />
      <ellipse cx="1" cy="1" rx="11" ry="5" fill={nuance(couleur, -0.12)} />
      <path d="M-15 -6 Q-4 -11 9 -8" stroke="#FFFFFF" strokeWidth="2" fill="none" opacity="0.45" strokeLinecap="round" />
    </g>
  )
}

type Motif = 'mito' | 'grains' | 'mucus' | undefined

/** Une cellule en volume : corps arrondi, noyau en relief, motif interne. */
export function Cellule({ x, y, w, h, couleur, angle = 0, noyau = 'bas', couleurNoyau = '#7B5EA7', motif, r = 7 }:
  { x: number; y: number; w: number; h: number; couleur: string; angle?: number; noyau?: 'bas' | 'milieu' | 'haut' | false; couleurNoyau?: string; motif?: Motif; r?: number }) {
  const id = `cel${couleur.slice(1)}`
  const ny = noyau === 'bas' ? h * 0.22 : noyau === 'haut' ? -h * 0.2 : 0
  const rx = Math.min(w * 0.3, 9), ry = Math.min(h * 0.16, 7)
  return (
    <g data-brut transform={`translate(${x} ${y}) rotate(${angle})`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stopColor={nuance(couleur, 0.1)} /><stop offset="1" stopColor={nuance(couleur, -0.1)} /></linearGradient>
      </defs>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={r} fill={`url(#${id})`} stroke={nuance(couleur, -0.28)} strokeWidth="0.8" />
      <rect x={-w / 2 + 2} y={-h / 2 + 2} width={w * 0.35} height={h - 4} rx={r} fill="#FFFFFF" opacity="0.18" />
      {motif === 'mito' && [0, 1, 2].map((k) => <rect key={k} x={-w / 2 + 4 + k * (w - 8) / 3} y={h * 0.12} width={(w - 14) / 3} height={h * 0.3} rx="2" fill="#7FB08A" opacity="0.8" />)}
      {motif === 'grains' && Array.from({ length: Math.max(3, Math.floor(w * h / 90)) }, (_, k) => (
        <circle key={k} cx={-w / 2 + 4 + ((k * 37) % Math.max(1, w - 8))} cy={-h / 2 + 4 + ((k * 23) % Math.max(1, h * 0.45))} r="1.8" fill="#3E5C9A" opacity="0.75" />
      ))}
      {motif === 'mucus' && <ellipse cx="0" cy={-h * 0.18} rx={w * 0.36} ry={h * 0.3} fill="#FBFAF7" opacity="0.9" />}
      {noyau && (
        <>
          <ellipse cx="0" cy={ny} rx={rx} ry={ry} fill={couleurNoyau} stroke={nuance(couleurNoyau, -0.2)} strokeWidth="0.6" />
          <ellipse cx={-rx * 0.3} cy={ny - ry * 0.35} rx={rx * 0.35} ry={ry * 0.3} fill="#FFFFFF" opacity="0.45" />
        </>
      )}
    </g>
  )
}

/** Molécules courantes, toujours dessinées pareil d'une vue à l'autre. */
export function Molecule({ x, y, type }: { x: number; y: number; type: 'o2' | 'co2' | 'glucose' | 'aa' | 'lipide' }) {
  if (type === 'o2') return <g><Sphere x={x - 3} y={y} r={4.2} couleur="#3E7CB1" /><Sphere x={x + 3.5} y={y} r={4.2} couleur="#3E7CB1" /></g>
  if (type === 'co2') return <g><Sphere x={x - 6} y={y} r={3.6} couleur="#8E9693" reflet={false} /><Sphere x={x} y={y} r={4.4} couleur="#4E5552" /><Sphere x={x + 6} y={y} r={3.6} couleur="#8E9693" reflet={false} /></g>
  if (type === 'lipide') return <Sphere x={x} y={y} r={6} couleur="#E7C35A" />
  if (type === 'aa') return <g><Sphere x={x - 5} y={y} r={4} couleur="#6FA35A" reflet={false} /><Sphere x={x + 4} y={y + 1} r={4} couleur="#6FA35A" reflet={false} /></g>
  const pts = Array.from({ length: 6 }, (_, i) => `${(x + 7 * Math.cos(i * Math.PI / 3)).toFixed(1)},${(y + 7 * Math.sin(i * Math.PI / 3)).toFixed(1)}`).join(' ')
  return <polygon data-brut points={pts} fill="#5B8FC7" stroke="#2C4A7A" strokeWidth="1" />
}

/** Étiquette reliée par un trait et une pastille, comme les étiquettes des scènes 3D. */
export function Etiquette({ x, y, tx, ty, children, ancre = 'start', taille = 13 }: { x: number; y: number; tx: number; ty: number; children: ReactNode; ancre?: 'start' | 'end' | 'middle'; taille?: number }) {
  const lignes = Array.isArray(children) ? children : [children]
  return (
    <g>
      <line x1={x} y1={y} x2={ancre === 'end' ? tx + 4 : tx - 4} y2={ty - 4} stroke={INK} strokeWidth="0.9" />
      <circle cx={x} cy={y} r="2.6" fill={INK} />
      {lignes.map((l, i) => <text key={i} x={tx} y={ty + i * (taille + 3)} fontSize={taille} textAnchor={ancre} fill={INK}>{l}</text>)}
    </g>
  )
}

/** Petit titre de bande, en capitales mono. */
export function Bandeau({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return <text x={x} y={y} fontFamily="'Spline Sans Mono', monospace" fontSize="11" letterSpacing="1" fill="#4A514E">{children}</text>
}

/** Ombre de contact sous un objet. */
export function OmbreSol({ cx, cy, rx, ry = 12 }: { cx: number; cy: number; rx: number; ry?: number }) {
  return <ellipse data-brut cx={cx} cy={cy} rx={rx} ry={ry} fill="rgba(21,26,26,0.10)" />
}
