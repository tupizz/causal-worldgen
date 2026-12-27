# How touch can go wrong

This list was made before the behaviour was changed.
The scenarios in `testar-jogo.mjs toque` come from it and use real touch (Chrome touch events, not clicks).

## Walking

1. The first finger of a pinch sends the builder walking.
2. After the pinch, the finger that remains becomes a step.
3. A thumb drag turns into a tap on a place when it lifts.
4. The finger leaves the screen and the builder keeps walking alone.
5. The app is switched, the device turns or the touch is cancelled with the thumb down, and the builder keeps walking.
6. A second finger on a button releases the thumb stick, or the thumb stick blocks the button.
7. A light touch (the finger trembles) counts as a drag and the tap is lost.
8. Holding still walks to the spot under the finger, which covers the destination.
9. The builder runs into a wall, fence, building site or river and gets stuck.
10. A left-handed player cannot reach the control because it only appears on one side.
11. A tap on a panel goes through it and becomes a step.
12. A tap at the bottom edge competes with the device's gesture bar.

## Seeing

13. A panel, button or notice on top of the builder.
14. The panel of a building site on top of the site the builder is working on.
15. The finger that steers covers the builder.
16. The next site is off screen and nothing says which way it is.
17. The camera sways at every step, or loses the path ahead.

## Screen

18. A target smaller than 48 px or right against its neighbour.
19. "Another village" erases the game with a single tap.
20. Something runs past the edge or into the notch, or sits behind the Safari bar.
21. A frame smaller than the device (a published link) cuts off the buttons.

## Coming back

22. Turning the device loses the game or the framing.
23. The tab closes or reloads and the village starts again from nothing.
24. The browser refuses `localStorage` and the page breaks.
25. On returning from the background, the game jumps ahead.
26. A tap on the final screen, or on a button just after it appears, does something unintended.
