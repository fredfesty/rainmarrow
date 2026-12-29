# Rainmarrow

A 3D sword-and-sorcery brawler in one HTML file: one or two heroes, heavy weapons, beasts of war to ride, and storms you tear out of the dead and throw back at them.

They buried a hundred kings under the Black Keep, and behind the deepest door they buried the first. One night that door opened. Vorhane, the Thirst King, climbed his own stair, drank the storms out of the sky and breathed them into the ribs of the dead. The dead took their swords and marched. The last knight of the river watch, the last smith of the giants and an outlaw of the deep wood go to take the storm back.

**Play:** https://fredfesty.github.io/rainmarrow/

![Title screen: steel lettering over a burning village](docs/title.jpg)

One or two players on one computer, with a keyboard, gamepads or joysticks. There are touch controls for one player as well. Gamepads, joysticks and touch have only been tried with simulated devices. To play offline, download `index.html` and double-click it. The game is saved in the browser at the start of every place.

## Controls

| Action | Player 1 | Player 2 | Gamepad |
|---|---|---|---|
| Move (twice to run) | W A S D | Arrows | Stick |
| Strike | F | , | X |
| Heavy | G | . | B |
| Jump | H | / | A |
| Storm | R | Right Shift | Y |
| Guard | T | Enter | RB |

Alone, both sets work, and so do Z X C V B beside the arrows. The game shows the letters printed on your own keyboard. The second player can join at any time: press 2, or Back on a pad.

Esc pauses, M mutes, 0 is full screen, 9 changes the graphics quality. Music and effects each have their own volume in Settings.

## Moves

- **Strike** four times in a row. A **heavy** after one, two or three strikes ends the run in a different way.
- **Hold heavy** until you shine, then let go: a mighty blow that nothing stops.
- **Back and strike** hits whoever is behind you. **Jump and strike almost together** is a rising blow that lifts them.
- **Jump, then strike** to swing, or **heavy** to plunge straight down. **Run and strike** to lunge, **run and heavy** to charge.
- **Guard** stops blows from the front. At the very last moment it turns them and leaves them stunned. From guard, strike shoves and heavy whirls.
- **Up or down twice** rolls out of the way.
- **Walk into someone** to grab them: hit, throw forwards, throw behind you, or slam. One thrown body breaks others.

## The road

- **Three heroes:** Maren Stormward, with a longsword; Cairn Giantborn, slow, with a war hammer; Ysra Thornveil, quick, with a spear.
- **Stolen storms:** break the dead and gather the blue lights that come out of them. Your storm gem holds three measures, and each hero has their own sorcery: a charge of drowned riders, falling mountains, or the lightning.
- **Three beasts of war:** the Ironhorn, the Thunder drake and the Direwolf. Knock the rider off and climb on. They run if you are thrown too often.
- **The Vigil:** between two places, strike the standing stones just as moonlight fills them.
- **Six places, six bosses,** with a story before and after, then the Heart of Storms.
- **Squire, Knight or Legend:** easy, medium and hard. A squire never runs out of goes.

**Emberford**

![Fighting in a burning village at night](docs/emberford.jpg)

**The Dragon's Spine**

![A snowy pass under the ribs of a dragon](docs/spine.jpg)

**Blackroot**

![A dark, misty forest of twisted trees](docs/blackroot.jpg)

**The Under-Forge**

![Furnaces with iron faces](docs/forge.jpg)

**The Hall of a Hundred Kings**

![Statues of dead kings in blue light](docs/crypt.jpg)

**The Black Keep**

![Battlements in the rain](docs/keep.jpg)

**The Charge of the Drowned**

![Spectral riders charging across the battlements](docs/storm.jpg)

**The Vigil**

![Standing stones by moonlight](docs/vigil.jpg)

## How it is made

No libraries, downloads or image files. The renderer, the models (sculpted from formulas), the animation and the music are all code in this repository. The sound effects are mixed from real recordings, all in the public domain: see [sounds/SOURCES.md](sounds/SOURCES.md).

```
node tools/bake.mjs    # sculpt the models (after changing tools/models)
node tools/build.mjs   # make index.html (always before the page tests below)
node tools/bot.mjs     # pretend players fight through every place
node tools/play.mjs hard two   # the real page, with real key presses, start to end
node tools/pads.mjs    # gamepads, joystick, touch, joining, saving
node tools/fuzz.mjs    # random keys through every screen
```

A push to `main` publishes the committed `index.html`.

The lettering is Cinzel, Cinzel Decorative and Crimson Pro, all under the SIL Open Font License.
