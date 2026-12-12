import { RoundedBox } from '@react-three/drei'
import { DoubleSide } from 'three'
import { Hand } from './Hand'
import { doux, freine, part, useBeat, va_vient } from './useBeat'
import {
  AnseOutil, BecFlamme, BoiteGelose, Boitier, LameVerre, Paillasse,
  PipetteOutil, Portoir, Rasoir, TigeDansMoelle, Tube, VerreMontre,
} from './Props'
import { INOX, VERRE, liquide } from './kit'

/**
 * Les gestes, joués en boucle.
 *
 * Chaque scène suit la même logique : une horloge donne l'avancement du geste,
 * et tout le reste — la position de la main, le niveau dans le cône, la
 * couleur de la coupe — en découle. Rien n'est scripté image par image ; on
 * décrit ce que le geste fait, et l'animation en sort.
 */

/* ----------------------------------------------------- la coupe à main levée */

export function SceneRasoir() {
  const { t } = useBeat(6.5, 1.6)

  // le geste : la lame descend, traverse d'un trait tiré, et la coupe tombe
  const approche = doux(part(t, 0, 0.22))
  const trait = doux(part(t, 0.24, 0.62))
  const retour = doux(part(t, 0.66, 0.84))
  const chute = freine(part(t, 0.6, 0.95))

  const x = 0.8 - trait * 1.7
  const y = 1.25 - approche * 1.0 + retour * 1.0

  return (
    <group>
      <Paillasse r={2.2} />
      {/* la moelle de sureau, tenue debout entre les doigts, tige au centre */}
      <group position={[0, 0.22, 0]}>
        <TigeDansMoelle entaille={trait} />
      </group>
      {/* la main qui tient : elle vient de la gauche et enveloppe la moelle */}
      <Hand prise="poing" taille={1.0} gauche serre={0.8}
        position={[-1.25, 0.46, -0.1]} rotation={[0.25, Math.PI / 2, 0]} />

      {/* la lame : pincée entre pouce et index, inclinée, tirée vers soi */}
      <group position={[x, y, 0.1]} rotation={[0, trait * 0.1, -0.14 - approche * 0.05]}>
        <Rasoir />
        <Hand prise="crayon" taille={1.0} serre={0.35 + approche * 0.2}
          position={[0.34, 0.3, -0.78]} rotation={[-0.55, 0.12, 0]} />
      </group>

      {/* la coupe qui vient d'être détachée, et qui glisse dans le verre de montre */}
      {chute > 0 && chute < 1 && (
        <mesh position={[-0.75 - chute * 1.1, 0.26 - chute * 0.24, 0.2 + chute * 0.6]}
          rotation={[chute * 2.4, chute * 1.1, 0.3]}>
          <cylinderGeometry args={[0.19, 0.19, 0.008, 26]} />
          <meshPhysicalMaterial color="#DCE4C8" transmission={0.55} thickness={0.02}
            roughness={0.3} side={DoubleSide} />
        </mesh>
      )}

      <group position={[-1.9, 0.02, 0.9]} scale={0.46}>
        <VerreMontre couleur="#D6E6E4" niveau={0.72} />
      </group>
    </group>
  )
}

/* ---------------------------------------------------- les bains de coloration */

const BAINS: Record<string, { couleur: string; prend: string; nom: string }[]> = {
  // vider les cellules, puis rincer
  vider: [
    { couleur: '#E8F0E8', prend: '#E8E4D2', nom: 'oxydant' },
    { couleur: '#D8E8EA', prend: '#EDEAD8', nom: 'rinçage' },
  ],
  // le colorant de la lignine d'abord, court, puis celui de la cellulose
  carmin: [
    { couleur: '#2F7A52', prend: '#4E8A62', nom: 'lignine' },
    { couleur: '#D8E8EA', prend: '#6E9A72', nom: 'rinçage' },
    { couleur: '#C2316B', prend: '#B45A84', nom: 'cellulose' },
  ],
  // le Gram : violet, fixateur, décoloration, recoloration
  gram: [
    { couleur: '#4B3C9E', prend: '#5E4BA8', nom: 'violet' },
    { couleur: '#8A6B18', prend: '#4A3C8E', nom: 'mordant' },
    { couleur: '#EDF0EC', prend: '#6E5AA8', nom: 'décoloration' },
    { couleur: '#C8324E', prend: '#7A4A96', nom: 'recoloration' },
  ],
  he: [
    { couleur: '#54307F', prend: '#7A58A0', nom: 'noyaux' },
    { couleur: '#D8E8EA', prend: '#9A74AE', nom: 'rinçage' },
    { couleur: '#D8566E', prend: '#C07C96', nom: 'cytoplasme' },
  ],
  acide: [{ couleur: '#EDF0E6', prend: '#E2DCC6', nom: 'acide' }],
}

