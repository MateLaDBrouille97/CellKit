import { CanvasTexture, Color, LinearFilter, RepeatWrapping, SRGBColorSpace, Vector2 } from 'three'

/**
 * Le petit outillage des scènes de paillasse.
 *
 * Trois idées, qui font l'essentiel de la différence entre un schéma et un
 * objet : rien n'a d'arête vive, rien n'est exactement droit, et tout porte
 * une inscription. Les étiquettes et les graduations sont dessinées ici au
 * canvas — pas de police à charger, et on obtient le trait un peu sale du
 * feutre sur le plastique.
 */

/* ------------------------------------------------------------------ matières */

/** Verre de laboratoire : mince, très clair, à peine teinté de vert sur la tranche. */
export const VERRE = {
  color: '#EAF0EE', roughness: 0.04, metalness: 0,
  transmission: 0.96, thickness: 0.12, ior: 1.52, transparent: true, opacity: 1,
}

/** Polypropylène des cônes et des tubes : translucide laiteux, légèrement verni. */
export const PP = {
  color: '#E6E8E2', roughness: 0.28, metalness: 0,
  transmission: 0.86, thickness: 0.1, ior: 1.49, clearcoat: 0.4, clearcoatRoughness: 0.35,
}

/** Plastique opaque des boîtiers : ABS mat, un rien satiné. */
export const ABS = { color: '#E8E5DC', roughness: 0.46, metalness: 0.02, clearcoat: 0.25, clearcoatRoughness: 0.6 }

/** Inox brossé : les stries vont dans un sens, la lumière s'y étire. */
export const INOX = { color: '#B6BBBB', roughness: 0.3, metalness: 0.95, anisotropy: 0.7 }

/** Acier de coupe : poli miroir, c'est ce qui rend une lame crédible. */
export const LAME_ACIER = { color: '#DADEDE', roughness: 0.06, metalness: 1 }

/** Élastomère des pistons et des joints. */
export const CAOUTCHOUC = { color: '#39474B', roughness: 0.72, metalness: 0 }

/** Nitrile des gants : mat, un peu poudré, jamais brillant. */
export const NITRILE = { color: '#6E8FC9', roughness: 0.68, metalness: 0, clearcoat: 0.12 }

/**
 * Un liquide : coloré, transmissif, et dont la couleur se charge avec
 * l'épaisseur. Rempli à part avec un ménisque (voir `meniscus`).
 */
export function liquide(hex: string, trouble = 0) {
  return {
    color: hex, roughness: 0.05, metalness: 0,
    transmission: Math.max(0.1, 0.88 - trouble * 0.6),
    thickness: 0.6, ior: 1.33, attenuationColor: hex, attenuationDistance: 1.2,
  }
}

/* -------------------------------------------------------------------- formes */

/**
 * Le profil d'une colonne de liquide dans un contenant cylindrique, avec son
 * ménisque concave : c'est ce creux au bord qui dit « liquide » plutôt que
 * « cylindre peint ».
 */
export function meniscus(r: number, h: number, creux = 0.1): Vector2[] {
  const pts: Vector2[] = [new Vector2(0.0001, 0), new Vector2(r, 0), new Vector2(r, h)]
  for (let i = 1; i <= 8; i++) {
    const t = i / 8
    pts.push(new Vector2(r * (1 - t), h - creux * r * (1 - Math.cos(t * Math.PI)) * 0.5))
  }
  return pts
}

/**
 * Le profil d'un microtube conique de 1,5 mL : épaule, corps tronconique,
 * pointe arrondie. Les cotes suivent le vrai tube (≈ 10 mm de diamètre,
 * 39 mm de haut), à l'échelle de la scène.
 */
export function profilTube(k = 1): Vector2[] {
  const pts: Vector2[] = []
  const bas: [number, number][] = [[0.001, 0], [0.032, 0.015], [0.058, 0.05], [0.08, 0.14], [0.097, 0.3]]
  for (const [x, y] of bas) pts.push(new Vector2(x * k, y * k))
  pts.push(new Vector2(0.112 * k, 0.58 * k))
  pts.push(new Vector2(0.117 * k, 0.86 * k))
  pts.push(new Vector2(0.128 * k, 0.92 * k)) // la collerette, sous le bouchon
  pts.push(new Vector2(0.124 * k, 0.99 * k))
  return pts
}

/** Le profil d'un cône de pipette : fin, légèrement galbé vers la pointe. */
export function profilCone(k = 1): Vector2[] {
  const pts: Vector2[] = []
  for (let i = 0; i <= 12; i++) {
    const t = i / 12
    const y = t * 0.78 * k
    // galbe : le cône n'est pas une droite, il s'évase un peu plus haut
    const r = (0.012 + Math.pow(t, 1.25) * 0.105) * k
    pts.push(new Vector2(r, y))
  }
  return pts
}

/* ---------------------------------------------------------------- inscriptions */

const caches = new Map<string, CanvasTexture>()

function texture(cle: string, w: number, h: number, dessin: (c: CanvasRenderingContext2D) => void) {
  const vieux = caches.get(cle)
  if (vieux) return vieux
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  const ctx = cv.getContext('2d')!
  dessin(ctx)
  const tx = new CanvasTexture(cv)
  tx.colorSpace = SRGBColorSpace
  tx.minFilter = LinearFilter
  tx.anisotropy = 4
  caches.set(cle, tx)
  return tx
}

