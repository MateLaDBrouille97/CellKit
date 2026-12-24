/**
 * Le niveau « cellule » des chaînes organe → tissu → cellule : la cellule qui
 * fait le travail, ses transporteurs, et le fil qui relie le gène à l'effet
 * (noyau → réticulum → Golgi → membrane). Les cellules sont des rendus Blender ;
 * les noms, les flèches et les molécules, animés par t, sont posés par-dessus.
 *
 * Tubule proximal : SGLT2 reprend l'essentiel du glucose filtré, GLUT2 le
 * rend au sang ; la pompe Na⁺/K⁺ de la face basale entretient le gradient
 * qui fait tout marcher ; l'aquaporine 1 laisse suivre l'eau. Entérocyte :
 * SGLT1 côté intestin, GLUT2 côté sang (Koepsell 2020,
 * doi:10.1007/s00424-020-02439-5) ; les graisses repartent en chylomicrons,
 * assemblés dans le réticulum et le Golgi, vers le chylifère.
 */

const INK = '#151A1A'
const ORANGE = '#D4542A'
const BLEU = '#3E7CB1'
const JAUNE = '#E3B53E'
const VIOLET = '#7B5EA7'
const VERT = '#4E9A4E'

/** Un rendu Blender (outils/blender/dessins.py), posé aux coordonnées du dessin. */
const Rendu = ({ nom, x, y, w, h, o = 1, etire = false }: { nom: string; x: number; y: number; w: number; h: number; o?: number; etire?: boolean }) => (
  <image href={`/images/dessins/${nom}.webp`} x={x} y={y} width={w} height={h} opacity={o} preserveAspectRatio={etire ? 'none' : undefined} />
)
const RENDU_DE: Record<string, string> = { [ORANGE]: 'orange', [JAUNE]: 'jaune', [VERT]: 'vert', '#6FA8D6': 'bleu', '#8CB86E': 'tilleul' }
/** Les globules rouges, au fil du sang. */
const Globules = ({ t }: { t: number }) => <g>{[0, 1, 2, 3].map((i) => <Rendu key={i} nom="globule_rouge" x={-40 + ((t * 0.07 + i / 4) % 1) * 480} y={404 + (i % 2) * 16} w={34} h={25} />)}</g>

/** Un transporteur dans la membrane : son rendu et son nom. */
function Transporteur({ x, y, couleur, nom, gauche }: { x: number; y: number; couleur: string; nom: string; gauche?: boolean }) {
  return (
    <g>
      <Rendu nom={`transporteur_${RENDU_DE[couleur]}`} x={x - 14} y={y - 20} w={28} h={40} />
      <text x={gauche ? x - 14 : x + 14} y={y + 5} fontSize={13} fontWeight={600} textAnchor={gauche ? 'end' : 'start'} fill={INK}>{nom}</text>
    </g>
  )
}

/** Une molécule qui traverse : de a à b, en boucle. */
function Passe({ a, b, t, vitesse = 0.35, decal = 0, couleur, r = 5, carre }: { a: [number, number]; b: [number, number]; t: number; vitesse?: number; decal?: number; couleur: string; r?: number; carre?: boolean }) {
  const f = (t * vitesse + decal) % 1
  const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f
  return carre ? <rect x={x - r} y={y - r} width={r * 2} height={r * 2} transform={`rotate(45 ${x} ${y})`} fill={couleur} stroke={INK} strokeWidth={0.6} /> : <circle cx={x} cy={y} r={r} fill={couleur} stroke={INK} strokeWidth={0.6} />
}

/** Le fil du gène à l'effet : noyau → réticulum → Golgi → membrane, en pointillés. */
function FilDuGene({ points, nom, etiquette }: { points: [number, number][]; nom: string; etiquette: [number, number] }) {
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ')
  return (
    <g>
      <path d={d} fill="none" stroke={VIOLET} strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#flecheFil)" />
      <text x={etiquette[0]} y={etiquette[1]} stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={12.5} fill={VIOLET} fontWeight={600} textAnchor="middle">{nom}</text>
    </g>
  )
}

