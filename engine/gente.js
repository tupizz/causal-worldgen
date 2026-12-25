// Who lives in a village and how each one spends the day: out of the door, to where the trade is, back with something in their hands,
// a word with a neighbour, a rest, and home to sleep. The day is one for all (`hora.js`) and a loop of segments, so where somebody is
// follows from the clock alone.
import { sorteioEm } from './nucleo.js'
import { paraFora, paraDentro, metros, portaDoCampo } from './povo.js'
import { noTronco } from './tronco.js'
import { criarChao, porta } from './andar.js'
import { DIA, segundoDe } from './hora.js'
import { sonoDaCasa, quemVigia } from './noite.js'

// Each trade as it is said of a man and of a woman.
// Said of a man, of a woman, and in English of either.
const NOMES = { padeiro: ['Padeiro', 'Padeira', 'Baker'], ferreiro: ['Ferreiro', 'Ferreira', 'Smith'], carpinteiro: ['Carpinteiro', 'Carpinteira', 'Carpenter'], pescador: ['Pescador', 'Pescadora', 'Fisher'], taberneiro: ['Taberneiro', 'Taberneira', 'Innkeeper'], oleiro: ['Oleiro', 'Oleira', 'Potter'], tecela: ['Tecelão', 'Tecelã', 'Weaver'], lavrador: ['Lavrador', 'Lavradora', 'Farmer'], apicultora: ['Apicultor', 'Apicultora', 'Beekeeper'], pedreiro: ['Pedreiro', 'Pedreira', 'Mason'], lenhador: ['Lenhador', 'Lenhadora', 'Woodcutter'] }
const nome = (diz, papel, fem, idade) => (idade === 'crianca' ? (fem ? diz('Menina', 'Girl') : diz('Menino', 'Boy')) : idade === 'idoso' ? (fem ? diz('Avó', 'Grandmother') : diz('Avô', 'Grandfather')) : NOMES[papel] ? diz(NOMES[papel][fem ? 1 : 0], NOMES[papel][2]) : fem ? diz('Moradora', 'Villager') : diz('Morador', 'Villager'))
export const andamento = (p) => 1.2 * p.vel * (p.idade === 'crianca' ? 1.1 : p.idade === 'idoso' ? 0.7 : 1)

// A way as [x, y, z] corners, measured from the middle of the village.
export function pontos(chao, v, lista) {
  const r = []
  for (let i = 0; i < lista.length; i++) {
    const [x, z] = lista[i], a = lista[i - 1], k = a ? Math.ceil(Math.hypot(x - a[0], z - a[1]) / 1.4) : 1
    for (let q = 1; q <= k; q++) { const u = a ? a[0] + ((x - a[0]) * q) / k : x, w = a ? a[1] + ((z - a[1]) * q) / k : z; r.push(u - v.x, chao.altura(u, w), w - v.z) }
  }
  return Float32Array.from(r)
}
export const comprimento = (p) => { let c = 0; for (let i = 3; i < p.length; i += 3) c += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1]); return c }
// A walk cut in two at a part of its length.
function partir(q, f) {
  const p = q.p, alvo = comprimento(p) * f
  let feito = 0, i = 3
  for (; i < p.length - 3; i += 3) { const d = Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1]); if (feito + d >= alvo) break; feito += d }
  const d = Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1]) || 1, k = Math.min(1, (alvo - feito) / d), meio = [0, 1, 2].map((e) => p[i - 3 + e] + (p[i + e] - p[i - 3 + e]) * k)
  return [{ ...q, p: Float32Array.from([...p.slice(0, i), ...meio]), dur: q.dur * f }, { ...q, p: Float32Array.from([...meio, ...p.slice(i)]), dur: q.dur * (1 - f) }]
}
// Where somebody is at a time inside a list of segments that follow one another.
export function amostra(segs, t) {
  let a = 0, b = segs.length - 1
  while (a < b) { const m = (a + b + 1) >> 1; if (segs[m].t0 <= t) a = m; else b = m - 1 }
  const s = segs[a], p = s.p, n = p.length / 3, f = Math.min(1, Math.max(0, (t - s.t0) / (s.t1 - s.t0 || 1)))
  let x = p[0], y = p[1], z = p[2], dx = 0, dz = 0, feito = 0
  if (n > 1) {
    let falta = f * (s.comp ??= comprimento(p))
    feito = falta
    for (let i = 1; i < n; i++) {
      const o = i * 3, d = Math.hypot(p[o] - p[o - 3], p[o + 1] - p[o - 2], p[o + 2] - p[o - 1])
      if (falta <= d || i === n - 1) { const k = d ? Math.min(1, falta / d) : 1; x = p[o - 3] + (p[o] - p[o - 3]) * k; y = p[o - 2] + (p[o + 1] - p[o - 2]) * k; z = p[o - 1] + (p[o + 2] - p[o - 1]) * k; dx = p[o] - p[o - 3]; dz = p[o + 2] - p[o - 1]; break }
      falta -= d
    }
  }
  const ang = s.olha ? Math.atan2(s.olha[0] - x, s.olha[1] - z) : dx || dz ? Math.atan2(dx, dz) : 0
  return { x, y, z, ang, s, andou: s.anda ? feito : 0 }
}

