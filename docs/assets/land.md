# Land and villages

## In plain words

The world has no edge and nobody drew its map.
Noise makes the hills, rain runs down them and becomes rivers, and villages settle where the ground is good.
Each thing in a village then looks for the place that suits it, and can say why it is there.

This page shows the path with pictures.
[The engine and its rules](../engine.md) has the calls, the files and how to add a rule of your own.

## From noise to a village

![The same place in six steps: ground, water, climate, roads, buildings and fields, and a closer view](../media/assets/land-layers.webp)

1. **Ground.** A few sizes of noise are added up to give the height at any point ([`engine/terra.js`](../../engine/terra.js)).
2. **Water.** On a coarse grid, rain falls on each point and runs to its lowest neighbour. Where enough of it gathers there is a river, and the more gathers the wider it is. Hollows fill into lakes and spill over their lowest pass. The beds are then carved into the ground.
3. **Climate.** A west wind, the shadow of the mountains from its rain and the damp of river banks decide what is wet and what is dry.
4. **Site and roads.** Villages want water near, flat ground and good soil. Roads join them, avoid slopes and cross water only on bridges ([`engine/povo.js`](../../engine/povo.js)).
5. **Lots.** The rules in [`engine/regras.js`](../../engine/regras.js) claim ground one after another: the well, the market, the mill, the church, houses, fields.
6. **What is left.** Forest grows where the climate allows and people did not clear.

Nothing is computed before somebody asks for it.
Walking somewhere new computes that place, and it comes out the same whichever way you got there.

## A village claims its ground

![The village filling up in the order in which the rules claimed the lots](../media/assets/village-order.gif)

The order of the rules is the order of claiming.
The well comes first because it takes the middle of the square, and the signposts come last because they can stand in what remains.
Every rule gives each free spot a mark, takes the best, and keeps the reason in words.

## Other seeds

![Four worlds from four seeds](../media/assets/land-seeds.webp)

## Run it

Save this as `try.mjs` in the project folder and run `node try.mjs`:

```js
import { criarEngine } from './engine/engine.js'

const world = criarEngine({ semente: 7, lingua: 'en' })
const [village] = world.vilas(314, -162, 200)
const plan = world.planta(village)

console.log(`${village.nome}: ${plan.lotes.length} lots claimed, ${plan.futuros.length} houses still to be built`)
for (const lot of plan.lotes.slice(0, 6)) console.log(`${lot.ordem} ${lot.tipo}: ${lot.porque[0]}`)
// Ribeira do Lobo: 35 lots claimed, 6 houses still to be built
// 0 poço: It gives clean water in the middle of the village, saving the 19 m walk down to the Rio das Pedras.
// 1 barraca: 6 roads reach the square, and whoever passes buys here.
// 2 barraca: 6 roads reach the square, and whoever passes buys here.
// 3 barraca: 6 roads reach the square, and whoever passes buys here.
// 4 moinho d’água: A wheel needs a current, and here the Rio das Pedras carries the rain of 8 hectares.
// 5 igreja: It stands 11 m from the square, on the biggest free plot around it.
```

`lingua: 'en'` asks for the reasons in English; without it they come out in Portuguese.
The lot types (`poço`, `barraca`, `igreja`) are identifiers and stay as they are.

## Make something different

| Change | You get |
| --- | --- |
| `semente` | another world |
| `ajustes: { agua, serra, mata, gente }`, each from 0 to 1 | more or less water, mountains, forest and people |
| the order of `REGRAS` | another claim on the best spots |
| `nota` of a rule | the same thing in another kind of place |
| your own entry in `REGRAS` | something new, as in [the beehive example](../engine.md#teaching-it-something-new) |

## Limits

- Rain is added up once over a grid. Water does not erode the land over time beyond carving its bed.
- Villages have no history: a plan is what the rules decide at once, plus the houses still to be built.
- `ferramentas/conferir-mundo.mjs` checks that the same seed gives the same world, that roads cross water only on bridges and that the numbers in the reasons match the ground.
  It cannot tell whether a village looks like a good place to live.
