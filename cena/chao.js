// The ground: swells and river banks, grass with real blades, worn earth with pebbles, leaves under the trees, a gravel bed under the water.
import * as THREE from 'three'
import { criarSorteio } from '../gerador/base.js'
import { RUIDO, OCUPA } from './glsl.js'
import { texturaDoChao, LADRILHO, CLIVE } from './texturas.js'
import { FUNDO, SOL } from './luz.js'
import { NA_SOMBRA } from './dia.js'
import { CONTATO } from './contato.js'
import { CONTRALUZ } from './luz-que-entra.js'

const N = 384, LADO = 46
// What grows or lies at a point. `terra` holds worn earth, awake grass, wet soil and fallen leaves, painted by the plan of the village.
const COR_DO_CHAO = /* glsl */ `
  uniform sampler2D uTerra, uDetalhe, uClive; uniform vec3 uFundo; uniform float uCinza, uPixel, uOnda, uTempo, uNivel; uniform vec2 uCentro;
  vec3 relva(vec2 p, float a, float b) {
    vec3 g = mix(vec3(0.45, 0.51, 0.20), vec3(0.27, 0.375, 0.105), smoothstep(0.25, 0.75, a * 0.7 + b * 0.35));
    g = mix(g, vec3(0.59, 0.51, 0.26), smoothstep(0.58, 0.85, ru(vec3(p * 0.45, 20.0))) * 0.6);
    return mix(g, vec3(0.19, 0.33, 0.09), smoothstep(0.62, 0.8, ru(vec3(p * 0.9, 41.0))) * 0.5);
  }
  float ate(vec2 p, float a, float b) { return 1.0 - smoothstep(0.80, 1.02, length(p / vec2(24.0, 22.2)) + (a - 0.5) * 0.2 + (b - 0.5) * 0.07); }
  float acordada(vec2 p, vec4 t) { return max(t.g, 1.0 - smoothstep(uOnda - 3.0, uOnda, distance(p, uCentro))); }
`
export function criarChao(uni, { leve = false } = {}) {
  const terra = new Uint8Array(N * N * 4), tex = new THREE.DataTexture(terra, N, N)
  tex.magFilter = tex.minFilter = THREE.LinearFilter
  uni.uOnda = { value: -9 }
  uni.uCentro = { value: new THREE.Vector2() }
  const [detalhe, clive] = texturaDoChao(leve ? 512 : 1024), proprios = { uTerra: { value: tex }, uDetalhe: { value: detalhe }, uClive: { value: clive }, uFundo: { value: new THREE.Color(FUNDO) }, uNivel: { value: 0 } }
  const mat = new THREE.ShadowMaterial({ transparent: false })
  mat.customProgramCacheKey = () => 'chao'
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, proprios)
    s.vertexShader = 'varying vec3 vMundo, vNor;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position, 1.0)).xyz; vNor = normal;')
    s.fragmentShader = 'varying vec3 vMundo, vNor; uniform vec3 uSol;\n' + RUIDO + OCUPA + CONTATO + COR_DO_CHAO + s.fragmentShader.replace(/gl_FragColor = [^;]+;/, `
      vec2 p = vMundo.xz; vec4 t = texture2D(uTerra, p / ${LADO.toFixed(1)} + 0.5);
      float a = ru(vec3(p * 0.7, 1.0)), b = ru(vec3(p * 2.6, 5.0)), f = ru(vec3(p * 9.0, 9.0));
      // The same drawing at two sizes and angles, so the eye finds no repetition.
      vec4 d1 = texture2D(uDetalhe, p / ${LADRILHO}), d2 = texture2D(uDetalhe, mat2(0.8, 0.6, -0.6, 0.8) * p / ${(LADRILHO * 1.7).toFixed(3)} + 0.37);
      float dentro = ate(p, a, b), vida = acordada(p, t), fundo = uNivel - vMundo.y;
      float fio = mix(d1.b, d2.b, smoothstep(0.4, 0.6, b));
      vec3 cor = relva(p, a, b) * (0.62 + 0.72 * fio);
      // How the ground climbs, from its own normal map: blades where grass grows, pebbles where it is worn away.
      vec4 cl = (texture2D(uClive, p / ${LADRILHO}) * 255.0 - 127.5) * ${(CLIVE / 127).toFixed(6)}; vec2 sobe = cl.zw * (1.0 - smoothstep(0.4, 0.6, b));
      // Leaves pile up under the crowns.
      float monte = t.a * (0.55 + 0.9 * b), cai = step(0.02, d1.a) * smoothstep(0.35, 0.6, monte), cai2 = step(0.02, d2.a) * smoothstep(0.2, 0.45, monte);
      cor = mix(cor, vec3(0.36, 0.30, 0.17) * (0.8 + 0.4 * f), smoothstep(0.35, 0.95, monte) * 0.6);
      vec3 seca = mix(vec3(0.42, 0.27, 0.12), vec3(0.72, 0.52, 0.20), d2.a); seca = mix(seca, vec3(0.55, 0.50, 0.20), step(0.6, fract(d2.a * 7.0)) * 0.7);
      cor = mix(cor, seca, cai2);
      seca = mix(vec3(0.38, 0.22, 0.10), vec3(0.76, 0.50, 0.18), d1.a); cor = mix(cor, seca, cai);
      // Worn earth: trodden smooth in the middle, pebbles pushed to the sides.
      float gasto = smoothstep(0.3, 0.75, t.r + (b - 0.5) * 0.5 + (f - 0.5) * 0.35 + (0.5 - fio) * 0.28);
      vec3 barro = mix(vec3(0.60, 0.49, 0.335), vec3(0.50, 0.40, 0.27), a) * (0.86 + 0.28 * f) * (0.93 + 0.14 * ru(vec3(p * 31.0, 2.0)));
      float qual = smoothstep(0.42, 0.6, ru(vec3(p * 1.6, 13.0)) + (1.0 - abs(t.r * 2.0 - 1.0)) * 0.25), brita = smoothstep(0.06, 0.12, d1.r) * qual;
      vec3 pedrinha = mix(vec3(0.46, 0.45, 0.43), vec3(0.74, 0.69, 0.60), d1.g) * (0.72 + 0.5 * d1.r);
      barro = mix(barro * (1.0 - 0.3 * qual * (1.0 - brita) * smoothstep(0.0, 0.06, d1.r)), pedrinha, brita);
      cor = mix(cor, barro, gasto); sobe = mix(sobe, cl.xy * qual, gasto);
      // Wet soil along the water, then gravel and sand on the bed.
      float umido = max(t.b, 0.0) * (1.0 - smoothstep(-0.34, -0.06, -fundo)), leito = smoothstep(-0.07, 0.04, fundo + (b - 0.5) * 0.1);
      cor = mix(cor, cor * vec3(0.56, 0.54, 0.47), umido);
      float grao = max(d1.r, d2.r * 0.9), tomg = d1.r > d2.r * 0.9 ? d1.g : d2.g;
      vec3 areia = mix(vec3(0.47, 0.40, 0.28), vec3(0.58, 0.51, 0.37), f), cascalho = mix(vec3(0.30, 0.31, 0.29), vec3(0.62, 0.59, 0.51), tomg) * (0.6 + 0.6 * grao);
      vec3 bed = mix(areia, cascalho, smoothstep(0.07, 0.14, grao) * smoothstep(0.3, 0.55, a + 0.1)); bed = mix(bed, vec3(0.25, 0.30, 0.14), smoothstep(0.55, 0.8, ru(vec3(p * 1.3, 33.0))) * 0.5);
      // Light that the ripples gather on the bottom.
      float rede = 1.0 - abs(ru(vec3(p * 4.6 + vec2(0.0, uTempo * 0.5), uTempo * 0.5)) - ru(vec3(p * 4.1 + vec2(9.0, uTempo * 0.7), uTempo * 0.4 + 7.0))) * 3.2;
      bed *= 0.86 + 0.5 * smoothstep(0.45, 1.0, rede) * smoothstep(0.02, 0.2, fundo);
      cor = mix(cor, bed, leito); sobe = mix(sobe, cl.xy * 0.9, leito);
      // Steep banks lose their turf: bare earth in layers, with a few stones and roots.
      float escarpa = smoothstep(0.10, 0.34, 1.0 - normalize(vNor).y + (b - 0.5) * 0.16) * (1.0 - leito);
      vec3 terra2 = mix(vec3(0.36, 0.26, 0.16), vec3(0.54, 0.43, 0.29), ru(vec3(p * 5.0, vMundo.y * 26.0))) * (0.8 + 0.4 * f); terra2 = mix(terra2, pedrinha * 0.9, brita * 0.8);
      cor = mix(cor, terra2 * mix(1.0, 0.62, smoothstep(-0.1, 0.02, fundo + 0.02)), escarpa); sobe = mix(sobe, cl.xy * 0.9, escarpa);
      float fica = dentro * vida;
      // Shape of the swells plus the relief of blades and stones.
      vec3 n = normalize(vNor); n = normalize(n - vec3(sobe.x, 0.0, sobe.y) * 0.8 * fica);
      n = normalize(mix(vec3(0.0, 1.0, 0.0), n, fica));
      cor = mix(cor, vec3(dot(cor, vec3(0.3, 0.6, 0.1))) * 0.35 + uFundo * 0.62, uCinza);
      cor = mix(uFundo, cor, fica * (1.0 - uCinza * 0.55));
      float bate = clamp(dot(n, uSol) / uSol.y, 0.0, 1.45), luz = getShadowMask() * bate, ab = aberto(vMundo + vec3(0.0, 0.02, 0.0), vec3(0.0, 1.0, 0.0));
      cor *= ${NA_SOMBRA} * ab * contato(vMundo.xz) + (1.0 - ${NA_SOMBRA}) * luz; // the ground around takes light of the sky away, never of the sun
      gl_FragColor = vec4(cor, 1.0);`)
  }
  const malha = new THREE.Mesh(new THREE.BufferGeometry(), mat)
  malha.receiveShadow = true
  malha.frustumCulled = false

  // --- blades: they take the colour of the ground under them, so near and far look the same ---
  const TUFO = 6, matRelva = new THREE.ShadowMaterial({ transparent: false, side: THREE.DoubleSide })
  matRelva.customProgramCacheKey = () => 'relva'
  matRelva.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, proprios)
    s.vertexShader = 'attribute vec4 onde, jeito; uniform vec3 uSol; varying vec3 vCorRelva; varying float vAtraves;\n' + CONTRALUZ + RUIDO + COR_DO_CHAO + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
        vec2 q = onde.xz; vec4 t = textureLod(uTerra, q / ${LADO.toFixed(1)} + 0.5, 0.0); float a = ru(vec3(q * 0.7, 1.0)), b = ru(vec3(q * 2.6, 5.0));
        float h = onde.w * smoothstep(0.15, 0.7, ate(q, a, b) * acordada(q, t)), c = cos(jeito.x), g = sin(jeito.x);
        // Never thinner than a pixel: far blades get wider and fewer of them stay up.
        float larga = max(1.0, uPixel * 0.55 / 0.007); h *= step(jeito.z * larga * 0.45, 1.0);
        vec3 l = vec3(position.x * min(larga, 5.0), position.y * h, position.z * h);
        float vento = (sin(uTempo * 1.7 + q.x * 0.9 + q.y * 0.6) + 0.5 * sin(uTempo * 3.3 + jeito.y * 6.28)) * 0.16 * position.y * position.y * h;
        vec3 transformed = onde.xyz + vec3(l.x * c + l.z * g + vento, l.y, -l.x * g + l.z * c + vento * 0.5);
        vCorRelva = relva(q, a, b) * mix(0.55, 1.5, position.y) * (0.86 + 0.28 * jeito.y); vCorRelva = mix(vCorRelva, vec3(0.80, 0.72, 0.42), step(0.93, jeito.y) * position.y * 0.7);
        vCorRelva = mix(vCorRelva, uFundo * (0.72 + 0.2 * position.y), uCinza * 0.7); vAtraves = position.y * contraluz(uSol) * 0.6; // the sun comes through the tip of a blade that stands before it`)
    s.fragmentShader = 'varying vec3 vCorRelva; varying float vAtraves;\n' + s.fragmentShader.replace(/gl_FragColor = [^;]+;/, `gl_FragColor = vec4(vCorRelva * mix(${NA_SOMBRA}, vec3(1.0) + vAtraves * vec3(0.9, 1.0, 0.2), getShadowMask()), 1.0);`)
  }
  const relva = new THREE.Mesh(new THREE.InstancedBufferGeometry(), matRelva)
  relva.receiveShadow = true
  relva.frustumCulled = false
  {
    const s = criarSorteio(5), pos = [], idx = []
    for (let i = 0; i < TUFO; i++) {
      const a = (i / TUFO) * 6.28 + s.mais(0.4), r = s.entre(0.01, 0.05), x = Math.cos(a) * r, z = Math.sin(a) * r, cai = s.entre(0.2, 0.75), alto = s.entre(0.65, 1.1), c = Math.cos(a + 1.57), g = Math.sin(a + 1.57), k = pos.length / 3
      // z grows with the height of the tuft in the shader, so the lean is given as a share of it.
      pos.push(x - c * 0.007, 0, (z - g * 0.007) * 6, x + c * 0.007, 0, (z + g * 0.007) * 6, x + Math.cos(a) * 0.03 * cai, alto, z * 6 + Math.sin(a) * cai)
      idx.push(k, k + 1, k + 2)
    }
    relva.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    relva.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    relva.geometry.setIndex(idx)
  }

  let mudou = false, antes = -9
  const pintar = (x, z, r, canal, forca, mole = 0.6) => {
    const u = (x / LADO + 0.5) * N, v = (z / LADO + 0.5) * N, k = (r / LADO) * N, teto = Math.round(255 * forca)
    for (let j = Math.max(0, Math.floor(v - k)); j <= Math.min(N - 1, v + k); j++) for (let i = Math.max(0, Math.floor(u - k)); i <= Math.min(N - 1, u + k); i++) {
      // Cells already as strong as this brush can make them are left at once: trodden ground is painted over and over.
      const o = (i + j * N) * 4 + canal
      if (terra[o] >= teto) continue
      const a = i + 0.5 - u, b = j + 0.5 - v, d = Math.sqrt(a * a + b * b) / k
      if (d >= 1) continue
      const n = Math.round(255 * forca * Math.min(1, (1 - d) / mole))
      if (n > terra[o]) { terra[o] = n; mudou = true }
    }
  }
  const ler = (x, z, canal) => terra[(Math.min(N - 1, Math.max(0, Math.floor((x / LADO + 0.5) * N))) + Math.min(N - 1, Math.max(0, Math.floor((z / LADO + 0.5) * N))) * N) * 4 + canal] / 255

  function esculpir(relevo) {
    const n = leve ? 180 : 300, pos = new Float32Array((n + 1) ** 2 * 3), nor = new Float32Array((n + 1) ** 2 * 3), idx = new Uint32Array(n * n * 6), e = 0.09
    const em = (i) => (i === 0 ? -95 : i === n ? 95 : ((i / n) * 2 - 1) * (LADO / 2))
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = em(i), z = em(j), o = (i + j * (n + 1)) * 3, fora = i === 0 || j === 0 || i === n || j === n
      pos[o] = x; pos[o + 1] = fora ? 0 : relevo(x, z); pos[o + 2] = z
      const dx = fora ? 0 : relevo(x - e, z) - relevo(x + e, z), dz = fora ? 0 : relevo(x, z - e) - relevo(x, z + e), k = Math.hypot(dx, 2 * e, dz)
      nor[o] = dx / k; nor[o + 1] = (2 * e) / k; nor[o + 2] = dz / k
      if (i < n && j < n) { const a = i + j * (n + 1), b = a + 1, c = a + n + 1, q = (i + j * n) * 6; idx[q] = a; idx[q + 1] = c; idx[q + 2] = b; idx[q + 3] = b; idx[q + 4] = c; idx[q + 5] = c + 1 }
    }
    malha.geometry.dispose()
    malha.geometry = new THREE.BufferGeometry()
    malha.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    malha.geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    malha.geometry.setIndex(new THREE.BufferAttribute(idx, 1))
  }
  function semear(vila) {
    const s = criarSorteio(vila.receita.semente + 9), max = leve ? 16000 : 46000, onde = new Float32Array(max * 4), jeito = new Float32Array(max * 4)
    const lotes = vila.terrenos.filter((t) => t.tipo !== 'ponte'), dentro = (t, x, z) => { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.giro), k = Math.sin(t.giro), f = t.tipo === 'horta' ? -0.2 : 0.02; return Math.abs(dx * c - dz * k) < t.L / 2 + f && Math.abs(dx * k + dz * c) < t.D / 2 + f }
    let n = 0
    for (let i = 0; i < max * 1.7 && n < max; i++) {
      const x = s.entre(-22, 22), z = s.entre(-20.5, 20.5), gasta = ler(x, z, 0), y = vila.relevo(x, z)
      if (Math.hypot(x / 22, z / 20.5) > 1 || s.r() < gasta * 1.9 - 0.25 || y < vila.agua.nivel + 0.05 || lotes.some((t) => dentro(t, x, z))) continue
      const alta = 0.5 + 0.5 * Math.sin(x * 1.1 + z * 0.4) * Math.sin(z * 0.9 - x * 0.3)
      onde.set([x, y - 0.01, z, (0.06 + 0.13 * alta * s.r() + 0.05 * s.r()) * (1 - gasta * 0.6) * (1 - ler(x, z, 3) * 0.35)], n * 4)
      jeito.set([s.entre(0, 6.28), s.r(), s.r(), 0], n * 4)
      n++
    }
    for (const [nome, d] of [['onde', onde], ['jeito', jeito]]) relva.geometry.setAttribute(nome, new THREE.InstancedBufferAttribute(d.subarray(0, n * 4), 4))
    relva.geometry.instanceCount = n
  }
  const COPA = { carvalho: 1.7, bordo: 1.6, macieira: 0.8, betula: 1, salgueiro: 1.3, pinheiro: 1 }
  return {
    malha, relva,
    moldar(vila) {
      terra.fill(0)
      for (const e of vila.estradas) e.pontos.forEach(([x, z], i) => { if (i % 2 === 0) pintar(x, z, e.larg / 2 + 0.75, 0, 1) })
      pintar(vila.praca.x, vila.praca.z, vila.praca.r + 1, 0, 1, 0.25)
      for (const t of vila.terrenos) if (t.tipo !== 'horta') { const c = Math.cos(t.giro), k = Math.sin(t.giro); for (let u = -t.L / 2; u <= t.L / 2; u += 0.5) for (let v = -t.D / 2; v <= t.D / 2; v += 0.5) if (Math.abs(u) > t.L / 2 - 0.9 || Math.abs(v) > t.D / 2 - 0.9) pintar(t.x + u * c + v * k, t.z - u * k + v * c, 0.85, 0, v > t.D / 2 - 0.9 ? 0.85 : 0.5) }
      for (const [x, z, m] of vila.agua.margem) for (const k of [-1, 1]) pintar(x + k * m, z, 0.95, 2, 1)
      for (const [x, z, m] of vila.agua.margem) for (let q = -m; q <= m; q += 0.3) pintar(x + q, z, 0.4, 2, 1)
      for (const p of vila.pecas) if (p.flora && COPA[p.flora.sp]) pintar(p.flora.x, p.flora.z, COPA[p.flora.sp] * p.flora.k * 1.15, 3, p.flora.sp === 'bordo' ? 1 : 0.8, 0.9)
      uni.uCentro.value.set(vila.praca.x, vila.praca.z)
      proprios.uNivel.value = vila.agua.nivel
      esculpir(vila.relevo)
      semear(vila)
      tex.needsUpdate = true
      mudou = false
    },
    // How bare and dry the ground is at a point: worn earth away from the water.
    seca: (x, z) => Math.max(0, ler(x, z, 0) * 1.6 - 0.6) * (1 - ler(x, z, 2)),
    // Where somebody has walked, the grass comes alive.
    pisar(x, z, r = 3.4) { pintar(x, z, r, 1, 1, 0.5) },
    enviar(agora) { if (mudou && (agora - antes > 0.12 || agora < antes)) { tex.needsUpdate = true; mudou = false; antes = agora } },
  }
}
