// The skeleton everybody shares and where each person's joints sit, from their own measures. No Three.js here.
export const OSSOS = ['quadril', 'cintura', 'peito', 'pescoco', 'cabeca', 'maxila', 'palpebras', 'sobrancelhas', 'olhos', 'bracoE', 'anteE', 'maoE', 'dedosE', 'bracoD', 'anteD', 'maoD', 'dedosD', 'coxaE', 'canelaE', 'peE', 'coxaD', 'canelaD', 'peD', 'saiaF', 'saiaT', 'cabelo', 'carga', 'objeto', 'bancada', 'joelho', 'joelhoT', 'xaleE', 'xaleD', 'xaleF', 'dobraE', 'dobraD']
export const O = Object.fromEntries(OSSOS.map((n, i) => [n, i]))
export const NB = OSSOS.length
export const ESCALA = 1.36 // from the model to the world
export const CABECA = 0.94 // the head against the body: about five heads tall, a little more than life so the face reads from afar

// Joints of somebody standing straight with arms down, in model units, y from the ground.
export function medidas(r) {
  const g = r.gordo, gr = Math.sqrt(g), coxa = 0.205 * r.pernas, canela = 0.2 * r.pernas, tornozelo = 0.055, H = tornozelo + coxa + canela + 0.008
  const tronco = 1 - (r.idade === 'crianca' ? 0.12 : 0), cintura = H + 0.1 * tronco, peito = H + 0.23 * tronco, ombroY = H + 0.375 * tronco, pescoco = H + 0.425 * tronco, cabeca = pescoco + 0.045
  const lo = 0.16 * r.ombro * (0.75 + 0.25 * gr), lq = 0.074 * r.quadril * (0.7 + 0.3 * gr), braco = 0.186 * (r.idade === 'crianca' ? 0.82 : 1), ante = 0.176 * (r.idade === 'crianca' ? 0.82 : 1)
  const P = new Float32Array(NB * 3), por = (n, x, y, z = 0) => P.set([x, y, z], O[n] * 3)
  por('quadril', 0, H); por('cintura', 0, cintura); por('peito', 0, peito); por('pescoco', 0, pescoco, -0.005); por('cabeca', 0, cabeca, 0)
  const t = r.cabecaT * CABECA, hc = cabeca + 0.099 * t
  por('maxila', 0, hc - 0.02, 0.02); por('palpebras', 0, hc + 0.018 * t, 0.1); por('sobrancelhas', 0, hc + 0.045 * t, 0.1); por('olhos', 0, hc + 0.015 * t, 0.1)
  // Loaded straps carry the fold at the crest of the shoulder, above the arm joint.
  const alcasDeCarga = !!(r.cesto || r.mochila), apoio = ombroY + (alcasDeCarga ? 0.036 : 0)
  for (const [s, d] of [['E', -1], ['D', 1]]) {
    por('dobra' + s, d * lo, apoio); por('xale' + s, d * lo, ombroY)
    por('braco' + s, d * lo, ombroY); por('ante' + s, d * (lo + 0.018), ombroY - braco); por('mao' + s, d * (lo + 0.026), ombroY - braco - ante); por('dedos' + s, d * (lo + 0.028), ombroY - braco - ante - 0.043)
    por('coxa' + s, d * lq, H); por('canela' + s, d * lq, H - coxa, 0.004); por('pe' + s, d * lq, tornozelo)
  }
  por('xaleF', 0, apoio)
  por('saiaF', 0, H, 0); por('saiaT', 0, H, 0); por('cabelo', 0, hc - 0.01, -0.08 * t); por('carga', 0, peito + 0.02, 0.2); por('objeto', 0, 0, 0); por('bancada', 0, 0, 0); por('joelho', 0, H - coxa, 0); por('joelhoT', 0, H - coxa, 0)
  return { P, H, cintura, peito, ombroY, pescoco, cabeca, hc, lo, lq, coxa, canela, tornozelo, braco, ante, g, gr, tronco, alcasDeCarga }
}
