# People

## In plain words

Nobody in a village was drawn by an artist, and there is no animation file.
The code rolls dice for each person: how tall, what face, what hair, what clothes, how they walk.
Then it builds the body out of rings, ties the rings to a skeleton, and moves the skeleton by saying where the hands and feet should be.

## Who somebody is

![Twelve villagers: baker, smith, fisher, weaver, beekeeper, woodcutter, potter, farmer, innkeeper, mason, a child and an elder](../media/assets/villagers.webp)

`vestir` in [`jogo/gente/aparencia.js`](../../jogo/gente/aparencia.js) turns a person's number into a description: body measures, skin, face, hair, beard, clothes and the way they move.
The same person comes out the same every time.

A trade leaves its mark in one of a few cuts and colours: the baker's white cap, the smith's leather apron, the beekeeper's veil, the fisher's high boots.
Children have larger heads and shorter legs, and elders stoop, walk in shorter steps and often carry a stick.

A village is dressed together, by `vestirGrupo`.
It compares each new person with those already dressed, on 12 things the eye would notice.
If they differ in fewer than 4, it rolls again, up to 12 times, and keeps the best.

## One body

![A villager in four steps: joints, rings around them, body and clothes, then head, hair and hat](../media/assets/person-layers.webp)

1. **Joints.** `medidas` in [`jogo/gente/corpo.js`](../../jogo/gente/corpo.js) sets up 36 bones, including five for the shawl and folds near the shoulders.
2. **Rings.** [`jogo/gente/forma.js`](../../jogo/gente/forma.js) is a small modeller. A limb is a stack of rings, each with its own radius, and each corner is tied to up to three bones.
3. **Body and clothes.** [`jogo/gente/roupa.js`](../../jogo/gente/roupa.js) runs one skin from neck to ankle and lays clothes over it: sleeves, skirt, apron, vest, shawl, cloak, boots.
   Each layer is shaped by what is already under it: `vestirSobre`, `porCima` and `sobre` in `forma.js` look for the outermost cloth there and settle just outside it, so a towel lies on the shawl and not on the chest below.
4. **Head.** [`jogo/gente/cabeca.js`](../../jogo/gente/cabeca.js) draws the skull from three outlines, how wide it is, how far the face comes forward and how far the back goes, each shaped by the measures of that person. Then it adds eyes, nose, mouth, hair, beard and hat.

A ring shared between two bones bends smoothly at an elbow or a knee.
The reason for building the whole person as one mesh is that the graphics card can then draw a crowd in one go, reading each person's bones from a small texture ([`jogo/bonecos.js`](../../jogo/bonecos.js)).
There are three levels of detail, chosen by how large a person is on the screen.

The innkeeper’s towel shows why the order matters.
It must sit over the vest and shawl, follow the shoulder when the arm lifts and settle again when the arm drops.
The shawl uses separate left, right and front controls and two folds near the neck.
This lets a raised arm lift the cloth without pulling the entire chest along.
The tests sample the motion between poses as well as the poses themselves.

## Gestures are told as targets

![The smith's blow in six moments: raises, holds, comes down, strikes, bounces, gathers](../media/assets/gesture-steps.webp)

Nobody stores the angle of each elbow.
A gesture says where the hands go and how the trunk leans, over time, and the arms work out their own elbows (`dobrar` in [`jogo/gente/pose.js`](../../jogo/gente/pose.js)).
For tools it says where the working end of the tool should be, and the hand follows from that (`ferrar` in [`jogo/gente/gestos.js`](../../jogo/gente/gestos.js)).

One blow of the hammer is a single curve: wind up, hold, strike hard, bounce and gather.

```js
export const golpe = (u) => (u < 0.5 ? suave(u / 0.5) : u < 0.6 ? 1 + 0.04 * s1(((u - 0.5) / 0.1) * PI) : u < CONTATO ? 1 - ((u - 0.6) / (CONTATO - 0.6)) ** 2.2 : u < 0.86 ? 0.13 * s1(((u - CONTATO) / 0.12) * PI) : 0)
```

`u` runs from 0 to 1 over one blow, and the result is how high the hammer is.
There are 25 gestures in that file, from kneading and digging to fishing, spinning, chatting and dancing at a feast.
When somebody changes what they are doing, the old pose fades into the new one over 0.55 seconds.

## Walking

![A villager walking, with a red dot left wherever a foot was planted](../media/assets/walking.gif)

A foot on the ground stays exactly where it is while the body passes over it.
The other one swings to where the body will need it next ([`jogo/gente/passo.js`](../../jogo/gente/passo.js)).
The legs then reach for the feet, the same way the arms reach for their targets.
This is the reason feet do not slide when somebody slows down, turns or climbs a slope.

## Run it

Save this as `try.mjs` in the project folder, after `npm ci`, and run `node try.mjs`:

```js
import { vestirGrupo, diferencas } from './jogo/gente/aparencia.js'
import { medidas } from './jogo/gente/corpo.js'
import { malhaDe } from './jogo/gente/malha.js'

const village = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, tipo: 'vizinho' }))
vestirGrupo(village)

let closest = 99
for (const a of village) for (const b of village) if (a !== b) closest = Math.min(closest, diferencas(a.roupa, b.roupa))
console.log(`the two most alike differ in ${closest} of 12 things`)

const one = village[0].roupa
console.log(`${medidas(one).P.length / 3} bones`)
for (const level of [0, 1, 2]) console.log(`level ${level}: ${malhaDe(one, level).idx.length / 3} triangles`)
// the two most alike differ in 4 of 12 things
// 36 bones
// level 0: 7047 triangles
// level 1: 2825 triangles
// level 2: 1109 triangles
```

## Make something different

| Change | You get |
| --- | --- |
| the colour lists at the top of `aparencia.js` | other skins, hair and dyes |
| an entry in `OFICIO` | a new trade with its own apron, hat and colours |
| `gordo`, `alto`, `cabecaT` in `vestir` | other builds |
| `jeito` (stride, arm swing, sway, bounce) | another way of walking |
| a new entry in `GESTO` | a new activity: say where the hands go over time |

## Limits

- The faces are simple and do not show feelings.
- Cloth is not simulated.
  A skirt follows the legs by rules, and some combinations of clothes and poses can let one thing pass through another.
- Somebody seated has a long skirt drawn shorter, so that it folds into a lap instead of hanging over the front of the seat as cloth would.
  A tunic, a short apron or a skirt to the knee lies on the thighs and hangs from the knee down.
- Whoever bends double or folds their arms can still push one layer a little way into another.
  `node ferramentas/conferir-roupa.mjs` measures how far, without a browser.
- At most 48 people are drawn at once.
- People have no hands with separate moving fingers: the fingers curl around a grip together.
- Much of this is measured by `ferramentas/testar-gente.mjs`, but whether somebody looks like a person and not a puppet is judged by eye.
