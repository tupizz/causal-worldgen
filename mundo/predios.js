// Buildings from the compact numbers of the workers, with the same materials as the village page.
import * as THREE from 'three'
import { MATERIA } from '../cena/materia.js'
import { RUIDO } from '../cena/glsl.js'
import { ESC, ESC_FIO } from './montar.js'
import { AR } from './ar.js'
import { SOL, ELEVACAO } from '../cena/luz.js'

// Pieces fall into place in the order somebody would lay them.
const CAIR = /* glsl */ `
  attribute vec4 fio; uniform float uNasce;
  vec3 cair(vec3 p) { if (uNasce >= 1.0) return p; float t = clamp((uNasce * 1.35 - fio.w * 1.0) / 0.35, 0.0, 1.0), e = 1.0 - pow(1.0 - t, 3.0); return t <= 0.0 ? vec3(0.0) : p + vec3(0.0, (1.0 - e) * UM * 1.5, 0.0); }
`
// A sketch gives way to the real thing: 0 draws it, 1 keeps only its shadow (a portrait stands there), 2 leaves nothing (the building itself does).
const LUGARES = 64
const CEDER = /* glsl */ `
  attribute vec4 fio; uniform float uNasce; uniform highp sampler2D uCede;
  vec3 cair(vec3 p) { int q = int(fio.w * 32767.0 + 0.5); return texelFetch(uCede, ivec2(q % 64, q / 64), 0).r * 255.0 > LIMITE ? vec3(0.0) : vec3(p.x, p.y * uNasce, p.z); }
`
export function materiaisDePredio(uni) {
  const cede = new THREE.DataTexture(new Uint8Array(LUGARES * 512), LUGARES, 512, THREE.RedFormat, THREE.UnsignedByteType), vagas = Array.from({ length: 512 }, (_, i) => 511 - i)
  cede.needsUpdate = true
  const criar = (esboco, uNasce) => {
    const base = (sombra) => (s) => {
      Object.assign(s.uniforms, uni, { uNasce, uCede: { value: cede } })
      s.vertexShader = (esboco ? CEDER.replace('LIMITE', sombra ? '1.5' : '0.5') : CAIR.replace('UM', ESC.toFixed(1))) + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = cair(position);')
    }
    const solido = new THREE.MeshLambertMaterial({ shadowSide: THREE.DoubleSide })
    solido.customProgramCacheKey = () => `mundo-predio-${esboco}`
    solido.onBeforeCompile = (s) => {
      base(false)(s)
      s.vertexShader = 'attribute vec4 cor, dentro, meia; attribute float aberto; varying float vAberto; varying vec3 vN; varying vec3 vCor, vFio, vRep, vMundo, vQ; varying float vMat, vMusgo; varying vec3 vNoMundo; flat varying vec3 vMeia; flat varying vec2 vSorte;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvNoMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;').replace('#include <color_vertex>', `
        float etiqueta = floor(cor.a * 255.0 + 0.5); vMat = mod(etiqueta, 16.0); vMusgo = floor(etiqueta / 16.0) / 15.0; vAberto = aberto; vN = normal;
        vQ = dentro.xyz; vMeia = meia.xyz * 1.275; vSorte = vec2(dentro.w * 0.5 + 0.5, meia.w); vCor = pow(cor.rgb, vec3(2.2)); vFio = fio.xyz * ${(32767 / ESC_FIO).toFixed(5)}; vRep = position ${esboco ? '' : `/ ${ESC.toFixed(1)}`}; vMundo = ${esboco ? 'vec3(vRep.x, 3.0, vRep.z)' : 'vRep'};`)
      s.fragmentShader = 'varying float vAberto; varying vec3 vN, vNoMundo;\n' + RUIDO + AR + MATERIA + s.fragmentShader
        .replace('#include <color_fragment>', '')
        .replace('#include <normal_fragment_maps>', `
          float alt, brilho, verniz; diffuseColor.rgb = materia(normalize(vN), alt, brilho, verniz);${esboco ? ' diffuseColor.rgb *= vMat > 1.5 && vMat < 4.5 ? vec3(0.62, 0.52, 0.50) : vec3(0.82);' : ''} // a flat roof is brighter than one of tiles, each with its own shade
          { vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition); vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
            vec3 g = sign(det) * (dFdx(alt) * r1 + dFdy(alt) * r2); normal = normalize(abs(det) * normal + g * 0.8); }`)
        .replace('#include <emissivemap_fragment>', '')
        .replace('#include <aomap_fragment>', `
          reflectedLight.indirectDiffuse *= vAberto * mix(0.8, 1.0, smoothstep(0.0, 0.7, vMundo.y)); reflectedLight.directDiffuse *= mix(1.0, vAberto, 0.3) * nuvem(vNoMundo.xz);
          totalEmissiveRadiance += diffuseColor.rgb * brilho;
          if (verniz > 0.0) { vec3 meioDia = normalize((viewMatrix * vec4(uSol, 0.0)).xyz + vec3(0.0, 0.0, 1.0)); float claro = dot(reflectedLight.directDiffuse, vec3(0.33)) / max(0.02, dot(diffuseColor.rgb, vec3(0.33))); totalEmissiveRadiance += vec3(1.0, 0.95, 0.86) * claro * verniz * pow(max(dot(normal, meioDia), 0.0), 26.0) * 0.55; }`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = comAr(gl_FragColor.rgb, vNoMundo);')
    }
    const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
    sombra.customProgramCacheKey = () => `mundo-predio-sombra-${esboco}`
    sombra.onBeforeCompile = base(true)
    return { solido, sombra, uNasce }
  }
  return {
    pronto: criar(false, { value: 1 }), esboco: criar(true, uni.uCasas), nascendo: () => criar(false, { value: 0 }),
    // One row of the table for each square of land that has sketches.
    reservar: () => vagas.pop() ?? 0, soltar(fila) { cede.image.data.fill(0, fila * LUGARES, (fila + 1) * LUGARES); vagas.push(fila); cede.needsUpdate = true },
    ceder(fila, i, v) { const k = fila * LUGARES + i; if (cede.image.data[k] === v) return false; cede.image.data[k] = v; cede.needsUpdate = true; return true },
  }
}

