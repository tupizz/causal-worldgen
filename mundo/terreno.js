// Draws the land: one shared grid per square, coloured by what the engine knows about each point (climate, rock, road, field, shore).
import * as THREE from 'three'
import { LUZES, LUZ_DA_HORA } from '../cena/dia.js'
import { RUIDO, MIUDO } from '../cena/glsl.js'
import { MATERIAS } from '../cena/solo.js'
import { N, DIST } from './oficina.js'
import { AR } from './ar.js'
import { CONTATO } from '../cena/contato.js'
import { CONTRALUZ } from '../cena/luz-que-entra.js'
import { dividir } from './soltar.js'

const V1 = N + 1, FAIXA = (DIST[1] - DIST[0]).toFixed(1), BASE = DIST[0].toFixed(1)
export const PASSOS = /* glsl */ `uniform float uRelevo, uClima, uVias, uCampos;`
const COR = /* glsl */ `
  uniform float uTempo, uAguas, uMata; uniform vec3 uSol;
  float fr(vec2 p, float f, float s) { return fino(vec3(p * f, s), f); }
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
    Object.assign(s.uniforms, uni, LUZES)
    s.vertexShader = 'attribute float altura; attribute vec4 nor, dist, clima, lavra, lume; varying vec3 vLume; varying vec3 vMundo, vNor; varying float vCava; varying vec4 vDist, vClima, vLavra;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position.x, altura, position.z); vMundo = (modelMatrix * vec4(transformed, 1.0)).xyz; vNor = nor.xyz; vCava = nor.w; vDist = dist * ${FAIXA} + ${BASE}; vClima = clima; vLavra = lavra; vLume = lume.xyz;`)
    s.fragmentShader = 'varying vec3 vLume; varying vec3 vMundo, vNor; varying float vCava; varying vec4 vDist, vClima, vLavra;\n' + PASSOS + LUZ_DA_HORA + RUIDO + MIUDO + AR + CONTATO + CONTRALUZ + MATERIAS + COR + s.fragmentShader.replace(/gl_FragColor = [^;]+;/, `
      vec2 p = vMundo.xz, dpx = dFdx(p), dpy = dFdy(p); float y = vMundo.y, via = vDist.x + (1.0 - uVias) * 12.0, agua = vDist.y, lote = vDist.z + (1.0 - uCampos) * 12.0, campo = vDist.w + (1.0 - uCampos) * 12.0;
      float umido = vClima.x, serra = vClima.y, geo = vClima.z * 2.0 - 1.0, mata = vClima.w;
      // Three sizes of chance, for edges and slow changes; none of them draws a patch by itself.
      float m1 = ru(vec3(p * 0.045, 20.0)), m2 = ru(vec3(p * 0.21, 41.0)), m3 = fr(p, 1.3, 5.0), lugar = ru(vec3(p * 0.23, 3.0));
      vec3 n = normalize(vNor); float ladeira = 1.0 - n.y, talude = ladeira, l = longe(), serrano = l * smoothstep(0.12, 0.42, serra) * max(smoothstep(0.05, 0.17, ladeira), smoothstep(27.0, 34.0, y) * 0.8) * (1.0 - uRelevo), quebra = 0.0;
      if (serrano > 0.0) { float e = 0.55 + uPixel * 0.5; quebra = quebras(p); vec2 d = (vec2(quebras(p + vec2(e, 0.0)), quebras(p + vec2(0.0, e))) - quebra) / e; n = normalize(n - vec3(d.x, 0.0, d.y) * 0.62 * serrano * n.y); talude = 1.0 - n.y; }

      // --- the causes ---
      // Water gathers in hollows and leaves the crests and the slopes that face the sun.
      float u = clamp(umido + vCava * 0.75 - dot(vNor.xz, uSol.xz) * 0.55 - smoothstep(6.0, 26.0, y) * 0.12 + (m1 - 0.5) * 0.34, 0.0, 1.0);
      // People wear the ground where they live and pass.
      float m4 = fr(p, 4.3, 27.0), pisado = max(max(smoothstep(1.0, -0.2, lote + (m3 - 0.5) * 0.8 + (m4 - 0.5) * 0.9), smoothstep(0.35, -0.25, vLavra.w * 4.0 - 1.0 + (m3 - 0.5) * 0.7) * uCampos), smoothstep(0.7, -0.1, via + (m2 - 0.5) * 0.9 + (m4 - 0.5) * 1.1) * 0.55);
      float praia = smoothstep(1.15, 0.55, y + (m3 - 0.5) * 0.35 + (m2 - 0.5) * 0.5) * smoothstep(-0.2, 0.7, 2.4 - ladeira * 9.0);
      float submerso = smoothstep(0.08, -0.10, agua + (m3 - 0.5) * 0.14);
      float nua = smoothstep(0.13, 0.25, ladeira + (m3 - 0.5) * 0.10 + (m2 - 0.5) * 0.10 + (serra - 0.5) * 0.12 + smoothstep(20.0, 33.0, y + (m2 - 0.5) * 9.0) * 0.15) * smoothstep(0.05, 0.3, serra + (ladeira - 0.2) * 0.8);
      float cascalho = smoothstep(0.35, 0.8, serra) * smoothstep(0.55, 0.75, m2 * 0.5 + m3 * 0.35 + ladeira * 1.2) * (1.0 - nua);
      float sombra = smoothstep(0.12, 0.7, mata);
      float corte = smoothstep(0.12, 0.30, ladeira + (m3 - 0.5) * 0.12) * (1.0 - smoothstep(0.05, 0.3, serra + (ladeira - 0.2) * 0.8)) * smoothstep(-0.3, 0.1, agua);
      float seco = 1.0 - submerso;

      // How much each material wants this point: grass, clover, earth, sand, mud, stone, leaves.
      float peso[7];
      peso[0] = 0.62 * seco;
      peso[1] = 0.86 * smoothstep(0.62, 0.86, u + (m2 - 0.5) * 0.28) * (1.0 - sombra) * (1.0 - pisado) * seco;
      peso[2] = max(max(pisado * 1.05, smoothstep(0.40, 0.14, u + (m2 - 0.5) * 0.3) * 0.74), max(corte * 1.2, smoothstep(0.7, 1.0, mata) * 0.25 + smoothstep(0.62, 0.9, m2 * 0.6 + m3 * 0.4) * (0.62 - 0.4 * u))) * seco;
      peso[3] = max(praia * 1.3, submerso * 0.8);
      peso[4] = smoothstep(0.85, 0.1, agua + (m2 - 0.5) * 0.5) * smoothstep(0.30, 0.6, u) * (1.0 - praia) * (1.0 - smoothstep(0.08, 0.22, ladeira)) * (1.2 - 0.6 * submerso);
      peso[5] = max(max(nua * 1.5, cascalho * 1.05), submerso * smoothstep(0.05, 0.95, m2 + serra * 0.4 + (m1 - 0.5) * 0.4) * 1.1);
      float clareira = smoothstep(0.42, 0.72, fr(p, 0.28, 33.0));
      peso[6] = smoothstep(0.30, 1.05, mata + (m2 - 0.5) * 0.7 + (m3 - 0.5) * 0.4) * 0.86 * seco * (1.0 - pisado * 0.6) * (1.0 - 0.45 * clareira);
      // Moss and low weeds where the light comes through.
      peso[1] = max(peso[1], sombra * (0.42 + 0.45 * clareira) * (1.0 - pisado) * seco);
      int c1 = 0, c2 = 0, c3 = 0; float w1 = -1.0, w2 = -1.0, w3 = -1.0;
      for (int i = 0; i < 7; i++) { float w = peso[i]; if (w > w1) { w3 = w2; c3 = c2; w2 = w1; c2 = c1; w1 = w; c1 = i; } else if (w > w2) { w3 = w2; c3 = c2; w2 = w; c2 = i; } else if (w > w3) { w3 = w; c3 = i; } }
      // The strongest meet by their own relief: the taller grains of one stand out of the others. A third is read
      // where it is close enough to show, so no two changing places ever leave a seam.
      // On a steep face stone is read along the face, or it would stretch down it.
      bool ingreme = ladeira > 0.28; vec2 pp = ingreme ? vec2(p.x + p.y, y * 1.4) : p; vec2 ppx = dFdx(vec2(vMundo.x + vMundo.z, y * 1.4)), ppy = dFdy(vec2(vMundo.x + vMundo.z, y * 1.4)); if (!ingreme) { ppx = dpx; ppy = dpy; }
      bool ve2 = w2 > max(0.001, w1 - 0.75), ve3 = w3 > max(0.001, w1 - 0.75);
      // The first tells how high the others must stand to show at all; one that cannot reach that is not read.
      vec4 t1 = c1 == 5 ? materia(c1, pp, ppx, ppy, lugar) : materia(c1, p, dpx, dpy, lugar); float a1 = w1 + (t1.a - 0.5) * 0.5; ve2 = ve2 && w2 + 0.5 > a1;
      vec4 t2 = ve2 ? (c2 == 5 ? materia(c2, pp, ppx, ppy, lugar) : materia(c2, p, dpx, dpy, lugar)) : t1; float a2 = ve2 ? w2 + (t2.a - 0.5) * 0.5 : -9.0; ve3 = ve3 && w3 + 0.5 > max(a1, a2);
      vec4 t3 = ve3 ? (c3 == 5 ? materia(c3, pp, ppx, ppy, lugar) : materia(c3, p, dpx, dpy, lugar)) : t1;
      vec3 alt3 = vec3(a1, a2, ve3 ? w3 + (t3.a - 0.5) * 0.5 : -9.0);
      vec3 fatia = max(alt3 - max(alt3.x, max(alt3.y, alt3.z)) + 0.25, 0.0); fatia /= fatia.x + fatia.y + fatia.z;

      // --- the colour of each ---
      vec3 rocha = rochaDe(serra, geo);
      vec3 capim = mix(vec3(0.56, 0.47, 0.21), vec3(0.42, 0.49, 0.18), smoothstep(0.22, 0.52, u)); capim = mix(capim, vec3(0.20, 0.34, 0.11), smoothstep(0.55, 0.86, u));
      // Grazed and trodden near the houses and along the ways.
      float gasto = max(smoothstep(9.0, 0.5, lote + (m2 - 0.5) * 5.0), smoothstep(4.0, 0.8, via + (m2 - 0.5) * 2.5)) * uCampos;
      capim = mix(capim, vec3(0.56, 0.50, 0.25), gasto * (0.35 + 0.4 * (gasto > 0.0 ? smoothstep(0.35, 0.7, fr(p, 0.35, 9.0)) : 0.0)));
      capim = mix(capim, vec3(0.45, 0.46, 0.29), smoothstep(17.0, 30.0, y + m2 * 5.0) * 0.75) * (0.93 + 0.14 * m1) * (0.90 + 0.2 * m3);
      vec3 pedra = vec3(0.0); float camada = 0.0;
      if (c1 == 5 || (c2 == 5 && fatia.y > 0.0) || (c3 == 5 && fatia.z > 0.0)) {
        camada = ru(vec3(p * 0.35, y * 1.7)); pedra = rocha * (0.76 + 0.3 * camada) * (0.86 + 0.28 * m2);
        // Beds of stone: bands that follow the height, seen only where the slope cuts through them.
        float talho = smoothstep(0.05, 0.22, ladeira), leitoY = y * 0.62 + ru(vec3(p * 0.06, 2.0)) * 5.0 + m3 * 0.5, faixa = ru(vec3(floor(leitoY) * 7.3, 1.0, 4.0)), junta = smoothstep(0.16, 0.0, abs(fract(leitoY) - 0.78) * 2.0);
        pedra *= mix(1.0, (0.80 + 0.34 * mix(faixa, ru(vec3(floor(leitoY + 1.0) * 7.3, 1.0, 4.0)), smoothstep(0.55, 1.0, fract(leitoY)))) * (1.0 - 0.16 * junta * nit(1.6)), talho); pedra *= mix(1.10, 0.82, smoothstep(0.08, 0.42, ladeira));
        pedra = mix(pedra, rocha * (0.78 + 0.13 * quebra) * (0.90 + 0.2 * m2), serrano * 0.7);
      }
      vec3 cor = vec3(0.0); vec2 relevo = vec2(0.0); float molha = 0.0, relva = 0.0;
      for (int q = 0; q < 3; q++) {
        float parte = fatia[q]; if (parte <= 0.0) continue;
        int c = q == 0 ? c1 : q == 1 ? c2 : c3; vec4 t = q == 0 ? t1 : q == 1 ? t2 : t3; float tom = t.b, alto = t.a; vec3 k; float forca = 1.0;
        if (c == 0) { k = capim * (0.42 + 1.18 * tom); k = mix(k, k * vec3(1.14, 1.08, 0.78), smoothstep(0.55, 0.9, tom)); forca = 0.8; relva += parte * tom; }
        else if (c == 1) { k = mix(capim, vec3(0.22, 0.40, 0.13), 0.6) * (0.55 + 0.92 * tom); forca = 0.7; }
        else if (c == 2) { vec3 barro = mix(vec3(0.52, 0.39, 0.24), vec3(0.37, 0.27, 0.17), smoothstep(0.3, 0.75, u)); k = mix(barro * (0.50 + 1.05 * tom), rocha * (0.7 + 0.5 * tom), smoothstep(0.70, 0.80, tom)); }
        else if (c == 3) { k = vec3(0.82, 0.72, 0.52) * (0.70 + 0.55 * tom) * (0.95 + 0.1 * m2); forca = 0.6; }
        else if (c == 4) { k = mix(vec3(0.36, 0.27, 0.17), vec3(0.27, 0.22, 0.155), smoothstep(0.35, 0.8, u)) * (0.72 + 0.66 * tom); molha += parte * smoothstep(0.36, 0.18, alto); forca = 0.8; }
        else if (c == 5) { k = pedra * (0.58 + 0.80 * tom); forca = 1.1; }
        else { k = tom < 0.26 ? vec3(0.24, 0.23, 0.11) * (0.7 + 1.8 * tom) : mix(mix(vec3(0.36, 0.27, 0.13), vec3(0.50, 0.38, 0.17), smoothstep(0.3, 0.6, tom)), mix(vec3(0.53, 0.43, 0.19), vec3(0.27, 0.32, 0.11), smoothstep(0.75, 0.95, tom)), smoothstep(0.55, 0.78, tom)); k *= 0.62 + 0.55 * alto; }
        cor += k * parte; relevo += (t.rg * 2.0 - 1.0) * parte * forca;
      }
      // Under the trees the ground is in their shade.
      cor *= mix(1.0, 0.86, sombra * seco) * mix(1.0, 0.80, sombra * l * uMata) * mix(1.0, 1.14, sombra * clareira);

      // Snow on the tops.
      float neve = y < 26.0 ? 0.0 : smoothstep(38.0, 43.5, y + (ru(vec3(p * 0.035, 8.0)) - 0.5) * 9.0 + (m3 - 0.5) * 4.0 - smoothstep(0.06, 0.40, talude) * mix(17.0, 13.0, serrano) - (quebra - 1.5) * 3.2 * serrano);
      if (neve > 0.0) { cor = mix(cor, vec3(0.735, 0.775, 0.845) * (0.95 + 0.1 * m2), neve); relevo *= 1.0 - neve * 0.85; }

      // Wet ground by the water is darker; under it the bed takes the colour of the depth and the light plays on it.
      cor *= mix(vec3(1.0), vec3(0.60, 0.57, 0.50), smoothstep(0.75, 0.1, agua + (m3 - 0.5) * 0.5) * (1.0 - smoothstep(-0.05, -0.3, agua)));
      if (submerso > 0.0) {
        // Silt settles on whatever lies under water: its grain stays, the big differences of colour do not.
        cor = mix(cor, cor * vec3(0.90, 0.93, 0.84), submerso);
        cor = mix(cor, vec3(0.66, 0.60, 0.45) * mix(1.0, dot(cor, vec3(0.3, 0.6, 0.1)) * 1.6, 0.35), submerso * 0.6);
        if (agua < -0.08) { float rede = 1.0 - abs(ru(vec3(p * 4.6 + vec2(0.0, uTempo * 0.5), uTempo * 0.5)) - ru(vec3(p * 4.1 + vec2(9.0, uTempo * 0.7), uTempo * 0.4 + 7.0))) * 3.2; cor *= 0.90 + 0.42 * smoothstep(0.45, 1.0, rede) * smoothstep(-0.1, -0.5, agua) * nit(4.6); }
      }
      // A stream narrower than a couple of pixels is still a line across the land.
      if (l > 0.0) { float risco = smoothstep(uPixel * 0.9, -uPixel * 0.2, agua) * l * uAguas * step(0.0, y); cor = mix(cor, vec3(0.42, 0.66, 0.82), risco * 0.85); }

      // Fields: ploughed rows along the lot, and from afar the colour of what grows on them.
      float dentro = smoothstep(0.02, -0.22, campo + (m3 - 0.5) * 0.12);
      if (dentro > 0.0) {
        float qual = floor(vLavra.x * 255.0 / 40.0 + 0.5), v = vLavra.y * 16.0 - 8.0, passo = qual < 1.5 ? 0.46 : 0.56, fila = abs(fract(v / passo) - 0.5) * 2.0, k = nit(1.0 / passo * 1.4);
        vec4 leira = materia(qual > 3.5 ? 0 : 2, p, dpx, dpy, lugar);
        vec3 solo = mix(vec3(0.42, 0.30, 0.19), vec3(0.31, 0.215, 0.13), fila * k + 0.5 * (1.0 - k)) * (0.66 + 0.7 * leira.b), planta = qual < 1.5 ? vec3(0.80, 0.63, 0.27) : qual < 2.5 ? vec3(0.32, 0.43, 0.17) : vec3(0.50, 0.41, 0.66), grama = qual < 4.5 ? vec3(0.42, 0.51, 0.19) : vec3(0.50, 0.57, 0.24);
        vec3 roca = mix(solo, planta * (0.86 + 0.28 * m2 + 0.1 * m3), max(l * (qual < 1.5 ? 0.7 : qual < 2.5 ? 0.25 : 0.55), qual < 1.5 ? 0.5 : 0.0));
        cor = mix(cor, qual > 3.5 ? grama * (0.55 + 0.9 * leira.b) * (0.9 + 0.2 * m2) : roca, dentro); relevo = mix(relevo, (leira.rg * 2.0 - 1.0) * 0.7 + (qual > 3.5 ? vec2(0.0) : vec2(0.0, sin(v / passo * 6.2832) * 0.5 * k)), dentro);
      }

      // Roads: earth packed by wheels, grass left between the tracks; stone where a village begins.
      float lado = via + (m3 - 0.5) * 0.7 + (m4 - 0.5) * 0.35, estrada = smoothstep(0.55, -0.35, lado);
      if (estrada > 0.0) {
        float pedras = smoothstep(0.25, 0.75, vLavra.z + (m3 - 0.5) * 0.5) * uVias;
        vec4 chao = materia(2, p, dpx, dpy, lugar); vec3 barro = mix(vec3(0.63, 0.515, 0.355), vec3(0.52, 0.415, 0.28), m2) * (0.70 + 0.62 * chao.b);
        barro = mix(barro, rocha * (0.6 + 0.6 * chao.b), smoothstep(0.70, 0.80, chao.b) * 0.8);
        barro *= 1.0 - 0.13 * smoothstep(0.2, 0.0, abs(via + 0.42)) * nit(1.5);
        float meio = smoothstep(-0.72, -0.88, via + (m3 - 0.5) * 0.25) * (1.0 - pedras) * smoothstep(0.35, 0.6, m3 * 0.6 + m2 * 0.5); barro = mix(barro, capim * (0.6 + 0.7 * t1.a), meio * 0.7);
        vec2 rb = (chao.rg * 2.0 - 1.0) * 0.8;
        if (pedras > 0.0) { vec2 c = calcamento(p / 0.40); float k = nit(3.4), junta = smoothstep(0.02, 0.13, c.x); vec3 laje = mix(rocha, vec3(0.70, 0.655, 0.565), 0.45) * mix(1.0, 0.80 + 0.36 * c.y, k) * (0.82 + 0.36 * chao.b); laje = mix(barro * 0.72, laje, mix(0.86, junta, k)); barro = mix(barro, laje, pedras); rb = mix(rb, (vec2(c.y, fract(c.y * 7.0)) - 0.5) * 0.35 * junta * k, pedras); }
        cor = mix(cor, barro, estrada); relevo = mix(relevo, rb, estrada);
      }

      // The relief of blades and stones turns each grain towards the sun or away from it.
      n = normalize(n + vec3(relevo.x, 0.0, relevo.y) * 0.85);

      // The two maps behind the land: height with contour lines, and how wet the soil is.
      if (uRelevo > 0.0) { float q = clamp(y / 38.0, 0.0, 1.0); vec3 m = y < 0.0 ? mix(vec3(0.62, 0.70, 0.74), vec3(0.40, 0.52, 0.60), clamp(-y / 9.0, 0.0, 1.0)) : mix(mix(vec3(0.56, 0.66, 0.45), vec3(0.86, 0.79, 0.55), smoothstep(0.0, 0.35, q)), mix(vec3(0.66, 0.50, 0.36), vec3(0.95), smoothstep(0.65, 1.0, q)), smoothstep(0.3, 0.72, q)); float l = y * 0.5, w = fwidth(l); m *= 1.0 - 0.32 * (1.0 - smoothstep(0.6, 1.5, abs(fract(l + 0.5) - 0.5) / max(w, 1e-4))) * (1.0 - smoothstep(0.25, 0.6, w)); cor = mix(cor, m, uRelevo); }
      if (uClima > 0.0) { float q = floor(umido * 14.0) / 14.0; vec3 m = mix(mix(vec3(0.86, 0.66, 0.36), vec3(0.80, 0.82, 0.52), smoothstep(0.12, 0.45, q)), mix(vec3(0.38, 0.66, 0.44), vec3(0.13, 0.44, 0.52), smoothstep(0.6, 0.95, q)), smoothstep(0.42, 0.66, q)); cor = mix(cor, m, uClima * step(0.0, agua) * step(0.0, y)); }

      // A low sun would turn every bank a hand high into a long dark stain, so the relief never shows more than it does at eleven.
      float bate = clamp(mix(n.y, dot(n, uSol) / uSol.y, min(1.0, uSol.y / length(uSol.xz) * 0.7505)), 0.0, 1.32), sol = getShadowMask() * nuvem(p - uSol.xz / uSol.y * y), junto = 1.0 - 0.28 * sombra * (1.0 - uRelevo) * (1.0 - uClima);
      // What stands close takes light of the sky away, never of the sun: from near its own map says how much, from afar the plot of the house does.
      float ab = min(1.0, mix(mix(0.62, 1.0, smoothstep(-0.15, 0.85, lote)), 1.0, uAreaContato.w)) * contato(p) * junto;
      vec3 base = cor;
      // Grass between the eye and a low sun glows at its tips.
      relva *= (1.0 - neve) * (1.0 - dentro) * clamp(1.0 - estrada, 0.0, 1.0) * contraluz(uSol) * 0.55;
      cor *= uLuz * (uNaSombra * ab + (1.0 - uNaSombra) * sol * (bate + relva * vec3(1.0, 1.05, 0.15)));
      // What the windows and the open doors throw on the ground around a house.
      cor += base * vec3(1.0, 0.56, 0.22) * aceso(vLume.yz) * 0.5 * vLume.x * (0.55 + 0.9 * m2);
      // Water standing in the hollows of the mud gives back a little of the sky.
      cor = mix(cor, vec3(0.50, 0.62, 0.72), clamp(molha, 0.0, 1.0) * 0.32 * (1.0 - l));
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
  for (const k of ['dist', 'clima', 'lavra', 'lume']) g.setAttribute(k, new THREE.BufferAttribute(r[k], 4, true))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, (r.baixo + r.alto) / 2, 0.5), 0.72 + (r.alto - r.baixo) / 2 / lado)
  const m = new THREE.Mesh(g, mat)
  m.scale.set(lado, 1, lado)
  m.receiveShadow = true
  // Drawn after everything solid: what trees and houses cover is then never painted.
  m.renderOrder = 1
  return m
}
export const gradeDaTerra = () => grade
