// What can stand in a village, where it likes to be and why. To teach the engine something new, add an entry here:
//   nome       what it is
//   ancora     which kind of place to look at: praça, rua, entorno, alto, campo, margem, beira
//   quantos    how many this village wants
//   tamanho    [length, depth] of the lot
//   nota       how good a free spot is; NaN refuses it
//   porque     the reasons, in words a person would use, with the numbers measured there; `c.diz(pt, en)` picks the language
// Optional: folga, rua, desnivel, seco, molhado (what the lot tolerates), previa (cheap first look), vira (which way it faces),
// piso (its height), livre (how far trees keep away), nivela (false keeps the slope), planejar and depois (details once the spot is chosen), acesso (door of its path).
import { misturar } from './nucleo.js'
import { metros } from './povo.js'
import { NO } from './terra.js'
import { OFICIOS } from '../gerador/oficios.js'

const PEDRA = { granito: ['granito', 'granite'], xisto: ['xisto', 'schist'], calcario: ['calcário', 'limestone'], arenito: ['arenito', 'sandstone'] }
const pedraDe = (t, c) => c.diz(...PEDRA[t.rocha])
const pct = (v) => `${Math.round(v * 100)}%`
const temTipo = (c, tipo) => c.lotes.find((t) => t.tipo === tipo)
const perto = (c, t, filtro) => c.lotes.filter((o) => o !== t && filtro(o)).map((o) => [Math.hypot(o.x - t.x, o.z - t.z), o]).sort((a, b) => a[0] - b[0])[0]
const CULTURAS = {
  trigo: { nome: 'Campo de trigo', en: 'Wheat field', plantas: ['trigo'], porque: (t, d) => d(`Trigo quer chão nem seco nem encharcado, e aqui a umidade é de ${pct(t.umido)}.`, `Wheat wants ground that is neither dry nor soaked, and the humidity here is ${pct(t.umido)}.`) },
  horta: { nome: 'Horta', en: 'Kitchen garden', plantas: ['repolho', 'tomateiro', 'repolho'], porque: (t, d) => (t.agua && t.agua.d < 45 ? d(`Verdura se rega todo dia, e a água está a ${metros(t.agua.d)}.`, `Vegetables need water every day, and it is ${metros(t.agua.d)} away.`) : d(`Verdura precisa de cuidado todo dia, por isso fica a só ${metros(t.centro)} da praça.`, `Vegetables need care every day, so the garden is only ${metros(t.centro)} from the square.`)) },
  flores: { nome: 'Campo de lavanda', en: 'Lavender field', plantas: ['lavanda', 'lavanda', 'girassol'], porque: (t, d) => d(`Lavanda não gosta de água, e a umidade aqui é de só ${pct(t.umido)}.`, `Lavender dislikes water, and the humidity here is only ${pct(t.umido)}.`) },
  pomar: { nome: 'Pomar', en: 'Orchard', plantas: ['macieira'], porque: (t, d) => (t.desnivel > 1.7 ? d(`O terreno desce ${d.um(t.desnivel)} m: ruim de arar, mas as raízes das macieiras seguram a terra.`, `The ground drops ${d.um(t.desnivel)} m: hard to plough, but apple roots hold the soil.`) : d(`Com ${pct(t.umido)} de umidade, macieira cresce sem ninguém regar.`, `With ${pct(t.umido)} humidity, apple trees grow without anyone watering them.`)) },
  pasto: { nome: 'Pasto', en: 'Pasture', plantas: [], porque: (t, d) => d(`O terreno desce ${d.um(t.desnivel)} m de uma ponta à outra: não dá para arar, mas dá para ovelha.`, `The ground drops ${d.um(t.desnivel)} m from end to end: no good for the plough, but good for sheep.`) },
}

