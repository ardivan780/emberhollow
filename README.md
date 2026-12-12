# emberhollow

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ardivan780/emberhollow/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ardivan780/emberhollow/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

EMBERHOLLOW — the hedge maze that rearranges itself: 12 nights, 4 maze types,
4 hunting wisps, 8 lantern relics, 3 modes + daily seed. You are the last
lantern keeper in a living hedge maze that re-plans itself every night.
Gather ember shards, steal the brass key, dodge four wisps that each hunt a
different way, and reach the Heart Shrine before your lantern dies. The map
fills in as you walk it; every run is timed and counted.

## How to play

- Move: WASD or arrow keys (turns are buffered; cut corners tight), or click
  the on-screen D-pad / a neighbouring corridor.
- R restart night, P pause, M mute. Enter confirms menus.
- Flare makes wisps flee and edible, Frost freezes them, Lantern Oil refills
  your light. Shards feed the flame a little. A wrong turn costs time, light,
  and maybe a life: three lives per run.
- Modes: Campaign (12 named nights), Endless (the hedge grows forever),
  Daily Seed (one maze for everyone today). Pick a relic after each night.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