export function criarGente({ semente, terra, povo, mato, diz: d }) {
  return (v) => {
    const chao = criarChao({ terra, povo, mato }, v), { plano } = chao, { lotes } = plano, s = sorteioEm(semente, 61, v.i, v.j)
    const casas = lotes.filter((t) => t.tipo === 'casa')
    // --- who lives where ---
    const gente = []
    let semOficio = 0
    // Men and women in every trade, drawn apart so that nothing else about the village changes.
    const sg = sorteioEm(semente, 67, v.i, v.j)
    const morar = (t, desde) => {
      const id = () => Math.floor(s.r() * 1e6), papel = t.oficio ?? ['pedreiro', 'lenhador', 'morador'][Math.min(2, semOficio++)], fem = t.oficio || semOficio < 3 ? sg.chance(0.5) : s.chance(0.6)
      gente.push({ id: id(), papel, fem, idade: 'adulto', casa: t, desde, vel: s.entre(0.9, 1.12) })
      const q = s.r()
      if (q < 0.55) { const idade = q < 0.34 ? 'crianca' : 'idoso', f = s.chance(0.5); gente.push({ id: id(), papel: idade, fem: f, idade, casa: t, desde, vel: s.entre(0.9, 1.1) }) }
    }
    for (const t of casas) morar(t, 0)
    const antigos = gente.length
    for (const t of plano.futuros) morar(t, t.futuro)
    for (const p of gente) p.nome = nome(d, p.papel, p.fem, p.idade)

    // --- places people need ---
    const de = (p, lista) => lista.filter((t) => t !== p.casa).sort((a, b) => Math.hypot(a.x - p.casa.x, a.z - p.casa.z) - Math.hypot(b.x - p.casa.x, b.z - p.casa.z))[0]
    const tipo = (p, ...q) => de(p, lotes.filter((t) => q.includes(t.tipo))), cultura = (p, ...q) => de(p, lotes.filter((t) => q.includes(t.cultura))), dono = (p, o) => de(p, casas.filter((t) => t.oficio === o))
    const agua = terra.aguaPerto(v.x, v.z, 75)
    // A dry step from the water, on the village side.
    const margem = (() => {
      if (!agua) return null
      const g = agua.lago, ax = g ? g.x : agua.x, az = g ? g.z : agua.z
      for (let d = 0; d < 90; d += 0.5) { const x = ax + ((v.x - ax) / Math.hypot(v.x - ax, v.z - az)) * d, z = az + ((v.z - az) / Math.hypot(v.x - ax, v.z - az)) * d; if (chao.pesar(x, z)) return { x, z, agua: [ax, az], nome: agua.nome } }
      return null
    })()
    const troncos = [...chao.troncos.values()].flat()
    const junto = (p, rocha) => troncos.filter((q) => (q.sp === 'rochedo') === rocha).sort((a, b) => Math.hypot(a.x - p.casa.x, a.z - p.casa.z) - Math.hypot(b.x - p.casa.x, b.z - p.casa.z))[0]
    const banco = (k) => { for (let i = 0; i < 40; i++) { const g = k * 2.4 + i * 0.7, d = v.r + 0.6 + (i % 4) * 0.7, x = v.x + Math.cos(g) * d, z = v.z + Math.sin(g) * d; if (chao.pesar(x, z) && chao.pesar(x + 0.9, z)) return [x, z] } return [v.x + v.r, v.z] }

    // --- errands: where to, what is done there and what comes back in the hands ---
    const oficina = (p) => { const k = p.id % 2 ? 1 : -1; return { ali: paraFora(p.casa, k * 1.25, p.casa.D / 2 + 0.75), olha: paraFora(p.casa, k * 1.25, p.casa.D / 2 + 2) } }
    const lugar = (t, extra) => t && { ali: chao.emSeco(porta(t)), olha: [t.x, t.z], ...extra }
    const naArvore = (p, rocha) => { const q = junto(p, rocha); return q && noTronco(chao, v, q, rocha, p.casa.x > q.x ? 1 : -1) }
    const beira = () => margem && { ali: [margem.x, margem.z], olha: margem.agua }
    const dentro = (t) => t && { ali: paraFora(t, ((t.ordem % 3) - 1) * 1.2, portaDoCampo(t) * (t.D / 2 - 1.3)), via: porta(t), olha: paraFora(t, 0, 0), campo: t }
    const casaDe = (p) => p.casa
    // [place, seconds there, gesture, going, there, coming back, carried there, carried back]
    const DIAS = {
      padeiro: (p) => [[lugar(tipo(p, 'moinho d’água', 'moinho de vento')), 8, 'olhar', d('Vai ao moinho buscar farinha.', 'Goes to the mill for flour.'), d('Enche o saco de farinha no moinho.', 'Fills the flour sack at the mill.'), d('Volta com a farinha para o pão.', 'Comes back with flour for the bread.'), null, 'saco'], [oficina(p), 30, 'amassar', d('Volta à padaria.', 'Goes back to the bakery.'), d('Amassa o pão: a vila come o que sai deste forno.', 'Kneads the bread: the village eats what comes out of this oven.')], [lugar(dono(p, 'taberneiro') ?? tipo(p, 'barraca', 'poço')), 9, 'conversar', d('Leva pão fresco para quem não tem forno.', 'Takes fresh bread to those who have no oven.'), d('Entrega o pão.', 'Hands over the bread.'), d('Volta para acender o forno.', 'Goes back to light the oven.'), 'pao']],
      ferreiro: (p) => [[oficina(p), 34, 'martelar', d('Volta à forja.', 'Goes back to the forge.'), d('Bate o ferro: pregos e dobradiças para as casas novas.', 'Hammers iron into nails and hinges for the new houses.')], [lugar(tipo(p, 'poço')), 7, 'tirar', d('Vai ao poço: o ferro quente se esfria na água.', 'Goes to the well: hot iron is cooled in water.'), d('Puxa água do poço.', 'Draws water from the well.'), d('Leva o balde para a forja.', 'Carries the bucket to the forge.'), 'balde', 'balde'], [lugar(dono(p, 'lavrador') ?? dono(p, 'carpinteiro') ?? tipo(p, 'igreja', 'barraca')), 8, 'conversar', d('Leva uma ferramenta que consertou.', 'Takes back a tool after mending it.'), d('Devolve a ferramenta ao dono.', 'Returns the tool to its owner.'), d('Volta para a forja.', 'Goes back to the forge.'), 'ferramenta']],
      carpinteiro: (p) => [[naArvore(p, false), 16, 'rachar', d('Vai à mata buscar um tronco.', 'Goes to the forest for a log.'), d('Corta o tronco que vai virar viga.', 'Cuts the log that will become a beam.'), d('Traz o tronco no ombro.', 'Brings the log home on one shoulder.'), null, 'tora'], [oficina(p), 30, 'serrar', d('Volta à carpintaria.', 'Goes back to the workshop.'), d('Serra tábuas para portas e janelas.', 'Saws boards for doors and windows.')], [lugar(tipo(p, 'igreja', 'barraca')), 14, 'martelar', d('Vai consertar o que quebrou na vila.', 'Goes to repair what has broken in the village.'), d('Conserta os bancos.', 'Mends the benches.'), d('Volta para a oficina.', 'Goes back to the workshop.'), 'tabuas']],
      pescador: (p) => [[lugar(tipo(p, 'cais')) ?? beira(), 46, 'pescar', d('Vai pescar.', 'Goes fishing.'), d('Pesca: hoje o peixe da vila depende dele.', 'Fishes: today the village’s fish depends on this.'), d('Volta com os peixes.', 'Comes back with the fish.'), 'vara', 'peixe'], [lugar(dono(p, 'taberneiro') ?? tipo(p, 'barraca', 'poço')), 8, 'conversar', d('Leva peixe para vender.', 'Takes fish to sell.'), d('Troca o peixe por pão e conversa.', 'Trades the fish for bread and a chat.'), d('Volta para casa.', 'Heads home.'), 'peixe'], [oficina(p), 18, 'fiar', d('Volta para remendar a rede.', 'Goes back to mend the net.'), d('Remenda a rede que rasgou nas pedras.', 'Mends the net that tore on the rocks.')]],
      oleiro: (p) => [[beira(), 16, 'cavar', d('Vai à margem buscar barro.', 'Goes to the bank for clay.'), d('Cava o barro bom, que só há na beira.', 'Digs the good clay, found only at the water’s edge.'), d('Carrega o barro para a olaria.', 'Carries the clay to the pottery.'), null, 'barro'], [oficina(p), 32, 'moldar', d('Volta à olaria.', 'Goes back to the pottery.'), d('Molda potes e telhas com o barro.', 'Shapes pots and roof tiles from the clay.')], [lugar(tipo(p, 'barraca', 'poço')), 10, 'conversar', d('Leva potes para a feira.', 'Takes pots to the market.'), d('Vende um pote.', 'Sells a pot.'), d('Volta à olaria.', 'Goes back to the pottery.'), 'pote']],
      tecela: (p) => [[lugar(cultura(p, 'pasto')), 14, 'colher', d('Vai ao pasto buscar lã.', 'Goes to the pasture for wool.'), d('Recolhe a lã das ovelhas na porteira.', 'Collects the sheep’s wool at the gate.'), d('Volta com a lã no cesto.', 'Comes back with the wool in a basket.'), 'cesto', 'la'], [oficina(p), 36, 'fiar', d('Volta à tecelagem.', 'Goes back to the loom.'), d('Fia a lã para os panos do inverno.', 'Spins wool for the winter cloth.')], [lugar(tipo(p, 'barraca', 'igreja', 'poço')), 10, 'conversar', d('Leva pano para vender.', 'Takes cloth to sell.'), d('Mostra o pano novo.', 'Shows off the new cloth.'), d('Volta à tecelagem.', 'Goes back to the loom.'), 'pano']],
      lavrador: (p) => [[dentro(cultura(p, 'trigo', 'horta')), 48, 'capinar', d('Vai cuidar da lavoura.', 'Goes to tend the crops.'), d('Capina entre as fileiras, antes que o mato tome a comida.', 'Hoes between the rows before the weeds take the food.'), d('Volta com o que colheu.', 'Comes back with the harvest.'), 'enxada', 'cesto'], [oficina(p), 12, 'colher', d('Volta para casa.', 'Heads home.'), d('Separa as sementes para o ano que vem.', 'Sorts seed for next year.')], [dentro(cultura(p, 'horta', 'trigo', 'flores')), 30, 'cavar', d('Vai abrir os regos da água.', 'Goes to open the water furrows.'), d('Abre um rego para a água chegar às raízes.', 'Opens a furrow so the water reaches the roots.'), d('Volta da lavoura.', 'Comes back from the fields.'), 'enxada']],
      apicultora: (p) => [[dentro(cultura(p, 'flores', 'pomar')) ?? lugar(cultura(p, 'flores', 'pomar')), 30, 'colher', d('Vai olhar as colmeias junto das flores.', 'Goes to check the hives by the flowers.'), d('Tira o mel sem assustar as abelhas.', 'Takes the honey without alarming the bees.'), d('Volta com o pote de mel.', 'Comes back with a pot of honey.'), null, 'pote'], [oficina(p), 26, 'moldar', d('Volta para casa.', 'Heads home.'), d('Separa o mel da cera.', 'Separates honey from wax.')], [lugar(dono(p, 'taberneiro') ?? tipo(p, 'barraca', 'poço')), 9, 'conversar', d('Leva mel para trocar.', 'Takes honey to trade.'), d('Troca mel por farinha.', 'Trades honey for flour.'), d('Volta para as abelhas.', 'Goes back to the bees.'), 'pote']],
      taberneiro: (p) => [[lugar(tipo(p, 'poço')), 8, 'tirar', d('Vai ao poço buscar água.', 'Goes to the well for water.'), d('Puxa água para os viajantes.', 'Draws water for travellers.'), d('Volta com o balde cheio.', 'Comes back with a full bucket.'), 'balde', 'balde'], [oficina(p), 40, 'servir', d('Volta à taberna.', 'Goes back to the tavern.'), d('Serve quem chega pela estrada.', 'Serves whoever comes in off the road.')], [lugar(dono(p, 'padeiro') ?? tipo(p, 'barraca')), 8, 'conversar', d('Vai à padaria buscar pão.', 'Goes to the bakery for bread.'), d('Pede pão para os viajantes.', 'Asks for bread for the travellers.'), d('Volta à taberna com o pão.', 'Comes back to the tavern with the bread.'), null, 'pao']],
      pedreiro: (p) => [[naArvore(p, true) ?? beira(), 22, 'quebrar', d('Vai buscar pedra.', 'Goes for stone.'), d('Parte a pedra em blocos para as próximas paredes.', 'Splits stone into blocks for the next walls.'), d('Traz um bloco de pedra.', 'Brings back a block of stone.'), 'marreta', 'pedra'], [oficina(p), 26, 'martelar', d('Volta para casa.', 'Heads home.'), d('Acerta as faces das pedras para assentarem firmes.', 'Dresses the stone faces so they sit firm.')]],
      lenhador: (p) => [[naArvore(p, false), 24, 'rachar', d('Vai à mata cortar lenha.', 'Goes to the forest to cut firewood.'), d('Corta um galho seco: ninguém passa o inverno sem lenha.', 'Cuts a dry branch: nobody gets through winter without firewood.'), d('Traz a lenha nas costas.', 'Brings the firewood home on their back.'), 'machado', 'lenha'], [oficina(p), 26, 'rachar', d('Volta para casa.', 'Heads home.'), d('Racha a lenha em achas.', 'Splits the firewood.')]],
      morador: (p) => [[lugar(tipo(p, 'poço')), 8, 'tirar', d('Vai ao poço buscar água.', 'Goes to the well for water.'), d('Puxa água do poço.', 'Draws water from the well.'), d('Leva a água para casa.', 'Carries the water home.'), 'balde', 'balde'], [lugar(casaDe(p)), 18, 'varrer', d('Volta para casa.', 'Heads home.'), d('Varre a soleira.', 'Sweeps the doorstep.')], [dentro(cultura(p, 'horta', 'trigo')), 26, 'colher', d('Vai ajudar na horta.', 'Goes to help in the garden.'), d('Colhe o que já está maduro.', 'Picks whatever is ripe.'), d('Volta com o cesto.', 'Comes back with the basket.'), 'cesto', 'cesto']],
      idoso: (p) => [[{ ali: banco(p.id % 17), olha: [v.x, v.z] }, 36, 'sentar', d('Vai devagar até a praça.', 'Walks slowly to the square.'), d('Senta na praça e vê a vila crescer.', 'Sits in the square and watches the village grow.'), d('Volta para casa.', 'Heads home.')], [lugar(casaDe(p)), 30, 'sentar', d('Volta para a porta.', 'Goes back to the doorway.'), d('Toma sol na porta de casa.', 'Sits in the sun by the door.')]],
      crianca: (p) => [[{ ali: banco((p.id % 5) + 3), olha: [v.x, v.z], roda: true }, 40, 'brincar', d('Corre para a praça.', 'Runs to the square.'), d('Brinca de pega na praça.', 'Plays tag in the square.'), d('Volta correndo para casa.', 'Runs back home.')], [lugar(tipo(p, 'poço')), 14, 'olhar', d('Vai ver o poço.', 'Goes to look at the well.'), d('Joga pedrinhas e escuta o fundo.', 'Drops pebbles and listens for the bottom.'), d('Volta para casa.', 'Heads home.')]],
    }

    // --- chats: neighbours two by two, at the same hour ---
    const encontro = new Map(), falantes = gente.slice(0, antigos).filter((p) => p.idade !== 'crianca').sort(() => s.r() - 0.5)
    for (let i = 0; i + 1 < falantes.length; i += 2) {
      const [x, z] = banco(20 + i), quando = s.entre(segundoDe(10), segundoDe(16))
      falantes.slice(i, i + 2).forEach((p, k) => encontro.set(p, { ali: [x + k * 0.95 - 0.45, z], olha: [x + (k ? -0.45 : 0.5), z], quando, com: falantes[i + 1 - k] }))
    }

    const seg = (p, anda, dur, extra) => ({ p, anda, dur, ...extra })
    // Field work is done from between two rows, facing them: the hoe lands on the second one ahead, the hand on the first.
    const LAVRA = { capinar: [1.5, 0.05], cavar: [1.5, 0.03], colher: [0.5, 0.22] }
    function entreFileiras(l, g) {
      const t = l.campo, e = t.cultura === 'trigo' ? 0.46 : 0.56, D = t.D / 2 - 0.55, [u, w0] = paraDentro(t, ...l.ali)
      const w = -D + (Math.round((w0 + D) / e - 0.5) + 0.5) * e, para = w > 0 ? -1 : 1, [n, alto] = LAVRA[g], olha = paraFora(t, u, w + para * e * n)
      return { ...l, ali: paraFora(t, u, w), olha, toca: [olha[0] - v.x, chao.altura(...olha) + alto, olha[1] - v.z] }
    }
    function viagem(p, lugarDe, dur, g, ida, la, volta, leva, traz) {
      if (!lugarDe) return null
      if (lugarDe.campo && LAVRA[g]) lugarDe = entreFileiras(lugarDe, g)
      const casa = porta(p.casa), meio = lugarDe.via ?? null, a = meio ? chao.caminho(casa, meio) : chao.caminho(casa, lugarDe.ali)
      if (!a) return null
      // Into a field: up to the gate by the path, then through it.
      const ida1 = meio ? [...a, meio, lugarDe.ali] : [...a, lugarDe.ali], trilha = pontos(chao, v, [casa, ...ida1]), comp = comprimento(trilha), anda = comp / andamento(p)
      const fim = trilha.slice(-3), olho = [lugarDe.olha[0] - v.x, lugarDe.olha[1] - v.z], volta1 = Float32Array.from({ length: trilha.length }, (_, i) => trilha[trilha.length - 3 - Math.floor(i / 3) * 3 + (i % 3)])
      let parado = fim
      // Children run in a ring while they play, or up and down as much of it as is free: a wall may stand in the middle of it.
      if (lugarDe.roda) {
        const l = [fim], chaoDe = (p) => [p[0] + v.x, p[2] + v.z], livre = (p, q) => chao.reta(chaoDe(p), chaoDe(q))
        for (let k = 0; k <= 24; k++) { const w = (k / 8) * 6.283, x = fim[0] + Math.cos(w) * 1.1 - 1.1, z = fim[2] + Math.sin(w) * 1.1, q = [x, 0, z]; if (livre(l.at(-1), q)) l.push([x, chao.altura(...chaoDe(q)), z]) }
        // Back the way they came, as far as needed to see the spot they started from.
        for (let k = l.length - 1; k > 0 && !livre(fim, l.at(-1)); ) l.push(l[--k])
        parado = Float32Array.from([...l, fim].flatMap((p) => [...p]))
      }
      const longe = metros(comp)
      return [seg(trilha, true, anda, { f: d(`${ida.slice(0, -1)}, a ${longe} de casa.`, `${ida.slice(0, -1)}, ${longe} from home.`), c: leva }), seg(parado, !!lugarDe.roda && parado.length > 6, dur, { g, f: la, olha: lugarDe.roda ? null : olho, t: lugarDe.toca, c: leva && !traz ? leva : null }), seg(volta1, true, anda, { f: volta ?? d('Volta para casa.', 'Heads home.'), c: traz ?? null })]
    }

    // --- the night: who is up, and why ---
    // Each segment out in the dark says its reason (`motivo`) and carries a light (`luz`).
    const soma = (b) => b.reduce((a, q) => a + q.dur, 0), deNoite = (motivo, b) => b?.map((q) => ({ ...q, motivo, luz: true }))
    // The round: from door to door around the village and back, looking at each.
    function ronda(p, dura) {
      const todos = [lotes.find((t) => t.tipo === 'igreja'), lotes.find((t) => t.tipo === 'poço'), ...[...casas].sort((a, b) => b.centro - a.centro).slice(0, 3), lotes.find((t) => t.tipo.startsWith('moinho'))].filter((t) => t && t !== p.casa)
      // As many doors as fit in the time there is.
      for (let n = todos.length; n; n--) { const r = rodear(p, todos.slice(0, n)); if (r && soma(r) <= dura) return r }
      return null
    }
    function rodear(p, marcos) {
      const volta = marcos.map((t) => [Math.atan2(t.z - v.z, t.x - v.x), t]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), segs = []
      let aqui = porta(p.casa)
      const ir = (onde, f) => { const a = chao.caminho(aqui, onde); if (!a) return false; const l = pontos(chao, v, [aqui, ...a, onde]); segs.push(seg(l, true, comprimento(l) / andamento(p), { f, c: null })); aqui = onde; return true }
      for (const t of volta) if (ir(porta(t), d('Faz a ronda com a lanterna: nesta noite a vila dorme e alguém vigia.', 'Makes the round with a lantern: the village sleeps and somebody keeps watch.'))) segs.push(seg(segs.at(-1).p.slice(-3), false, 5, { g: 'olhar', olha: [t.x - v.x, t.z - v.z], f: d('Para e escuta: quer ter certeza de que nenhum fogo ficou aceso.', 'Stops and listens, to be sure no fire was left burning.') }))
      return segs.length && ir(porta(p.casa), d('Volta da ronda para se aquecer um pouco.', 'Comes back from the round to warm up a little.')) ? deNoite('ronda', segs) : null
    }
    // [from this hour, until this one, what fills it]
    const NOITES = {
      padeiro: (p, { levanta }) => [levanta + 0.4, levanta + 2.6, (dur) => deNoite('forno', viagem(p, oficina(p), dur, 'amassar', d('Sai para acender o forno antes do sol.', 'Goes out to light the oven before the sun.'), d('Acende o forno e amassa: o pão tem de estar pronto quando a vila acordar.', 'Lights the oven and kneads: the bread must be ready when the village wakes.'), d('O pão está no forno: entra um pouco.', 'The bread is in the oven: goes in for a while.')))],
      taberneiro: (p, { deita }) => [19.8, deita - 0.5, (dur) => deNoite('taberna', viagem(p, oficina(p), dur, 'servir', d('Volta para receber quem chega de noite.', 'Goes back to receive whoever comes in at night.'), d('Espera com a luz acesa: ainda pode chegar alguém pela estrada.', 'Waits with the light on: somebody may still come in off the road.'), d('Fecha a taberna e vai dormir.', 'Closes the tavern and goes to bed.')))],
      pescador: (p, { deita }) => (p.id % 3 ? [19.8, Math.max(24.8, deita), (dur) => deNoite('pesca', viagem(p, lugar(tipo(p, 'cais')) ?? beira(), dur, 'pescar', d('Vai pescar com a lanterna.', 'Goes fishing with a lantern.'), d('Pesca à noite: a luz da lanterna chama os peixes.', 'Fishes at night: the light of the lantern draws the fish.'), d('Volta com os peixes da noite.', 'Comes back with the night’s fish.'), 'vara', 'peixe'))] : null),
    }
    const vigia = quemVigia(gente)

    for (const [i, p] of gente.entries()) {
      // What the hours of this person are is drawn apart, so that nothing else about the village changes.
      const h = sorteioEm(semente, 71, p.id, v.i * 64 + v.j), crianca = p.idade === 'crianca', idoso = p.idade === 'idoso', guarda = p === vigia
      const sono = sonoDaCasa(semente, p.casa), noite = guarda ? [22, 26.8, null] : NOITES[p.papel]?.(p, sono) ?? null
      if (crianca) { sono.deita = Math.min(sono.deita, h.entre(20.2, 21)); sono.levanta = Math.max(sono.levanta, h.entre(6, 7)) }
      if (guarda) { sono.deita = 27.2; sono.levanta = 8.3 + h.entre(0, 0.5) }
      if (noite && p.papel === 'pescador') sono.deita = noite[1] + 0.7
      let sai = segundoDe(Math.max(sono.levanta + 0.4, crianca ? h.entre(7.8, 9) : idoso ? h.entre(8, 9.6) : h.entre(6.2, 8.4))), volta = segundoDe(crianca ? h.entre(16.6, 18.4) : idoso ? h.entre(16, 18.2) : h.entre(17.2, 19.4))
      const soleira = pontos(chao, v, [porta(p.casa)]), rua = [p.casa.x - v.x, p.casa.z - v.z]
      const naPorta = (dur) => seg(soleira, false, dur, { g: 'sentar', f: d('Descansa na porta de casa.', 'Rests by the door.'), olha: [soleira[0] * 2 - rua[0], soleira[2] * 2 - rua[1]] })
      const dentroDeCasa = (dur, f = d('Descansa dentro de casa.', 'Rests indoors.'), dorme = false) => seg(soleira, false, dur, { some: true, dorme, f })
      const descanso = (dur, fora) => (fora ? naPorta(dur) : dentroDeCasa(dur))

      // The day from its first second: what has an hour of its own first, then errands, rest and sleep in between.
      p.dia = []; p.sono = [sono.deita, sono.levanta]
      let t = 0
      const por = ({ dur, ...q }) => { if (dur > 1e-6) p.dia.push({ ...q, t0: t, t1: (t += dur) }) }
      const deita = segundoDe(sono.deita), levanta = segundoDe(sono.levanta), dorme = (q) => (deita > levanta ? q >= deita || q < levanta : q >= deita && q < levanta)
      // At home until second `ate`: asleep, or up with the lamp lit.
      const emCasa = (ate) => {
        while (ate - t > 1e-6) {
          const fim = Math.min(ate, ...[deita, levanta, segundoDe(12), segundoDe(19.4)].filter((q) => q > t + 1e-6)), sonha = dorme((t + fim) / 2)
          por(dentroDeCasa(fim - t, sonha ? d('Dorme.', 'Is asleep.') : t < segundoDe(12) ? (p.papel === 'padeiro' ? d('Descansa enquanto o pão assa.', 'Rests while the bread bakes.') : d('Acordou agora e come antes de sair.', 'Has just got up and eats before going out.')) : t < segundoDe(19.4) - 1e-3 ? d('Descansa dentro de casa.', 'Rests indoors.') : d('Ceia com a família e conversa à luz da lamparina.', 'Has supper with the family and talks by lamplight.'), sonha))
        }
      }
      const lista = (DIAS[p.papel] ?? DIAS.morador)(p), prontas = new Map(), passeio = (k) => { const n = k % lista.length; if (!prontas.has(n)) prontas.set(n, viagem(p, ...lista[n])); return prontas.get(n) }
      let k = i, descansos = 0
      // Errands until second `ate`, one after another, with a rest at the door or indoors after each.
      const trabalhar = (ate) => {
        const blocos = []
        let livre = ate - t
        for (let nada = 0; nada < lista.length; k++) { const b = passeio(k); if (b && soma(b) + 5 <= livre) { blocos.push(b); livre -= soma(b) + 5; nada = 0 } else nada++ }
        const pausa = (livre + blocos.length * 5) / Math.max(1, blocos.length)
        if (!blocos.length) por(descanso(ate - t, p.id % 3 === 0))
        for (const b of blocos) { b.forEach(por); por(descanso(pausa, (p.id + descansos++) % 2 === 0)) }
      }
      const seguir = (ate) => { if (t < sai) emCasa(Math.min(ate, sai)); if (t < volta && t < ate) trabalhar(Math.min(ate, volta)); if (t < ate) emCasa(ate) }

      const par = encontro.get(p), marcados = []
      if (par) {
        const b = viagem(p, par, 15, 'conversar', d('Vai à praça.', 'Goes to the square.'), d(`Conversa com ${par.com.nome.toLowerCase()} sobre a obra e o tempo.`, `Chats with the ${par.com.nome.toLowerCase()} about the building work and the weather.`), d('Volta da conversa.', 'Comes back from the chat.'))
        if (b) { const de = Math.max(par.quando - b[0].dur, levanta < segundoDe(12) ? levanta + 2 : 0); marcados.push([de, b]); sai = Math.min(sai, de); volta = Math.max(volta, de + soma(b)) }
      }
      if (noite) {
        // The hours of the night can run past the first second of the day: such work is cut in two, on the same spot.
        const de = segundoDe(noite[0]), ate = segundoDe(noite[1]), dura = ((ate - de + DIA) % DIA)
        let b = null
        if (guarda) { const r = ronda(p, dura); if (r) { b = []; const volta1 = soma(r); while (soma(b) + volta1 + 6 <= dura || !b.length) b.push(...r, dentroDeCasa(6, d('Aquece as mãos em casa antes da próxima volta.', 'Warms their hands at home before the next round.'))) } }
        else { const curta = noite[2](0); if (curta && dura > soma(curta) + 8) b = noite[2](dura - soma(curta)) }
        if (b) { const dia = marcados.length ? marcados[0] : null; if (!dia || de > dia[0] + soma(dia[1]) || de + soma(b) - DIA < 0) marcados.push([de, b]); volta = Math.min(volta, Math.max(de - 6, dia ? dia[0] + soma(dia[1]) : 0)) }
      }
      marcados.sort((a, b) => a[0] - b[0])
      const ultimo = marcados.at(-1), sobra = ultimo ? ultimo[0] + soma(ultimo[1]) - DIA : 0
      if (sobra > 1e-6) { // the end of it is the start of the day
        let falta = soma(ultimo[1]) - sobra, antes = []
        const depois = []
        for (const q of ultimo[1]) { if (falta >= q.dur) { antes.push(q); falta -= q.dur } else if (falta > 1e-6) { if (q.anda) { const [a, b] = partir(q, falta / q.dur); antes.push(a); depois.push(b) } else { antes.push({ ...q, dur: falta }); depois.push({ ...q, dur: q.dur - falta }) } falta = 0 } else depois.push(q) }
        ultimo[1] = antes; depois.forEach(por)
      }
      for (const [de, b] of marcados) { seguir(Math.max(t, de)); b.forEach(por) }
      seguir(DIA)
    }
    return { chao, gente: gente.map(({ casa, ...p }) => ({ ...p, casa: casa.id })), moradia: gente }
  }
}
