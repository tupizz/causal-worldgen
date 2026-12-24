// What the phone screen adds around the village: the marker to the next site, flying coins, rings and vibration.
import * as THREE from 'three'

export const vibrar = (p) => { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(p) } catch {} }

// Coins leave the finished building and land on the counter.
export function voarMoedas([x, y], alvo, quantas = 6) {
  const r = alvo.getBoundingClientRect(), fx = r.left + r.width / 2, fy = r.top + r.height / 2
  for (let i = 0; i < quantas; i++) {
    const e = document.createElement('i'), a = (i / quantas) * Math.PI * 2, mx = x + Math.cos(a) * 34, my = y + Math.sin(a) * 26
    e.className = 'voa moeda'
    document.body.append(e)
    e.animate([{ transform: `translate(${x}px, ${y}px) scale(.6)` }, { transform: `translate(${mx}px, ${my}px) scale(1.3)`, offset: 0.3 }, { transform: `translate(${fx}px, ${fy}px) scale(1)` }], { duration: 650 + i * 45, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'both' }).onfinish = () => { e.remove(); bater(alvo) }
  }
}
export const bater = (e, k = 1.18) => e.animate([{ transform: 'scale(1)' }, { transform: `scale(${k})` }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' })

// A ring that opens on the ground around a building just finished.
export function criarOndas(cena) {
  const geo = new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), ondas = []
  return {
    abrir(x, y, z, raio, agora) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xf2a81d, transparent: true, depthWrite: false }))
      m.position.set(x, y + 0.12, z)
      cena.add(m)
      ondas.push({ m, raio, em: agora })
    },
    atualizar(agora) {
      for (let i = ondas.length - 1; i >= 0; i--) {
        const o = ondas[i], f = (agora - o.em) / 0.8
        if (f >= 1 || f < 0) { cena.remove(o.m); o.m.material.dispose(); ondas.splice(i, 1); continue }
        o.m.scale.setScalar(o.raio * (0.5 + 0.9 * (1 - (1 - f) ** 3)))
        o.m.material.opacity = 1 - f
      }
    },
    meshes: () => ondas.map((o) => o.m),
  }
}

// The button that points to the next site: above it when it is on screen, on the edge of the free area when it is not.
export function porRumo(el, [ax, ay], eu, livre) {
  const w = el.offsetWidth, h = el.offsetHeight, x0 = livre.esq + w / 2, x1 = livre.dir - w / 2, y0 = livre.topo + h / 2, y1 = livre.base - h / 2
  let x = ax, y = ay - h / 2 - 8, ang = 90
  if (x < x0 || x > x1 || y < y0 || y > y1) {
    const dx = ax - eu[0], dy = ay - eu[1], k = Math.min(1, dx > 0 ? (x1 - eu[0]) / dx : dx < 0 ? (x0 - eu[0]) / dx : 1, dy > 0 ? (y1 - eu[1]) / dy : dy < 0 ? (y0 - eu[1]) / dy : 1)
    x = eu[0] + dx * Math.max(0, k)
    y = eu[1] + dy * Math.max(0, k)
    ang = (Math.atan2(dy, dx) * 180) / Math.PI
  }
  x = Math.min(x1, Math.max(x0, x))
  y = Math.min(y1, Math.max(y0, y))
  // Never on top of the builder.
  const meiaX = w / 2 + 16, cima = h / 2 + 8
  if (Math.abs(x - eu[0]) < meiaX && y > eu[1] - 36 - cima && y < eu[1] + 16 + cima) y = eu[1] - 36 - cima >= y0 ? eu[1] - 36 - cima : eu[1] + 16 + cima
  el.style.transform = `translate(${Math.round(x - w / 2)}px, ${Math.round(y - h / 2)}px)`
  el.firstElementChild.style.transform = `rotate(${Math.round(ang)}deg)`
}