export function SceneBains({ seq = 'carmin' }: { seq?: string }) {
  const { t, temps } = useBeat(3.4, 0.5)

  const bains = BAINS[seq] ?? BAINS.carmin
  // le cycle complet passe la coupe d'un bain au suivant, sans fin
  const total = bains.length
  const index = Math.floor(temps / 3.9) % total
  const suivant = (index + 1) % total

  const sort = doux(part(t, 0.1, 0.35))
  const vole = doux(part(t, 0.3, 0.7))
  const plonge = doux(part(t, 0.65, 0.92))

  const px = (i: number) => (i - (total - 1) / 2) * 1.9
  const x = px(index) + (px(suivant) - px(index)) * vole
  const y = 0.3 + sort * 0.85 - plonge * 0.78
  // la coupe se charge de la couleur du bain où elle vient de séjourner
  const teinte = bains[index].prend

  return (
    <group>
      <Paillasse r={total * 1.05 + 0.9} />
      {bains.map((b, i) => (
        <group key={b.nom} position={[px(i), 0.02, 0]} scale={0.78}>
          <VerreMontre couleur={b.couleur} niveau={0.78} />
        </group>
      ))}

      {/* la coupe, transportée à la pince d'un bain au suivant */}
      <group position={[x, y, 0]} rotation={[0.3 - plonge * 0.25, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[0.3, 0.3, 0.012, 26]} />
          <meshPhysicalMaterial {...liquide(teinte, 0.45)} side={DoubleSide} />
        </mesh>
        {/* la pince fine qui la tient par le bord */}
        <mesh position={[0, 0.16, -0.5]} rotation={[0.55, 0, 0]}>
          <boxGeometry args={[0.07, 0.03, 1.1]} />
          <meshStandardMaterial {...INOX} />
        </mesh>
        <mesh position={[0, 0.1, -0.5]} rotation={[0.62, 0, 0]}>
          <boxGeometry args={[0.07, 0.03, 1.1]} />
          <meshStandardMaterial {...INOX} />
        </mesh>
        <Hand prise="crayon" taille={1} position={[0.1, 0.62, -1.5]} rotation={[-0.75, 0.2, -0.3]} serre={0.5} />
      </group>
    </group>
  )
}

/* -------------------------------------------------------- l'isolement en stries */

export function SceneStries() {
  const { t, temps } = useBeat(9, 2)
  // quatre secteurs : flamber, refroidir, tracer — puis le suivant
  const parSecteur = 0.25
  const secteur = Math.min(3, Math.floor(t / parSecteur))
  const u = (t - secteur * parSecteur) / parSecteur
  const flambe = va_vient(u, 0, 0.26)
  const trace = doux(part(u, 0.42, 0.95))
  const stries = secteur + trace

  // la position de l'anse sur la gélose, le long du secteur en cours
  const a0 = (secteur * Math.PI) / 2 + 0.35
  const a = a0 + trace * 1.2
  const r = 0.45 + trace * 0.95
  const surFlamme = flambe > 0.05
  const ax = surFlamme ? 2.6 : Math.cos(a) * r
  const az = surFlamme ? -0.6 : Math.sin(a) * r
  const ay = surFlamme ? 1.72 : 0.27 + (1 - trace) * 0.02

  return (
    <group>
      <Paillasse r={2.6} />
      <BoiteGelose stries={stries} colonies={0.15} couvercle={0} />
      <group position={[2.6, 0.02, -0.6]}>
        <BecFlamme vigueur={1} t={temps} />
      </group>

      {/* l'anse : chauffée au rouge, puis ramenée sur la gélose.
          Le groupe est posé au point de contact ; l'outil part de là vers le
          haut et l'arrière, comme une main qui travaille au-dessus du plan. */}
      <group position={[ax, ay, az]} rotation={[surFlamme ? 0.55 : 1.15, -a + Math.PI / 2, 0]}>
        <group position={[0, 0, -0.92]}>
          <AnseOutil rougie={flambe} />
          <Hand prise="poing" taille={1} serre={0.85} position={[0, 0.16, -1.15]} />
        </group>
      </group>
    </group>
  )
}

/* ----------------------------------------------------------------- le frottis */

export function SceneFrottis() {
  const { t } = useBeat(7, 1.6)

  const goutte = doux(part(t, 0.05, 0.25))
  const etale = doux(part(t, 0.38, 0.72))
  const seche = part(t, 0.78, 1)

  return (
    <group>
      <Paillasse r={2.4} />
      <group position={[0, 0.06, 0]}>
        <LameVerre texte="B. subtilis" charge={goutte > 0.02 ? '#DEE6E2' : undefined}
          etale={etale} opacite={0.6 - seche * 0.3} />
      </group>

      {/* la couche étalée, qui s'allonge derrière la lame étaleuse */}
      {etale > 0.02 && (
        <mesh position={[0.25 + etale * 0.5, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[etale * 1.5, 0.78]} />
          <meshStandardMaterial color="#E6DFCC" roughness={0.88}
            transparent opacity={0.5 + seche * 0.25} />
        </mesh>
      )}

      {/* la lame étaleuse, inclinée à 30°, tirée d'un trait */}
      <group position={[-0.3 + etale * 1.6, 0.26, 0]} rotation={[0, 0, 0.55]}>
        <RoundedBox args={[0.9, 0.05, 1]} radius={0.02} smoothness={2}>
          <meshPhysicalMaterial {...VERRE} />
        </RoundedBox>
        <Hand prise="pince" taille={0.95} position={[0.1, 0.5, -1.3]} rotation={[-0.7, 0, -0.4]} serre={0.4} />
      </group>

      <group position={[-2, 0.02, 1.1]} scale={0.5}>
        <BoiteGelose stries={4} colonies={1} couvercle={1} />
      </group>
    </group>
  )
}

/* ----------------------------------------------------- la coloration sur lame */

export function SceneColorationLame({ seq = 'gram' }: { seq?: string }) {
  const { t } = useBeat(8, 1.8)
  const bains = BAINS[seq] ?? BAINS.gram

  const etape = Math.min(bains.length - 1, Math.floor(t * bains.length))
  const u = t * bains.length - etape
  const verse = va_vient(u, 0, 0.45)
  const pose = doux(part(u, 0.4, 0.8))

  // la couleur de la préparation à cet instant du protocole
  const teinte = bains[Math.max(0, etape - (pose > 0.5 ? 0 : 1))].prend

  return (
    <group>
      <Paillasse r={2.6} />
      {/* le support de coloration : deux barres au-dessus d'une cuvette */}
      <mesh position={[0, 0.16, 0]} receiveShadow>
        <boxGeometry args={[3.6, 0.3, 2.4]} />
        <meshStandardMaterial color="#4E5A5C" roughness={0.6} metalness={0.2} />
      </mesh>
      {[-0.55, 0.55].map((z) => (
        <mesh key={z} position={[0, 0.34, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 3.4, 14]} />
          <meshStandardMaterial {...INOX} />
        </mesh>
      ))}
      <group position={[0, 0.4, 0]} rotation={[0, 0, 0.04]}>
        <LameVerre texte="Gram" charge={teinte} etale={0.9} opacite={0.8} />
      </group>

      {/* le flacon qui verse, et le filet de colorant */}
      <group position={[0.4, 1.5 + (1 - verse) * 0.3, -0.9]} rotation={[0, 0, -verse * 1.1]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.32, 0.34, 1, 24]} />
          <meshPhysicalMaterial {...VERRE} color={bains[etape].couleur} transmission={0.5} thickness={0.4} />
        </mesh>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.14, 0.2, 0.3, 18]} />
          <meshStandardMaterial color={bains[etape].couleur} roughness={0.5} />
        </mesh>
        <Hand prise="poing" taille={0.95} position={[0, -0.1, -1.1]} rotation={[0.7, 0, 0]} serre={0.7} />
      </group>
      {verse > 0.25 && (
        <mesh position={[0.1, 0.9, -0.5]} rotation={[0.5, 0, 0.1]}>
          <cylinderGeometry args={[0.035, 0.05, 1.1, 10]} />
          <meshPhysicalMaterial {...liquide(bains[etape].couleur, 0.1)} />
        </mesh>
      )}
    </group>
  )
}

