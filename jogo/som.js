// Small synthesised sounds; nothing is loaded.
export function criarSom() {
  let ctx = null, saida = null, ultimo = 0, ligado = true
  const abrir = () => {
    if (ctx) return ctx.resume()
    ctx = new AudioContext()
    saida = ctx.createGain()
    saida.gain.value = ligado ? 0.3 : 0
    saida.connect(ctx.destination)
  }
  const nota = (de, ate, dura, volume, tipo = 'sine', atraso = 0) => {
    const t = ctx.currentTime + atraso, o = ctx.createOscillator(), g = ctx.createGain()
    o.type = tipo
    o.frequency.setValueAtTime(de, t)
    o.frequency.exponentialRampToValueAtTime(ate, t + dura)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(volume, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
    o.connect(g).connect(saida)
    o.start(t)
    o.stop(t + dura + 0.02)
  }
  const pronto = () => ctx && ligado && ctx.state === 'running'
  return {
    abrir,
    peca(madeira) {
      if (!pronto() || ctx.currentTime - ultimo < 0.07) return
      ultimo = ctx.currentTime
      const f = (madeira ? 520 : 300) * (0.85 + Math.random() * 0.3)
      nota(f, f * 0.55, 0.05, 0.28, 'triangle')
    },
    obra() { if (pronto()) [523, 659, 784].forEach((f, i) => nota(f, f, 0.28, 0.3, 'sine', i * 0.08)) },
    chamar() { if (pronto()) [659, 880].forEach((f, i) => nota(f, f * 1.02, 0.14, 0.26, 'triangle', i * 0.1)) },
    moeda() { if (pronto()) [988, 1319].forEach((f, i) => nota(f, f, 0.09, 0.2, 'sine', 0.3 + i * 0.07)) },
    pode() { if (pronto()) [784, 1175].forEach((f, i) => nota(f, f, 0.12, 0.18, 'sine', i * 0.09)) },
    calar() { ctx?.suspend() },
    vila() { if (pronto()) [523, 659, 784, 1047, 1319].forEach((f, i) => nota(f, f, 0.5, 0.3, 'sine', i * 0.12)) },
    alternar() { ligado = !ligado; if (saida) saida.gain.setTargetAtTime(ligado ? 0.3 : 0, ctx.currentTime, 0.02); return ligado },
  }
}