// Who would want this house most. Each trade gives a score and the reason behind it.
const DONOS = {
  pescador: (t, c) => { const a = t.agua, grande = a && (a.tipo === 'lago' || a.meia > 1.7), mar = c.v.mar < 60; return grande && a.d < 34 ? [3 - a.d * 0.05, c.diz(`A água está a ${metros(a.d)} da porta: ${a.tipo === 'lago' ? a.nome : `o ${a.nome}`} tem fundo para peixe.`, `The water is ${metros(a.d)} from the door, and ${a.tipo === 'lago' ? a.nome : `the ${a.nome}`} is deep enough for fish.`), c.diz(`Será a casa de quem pesca: a água ficará a ${metros(a.d)} da porta, e ${a.tipo === 'lago' ? a.nome : `o ${a.nome}`} tem fundo para peixe.`, `It will be home to whoever fishes: the water will be ${metros(a.d)} from the door, and ${a.tipo === 'lago' ? a.nome : `the ${a.nome}`} is deep enough for fish.`)] : mar ? [1.1 - t.centro * 0.01, c.diz(`O mar fica a uns ${metros(c.v.mar)} da vila.`, `The sea is about ${metros(c.v.mar)} from the village.`), c.diz(`Será a casa de quem pesca: o mar fica a uns ${metros(c.v.mar)} da vila.`, `It will be home to whoever fishes, with the sea about ${metros(c.v.mar)} from the village.`)] : null },
  padeiro: (t, c) => { const m = perto(c, t, (o) => o.tipo.startsWith('moinho')); return m ? [2.4 - m[0] * 0.025, c.diz(`O moinho fica a ${metros(m[0])}: a farinha chega fresca.`, `The mill is ${metros(m[0])} away, so the flour arrives fresh.`), c.diz(`Será a casa de quem faz o pão: o moinho fica a ${metros(m[0])}, e a farinha chegará fresca.`, `It will be the baker’s home: with the mill ${metros(m[0])} away, the flour will arrive fresh.`)] : null },
  taberneiro: (t, c) => (c.cruzes > 1 ? [2.6 - t.centro * 0.1, c.diz(`Está a ${metros(t.centro)} da praça, onde ${c.cruzes} estradas se encontram e todo viajante para.`, `It is ${metros(t.centro)} from the square, where ${c.cruzes} roads meet and every traveller stops.`), c.diz(`Será a taberna: ficará a ${metros(t.centro)} da praça, onde ${c.cruzes} estradas se encontram e todo viajante para.`, `It will be the tavern, ${metros(t.centro)} from the square, where ${c.cruzes} roads meet and every traveller stops.`)] : null),
  ferreiro: (t, c) => (t.rua?.tipo === 'estrada' ? [1.2 + Math.min(1.3, t.centro * 0.055), c.diz(`Fica na estrada para ${t.rua.destino.nome}, a ${metros(t.centro)} da praça: perto dos cavalos e longe do resto, porque a forja solta faísca.`, `It stands on the road to ${t.rua.destino.nome}, ${metros(t.centro)} from the square: close to the horses and away from everything else, because a forge throws sparks.`), c.diz(`Será a forja: ficará na estrada para ${t.rua.destino.nome}, a ${metros(t.centro)} da praça, perto dos cavalos e longe do resto, porque a forja solta faísca.`, `It will be the smithy, on the road to ${t.rua.destino.nome}, ${metros(t.centro)} from the square: close to the horses and away from everything else, because a forge throws sparks.`)] : null),
  carpinteiro: (t, c) => (t.mata < 60 ? [2.3 - t.mata * 0.03, c.diz(`A mata começa a ${metros(t.mata)}, e madeira é pesada de carregar.`, `The forest begins ${metros(t.mata)} away, and timber is heavy to carry.`), c.diz(`Será a casa de quem trabalha a madeira: a mata começa a ${metros(t.mata)}, e madeira é pesada de carregar.`, `It will be the carpenter’s home: the forest begins ${metros(t.mata)} away, and timber is heavy to carry.`)] : null),
  oleiro: (t, c) => (t.agua && t.agua.d < 45 && t.serra < 0.3 ? [1.9 - t.agua.d * 0.025, c.diz(`Pega o barro na margem, a ${metros(t.agua.d)}.`, `The potter digs clay from the bank, ${metros(t.agua.d)} away.`), c.diz(`Será a casa de quem faz potes: o barro virá da margem, a ${metros(t.agua.d)}.`, `It will be the potter’s home, and the clay will come from the bank, ${metros(t.agua.d)} away.`)] : null),
  tecela: (t, c) => { const p = perto(c, t, (o) => o.cultura === 'pasto'); return p ? [2 - p[0] * 0.02, c.diz(`As ovelhas pastam a ${metros(p[0])}: a lã vem de lá.`, `Sheep graze ${metros(p[0])} away, and that is where the wool comes from.`), c.diz(`Será a casa de quem tece: as ovelhas pastam a ${metros(p[0])}, e a lã virá de lá.`, `It will be the weaver’s home: sheep graze ${metros(p[0])} away, and the wool will come from there.`)] : null },
  lavrador: (t, c) => { const p = perto(c, t, (o) => ['trigo', 'horta'].includes(o.cultura)); return p ? [2.1 - p[0] * 0.04, c.diz(`A lavoura dele fica a ${metros(p[0])}.`, `The farmer’s field is ${metros(p[0])} away.`), c.diz(`Será a casa de quem lavra: a lavoura ficará a ${metros(p[0])}.`, `It will be a farmer’s home, with the field ${metros(p[0])} away.`)] : null },
  apicultora: (t, c) => { const p = perto(c, t, (o) => ['flores', 'pomar'].includes(o.cultura)); return p ? [1.9 - p[0] * 0.025, c.diz(`As abelhas trabalham no ${p[1].nome.toLowerCase()}, a ${metros(p[0])}.`, `The bees work the ${p[1].nome.toLowerCase()}, ${metros(p[0])} away.`), c.diz(`Será a casa de quem cria abelhas: elas vão trabalhar no ${p[1].nome.toLowerCase()}, a ${metros(p[0])}.`, `It will be the beekeeper’s home: the bees will work the ${p[1].nome.toLowerCase()}, ${metros(p[0])} away.`)] : null },
}

