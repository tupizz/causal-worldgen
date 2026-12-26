// Fingers on the village: a tap goes somewhere, a drag is a stick under the thumb, two fingers zoom.
// The stick is born wherever the thumb lands, so it serves either hand in either orientation.
const FOLGA = 12, RAIO = 52, DUPLO = 250, TOQUE = 700

// `boia` is a button floating over the world: for gestures it is part of the ground, and a tap on it is told apart.
export function criarToque(tela, anel, boia, { tocar, pegou, zoom, aproximar, acordar }) {
  const dedos = new Map(), ponta = anel.firstElementChild
  // `veneno`: there was a pinch, so no finger does anything else until all of them are up.
  let alavanca = null, veneno = false, desde = 0, abertura = 0
  const esconder = () => { anel.classList.remove('on') }
  const par = () => [...dedos.values()].filter((d) => !d.morto)
  const soltar = () => { dedos.clear(); alavanca = null; veneno = false; esconder() }
  const mostrar = (d) => {
    const x = d.x - d.ox, y = d.y - d.oy, k = Math.min(1, RAIO / (Math.hypot(x, y) || 1))
    anel.style.transform = `translate(${d.ox}px, ${d.oy}px)`
    ponta.style.transform = `translate(${x * k}px, ${y * k}px)`
  }
  const desce = (e) => {
    if (e.pointerType === 'mouse') return
    e.preventDefault()
    // Times come from the events: a page that stalls handles them late, and that must not stretch a tap.
    const d = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, morto: false, boia: e.currentTarget === boia }
    dedos.set(e.pointerId, d)
    tela.setPointerCapture(e.pointerId)
    if (dedos.size === 1) return
    // Already walking for a while: the newcomer is a resting palm or a stray thumb.
    if (alavanca !== null && d.t - desde > DUPLO) return (d.morto = true)
    alavanca = null
    veneno = true
    esconder()
    const [a, b] = par()
    abertura = Math.hypot(a.x - b.x, a.y - b.y) * zoom()
  }
  tela.addEventListener('pointermove', (e) => {
    const d = dedos.get(e.pointerId)
    if (!d) return
    d.x = e.clientX
    d.y = e.clientY
    if (veneno) { const [a, b] = par(); if (b && !d.morto) aproximar(abertura / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y))); return }
    if (alavanca === null && !d.morto && Math.hypot(d.x - d.x0, d.y - d.y0) > FOLGA) {
      alavanca = e.pointerId
      desde = e.timeStamp
      d.ox = d.x0
      d.oy = d.y0
      anel.classList.add('on')
      pegou()
    }
    if (alavanca !== e.pointerId) return
    // Pushed far past the rim, the base comes along, so turning back is immediate.
    const x = d.x - d.ox, y = d.y - d.oy, longe = Math.hypot(x, y), sobra = longe - RAIO * 1.4
    if (sobra > 0) { d.ox += (x / longe) * sobra; d.oy += (y / longe) * sobra }
    mostrar(d)
  })
  const fim = (e) => {
    const d = dedos.get(e.pointerId)
    if (!d) return
    dedos.delete(e.pointerId)
    if (alavanca === e.pointerId) { alavanca = null; esconder() }
    else if (e.type === 'pointerup' && !veneno && !d.morto && e.timeStamp - d.t < TOQUE && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) <= FOLGA) tocar(d.x0, d.y0, d.boia)
    if (!dedos.size) veneno = false
    // Sound and vibration may only start from a finger that lifts.
    if (e.type === 'pointerup') acordar()
  }
  // WebKit can end a quick tap on the marker even when the canvas has pointer capture.
  for (const alvo of [tela, boia]) {
    alvo.addEventListener('pointerdown', desce)
    alvo.addEventListener('pointerup', fim)
    alvo.addEventListener('pointercancel', fim)
  }
  tela.addEventListener('lostpointercapture', fim)
  return {
    soltar,
    get segurando() { return alavanca !== null },
    // Where the thumb points, as screen right and screen up, with how hard it pushes; nothing near the middle.
    empurrao() {
      const d = dedos.get(alavanca)
      if (!d) return null
      const x = d.x - d.ox, y = d.y - d.oy, longe = Math.hypot(x, y)
      return longe < FOLGA / 2 ? null : [x / longe, -y / longe, 0.35 + 0.65 * Math.min(1, Math.max(0, longe - FOLGA) / (RAIO - FOLGA))]
    },
  }
}
