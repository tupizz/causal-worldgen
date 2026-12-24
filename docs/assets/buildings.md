# Stones, timber and buildings

## In plain words

Imagine building with blocks where no two blocks are alike.
The code starts each stone as a plain box and slices bits off it, then stacks the stones the way a mason would: one row at a time, leaving holes for doors and windows.
Wood, plaster and roof go on top, again piece by piece.
A ruin is the same building planned with a lower ceiling.

## A stone: a box cut by planes

![A box, then six crooked cuts, then twelve worn edges, then a few chips, with each new face in orange](../media/assets/stone-steps.webp)

`pedra` in [`gerador/base.js`](../../gerador/base.js) does it in four steps:

1. Make a box of the size asked for.
2. Cut each of its six sides with a plane that leans a little, so no face stays square to the others (`torto` says how much).
3. Cut each of its twelve edges with a slanted plane, each with its own radius (`gasto`).
4. Cut a few corners deeper (`lascas` says how many and `tamanhoLasca` how big). Most chips are on top.

One function, `cortar`, does all the cutting: it keeps what is on one side of a plane and closes the hole with a new face.
A box cut this way stays convex, which keeps the rest of the code simple.
The reason to cut instead of pushing corners around with noise is that faces stay flat and edges stay sharp, which is how broken and dressed stone catches light.

## Timber, tiles, straw and jars

![A plank, a bent timber, roof tiles, bundles of straw and a jar](../media/assets/parts.webp)

| Function | What it makes | How |
| --- | --- | --- |
| `tabua` | planks | a stone with shallow cuts and, now and then, one chip |
| `placa` | thin flat parts | crooked faces only, no worn edges |
| `chapa` | tiles and boards laid by the thousand | the eight corners of a box nudged; on the machine these pages were written on, about 8 µs against 47 µs for `placa` |
| `viga` | posts, braces, rails | any of the shapes above stretched between two points |
| `tora` | hand-hewn timber | slightly bent, thinner at one end, corners taken off |
| `seguir` | straw bundles, curved tiles, bent things | an outline swept along a line of points |
| `torneado` | jars and barrels | an outline turned around an axis |

All of them are in [`gerador/base.js`](../../gerador/base.js).

## A wall: courses around openings

![A wall in four steps: the first courses, the whole wall with arch and window, the ruin line, and the ruined wall](../media/assets/wall-steps.webp)

`planejarMuralha` in [`gerador/torre.js`](../../gerador/torre.js) plans the stones, and `assentar` cuts and places them.

1. Draw a height for each course, then fill the course with stones of random length. The first one is cut short or long, so joints do not line up from one course to the next.
2. At the corners, the two walls take turns: one course the front wall runs to the corner, the next course the side wall does.
3. Where an opening is, split the course in two. The first course above a window gets a lintel that reaches 0.28 m past each side.
4. For an arch, the courses step around its ring, the top of the arch is moved to fall on a joint, and seven wedge stones are laid on the half circle.

![A wall going up stone by stone, then the ruined version of the same wall](../media/assets/wall-rising.gif)

In whole buildings, [`gerador/obras.js`](../../gerador/obras.js) also puts a plain box of mortar a little inside the faces of each stone, so it shows only in the joints.

## How a ruin is made

There is no collapse simulation.
The recipe gets a function, `topo(x, z)`, that says how high the wall still stands at each point, and stones whose middle is above it are never laid.
In the tower it is highest at the back corner and lowest towards the camera, so you can see inside, with two layers of noise for a ragged edge.

Taking stones away can leave others hanging, so one more rule follows: a stone stays only if at least half of its footprint rests on stones of the course below, and a lintel only if both of its ends do.

![The plan of the wall seen from the front: stones above the line are dashed, two stones under it are orange because too little holds them](../media/assets/wall-support.webp)

The rest of the ruin is added around it:

- Stones on the broken top, with little above them, are rougher and may stand a little taller than their course.
- A broken arch keeps only the wedges that still lean on the wall.
- A floor beam goes in only if a stone is there to take it, some are snapped or fallen, and boards are laid only over at least two beams.
- Fallen blocks and heaps of rubble are scattered around, and the more wall is missing, the more blocks there are.

## A house, from footing to roof

![A house in six steps: footing and floor, stone walls, timber frame, plaster, rafters and battens, roof and bakery](../media/assets/house-stages.webp)

`casa` in [`gerador/obras.js`](../../gerador/obras.js) lays, in order:

1. Long stones as a footing, and floor boards.
2. Stone walls with a door bay and windows.
3. For two storeys, floor beams and a timber frame (`enxaimel`): sill, posts, diagonal braces, and an upper floor that sticks out over the one below.
4. Plaster panels between the timbers, with leaded windows.
5. The roof: rafters, battens, then overlapping rows from the eaves to the ridge, and ridge caps.

![The same house being built, piece by piece](../media/assets/house-building.gif)

The roof comes in straw, curved clay tiles and slate, each with its own shape and row spacing.
Old roofs give in: the middle of the ridge sinks by 1.2 to 3.4 per cent of its length, along a curve, while the eaves stay straight.

![Rafters and battens seen from the front under a straight red string: the ridge dips in the middle](../media/assets/roof-sag.webp)

The same file has the church, the water mill, the windmill, the bridge, the well, the market stall, the cart and the boat.

## Who lives there

![Four houses of different trades: baker, smith, potter and beekeeper](../media/assets/trades.webp)

[`gerador/oficios.js`](../../gerador/oficios.js) has nine trades.
Each one names its stone, plaster, wood, paint and roof, draws an emblem for the hanging sign, and fills a lean-to at the side of the house: an oven and sacks for the baker, a forge and anvil for the smith, shelves of pots and a kiln for the potter, hives and lavender for the beekeeper.

A house without a trade still gets colours of its own.
In the endless world, [`engine/construir.js`](../../engine/construir.js) takes the stone from the rock under the lot, whatever the trade, because people build with what they stand on.
The moss and the size of the stones come from the seed of the lot.
The five stones, six plasters, four woods and four paints (or bare wood) are listed in [`gerador/materiais.js`](../../gerador/materiais.js).

## Order and support, and how they are checked

Every piece has an `ordem`, and the list is sorted by it.
The recipes give numbers so that what holds comes before what is held: walls, then wall plates, rafters, battens and tiles.

Two scripts check the finished geometry without using the recipes' own rules:

```sh
node ferramentas/conferir.mjs        # 306 towers
node ferramentas/conferir-vila.mjs 32 # 35 villages
```

For every piece off the ground, they ask for an earlier piece that starts lower and touches it, with a gap of at most 4.5 cm.
On the day this was written both passed: 146,752 pieces in the towers and 284,814 in the villages.

## Run it

Save this as `try.mjs` in the project folder, after `npm ci`, and run `node try.mjs`:

```js
import { criarSorteio } from './gerador/base.js'
import { abrirObra, casa } from './gerador/obras.js'
import { OFICIOS } from './gerador/oficios.js'

const pieces = []
const work = abrirObra(criarSorteio(12), pieces, { x: 0, z: 0, id: 1, paleta: { ...OFICIOS.padeiro.paleta, telhado: 'telha' } })
casa(work, { L: 5.2, D: 3.6, terreo: 2.15, andar: 1.8, oficio: OFICIOS.padeiro, anexoEm: 1, empenaPedra: false, chamineEm: -1, portaEm: 0.3, sacada: true })
pieces.sort((a, b) => a.ordem - b.ordem)

console.log(pieces.length, 'pieces') // 556 pieces
console.log(pieces.slice(0, 3).map((p) => `${p.tipo} ${p.parte}`)) // the footing goes first
```

## Make something different

| To get | Change |
| --- | --- |
| another house of the same kind | the number in `criarSorteio` |
| a wider, deeper or taller one | `L`, `D`, `terreo` (ground floor) and `andar` (upper floor, 0 for none) |
| a steeper roof | `inclina` |
| straw or slate | `telhado: 'palha'` or `'ardosia'` |
| a smith instead of a baker | `OFICIOS.ferreiro`, in both places |
| rounder, more worn stones | `muro: { gasto: 0.17 }` inside `paleta` |
| thinner courses, shorter stones | `muro: { fiada: [0.2, 0.32], pedras: [0.4, 0.8] }` inside `paleta` |
| a different tower | `receitaAleatoria(n)` with another `n`, or your own `L`, `D`, `alta`, `baixa` |

A new kind of building is a function that calls `o.por(...)` for its pieces, bottom first.
`poco`, the well, is a short one to copy.
To have the world place it, see [teaching the engine something new](../engine.md#teaching-it-something-new).

## Limits

- Stones are convex: a plane cannot cut a hollow.
- Arches are half circles.
- Houses are rectangles with a pitched roof; there are no L-shaped plans.
- The support rule compares footprints seen from above. It is not structural engineering.
- The scripts that check support compare the boxes around pieces, so two shapes can pass without their surfaces touching.
- A ruin is a building with a lower ceiling and rubble placed around it, so nothing fell from anywhere.
- How good it looks is judged by eye; no test covers it.
