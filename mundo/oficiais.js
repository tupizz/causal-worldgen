// Hands orders to the workers, one at a time each, always the most useful one next. Where workers are not allowed the page does the work itself, in small bites.
import { criarOficina } from './oficina.js'

export function criarOficiais({ sozinho = false, maximo = 4 } = {}) {
  const quantos = Math.max(1, Math.min(maximo, Math.floor((navigator.hardwareConcurrency || 4) / 2))), livres = [], esperando = new Map()
  let n = 0, total = 0, local = null, proximo = () => null, aoFalhar = (e) => console.error(e)
  const terminar = (w, { n, r, erro }) => { const q = esperando.get(n); esperando.delete(n); if (w) livres.unshift(w); if (erro) aoFalhar(new Error(erro)); q?.(erro ? null : r); servir() }
  const usarLocal = () => { local = criarOficina(); total = 1; livres.length = 0; livres.push(null) }
  if (!sozinho) try {
    const url = URL.createObjectURL(new Blob([document.getElementById('motor').textContent], { type: 'text/javascript' }))
    for (let i = 0; i < quantos; i++) {
      const w = new Worker(url)
      w.onmessage = ({ data }) => { w.vivo = true; if (data.r?.partida) w.partida = data.r.partida; terminar(w, data) }
      // A viewer that forbids workers says so here: whatever was asked is done by the page.
      w.onerror = (e) => { e.preventDefault?.(); if (w.vivo || local) return; usarLocal(); const abertas = [...esperando]; esperando.clear(); for (const [, q] of abertas) q(null); servir() }
      livres.push(w); total++
    }
  } catch { usarLocal() }
  else usarLocal()
  let marcado = false
  function servir() {
    if (local) { if (!marcado) { marcado = true; setTimeout(() => { marcado = false; const p = proximo(0); if (!p) return; let r = null; try { r = local.fazer(p.pedido) } catch (e) { aoFalhar(e) } p.pronto(r); servir() }, 0) } return }
    while (livres.length) {
      const p = proximo(livres.length)
      if (!p) return
      const w = livres.shift(), id = ++n
      esperando.set(id, p.pronto)
      // Send the plan on the first square of this world only. A new world has its own plan.
      if (p.partida && w.partida !== p.partida) p.pedido.partida = w.partida = p.partida
      w.postMessage({ ...p.pedido, n: id })
    }
  }
  return { servir, get total() { return total }, get local() { return !!local }, get ocupados() { return esperando.size }, escolher(f) { proximo = f }, aoFalhar(f) { aoFalhar = f } }
}
