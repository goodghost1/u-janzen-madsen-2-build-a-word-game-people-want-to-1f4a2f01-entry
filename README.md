# LETTERFORGE

[![make.fun competition](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![make.fun rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/goodghost1/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01-entry/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![make.fun reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/goodghost1/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01-entry/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A word game people want to play: **trace words on a 5×5 board to stoke a
furnace**. Every word you forge adds heat, and heat multiplies the points of
the next word — but the furnace cools while you idle, so the game rewards
chaining words fast. Five rounds, each with a score quota and a 75-second
clock; bank the quota and the round is yours, miss it and a life is lost.

## How to play

1. **Trace** — drag across touching letters (or use arrow keys + Enter) to
   spell a word of 3 or more letters.
2. **Forge** — release on a real word. Rare letters pay more; longer words
   pay more.
3. **Heat pays** — a hotter furnace means a bigger multiplier, up to ×2. Chain
   words without a miss to grow the streak multiplier too.
4. **Bank it** — hit the round quota before the clock runs out. 5 rounds,
   3 lives, 3 hints (H lights up a word on the board), S reshuffles the board
   for 10 heat.

## Run it

Serve `game/` with any static server and open `index.html` in desktop Chrome.
No install, no network, no build step — vanilla JS and Canvas only.

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Screenshots are staged from the game itself: `game/index.html?shot=howto|play|cover|end&seed=20261203`
plays the real rules forward from a fixed seed, so every frame is a real game.

## Files

- `game/index.html` — the page
- `game/src/forge.js` — the rules (board, tracing, heat, rounds, lives)
- `game/src/words.js` — the dictionary, letter values, and the word finder
- `game/src/render.js` — all canvas drawing (board, furnace, screens)
- `game/src/input.js` — mouse drag + keyboard controls
- `game/src/shots.js` — the autopilot that stages the four screenshots
- `game/src/rng.js` — the seeded generator behind every board
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `screenshots/` — the four entry screenshots (first by name is the cover)