/* ------------------------------------------------------------ le pipetage (vu) */

/** L'état du geste en cours, quand c'est la personne qui pipette. */
export interface GesteEtat {
  manche: string; calibre?: string; reglage?: number; profondeur?: number
  coneNeuf?: boolean; bulle?: boolean
}

/**
 * La paillasse pendant que la personne pipette : la pipette suit ce qu'elle
 * règle et ce qu'elle fait. Rien n'est joué en boucle ici — c'est son geste.
 */
export function ScenePipetteGeste({ etat }: { etat: GesteEtat }) {
  const m = etat.manche
  const pose = m === 'calibre' || m === 'reglage' || m === 'cone'
  const dans = m === 'plonge' || m === 'piston'
  const vers = m === 'distribue'
  // la profondeur réglée, en millimètres, ramenée à l'échelle de la scène
  const enfoncement = dans ? Math.min(0.62, (etat.profondeur ?? 3) * 0.052) : 0
  const colonne = m === 'piston' || m === 'distribue' ? 0.8 : 0

  // la pipette se place au-dessus du tube concerné, et y descend
  const x = vers ? -0.28 : pose ? -1.7 : -0.84
  const y = pose ? 1.5 : vers ? 1.02 : 0.92 - enfoncement * 0.6

  return (
    <group>
      <Paillasse r={2.3} />
      <Portoir tubes={[0.55, 0.12, null, null]} marques={['éch.', 'mix']} ouverts={[1, 1]} />
      <group position={[x, y, 0.1]} rotation={[0, 0, pose ? 0.5 : 0.05]}>
        <PipetteOutil calibre={(etat.calibre as string) ?? 'P20'} volume={etat.reglage ?? 18}
          piston={m === 'piston' ? 1 : m === 'distribue' ? 1.4 : 0}
          colonne={colonne} couleur="#DDE8EE" bulle={etat.bulle ? 1 : 0}
          cone={m !== 'calibre' && m !== 'reglage'} />
        <Hand prise="poing" taille={1} serre={0.72}
          position={[0.12, 1.62, -0.52]} rotation={[0, 0.3, -Math.PI / 2]} />
      </group>
    </group>
  )
}

