# Bellknuckle

A 3D street brawler in one HTML file, for everyone who ever spent all their pocket money on one more go.

In the city of Dunmarrow nobody goes home until the great bell, Old Agnes, rings six. Somebody has stolen her tongue. The night shift has now lasted eleven days. A tram mechanic, a baker and a parcel runner decide to go and get it back, by hand.

**Play:** https://fredfesty.github.io/bellknuckle/

![Title screen: the Bellknuckle logo over a rainy tram street](docs/title.jpg)

One or two players on one computer, with a keyboard, gamepads or joysticks. There are touch controls for one player as well. Gamepads, joysticks and touch have only been tried with simulated devices. To play offline, download `index.html` and double-click it. The game is saved in the browser at the start of every place.

## Controls

| Action | Player 1 | Player 2 | Gamepad |
|---|---|---|---|
| Move (twice to run) | W A S D | Arrows | Stick |
| Punch | F | , | X |
| Kick | G | . | B |
| Jump | H | / | A |
| Overtime | R | Right Shift | Y |

Alone, both sets work, and so do Z X C V beside the arrows. The game shows the letters printed on your own keyboard. The second player can join at any time: press 2, or Back on a pad.

Esc pauses, M mutes, 0 is full screen, 9 changes the graphics quality. Music and sound each have their own volume in Settings.

## The night

- **Three heroes:** Rosa Quill, who is all-round trouble, Bo Tanner, who is slow and throws people, and Ines Falk, who is fast and never on the ground.
- **Seven places, seven bosses,** each with a scene before and after, and things that hurt whoever is standing there, them included.
- **Combos, grabs, throws, running attacks, jump kicks** and Overtime, which knocks everybody down.
- **Things to pick up:** spanners, bottles, shovels, pillows, and food off the floor.
- **Easy, medium and hard.** Easy never runs out of goes.

**Tram street, in the rain**

![Tram street](docs/street.jpg)

**The night market**

![The night market by the water](docs/market.jpg)

**The 4:40 goods train**

![Fighting on a goods train in the snow](docs/train.jpg)

**The glasshouse**

![The glasshouse and its snapping plants](docs/garden.jpg)

**Forty winks**

![A dream on a patchwork quilt](docs/dream.jpg)

**The bell foundry**

![The bell foundry](docs/foundry.jpg)

**The clock tower**

![Inside the clock tower](docs/tower.jpg)

## How it is made

No libraries, downloads, image files or sound files. The renderer, the models (sculpted from formulas), the animation, the music and the sounds are all code in this repository.

```
node tools/bake.mjs    # sculpt the models (after changing tools/models)
node tools/build.mjs   # make index.html
node tools/bot.mjs     # pretend players fight through every place
node tools/play.mjs hard two   # the real page, with real key presses, start to end
node tools/pads.mjs    # gamepads, joystick, touch, joining, saving
node tools/fuzz.mjs    # random keys through every screen
```

A push to `main` publishes the committed `index.html`.
