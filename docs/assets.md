# How the assets are made

A game usually ships its trees, houses and people as files that somebody modelled.
Here each one is a small program that takes a number, the seed, and returns the object.
Change the seed and you get a different one of the same kind.

## From a seed to the screen

```mermaid
flowchart LR
  seed[seed and a few measures] --> recipe[recipe:<br>an ordered list of pieces]
  recipe --> solids[solids:<br>corners of each face]
  solids --> buffers[buffers:<br>what the graphics card reads]
  buffers --> shader[shader:<br>grain, joints, moss, light]
```

1. **Seed.** A seeded generator (`criarSorteio` in `gerador/base.js`) gives the same numbers in the same order every time.
2. **Recipe.** A function such as `casa` calls `por(kind, order, solids, tone)` once per piece.
3. **Solids.** A piece is a few solids, and a solid is a list of faces, each a list of corners.
4. **Buffers.** `cena/gravar.js` turns the solids into arrays: position, normal, colour, material, the direction of the grain and where each corner sits inside its solid.
5. **Shader.** `cena/materia.js` computes the surface of each pixel from those numbers.

The first three steps use no drawing library.
This is the same house after step 3 and after step 5:

![A bakery house drawn twice: grey geometry on the left, finished materials on the right](media/assets/bare-and-finished.webp)

You can run the first three steps in Node.
Save this as `try.mjs` in the project folder and run `node try.mjs`:

```js
import { gerarTorre, receitaAleatoria } from './gerador/torre.js'

const tower = gerarTorre(receitaAleatoria(5))
console.log(tower.pecas.length, 'pieces') // 500 pieces
console.log(tower.total) // how many of each kind: blocks, dressed stones, beams...
```

## Every kind of asset

| Asset | Technique | Files | Page |
| --- | --- | --- | --- |
| Stones | a box cut by planes | `gerador/base.js` | [Stones, timber and buildings](assets/buildings.md) |
| Timber, tiles, straw, jars | stretched, nudged, swept and turned shapes | `gerador/base.js` | [Stones, timber and buildings](assets/buildings.md) |
| Walls, roofs, houses, mills, bridges, ruins | courses around openings, then roof timbers and rows | `gerador/torre.js`, `gerador/obras.js`, `gerador/oficios.js` | [Stones, timber and buildings](assets/buildings.md) |
| Plants and trees | branches grown towards points, folded leaves, bending blades | `gerador/flora.js`, `cena/plantas-vivas.js` | [Plants](assets/plants.md) |
| Surfaces and ground | formulas in the shader, seven seamless ground layers | `cena/materia.js`, `cena/solo.js`, `mundo/terreno.js` | [Surfaces and ground](assets/materials.md) |
| People | rings tied to bones, layered clothes, gestures as targets for the hands | `jogo/gente/` | [People](assets/people.md) |
| Water, clouds, smoke, sound | depth and current, a cloud layer, puffs, oscillators | `mundo/aguas.js`, `mundo/nuvens.js`, `cena/fumaca.js`, `jogo/som.js` | [Water, clouds, smoke and sound](assets/water-sky-sound.md) |
| Land and villages | noise, rain that runs downhill, rules that place lots | `engine/` | [Land and villages](assets/land.md) |

## Taking the pictures again

The step-by-step pictures on these pages are drawn by the real code:

```sh
npm ci
node ferramentas/fotos-assets.mjs
```

It needs Google Chrome and `ffmpeg`, and it was run only on macOS.
To redo one picture, name it: `node ferramentas/fotos-assets.mjs stone-steps`.

The code identifiers are in Portuguese, and the [glossary](glossary.md) translates them.
