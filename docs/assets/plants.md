# Plants

## In plain words

No tree here was modelled by hand or loaded from a file.
The code scatters points where the leaves should be, lets branches grow towards them, and hangs leaves on the thin ends.
Change the random numbers and you get another tree of the same kind.

There are 29 kinds of model in [`gerador/flora.js`](../../gerador/flora.js).
Most are plants, and pebbles, mushrooms, a stump and a fallen branch come from the same file.

![The 29 kinds: seven trees, bushes, fern, grasses, reeds, water lily, flowers, ground details, ivy and crops](../media/assets/all-plants.webp)

You can look at each one up close on the [plant bench](https://causal-worldgen.vercel.app/plants).

## A tree: branches that grow towards points

![An oak in six steps: points in the crown, branches growing into them, the skeleton, thick wood, leaves](../media/assets/tree-steps.webp)

The oak, the apple tree, the birch, the maple and the willow use **space colonisation**, in the function `ramificar`:

1. Draw a bent trunk, and scatter points in the shape the crown should fill. For the broad trees that shape is a few overlapping lobes.
2. Each point pulls the nearest joint of the tree, if one is close enough.
3. Each pulled joint grows a short step in the average direction of its points, with a little chance and a slight lift.
4. A point that a new joint comes close to is removed.
5. Repeat until no point can pull anything, or for 70 rounds.

The reason to work this way is that the crown's outline is chosen first and the branches find their own way to fill it.
They share trunks where points lie together and fork where they spread.

Thickness comes afterwards, in `galhos`.
Each branch is as thick as the number of tips it carries asks for, so the trunk is wide and the twigs are thin without anybody saying so.
The thickest child continues the same tube and the others start tubes of their own, and thin tubes get fewer sides.
The foot of the trunk flares into roots.

The willow grows the same way and then drops 190 hanging twigs.
The pine is built in 13 tiers of branches, and the cypress is a dark core inside 2500 leaves.

## The same recipe, other seeds

![Three oaks, three birches and three apple trees, each different](../media/assets/tree-seeds.webp)

Each kind has between two and four models, and each model has a seed of its own.
A village or a world repeats those models, giving each plant its own turn, size and tint.
The graphics card draws all copies of a model in one go.

In the endless world, where there can be far more plants, each one except ivy is a picture of its model on a flat square ([`mundo/figuras.js`](../../mundo/figuras.js)).
The pictures are taken when the page opens and again when the camera turns.

## A leaf

![One leaf seen from above, from its tip and from the side](../media/assets/leaf-fold.webp)

`folha` makes a leaf from five points and four triangles.
It is folded along the midrib and its tip droops, so it still has some width when seen edge on.

### Lit by the crown, not by itself

![The same leaves in plain clay: lit by each leaf's own angle they look like noise, lit by the shape of the crown they look like a volume](../media/assets/crown-light.webp)

Thousands of small faces, each catching the sun its own way, give an even speckle.
So each leaf stores a direction that points out of the crown, and the light uses that, whichever side of the leaf you see.
Leaves deep inside are also stored darker.
In the shader ([`cena/plantas-vivas.js`](../../cena/plantas-vivas.js)) the light wraps a little past the edge of the shade, because leaves let light through.
Close up, the same shader adds a pale midrib, a darker rim, furrows in bark and dark dashes on birch.

## Grass, reeds, crops and ivy

![Tall grass, reeds with their brown heads, wheat, and ivy on a ruined wall](../media/assets/blades-and-ivy.webp)

A blade (`lamina`) is a strip that narrows to a point and bends over as it rises.
Grass is blades in 13 tufts.
Reeds add tubes for the heads, and wheat adds a tube for each ear.

Ivy (`hera`) is 13 stems that climb a flat surface, wandering sideways, with leaves kept close to it.

## Wind

![Trees, reeds, grass and poppies growing one after the other and then swaying](../media/assets/plants-wind.gif)

Every corner of every model stores how far the wind may carry it, and a phase.
The trunk barely moves, a hanging willow twig moves a lot, and neighbours do not move together.
The movement is computed on the graphics card from the clock, so the models themselves never change.
The growing when a plant appears is done in the same place and takes 0.8 seconds.

## Run it

Save this as `try.mjs` in the project folder, after `npm ci`, and run `node try.mjs`:

```js
import { modelo, ESPECIES } from './gerador/flora.js'

console.log(Object.keys(ESPECIES).length, 'kinds') // 29 kinds
for (const seed of [0, 1, 2]) {
  const oak = modelo('carvalho', seed)
  const wood = oak.tronco / 3, leaves = (oak.idx.length - oak.tronco) / 3
  console.log(`oak ${seed}: ${wood} triangles of wood, ${leaves} of leaves, ${oak.alto.toFixed(1)} m tall`)
}
// oak 0: 4046 triangles of wood, 23040 of leaves, 4.0 m tall
```

A model is a handful of flat arrays (positions, normals, colours, wind) and triangle numbers, with no drawing library.
Most of an oak is leaves, so a village seen from far away draws only part of them, and larger ([`cena/mundo.js`](../../cena/mundo.js)).
The leaves are stored in random order so that any first part of the list thins the crown evenly.

## Make something different

All of these are in the `ESPECIES` list at the end of [`gerador/flora.js`](../../gerador/flora.js).

| Change | You get |
| --- | --- |
| `rx`, `ry`, `meio` of a tree | a wider, taller or higher crown |
| `lobos` | a rounder or a more broken outline |
| `pontos` and `passo` | more or fewer branches, finer or coarser |
| `tronco`, `torto` | a longer or a more crooked trunk |
| `folhas`, `folha`, `estreita`, `cacho` | how many leaves, how long, how narrow and how bunched |
| `cores` | the two colours the leaves mix between: the maple is the same code in orange |

A new kind needs an entry in `ESPECIES`, a line in the list of [`mundo/fichas.js`](../../mundo/fichas.js) for the endless world, and somebody to plant it, as [`gerador/vila.js`](../../gerador/vila.js) does.

## Limits

- Trees do not grow over time or change with the seasons. The growing you see is the finished model scaling up.
- There are two to four models of each kind, so a large forest repeats them.
- Leaves are flat diamonds; up very close they look like it.
- A model knows nothing of its neighbours. The village keeps trees apart by a rough radius, so crowns can still cross.
- The wind is one gentle swaying with slow gusts that shift across the land. No weather changes it, and nothing bends away from a person walking through.
- Nothing here is tested for looking right. The picture script draws the real models, and a person has to look.
