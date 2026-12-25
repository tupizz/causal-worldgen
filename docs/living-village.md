# The living village

## A day

A day lasts six minutes and is the same for everybody (`engine/hora.js`).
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
  Home --> Asleep: the lamp goes out
  Asleep --> Home: before the sun, or after it
```

People leave in the morning and come home in the late afternoon, each at a moment of their own (`engine/gente.js`).

## A night

Most residents spend the night at home, asleep.
In 24 villages of three worlds, 18 of 334 people were out at ten in the evening, 37 at eleven, 23 at one in the morning and nobody at three.
Whoever is out in the dark carries a lantern and has one of these reasons, which the engine names in `motivo`:

| `motivo` | Who | Why |
| --- | --- | --- |
| `ronda` | one resident who neither builds nor works at night | walks past the doors on watch |
| `taberna` | the innkeeper | waits with the light on for whoever is still on the road |
| `pesca` | some fishers | fish at night |
| `forno` | the baker | lights the oven before the sun is up |

The windows follow the same hours (`engine/noite.js`): a house goes dark when its people go to bed.
Touch a house at night and the card first says who is asleep, who is up and who is out.

![Ten in the evening: the tavern has its windows lit, and the innkeeper stands outside with a lantern](media/village-night.webp)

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
Nobody builds in the dark: at the end of the day the builders climb down and go home, sooner if they live far from the site, and in the morning they go on from the same piece.
Across 144 houses in 24 villages of three worlds, building one took a median of 31 minutes, nights included, from 18 to 54.

## Fifteen stages

`engine/obra.js` works the order out from the pieces of the finished house, with scaffold and bare coats that later come down.

```mermaid
flowchart LR
  a["1 mark the lot<br/>2 clear and dig<br/>3 foundation"] --> b["4 walls<br/>5 floor beams<br/>6 timber frame"]
  b --> c["7 infill<br/>8 rafters<br/>9 battens"] --> d["10 roofing<br/>11 doors and windows<br/>12 plaster and paint"]
  d --> e["13 take down scaffold<br/>14 finishing<br/>15 clear the site"]
```

Touching a site tells you the stage, what is left, who is working and what is in the heaps.
At night it says that the work goes on in the morning.

## Where the code is

`mundo/moradores.js` and `mundo/canteiros.js` draw residents and sites.
The bodies live in `jogo/gente/`: `aparencia.js` (who they are), `roupa.js` and `cabeca.js` (the mesh), `gestos.js` (what the hands do), `passo.js` (the feet) and `animar.js` (the skeleton of each frame), put together by `jogo/bonecos.js`.
At work the tool touches the piece, rock, trunk or garden row, and benches (anvil, table, trestle) appear only where the world has no such object.
A finished house gets its residents before the next one starts.

## What is remembered

Days and buildings come from the seed and the world's clock.
Only the clock is saved, in your browser; if the browser refuses, the page starts from the beginning.

![A water mill, church, market stalls, houses and fields](media/world-village.webp)
