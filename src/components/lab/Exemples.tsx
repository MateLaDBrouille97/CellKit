import { BANDES } from './GestesMol'

/**
 * Ce que le geste produit, montré comme on le lit au laboratoire : le gel
 * après migration, la plaque après lecture. Ces figures sont des exemples
 * construits pour la lecture — pas des mesures.
 */

const INK = '#1B1F1D'
const DOUX = '#5D6560'
const PALE = '#9AA29C'

/* ------------------------------------------------------------------ gel */

const PISTES = [
  { nom: 'M', titre: 'marqueur de taille' },
  { nom: '—', titre: 'puits vide' },
  { nom: 'É', titre: 'échantillon' },
  { nom: 'C−', titre: 'témoin négatif (sans ADN)' },
  { nom: 'C+', titre: 'témoin positif (ADN connu)' },
]

/**
 * Le gel d'agarose après migration. L'ADN, chargé négativement par ses
 * phosphates, part des puits (côté cathode, −, noire) vers l'anode (+, rouge) ;
 * les petits fragments vont plus loin. On lit les témoins d'abord.
 */
export function ExempleGel({ variante = 'ok' }: { variante?: string }) {
  const bandes = BANDES[variante] ?? BANDES.ok
  const W = 640, x0 = 150, larg = 260, y0 = 62, haut = 290
  const px = (p: number) => x0 + 26 + p * ((larg - 52) / 4)
  const verdict = variante === 'contamination'
    ? 'Bande dans le témoin négatif : contamination, la série est invalide.'
    : variante === 'inhibition'
      ? 'Rien dans le témoin positif : la réaction n’a pas marché, on ne conclut pas.'
      : variante === 'dimeres'
        ? 'Une bande basse partout, même sans ADN : des dimères d’amorces, pas un produit.'
        : 'C− vide, C+ à la bonne taille : la série est valide, l’échantillon se lit.'
  return (
    <svg viewBox={`0 0 ${W} 445`} className="h-full w-full" role="img"
      aria-label="Gel d'agarose après migration : marqueur, échantillon, témoins négatif et positif">
      {/* électrodes */}
      <rect x={x0 - 30} y={y0 - 38} width={larg + 60} height={8} rx={4} fill="#2A2A2A" />
      <text x={x0 + larg + 40} y={y0 - 30} fontSize="13" fontWeight="700" fill="#2A2A2A">− cathode</text>
      <rect x={x0 - 30} y={y0 + haut + 30} width={larg + 60} height={8} rx={4} fill="#C8352B" />
      <text x={x0 + larg + 40} y={y0 + haut + 38} fontSize="13" fontWeight="700" fill="#C8352B">+ anode</text>
      {/* le gel */}
      <rect x={x0} y={y0} width={larg} height={haut} rx={6} fill="#101716" />
      {PISTES.map((p, i) => (
        <g key={p.nom}>
          <rect x={px(i) - 15} y={y0 + 10} width={30} height={7} rx={1.5} fill="#2C3634" />
          <text x={px(i)} y={y0 - 8} fontSize="12.5" fontWeight="600" textAnchor="middle" fill={INK}>{p.nom}</text>
        </g>
      ))}
      {bandes.map((b, k) => (
        <rect key={k} x={px(b.piste) - 14} y={y0 + 20 + b.y * (haut - 40)} width={28} height={4.5} rx={2}
          fill={b.ton ?? (b.piste === 0 ? '#E58A3C' : '#F3A24C')} opacity={b.piste === 0 ? 0.85 : 1} />
      ))}
      {/* sens de migration */}
      <line x1={x0 - 52} y1={y0 + 30} x2={x0 - 52} y2={y0 + haut - 20} stroke={INK} strokeWidth={2} />
      <path d={`M ${x0 - 59} ${y0 + haut - 30} L ${x0 - 52} ${y0 + haut - 16} L ${x0 - 45} ${y0 + haut - 30} Z`} fill={INK} />
      <text x={x0 - 64} y={y0 + haut / 2} fontSize="12" fill={INK} textAnchor="middle"
        transform={`rotate(-90 ${x0 - 64} ${y0 + haut / 2})`}>l’ADN migre vers le +</text>
      <text x={x0 - 100} y={y0 + 34} fontSize="11" fill={DOUX} textAnchor="middle">grands</text>
      <text x={x0 - 100} y={y0 + 47} fontSize="11" fill={DOUX} textAnchor="middle">fragments</text>
      <text x={x0 - 100} y={y0 + haut - 26} fontSize="11" fill={DOUX} textAnchor="middle">petits</text>
      <text x={x0 - 100} y={y0 + haut - 13} fontSize="11" fill={DOUX} textAnchor="middle">fragments</text>
      {/* légende des pistes */}
      {PISTES.map((p, i) => (
        <text key={p.nom} x={x0 + larg + 40} y={y0 + 40 + i * 20} fontSize="11.5" fill={DOUX}>
          <tspan fontWeight="700" fill={INK}>{p.nom}</tspan> {p.titre}
        </text>
      ))}
      <text x={x0 + larg + 40} y={y0 + 160} fontSize="11.5" fill={DOUX}>
        <tspan x={x0 + larg + 40}>Agarose 1 à 2 %, tampon TAE</tspan>
        <tspan x={x0 + larg + 40} dy="17">80 à 150 V : ~5 V par cm</tspan>
        <tspan x={x0 + larg + 40} dy="17">entre les électrodes</tspan>
        <tspan x={x0 + larg + 40} dy="17">30 à 45 min</tspan>
      </text>
      <text x={20} y={y0 + haut + 70} fontSize="12.5" fill={INK} fontWeight="600">{verdict}</text>
      <text x={20} y={y0 + haut + 88} fontSize="10.5" fill={PALE}>Gel construit pour l’exemple — pas une mesure.</text>
    </svg>
  )
}