export function CelluleProximale({ t }: { t: number }) {
  return (
    <svg viewBox="0 0 440 460" className="h-full w-full" role="img" aria-label="Une cellule du tubule proximal : côté lumière, une bordure en brosse avec SGLT2 et l’aquaporine 1 ; côté sang, GLUT2 et la pompe sodium-potassium ; le glucose traverse la cellule jusqu’au capillaire.">
      <defs><marker id="flecheFil" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill={VIOLET} /></marker></defs>
      <rect x="0" y="0" width="440" height="68" fill="#EEF3F7" />
      <text x="12" y="26" fontSize={13.5} fontWeight={700} fill="#2C4A7A">lumière du tubule : le filtrat</text>
      <text x="12" y="46" fontSize={12.5} fill="#2C4A7A">glucose, sel, eau, à reprendre</text>
      <Rendu nom="cellule_proximale" x={0} y={60} w={440} h={300} />
      <text x="430" y="60" fontSize={12} textAnchor="end" fill={INK}>bordure en brosse ↓</text>
      <text x="88" y="176" fontSize={13} textAnchor="middle" fill="#4F3F7A">noyau</text>
      <text x="318" y="178" stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={12} fill="#4F3F7A">réticulum</text>
      <text x="324" y="240" fontSize={12} fill="#2C4A7A">Golgi</text>
      <text x="170" y="267" stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={12} textAnchor="middle" fill="#8A4A2C">mitochondries : l’ATP de la pompe</text>
      {/* transporteurs */}
      <Transporteur x={150} y={98} couleur={ORANGE} nom="SGLT2" gauche />
      <Transporteur x={320} y={98} couleur="#6FA8D6" nom="AQP1" />
      <Transporteur x={120} y={346} couleur={JAUNE} nom="GLUT2" gauche />
      <Transporteur x={300} y={346} couleur={VERT} nom="pompe Na⁺/K⁺" />
      <FilDuGene points={[[178, 186], [232, 176], [262, 228], [210, 140], [158, 112]]} nom="SGLT2 : fabriqué ici, posé là-haut" etiquette={[230, 136]} />
      {/* le capillaire */}
      <Rendu nom="capillaire" x={0} y={384} w={440} h={76} /><Globules t={t} />
      <text x="12" y="424" stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={13.5} fontWeight={700} fill="#7A1E12">capillaire : le sang</text>
      <text x="12" y="444" stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={12.5} fill="#7A1E12">le glucose y retourne</text>
      {/* ce qui passe */}
      {[0, 0.33, 0.66].map((d) => <Passe key={'g' + d} a={[150, 40]} b={[120, 420]} t={t} decal={d} couleur={JAUNE} carre r={5.5} />)}
      {[0, 0.5].map((d) => <Passe key={'n' + d} a={[160, 40]} b={[158, 200]} t={t} vitesse={0.5} decal={d} couleur="#9FC2E0" r={4} />)}
      {[0, 0.5].map((d) => <Passe key={'p' + d} a={[300, 330]} b={[300, 420]} t={t} vitesse={0.5} decal={d} couleur="#9FC2E0" r={4} />)}
      {[0, 0.4, 0.8].map((d) => <Passe key={'e' + d} a={[320, 40]} b={[340, 420]} t={t} vitesse={0.25} decal={d} couleur="#CFE3F3" r={4} />)}
      <g fontSize={11.5} fill={INK}>
        <rect x="330" y="372" width="10" height="10" transform="rotate(45 335 377)" fill={JAUNE} stroke={INK} strokeWidth={0.6} /><text x="346" y="382">glucose</text>
        <circle cx="335" cy="394" r="4" fill="#9FC2E0" stroke={INK} strokeWidth={0.6} /><text x="346" y="398">Na⁺</text>
      </g>
    </svg>
  )
}

