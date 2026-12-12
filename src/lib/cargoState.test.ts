/**
 * Ce que doit faire le passage d'une molécule à la suivante.
 * Lancer : npx esbuild --bundle src/lib/cargoState.test.ts --alias:@=./src
 *          --platform=node --format=cjs --outfile=/tmp/c.cjs && node /tmp/c.cjs
 */
import { ALL_PARTS, buildTrack } from '@/lib/cellCycle'
import { cargoStateAt } from '@/lib/cargoState'

let failed = 0
function check(name: string, ok: boolean, detail: string) {
  console.log((ok ? '  ok   ' : '  ÉCHEC') + '  ' + name.padEnd(50) + detail)
  if (!ok) failed++
}

const track = buildTrack(ALL_PARTS)

// 1. La transcription est une copie : l'ADN doit rester visible pendant que
//    l'ARN se fabrique, sinon le passage ressemble à une métamorphose.
const early = cargoStateAt(track, 1.05)
check('l’ADN reste pendant la transcription',
  early.template?.kind === 'dna' && early.kind === 'rna',
  'matrice ' + (early.template?.kind ?? 'aucune') + ', cargo ' + early.kind)

// 2. L'ARN sort de l'ADN : la matrice se tient là où la phase commence.
const start = cargoStateAt(track, 1.0)
check('la matrice se tient au départ de la phase',
  start.template !== null && start.template.at.distanceTo(start.position) < 0.2,
  'écart ' + (start.template ? start.template.at.distanceTo(start.position).toFixed(3) : '—') + ' u')

// 3. Le brin s'allonge au lieu d'apparaître entier : c'est ce que fait la
//    polymérase, et c'est ce qui rend le passage lisible.
const grows = [1.0, 1.05, 1.1, 1.2, 1.3].map((u) => cargoStateAt(track, u).grow)
const monotone = grows.every((g, i) => i === 0 || g >= grows[i - 1])
check('le brin s’allonge progressivement',
  monotone && grows[0] < 0.05 && grows[grows.length - 1] > 0.95,
  grows.map((g) => g.toFixed(2)).join(' → '))

// 4. La matrice ne suit pas le cargo : l'ADN reste au noyau pendant toute la
//    transcription, pendant que l'ARN s'éloigne.
const late = cargoStateAt(track, 1.7)
const moved = late.position.distanceTo(start.position)
check('la matrice reste pendant que le cargo part',
  late.template !== null && late.template.at.distanceTo(start.template!.at) < 1e-6 && moved > 1,
  'matrice immobile, cargo parti de ' + moved.toFixed(2) + ' u')

// 5. Elle s'efface en fin de phase plutôt que de disparaître d'un coup.
const fades = [1.7, 1.9, 1.97, 1.999].map((u) => cargoStateAt(track, u).template?.fade ?? 0)
check('la matrice s’efface au lieu de sauter',
  fades[0] === 1 && fades.every((f, i) => i === 0 || f <= fades[i - 1]) && fades[3] < 0.1,
  fades.map((f) => f.toFixed(2)).join(' → '))

// 6. La traduction a le même défaut : l'ARN messager reste au ribosome, il
//    n'est pas consommé — il est relu des dizaines de fois.
const transl = cargoStateAt(track, 3.1)
check('l’ARN reste pendant la traduction',
  transl.template?.kind === 'rna' && transl.kind === 'chain',
  'matrice ' + (transl.template?.kind ?? 'aucune') + ', cargo ' + transl.kind)

// 7. Les phases qui transportent vraiment le même objet n'ont pas de matrice.
const transport = cargoStateAt(track, 4.5)
check('le transport n’invente pas de matrice',
  transport.template === null && transport.kind === 'vesicle',
  'cargo ' + transport.kind + ', matrice ' + (transport.template ? 'présente' : 'aucune'))

console.log(failed ? '\n' + failed + ' test(s) en échec' : '\ntout passe')
process.exit(failed ? 1 : 0)
