// Pond: renders the scene from the mirrored camera and samples it with small ripples.
import * as THREE from 'three'
import { RUIDO } from './glsl.js'

// Linear colours: shallow, deep and the line along the bank; `reflexo` is how much of the scene shows on the surface.
const CINZA = { clara: [0.80, 0.835, 0.845], funda: [0.72, 0.765, 0.785], margem: [0.70, 0.735, 0.745], reflexo: 0.88 }
export const AZUL = { clara: [0.56, 0.78, 0.90], funda: [0.36, 0.63, 0.83], margem: [0.42, 0.66, 0.80], reflexo: 0.6 }

// The river of the village: ripples carried by the current, foam where the water meets stone and wood.
const CORRENTE = RUIDO + /* glsl */ `
  uniform sampler2D uReflexo; uniform float uTempo, uForca, uCinza, uPixel, uOnda; uniform vec3 uClara, uFunda, uSol; uniform vec4 uEspuma[16];
  varying vec4 vUv; varying vec3 vPos; varying float vBorda; // here vBorda is the depth of the water, in metres
  void main() {
    vec2 p = vPos.xz; float t = uTempo * 0.75, longe = smoothstep(0.02, 0.05, uPixel);
    // The current runs towards -z; every pattern slides with it, the large ones slower.
    float a = ru(vec3(p.x * 1.5, p.y * 0.8 + t, uTempo * 0.12)), b = ru(vec3(p.x * 4.2, p.y * 2.1 + t * 2.6, uTempo * 0.3)), c = ru(vec3(p.x * 11.0, p.y * 4.5 + t * 6.0, uTempo * 0.6));
    vec2 onda = vec2(a - 0.5 + (b - 0.5) * 0.6, (b - 0.5) * 0.8 + (c - 0.5) * 0.4);
    vec4 r = texture2D(uReflexo, vUv.xy / vUv.w + onda * 0.006);
    float raso = 1.0 - smoothstep(0.03, 0.42, vBorda), beira = 1.0 - smoothstep(0.0, 0.055, vBorda + (b - 0.5) * 0.05 + 0.012 * sin(uTempo * 1.3 + p.y * 2.0));
    vec3 agua = mix(uFunda, uClara, clamp(raso + (a - 0.5) * 0.45, 0.0, 1.0));
    vec3 cor = mix(agua, r.rgb / max(r.a, 0.001) * 0.92 + 0.012, r.a * uForca);
    // Flecks carried down the river, and the sun on the crests that turn to it.
    cor += smoothstep(0.64, 0.88, b * 0.65 + c * 0.35) * vec3(0.14, 0.15, 0.15) * (1.0 - longe * 0.5);
    cor += smoothstep(0.08, 0.3, dot(onda, normalize(uSol.xz))) * smoothstep(0.6, 0.82, c * 0.7 + ru(vec3(p * 7.0 + uTempo, uTempo * 1.7)) * 0.3) * vec3(0.30, 0.28, 0.20) * (1.0 - longe);
    cor -= smoothstep(0.62, 0.9, 1.0 - b) * 0.04;
    float espuma = beira * 0.42;
    for (int i = 0; i < 16; i++) {
      vec4 e = uEspuma[i]; if (e.w <= 0.0) continue;
      vec2 d = p - e.xy; d.y = d.y > 0.0 ? d.y * 1.6 : d.y * 0.42; // the trail stretches downstream
      espuma = max(espuma, e.w * (1.0 - smoothstep(0.1, 1.0, length(d) / e.z)));
    }
    float bolha = ru(vec3(p.x * 7.0, p.y * 5.0 + t * 4.2, uTempo * 0.5)) * 0.6 + ru(vec3(p.x * 17.0, p.y * 13.0 + t * 9.0, uTempo)) * 0.4;
    float branca = smoothstep(0.56, 0.84, espuma * 0.5 + bolha * 0.62) * smoothstep(0.02, 0.3, espuma); cor = mix(cor, vec3(0.93, 0.97, 0.98), branca * 0.85);
    cor = mix(cor, vec3(dot(cor, vec3(0.3, 0.6, 0.1))), uCinza);
    // Both ends melt into the background instead of being cut off.
    float ponta = 1.0 - smoothstep(15.8, 18.8, abs(p.y) + (a - 0.5) * 2.2);
    // Near the banks the bed shows through.
    float cobre = mix(0.86, 0.3, raso * raso) + smoothstep(0.2, 0.9, r.a * uForca) * 0.12; cobre = max(cobre, branca * 0.9);
    gl_FragColor = vec4(cor, cobre * smoothstep(-0.02, 0.02, vBorda) * ponta);
    #include <colorspace_fragment>
  }
`

