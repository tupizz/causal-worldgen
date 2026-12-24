// Morning mist: where the night leaves it, how high it lies, when the sun clears it, and why. No drawing in here.
// Cold air is heavy: through a clear night it runs down the slopes, gathers in the hollows and over water, and its damp turns
// into drops. By mid-morning the ground is warm again and the mist is gone.
import { degrau, limitar } from './nucleo.js'

const VOLTA = [[24, 0], [-24, 0], [0, 24], [0, -24], [16, 16], [16, -16], [-16, 16], [-16, -16]] // the land around, on the grid the page keeps it in
export const SOME = 9.4 // the hour by which the sun has cleared it
// How much of the mist of this night there is at hour `h`: it starts before midnight, is whole before dawn and thins as the sun climbs.
export const neblinaNaHora = (h) => (h > 12 ? degrau(22.6, 26, h) * 0.6 : (0.6 + 0.4 * degrau(1, 4.5, h)) * (1 - degrau(6.3, SOME, h)))
export const TEM = 0.22 // from here on there is enough of it to be seen, and to be spoken of

export function criarNeblina({ terra, povo, diz }) {
  const { P, clima, bosque, solo } = terra
  // At a point: how thick it gets (0 to 1), how high its top lies, and what each cause gives.
  function em(x, z, macro = terra.macro) {
    let media = 0
    for (const [a, b] of VOLTA) media += macro(x + a, z + b)
    media /= VOLTA.length
    const h = macro(x, z)
    solo(x, z)
    const rio = P.rio, lago = P.lago, oRio = P.trecho, oLago = P.oLago, nivel = lago < rio ? oLago?.nivel ?? h : rio < 30 ? P.nivel : h, umido = clima(x, z).umido
    const agua = Math.exp(-Math.max(0, Math.min(rio, lago)) / 13), vale = degrau(0.4, 3.4, media - h), mata = bosque(x, z) * (1 - povo.limpo(x, z)), frio = degrau(0.22, 0.6, umido) * (1 - degrau(24, 34, h)) * degrau(-3, 0.5, h)
    const forca = limitar((agua * 0.85 + vale * 0.65 + mata * 0.34) * frio)
    // Its top is nearly level, as that of a pool is, so it is deep in a hollow and nothing on the crest beside it.
    const chao = Math.max(h, agua > 0.2 ? nivel : h), topo = Math.min(chao + 6.5, Math.max(chao, chao * 0.4 + media * 0.6) + 0.9 + 2.9 * forca)
    return { forca, topo, agua, vale, mata, fundo: media - h, rio, lago, oRio, oLago }
  }
  return {
    em,
    // The reason, or nothing when there is no mist there at that hour.
    porque(x, z, hora) {
      const n = em(x, z), quanto = neblinaNaHora(hora)
      if (n.forca * quanto < TEM) return null
      const causa = n.agua * 0.85 >= Math.max(n.vale * 0.65, n.mata * 0.34)
        ? ((nome) => diz(`o ar frio da madrugada desceu até a água ${nome[0]}`, `the cold air of the small hours came down to the water of ${nome[1]}`))(n.lago < n.rio ? [`da ${n.oLago.nome}`, n.oLago.nome] : [`do ${n.oRio.nome}`, `the ${n.oRio.nome}`])
        : n.vale * 0.65 >= n.mata * 0.34 ? diz(`o ar frio da madrugada desceu e se juntou neste baixio, ${Math.max(1, Math.round(n.fundo))} m abaixo da terra em volta`, `the cold air of the small hours ran down and gathered in this hollow, ${Math.max(1, Math.round(n.fundo))} m below the land around`)
          : diz('as árvores guardaram a umidade da noite', 'the trees kept the damp of the night')
      return hora > 12 || hora < 5 ? diz(`Há neblina aqui: ${causa}. Some quando o sol esquentar o chão.`, `There is mist here: ${causa}. It goes once the sun warms the ground.`) : diz(`Há neblina aqui: ${causa}. Até as nove e meia o sol desfaz.`, `There is mist here: ${causa}. The sun clears it by half past nine.`)
    },
  }
}
