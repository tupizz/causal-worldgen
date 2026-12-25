// Rivers, lakes and sea: light blue, clear over the shallows, running where the engine says the current goes.
// Foam only where something makes it: the bank of fast water, a fall, whatever stands in the current, waves on a beach.
import * as THREE from 'three'
import { LUZES } from '../cena/dia.js'
import { RUIDO } from '../cena/glsl.js'
import { AR, ALTURA_NUVEM } from './ar.js'
import { gradeDaTerra } from './terreno.js'

export function materialDaAgua(uni) {
  const mat = new THREE.ShadowMaterial({ transparent: true, depthWrite: false })
  mat.customProgramCacheKey = () => 'mundo-agua'
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, LUZES)
    s.vertexShader = 'attribute float nivel, prof; attribute vec2 causa; uniform float uCasas, uMata; attribute vec4 fluxo; varying vec3 vMundo; varying float vProf, vCausa; varying vec4 vFluxo;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, nivel, position.z); vMundo = (modelMatrix * vec4(transformed, 1.0)).xyz; vProf = prof; vCausa = max(causa.x * uCasas, causa.y * uMata); vFluxo = fluxo;')
    s.fragmentShader = 'varying vec3 vMundo; varying float vProf, vCausa; varying vec4 vFluxo; uniform float uTempo, uPixel, uAguas, uNivel, uReflete; uniform vec3 uSol, uOlho3, uLuzAgua; uniform sampler2D uReflexo, uFundoReflexo; uniform mat4 uEspelho; uniform vec4 uAlturaReflexo;\n' + RUIDO + AR + `
      float nit(float f) { return 1.0 - smoothstep(0.22, 0.6, f * uPixel); }
      // Waves of two moments, one fading in while the other fades out: the pattern follows any bend without tearing.
      float corre(vec2 p, vec2 d, float f, float vel, float s) { float k = nit(f); if (k <= 0.0) return 0.5; float t = uTempo * 0.42, a = fract(t), b = fract(t + 0.5), w = abs(a * 2.0 - 1.0); return mix(0.5, mix(ru(vec3((p - d * vel * (a - 0.5)) * f, s + uTempo * 0.12 + floor(t) * 3.7)), ru(vec3((p - d * vel * (b - 0.5)) * f, s + uTempo * 0.12 + floor(t + 0.5) * 3.7 + 9.0)), w), k); }
    ` + s.fragmentShader.replace(/gl_FragColor = [^;]+;/, `
      if (vProf < -0.06) discard;
      vec2 p = vMundo.xz, d = vFluxo.xy; float rapido = clamp(vFluxo.z * 0.4, 0.0, 1.0), rio = vFluxo.w, vel = 1.6 + rapido * 4.0, mar = (1.0 - rio) * smoothstep(0.08, 0.03, abs(vMundo.y));
      float a = corre(p, d, 1.3, vel, 1.0), b = corre(p, d, 3.6, vel, 5.0), c = corre(p, d, 9.5, vel * 1.2, 9.0), onda = ru(vec3(p * 0.11 + uTempo * 0.03, uTempo * 0.07));
      // The lie of the surface: broad swell and ripples, a river far busier than a lake.
      vec2 incl = vec2(a - 0.5 + (c - 0.5) * 0.5, b - 0.5 + (c - 0.5) * 0.3) * mix(0.35 + 0.3 * mar, 1.0 + rapido, rio);

      // Colour by depth: the bed shows through the shallows, the blue closes and darkens as it goes down.
      float raso = 1.0 - smoothstep(0.02, 0.75, vProf + (onda - 0.5) * 0.12), fundo = smoothstep(0.8, 4.0, vProf);
      vec3 cor = mix(vec3(0.36, 0.64, 0.85), vec3(0.48, 0.75, 0.88), 1.0 - smoothstep(0.3, 1.6, vProf));
      cor = mix(cor, vec3(0.46, 0.75, 0.80), raso * 0.6); cor = mix(cor, vec3(0.22, 0.47, 0.70), fundo * 0.8);
      cor += (a - 0.5) * 0.12 * rio + (onda - 0.5) * 0.07;
      // The sky on the slopes of the waves: paler on one side, deeper on the other.
      cor = mix(cor, vec3(0.74, 0.85, 0.96), clamp(incl.y * 0.6, 0.0, 0.32));
      cor *= 1.0 - clamp(-incl.y * 0.28, 0.0, 0.16);

      // Flecks carried down the river tell which way it runs, and how fast.
      cor += smoothstep(0.64, 0.88, b * 0.65 + c * 0.35) * vec3(0.20, 0.21, 0.21) * rio * (0.55 + 0.45 * rapido);

      // And the clouds themselves, where the mirrored line of sight meets their layer.
      cor = mix(cor, vec3(0.74, 0.84, 0.96), nuvemEm(p + uOlho3.xz / uOlho3.y * ${ALTURA_NUVEM.toFixed(1)}) * 0.22);

      // What stands at the edge shows upside down, broken by the ripples.
      float cobre = mix(0.16, 0.86, smoothstep(0.0, 0.8, vProf)), ha = uReflete * (1.0 - smoothstep(0.35, 1.2, abs(vMundo.y - uNivel))) * (1.0 - longe());
      if (ha > 0.0) {
        vec4 q = uEspelho * vec4(vMundo.x, uNivel, vMundo.z, 1.0);
        if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) {
          // The higher what is mirrored, the more the ripples pull it apart and the fainter it gets: no edge stays straight.
          float z = texture2D(uFundoReflexo, q.xy).r, alto = z < 1.0 ? max(0.0, dot(uAlturaReflexo, vec4(q.xy, z, 1.0))) : 1.5;
          vec2 onde = incl * (0.3 + 0.1 * min(alto, 6.0)) + (vec2(ru(vec3(p * 2.3 + vec2(0.0, uTempo * 0.7), 11.0)), ru(vec3(p * 2.3 + 9.0, uTempo * 0.6))) - 0.5) * (0.1 + 0.06 * min(alto, 6.0));
          vec4 u = uEspelho * vec4(vMundo.x + onde.x, uNivel, vMundo.z + onde.y, 1.0), r = vec4(0.0);
          for (int i = -2; i <= 2; i++) { vec4 t = texture2D(uReflexo, u.xy + vec2(0.0, float(i) * (0.001 + 0.0005 * min(alto, 6.0)))); r += vec4(t.rgb * t.a, t.a) * (0.3 - 0.05 * abs(float(i))) ; }
          r.rgb /= max(r.a, 0.001); r.a /= 1.2;
          float k = r.a * ha * mix(1.0, 0.5, smoothstep(1.5, 7.0, alto));
          vec3 espelhado = max(mix(vec3(dot(r.rgb, vec3(0.3, 0.6, 0.1))), r.rgb, 1.7), 0.0);
          cor = mix(cor, espelhado * 0.9 + vec3(0.0, 0.01, 0.03), k * 0.8 * (1.0 - 0.15 * rio)); cobre = mix(cobre, 0.9, k * 0.7);
        }
      }

      // From above: bands of calm and ruffled water, and sparks where the ruffled ones face the sun.
      float l = longe(), sombra = getShadowMask() * nuvem(p); if (l > 0.0) {
        vec2 w = vec2(dot(p, vec2(0.94, 0.34)), dot(p, vec2(-0.34, 0.94))); float brisa = ru(vec3(w * vec2(0.022, 0.075) + uTempo * 0.02, 3.0 + uTempo * 0.03)) * 0.6 + ru(vec3(w * vec2(0.07, 0.24) + uTempo * 0.05, 9.0)) * 0.4;
        cor = mix(cor, cor * mix(vec3(0.80, 0.90, 0.98), vec3(1.10, 1.06, 1.03), smoothstep(0.36, 0.66, brisa)), l * (1.0 - rio * 0.6));
        cor = mix(cor, vec3(0.24, 0.50, 0.70), fundo * 0.45 * l);
        // Sparks are always about two pixels wide, so their grid changes with the distance, in whole steps.
        float g = exp2(floor(log2(0.60 / uPixel))); vec2 q = p * g; float faisca = ru(vec3(q + uTempo * 0.5, uTempo * 1.3)) * ru(vec3(q * 0.71 - uTempo * 0.4, 5.0 + uTempo)); cor += vec3(0.30, 0.29, 0.25) * smoothstep(0.52, 0.72, faisca) * smoothstep(0.46, 0.66, brisa) * l * (1.0 - rio * 0.6) * sombra;
      }
      // Near: the sun glints on the crests that turn their face to it.
      float brilho = smoothstep(0.10, 0.34, dot(incl, normalize(uSol.xz))) * mix(0.3, 1.0, rio) * smoothstep(0.62, 0.82, c * 0.7 + ru(vec3(p * 5.0 + uTempo, uTempo * 1.7)) * 0.3) * (1.0 - l) * sombra;
      cor += vec3(0.55, 0.50, 0.36) * brilho;

      // Foam. A thin line where water meets the bank, stronger where it runs; white water on falls and against what stands in it.
      float beira = 1.0 - smoothstep(0.0, 0.05 + uPixel * 0.4, vProf + (b - 0.5) * 0.08 + 0.012 * sin(uTempo * 1.2 + (p.x + p.y) * 1.4));
      float espuma = max(beira * (0.34 + 0.4 * rapido * rio), max(smoothstep(0.25, 0.9, rapido) * 0.8, vCausa));
      // Waves reach the beach: lines at a depth that lessens as time goes, breaking where it is shallow.
      if (mar > 0.0 && vProf < 1.8) {
        float fase = fract(vProf * 1.15 + uTempo * 0.21 + (onda - 0.5) * 0.5 + (a - 0.5) * 0.12), crista = smoothstep(0.55, 0.92, fase) * smoothstep(1.0, 0.95, fase), perto = smoothstep(1.8, 0.35, vProf) * mar;
        cor = mix(cor, cor * 1.14 + 0.03, crista * perto); cor *= 1.0 - 0.10 * smoothstep(0.3, 0.55, fase) * smoothstep(0.62, 0.55, fase) * perto;
        espuma = max(espuma, smoothstep(0.75, 0.93, fase) * smoothstep(1.0, 0.95, fase) * smoothstep(1.1, 0.15, vProf) * mar * 1.1);
      }
      float bolha = smoothstep(0.25, 0.75, b * 0.45 + c * 0.55), branca = smoothstep(0.55, 0.90, espuma * 0.55 + bolha * 0.65 - 0.06) * smoothstep(0.03, 0.3, espuma);
      cor = mix(cor, vec3(0.93, 0.97, 0.98), branca * 0.9);
      cor *= uLuzAgua * mix(vec3(0.52, 0.60, 0.70), vec3(1.0), sombra); cobre = max(cobre, max(branca * 0.92, brilho * 0.8));
      // Mist over water takes the blue of the water and only half hides it, so a river is blue at any hour. It also covers the bed, which lies in the white mist of the land.
      if (uAreaNevoa.w > 0.0) { vec2 v = neblina(vMundo); cor = mix(cor, vec3(0.60, 0.83, 1.06) * dot(uCorNevoa, vec3(0.3, 0.6, 0.1)) * (0.88 + 0.24 * v.y), v.x * 0.5); cobre = mix(cobre, 0.95, v.x); }
      cor = comVeu(cor, vMundo);
      gl_FragColor = vec4(cor, cobre * smoothstep(-0.02, 0.07, vProf) * uAguas);`)
  }
  return mat
}
export function malhaDaAgua(a, mat, lado) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', gradeDaTerra().pos)
  g.setAttribute('nivel', new THREE.BufferAttribute(a.nivel, 1))
  g.setAttribute('prof', new THREE.BufferAttribute(a.prof, 1))
  g.setAttribute('fluxo', new THREE.BufferAttribute(a.fluxo, 4, true))
  g.setAttribute('causa', new THREE.BufferAttribute(a.causa, 2, true))
  g.setIndex(new THREE.BufferAttribute(a.idx, 1))
  const m = new THREE.Mesh(g, mat)
  m.scale.set(lado, 1, lado)
  m.frustumCulled = false
  m.receiveShadow = true
  m.renderOrder = 3
  m.userData.agua = true
  return m
}
