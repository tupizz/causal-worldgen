// Until when a lamp burns in each house and when it is lit again: the hours its people keep, so a window goes dark as they go to bed.
// Answers `[out, lit again]`, each from 0 to 1 along the night (`noiteEm`), or null where nobody lives.
import { sonoDaCasa } from '../engine/noite.js'
import { noiteEm } from '../engine/hora.js'

export function lampadaDe(semente, t) {
  if (t.tipo !== 'casa') return null
  const { deita, levanta } = sonoDaCasa(semente, t)
  return [noiteEm(deita), noiteEm(levanta)]
}