export function Enterocyte({ t, option }: { t: number; option: number }) {
  const graisses = option === 2, aa = option === 1
  const nomApical = aa ? 'PEPT1' : 'SGLT1'
  return (
    <svg viewBox="0 0 440 460" className="h-full w-full" role="img" aria-label={`Un entérocyte : côté intestin, la bordure en brosse et ${graisses ? 'les graisses qui entrent' : aa ? 'les transporteurs des acides aminés et des petits peptides' : 'SGLT1'} ; dans la cellule, le noyau, le réticulum et le Golgi ; côté sang, ${graisses ? 'les chylomicrons vers le chylifère' : 'la sortie vers le capillaire'}.`}>
      <defs><marker id="flecheFil" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill={VIOLET} /></marker></defs>
      <rect x="0" y="0" width="440" height="68" fill="#F4ECD9" />
      <text x="12" y="26" fontSize={13.5} fontWeight={700} fill="#7A5A00">lumière de l’intestin</text>
      <text x="12" y="46" fontSize={12.5} fill="#7A5A00">{graisses ? 'graisses en micelles, avec la bile' : aa ? 'acides aminés et petits peptides' : 'glucose, galactose'}</text>
      <Rendu nom="enterocyte" x={0} y={60} w={440} h={300} />
      <text x="430" y="60" fontSize={12} textAnchor="end" fill={INK}>bordure en brosse ↓</text>
      <text x="112" y="207" stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={13} textAnchor="middle" fill="#4F3F7A">noyau</text>
      <text x="140" y="316" stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={11.5} textAnchor="middle" fill="#4F3F7A">{graisses ? 'gènes des apolipoprotéines' : `le gène ${aa ? 'de PEPT1' : 'de SGLT1'}`}</text>
      <text x="312" y="184" stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={12} fill="#4F3F7A">réticulum</text>
      <text x="324" y="240" fontSize={12} fill="#2C4A7A">Golgi</text>
      {!graisses && <Transporteur x={150} y={98} couleur={aa ? '#8CB86E' : ORANGE} nom={nomApical} gauche />}
      {!graisses && <Transporteur x={120} y={346} couleur={JAUNE} nom={aa ? 'transporteurs' : 'GLUT2'} gauche />}
      {!graisses && <FilDuGene points={[[150, 228], [220, 168], [256, 232], [200, 140], [160, 112]]} nom={`${nomApical} : fabriqué ici, posé là-haut`} etiquette={[240, 132]} />}
      {graisses && (
        <>
          {/* les acides gras entrent, sont refaits en graisses dans le réticulum et emballés en chylomicrons */}
          {[0, 0.33, 0.66].map((d) => <Passe key={'f' + d} a={[200, 40]} b={[250, 168]} t={t} decal={d} couleur="#E8D9A8" r={4} />)}
          {[0, 0.5].map((d) => <Passe key={'c' + d} a={[270, 236]} b={[230, 420]} t={t} vitesse={0.28} decal={d} couleur="#F3E7C2" r={9} />)}
          <text x="250" y="376" stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={12.5} fontWeight={600} fill="#7A5A00">chylomicrons</text>
        </>
      )}
      <Rendu nom={graisses ? 'chylifere' : 'capillaire'} x={0} y={384} w={440} h={76} />{!graisses && <Globules t={t} />}
      <text x="12" y="424" stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={13.5} fontWeight={700} fill={graisses ? '#7A5A00' : '#7A1E12'}>{graisses ? 'chylifère : la lymphe' : 'capillaire : le sang'}</text>
      <text x="12" y="444" stroke="#FBF3EE" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" fontSize={12.5} fill={graisses ? '#7A5A00' : '#7A1E12'}>{graisses ? 'trop gros pour le capillaire' : 'puis la veine porte, vers le foie'}</text>
      {!graisses && [0, 0.33, 0.66].map((d) => <Passe key={'g' + d} a={[150, 40]} b={[120, 420]} t={t} decal={d} couleur={aa ? '#8CB86E' : JAUNE} carre={!aa} r={5.5} />)}
      {!graisses && !aa && [0, 0.5].map((d) => <Passe key={'n' + d} a={[160, 40]} b={[158, 200]} t={t} vitesse={0.5} decal={d} couleur="#9FC2E0" r={4} />)}
    </svg>
  )
}

/**
 * Les cellules qui font avancer le contenu, en trois rangs : le muscle lisse
 * (contracté derrière le bol, relâché devant, couplé par des jonctions
 * communicantes) ; les cellules interstitielles de Cajal, qui donnent le rythme
 * (ondes lentes) ; les neurones du plexus, qui décident : acétylcholine
 * derrière (contracte), NO et VIP devant (relâche) — Costa et al. 2021,
 * doi:10.1016/j.autneu.2021.102854 ; Huizinga & Lammers 2009.
 */