export function ScenePipette({ couleur = '#DDE8EE' }: { couleur?: string }) {
  const { t } = useBeat(8.5, 1.6)

  // appuyer, plonger, relâcher doucement, remonter, distribuer au second cran
  const appuie = doux(part(t, 0.04, 0.14))
  const descend = doux(part(t, 0.14, 0.3))
  const aspire = doux(part(t, 0.32, 0.52))
  const remonte = doux(part(t, 0.54, 0.64))
  const vers = doux(part(t, 0.64, 0.78))
  const chasse = doux(part(t, 0.8, 0.94))

  const piston = Math.max(appuie - aspire, 0) + chasse * 1.4
  const colonne = Math.max(0, aspire - chasse)
  const x = -1.1 + vers * 2.2
  const y = 1.5 - descend * 0.74 + remonte * 0.74 - (vers > 0 ? vers * 0.5 : 0)

  return (
    <group>
      <Paillasse r={2.3} />
      <Portoir tubes={[0.55, 0.08, null, null]} marques={['éch.', 'mix']} ouverts={[1, 1]} />

      <group position={[x, y, 0.1]} rotation={[0, 0, 0.06]}>
        <PipetteOutil calibre="P20" volume={18} piston={piston} colonne={colonne} couleur={couleur} />
        {/* la main enveloppe le corps, doigts refermés autour de l'axe
            vertical, le pouce posé sur le bouton */}
        <Hand prise="poing" taille={1} serre={0.72 + appuie * 0.15}
          position={[0.12, 1.62, -0.52]} rotation={[0, 0.3, -Math.PI / 2]} />
      </group>
    </group>
  )
}

/* ------------------------------------------------------------- l'extraction */

