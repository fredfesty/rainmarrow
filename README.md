# Rainmarrow

A 3D fantasy brawler in one HTML file: two heroes side by side, heavy weapons, borrowed beasts, and storms you save up for.

It stopped raining nine summers ago, and then the sea went out and did not come back. Somebody has been collecting the rain, every drop, and keeping it in jars. Her clay soldiers have it too: break one and the rain runs out on the ground. A ferrywoman without a river, a miller made of stone and a small frog with an umbrella go upriver to take it back.

**Play:** https://fredfesty.github.io/rainmarrow/

![Title screen: the Rainmarrow logo over a harbour without a sea](docs/title.jpg)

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
- **Guard** stops blows from the front. At the very last moment it turns them and leaves them dizzy. From guard, strike shoves and heavy whirls.
- **Up or down twice** rolls out of the way.
- **Walk into someone** to grab them: hit, throw forwards, throw behind you, or slam. One pot breaks another.

## The road

- **Three heroes:** Maren Dow, with an iron-shod oar; Cairn, slow, with a millstone on a stick; Pim Sedge, quick, with an umbrella.
- **Rain and storms:** collect the rain from broken pots in your gourd. Three measures make the biggest storm, and each hero has their own.
- **Three beasts to borrow:** the Tumblehorn, the Bellowtoad and the Haybuck. They go home if you are knocked off too often.
- **Dew Hour:** between two places, strike the pitcher plants just as they brim over.
- **Six places, six bosses,** with a story before and after, then the Great Jar.
- **Drizzle, Downpour or Deluge:** easy, medium and hard. Drizzle never runs out of goes.

**The Dry Harbour**

![Fighting on the cracked floor of a harbour](docs/harbour.jpg)

**The Sand Barge**

![A sailing barge on wheels in the desert](docs/barge.jpg)

**Fernhollow**

![A dim forest](docs/fern.jpg)

**The Potters' Steps**

![The great kiln and its keeper](docs/kiln.jpg)

**The Cellar of Skies**

![A cellar full of glowing jars](docs/cellar.jpg)

**The Cloud Loft**

![The loft at the top of the mountain, and the Great Jar](docs/loft.jpg)

**Dew Hour**

![Two tents at night among pitcher plants](docs/dew.jpg)

## How it is made

No libraries, downloads, image files or sound files. The renderer, the models (sculpted from formulas), the animation, the music and the sounds are all code in this repository.

```
node tools/bake.mjs    # sculpt the models (after changing tools/models)
node tools/build.mjs   # make index.html (always before the page tests below)
node tools/bot.mjs     # pretend players fight through every place
node tools/play.mjs hard two   # the real page, with real key presses, start to end
node tools/pads.mjs    # gamepads, joystick, touch, joining, saving
node tools/fuzz.mjs    # random keys through every screen
```

A push to `main` publishes the committed `index.html`.
