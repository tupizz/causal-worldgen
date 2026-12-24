# Surfaces and ground

## In plain words

There is no picture of a stone wall or of a lawn in the project.
For buildings, a small program runs on the graphics card for every pixel and works out what colour a stone, a plank or a tile should be at that exact spot.
For the ground, the code paints seven small squares when the page opens, one for each kind of soil, and lays them over the land.

## A surface by formula

![The same house as grey geometry and with its materials](../media/assets/bare-and-finished.webp)

The geometry carries no texture coordinates.
Instead, each corner carries a few numbers, written by [`cena/gravar.js`](../../cena/gravar.js):

| Number | What the shader does with it |
| --- | --- |
| colour and material | picks the formula: stone, slate, tile, straw, wood, plaster, glass and so on |
| grain coordinates, along the longest edge | wood grain runs along the plank, whatever way it is turned |
| where the corner sits inside its solid, and the solid's half sizes | tells how far a pixel is from an edge, to wear it |
| two random numbers for the piece | gives every block and tile its own shade |

The formulas are one function, `materia`, in [`cena/materia.js`](../../cena/materia.js).
The village, the builder game and the buildings of the endless world all use it.

![Close views of stone, plaster with brick behind it, clay tiles, slate, thatch and leaded glass](../media/assets/surfaces.webp)

- **Stone** has grain at two sizes, pores, veins and chisel marks, and pale worn edges. About one block in twelve is rustier, as if from another bed of the quarry.
- **Wood** has grain, knots that the grain flows around, cracks, rings on the cut ends and nail heads near the ends of boards.
- **Plaster** has fallen off in places, and the brick behind it shows.
- **Tiles** come out of the kiln in different shades, some much darker, with soot at the lower lip.
- **Damp** darkens the foot of walls, and **moss** prefers shade, flat tops and damp places.

Two tricks keep this cheap and calm:

- The noise comes from one small 3D texture, so a lookup replaces a long calculation.
- Every fine detail is faded out before it gets smaller than a pixel (`nit`), so distant roofs do not flicker.

Bumps are not geometry.
The formula also returns a height, and the shader tilts the light by how that height changes from one pixel to the next.

## Shade where things touch

![The front of a house with and without contact shade, and the difference between them](../media/assets/contact-shade.webp)

The sun casts ordinary shadows, but it does not darken the corner under a balcony that the sky can barely see.
For that, the pieces already laid are written into a coarse 3D map with cells of 27 cm, and tree crowns are added to it too.
Each pixel looks into the map in four directions at two distances, and the more it finds, the less light from the sky it gets (`aberto` in [`cena/glsl.js`](../../cena/glsl.js)).

## The ground of the endless world

### Seven tiles

![The seven ground tiles: grass, clover, earth, sand, mud, stone and fallen leaves, with their height below](../media/assets/ground-layers.webp)

[`cena/solo.js`](../../cena/solo.js) draws them when the page opens, at 512 by 512 points, or 256 on a small device.
Each is between 1.92 and 3.2 metres wide and joins itself at the edges.
Grass is painted blade by blade in tufts, stones and leaves are domed ovals where the higher one wins, sand is ripples and grain, and mud has cracks.
For every point a tile keeps four numbers: the slant of the surface (two), a tone and a height.
The tone is grey: the colour is decided later, where the land is known.

### Meeting by height

![Earth turning into stone, once by fading and once by height](../media/assets/ground-meeting.webp)

Fading one tile into another gives two ghosts.
Instead, the taller grain wins: a stone sticks out of the earth, and the earth fills between the stones.
This is the reason every tile carries a height.

```glsl
vec3 alt3 = vec3(w1 + (t1.a - 0.5) * 0.5, ve2 ? w2 + (t2.a - 0.5) * 0.5 : -9.0, ve3 ? w3 + (t3.a - 0.5) * 0.5 : -9.0);
vec3 fatia = max(alt3 - max(alt3.x, max(alt3.y, alt3.z)) + 0.25, 0.0); fatia /= fatia.x + fatia.y + fatia.z;
```

Here `w1` to `w3` are how much the three strongest materials want the spot, and `t.a` is the height of each tile.
The picture above does the same sum in the picture script.

### Never the same tile twice

![Fallen leaves tiled plainly, and then with shifted copies](../media/assets/ground-repeat.webp)

`materia` in `cena/solo.js` reads two shifted copies of a tile, chosen by a slowly changing noise, and blends them, again with the higher grain first.

### Causes pick the material

![Four strips of ground, each with one cause changing from left to right](../media/assets/ground-causes.webp)

The terrain shader in [`mundo/terreno.js`](../../mundo/terreno.js) does not receive a painted map of materials.
It receives what the engine knows about each point: how wet, how mountainous, what rock, how much woodland, how far to a road, to water, to a house and to a field.
From those it gives each of the seven a weight, keeps the three strongest and lets them meet.
So a path wears down to earth because people walk there, and stone shows where a slope is steep.
The same shader draws roads, paving, ploughed fields and snow on the peaks.
In the picture, each strip is that shader on a flat piece of land made up by the picture script, with everything else held still.

The village and builder pages have a simpler ground of their own, in [`cena/chao.js`](../../cena/chao.js), which draws grass blades, pebbles and fallen leaves from one tile.

## Run it

The tiles are plain arrays, so Node can make them.
Save this as `try.mjs` in the project folder, after `npm ci`, and run `node try.mjs`:

```js
import { texturaDosSolos, SOLO } from './cena/solo.js'

const n = 512, { data } = texturaDosSolos(n).image
for (const [name, layer] of Object.entries(SOLO)) {
  let high = 0
  for (let i = 0; i < n * n; i++) if (data[(layer * n * n + i) * 4 + 3] > 128) high++
  console.log(name, `${Math.round((high / (n * n)) * 100)}% of the tile stands above half height`)
}
// grama 27% of the tile stands above half height
// ...
// folhas 31% of the tile stands above half height
```

## Make something different

| Change | You get |
| --- | --- |
| the `0.92` in `step(0.92, ...)` in `cena/materia.js` | more or fewer rusty blocks |
| the `0.705` of `caiu` | more or less plaster fallen off |
| `METROS` in `cena/solo.js` | larger or finer grass, leaves and stones on the ground |
| the numbers in a `desenhar(SOLO...)` block | more clover, bigger pebbles, thicker litter |
| the `peso[...]` lines in `mundo/terreno.js` | new reasons for a material to appear |

## Limits

- The formulas are tuned by eye. No test says a wall looks like a wall.
- A surface has no real relief: seen edge on, the bumps disappear.
- The contact shade is coarse. It cannot darken anything much smaller than its 27 cm cells, and the map covers 43 by 41 metres around the centre of the village.
- That is the village and builder pages. The endless world works the same kind of shade out once for each corner, when buildings are put together ([`mundo/montar.js`](../../mundo/montar.js)), and it does not change while the pieces go up.
- The ground tiles take memory on the graphics card, which is why small devices get half the size.
