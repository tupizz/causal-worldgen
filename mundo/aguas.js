// Rivers, lakes and sea: light blue, running where the engine says the current goes.
import * as THREE from 'three'
import { RUIDO } from '../cena/glsl.js'
import { AR } from './ar.js'
import { gradeDaTerra } from './terreno.js'

export function materialDaAgua(uni) {
  const mat = new THREE.ShadowMaterial({ transparent: true, depthWrite: false })
  mat.customProgramCacheKey = () => 'mundo-agua'
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni)
    s.vertexShader = 'attribute float nivel, prof; attribute vec4 fluxo; varying vec3 vMundo; varying float vProf; varying vec4 vFluxo;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, nivel, position.z); vMundo = (modelMatrix * vec4(transformed, 1.0)).xyz; vProf = prof; vFluxo = fluxo;')
    s.fragmentShader = 'varying vec3 vMundo; varying float vProf; varying vec4 vFluxo; uniform float uTempo, uPixel, uAguas;\n' + RUIDO + AR + `
      float nit(float f) { return 1.0 - smoothstep(0.22, 0.6, f * uPixel); }
      // Waves of two moments, one fading in while the other fades out: the pattern follows any bend without tearing.
      float corre(vec2 p, vec2 d, float f, float vel, float s) { float k = nit(f); if (k <= 0.0) return 0.5; float t = uTempo * 0.42, a = fract(t), b = fract(t + 0.5), w = abs(a * 2.0 - 1.0); return mix(0.5, mix(ru(vec3((p - d * vel * (a - 0.5)) * f, s + uTempo * 0.25 + floor(t) * 3.7)), ru(vec3((p - d * vel * (b - 0.5)) * f, s + uTempo * 0.25 + floor(t + 0.5) * 3.7 + 9.0)), w), k); }
    ` + s.fragmentShader.replace(/gl_FragColor = [^;]+;/, `
      if (vProf < -0.06) discard;
      vec2 p = vMundo.xz, d = vFluxo.xy; float rapido = clamp(vFluxo.z * 0.4, 0.0, 1.0), rio = vFluxo.w, vel = 1.6 + rapido * 4.0;
      float a = corre(p, d, 1.3, vel, 1.0), b = corre(p, d, 3.6, vel, 5.0), c = corre(p, d, 9.5, vel * 1.2, 9.0), onda = ru(vec3(p * 0.11 + uTempo * 0.03, uTempo * 0.07));
      float raso = 1.0 - smoothstep(0.03, 0.55, vProf), fundo = smoothstep(0.6, 4.5, vProf);
      vec3 agua = mix(vec3(0.36, 0.63, 0.83), vec3(0.56, 0.78, 0.90), clamp(raso + (a - 0.5) * 0.5 + (onda - 0.5) * 0.35, 0.0, 1.0)); agua = mix(agua, vec3(0.20, 0.45, 0.68), fundo * 0.8); agua = mix(agua, vec3(0.50, 0.80, 0.84), raso * (1.0 - rio) * 0.7);
      vec3 cor = agua + smoothstep(0.66, 0.9, b * 0.65 + c * 0.4) * vec3(0.26, 0.28, 0.28) - smoothstep(0.62, 0.9, 1.0 - b) * 0.04;
      // From above: bands of calm and ruffled water, and sparks where the ruffled ones face the sun.
      float l = longe(); if (l > 0.0) {
        vec2 w = vec2(dot(p, vec2(0.94, 0.34)), dot(p, vec2(-0.34, 0.94))); float brisa = ru(vec3(w * vec2(0.022, 0.075) + uTempo * 0.02, 3.0 + uTempo * 0.03)) * 0.6 + ru(vec3(w * vec2(0.07, 0.24) + uTempo * 0.05, 9.0)) * 0.4;
        cor = mix(cor, cor * mix(vec3(0.80, 0.90, 0.98), vec3(1.10, 1.06, 1.03), smoothstep(0.36, 0.66, brisa)), l * (1.0 - rio * 0.6));
        cor = mix(cor, vec3(0.24, 0.50, 0.70), fundo * 0.45 * l);
        // Sparks are always about two pixels wide, so their grid changes with the distance, in whole steps.
        float g = exp2(floor(log2(0.42 / uPixel))); vec2 q = p * g; float faisca = ru(vec3(q + uTempo * 0.5, uTempo * 1.3)) * ru(vec3(q * 0.71 - uTempo * 0.4, 5.0 + uTempo)); cor += vec3(0.40, 0.38, 0.33) * smoothstep(0.50, 0.66, faisca) * smoothstep(0.46, 0.66, brisa) * l * (1.0 - rio * 0.6);
      }
      // Foam: a thin line on the shore that breathes, and white water where the bed drops.
      float beira = 1.0 - smoothstep(0.0, 0.06 + uPixel * 0.4, vProf + (b - 0.5) * 0.06 + 0.015 * sin(uTempo * 1.2 + (p.x + p.y) * 1.4)), mar = (1.0 - rio) * smoothstep(0.42, 0.5, fract(vProf * 0.9 + uTempo * 0.07 + (a - 0.5) * 0.35)) * smoothstep(0.62, 0.5, fract(vProf * 0.9 + uTempo * 0.07 + (a - 0.5) * 0.35)) * smoothstep(0.95, 0.2, vProf) * 0.7;
      float espuma = max(max(beira * 0.5, mar), smoothstep(0.25, 0.9, rapido) * 0.85), branca = smoothstep(0.52, 0.82, espuma * 0.55 + (b * 0.6 + c * 0.4) * 0.6) * smoothstep(0.03, 0.3, espuma);
      cor = mix(cor, vec3(0.93, 0.97, 0.98), branca * 0.85);
      cor *= mix(vec3(0.52, 0.60, 0.70), vec3(1.0), getShadowMask() * nuvem(p)); cor = comAr(cor, vMundo);
      // Still shallows by the sea keep their colour, a stream shows its stones.
      float cobre = max(mix(0.84, mix(0.52, 0.30, rio), raso * raso) + fundo * 0.14, branca * 0.9);
      gl_FragColor = vec4(cor, cobre * smoothstep(-0.03, 0.02, vProf) * uAguas);`)
  }
  return mat
}
export function malhaDaAgua(a, mat, lado) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', gradeDaTerra().pos)
  g.setAttribute('nivel', new THREE.BufferAttribute(a.nivel, 1))
  g.setAttribute('prof', new THREE.BufferAttribute(a.prof, 1))
  g.setAttribute('fluxo', new THREE.BufferAttribute(a.fluxo, 4, true))
  g.setIndex(new THREE.BufferAttribute(a.idx, 1))
  const m = new THREE.Mesh(g, mat)
  m.scale.set(lado, 1, lado)
  m.frustumCulled = false
  m.receiveShadow = true
  m.renderOrder = 3
  return m
}
