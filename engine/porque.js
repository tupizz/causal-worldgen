// Answers "what is this and why is it here?" from the same numbers that put it there.
import { distancia, metros } from './povo.js'
import { NO } from './terra.js'
import { degrau } from './nucleo.js'

const pct = (v) => `${Math.round(v * 100)}%`, um = (v) => v.toFixed(1).replace('.', ','), area = (f) => { const ha = (f * NO * NO) / 10000; return ha < 1.5 ? `${Math.round((f * NO * NO) / 100) * 100} m²` : `${Math.round(ha)} hectares` }
export function criarPorque({ terra, povo }) {
  const { P } = terra, { V, T, solo } = povo
  const rampa = (pts) => { let m = 0; for (let k = 4; k < pts.length; k++) { const a = pts[k - 4], b = pts[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > 4) m = Math.max(m, Math.abs(b[2] - a[2]) / d) } return m }
  const reta = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2.5); return rampa(Array.from({ length: n + 1 }, (_, k) => { const x = a.x + ((b.x - a.x) * k) / n, z = a.z + ((b.z - a.z) * k) / n; return [x, z, terra.solo(x, z)] })) }
  const destino = (n) => { const f = terra.foz.em(n.i, n.j), l = terra.lagos.em(f.i, f.j); return f.h <= 0 ? 'o mar' : l ? `a ${l.nome}` : 'um vale fechado' }
  const nascente = (n) => { let d = 0, a = n; for (let k = 0; k < 400; k++) { const p = terra.fluxo.em(a.i, a.j).principal; if (!p || terra.fluxo.em(p.i, p.j).f < terra.CORRE) break; d += Math.hypot(p.x - a.x, p.z - a.z); a = p } return { d, h: a.h } }

  return (x, z) => {
    const h = solo(x, z), p = { ...P }, v = { ...V }, t = { ...T }, c = { ...terra.clima(x, z) }
    const ponte = povo.pontesPerto(x, z, 9).find((q) => distancia({ x: q.x, z: q.z, giro: q.giro, L: q.meia * 2, D: 2.8 }, x, z) < 0.2)
    if (ponte) {
      const e = ponte.estradas[0]
      return { nome: ponte.tipo === 'ponte' ? `Ponte sobre o ${ponte.rio}` : 'Pinguela de madeira', razoes: [`A estrada entre ${e.a.nome} e ${e.b.nome} precisa passar o ${ponte.rio}, e atravessa aqui em linha reta, pelo lado mais curto.`, ponte.tipo === 'ponte' ? `São ${um(ponte.vao)} m de água: madeira não aguentaria, por isso é de pedra, em dois arcos.` : `São só ${um(ponte.vao)} m de água: bastam troncos.`], forma: { x: ponte.x, z: ponte.z, giro: ponte.giro, L: ponte.meia * 2, D: 2.9 } }
    }
    if (t.oFuturo && t.futuro < 0.25) return { nome: 'Lote reservado', onde: t.oFuturo.vila?.nome, razoes: ['A vila guardou este chão para uma casa que os moradores ainda vão levantar.', ...t.oFuturo.porque], forma: t.oFuturo }
    if (t.oLote && t.lote < 0.25) return { nome: t.oLote.nome ?? { 'moinho d’água': 'Moinho d’água', 'moinho de vento': 'Moinho de vento', ruína: 'Torre em ruínas' }[t.oLote.tipo], onde: t.oLote.vila?.nome, razoes: t.oLote.porque, forma: t.oLote }
    if (v.dono && v.via < 0.1 && p.rio > 0) {
      if (v.dono.tipo === 'praça') {
        const s = v.dono.vila, a = s.agua
        return { nome: `Praça de ${s.nome}`, razoes: [a ? `A água fica a ${metros(a.d)} (${a.nome}), perto para buscar e longe o bastante para não alagar.` : s.mar < 60 ? `O mar fica a uns ${metros(s.mar)}.` : 'Não há rio perto: a vila vive do poço.', `Num raio de 17 m o terreno varia só ${um(s.desnivel)} m, o mais plano da região.`, `A terra é ${s.fertil > 0.7 ? 'boa' : s.fertil > 0.35 ? 'razoável' : 'fraca'} para plantar e dá para ${s.casas} casas.`], forma: { x: s.x, z: s.z, r: s.r } }
      }
      if (v.dono.tipo === 'viela') return { nome: 'Viela', onde: v.dono.vila.nome, razoes: ['As estradas não tinham frente para todas as casas, então a vila abriu esta rua.', 'Ela acompanha o morro na mesma altura, para ninguém carregar água ladeira acima.'] }
      const e = v.dono.estrada, r = rampa(e.pts), d = reta(e.a, e.b), direto = Math.hypot(e.a.x - e.b.x, e.a.z - e.b.z)
      return { nome: `Estrada entre ${e.a.nome} e ${e.b.nome}`, razoes: [d > r * 1.35 && d > 0.12 ? `Em linha reta a ladeira chegaria a ${pct(d)}. Por este caminho não passa de ${pct(r)}.` : `O caminho é quase direto: ${metros(e.comp)} para uma distância de ${metros(direto)}.`, e.pontes.length ? `Atravessa água ${e.pontes.length === 1 ? 'uma vez só' : `${e.pontes.length} vezes`}, sempre pelo lado mais curto.` : 'Não precisa atravessar nenhum rio.'] }
    }
    if (p.lago < 0) { const l = p.oLago; return { nome: l.nome, razoes: [`É o ponto mais baixo em volta: a chuva de ${area(l.fluxo)} desce até aqui.`, l.transborda ? `Quando enche, transborda pela passagem mais baixa e segue até ${destino(l)}.` : 'As bordas são altas demais para transbordar: a água só sai evaporando.'], forma: { x: l.x, z: l.z, r: l.R } } }
    if (p.rio < 0 && p.trecho) { const q = p.trecho, n = nascente(q.de); return { nome: q.nome, razoes: [n.d > 20 ? `Nasce a ${metros(n.d)} daqui, a ${metros(n.h)} de altura, e só desce até ${destino(q.de)}.` : `Nasce aqui, a ${metros(n.h)} de altura, e desce até ${destino(q.de)}.`, `Neste ponto junta a chuva de ${area(q.fluxo)}. Por isso tem ${um(p.meia * 2)} m de largura.`] } }
    if (h < 0) return { nome: 'Mar', razoes: ['Terra abaixo do nível zero: é onde os rios da região terminam.'] }
    if (t.oCampo && t.campo < 0.2) return { nome: t.oCampo.nome, onde: t.oCampo.vila.nome, razoes: t.oCampo.porque, forma: t.oCampo }

    // Nothing built here: then it is the climate that decides.
    const b = terra.bosque(x, z), limpo = povo.limpo(x, z), chuva = c.sombra > 0.12 ? 'A serra a oeste segura a chuva, então este lado é mais seco' : c.umido > 0.62 ? 'O vento do oeste traz chuva até aqui' : 'Chove só o necessário'
    // Snow slides off steep rock, on the page as well as here.
    const n = Math.hypot(solo(x + 1, z) - solo(x - 1, z), solo(x, z + 1) - solo(x, z - 1)) / 2, ladeira = 1 - 1 / Math.hypot(n, 1)
    if (h - degrau(0.06, 0.4, ladeira) * 17 > 40.7) return { nome: 'Neve', razoes: [`São ${metros(h)} de altura: frio demais para qualquer planta.`] }
    if (p.serra > 0.5 && b < 0.4) return { nome: 'Encosta de pedra', razoes: [`A ${metros(h)} de altura e nesta ladeira a terra não para: sobra o ${{ calcario: 'calcário' }[terra.rocha(x, z)] ?? terra.rocha(x, z)}.`, `${chuva} (umidade de ${pct(c.umido)}).`] }
    if (h < 0.7) return { nome: 'Praia', razoes: ['Está a poucos palmos do nível do mar: as ondas levam a terra e deixam a areia.'] }
    if (b * (1 - limpo) > 0.4) return h > 19 || p.serra > 0.5 ? { nome: 'Pinhal', razoes: [`A ${metros(h)} de altura faz frio, e o pinheiro é o que aguenta.`, `${chuva} (umidade de ${pct(c.umido)}).`] } : { nome: c.umido > 0.6 ? 'Mata de carvalho' : 'Bosque de bétulas', razoes: [`${chuva}: a umidade do chão é de ${pct(c.umido)}, e a mata fecha.`, 'Fica longe das vilas, onde ninguém derrubou para plantar.'] }
    if (limpo > 0.5 && b > 0.4) return { nome: 'Clareira', razoes: ['Aqui havia mata. As famílias da vila derrubaram para ter lenha, casa e pasto.', `A umidade de ${pct(c.umido)} faria as árvores voltarem se a vila fosse embora.`] }
    return { nome: 'Campo aberto', razoes: [`${chuva}: com umidade de ${pct(c.umido)} cresce capim, mas a mata não fecha.`] }
  }
}
