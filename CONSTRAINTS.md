# EMBERHOLLOW quality bar (constraint-driven development)

Hard bar, checked before hand-in. Lowering any line needs a written reason.

- 12 named campaign nights, sawtooth difficulty, 4 maze types (Classic
  backtracker, Bramble Prim, Braid Kruskal+loops, Shifting Wilson+shifts).
- 4 wisps with visibly different hunting rules + Scatter/Chase/Frightened FSM.
- Objective chain in every run: ember shards, brass key, gated Heart Shrine.
- 3 power-ups (Flare, Frost, Lantern Oil), lantern meter, 3 lives, score, timer.
- 3 modes: Campaign, Endless, Daily Seed. 8 lantern relics between nights.
- Explored map panel that fills as you go, with percent explored.
- HUD readable shrunk to 300 px: night, time, score, shards, key, lantern.
- Seeded RNG only (mulberry32 + xmur3); no Math.random, no wall clock in logic.
- Every maze BFS-solvable; every hedge shift re-validated by BFS before it lands.
- Controls: WASD + arrows with input buffering and corner-cutting, mouse D-pad,
  R restart, P pause, M mute. Procedural WebAudio, canvas-2D particles, no CDN.
- 4 real 1280x720 screenshots, cover is mid-gameplay, each <= 256 KiB.
- main.ts copy-only + dossier; grader-style run from cwd=/, twice, byte-identical.
