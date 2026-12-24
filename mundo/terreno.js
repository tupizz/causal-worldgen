// Draws the land: one shared grid per square, coloured by what the engine knows about each point (climate, rock, road, field, shore).
import * as THREE from 'three'
import { RUIDO } from '../cena/glsl.js'
import { LADRILHO } from '../cena/texturas.js'
import { N, DIST } from './oficina.js'
import { AR } from './ar.js'
import { dividir } from './soltar.js'

const V1 = N + 1, FAIXA = (DIST[1] - DIST[0]).toFixed(1), BASE = DIST[0].toFixed(1)
export const PASSOS = /* glsl */ `uniform float uRelevo, uClima, uVias, uCampos;`
const COR = /* glsl */ `
  uniform sampler2D uDetalhe; uniform float uPixel, uTempo, uAguas, uMata; uniform vec3 uSol;
  float nit(float f) { return 1.0 - smoothstep(0.22, 0.6, f * uPixel); }
  float fr(vec2 p, float f, float s) { float k = nit(f); return k > 0.0 ? mix(0.5, ru(vec3(p * f, s)), k) : 0.5; }
  vec3 relva(vec2 p, float a, float b, float umido, float y) {
    vec3 g = mix(vec3(0.45, 0.51, 0.20), vec3(0.27, 0.375, 0.105), 0.5 + (smoothstep(0.25, 0.75, a * 0.7 + b * 0.35) - 0.5) * mix(0.42, 1.0, nit(5.0)));
    float g1 = ru(vec3(p * 0.045, 20.0)), g2 = ru(vec3(p * 0.21, 41.0));
    g = mix(g, vec3(0.59, 0.51, 0.26), smoothstep(0.52, 0.9, g2 * 0.45 + g1 * 0.6) * 0.6);
    g = mix(g, vec3(0.64, 0.545, 0.29), smoothstep(0.50, 0.24, umido + (g2 - 0.5) * 0.16) * 0.85);
    g = mix(g, vec3(0.17, 0.30, 0.085), smoothstep(0.56, 0.86, umido + (g1 - 0.5) * 0.2) * 0.62);
    return mix(g, vec3(0.44, 0.45, 0.27), smoothstep(17.0, 30.0, y + g2 * 5.0) * 0.75);
  }
  // Same limits as the engine: granite in the mountains, then schist, limestone and sandstone from one side of the country to the other.
  vec3 rochaDe(float serra, float geo) {
    vec3 c = mix(mix(vec3(0.335, 0.35, 0.375), vec3(0.67, 0.61, 0.49), smoothstep(-0.27, -0.17, geo)), vec3(0.62, 0.47, 0.315), smoothstep(0.15, 0.25, geo));
    return mix(c, vec3(0.40, 0.405, 0.40), smoothstep(0.37, 0.47, serra));
  }
  // Gullies and broken faces, in metres, for mountains seen whole: the grid of the land is too wide to hold them.
  float quebras(vec2 p) { float a = 1.0 - abs(ru(vec3(p * 0.15, 5.0)) * 2.0 - 1.0), b = 1.0 - abs(ru(vec3(p * 0.36 + a * 0.35, 11.0)) * 2.0 - 1.0), c = 1.0 - abs(ru(vec3(p * 0.83, 17.0)) * 2.0 - 1.0); return a * a * 2.3 + b * b * 1.15 + c * c * 0.42; }
  // Paving stones: distance to the nearest joint and one number per stone.
  vec2 calcamento(vec2 p) {
    vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = 0.5 + 0.36 * (vec2(sorte(vec3(i + g, 1.0)), sorte(vec3(i + g, 7.0))) - 0.5) * 2.0, r = g + o - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = sorte(vec3(i + g, 3.0)); } else if (d < d2) d2 = d; }
    return vec2(sqrt(d2) - sqrt(d1), id);
  }
`
export function materialDoTerreno(uni) {
  const mat = new THREE.ShadowMaterial({ transparent: false })
  mat.customProgramCacheKey = () => 'mundo-chao'
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni)
    s.vertexShader = 'attribute float altura; attribute vec4 nor, dist, clima, lavra; varying vec3 vMundo, vNor; varying vec4 vDist, vClima, vLavra;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position.x, altura, position.z); vMundo = (modelMatrix * vec4(transformed, 1.0)).xyz; vNor = nor.xyz; vDist = dist * ${FAIXA} + ${BASE}; vClima = clima; vLavra = lavra;`)
    s.fragmentShader = 'varying vec3 vMundo, vNor; varying vec4 vDist, vClima, vLavra;\n' + PASSOS + RUIDO + AR + COR + s.fragmentShader.replace(/gl_FragColor = [^;]+;/, `
      vec2 p = vMundo.xz; float y = vMundo.y, via = vDist.x + (1.0 - uVias) * 12.0, agua = vDist.y, lote = vDist.z + (1.0 - uCampos) * 12.0, campo = vDist.w + (1.0 - uCampos) * 12.0;
      float umido = vClima.x, serra = vClima.y, geo = vClima.z * 2.0 - 1.0, mata = vClima.w;
      float a = fr(p, 0.7, 1.0), b = fr(p, 2.6, 5.0), f = fr(p, 9.0, 9.0), g = ru(vec3(p * 0.16, 3.0));
      vec3 n = normalize(vNor); float ladeira = 1.0 - n.y, talude = ladeira, l = longe(), serrano = l * smoothstep(0.12, 0.42, serra) * max(smoothstep(0.05, 0.17, ladeira), smoothstep(27.0, 34.0, y) * 0.8) * (1.0 - uRelevo), quebra = 0.0;
      if (serrano > 0.0) { float e = 0.55 + uPixel * 0.5; quebra = quebras(p); vec2 d = (vec2(quebras(p + vec2(e, 0.0)), quebras(p + vec2(0.0, e))) - quebra) / e; n = normalize(n - vec3(d.x, 0.0, d.y) * 0.62 * serrano * n.y); talude = 1.0 - n.y; }
      vec4 d1 = texture2D(uDetalhe, p / ${LADRILHO}), d2 = texture2D(uDetalhe, mat2(0.8, 0.6, -0.6, 0.8) * p / ${(LADRILHO * 1.7).toFixed(3)} + 0.37);
      float perto = nit(9.0), fio = mix(d1.b, d2.b, smoothstep(0.4, 0.6, b));
      vec3 cor = relva(p, a, b, umido, y) * mix(0.93, 0.62 + 0.72 * fio, perto); float alt = fio * 0.012;

      // Forest floor: shade, old leaves, less grass.
      float sombra = smoothstep(0.12, 0.7, mata), monte = sombra * (0.5 + 0.8 * b), cai = step(0.02, d1.a) * smoothstep(0.4, 0.7, monte) * perto, cai2 = step(0.02, d2.a) * smoothstep(0.25, 0.55, monte) * perto;
      cor = mix(cor, mix(vec3(0.33, 0.35, 0.15), vec3(0.21, 0.26, 0.10), g), sombra * 0.66); cor *= mix(1.0, 0.60, sombra * l * uMata);
      cor = mix(cor, mix(vec3(0.42, 0.27, 0.12), vec3(0.72, 0.52, 0.20), d2.a), cai2 * 0.5); cor = mix(cor, mix(vec3(0.38, 0.22, 0.10), vec3(0.70, 0.50, 0.20), d1.a), cai * 0.6);

      // Bare rock where the slope is too steep for soil, then loose stones below it, and snow on the tops.
      vec3 rocha = rochaDe(serra, geo); float camada = ru(vec3(p * 0.35, y * 1.7)), veio = fr(p, 4.0, y * 2.6);
      vec3 pedra = rocha * (0.70 + 0.34 * camada + 0.26 * veio) * (0.86 + 0.28 * g); // Beds of stone: bands that follow the height, seen only where the slope cuts through them.
      float talho = smoothstep(0.05, 0.22, ladeira), leitoY = y * 0.62 + ru(vec3(p * 0.06, 2.0)) * 5.0 + b * 0.5, faixa = ru(vec3(floor(leitoY) * 7.3, 1.0, 4.0)), junta = smoothstep(0.16, 0.0, abs(fract(leitoY) - 0.78) * 2.0);
      pedra *= mix(1.0, (0.80 + 0.34 * mix(faixa, ru(vec3(floor(leitoY + 1.0) * 7.3, 1.0, 4.0)), smoothstep(0.55, 1.0, fract(leitoY)))) * (1.0 - 0.16 * junta * nit(1.6)), talho); pedra *= mix(1.10, 0.80, smoothstep(0.08, 0.42, ladeira)); pedra = mix(pedra, rocha * (0.78 + 0.13 * quebra) * (0.90 + 0.2 * g), serrano * 0.7);
      float nua = smoothstep(0.13, 0.25, ladeira + (b - 0.5) * 0.10 + (g - 0.5) * 0.10 + (serra - 0.5) * 0.12 + smoothstep(20.0, 33.0, y + (g - 0.5) * 9.0) * 0.15) * smoothstep(0.05, 0.3, serra + (ladeira - 0.2) * 0.8);
      float cascalho = smoothstep(0.35, 0.8, serra) * smoothstep(0.55, 0.75, g * 0.5 + b * 0.35 + ladeira * 1.2) * (1.0 - nua);
      cor = mix(cor, rocha * (0.72 + 0.5 * max(d1.r, 0.35 * f)), cascalho * 0.75); cor = mix(cor, pedra, nua); alt = mix(alt, veio * 0.05 + camada * 0.08, nua);
      // Lower down a steep cut shows earth.
      float corte = smoothstep(0.12, 0.30, ladeira + (b - 0.5) * 0.12) * (1.0 - smoothstep(0.05, 0.3, serra + (ladeira - 0.2) * 0.8)) * smoothstep(-0.3, 0.1, agua);
      cor = mix(cor, mix(vec3(0.36, 0.26, 0.16), vec3(0.54, 0.43, 0.29), ru(vec3(p * 2.0, y * 13.0))) * (0.85 + 0.3 * f), corte * 0.8);
      float neve = smoothstep(38.0, 43.5, y + (ru(vec3(p * 0.035, 8.0)) - 0.5) * 9.0 + (b - 0.5) * 4.0 + (f - 0.5) * 2.0 - smoothstep(0.06, 0.40, talude) * mix(17.0, 13.0, serrano) - (quebra - 1.5) * 3.2 * serrano); cor = mix(cor, vec3(0.735, 0.775, 0.845) * (0.95 + 0.1 * g), neve); alt *= 1.0 - neve;

      // Shore: sand by the sea, dark wet soil by rivers and lakes, gravel on the bed.
      float praia = smoothstep(1.15, 0.55, y + (b - 0.5) * 0.35 + (g - 0.5) * 0.5) * smoothstep(-0.2, 0.7, 2.4 - ladeira * 9.0); vec3 areia = mix(vec3(0.80, 0.71, 0.52), vec3(0.70, 0.60, 0.42), g * 0.6 + f * 0.4);
      cor = mix(cor, areia, praia * (1.0 - nua)); alt = mix(alt, f * 0.004, praia);
      cor = mix(cor, cor * vec3(0.60, 0.57, 0.50), smoothstep(0.75, 0.1, agua + (b - 0.5) * 0.5) * (1.0 - smoothstep(-0.05, -0.3, agua)));
      float leito = smoothstep(0.06, -0.10, agua + (b - 0.5) * 0.12), grao = max(d1.r, d2.r * 0.9) * perto + 0.4 * (1.0 - perto), tomg = d1.r > d2.r * 0.9 ? d1.g : d2.g;
      vec3 bed = mix(mix(vec3(0.47, 0.40, 0.28), vec3(0.58, 0.51, 0.37), f), mix(rocha * 0.62, rocha * 1.05, tomg) * (0.6 + 0.6 * grao), smoothstep(0.07, 0.14, grao) * smoothstep(0.3, 0.55, a + 0.1)); bed = mix(bed, areia * 0.92, praia);
      float rede = 1.0 - abs(ru(vec3(p * 4.6 + vec2(0.0, uTempo * 0.5), uTempo * 0.5)) - ru(vec3(p * 4.1 + vec2(9.0, uTempo * 0.7), uTempo * 0.4 + 7.0))) * 3.2;
      bed *= 0.86 + 0.5 * smoothstep(0.45, 1.0, rede) * smoothstep(-0.1, -0.5, agua) * nit(4.6); cor = mix(cor, bed, leito); alt = mix(alt, grao * 0.02, leito);

      // A stream narrower than a couple of pixels is still a line across the land.
      if (l > 0.0) { float risco = smoothstep(uPixel * 0.9, -uPixel * 0.2, agua) * l * uAguas * step(0.0, y); cor = mix(cor, vec3(0.42, 0.66, 0.82), risco * 0.85); }

      // Fields: ploughed rows along the lot, and from afar the colour of what grows on them.
      float dentro = smoothstep(0.02, -0.22, campo + (b - 0.5) * 0.12), qual = floor(vLavra.x * 255.0 / 40.0 + 0.5), v = vLavra.y * 16.0 - 8.0;
      if (dentro > 0.0) {
        float passo = qual < 1.5 ? 0.46 : 0.56, fila = abs(fract(v / passo) - 0.5) * 2.0, k = nit(1.0 / passo * 1.4);
        vec3 solo = mix(vec3(0.42, 0.30, 0.19), vec3(0.31, 0.215, 0.13), fila * k + 0.5 * (1.0 - k)) * (0.84 + 0.32 * f), planta = qual < 1.5 ? vec3(0.80, 0.63, 0.27) : qual < 2.5 ? vec3(0.32, 0.43, 0.17) : vec3(0.50, 0.41, 0.66), grama = qual < 4.5 ? vec3(0.42, 0.51, 0.19) : vec3(0.50, 0.57, 0.24);
        vec3 roca = mix(solo, planta * (0.86 + 0.28 * g + 0.1 * b), max(l * (qual < 1.5 ? 0.7 : qual < 2.5 ? 0.25 : 0.55), qual < 1.5 ? 0.5 : 0.0)); vec3 capim = grama * mix(0.94, 0.66 + 0.6 * fio, perto) * (0.88 + 0.24 * g);
        cor = mix(cor, qual > 3.5 ? capim : roca, dentro); alt = mix(alt, qual > 3.5 ? fio * 0.008 : (1.0 - fila) * 0.05 * k, dentro);
      }

      // Roads: earth packed by wheels, grass left between the tracks; stone where a village begins.
      float lado = via + (b - 0.5) * 0.34 + (f - 0.5) * 0.16 + (0.5 - fio) * 0.2 * perto, estrada = smoothstep(0.22, -0.16, lado), pedras = smoothstep(0.25, 0.75, vLavra.z + (b - 0.5) * 0.5) * uVias;
      vec3 barro = mix(vec3(0.63, 0.515, 0.355), vec3(0.52, 0.415, 0.28), a) * (0.88 + 0.24 * f); float brita = smoothstep(0.06, 0.12, d1.r) * smoothstep(0.45, 0.6, ru(vec3(p * 1.6, 13.0)) + smoothstep(-0.5, 0.1, via) * 0.2) * perto;
      barro = mix(barro, rocha * (0.8 + 0.5 * d1.r) * mix(0.85, 1.15, d1.g), brita * 0.8); float trilha = smoothstep(0.2, 0.0, abs(via + 0.42)); barro *= 1.0 - 0.13 * trilha * nit(1.5);
      float meio = smoothstep(-0.72, -0.88, via + (b - 0.5) * 0.25) * (1.0 - pedras) * smoothstep(0.35, 0.6, a * 0.6 + g * 0.5); barro = mix(barro, cor * 0.96, meio * 0.7);
      if (pedras > 0.0 && estrada > 0.0) { vec2 c = calcamento(p / 0.40); float k = nit(3.4), junta = smoothstep(0.02, 0.13, c.x); vec3 laje = mix(rocha, vec3(0.70, 0.655, 0.565), 0.45) * mix(1.0, 0.80 + 0.36 * c.y, k) * (0.9 + 0.2 * f); laje = mix(barro * 0.72, laje, mix(0.86, junta, k)); barro = mix(barro, laje, pedras); alt = mix(alt, junta * 0.02, pedras * estrada * k); }
      cor = mix(cor, barro, estrada);
      float batida = max(smoothstep(0.9, 0.05, lote + (b - 0.5) * 0.7) * 0.72, smoothstep(0.2, -0.2, vLavra.w * 4.0 - 1.0 + (b - 0.5) * 0.5) * 0.85 * uCampos) * (1.0 - estrada) * step(0.0, agua); cor = mix(cor, barro, batida);

      // Relief of blades and stones.
      vec3 px = dFdx(vMundo), py = dFdy(vMundo), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
      n = normalize(abs(det) * n - sign(det) * (dFdx(alt) * r1 + dFdy(alt) * r2) * 0.9 * step(uPixel, 0.03));

      // The two maps behind the land: height with contour lines, and how wet the soil is.
      if (uRelevo > 0.0) { float q = clamp(y / 38.0, 0.0, 1.0); vec3 m = y < 0.0 ? mix(vec3(0.62, 0.70, 0.74), vec3(0.40, 0.52, 0.60), clamp(-y / 9.0, 0.0, 1.0)) : mix(mix(vec3(0.56, 0.66, 0.45), vec3(0.86, 0.79, 0.55), smoothstep(0.0, 0.35, q)), mix(vec3(0.66, 0.50, 0.36), vec3(0.95), smoothstep(0.65, 1.0, q)), smoothstep(0.3, 0.72, q)); float l = y * 0.5, w = fwidth(l); m *= 1.0 - 0.32 * (1.0 - smoothstep(0.6, 1.5, abs(fract(l + 0.5) - 0.5) / max(w, 1e-4))) * (1.0 - smoothstep(0.25, 0.6, w)); cor = mix(cor, m, uRelevo); }
      if (uClima > 0.0) { float q = floor(umido * 14.0) / 14.0; vec3 m = mix(mix(vec3(0.86, 0.66, 0.36), vec3(0.80, 0.82, 0.52), smoothstep(0.12, 0.45, q)), mix(vec3(0.38, 0.66, 0.44), vec3(0.13, 0.44, 0.52), smoothstep(0.6, 0.95, q)), smoothstep(0.42, 0.66, q)); cor = mix(cor, m, uClima * step(0.0, agua) * step(0.0, y)); }

      float bate = clamp(dot(n, uSol) / uSol.y, 0.0, 1.32), luz = getShadowMask() * bate * nuvem(p), ab = mix(0.62, 1.0, smoothstep(-0.15, 0.85, lote)) * (1.0 - 0.28 * sombra * (1.0 - uRelevo) * (1.0 - uClima));
      cor *= mix(vec3(0.40, 0.45, 0.54), vec3(1.0), luz) * ab;
      gl_FragColor = vec4(comAr(cor, vMundo), 1.0);`)
  }
  return mat
}

