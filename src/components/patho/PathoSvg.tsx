import { useEffect, useRef, useState } from 'react'
import { facteurVitesse, useVitesse } from '@/lib/vitesse'

/**
 * Deux pathologies vues avec le même prisme : à gauche l'organe entier, à
 * droite la cellule, en bas le signal électrique. Le stade (0 à 3) vient du
 * curseur de la page Pathologie.
 *
 * Sclérose en plaques : Reich, Lucchinetti & Calabresi 2018 ; Nave & Werner 2014.
 * Arythmie ventriculaire : Nagpal et al. 2024 ; Nogami et al. 2023 ; Adesse et al. 2011.
 */

const INK = '#151A1A'
const CORAIL = '#D4542A'
const MYELINE = '#E2B23A'

export function useTemps() {
  const vitesse = useVitesse()
  const [t, setT] = useState(0)
  const der = useRef<number | null>(null)
  useEffect(() => {
    let id = 0
    const pas = (now: number) => {
      if (der.current !== null) {
        const dt = Math.max(0, now - der.current) / 1000 / facteurVitesse(vitesse)
        setT((x) => x + dt)
      }
      der.current = now
      id = requestAnimationFrame(pas)
    }
    id = requestAnimationFrame(pas)
    return () => { cancelAnimationFrame(id); der.current = null }
  }, [vitesse])
  return t
}

const clamp = (x: number) => Math.max(0, Math.min(1, x))

// ------------------------------------------------------------------ sclérose en plaques

/** Les plaques, dans l'ordre où elles apparaissent ; chacune a un seuil de stade. */
const PLAQUES = [
  { x: 196, y: 214, r: 14, s: 0.6, ou: 'périventriculaire' }, { x: 262, y: 206, r: 11, s: 0.9, ou: 'périventriculaire' },
  { x: 150, y: 140, r: 9, s: 1.3, ou: 'juxtacorticale' }, { x: 300, y: 300, r: 10, s: 1.7, ou: 'périventriculaire' },
  { x: 330, y: 150, r: 8, s: 2.1, ou: 'juxtacorticale' }, { x: 120, y: 260, r: 9, s: 2.4, ou: 'substance blanche' },
  { x: 230, y: 330, r: 8, s: 2.7, ou: 'périventriculaire' },
]