/* -------------------------------------------------------- lecture ELISA */

// une gamme étalon décrite par un modèle logistique à 4 paramètres (valeurs d'exemple)
const A = 0.06, D = 3.1, C = 160, B = 1.15
const DO = (x: number) => D + (A - D) / (1 + Math.pow(x / C, B))
const CONC = (od: number) => C * Math.pow((A - D) / (od - D) - 1, 1 / B)
const GAMME = [500, 250, 125, 62.5, 31.25, 15.6, 7.8, 0]
// des échantillons déterministes (un générateur simple, pour que la figure ne change pas)
function echantillons() {
  let s = 7
  const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
  return Array.from({ length: 40 }, () => 10 + Math.pow(r(), 1.6) * 420)
}
const ECH = echantillons()

const jaune = (od: number) => {
  const t = Math.max(0, Math.min(1, od / 3.0))
  const m = (a: number, b: number) => Math.round(a + (b - a) * t)
  return `rgb(${m(250, 228)},${m(248, 172)},${m(238, 20)})`
}

/**
 * La plaque lue à 450 nm (substrat TMB arrêté à l'acide : jaune). Colonnes 1-2 :
 * la gamme étalon en double ; colonnes 3-12 : les échantillons en double. La
 * concentration d'un échantillon se lit sur la courbe de la gamme.
 */