let grade = null
export function malhaDoTerreno(r, mat, lado) {
  if (!grade) {
    const pos = new Float32Array(V1 * V1 * 3), idx = new Uint16Array(N * N * 6)
    for (let j = 0; j < V1; j++) for (let i = 0; i < V1; i++) { pos[(i + j * V1) * 3] = i / N; pos[(i + j * V1) * 3 + 2] = j / N }
    // Alternating diagonals, so ridges do not all lean the same way.
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i + j * V1, b = a + 1, c = a + V1, d = c + 1; idx.set((i + j) % 2 ? [a, c, b, b, c, d] : [a, c, d, a, d, b], (i + j * N) * 6) }
    grade = { pos: dividir(new THREE.BufferAttribute(pos, 3)), idx: dividir(new THREE.BufferAttribute(idx, 1)) }
  }
  const g = new THREE.BufferGeometry()
  g.setIndex(grade.idx)
  g.setAttribute('position', grade.pos)
  g.setAttribute('altura', new THREE.BufferAttribute(r.altura, 1))
  g.setAttribute('nor', new THREE.BufferAttribute(r.normal, 4, true))
  for (const k of ['dist', 'clima', 'lavra']) g.setAttribute(k, new THREE.BufferAttribute(r[k], 4, true))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, (r.baixo + r.alto) / 2, 0.5), 0.72 + (r.alto - r.baixo) / 2 / lado)
  const m = new THREE.Mesh(g, mat)
  m.scale.set(lado, 1, lado)
  m.receiveShadow = true
  // Drawn after everything solid: what trees and houses cover is then never painted.
  m.renderOrder = 1
  return m
}
export const gradeDaTerra = () => grade
