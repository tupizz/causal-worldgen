// What can stand in a village, where it likes to be and why. To teach the engine something new, add an entry here:
//   nome       what it is
//   ancora     which kind of place to look at: praça, rua, entorno, alto, campo, margem, beira
//   quantos    how many this village wants
//   tamanho    [length, depth] of the lot
//   nota       how good a free spot is; NaN refuses it
//   porque     the reasons, in words a person would use, with the numbers measured there
// Optional: folga, rua, desnivel, seco, molhado (what the lot tolerates), previa (cheap first look), vira (which way it faces),
// piso (its height), livre (how far trees keep away), nivela (false keeps the slope), planejar and depois (details once the spot is chosen), acesso (door of its path).
import { misturar } from './nucleo.js'
import { metros } from './povo.js'
import { NO } from './terra.js'
import { OFICIOS } from '../gerador/oficios.js'

const PEDRA = { granito: 'granito', xisto: 'xisto', calcario: 'calcário', arenito: 'arenito' }
const pct = (v) => `${Math.round(v * 100)}%`, um = (v) => v.toFixed(1).replace('.', ',')
const temTipo = (c, tipo) => c.lotes.find((t) => t.tipo === tipo)
const perto = (c, t, filtro) => c.lotes.filter((o) => o !== t && filtro(o)).map((o) => [Math.hypot(o.x - t.x, o.z - t.z), o]).sort((a, b) => a[0] - b[0])[0]
const CULTURAS = {
  trigo: { nome: 'Campo de trigo', plantas: ['trigo'], porque: (t) => `Trigo quer chão nem seco nem encharcado, e aqui a umidade é de ${pct(t.umido)}.` },
  horta: { nome: 'Horta', plantas: ['repolho', 'tomateiro', 'repolho'], porque: (t) => (t.agua && t.agua.d < 45 ? `Verdura se rega todo dia, e a água está a ${metros(t.agua.d)}.` : `Verdura precisa de cuidado todo dia, por isso fica a só ${metros(t.centro)} da praça.`) },
  flores: { nome: 'Campo de lavanda', plantas: ['lavanda', 'lavanda', 'girassol'], porque: (t) => `Lavanda não gosta de água, e a umidade aqui é de só ${pct(t.umido)}.` },
  pomar: { nome: 'Pomar', plantas: ['macieira'], porque: (t) => (t.desnivel > 1.7 ? `O terreno desce ${um(t.desnivel)} m: ruim de arar, mas as raízes das macieiras seguram a terra.` : `Com ${pct(t.umido)} de umidade, macieira cresce sem ninguém regar.`) },
  pasto: { nome: 'Pasto', plantas: [], porque: (t) => `O terreno desce ${um(t.desnivel)} m de uma ponta à outra: não dá para arar, mas dá para ovelha.` },
}

// Who would want this house most. Each trade gives a score and the reason behind it.
const DONOS = {
  pescador: (t, c) => { const a = t.agua, grande = a && (a.tipo === 'lago' || a.meia > 1.7), mar = c.v.mar < 60; return grande && a.d < 34 ? [3 - a.d * 0.05, `A água está a ${metros(a.d)} da porta: ${a.tipo === 'lago' ? a.nome : `o ${a.nome}`} tem fundo para peixe.`] : mar ? [1.1 - t.centro * 0.01, `O mar fica a uns ${metros(c.v.mar)} da vila.`] : null },
  padeiro: (t, c) => { const m = perto(c, t, (o) => o.tipo.startsWith('moinho')); return m ? [2.4 - m[0] * 0.025, `O moinho fica a ${metros(m[0])}: a farinha chega fresca.`] : null },
  taberneiro: (t, c) => (c.cruzes > 1 ? [2.6 - t.centro * 0.1, `Está a ${metros(t.centro)} da praça, onde ${c.cruzes} estradas se encontram e todo viajante para.`] : null),
  ferreiro: (t, c) => (t.rua?.tipo === 'estrada' ? [1.2 + Math.min(1.3, t.centro * 0.055), `Fica na estrada para ${t.rua.destino.nome}, a ${metros(t.centro)} da praça: perto dos cavalos e longe do resto, porque a forja solta faísca.`] : null),
  carpinteiro: (t) => (t.mata < 60 ? [2.3 - t.mata * 0.03, `A mata começa a ${metros(t.mata)}, e madeira é pesada de carregar.`] : null),
  oleiro: (t) => (t.agua && t.agua.d < 45 && t.serra < 0.3 ? [1.9 - t.agua.d * 0.025, `Pega o barro na margem, a ${metros(t.agua.d)}.`] : null),
  tecela: (t, c) => { const p = perto(c, t, (o) => o.cultura === 'pasto'); return p ? [2 - p[0] * 0.02, `As ovelhas pastam a ${metros(p[0])}: a lã vem de lá.`] : null },
  lavrador: (t, c) => { const p = perto(c, t, (o) => ['trigo', 'horta'].includes(o.cultura)); return p ? [2.1 - p[0] * 0.04, `A lavoura dele fica a ${metros(p[0])}.`] : null },
  apicultora: (t, c) => { const p = perto(c, t, (o) => ['flores', 'pomar'].includes(o.cultura)); return p ? [1.9 - p[0] * 0.025, `As abelhas trabalham no ${p[1].nome.toLowerCase()}, a ${metros(p[0])}.`] : null },
}

