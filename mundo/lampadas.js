// Until when a lamp burns in each house and when it is lit again: people sit up for a while after dark, the innkeeper waits for whoever
// is still on the road, the baker is up before the sun. Answers `[out, lit again]`, each from 0 to 1 along the night (`noiteEm`).
import { sorteioEm } from '../engine/nucleo.js'
import { noiteEm } from '../cena/sol.js'

const HORAS = { taberneiro: [0.4, 6], padeiro: [21, 3.2] }
export function lampadaDe(semente, t) {
  if (t.tipo !== 'casa' && t.tipo !== 'moinho d’água') return null
  const s = sorteioEm(semente, 83, Math.round(t.x * 10), Math.round(t.z * 10)), [apaga, acende] = HORAS[t.oficio] ?? [22, 5.6]
  return [noiteEm(apaga + s.entre(-1.2, 2.2)), noiteEm(acende + s.entre(-0.4, 0.6))]
}