function SceneSep({ stade, t }: { stade: number; t: number }) {
  // la gaine de chaque entre-nœud : 1 intacte, 0 détruite ; remyélinisation partielle en rémission
  const internodes = 7
  const gaine = (k: number) => {
    if (stade < 0.5) return 1
    const touche = k === 2 || k === 3 || (stade > 1.6 && k === 5)
    if (!touche) return 1
    if (stade < 1.5) return clamp(1 - (stade - 0.5) * 1.6)
    if (stade < 2.5) return 0.45 // remyélinisation : gaine plus fine
    return 0
  }
  const axonePerdu = stade > 2.6
  // l'influx : il saute de nœud en nœud, ralentit sur un segment sans gaine, s'arrête si l'axone est coupé
  const periode = 2.8
  const u = (t % periode) / periode
  const noeuds = Array.from({ length: internodes + 1 }, (_, k) => 460 + k * 46)
  let pos = noeuds[0]
  let visible = true
  {
    let temps = 0
    const durees = Array.from({ length: internodes }, (_, k) => (gaine(k) > 0.8 ? 1 : gaine(k) > 0.3 ? 2.2 : 4.5))
    const total = durees.reduce((a, b) => a + b, 0)
    const cible = u * total * (axonePerdu ? 1 : 1)
    for (let k = 0; k < internodes; k++) {
      if (axonePerdu && k === 3) { if (cible > temps) { visible = cible < temps + 1.5; pos = noeuds[3] } break }
      if (cible <= temps + durees[k]) {
        const f = (cible - temps) / durees[k]
        pos = gaine(k) > 0.8 ? (f < 0.85 ? noeuds[k] : noeuds[k + 1]) : noeuds[k] + 46 * f
        break
      }
      temps += durees[k]
      pos = noeuds[k + 1]
    }
  }
  const lympho = stade > 0.6 && stade < 2.2
  return (
    <svg viewBox="0 0 820 560" className="h-full w-full" role="img"
      aria-label="Sclérose en plaques : à gauche une coupe du cerveau où les plaques apparaissent autour des ventricules et sous le cortex ; à droite un axone dont la myéline est détruite, et l’influx qui ralentit.">
      {/* ---- l'organe : coupe horizontale du cerveau */}
      <text x="30" y="30" fontSize="13" fontWeight="700" fill={INK}>Organe · coupe du cerveau</text>
      <path d="M230 50 C340 50 410 120 410 230 C410 340 350 410 230 410 C110 410 50 340 50 230 C50 120 120 50 230 50 Z" fill="#E9D9CF" stroke={INK} strokeWidth="2" />
      <path d="M230 64 C330 64 396 128 396 230 C396 332 340 396 230 396 C120 396 64 332 64 230 C64 128 130 64 230 64 Z" fill="none" stroke="#C9A99A" strokeWidth="12" opacity="0.7" />
      <path d="M230 60 L230 400" stroke="#C9A99A" strokeWidth="2" />
      <path d="M200 170 C186 200 186 250 206 290 C214 300 222 290 220 270 C214 240 214 210 222 180 C224 168 206 160 200 170 Z" fill="#B9C9D9" stroke={INK} />
      <path d="M260 170 C274 200 274 250 254 290 C246 300 238 290 240 270 C246 240 246 210 238 180 C236 168 254 160 260 170 Z" fill="#B9C9D9" stroke={INK} />
      {stade > 2.5 && <path d="M200 170 C176 200 176 255 206 300 M260 170 C284 200 284 255 254 300" stroke="#B9C9D9" strokeWidth="10" fill="none" opacity="0.8" />}
      {PLAQUES.filter((p) => stade >= p.s).map((p, i) => {
        const actif = stade < 2 || i >= PLAQUES.length - 2
        return <ellipse key={i} cx={p.x} cy={p.y} rx={p.r * 1.3} ry={p.r} fill={actif ? CORAIL : '#B9A397'} opacity={actif ? 0.85 : 0.7} stroke={INK} strokeWidth="0.8" />
      })}
      <g fontSize="12" fill={INK}>
        <text x="236" y="236" fontSize="11" fill="#2F5389">ventricules</text>
        <text x="30" y="440">{stade < 0.5 ? 'Aucune plaque.' : <>{PLAQUES.filter((p) => stade >= p.s).length} plaque(s) visibles à l’IRM</>}</text>
        <text x="30" y="458" fill="#6B716E">corail : plaque active · gris : plaque ancienne, cicatrisée</text>
        {stade > 2.5 && <text x="30" y="476" fill="#B8431F">atrophie : les ventricules s’élargissent</text>}
      </g>
      {/* ---- la cellule : un axone et sa myéline */}
      <text x="440" y="30" fontSize="13" fontWeight="700" fill={INK}>Cellule · axone myélinisé</text>
      <rect x="440" y="50" width="360" height="300" rx="10" fill="#FBFAF7" stroke="rgba(21,26,26,0.15)" />
      <line x1="460" y1="200" x2={axonePerdu ? 598 : 782} y2="200" stroke={INK} strokeWidth="4" />
      {axonePerdu && <><line x1="612" y1="200" x2="782" y2="200" stroke={INK} strokeWidth="4" opacity="0.35" strokeDasharray="6 5" /><circle cx="600" cy="200" r="7" fill={INK} /></>}
      {Array.from({ length: internodes }, (_, k) => {
        const g = gaine(k)
        const x = noeuds[k] + 5, w = 36
        return g > 0.05
          ? <rect key={k} x={x} y={200 - 6 - 8 * g} width={w} height={12 + 16 * g} rx="8" fill={MYELINE} stroke={INK} strokeWidth="1" opacity={0.35 + 0.65 * g} />
          : <rect key={k} x={x} y="190" width={w} height="20" rx="8" fill="none" stroke={MYELINE} strokeDasharray="3 3" />
      })}
      {noeuds.map((x) => <circle key={x} cx={x} cy="200" r="3.5" fill="#FBFAF7" stroke={INK} />)}
      {visible && <g><circle cx={pos} cy="200" r="13" fill={CORAIL} opacity="0.25" /><circle cx={pos} cy="200" r="7" fill={CORAIL} /></g>}
      {lympho && [0, 1, 2, 3].map((k) => {
        const a = t * 0.8 + k * 1.6
        return <circle key={k} cx={560 + 40 * Math.cos(a) + k * 14} cy={130 + 26 * Math.sin(a)} r="9" fill="#5A7BB0" stroke={INK} />
      })}
      {lympho && [0, 1].map((k) => <circle key={'m' + k} cx={570 + k * 50} cy={258 + 6 * Math.sin(t * 2 + k)} r="11" fill="#7B5EA7" stroke={INK} opacity="0.85" />)}
      <circle cx="530" cy="300" r="14" fill={stade > 2.6 ? '#C9B98A' : MYELINE} stroke={INK} />
      <path d="M530 286 C530 250 520 230 510 212" stroke={MYELINE} strokeWidth="3" fill="none" opacity={stade > 1.5 && stade < 2.5 ? 1 : 0.5} />
      <g fontSize="12" fill={INK}>
        <text x="460" y="80" fill="#4A514E">{stade < 0.5 ? 'gaines intactes : l’influx saute de nœud en nœud'
          : stade < 1.5 ? 'lymphocytes T et macrophages attaquent la myéline'
          : stade < 2.5 ? 'rémission : gaines refaites, mais plus fines'
          : 'l’axone lui-même est coupé : le signal ne passe plus'}</text>
        {lympho && <><circle cx="470" cy="330" r="6" fill="#5A7BB0" /><text x="480" y="334">lymphocyte</text><circle cx="570" cy="330" r="6" fill="#7B5EA7" /><text x="580" y="334">macrophage</text></>}
        <text x="550" y="304">oligodendrocyte</text>
      </g>
      {/* ---- le signal : temps d'arrivée */}
      <g transform="translate(440 380)">
        <rect width="360" height="150" fill="#FBFAF7" stroke="rgba(21,26,26,0.15)" />
        <text x="12" y="20" fontSize="11" fontFamily="'Spline Sans Mono', monospace" fill="#4A514E">INFLUX ENREGISTRÉ AU BOUT DE L’AXONE</text>
        <line x1="20" y1="110" x2="340" y2="110" stroke={INK} />
        {(() => {
          const retard = stade < 0.5 ? 0 : stade < 1.5 ? 60 + (stade - 0.5) * 120 : stade < 2.5 ? 80 : 0
          const absent = stade >= 2.5 && stade > 2.6
          const x0 = 70 + retard
          const amp = stade < 0.5 ? 60 : stade < 1.5 ? 60 - (stade - 0.5) * 30 : stade < 2.5 ? 42 : 0
          return absent
            ? <text x="120" y="80" fontSize="13" fill="#B8431F" fontWeight="700">plus de signal</text>
            : <path d={`M20 110 L${x0} 110 L${x0 + 8} ${110 - amp} L${x0 + 18} 118 L${x0 + 28} 110 L340 110`} fill="none" stroke={CORAIL} strokeWidth="2" />
        })()}
        <line x1="78" y1="40" x2="78" y2="120" stroke="#8A908D" strokeDasharray="3 3" />
        <text x="84" y="50" fontSize="11" fill="#6B716E">arrivée normale</text>
      </g>
    </svg>
  )
}