export function ExempleLecture() {
  const lignes = 'ABCDEFGH'.split('')
  const od = (r: number, c: number) => {
    if (c < 2) return DO(GAMME[r]) * (c === 0 ? 1.01 : 0.985)
    const k = Math.floor((c - 2) / 2) * 8 + r
    return DO(ECH[k % ECH.length]) * (c % 2 === 0 ? 1.0 : 1.02)
  }
  const ex = { r: 2, c: 4 } // l'échantillon qu'on lit en exemple
  const odEx = (od(ex.r, ex.c) + od(ex.r, ex.c + 1)) / 2
  const concEx = CONC(odEx)
  // la courbe
  const gx = 330, gy = 40, gw = 230, gh = 170
  const lx = (x: number) => gx + (Math.log10(Math.max(x, 5)) - Math.log10(5)) / (Math.log10(600) - Math.log10(5)) * gw
  const ly = (y: number) => gy + gh - (y / 3.2) * gh
  const courbe = Array.from({ length: 60 }, (_, i) => 5 * Math.pow(120, i / 59)).map((x, i) => `${i ? 'L' : 'M'} ${lx(x).toFixed(1)} ${ly(DO(x)).toFixed(1)}`).join(' ')
  return (
    <svg viewBox="0 0 600 330" className="h-full w-full" role="img"
      aria-label="Plaque ELISA lue à 450 nanomètres et courbe étalon">
      {/* la plaque */}
      <rect x={14} y={30} width={292} height={204} rx={10} fill="#F4F3EE" stroke="#D9D7CF" />
      {Array.from({ length: 12 }).map((_, c) => (
        <text key={c} x={40 + c * 22.5} y={48} fontSize="9" fill={PALE} textAnchor="middle">{c + 1}</text>
      ))}
      {lignes.map((l, r) => (
        <g key={l}>
          <text x={24} y={67 + r * 21.5} fontSize="9" fill={PALE} textAnchor="middle">{l}</text>
          {Array.from({ length: 12 }).map((_, c) => {
            const v = od(r, c)
            const vu = r === ex.r && (c === ex.c || c === ex.c + 1)
            return <circle key={c} cx={40 + c * 22.5} cy={64 + r * 21.5} r={8.4} fill={jaune(v)}
              stroke={vu ? INK : '#CFCBBF'} strokeWidth={vu ? 2 : 0.8} />
          })}
        </g>
      ))}
      <text x={14} y={254} fontSize="11" fill={DOUX}>Colonnes 1-2 : gamme étalon (500 → 0 pg/mL), en double</text>
      <text x={14} y={270} fontSize="11" fill={DOUX}>Colonnes 3-12 : échantillons, en double · lecture à 450 nm</text>
      {/* la courbe étalon */}
      <line x1={gx} y1={gy + gh} x2={gx + gw} y2={gy + gh} stroke={PALE} />
      <line x1={gx} y1={gy} x2={gx} y2={gy + gh} stroke={PALE} />
      {[10, 100].map((x) => <text key={x} x={lx(x)} y={gy + gh + 14} fontSize="9" fill={PALE} textAnchor="middle">{x}</text>)}
      <text x={gx + gw} y={gy + gh + 14} fontSize="9" fill={PALE} textAnchor="end">pg/mL (log)</text>
      {[0, 1, 2, 3].map((y) => <text key={y} x={gx - 6} y={ly(y) + 3} fontSize="9" fill={PALE} textAnchor="end">{y}</text>)}
      <text x={gx} y={gy - 10} fontSize="9" fill={PALE}>DO 450 nm</text>
      <path d={courbe} fill="none" stroke={INK} strokeWidth={1.6} />
      {GAMME.filter((x) => x > 0).map((x) => <circle key={x} cx={lx(x)} cy={ly(DO(x))} r={3.4} fill="#E2A800" stroke={INK} strokeWidth={0.8} />)}
      {/* lecture de l'échantillon : de sa DO à sa concentration */}
      <line x1={gx} y1={ly(odEx)} x2={lx(concEx)} y2={ly(odEx)} stroke="#C8352B" strokeDasharray="4 3" />
      <line x1={lx(concEx)} y1={ly(odEx)} x2={lx(concEx)} y2={gy + gh} stroke="#C8352B" strokeDasharray="4 3" />
      <circle cx={lx(concEx)} cy={ly(odEx)} r={4} fill="#C8352B" />
      <text x={gx + 8} y={gy + gh + 34} fontSize="11.5" fill={INK}>
        Puits {lignes[ex.r]}{ex.c + 1}-{ex.c + 2} : DO {odEx.toFixed(2).replace('.', ',')} → {Math.round(concEx)} pg/mL
      </text>
      <text x={gx + 8} y={gy + gh + 50} fontSize="10.5" fill={DOUX}>lue sur la gamme, jamais extrapolée au-delà</text>
      <text x={14} y={312} fontSize="10.5" fill={PALE}>Plaque et courbe construites pour l’exemple — pas des mesures.</text>
    </svg>
  )
}
