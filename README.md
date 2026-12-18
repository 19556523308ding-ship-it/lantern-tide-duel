# lantern-tide-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/19556523308ding-ship-it/lantern-tide-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/19556523308ding-ship-it/lantern-tide-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Lantern Tide** — an original card duel on a night harbour. You and the
Keeper hold five face-up cards each and fight over three docks. Win a dock,
light a lantern; first to **9 lanterns** (or leave the other side at 0 life)
takes the harbour.

- **Four original suits, told apart by colour and shape**: ≋ Tide beats
  ▲ Ember, ▲ Ember beats ❧ Leaf, ❧ Leaf beats ≋ Tide (+2). Tonight's tide
  suit rotates each round for +1, and ☾ Moon is wild — it counts as the tide.
- **Every hand is a decision**: cards cost oil (4 a round, 5 from round 4),
  Tide draws, Ember gains +2 when losing its dock, Leaf heals on a win, and
  same-suit cards in your other docks feed each other (suit kin). Sweep all
  three docks for a bonus lantern; losing a dock costs life by the margin.
- **A readable opponent**: the Keeper's hand is face-up and its intent line
  names the card it is watching and the suit that counters it, so you can
  bait a counter, save oil, or spend it before it goes to waste. One free
  redraw per round.
- **Mouse or keyboard** (`1–5` pick, `Q/W/E` dock, `Space` pass, `R` redraw,
  `H` help, `M` mute), synthesised harbour audio with no files, animated
  deals, a title screen, and win/loss screens with match stats. Plain static
  files under `game/` — no build step, no network, no assets.

## Run it

```sh
node serve.ts
```

Then open the printed address in a desktop browser. To hand the game in the
way the grader does: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Layout

- `game/index.html` — the harbour table: HUD, both duelists, three docks.
- `game/src/cards.js` — the 36-card deck: suits, names, costs, gifts.
- `game/src/engine.js` — pure rules: rounds, dock scoring, the Keeper AI.
- `game/src/render.js` — cards, lanterns, title/help/end overlays.
- `game/src/audio.js` — WebAudio chimes and harbour ambience, synthesised.
- `game/src/main.js` — input, turn flow, sky, screenshot staging.
- `game/src/style.css` — deep teal water, brass lanterns, parchment cards.

---

<sub>Entered on [make.fun](https://make.fun/?ref=r5k9102r&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