// ------------------------------------------------------------------ arythmie ventriculaire

/** L'ECG de l'arythmie ; le cœur et le tissu sont en 3D (Arythmie3D, MyocardeArythmie). */
function EcgArythmie({ stade, choc }: { stade: number; choc: boolean }) {
  const s = choc && stade >= 2.5 ? 0 : stade
  const tv = s >= 1.5 && s < 2.5, fv = s >= 2.5
  const bpm = tv ? 190 : 70
  const ecg = (() => {
    const pts: string[] = []
    for (let x = 0; x <= 340; x += 2) {
      const tt = x / 340 * 3
      let y = 0
      if (fv) y = 18 * Math.sin(tt * 23 + Math.sin(tt * 7) * 2) * (0.6 + 0.4 * Math.sin(tt * 3.1))
      else if (tv) { const ph = (tt % (60 / 190 * 1.6)) / (60 / 190 * 1.6); y = -34 * Math.sin(ph * Math.PI * 2) * (ph < 0.6 ? 1 : 0.5) }
      else { const ph = (tt % 1); y = ph > 0.1 && ph < 0.16 ? -6 : ph > 0.3 && ph < 0.33 ? 8 : ph >= 0.33 && ph < 0.36 ? -44 : ph >= 0.36 && ph < 0.39 ? 12 : ph > 0.55 && ph < 0.7 ? -10 * Math.sin((ph - 0.55) / 0.15 * Math.PI) : 0 }
      pts.push(`${x + 10},${70 + y}`)
    }
    return pts.join(' ')
  })()
  return (
    <svg viewBox="0 0 362 152" className="h-auto w-full" role="img" aria-label="L’ECG correspondant au rythme montré.">
      <g transform="translate(1 1)">
        <rect width="360" height="150" fill="#FBFAF7" stroke="rgba(21,26,26,0.15)" />
        <text x="12" y="20" fontSize="11" fontFamily="'Spline Sans Mono', monospace" fill="#4A514E">{`ECG · ${fv ? 'fibrillation ventriculaire' : tv ? 'tachycardie ventriculaire' : 'rythme sinusal'}`}</text>
        <polyline points={ecg} fill="none" stroke={fv || tv ? '#B8431F' : INK} strokeWidth="1.8" transform="translate(0 40)" />
        <text x="12" y="140" fontSize="12" fill={INK} fontWeight="700">{fv ? 'pas de pouls' : <>{bpm} battements / min</>}</text>
      </g>
    </svg>
  )
}

export function PathoSvg({ scene, stade, on }: { scene: 'sep' | 'arythmie'; stade: number; on: Record<string, boolean> }) {
  const t = useTemps()
  return scene === 'sep' ? <SceneSep stade={stade} t={t} /> : <EcgArythmie stade={stade} choc={!!on.choc} />
}