export function SceneExtraction() {
  const { t } = useBeat(7, 1.5)
  const descend = doux(part(t, 0.12, 0.4))
  const passe = doux(part(t, 0.45, 0.9))

  return (
    <group>
      <Paillasse r={1.9} />
      {/* la colonne de silice, emboîtée dans son tube collecteur */}
      <group position={[0, 0.3, 0]} scale={1.8}>
        <mesh castShadow>
          <cylinderGeometry args={[0.2, 0.2, 0.55, 26, 1, true]} />
          <meshPhysicalMaterial color="#E4E6E0" transmission={0.75} thickness={0.1}
            roughness={0.26} side={DoubleSide} />
        </mesh>
        {/* la membrane de silice, blanche, au fond */}
        <mesh position={[0, -0.22, 0]}>
          <cylinderGeometry args={[0.185, 0.185, 0.035, 22]} />
          <meshStandardMaterial color="#F2F0E8" roughness={0.9} />
        </mesh>
        {/* le lysat, qui descend à travers */}
        <mesh position={[0, 0.06 - descend * 0.18, 0]} scale={[1, Math.max(0.04, 1 - descend), 1]}>
          <cylinderGeometry args={[0.18, 0.18, 0.4, 22]} />
          <meshPhysicalMaterial {...liquide('#D8C8A8', 0.3)} />
        </mesh>
        {/* l'éluat qui s'accumule dans le tube du dessous */}
        <mesh position={[0, -0.74, 0]} scale={[1, passe, 1]}>
          <cylinderGeometry args={[0.14, 0.12, 0.3, 20]} />
          <meshPhysicalMaterial {...liquide('#E2EDF2', 0.02)} />
        </mesh>
        <group position={[0, -0.6, 0]} scale={1.05}>
          <Tube remplissage={0} ouvert={1} graine={9} />
        </group>
      </group>
      <group position={[1.9, 0.02, 0.4]} scale={0.9}>
        <Portoir tubes={[0.4, 0.4, null]} marques={['éch.', 'blanc']} />
      </group>
    </group>
  )
}

/* ------------------------------------------------------------- le thermocycleur */

