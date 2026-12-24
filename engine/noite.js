// The night of a village: until when each house sits up, when it rises again, and who has a reason to be awake.
import { sorteioEm } from './nucleo.js'

// [to bed, up again]. The innkeeper waits for whoever is still on the road, the baker is up before the sun.
const HORAS = { taberneiro: [24.4, 6], padeiro: [21, 3.2] }
// The hours a house goes dark and is lit again; past midnight they count on (25 is one in the morning).
export function sonoDaCasa(semente, t) {
  const s = sorteioEm(semente, 83, Math.round(t.x * 10), Math.round(t.z * 10)), [deita, levanta] = HORAS[t.oficio] ?? [22, 5.6]
  return { deita: deita + s.entre(-1.2, 2.2), levanta: levanta + s.entre(-0.4, 0.6) }
}

// The four who build: whoever in the village knows the trade, else whoever is free. Answers indices into `moradia`, foreman first.
const QUER = [['pedreiro', 'morador'], ['carpinteiro', 'lenhador'], ['morador', 'lavrador'], ['lenhador', 'morador']]
export function quemConstroi(moradia) {
  const livres = moradia.filter((p) => p.idade === 'adulto' && !p.desde)
  return QUER.map((q) => { let i = -1; for (const papel of q) { i = livres.findIndex((p) => p.papel === papel); if (i >= 0) break } return moradia.indexOf(livres.splice(Math.max(0, i), 1)[0]) })
}
// One of the village takes the round at night: somebody who neither builds by day nor already has work in the dark.
const OCUPADOS = new Set(['padeiro', 'taberneiro', 'pescador'])
export function quemVigia(moradia) {
  const obra = new Set(quemConstroi(moradia)), l = moradia.filter((p, i) => p.idade === 'adulto' && !p.desde && !obra.has(i) && !OCUPADOS.has(p.papel))
  return l.length ? l.reduce((a, b) => (b.id < a.id ? b : a)) : null
}

// What the people of one house are doing now, for whoever touches it in the dark; null by day. `gente` are those who live there,
// each with where they are now.
export function noiteDaCasa(gente, h, diz) {
  if (h >= 5 && h < 20) return null
  const l = gente.filter((q) => q.agora), fora = l.filter((q) => q.agora.s.motivo), dormem = l.filter((q) => q.agora.s.dorme).length
  if (!l.length) return null
  const quem = fora.map((q) => `${q.p.nome}: ${q.agora.s.f[0].toLowerCase()}${q.agora.s.f.slice(1)}`).join(' ')
  const casa = dormem === l.length ? (dormem > 1 ? diz(`A luz está apagada: os ${dormem} moradores dormem.`, `The light is out: all ${dormem} who live here are asleep.`) : diz('A luz está apagada: quem mora aqui dorme.', 'The light is out: whoever lives here is asleep.'))
    : dormem + fora.length === l.length ? (dormem ? diz('Os outros da casa dormem.', 'The others in the house are asleep.') : null)
      : h >= 20 || h < 3 ? diz('A luz está acesa: aqui ainda não foram dormir.', 'The light is on: they have not gone to bed here yet.') : diz('A luz está acesa: aqui já se levantaram.', 'The light is on: they are already up here.')
  return [quem, casa].filter(Boolean)
}