/** Le dépoli d'une lame, avec ce qu'on y écrit au crayon. */
export function etiquetteLame(texte: string) {
  return texture('lame:' + texte, 256, 128, (c) => {
    c.fillStyle = '#F0ECE1'; c.fillRect(0, 0, 256, 128)
    // le grain du dépoli
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`
      c.fillRect(Math.random() * 256, Math.random() * 128, 1.4, 1.4)
    }
    c.translate(128, 70); c.rotate(-0.045)
    c.fillStyle = '#3B3A36'
    c.font = '600 40px ui-sans-serif, system-ui, sans-serif'
    c.textAlign = 'center'
    c.fillText(texte, 0, 0)
  })
}

/** Le corps d'une micropipette : la marque, le calibre, les repères. */
export function etiquettePipette(calibre: string) {
  return texture('pip:' + calibre, 128, 192, (c) => {
    c.clearRect(0, 0, 128, 192)
    c.fillStyle = '#E8ECEA'
    c.font = '700 40px ui-sans-serif, system-ui, sans-serif'
    c.textAlign = 'center'
    c.fillText(calibre, 64, 52)
    c.fillStyle = 'rgba(232,236,234,0.6)'
    c.font = '500 20px ui-monospace, monospace'
    c.fillText('µL', 64, 80)
  })
}

/** La fenêtre de volume : les trois chiffres de la molette. */
export function fenetreVolume(valeur: number) {
  const txt = String(Math.round(valeur)).padStart(3, '0')
  return texture('vol:' + txt, 128, 128, (c) => {
    c.fillStyle = '#EFEFE9'; c.fillRect(0, 0, 128, 128)
    c.fillStyle = '#1C1F20'
    c.font = '700 54px ui-monospace, monospace'
    c.textAlign = 'center'
    for (let i = 0; i < 3; i++) {
      // les chiffres sont empilés verticalement, comme sur la molette
      c.fillText(txt[i], 64, 34 + i * 44)
    }
    c.strokeStyle = 'rgba(0,0,0,0.3)'
    c.lineWidth = 2
    for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(0, i * 44 - 10); c.lineTo(128, i * 44 - 10); c.stroke() }
  })
}

/** Les graduations d'un microtube, et le trait de feutre qu'on y porte. */
export function graduationsTube(marque?: string) {
  return texture('tube:' + (marque ?? ''), 256, 256, (c) => {
    c.clearRect(0, 0, 256, 256)
    c.strokeStyle = 'rgba(40,44,44,0.55)'
    c.lineWidth = 3
    const niveaux = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5]
    niveaux.forEach((v, i) => {
      const y = 230 - v * 130
      c.beginPath(); c.moveTo(150, y); c.lineTo(i % 2 ? 182 : 200, y); c.stroke()
    })
    if (marque) {
      c.save(); c.translate(128, 72); c.rotate(-0.1)
      c.fillStyle = '#20306E'
      c.font = '600 22px ui-sans-serif, system-ui, sans-serif'
      c.textAlign = 'center'
      c.fillText(marque, 0, 0)
      c.restore()
    }
  })
}

/** Le stratifié de la paillasse : gris pierre, moucheté, usé par endroits. */
export function paillasseTexture() {
  return texture('paillasse', 512, 512, (c) => {
    c.fillStyle = '#4A5250'; c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 26000; i++) {
      const g = Math.random()
      c.fillStyle = `rgba(${g > 0.86 ? '226,226,218' : g > 0.5 ? '96,104,102' : '46,52,51'},${0.12 + Math.random() * 0.35})`
      c.fillRect(Math.random() * 512, Math.random() * 512, 2.1, 2.1)
    }
    // quelques éraflures, dans un sens
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = `rgba(210,214,208,${0.03 + Math.random() * 0.05})`
      c.lineWidth = 0.6 + Math.random()
      const x = Math.random() * 512, y = Math.random() * 512, l = 20 + Math.random() * 130
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + (Math.random() - 0.5) * 7); c.stroke()
    }
  })
}

/** Le voile d'une gélose coulée : jamais parfaitement uniforme. */
export function geloseTexture() {
  const t = texture('gelose', 512, 512, (c) => {
    c.fillStyle = '#E2D7A6'; c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 160; i++) {
      const r = 20 + Math.random() * 120
      const g = c.createRadialGradient(Math.random() * 512, Math.random() * 512, 0, 256, 256, r)
      g.addColorStop(0, `rgba(${Math.random() > 0.5 ? '236,228,186' : '206,194,146'},0.06)`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = g; c.fillRect(0, 0, 512, 512)
    }
  })
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/* --------------------------------------------------------------- irrégularité */

/**
 * Un petit désordre reproductible : deux tubes voisins n'ont jamais la même
 * inclinaison, et c'est ce qui empêche une rangée d'objets de ressembler à un
 * tableau. La graine garantit qu'il ne bouge pas d'une image à l'autre.
 */
export function desordre(graine: number) {
  const r = (n: number) => {
    const x = Math.sin(graine * 127.1 + n * 311.7) * 43758.5453
    return x - Math.floor(x)
  }
  return {
    inclinaison: [(r(1) - 0.5) * 0.09, r(2) * Math.PI * 2, (r(3) - 0.5) * 0.09] as [number, number, number],
    decalage: [(r(4) - 0.5) * 0.06, 0, (r(5) - 0.5) * 0.06] as [number, number, number],
    echelle: 0.97 + r(6) * 0.06,
    /** De quoi varier légèrement une teinte d'un objet à l'autre. */
    teinte(hex: string, force = 0.05) {
      const c = new Color(hex)
      c.offsetHSL((r(7) - 0.5) * force * 0.4, (r(8) - 0.5) * force, (r(9) - 0.5) * force)
      return '#' + c.getHexString()
    },
  }
}