export function CellulesTransit({ t, etape }: { t: number; etape: number }) {
  const f = (t * 0.32) % 1
  const xb = 30 + f * 300 // le bol, dans la lumière
  const brasse = etape === 2
  const serre = (x: number) => brasse ? 0.5 + 0.5 * Math.sin(t * 2.85 + x / 40) : Math.exp(-((x - (xb - 50)) ** 2) / 1800)
  const relache = (x: number) => !brasse && x > xb - 8 && x < xb + 110
  const rangs = [{ y: 124, xs: [44, 112, 180, 248, 316] }, { y: 160, xs: [78, 146, 214, 282] }]
  const onde = (x: number) => 0.5 + 0.5 * Math.sin(t * 3.4 - x / 45)
  const fort = (k: number) => (k === 1 && etape <= 3) || (k === 2 && etape === 4) || (k === 3 && (etape <= 1 || etape === 4))
  const Titre = ({ y, n, texte, k }: { y: number; n: string; texte: string; k: number }) => (
    <g>
      <circle cx={14} cy={y - 6} r={12} fill={fort(k) ? ORANGE : '#E8E2DA'} />
      <text x={14} y={y} fontSize={15} fontWeight={700} textAnchor="middle" fill={fort(k) ? '#FBFAF7' : INK}>{n}</text>
      <text x={34} y={y} fontSize={17} fontWeight={700} fill={INK}>{texte}</text>
    </g>
  )
  // les ondes lentes : une sinusoïde, avec des pics quand elle franchit le seuil
  const trace = Array.from({ length: 71 }, (_, i) => {
    const x = 26 + i * 4.4, ph = t * 3.4 - i * 0.16
    const v = Math.sin(ph), pic = v > 0.86 ? (Math.sin(ph * 9) > 0 ? -9 : 0) : 0
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${(346 - v * 11 + pic).toFixed(1)}`
  }).join(' ')
  return (
    <svg viewBox="0 0 360 580" className="h-full w-full" role="img" aria-label="Les cellules qui font avancer le contenu : cellules musculaires lisses contractées derrière le bol et relâchées devant ; cellules de Cajal qui donnent le rythme ; neurones qui contractent derrière et relâchent devant.">
      <defs>
        <marker id="flT" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill={ORANGE} /></marker>
        <marker id="flB" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill={BLEU} /></marker>
      </defs>
      {/* la lumière et le bol */}
      <rect x="0" y="0" width="360" height="70" rx="10" fill="#F6EBD3" />
      <text x="10" y="22" fontSize={14} fontWeight={700} fill="#7A5A00">dans le tube</text>
      <path d="M240 18 H350" stroke={ORANGE} strokeWidth={2} markerEnd="url(#flT)" /><text x="240" y="12" fontSize={13} fill="#B8431F">sens du transit</text>
      {brasse
        ? [0, 1, 2, 3].map((k) => <Rendu key={k} nom="bol" x={26 + k * 86 + 9 * Math.sin(t * 3 + k)} y={33} w={48} h={26} />)
        : <Rendu nom="bol" x={xb - 38} y={26} w={76} h={40} />}

      {/* les ordres des neurones remontent vers le muscle, sous le reste */}
      <path d="M68 514 C40 514 20 470 20 176" fill="none" stroke={ORANGE} strokeWidth={2} opacity={0.75} markerEnd="url(#flT)" />
      <path d="M292 514 C320 514 344 470 344 176" fill="none" stroke={BLEU} strokeWidth={2} opacity={0.75} markerEnd="url(#flB)" />
      {/* ① le muscle lisse */}
      <Titre y={100} n="1" texte="Le muscle lisse" k={1} />
      {rangs.map((r) => r.xs.map((x, j) => {
        const s = serre(x), rel = relache(x)
        const L = 80 - 20 * s, W = 9 + 7 * s
        const suiv = r.xs[j + 1]
        return (
          <g key={`${r.y}-${x}`}>
            {suiv !== undefined && <g stroke="#4E7A38" strokeWidth={2}><line x1={x + L / 2 - 3} y1={r.y - 3} x2={suiv - (80 - 20 * serre(suiv)) / 2 + 3} y2={r.y - 3} /><line x1={x + L / 2 - 3} y1={r.y + 3} x2={suiv - (80 - 20 * serre(suiv)) / 2 + 3} y2={r.y + 3} /></g>}
            {['fuseau_repos', rel ? 'fuseau_relache' : '', s > 0.05 ? 'fuseau_contracte' : ''].map((n, k) => n && <Rendu key={n} nom={n} etire x={x - L * 0.53} y={r.y - W} w={L * 1.06} h={W * 2} o={k === 2 ? Math.min(1, s * 1.6) : 1} />)}
            {s > 0.45 && [-1, 1].map((d) => <circle key={d} cx={x + d * 15} cy={r.y - 2} r={2.4} fill="#FBE7A1" />)}
          </g>
        )
      }))}
      <g fontSize={14}>
        <text x="34" y="200" fill="#B83A26" fontWeight={700}>■ contracté</text>
        <text x="138" y="200" fill="#3E6A9A" fontWeight={700}>■ relâché</text>
        <text x="226" y="200" fill="#4E7A38" fontWeight={700}>═ jonctions</text>
        <text x="34" y="220" fill={INK}>le Ca²⁺ entre, la cellule raccourcit ;</text>
        <text x="34" y="238" fill={INK}>les jonctions passent le signal à la voisine</text>
      </g>

      {/* ② les cellules de Cajal */}
      <Titre y={276} n="2" texte="Cajal : le métronome" k={2} />
      {[60, 140, 220, 300].map((x, i) => {
        const o = onde(x)
        return (
          <g key={i}>
            {i < 3 && <path d={`M${x} 304 C${x + 25} 292 ${x + 55} 316 ${x + 80} 304`} fill="none" stroke="#4E9A4E" strokeWidth={2.2} opacity={0.7} />}
            <circle cx={x} cy={304} r={14 + 4 * o} fill="#4E9A4E" opacity={0.18 + 0.25 * o} />
            <Rendu nom="cajal" x={x - 26 - 2 * o} y={304 - 21.6 - 1.7 * o} w={52 + 4 * o} h={43.3 + 3.4 * o} />
          </g>
        )
      })}
      <rect x="20" y="326" width="324" height="38" rx="6" fill="#F3F7EE" stroke="#C8DABB" />
      <line x1="22" y1="336" x2="342" y2="336" stroke="#B8431F" strokeDasharray="3 3" strokeWidth={1} />
      <path d={trace} fill="none" stroke="#2F6B3A" strokeWidth={1.8} />
      <text x="34" y="384" fontSize={14} fill={INK}>ondes lentes, ≈ 11 par minute en haut du grêle ;</text>
      <text x="34" y="402" fontSize={14} fill={INK}>au-dessus du seuil (pointillés) : contraction</text>

      {/* ③ les neurones */}
      <Titre y={440} n="3" texte="Les neurones décident" k={3} />
      <Rendu nom="neurone_violet" x={154} y={441} w={50} h={42} />
      <text x="208" y="458" fontSize={14} fill="#4F3F7A">sensoriel :</text>
      <text x="208" y="475" fontSize={14} fill="#4F3F7A">il sent le bol</text>
      <path d="M176 473 L92 508 M184 473 L268 508" stroke="#9C82C9" strokeWidth={1.4} />
      <Rendu nom="neurone_jaune" x={52} y={491} w={56} h={46} />
      <text x="34" y="552" fontSize={15} fontWeight={700} fill="#B8431F">derrière : ACh</text>
      <text x="34" y="570" fontSize={14} fill={INK}>contracte</text>
      <Rendu nom="neurone_bleu" x={252} y={491} w={56} h={46} />
      <text x="330" y="552" fontSize={15} fontWeight={700} textAnchor="end" fill="#2C4A7A">devant : NO, VIP</text>
      <text x="330" y="570" fontSize={14} textAnchor="end" fill={INK}>relâche</text>
    </svg>
  )
}
