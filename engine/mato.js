// What grows by itself and what people planted. Every plant is decided from its own spot, so two squares side by side always agree.
import { misturar, sorteioEm, degrau } from './nucleo.js'
import { paraFora } from './povo.js'
import { CULTURAS } from './regras.js'

export const RAIO = { carvalho: 1.75, bordo: 1.55, betula: 1, salgueiro: 1.5, pinheiro: 1.15, cipreste: 0.6, macieira: 0.95, rochedo: 0.9 }
const ARV = 3.1, CHAO = 1.05

export function criarMato({ semente, ajustes, terra, povo }) {
  const { solo, V, T } = povo, { P } = terra, r = (i, j, k) => misturar(semente * 131 + k, i, j) / 4294967296
  const inclina = (x, z, h) => Math.max(Math.abs(solo(x + 1.2, z) - h), Math.abs(solo(x, z + 1.2) - h)) / 1.2

  // At most one tree per small cell; where two would touch, the one with the higher number stays.
  const candidata = (i, j) => {
    const x = (i + 0.15 + 0.7 * r(i, j, 31)) * ARV, z = (j + 0.15 + 0.7 * r(i, j, 32)) * ARV, sorte = r(i, j, 33), c = terra.clima(x, z), umido = c.umido, serra = c.serra, b = terra.bosque(x, z), limpo = povo.limpo(x, z)
    const mata = degrau(0.28, 0.6, b) * 0.9 * (1 - limpo), pedra = degrau(0.25, 0.8, serra) * 0.1, solta = 0.012 + 0.03 * limpo + 0.05 * b
    if (sorte > mata + pedra + solta + 0.12) return null
    const h = solo(x, z), agua = Math.min(P.rio, P.lago), via = V.via, lote = T.lote, campo = T.campo
    // Above the tree line only stones stand in the snow.
    if (h > 29 && sorte < (h > 35 ? 1 : (h - 29) / 6) && !(pedra > 0.05 && r(i, j, 39) < 0.25)) return null
    if (h < 0.7 || agua < 0.5 || via < 1.1 || campo < 0.6 || lote < (T.oLote?.livre ?? 1.3) || T.futuro < 1.6 || T.acesso < 0.6) return null
    const beira = agua < 3.4 ? 0.3 * (1 - limpo * 0.5) : 0, q = r(i, j, 34), k = (0.8 + 0.5 * r(i, j, 35)) * (1 + 0.16 * b * (1 - limpo))
    let sp
    if (sorte < beira) sp = 'salgueiro'
    else if (sorte < beira + mata) sp = h > 19 || serra > 0.5 ? (q < 0.86 ? 'pinheiro' : 'betula') : umido > 0.6 ? (r(i, j, 40) < 0.88 * degrau(0.24, 0.62, terra.ruidoDe(11, x / 41, z / 41)) ? 'bordo' : q < 0.5 ? 'carvalho' : q < 0.85 ? 'betula' : 'pinheiro') : q < 0.42 ? 'betula' : q < 0.72 ? 'carvalho' : 'pinheiro'
    else if (sorte < beira + mata + solta) sp = h > 24 ? 'pinheiro' : limpo > 0.5 ? (q < 0.55 ? 'macieira' : q < 0.8 ? 'betula' : 'carvalho') : umido < 0.36 ? 'cipreste' : q < 0.5 ? 'carvalho' : 'betula'
    else if (sorte < beira + mata + solta + pedra) sp = 'rochedo'
    else return null
    if (h > 34) sp = 'rochedo'
    // The wood opens a little along the water, so a stream can be seen from the hill.
    if (sp !== 'salgueiro' && agua < 6 && r(i, j, 46) > 0.35 + 0.65 * degrau(1.4, 6, agua)) return null
    const raio = RAIO[sp] * k
    if ((sp !== 'salgueiro' && sp !== 'rochedo' && agua < 1.4) || lote < raio * 0.75 || via < raio * 0.5) return null
    if (sp !== 'rochedo' && inclina(x, z, h) > 0.95) return null
    return { sp, x, y: h - 0.03, z, k: sp === 'rochedo' ? 0.4 + 1.1 * r(i, j, 36) ** 2 : k, raio, forca: r(i, j, 37), v: Math.floor(r(i, j, 38) * 60), rocha: sp === 'rochedo' ? terra.rocha(x, z) : null, mata: degrau(0.3, 0.7, b) * (1 - limpo) }
  }
  function arvores(x0, z0, lado) {
    const a0 = Math.floor(x0 / ARV) - 2, b0 = Math.floor(z0 / ARV) - 2, n = Math.ceil(lado / ARV) + 5, g = Array.from({ length: n * n }, (_, q) => candidata(a0 + (q % n), b0 + Math.floor(q / n))), saida = []
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const a = g[i + j * n]
      if (!a || a.x < x0 || a.z < z0 || a.x >= x0 + lado || a.z >= z0 + lado) continue
      let fica = true
      for (let v = Math.max(0, j - 2); fica && v <= Math.min(n - 1, j + 2); v++) for (let u = Math.max(0, i - 2); u <= Math.min(n - 1, i + 2); u++) {
        const b = g[u + v * n]
        if (b && b !== a && b.forca > a.forca && Math.hypot(b.x - a.x, b.z - a.z) < (a.raio + b.raio) * 0.62) { fica = false; break }
      }
      if (fica) saida.push(a)
    }
    return saida
  }

  // Grass tufts, ferns, flowers and pebbles, only worth drawing from near.
  const FLORES = ['margarida', 'papoula', 'dente', 'centaurea', 'lavanda']
  // `poucas` keeps only the bushes of the open country, which still count from afar.
  function miudas(x0, z0, lado, poucas = false) {
    const a0 = Math.floor(x0 / CHAO), b0 = Math.floor(z0 / CHAO), n = Math.ceil(lado / CHAO) + 1, saida = []
    for (let j = b0; j < b0 + n; j++) for (let i = a0; i < a0 + n; i++) {
      const x = (i + r(i, j, 41)) * CHAO, z = (j + r(i, j, 42)) * CHAO
      if (x < x0 || z < z0 || x >= x0 + lado || z >= z0 + lado) continue
      const q = r(i, j, 43), w = r(i, j, 44)
      if (q > 0.62 || (poucas && (q < 0.33 || q >= 0.337))) continue
      const h = solo(x, z), rio = P.rio, lago = P.lago, serra = P.serra, via = V.via, lote = T.lote, campo = T.campo
      if (via < 0.12 || lote < 0.18 || campo < 0.15 || T.futuro < 0.25 || T.acesso < 0.1) continue
      const por = (sp, k = 0.7 + 0.5 * w, y = h - 0.01) => saida.push({ sp, x, y, z, k, v: Math.floor(w * 97) })
      if (rio < 0 || lago < 0 || h < 0) {
        const nivel = rio < 0 ? P.nivel : lago < 0 ? P.oLago.nivel : 0, fundo = nivel - h
        if (h > 26) continue
        if (rio > -0.32 && rio < 0 && q < 0.2) por('junco')
        else if (lago < 0 && fundo < 0.8 && q < 0.3) q < 0.2 ? fundo < 0.42 && por('junco') : por('ninfeia', 0.8 + 0.4 * w, nivel + 0.012)
        continue
      }
      if (h > 33) { if (q < 0.03) por('seixos', 1 + w); continue }
      if (h > 25) { if (q < 0.05) por('seixos', 0.8 + w); else if (q < 0.18) por('capimAlto', 0.5 + 0.3 * w); continue }
      if (h < 0.55) { if (q < 0.05) por('seixos', 0.8 + w); continue }
      const agua = Math.min(rio, lago)
      if (agua < 0.8) { q < 0.36 ? por(w < 0.5 ? 'capimAlto' : 'capim') : q < 0.46 ? por('seixos') : 0; continue }
      const b = terra.bosque(x, z) * (1 - povo.limpo(x, z)), umido = terra.clima(x, z).umido
      if (serra > 0.55 && q < 0.3) { if (q < 0.1) por('seixos', 0.8 + w); else if (q < 0.2) por('capimAlto', 0.6 + 0.3 * w); continue }
      if (lote < 1.3 && q < 0.4) { por(w < 0.2 ? 'roseira' : w < 0.36 ? 'moita' : FLORES[Math.floor(w * 37) % 5], 0.55 + 0.4 * r(i, j, 45)); continue }
      if (b > 0.45) {
        if (q < 0.16) por('samambaia')
        else if (q < 0.2) por('moita', 0.7 + 0.5 * w)
        else if (q < 0.225) por('cogumelo', 0.9 + 0.6 * w)
        else if (q < 0.25) por('galho')
        else if (q < 0.262) por('toco')
        else if (q < 0.4) por('capim')
        continue
      }
      // Wild flowers come in patches of one kind.
      const canteiro = terra.ruidoDe(10, x / 17, z / 17), qual = FLORES[Math.floor((terra.ruidoDe(11, x / 60, z / 60) + 1.2) * 5) % 5]
      if (canteiro > 0.22 && q < 0.24 * degrau(0.22, 0.6, canteiro) + 0.02) por(qual)
      else if (q < 0.3) por(umido < 0.4 && w < 0.5 ? 'capimAlto' : 'capim')
      else if (q < 0.33) por('trevo')
      else if (q < 0.337) por('moita', 0.6 + 0.5 * w)
    }
    return saida
  }

  // Rows of a field, trees of an orchard, sheep of a pasture.
  function lavoura(t) {
    const s = sorteioEm(semente, 51, t.semente), saida = [], por = (sp, u, v, k, giro) => { const [x, z] = paraFora(t, u, v); saida.push({ sp, x, y: solo(x, z) - 0.01, z, k, v: s.inteiro(0, 50), giro }) }, L = t.L / 2 - 0.55, D = t.D / 2 - 0.55
    if (t.cultura === 'pasto') { for (let n = 0; n < 4 + (t.semente % 4); n++) por('ovelha', s.mais(L - 0.4), s.mais(D - 0.4), s.entre(0.85, 1.1), s.inteiro(0, 3)); return saida }
    if (t.cultura === 'pomar') { for (let u = -L + 0.5; u <= L; u += 2.15) for (let v = -D + 0.5; v <= D; v += 2.15) if (s.chance(0.94)) por('macieira', u + s.mais(0.12), v + s.mais(0.12), s.entre(0.8, 1.05)); return saida }
    const { plantas } = CULTURAS[t.cultura]
    let fila = 0
    for (let v = -D; v <= D; v += t.cultura === 'trigo' ? 0.46 : 0.56, fila++) { const sp = plantas[Math.floor(fila / 3) % plantas.length], passo = sp === 'trigo' ? 0.4 : sp === 'girassol' ? 0.5 : 0.42; for (let u = -L; u <= L; u += passo) if (s.chance(0.97)) por(sp, u + s.mais(0.04), v + s.mais(0.04), s.entre(0.8, 1.08)) }
    return saida
  }
  return { arvores, miudas, lavoura }
}
