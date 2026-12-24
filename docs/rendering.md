# Rendering

Everything is drawn with Three.js through an orthographic camera looking down at a fixed angle.
No image or model file is loaded; textures are computed when the page opens.

## Ground

The land is one shared grid per square, coloured from what the engine knows about each point: climate, rock, road, field, shore.
`cena/solo.js` computes seven materials (grass, clover, earth, sand, mud, stone and fallen leaves), and `mundo/terreno.js` picks the strongest ones at each point and lets them meet by their own relief, so stones stick out of the earth and grass creeps between them.
The ground is painted after whatever stands on it, so hidden pixels are never shaded.

## Water

`mundo/aguas.js` colours water by depth, moves it the way the engine says the current goes, and draws foam only where something causes it: a mill wheel, a bridge pillar, a pier, a rock, a beach.
`mundo/reflexo.js` draws houses and trees upside down into a small picture, only from near and only when the view has changed.

![The world from high up: clouds, their shadows, forest, the shore and two villages](media/world-far.webp)

## Clouds

`mundo/ar.js` decides where there is cloud, so the volume in the sky and the shadow on the ground are the same cloud.
`mundo/nuvens.js` walks through that layer into a small picture, which is laid over the world as the last object of the scene.
Near the middle of the view the clouds shrink into small puffs, to keep the village in sight.
**Keep that order**: switching render target after the main picture cost several times more on the graphics card we measured.

## Buildings seen from afar

The camera has no perspective, so a picture of a finished building taken from the camera's angle looks like the building, for two triangles.
`mundo/retratos.js` takes those pictures and stores a second one with the depth of each point, so trees still pass in front of and behind them.

```mermaid
stateDiagram-v2
  [*] --> Sketch: square arrives
  Sketch --> Model: workers finish the building
  Model --> Portrait: camera goes up
  Portrait --> Model: camera comes down or turns
```

## Plants

Each species is modelled once by `gerador/flora.js` (29 species).
In the endless world they are pictures of those models, redrawn when the camera turns (`mundo/figuras.js`).

![A willow on the plant bench](media/plants.webp)

## People

`jogo/bonecos.js` draws residents and builders as skinned bodies.
Body, age, skin, face, hair, beard, clothes and accessories come from the seed, and `jogo/gente/aparencia.js` tries again when two neighbours would look too much alike.
The planted foot stays on the ground, the body leans when speeding up and on slopes, and each trade has its own gesture with a tool that reaches the work.

![Residents walking and a house going up](media/village-life.gif)

## The single village and the towers

`vila.html` and `torres-em-ruinas.html` share `cena/palco.js`.
The village is planned by `gerador/vila.js`, with buildings from `gerador/obras.js`, the work of each house from `gerador/oficios.js` and colours from `gerador/materiais.js`.
It is drawn by `cena/mundo.js`, which joins `chao.js` (earth, grass and pebbles), `materia.js` (stone, tile, wood, thatch, glass), `plantas-vivas.js`, `agua.js` and `fumaca.js`, plus `nuvem.js` where cloud shadows are wanted.
Each frame is drawn three times: the shadow map, the reflection in the river and the picture.
`recorte.js` says which squares of ground and which plants each of the three can see, and `empe.js` keeps the standing pieces as one mesh with a list of triangles for each.
The `Grey` button takes the colour away and `Colour` brings it back.

On the tower page you drag to turn, space pauses, `n` makes another tower, the arrows move between six ready ones, and `?semente=777` in the address always opens the same tower.
The recipe (`gerador/`) has no Three.js; `cena/` is light, shadow, water, camera and screen.
Pieces appear one by one in the order a builder would place them, so nothing floats before its support.

![A tower of grey blocks above a pond](media/tower.webp)