// Sets the roof, and says why twice: of a house that stands (`cobre`) and of one still to be built (`cobrira`).
function cobrir(t, c) {
  const palha = t.casa.porte === 'baixa' && perto(c, t, (o) => o.cultura === 'trigo'), barro = t.agua && t.agua.d < 60 && t.serra < 0.35
  if (palha) { t.telhado = 'palha'; t.cobre = c.diz(`O telhado é de palha: sobra do trigo colhido a ${metros(palha[0])}.`, `The roof is thatch, left over from the wheat cut ${metros(palha[0])} away.`); t.cobrira = c.diz(`O telhado será de palha, da sobra do trigo plantado a ${metros(palha[0])}.`, `The roof will be thatch, from what is left of the wheat grown ${metros(palha[0])} away.`) }
  else if (['granito', 'xisto'].includes(t.rocha) || !barro) { t.telhado = 'ardosia'; t.cobre = c.diz('O telhado é de ardósia, pedra que abre em placas.', 'The roof is slate, a stone that splits into sheets.'); t.cobrira = c.diz('O telhado será de ardósia, pedra que abre em placas.', 'The roof will be slate, a stone that splits into sheets.') }
  else { t.telhado = 'telha'; t.cobre = c.diz('O telhado é de telha: há barro na beira da água.', 'The roof is tile, fired from the clay at the water’s edge.'); t.cobrira = c.diz('O telhado será de telha: há barro na beira da água.', 'The roof will be tile, fired from the clay at the water’s edge.') }
}

