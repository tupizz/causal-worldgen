# Water, clouds, smoke and sound

## In plain words

None of these has a picture or a recording behind it.
The land says where water is, how deep and which way it goes, and a shader paints it moving.
A cloud is wherever a noise function says so, and the same function throws its shadow.
Smoke is a handful of soft dots going round, and every sound is a few beeps shaped by code.

## Water

![A river with a mill and a bridge in four steps: the carved bed, its depth, the direction of the current, the finished water](../media/assets/water-steps.webp)

The world is made in squares, and each square has a grid of points ([`mundo/oficina.js`](../../mundo/oficina.js)).
Where there is water, each point gets four things:

- **level**: how high the surface is.
- **depth**: the level minus the ground.
- **flow**: which way the river goes there, how fast, and how much it is a river and not a lake or the sea. It is faster where the bed drops and where it narrows.
- **cause**: whether something stands there to foam against, such as a bridge pillar, a mill wheel, a pier post or a rock. The foam trails downstream.

The shader in [`mundo/aguas.js`](../../mundo/aguas.js) draws from those numbers.
Shallow water lets the bed show and deep water darkens.
Flecks travel with the current, the bank gets a thin line of foam, and waves roll up the beaches of the sea.

![The same river moving](../media/assets/water-moving.gif)

A pattern that slides along a bending river would stretch and tear.
The shader avoids that by drawing two copies of the pattern half a cycle apart and fading from one to the other, so each is reset while it cannot be seen.

```glsl
float corre(vec2 p, vec2 d, float f, float vel, float s) { float k = nit(f); if (k <= 0.0) return 0.5; float t = uTempo * 0.42, a = fract(t), b = fract(t + 0.5), w = abs(a * 2.0 - 1.0); return mix(0.5, mix(ru(vec3((p - d * vel * (a - 0.5)) * f, s + uTempo * 0.12 + floor(t) * 3.7)), ru(vec3((p - d * vel * (b - 0.5)) * f, s + uTempo * 0.12 + floor(t + 0.5) * 3.7 + 9.0)), w), k); }
```

`d` is the direction of the current and `ru` is the noise.

In the world, houses, bridges and trees at the edge also show upside down in the water ([`mundo/reflexo.js`](../../mundo/reflexo.js)).
These pictures leave the reflections and the trees out.
The village game has a smaller river of its own, in [`cena/agua.js`](../../cena/agua.js).

### Run it

Save this as `try.mjs` in the project folder and run `node try.mjs`:

```js
import { criarOficina } from './mundo/oficina.js'

const workshop = criarOficina()
const tile = workshop.fazer({ faz: 'terreno', mundo: { semente: 7 }, nivel: 0, i: 8, j: -5 })
const { prof, fluxo, causa } = tile.agua
let wet = 0, deepest = 0, running = 0, foam = 0
for (let k = 0; k < prof.length; k++) {
  if (prof[k] <= 0) continue
  wet++
  deepest = Math.max(deepest, prof[k])
  if (fluxo[k * 4 + 3] > 0) running++
  if (causa[k * 2] > 0 || causa[k * 2 + 1] > 0) foam++ // something built, or a rock
}
console.log(`${wet} points under water, ${running} of them in a river, ${foam} with something to foam against`)
console.log(`deepest: ${deepest.toFixed(2)} m`)
// 2374 points under water, 2374 of them in a river, 617 with something to foam against
// deepest: 0.79 m
```

## Clouds

![The same view three times: the map of where clouds are, their shadows on the ground, the clouds with volume](../media/assets/clouds.webp)

1. **One question.** `fartura(p)` in [`mundo/ar.js`](../../mundo/ar.js) adds three sizes of noise and drifts them with time. Above 0.55 there is a cloud at `p`.
2. **Shadow.** The ground asks the same question at the point between itself and the sun, so every shadow belongs to a cloud.
3. **Volume.** [`mundo/nuvens.js`](../../mundo/nuvens.js) walks each line of sight through a layer between 72 and 104 metres up, in 14 steps, adding up how much cloud it crosses. Each cloud has a flat base, a round top and a ragged edge.

The volume is the expensive part.
It is drawn into a picture a quarter of the screen wide and high, and laid over the world.
On small screens it is a fifth, with 11 steps.

From near there is no cloud at all.
Shadows and clouds appear as the camera rises, and the sky parts over what you are looking at, so that the village stays in sight.
The village game, always seen from near, lays soft cloud shadows of its own over the picture ([`cena/nuvem.js`](../../cena/nuvem.js)).

## Smoke

![Smoke leaving a chimney pot](../media/assets/smoke.gif)

Each chimney has 14 puffs ([`cena/fumaca.js`](../../cena/fumaca.js)).
A puff is a square that always faces the camera, painted as a soft round blot with noise on its edge.
It is born at the mouth of the pot, grows, drifts, fades and is born again.
The graphics card works out where every puff is from the time alone, so the program only has to remember where the chimneys are and when each was lit.
The first puff of a new house leaves only when the house is finished.

## Sound

![The shape of six sounds of the game](../media/assets/sounds.webp)

There is no audio file.
[`jogo/som.js`](../../jogo/som.js) asks the browser for oscillators, which are pure tones, and shapes each with a very fast rise and a fade.
A piece of wood landing is a triangle wave that starts near 520 Hz and drops, and stone starts near 300 Hz.
Each landing is pitched a little differently, so a wall going up does not sound like a machine.
A finished building is three notes, and a finished village is five.

```js
peca(madeira) {
  if (!pronto() || ctx.currentTime - ultimo < 0.07) return
  ultimo = ctx.currentTime
  const f = (madeira ? 520 : 300) * (0.85 + Math.random() * 0.3)
  nota(f, f * 0.55, 0.05, 0.28, 'triangle')
},
```

## Make something different

| Change | You get |
| --- | --- |
| the colours in `materialDaAgua` | other water: muddy, green, dark |
| `0.55` and `0.65` in `nuvemEm` (`mundo/ar.js`) | more or fewer clouds |
| `NUVENS` in `mundo/ar.js` | a higher or deeper cloud layer |
| `TUFOS` and the drift in `cena/fumaca.js` | thicker smoke, or another wind |
| the frequencies in `jogo/som.js` | another voice for the game |

## Limits

- The water is a flat sheet with painted waves. It does not splash, and nothing floats on it.
- A fall is a patch of white water, not falling water.
- Smoke does not react to roofs or to the clouds.
- Sound is short effects only: no music and no sound of the surroundings.
- No test judges how any of this looks or sounds. That is done by eye and ear.
