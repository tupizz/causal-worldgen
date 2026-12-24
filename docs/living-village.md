# The living village

## A day

A day lasts 240 seconds (`engine/gente.js`).
Each resident's day is a loop of segments, so where somebody is follows from the clock alone, with no simulation running in the background.

```mermaid
stateDiagram-v2
  Home --> Walking: errand starts
  Walking --> Working: arrives
  Working --> Carrying: takes what was made or fetched
  Carrying --> Home
  Home --> Talking: meets a neighbour
  Talking --> Home
  Home --> Resting
  Resting --> Home
```

## Trades

A house gets its trade from the land around it: the fisher lives near deep water, the baker near the mill, the smith on the road, away from the others because of sparks.

| Trade in the code | In English |
| --- | --- |
| `padeiro` | baker |
| `ferreiro` | smith |
| `carpinteiro` | carpenter |
| `pescador` | fisher |
| `taberneiro` | innkeeper |
| `oleiro` | potter |
| `tecela` | weaver |
| `lavrador` | farmer |
| `apicultora` | beekeeper |
| `pedreiro` | mason |
| `lenhador` | woodcutter |

Children and old people live there too, and have days of their own.

## Growth

The plan of a village reserves up to six more lots from the same rules (`FUTUROS` in `engine/povo.js`).
Residents fetch stone, wood, clay and tiles from where they exist, carry them to the site and build one house at a time.
Across 144 houses in 24 villages of three worlds, building one took a median of 17 minutes, from 9 to 27.

## Fifteen stages

`engine/obra.js` works the order out from the pieces of the finished house, with scaffold and bare coats that later come down.

```mermaid
flowchart LR
  a["1 mark the lot<br/>2 clear and dig<br/>3 foundation"] --> b["4 walls<br/>5 floor beams<br/>6 timber frame"]
  b --> c["7 infill<br/>8 rafters<br/>9 battens"] --> d["10 roofing<br/>11 doors and windows<br/>12 plaster and paint"]
  d --> e["13 take down scaffold<br/>14 finishing<br/>15 clear the site"]
```

Touching a site tells you the stage, what is left, who is working and what is in the heaps.

## Where the code is

`mundo/moradores.js` and `mundo/canteiros.js` draw residents and sites.
The bodies live in `jogo/gente/`: `aparencia.js` (who they are), `roupa.js` and `cabeca.js` (the mesh), `gestos.js` (what the hands do), `passo.js` (the feet) and `animar.js` (the skeleton of each frame), put together by `jogo/bonecos.js`.
At work the tool touches the piece, rock, trunk or garden row, and benches (anvil, table, trestle) appear only where the world has no such object.
A finished house gets its residents before the next one starts.

## What is remembered

Days and buildings come from the seed and the world's clock.
Only the clock is saved, in your browser; if the browser refuses, the page starts from the beginning.

![A water mill, church, market stalls, houses and fields](media/world-village.webp)