const porteDe = (c, n) => (c.portes ??= Array.from({ length: 24 }, (_, k) => { const h = (q) => misturar(c.v.i * 91 + c.v.j, k, q) / 4294967296, alta = k < 3 && c.v.casas > 6, baixa = k > c.v.casas * 0.55; return { porte: alta ? 'alta' : baixa ? 'baixa' : 'media', L: alta ? 5.4 + h(1) * 0.6 : baixa ? 4.8 + h(1) * 0.7 : 5.2 + h(1) * 0.8, D: alta ? 3.6 + h(2) * 0.5 : 3.3 + h(2) * 0.6, andar: alta ? 1.8 + h(3) * 0.3 : !baixa && h(3) < 0.5 ? 1.7 : 0 } }))[n]

export const REGRAS = [
  {
    nome: 'poço', ancora: 'praça', folga: 0.3, rua: -99, desnivel: 2, nivela: false,
    quantos: () => 1, tamanho: () => [2, 2], nota: (t) => -t.centro,
    planejar(t, c) { t.nome = c.diz('Poço', 'Well') },
    porque: (t, c) => [c.v.agua ? c.diz(`Dá água limpa no meio da vila, sem descer os ${metros(c.v.agua.d)} até ${c.v.agua.tipo === 'lago' ? 'a' : 'o'} ${c.v.agua.nome}.`, `It gives clean water in the middle of the village, saving the ${metros(c.v.agua.d)} walk down to ${c.v.agua.tipo === 'lago' ? c.v.agua.nome : `the ${c.v.agua.nome}`}.`) : c.diz('Não há rio perto: toda a água da vila sai daqui.', 'There is no river nearby: all the village’s water comes from here.'), c.diz('Fica no centro da praça para servir todas as casas por igual.', 'It stands in the middle of the square to serve every house alike.')],
  },
  {
    nome: 'barraca', ancora: 'praça', folga: 0.25, rua: -99, desnivel: 2, nivela: false, vira: (t, c) => Math.atan2(c.v.x - t.x, c.v.z - t.z),
    quantos: (v, c) => (v.casas > 7 ? Math.min(3, c.cruzes - 1) : 0), tamanho: () => [2.8, 1.9],
    // Stalls leave the way of the carts free.
    nota: (t, c) => { let d = 9; for (const q of c.entradas) for (const p of q.pts) d = Math.min(d, Math.hypot(p[0] - t.x, p[1] - t.z)); return d < 1.5 || t.centro < 2.3 ? NaN : d * 0.1 - t.centro * 0.1 },
    planejar(t, c) { t.nome = c.diz('Barraca da feira', 'Market stall') },
    porque: (t, c) => [c.diz(`${c.cruzes} estradas chegam à praça: quem passa compra aqui.`, `${c.cruzes} roads reach the square, and whoever passes buys here.`), c.diz('Fica na beira da praça para deixar o caminho das carroças livre.', 'It keeps to the edge of the square to leave the way clear for carts.')],
  },
  {
    nome: 'moinho d’água', ancora: 'margem', afasta: 2.35, folga: 0.5, rua: 0.2, molhado: true, desnivel: 2.6,
    quantos: (v) => (v.casas > 5 ? 1 : 0), tamanho: () => [4.7, 4.5],
    previa: (t) => (t.trecho.fluxo < 8 || t.meia < 1.25 ? false : 0), teto: 9,
    nota: (t, c) => (t.centro > c.alcance + 34 || t.alt - t.nivel > 2.4 ? NaN : Math.min(1.5, t.trecho.fluxo * 0.03) + Math.min(1, t.queda * 9) - t.centro * 0.035 - t.desnivel * 0.2),
    piso: (t) => t.nivel + 0.25, acesso: (t) => [-t.L / 2 - 0.6, 0.8],
    porque: (t, c) => [c.diz(`A roda precisa de correnteza, e aqui o ${t.trecho.nome} junta a chuva de ${Math.round((t.trecho.fluxo * NO * NO) / 10000)} hectares.`, `A wheel needs a current, and here the ${t.trecho.nome} carries the rain of ${Math.round((t.trecho.fluxo * NO * NO) / 10000)} hectares.`), c.diz(`Fica a ${metros(t.centro)} da praça, o trecho bom mais perto das casas.`, `It is ${metros(t.centro)} from the square, the nearest good stretch of river to the houses.`)],
  },
  {
    nome: 'igreja', ancora: 'entorno', folga: 1.2, desnivel: 2.4,
    quantos: (v) => (v.casas > 7 ? 1 : 0), tamanho: () => [11.8, 5.9],
    nota: (t, c) => (t.centro < 9 ? NaN : (t.alt - c.v.y) * 0.35 - t.centro * 0.06 - t.desnivel * 0.25), acesso: (t) => [4.1, t.D / 2 + 0.3],
    planejar(t, c) { t.nome = c.diz('Igreja', 'Church'); t.acima = t.alt - c.v.y },
    porque: (t, c) => [t.acima > 0.5 ? c.diz(`É o ponto alto perto da praça: ${c.diz.um(t.acima)} m acima dela, para o sino chegar longe.`, `This is the high ground by the square, ${c.diz.um(t.acima)} m above it, so the bell carries far.`) : c.diz(`Fica a ${metros(t.centro)} da praça, no maior terreno livre em volta dela.`, `It stands ${metros(t.centro)} from the square, on the biggest free plot around it.`), c.diz(`Só vila com mais de 7 casas constrói igreja. Aqui são ${c.lotes.filter((o) => o.tipo === 'casa').length}.`, `Only a village with more than 7 households builds a church. This one has ${c.lotes.filter((o) => o.tipo === 'casa').length} houses.`)],
  },
  {
    nome: 'casa', ancora: 'rua', recuo: 0.55, desnivel: 1.8,
    quantos: (v) => v.casas,
    tamanho(c, n) { const p = porteDe(c, n), b = p.andar ? 1.15 : 0.78; return [p.L + b, p.D + b] },
    previa: (t, c) => -Math.max(0, t.s - c.v.r) * 0.09, teto: 0.4,
    nota: (t) => -t.desnivel * 0.45 - (t.agua && t.agua.d < 4 ? 0.8 : 0),
    planejar(t, c, n) { t.casa = porteDe(c, n); t.nome = c.diz('Casa', 'House') },
    // The new ones alternate: a timber floor over the stone, then a low cottage.
    porteNovo(c, n) { const p = porteDe(c, c.v.casas + n); return n % 2 ? p : { ...p, porte: 'media', andar: 1.75 } },
    // Trades are handed out once everything else stands, best match first.
    depois(c) {
      const casas = c.lotes.filter((t) => t.tipo === 'casa'), pares = []
      for (const t of casas) for (const [k, quer] of Object.entries(DONOS)) { const q = quer(t, c); if (q && q[0] > 0.35) pares.push([q[0], k, t, q[1]]) }
      pares.sort((a, b) => b[0] - a[0])
      const vagos = Math.max(2, Math.round(casas.length * 0.75)), usados = new Set()
      for (const [, k, t, motivo] of pares) { if (t.oficio || usados.has(k) || usados.size >= vagos) continue; t.oficio = k; t.motivo = motivo; t.nome = c.diz(OFICIOS[k].nome, OFICIOS[k].en); usados.add(k) }
      for (const t of casas) cobrir(t, c)
    },
    // A house raised later, one at a time: whichever free trade would want it most, and the roof the land around it gives.
    destinar(t, c) {
      const usados = new Set(c.lotes.map((o) => o.oficio)), quer = Object.entries(DONOS).filter(([k]) => !usados.has(k)).map(([k, f]) => [f(t, c), k]).filter(([q]) => q && q[0] > 0.35).sort((a, b) => b[0][0] - a[0][0])[0]
      if (quer) { t.oficio = quer[1]; t.motivo = quer[0][1]; t.promessa = quer[0][2]; t.nome = c.diz(OFICIOS[quer[1]].nome, OFICIOS[quer[1]].en) }
      cobrir(t, c)
    },
    // What the reserved plot says of the house to come: who it is for, when a trade wants it, then walls and roof.
    prever: (t, c) => [t.promessa, c.diz(`As paredes serão de ${pedraDe(t, c)}, a pedra deste chão.`, `The walls will be ${pedraDe(t, c)}, the stone of this ground.`), t.cobrira],
    porque: (t, c) => [t.motivo ?? (t.rua.tipo === 'estrada' ? c.diz(`Dá de frente para a estrada que vai a ${t.rua.destino.nome}.`, `It faces the road to ${t.rua.destino.nome}.`) : c.diz('Dá de frente para a viela, que acompanha o morro sem subir.', 'It faces the lane, which follows the hill without climbing.')), c.diz(`As paredes são de ${pedraDe(t, c)}, a pedra deste chão.`, `The walls are ${pedraDe(t, c)}, the stone of this ground.`), t.cobre],
  },
  {
    nome: 'moinho de vento', ancora: 'alto', folga: 3.4, reserva: 2, livre: 4.5, desnivel: 1.9,
    quantos: (v, c) => (v.casas > 7 || (v.casas > 5 && !temTipo(c, 'moinho d’água')) ? 1 : 0), tamanho: () => [5, 5],
    // The wind that brings the rain comes from the west, so the sails face it.
    vira: () => -Math.PI / 2,
    nota(t, c) { let v = 0; for (let k = 0; k < 8; k++) v += c.terra.macro(t.x + Math.cos(k * 0.785) * 28, t.z + Math.sin(k * 0.785) * 28) / 8; t.acima = c.terra.macro(t.x, t.z) - v; return c.terra.bosque(t.x - 10, t.z) > 0.55 && t.centro > c.alcance + 10 ? NaN : Math.min(3, t.acima) * 0.9 + (t.alt - c.v.y) * 0.12 - t.centro * 0.018 },
    acesso: (t) => [0, t.D / 2 + 0.4],
    porque: (t, c) => [t.acima > 0.4 ? c.diz(`É um topo: fica ${c.diz.um(t.acima)} m acima do que está em volta, sem nada para cortar o vento.`, `It is a hilltop, ${c.diz.um(t.acima)} m above its surroundings, with nothing to break the wind.`) : c.diz(`É o lugar mais aberto a ${metros(t.centro)} da praça.`, `It is the most open spot, ${metros(t.centro)} from the square.`), c.diz('As pás olham para o oeste, de onde vêm o vento e a chuva.', 'The sails face west, where the wind and the rain come from.'), temTipo(c, 'moinho d’água') ? c.diz('A vila é grande: só a roda do rio não dá conta da farinha.', 'The village is large: the river wheel alone cannot keep up with its flour.') : c.diz('Não há rio forte por perto para uma roda, então quem mói é o vento.', 'No river nearby is strong enough for a wheel, so the wind does the grinding.')],
  },
  {
    nome: 'cais', ancora: 'beira', molhado: true, folga: 0.6, desnivel: 3, reserva: 0.6, nivela: false,
    quantos: () => 1, tamanho: () => [1.5, 5.4],
    nota: (t, c) => (t.centro > c.alcance + 48 ? NaN : -t.centro * 0.05), piso: (t) => t.nivel + 0.42, acesso: (t) => [0, -t.D / 2 - 0.2],
    planejar(t, c) { t.nome = c.diz('Cais', 'Pier') },
    porque: (t, c) => [c.diz(`É o ponto da ${t.lago ? 'lagoa' : 'costa'} mais perto da praça: ${metros(t.centro)}.`, `It is the point of the ${t.lago ? 'lake' : 'coast'} nearest the square, ${metros(t.centro)} away.`), c.diz('Aqui a margem é seca até a beira e o barco não encalha.', 'The bank here is dry right to the edge, and a boat will not run aground.')],
  },
  {
    nome: 'campo', ancora: 'campo', folga: 1.1, rua: 0.7, desnivel: 3.4, seco: 2.2, nivela: false,
    quantos: (v) => Math.round(1.4 + v.casas * 0.6),
    tamanho: (c, n) => { const h = (q) => misturar(c.v.i * 57 + c.v.j, n, q) / 4294967296; return [8 + h(1) * 4.5, 6 + h(2) * 2.8] },
    previa: (t, c) => -Math.hypot(t.x - c.v.x, t.z - c.v.z) * 0.05, teto: 0.6,
    nota: (t) => 0.5 - t.desnivel * 0.22 - Math.max(0, t.serra - 0.3) * 2,
    planejar(t, c, n) {
      const tem = (q) => c.lotes.filter((o) => o.cultura === q).length
      t.campo = true
      t.cultura = t.desnivel > 1.7 ? (tem('pasto') < 1 + tem('pomar') ? 'pasto' : 'pomar') : t.umido > 0.66 ? (tem('horta') < 3 ? 'horta' : 'pomar') : t.umido < 0.42 && tem('flores') < 2 ? 'flores' : tem('trigo') < 1 + tem('horta') * 2 ? 'trigo' : n % 3 === 1 ? 'pomar' : 'horta'
      t.nome = c.diz(CULTURAS[t.cultura].nome, CULTURAS[t.cultura].en)
      t.muro = ['granito', 'xisto'].includes(t.rocha) || t.mata > 60
    },
    porque: (t, c) => [CULTURAS[t.cultura].porque(t, c.diz), t.muro ? c.diz(`A cerca é de pedra solta: ${pedraDe(t, c)} tirado do próprio campo na hora de arar.`, `The wall is dry stone: ${pedraDe(t, c)} dug out of this very field while ploughing.`) : c.diz(`A cerca é de madeira: a mata fica a ${metros(t.mata)}.`, `The fence is wood: the forest is ${metros(t.mata)} away.`)],
  },
  {
    nome: 'feno', ancora: 'campo', folga: 0.35, rua: 0.7, desnivel: 1, quantos: (v, c) => Math.min(3, c.lotes.filter((t) => t.cultura === 'trigo').length + 1), tamanho: () => [2, 2],
    nota: (t, c) => { const p = perto(c, t, (o) => ['trigo', 'pasto'].includes(o.cultura)); return p ? 1 - p[0] * 0.06 : NaN },
    planejar(t, c) { t.nome = c.diz('Monte de feno', 'Haystack') },
    porque: (t, c) => { const p = perto(c, t, (o) => ['trigo', 'pasto'].includes(o.cultura)); return [c.diz(`Guarda o capim seco ao lado do ${p[1].nome.toLowerCase()}, a ${metros(p[0])}.`, `It stores dry grass beside the ${p[1].nome.toLowerCase()}, ${metros(p[0])} away.`)] },
  },
  {
    nome: 'placa', ancora: 'rua', recuo: 0.15, folga: 0.3, rua: 0.05, desnivel: 0.8,
    quantos: (v, c) => (c.cruzes > 1 ? c.cruzes : 0), tamanho: () => [0.7, 0.7],
    previa: (t, c) => (t.rua.tipo !== 'estrada' || c.lotes.some((o) => o.tipo === 'placa' && o.rua.estrada === t.rua.estrada) ? false : 0), teto: 9,
    nota: (t, c) => -Math.abs(t.s - c.v.r - 4) * 0.2,
    planejar(t, c) { t.nome = c.diz(`Placa para ${t.rua.destino.nome}`, `Signpost to ${t.rua.destino.nome}`) },
    porque: (t, c) => [c.diz(`Aponta para ${t.rua.destino.nome}, a ${metros(t.rua.estrada.comp)} de caminhada.`, `It points to ${t.rua.destino.nome}, a walk of ${metros(t.rua.estrada.comp)}.`)],
  },
]
export { CULTURAS, PEDRA }