export function criarAgua(renderer, tempo, cores = CINZA, uni = null) {
  const espumas = Array.from({ length: 16 }, () => new THREE.Vector4())
  const alvo = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType })
  const espelho = new THREE.OrthographicCamera()
  espelho.userData.espelho = true
  const matriz = new THREE.Matrix4()
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uReflexo: { value: alvo.texture }, uMatriz: { value: matriz }, uTempo: tempo, uClara: { value: cores.clara }, uFunda: { value: cores.funda }, uMargem: { value: cores.margem }, uForca: { value: cores.reflexo }, ...(uni && { uCinza: uni.uCinza, uPixel: uni.uPixel, uOnda: uni.uOnda, uRuido: uni.uRuido, uSol: uni.uSol, uEspuma: { value: espumas } }) },
    vertexShader: /* glsl */ `
      attribute float borda;
      uniform mat4 uMatriz;
      varying vec4 vUv; varying vec3 vPos; varying float vBorda;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vPos = w.xyz; vBorda = borda; vUv = uMatriz * w;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: uni ? CORRENTE : /* glsl */ `
      uniform sampler2D uReflexo; uniform float uTempo, uForca; uniform vec3 uClara, uFunda, uMargem;
      varying vec4 vUv; varying vec3 vPos; varying float vBorda;
      void main() {
        vec2 p = vPos.xz;
        float a = sin(p.x * 5.0 + p.y * 7.0 + uTempo * 1.6) + sin(p.x * -9.0 + p.y * 6.0 - uTempo * 1.1) * 0.6;
        float b = sin((p.x + p.y) * 13.0 + uTempo * 2.2);
        vec2 uv = vUv.xy / vUv.w + vec2(a * 0.0011 + b * 0.0004, a * 0.0006);
        vec4 r = texture2D(uReflexo, uv);
        vec3 agua = mix(uClara, uFunda, 1.0 - vBorda);
        vec3 cor = mix(agua, r.rgb / max(r.a, 0.001) * 0.9 + 0.012, r.a * uForca);
        float margem = smoothstep(0.965, 0.985, vBorda);
        cor = mix(cor, uMargem, margem * 0.35);
        gl_FragColor = vec4(cor, 1.0 - smoothstep(0.985, 1.0, vBorda));
        #include <colorspace_fragment>
      }`,
  })
  const malha = new THREE.Mesh(new THREE.BufferGeometry(), material)
  malha.visible = false
  let nivel = 0
  const corte = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.01)]
  const limpo = new THREE.Color()

  return {
    malha,
    // [x, z, radius, strength] of each thing standing in the current.
    espumar(lista) { espumas.forEach((e, i) => e.set(...(lista[i] ?? [0, 0, 1, 0]))) },
    moldar(lago, relevo) {
      malha.visible = !!lago
      if (!lago) return
      nivel = lago.nivel ?? 0
      corte[0].constant = -nivel - 0.01
      const pos = [], borda = [], idx = []
      if (lago.margem) {
        // River: a ribbon whose `borda` grows towards both banks and both ends.
        const colunas = uni ? Array.from({ length: 29 }, (_, i) => ((i - 14) / 14) * 1.16) : [-1, -0.97, -0.9, -0.7, -0.35, 0, 0.35, 0.7, 0.9, 0.97, 1], m = lago.margem.length
        lago.margem.forEach(([x, z, meia], i) => {
          const t = Math.min(i, m - 1 - i), ponta = t === 0 ? 1 : t === 1 ? 0.985 : 0
          for (const c of colunas) {
            pos.push(x + c * meia, uni ? nivel : 0.012, z)
            borda.push(uni ? nivel - relevo(x + c * meia, z) : Math.max(Math.abs(c), ponta))
          }
          if (i) for (let k = 0; k < colunas.length - 1; k++) {
            const a = (i - 1) * colunas.length + k, b = a + 1, c = a + colunas.length, d = c + 1
            idx.push(a, c, b, b, c, d)
          }
        })
      } else {
      const n = lago.contorno.length
      const aneis = [0, 0.5, 0.9, 1]
      aneis.forEach((k) => lago.contorno.forEach(([x, z]) => {
        pos.push(lago.centro[0] + (x - lago.centro[0]) * k, 0.012, lago.centro[1] + (z - lago.centro[1]) * k)
        borda.push(k)
      }))
      for (let r = 0; r < aneis.length - 1; r++) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = r * n + i, b = r * n + j, c = a + n, d = b + n
        idx.push(a, b, c, b, d, c)
      }
      }
      malha.geometry.dispose()
      malha.geometry = new THREE.BufferGeometry()
      malha.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      malha.geometry.setAttribute('borda', new THREE.Float32BufferAttribute(borda, 1))
      malha.geometry.setIndex(idx)
    },
    // Sets the mirrored camera for this view and returns it, or nothing without water.
    mirar(camera) {
      if (!malha.visible) return null
      const cima = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
      const frente = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position)
      espelho.position.copy(camera.position).setY(2 * nivel - camera.position.y)
      espelho.up.set(cima.x, -cima.y, cima.z)
      espelho.lookAt(frente.x, 2 * nivel - frente.y, frente.z)
      // The mirror swaps left and right, so an off-centre view must lean to the other side.
      espelho.projectionMatrix.copy(camera.projectionMatrix)
      espelho.projectionMatrix.elements[12] *= -1
      espelho.projectionMatrixInverse.copy(espelho.projectionMatrix).invert()
      espelho.updateMatrixWorld()
      matriz.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
        .multiply(espelho.projectionMatrix).multiply(espelho.matrixWorldInverse)
      return espelho
    },
    refletir(cena, camera, esconder) {
      if (!this.mirar(camera)) return
      // Moving water hides the difference, so the river reflects at half size.
      const t = renderer.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(uni ? 0.5 : 1).floor()
      if (alvo.width !== t.x || alvo.height !== t.y) alvo.setSize(t.x, t.y)
      const estados = esconder.map((o) => o.visible)
      esconder.forEach((o) => (o.visible = false))
      malha.visible = false
      const fundo = cena.background, alfa = renderer.getClearAlpha()
      renderer.getClearColor(limpo)
      cena.background = null
      renderer.setClearColor(0x000000, 0)
      renderer.clippingPlanes = corte
      renderer.setRenderTarget(alvo)
      renderer.clear()
      renderer.render(cena, espelho)
      renderer.setRenderTarget(null)
      renderer.clippingPlanes = []
      renderer.setClearColor(limpo, alfa)
      cena.background = fundo
      renderer.shadowMap.autoUpdate = false
      esconder.forEach((o, i) => (o.visible = estados[i]))
      malha.visible = true
    },
  }
}