// The camera only turns around: from any side about half the faces of a building look away, and the shadows only need those that face the sun.
// So the triangles are kept in order of where they look, and each pass draws the one stretch it can see. The ones seen from anywhere
// (`T`) are repeated between the two halves of the compass (`A`, `B`), so any half turn is one stretch holding them:
// [A] [T] [B] [T] [A] [T] [B, its first two sectors] [never seen] [facing the sun]
const SETORES = 16, MEIA = SETORES / 2, PASSO = (2 * Math.PI) / SETORES, TAN = Math.tan(ELEVACAO), FOLGA = 0.02, JANELA = Math.acos(-FOLGA)
const volta = (k) => ((k % SETORES) + SETORES) % SETORES
function ordenar(g, idx, pos, giro) {
  const c = Math.cos(giro), k = Math.sin(giro), sx = SOL.x * c - SOL.z * k, sz = SOL.x * k + SOL.z * c // the sun as the building sees it
  const lotes = Array.from({ length: SETORES + 2 }, () => []), sol = [], T = SETORES, NUNCA = SETORES + 1
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 4, b = idx[t + 1] * 4, d = idx[t + 2] * 4, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[d] - pos[a], vy = pos[d + 1] - pos[a + 1], vz = pos[d + 2] - pos[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, h = Math.hypot(x, z), q = h ? (-y * TAN) / h : y > 0 ? -2 : 2 // seen while cos(its direction - the camera's) > q
    lotes[q >= 1 ? NUNCA : q < -FOLGA ? T : volta(Math.floor(Math.atan2(x, z) / PASSO))].push(t)
    if (x * sx + y * SOL.y + z * sz > 0) sol.push(t)
  }
  const meio = lotes.slice(0, MEIA), outro = lotes.slice(MEIA, SETORES), ordem = [...meio, lotes[T], ...outro, lotes[T], ...meio, lotes[T], ...outro.slice(0, 2), lotes[NUNCA], sol], inicio = [0]
  for (const l of ordem) inicio.push(inicio.at(-1) + l.length * 3)
  const saida = new idx.constructor(inicio.at(-1))
  let n = 0
  for (const l of ordem) for (const t of l) { saida[n++] = idx[t]; saida[n++] = idx[t + 1]; saida[n++] = idx[t + 2] }
  // Once on the graphics card the list is not read again.
  g.setIndex(new THREE.BufferAttribute(saida, 1).onUpload(function () { this.array = null }))
  // Where sector `s` of the compass starts in the list, counting on past a full turn.
  const onde = (s) => s + Math.floor(s / MEIA)
  g.userData.faces = { inicio, onde, sol: [inicio.at(-2), sol.length * 3] }
}
function dirigir(m, giro) {
  const g = m.geometry, { inicio, onde, sol } = g.userData.faces
  m.onBeforeRender = (r, c, camera) => {
    // Seen from below the water, other faces show: draw them all.
    if (camera.userData.espelho) return g.setDrawRange(0, Infinity)
    const e = camera.matrixWorld.elements, az = Math.atan2(e[8], e[10]) - giro, a = Math.floor((az - JANELA) / PASSO), b = Math.floor((az + JANELA) / PASSO), s = volta(a), de = inicio[onde(s)]
    g.setDrawRange(de, inicio[onde(s + b - a) + 1] - de)
  }
  m.onBeforeShadow = () => g.setDrawRange(sol[0], sol[1])
}

