# causal-worldgen

A from-scratch procedural world where every river, road, house and person is there for a reason the engine can state.

![The same piece of land as each cause is added: relief, water, climate, roads, houses, plants](docs/media/layers.gif)

**Live demo:** <https://causal-worldgen.vercel.app>

| Page | What it is |
| --- | --- |
| [Endless world][world] | Pan, zoom and turn over land with no edge. Touch anything to read why it is there. |
| [Builder game][builder] | Raise a village piece by piece, with neighbours and hired builders. |
| [Village][village] | A whole village assembling itself from thousands of pieces and plants. |
| [Plant bench][plants] | Each of the 29 plant species up close. |

The pages and the engine's explanations speak English and Portuguese.
The website opens in English and `?lang=pt` gives Portuguese; the built files open in Portuguese and `?lang=en` gives English.

## The idea

Most generated worlds put things down by chance and filters.
Here each thing is there because of something else: the mill needs a current, the roof is thatch because wheat grows next door.
No texture, model or sound file is loaded, so every shape and surface is computed in the browser.
The story and the principles are in [the idea](docs/idea.md).

In the endless world a day passes in six minutes, and people live by it.
At night most of them sleep, lamps go out house by house, and whoever is still outside carries a lantern.

![The same village at dawn, at eleven in the morning, in the late afternoon and at ten in the evening](docs/media/world-hours.webp)

## How it works

The engine takes one seed and four dials (water, mountains, forest, people) and answers questions about any point of an endless plane.
A place is computed the first time somebody asks about it, and the same seed gives the same answer in any order.

```mermaid
flowchart LR
  seed[seed + 4 dials] --> relief --> water --> climate --> villages --> roads --> lots --> plants --> people
```

Each step reads the ones before it.
Rain runs down the relief and makes rivers, villages look for water and flat ground, roads join villages, and [rules](engine/regras.js) give each building the place it likes and keep the reason:

```js
import { criarEngine } from './engine/engine.js'
const mundo = criarEngine({ semente: 7, lingua: 'en' })
mundo.porque(-529, 56)
// { nome: 'Water mill',
//   razoes: ['A wheel needs a current, and here the Rio do Salgueiro carries the rain of 3 hectares.',
//            'It is 53 m from the square, the nearest good stretch of river to the houses.'], ... }
```

Without `lingua: 'en'` the engine answers in Portuguese.
The world is the same in both, and village and river names stay Portuguese.

## How the assets are made

A game usually loads trees, houses and people that somebody modelled.
Here each one is a small program that takes a number and returns the object.

| ![A box cut by planes until it is a worn stone](docs/media/assets/stone-steps.webp)<br>[Stones, timber and buildings](docs/assets/buildings.md) | ![Points in a crown, then branches, then leaves](docs/media/assets/tree-steps.webp)<br>[Plants](docs/assets/plants.md) |
| --- | --- |
| ![Two ground materials meeting grain by grain](docs/media/assets/ground-meeting.webp)<br>[Surfaces and ground](docs/assets/materials.md) | ![Twelve villagers with different trades](docs/media/assets/villagers.webp)<br>[People](docs/assets/people.md) |
| ![A river moving past a mill](docs/media/assets/water-moving.gif)<br>[Water, clouds, smoke and sound](docs/assets/water-sky-sound.md) | ![A place as ground, water, climate, roads and buildings are added](docs/media/assets/land-layers.webp)<br>[Land and villages](docs/assets/land.md) |

[How the assets are made](docs/assets.md) is the overview.

## Use it

You need [Node.js](https://nodejs.org) (tested with 26).

```sh
npm ci
npm run build
```

This writes five self-contained HTML files in the project folder.
Open `mundo.html` (endless world), `construtor.html` (builder game), `vila.html` (village), `bancada.html` (plants) or `torres-em-ruinas.html` (ruined towers) with a double click.
`npm run build:site` and then `npm run serve` show the website at <http://localhost:4173>.

The folders `engine/` and `gerador/` are plain JavaScript with no dependencies and no drawing code.
Copy both into your project and import the engine:

```js
import { criarEngine } from './engine/engine.js'

const mundo = criarEngine({ semente: 7, ajustes: { agua: 0.6 } })
mundo.solo(0, 0)                // height of the ground, in metres
mundo.ler(0, 0)                 // water, road, lot, climate and rock at that point
mundo.porque(0, 0)              // what is there and why
for (const v of mundo.vilas(0, 0, 300)) mundo.planta(v).lotes   // villages nearby and their lots
mundo.mato.arvores(0, 0, 64)    // trees of a 64 m square
mundo.gente(mundo.vilas(0, 0, 700)[0])   // who lives in a village and how their day and night go
```

Code identifiers are in Portuguese, and the [glossary](docs/glossary.md) translates them.

## Test

```sh
npm run check            # the checks that need no browser
npm run test:browser     # plays the pages in Google Chrome
```

See [testing](docs/testing.md) for what each one covers.

## Limits

- Phones are tested only as Chrome emulations of their size and touch, never on a real device.
- Safari and Firefox are not tested.
- The browser tests use Chrome with the Metal graphics backend, so they were run on macOS only.
- Village and river names stay Portuguese in English too.
- The world is seen from above at a fixed angle: there is no first-person view and nothing underground.
- What the builder game saves and how far a village has grown stay in your browser's storage.

## Documentation

The [documentation index](docs/README.md) lists every page, from the [architecture](docs/architecture.md) to [performance](docs/performance.md) and [how it was built](docs/history.md).

## License

[MIT](LICENSE): use it as you like, and keep the copyright notice.

<!-- The address of the website. ferramentas/site.mjs holds the same one for the sharing tags. -->
[world]: https://causal-worldgen.vercel.app/world
[builder]: https://causal-worldgen.vercel.app/builder
[village]: https://causal-worldgen.vercel.app/village
[plants]: https://causal-worldgen.vercel.app/plants
