import { useRef, useState, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Group } from 'three'
import { suite, tremble, type Cle } from './Banc'
import { COTES, MicroPipette } from './PipetteReelle'
import { MainPosee, MainQuiTient } from './RiggedHand'
import { MultiPipette } from './Materiel2'

/**
 * La boîte à outils des gestes : poser un groupe d'après la chronologie,
 * tenir une pipette, laisser l'autre main au repos, générer un pipetage.
 */

export type Etat = MutableRefObject<Record<string, number>>

/**
 * Place un groupe d'après les voies `p.x, p.y, p.z, p.rx, p.ry, p.rz` de la
 * chronologie, avec le tremblement de la main qui le tient (sauf `fixe`).
 */
export function usePlace(etat: Etat, p: string, opts: { graine?: number; fixe?: boolean } = {}) {
  const g = useRef<Group>(null)
  useFrame(() => {
    const e = etat.current
    if (!g.current || e[p + 'x'] === undefined) return
    const appui = e[p + 'y'] < 0.5 ? 0.45 : 1
    const [tx, ty, tz] = opts.fixe ? [0, 0, 0] : tremble(e.temps ?? 0, opts.graine ?? 0, appui)
    g.current.position.set(e[p + 'x'] + tx, e[p + 'y'] + ty, e[p + 'z'] + tz)
    g.current.rotation.set(e[p + 'rx'] ?? 0, e[p + 'ry'] ?? 0, e[p + 'rz'] ?? 0)
  })
  return g
}

/** Une voie de la chronologie, lue à chaque image dans une référence. */
export function useVoie(etat: Etat, nom: string, defaut = 0) {
  const r = useRef(defaut)
  useFrame(() => { r.current = etat.current[nom] ?? defaut })
  return r
}

/**
 * La micropipette tenue dans la main droite. Voies : `pip.x…` pour la
 * position (pointe du cône), `pip.rz` pour l'inclinaison, `piston`,
 * `colonne`.
 */
export function PipetteTenue({ etat, volume = 18, multi = false }: { etat: Etat; volume?: number; multi?: boolean }) {
  const g = usePlace(etat, 'pip.', { graine: 0.7 })
  const piston = useVoie(etat, 'piston')
  const colonne = useVoie(etat, 'colonne')
  if (multi) {
    return (
      <group ref={g}>
        <MultiPipette piston={piston} colonne={colonne} />
        <group position={[0.315, 0, 0]}>
          <MainQuiTient cote="droite" hauteur={1.5} rayon={0.15} bras={[0.75, -0.25, 0.9]}
            pouce={() => [0, 2.19 - piston.current + 0.005, 0.006]} />
        </group>
      </group>
    )
  }
  return (
    <group ref={g}>
      <MicroPipette piston={piston} colonne={colonne} volume={volume} />
      <MainQuiTient cote="droite" hauteur={1.86} rayon={0.156} bras={[0.75, -0.25, 0.9]}
        pouce={() => [0, 2.52 - piston.current + 0.005, 0.006]} />
    </group>
  )
}

/** La main qui ne travaille pas : posée à plat, détendue, à côté du geste. */
export function MainRepos({ position, cap = -0.35 }: { position: [number, number, number]; cap?: number }) {
  return <MainPosee cote="gauche" position={position} cap={cap} />
}

/* ------------------------------------------------------------- pipetage */

export interface Point { x: number; z: number }

/**
 * Un prélèvement complet, aux durées d'un opérateur : premier cran hors du
 * liquide, plongée de 2–3 mm, relâchement en 1,5 s, une seconde d'attente,
 * sortie verticale, distribution contre la paroi (ou au contact d'une
 * surface), second cran, sortie avant de relâcher.
 *
 * `surface` : hauteur du liquide à prélever ; `bord` : hauteur à franchir ;
 * `depot` : hauteur de la pointe à la distribution ; `paroi` : décalage vers
 * la paroi (0 pour un dépôt sur une surface plane ou dans un puits).
 */
export function gestePipette(opts: {
  source: Point; surface: number; bordSource: number
  cible: Point; depot: number; bordCible: number; paroi?: number; incl?: number
  repos?: { x: number; y: number; z: number }
}): Cle[] {
  const [c1, c2] = COTES.course
  const repos = opts.repos ?? { x: 0.62, y: 0.95, z: 0.18 }
  const s = opts.source, c = opts.cible
  const paroi = opts.paroi ?? 0
  const incl = opts.incl ?? (paroi ? -0.22 : 0)
  const P = (x: number, y: number, z: number, rz = 0) => ({ 'pip.x': x, 'pip.y': y, 'pip.z': z, 'pip.rz': rz })
  return suite({ ...P(repos.x, repos.y, repos.z, 0.06), 'pip.rx': 0.04, piston: 0, colonne: 0, goutte: 0 }, [
    [0.8, {}],
    [1.45, { piston: c1 }],
    [2.5, P(s.x, opts.bordSource + 0.3, s.z)],
    [3.2, P(s.x, opts.surface - 0.028, s.z)],
    [4.7, { ...P(s.x, opts.surface - 0.03, s.z), piston: 0, colonne: 1 }],
    [5.7, {}],
    [6.4, P(s.x, opts.bordSource + 0.3, s.z)],
    [7.6, P(c.x, opts.bordCible + 0.3, c.z, incl)],
    [8.3, P(c.x + paroi, opts.depot, c.z, incl)],
    [9.1, { piston: c1, colonne: 0.08, goutte: 0.92 }],
    [9.6, { piston: c2, colonne: 0, goutte: 1 }],
    [10.4, P(c.x + paroi * 0.7, opts.bordCible + 0.3, c.z, incl * 0.55)],
    [11.0, { ...P(c.x + paroi * 1.4, opts.bordCible + 0.3, c.z, incl * 0.2), piston: 0 }],
    [12.2, P(repos.x, repos.y, repos.z, 0.06)],
    [13.2, {}],
  ])
}

/**
 * La conservation du volume : quand la pointe a aspiré, le tube source a
 * perdu ce volume ; quand elle a déposé, la cible l'a reçu. Lu sur les canaux
 * du geste (colonne : liquide dans le cône ; goutte : dépôt fait).
 */
export function useTransfert(etat: MutableRefObject<Record<string, number>>) {
  const [s, setS] = useState({ pris: false, depose: false })
  useFrame(() => {
    const e = etat.current
    const pris = (e.colonne ?? 0) > 0.5 || (e.goutte ?? 0) > 0.5
    const depose = (e.goutte ?? 0) > 0.95
    if (pris !== s.pris || depose !== s.depose) setS({ pris, depose })
  })
  return s
}