export function SceneCycleur() {
  const { t, temps } = useBeat(10, 1)
  const charge = doux(part(t, 0.06, 0.26))
  const ferme = doux(part(t, 0.3, 0.46))
  // trois températures qui se succèdent : l'écran et la teinte du bloc suivent
  const phase = Math.floor((temps * 1.1) % 3)
  const ecran = phase === 0 ? '#E8543A' : phase === 1 ? '#3A8AD8' : '#2BA88A'

  return (
    <group>
      <Paillasse r={2.5} />
      <Boitier w={3.6} h={1.5} d={2.6} ecran={ferme > 0.5 ? ecran : '#2BA88A'} />
      {/* le bloc chauffant et ses puits */}
      <mesh position={[0, 1.52, 0.1]}>
        <boxGeometry args={[2.1, 0.22, 1.4]} />
        <meshStandardMaterial {...INOX} color="#8E9494" />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={'p' + i} position={[(i - 3.5) * 0.25, 1.6, 0.1]}>
          <cylinderGeometry args={[0.1, 0.07, 0.3, 14]} />
          <meshStandardMaterial color="#6E7676" roughness={0.4} metalness={0.7} />
        </mesh>
      ))}
      {Array.from({ length: 8 }).map((_, i) => {
        // les tubes descendent dans les puits les uns après les autres
        const a = Math.max(0, Math.min(1, charge * 8 - i))
        return (
          <group key={i} position={[(i - 3.5) * 0.25, 1.52 + (1 - a) * 1.4, 0.1]} scale={0.8}>
            <Tube remplissage={0.22} couleur="#E2EDF2" ouvert={1 - a} graine={i + 11} />
          </group>
        )
      })}
      {/* le couvercle chauffant, qui se rabat */}
      <group position={[0, 2.24, -1.15]} rotation={[-1.25 + ferme * 1.25, 0, 0]}>
        <RoundedBox args={[3.5, 0.34, 2.4]} radius={0.1} smoothness={3} position={[0, 0, 1.1]} castShadow>
          <meshPhysicalMaterial color="#DCD9D0" roughness={0.45} clearcoat={0.3} />
        </RoundedBox>
      </group>
      {charge < 0.98 && (
        <Hand prise="crayon" taille={0.95} serre={0.6}
          position={[1.35, 2.1 - charge * 0.45, 1.05]} rotation={[-0.75, -0.35, 0]} />
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ le gel */

const PISTES: Record<string, { nom: string; bandes: number[]; tons?: (string | undefined)[] }[]> = {
  ok: [
    { nom: 'M', bandes: [0.1, 0.2, 0.3, 0.42, 0.56, 0.72] },
    { nom: 'éch', bandes: [0.38] }, { nom: 'T−', bandes: [] }, { nom: 'T+', bandes: [0.38] },
  ],
  contamination: [
    { nom: 'M', bandes: [0.1, 0.2, 0.3, 0.42, 0.56, 0.72] },
    { nom: 'éch', bandes: [0.38] }, { nom: 'T−', bandes: [0.38], tons: ['#E8603A'] },
    { nom: 'T+', bandes: [0.38] },
  ],
  inhibition: [
    { nom: 'M', bandes: [0.1, 0.2, 0.3, 0.42, 0.56, 0.72] },
    { nom: 'éch', bandes: [] }, { nom: 'T−', bandes: [] }, { nom: 'T+', bandes: [] },
  ],
  dimeres: [
    { nom: 'M', bandes: [0.1, 0.2, 0.3, 0.42, 0.56, 0.72] },
    { nom: 'éch', bandes: [0.38, 0.52, 0.86] }, { nom: 'T−', bandes: [0.86] },
    { nom: 'T+', bandes: [0.38, 0.86] },
  ],
}

export function SceneGel({ variante = 'ok' }: { variante?: string }) {
  const { t } = useBeat(9, 3)
  const migration = freine(part(t, 0.08, 0.92))
  const pistes = PISTES[variante] ?? PISTES.ok

  return (
    <group rotation={[0.95, 0, 0]} position={[0, 1.4, -0.5]}>
      {/* la cuve, le tampon, le gel */}
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[4, 1, 3]} />
        <meshPhysicalMaterial color="#39434C" transmission={0.6} thickness={0.6}
          roughness={0.16} ior={1.49} />
      </mesh>
      <mesh position={[0, 0.58, 0]}>
        <boxGeometry args={[3.84, 0.66, 2.84]} />
        <meshPhysicalMaterial {...liquide('#A6CBD8', 0.05)} />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[3.2, 0.12, 2.4]} />
        <meshPhysicalMaterial color="#0E1416" roughness={0.5} transmission={0.25} thickness={0.3} />
      </mesh>

      {pistes.map((p, i) => (
        <group key={p.nom} position={[(i - (pistes.length - 1) / 2) * 0.76, 0.5, 0]}>
          <mesh position={[0, 0, -1.04]}>
            <boxGeometry args={[0.4, 0.07, 0.12]} />
            <meshStandardMaterial color="#070A0B" roughness={0.85} />
          </mesh>
          {p.bandes.map((b, k) => {
            // chaque bande part du puits et migre jusqu'à sa position de taille
            const z = -1 + b * 2 * migration
            const ton = p.tons?.[k] ?? '#F2A93B'
            return (
              <mesh key={k} position={[0, 0.02, z]}>
                <boxGeometry args={[0.52, 0.05, 0.1 + (1 - migration) * 0.06]} />
                <meshStandardMaterial color={ton} emissive={ton}
                  emissiveIntensity={0.7 + migration * 1.3} />
              </mesh>
            )
          })}
        </group>
      ))}

      {[-1.4, 1.4].map((z) => (
        <mesh key={z} position={[0, 0.95, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 3.6, 10]} />
          <meshStandardMaterial color={z < 0 ? '#C8272D' : '#1F1F22'} roughness={0.4} metalness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ l'étuve */

export function SceneEtuve() {
  const { t } = useBeat(9, 2)
  const porte = va_vient(t, 0, 0.3)
  const pousse = doux(part(t, 0.1, 0.26))

  return (
    <group>
      <Paillasse r={2.4} />
      <Boitier w={3} h={2.8} d={2.4} couleur="#C8CECD" />
      {/* la porte vitrée, qui s'ouvre sur la gauche */}
      <group position={[-1.5, 1.5, 1.2]} rotation={[0, porte * 1.1, 0]}>
        <mesh position={[1.1, 0, 0]}>
          <boxGeometry args={[2.2, 2, 0.07]} />
          <meshPhysicalMaterial {...VERRE} color="#C4D4D2" transmission={0.78} thickness={0.1} />
        </mesh>
      </group>
      {/* les boîtes, retournées, qu'on glisse dedans */}
      <group>
        {[0, 1, 2].map((i) => (
          <group key={i} position={[0, 0.62 + i * 0.44, i === 2 ? (1 - pousse) * 2.4 : 0]}
            rotation={[Math.PI, 0, 0]} scale={0.52}>
            <BoiteGelose stries={4} colonies={i === 2 ? 0.1 : 1} couvercle={1} />
          </group>
        ))}
      </group>
      <mesh position={[1.2, 2.5, 1.22]}>
        <planeGeometry args={[0.52, 0.26]} />
        <meshStandardMaterial color="#17282A" emissive="#D4542A" emissiveIntensity={0.9} />
      </mesh>
    </group>
  )
}
