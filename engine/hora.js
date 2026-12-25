// The one day everybody in the world lives by: how long it is and what hour the world's clock shows.
// The page puts the sun where this says, and the residents get up and go to bed by it.

export const DIA = 360 // seconds of the world's clock in a whole day, which starts just before first light
// From first to last light the hours pass slower than in the dark, when there is less to see: dawn and dusk take over half a minute each.
const NASCE = 4.25, PORSE = 21, CLARO = DIA * 0.79
export const horaDe = (t) => { const s = ((t % DIA) + DIA) % DIA; return s < CLARO ? NASCE + (s / CLARO) * (PORSE - NASCE) : (PORSE + ((s - CLARO) / (DIA - CLARO)) * (24 - PORSE + NASCE)) % 24 }
// The first moment of a day at which the clock shows hour `h`, which may count on past midnight.
export const segundoDe = (h) => { const q = (((h - NASCE) % 24) + 24) % 24; return q < PORSE - NASCE ? (q / (PORSE - NASCE)) * CLARO : CLARO + ((q - (PORSE - NASCE)) / (24 - PORSE + NASCE)) * (DIA - CLARO) }
// How far into the night an hour is, from 0 at four in the afternoon to 1 at eight in the morning: what the lamps of a house go by.
export const noiteEm = (h) => Math.min(1, ((((h - 16) % 24) + 24) % 24) / 16)
