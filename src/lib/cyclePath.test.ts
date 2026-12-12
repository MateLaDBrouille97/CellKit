/**
 * Ce que le trajet du cargo doit respecter pour se regarder sans heurt.
 * Lancer : npx esbuild --bundle src/lib/cyclePath.test.ts --alias:@=./src
 *          --platform=node --format=cjs --outfile=/tmp/t.cjs && node /tmp/t.cjs
 */
import { Vector3 } from 'three'
import { ALL_PARTS, buildTrack } from '@/lib/cellCycle'
import { buildCyclePath } from '@/lib/cyclePath'

let failed = 0
function check(name: string, ok: boolean, detail: string) {
  console.log((ok ? '  ok   ' : '  ÉCHEC') + '  ' + name.padEnd(46) + detail)
  if (!ok) failed++
}

const track = buildTrack(ALL_PARTS)
const path = buildCyclePath(track)
const n = track.entries.length

// 1. Aucune discontinuité : le cargo ne se téléporte jamais.
let maxJump = 0
const STEPS = 2000
let prev = path.at(0)
for (let i = 1; i <= STEPS; i++) {
  const p = path.at((i / STEPS) * n)
  maxJump = Math.max(maxJump, prev.distanceTo(p))
  prev = p
}
// Le pas d'échantillonnage vaut n/STEPS de phase ; sur le plus long trajet
// (5,9 u par phase) cela fait 0,03 u. Au-delà de 0,1 u, c'est un saut.
check('aucune téléportation', maxJump < 0.1, 'saut max ' + maxJump.toFixed(3) + ' u')

// 2. Aucun angle vif : la direction tourne progressivement.
let maxTurn = 0
let turnAt = 0
const dirAt = (u: number) => path.at(u + 0.004).sub(path.at(u - 0.004)).normalize()
for (let i = 1; i < STEPS; i++) {
  const u = (i / STEPS) * n
  if (u < 0.02 || u > n - 0.02) continue
  const a = dirAt(u - 0.01), b = dirAt(u + 0.01)
  const deg = (Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180) / Math.PI
  if (deg > maxTurn) { maxTurn = deg; turnAt = u }
}
check('aucun angle vif', maxTurn < 25, 'virage max ' + maxTurn.toFixed(0) + '° vers la phase ' + Math.floor(turnAt + 1))

// 3. Le trajet reste dans la cellule : la courbe ne doit pas déborder.
//    Demi-axes de la membrane : 11,5 × 10 × 8,2 autour de l'origine.
let worstOut = 0
for (let i = 0; i <= STEPS; i++) {
  const p = path.at((i / STEPS) * n)
  worstOut = Math.max(worstOut, (p.x / 11.5) ** 2 + (p.y / 10) ** 2 + (p.z / 8.2) ** 2)
}
check('reste dans la membrane', worstOut < 1, 'débord ' + worstOut.toFixed(2) + ' (1 = la paroi)')

// 4. Chaque phase atteint bien sa station : le lissage ne doit pas
//    éloigner le cargo des organites qu'il est censé visiter.
let worstMiss = 0
let missName = ''
track.entries.forEach((e, i) => {
  const d = path.at(i + 1).distanceTo(new Vector3(...e.phase.to))
  if (d > worstMiss) { worstMiss = d; missName = e.phase.n }
})
check('chaque phase atteint sa station', worstMiss < 0.6,
  'écart max ' + worstMiss.toFixed(2) + ' u (phase ' + missName + ')')

console.log(failed ? '\n' + failed + ' test(s) en échec' : '\ntout passe')
process.exit(failed ? 1 : 0)