function geometria(p, esboco) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', esboco ? new THREE.BufferAttribute(p.pos, 3) : new THREE.BufferAttribute(p.pos, 4))
  const n = new THREE.InterleavedBuffer(p.nor, 4)
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(n, 3, 0, true))
  g.setAttribute('aberto', new THREE.InterleavedBufferAttribute(n, 1, 3, true))
  for (const k of ['cor', 'dentro', 'meia', 'fio']) g.setAttribute(k, new THREE.BufferAttribute(p[k], 4, true))
  g.setIndex(new THREE.BufferAttribute(p.idx, 1))
  return g
}
export function malhaDePredio(partes, mats, t) {
  const grupo = new THREE.Group(), rodas = [], malhas = [], fixas = []
  for (const p of partes) {
    const g = geometria(p), m = new THREE.Mesh(g, mats.pronto.solido)
    if (!p.gira) { ordenar(g, p.idx, p.pos, t.giro); dirigir(m, t.giro) }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), p.raio * ESC + 1500)
    m.customDepthMaterial = mats.pronto.sombra
    m.castShadow = m.receiveShadow = true
    m.scale.setScalar(1 / ESC)
    if (p.gira) { m.position.set(...p.gira.centro); rodas.push({ m, eixo: new THREE.Vector3(...p.gira.direcao), vel: p.gira.vel }) }
    else fixas.push(m)
    malhas.push(m)
    grupo.add(m)
  }
  grupo.position.set(t.x, t.y, t.z)
  grupo.rotation.y = t.giro
  let vez = null, modo = 'inteiro'
  return {
    grupo, rodas, fixas,
    // `inteiro`: all of it. `rodas`: only what turns, over a portrait of the rest. `retrato`: the rest, for the portrait.
    modo(k) {
      if (k === modo) return
      modo = k
      for (const m of grupo.children) m.visible = k === 'inteiro' || (k === 'rodas') === rodas.some((r) => r.m === m)
      for (const { m } of rodas) m.castShadow = m.receiveShadow = k === 'inteiro'
    },
    vestir(k) { if (k === vez) return; vez = k; for (const m of malhas) { m.material = k.solido; m.customDepthMaterial = k.sombra } },
    liberar() { malhas.forEach((m) => m.geometry.dispose()) },
  }
}
export function malhaDeEsbocos(e, mats, fila) {
  for (let i = 3; i < e.fio.length; i += 4) e.fio[i] += fila * LUGARES
  const g = geometria(e, true), m = new THREE.Mesh(g, mats.esboco.solido)
  g.computeBoundingSphere()
  m.customDepthMaterial = mats.esboco.sombra
  m.castShadow = m.receiveShadow = true
  return m
}