function cobrir(t, c) {
  const palha = t.casa.porte === 'baixa' && perto(c, t, (o) => o.cultura === 'trigo'), barro = t.agua && t.agua.d < 60 && t.serra < 0.35
  if (palha) { t.telhado = 'palha'; t.cobre = `O telhado é de palha: sobra do trigo colhido a ${metros(palha[0])}.` }
  else if (['granito', 'xisto'].includes(t.rocha) || !barro) { t.telhado = 'ardosia'; t.cobre = 'O telhado é de ardósia, pedra que abre em placas.' }
  else { t.telhado = 'telha'; t.cobre = 'O telhado é de telha: há barro na beira da água.' }
}

const porteDe = (c, n) => (c.portes ??= Array.from({ length: 24 }, (_, k) => { const h = (q) => misturar(c.v.i * 91 + c.v.j, k, q) / 4294967296, alta = k < 3 && c.v.casas > 6, baixa = k > c.v.casas * 0.55; return { porte: alta ? 'alta' : baixa ? 'baixa' : 'media', L: alta ? 5.4 + h(1) * 0.6 : baixa ? 4.8 + h(1) * 0.7 : 5.2 + h(1) * 0.8, D: alta ? 3.6 + h(2) * 0.5 : 3.3 + h(2) * 0.6, andar: alta ? 1.8 + h(3) * 0.3 : !baixa && h(3) < 0.5 ? 1.7 : 0 } }))[n]

export const REGRAS = [
  {
    nome: 'poço', ancora: 'praça', folga: 0.3, rua: -99, desnivel: 2, nivela: false,
    quantos: () => 1, tamanho: () => [2, 2], nota: (t) => -t.centro,
    planejar(t) { t.nome = 'Poço' },
    porque: (t, c) => [c.v.agua ? `Dá água limpa no meio da vila, sem descer os ${metros(c.v.agua.d)} até ${c.v.agua.tipo === 'lago' ? 'a' : 'o'} ${c.v.agua.nome}.` : 'Não há rio perto: toda a água da vila sai daqui.', 'Fica no centro da praça para servir todas as casas por igual.'],
  },
  {
    nome: 'barraca', ancora: 'praça', folga: 0.25, rua: -99, desnivel: 2, nivela: false, vira: (t, c) => Math.atan2(c.v.x - t.x, c.v.z - t.z),
    quantos: (v, c) => (v.casas > 7 ? Math.min(3, c.cruzes - 1) : 0), tamanho: () => [2.8, 1.9],
    // Stalls leave the way of the carts free.
    nota: (t, c) => { let d = 9; for (const q of c.entradas) for (const p of q.pts) d = Math.min(d, Math.hypot(p[0] - t.x, p[1] - t.z)); return d < 1.5 || t.centro < 2.3 ? NaN : d * 0.1 - t.centro * 0.1 },
    planejar(t) { t.nome = 'Barraca da feira' },
    porque: (t, c) => [`${c.cruzes} estradas chegam à praça: quem passa compra aqui.`, 'Fica na beira da praça para deixar o caminho das carroças livre.'],
  },
  {
    nome: 'moinho d’água', ancora: 'margem', afasta: 2.35, folga: 0.5, rua: 0.2, molhado: true, desnivel: 2.6,
    quantos: (v) => (v.casas > 5 ? 1 : 0), tamanho: () => [4.7, 4.5],
    previa: (t) => (t.trecho.fluxo < 8 || t.meia < 1.25 ? false : 0), teto: 9,
    nota: (t, c) => (t.centro > c.alcance + 34 || t.alt - t.nivel > 2.4 ? NaN : Math.min(1.5, t.trecho.fluxo * 0.03) + Math.min(1, t.queda * 9) - t.centro * 0.035 - t.desnivel * 0.2),
    piso: (t) => t.nivel + 0.25, acesso: (t) => [-t.L / 2 - 0.6, 0.8],
    porque: (t) => [`A roda precisa de correnteza, e aqui o ${t.trecho.nome} junta a chuva de ${Math.round((t.trecho.fluxo * NO * NO) / 10000)} hectares.`, `Fica a ${metros(t.centro)} da praça, o trecho bom mais perto das casas.`],
  },
  {
    nome: 'igreja', ancora: 'entorno', folga: 1.2, desnivel: 2.4,
    quantos: (v) => (v.casas > 7 ? 1 : 0), tamanho: () => [11.8, 5.9],
    nota: (t, c) => (t.centro < 9 ? NaN : (t.alt - c.v.y) * 0.35 - t.centro * 0.06 - t.desnivel * 0.25), acesso: (t) => [4.1, t.D / 2 + 0.3],
    planejar(t, c) { t.nome = 'Igreja'; t.acima = t.alt - c.v.y },
    porque: (t, c) => [t.acima > 0.5 ? `É o ponto alto perto da praça: ${t.acima.toFixed(1).replace('.', ',')} m acima dela, para o sino chegar longe.` : `Fica a ${metros(t.centro)} da praça, no maior terreno livre em volta dela.`, `Só vila com mais de 7 casas constrói igreja. Aqui são ${c.lotes.filter((o) => o.tipo === 'casa').length}.`],
  },
  {
    nome: 'casa', ancora: 'rua', recuo: 0.55, desnivel: 1.8,
    quantos: (v) => v.casas,
    tamanho(c, n) { const p = porteDe(c, n), b = p.andar ? 1.15 : 0.78; return [p.L + b, p.D + b] },
    previa: (t, c) => -Math.max(0, t.s - c.v.r) * 0.09, teto: 0.4,
    nota: (t) => -t.desnivel * 0.45 - (t.agua && t.agua.d < 4 ? 0.8 : 0),
    planejar(t, c, n) { t.casa = porteDe(c, n); t.nome = 'Casa' },
    // The new ones alternate: a timber floor over the stone, then a low cottage.
    porteNovo(c, n) { const p = porteDe(c, c.v.casas + n); return n % 2 ? p : { ...p, porte: 'media', andar: 1.75 } },
    // Trades are handed out once everything else stands, best match first.
    depois(c) {
      const casas = c.lotes.filter((t) => t.tipo === 'casa'), pares = []
      for (const t of casas) for (const [k, quer] of Object.entries(DONOS)) { const q = quer(t, c); if (q && q[0] > 0.35) pares.push([q[0], k, t, q[1]]) }
      pares.sort((a, b) => b[0] - a[0])
      const vagos = Math.max(2, Math.round(casas.length * 0.75)), usados = new Set()
      for (const [, k, t, motivo] of pares) { if (t.oficio || usados.has(k) || usados.size >= vagos) continue; t.oficio = k; t.motivo = motivo; t.nome = OFICIOS[k].nome; usados.add(k) }
      for (const t of casas) cobrir(t, c)
    },
    // A house raised later, one at a time: whichever free trade would want it most, and the roof the land around it gives.
    destinar(t, c) {
      const usados = new Set(c.lotes.map((o) => o.oficio)), quer = Object.entries(DONOS).filter(([k]) => !usados.has(k)).map(([k, f]) => [f(t, c), k]).filter(([q]) => q && q[0] > 0.35).sort((a, b) => b[0][0] - a[0][0])[0]
      if (quer) { t.oficio = quer[1]; t.motivo = quer[0][1]; t.nome = OFICIOS[quer[1]].nome }
      cobrir(t, c)
    },
    porque: (t) => [t.motivo ?? (t.rua.tipo === 'estrada' ? `Dá de frente para a estrada que vai a ${t.rua.destino.nome}.` : 'Dá de frente para a viela, que acompanha o morro sem subir.'), `As paredes são de ${PEDRA[t.rocha]}, a pedra deste chão.`, t.cobre],
  },
  {
    nome: 'moinho de vento', ancora: 'alto', folga: 3.4, reserva: 2, livre: 4.5, desnivel: 1.9,
    quantos: (v, c) => (v.casas > 7 || (v.casas > 5 && !temTipo(c, 'moinho d’água')) ? 1 : 0), tamanho: () => [5, 5],
    // The wind that brings the rain comes from the west, so the sails face it.
    vira: () => -Math.PI / 2,
    nota(t, c) { let v = 0; for (let k = 0; k < 8; k++) v += c.terra.macro(t.x + Math.cos(k * 0.785) * 28, t.z + Math.sin(k * 0.785) * 28) / 8; t.acima = c.terra.macro(t.x, t.z) - v; return c.terra.bosque(t.x - 10, t.z) > 0.55 && t.centro > c.alcance + 10 ? NaN : Math.min(3, t.acima) * 0.9 + (t.alt - c.v.y) * 0.12 - t.centro * 0.018 },
    acesso: (t) => [0, t.D / 2 + 0.4],
    porque: (t, c) => [t.acima > 0.4 ? `É um topo: fica ${t.acima.toFixed(1).replace('.', ',')} m acima do que está em volta, sem nada para cortar o vento.` : `É o lugar mais aberto a ${metros(t.centro)} da praça.`, 'As pás olham para o oeste, de onde vêm o vento e a chuva.', temTipo(c, 'moinho d’água') ? 'A vila é grande: só a roda do rio não dá conta da farinha.' : 'Não há rio forte por perto para uma roda, então quem mói é o vento.'],
  },
  {
    nome: 'cais', ancora: 'beira', molhado: true, folga: 0.6, desnivel: 3, reserva: 0.6, nivela: false,
    quantos: () => 1, tamanho: () => [1.5, 5.4],
    nota: (t, c) => (t.centro > c.alcance + 48 ? NaN : -t.centro * 0.05), piso: (t) => t.nivel + 0.42, acesso: (t) => [0, -t.D / 2 - 0.2],
    planejar(t) { t.nome = 'Cais' },
    porque: (t) => [`É o ponto da ${t.lago ? 'lagoa' : 'costa'} mais perto da praça: ${metros(t.centro)}.`, 'Aqui a margem é seca até a beira e o barco não encalha.'],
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
      t.nome = CULTURAS[t.cultura].nome
      t.muro = ['granito', 'xisto'].includes(t.rocha) || t.mata > 60
    },
    porque: (t) => [CULTURAS[t.cultura].porque(t), t.muro ? `A cerca é de pedra solta: ${PEDRA[t.rocha]} tirado do próprio campo na hora de arar.` : `A cerca é de madeira: a mata fica a ${metros(t.mata)}.`],
  },
  {
    nome: 'feno', ancora: 'campo', folga: 0.35, rua: 0.7, desnivel: 1, quantos: (v, c) => Math.min(3, c.lotes.filter((t) => t.cultura === 'trigo').length + 1), tamanho: () => [2, 2],
    nota: (t, c) => { const p = perto(c, t, (o) => ['trigo', 'pasto'].includes(o.cultura)); return p ? 1 - p[0] * 0.06 : NaN },
    planejar(t) { t.nome = 'Monte de feno' },
    porque: (t, c) => { const p = perto(c, t, (o) => ['trigo', 'pasto'].includes(o.cultura)); return [`Guarda o capim seco ao lado do ${p[1].nome.toLowerCase()}, a ${metros(p[0])}.`] },
  },
  {
    nome: 'placa', ancora: 'rua', recuo: 0.15, folga: 0.3, rua: 0.05, desnivel: 0.8,
    quantos: (v, c) => (c.cruzes > 1 ? c.cruzes : 0), tamanho: () => [0.7, 0.7],
    previa: (t, c) => (t.rua.tipo !== 'estrada' || c.lotes.some((o) => o.tipo === 'placa' && o.rua.estrada === t.rua.estrada) ? false : 0), teto: 9,
    nota: (t, c) => -Math.abs(t.s - c.v.r - 4) * 0.2,
    planejar(t) { t.nome = `Placa para ${t.rua.destino.nome}` },
    porque: (t) => [`Aponta para ${t.rua.destino.nome}, a ${metros(t.rua.estrada.comp)} de caminhada.`],
  },
]
export { CULTURAS, PEDRA }
