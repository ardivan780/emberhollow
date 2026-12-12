// EMBERHOLLOW engine: state, movement, wisp AI, objectives, modes.
// The keeper and the wisps move smoothly between cell centres; turns are
// buffered so a direction pressed before a junction fires at the junction,
// and corner-cutting lets a tight turn start before the centre, which is
// where fast keepers win their seconds back.

import { rngStream, seedForNight } from './rng.js';
import {
  DIRS, MAZE_TYPES, generateMaze, bfsDistances, bfsPath, mazeMetrics,
  shiftHedge, canGo, cellIndex,
} from './maze.js';
import { NIGHTS, WISPS, POWER_UPS, RELICS, endlessNight, dailyNight } from './levels.js';
import { LanternAudio } from './audio.js';
import { ParticlePool } from './particles.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const MAZE_BOX = { x: 28, y: 92, w: 856, h: 596 };
const PANEL_X = 908;

const DIR_BY_NAME = { N: DIRS[0], E: DIRS[1], S: DIRS[2], W: DIRS[3] };
function oppositeOf(dir) { return DIRS.find((d) => d.bit === dir.opposite); }
function dirName(dir) { return dir ? dir.name : 'E'; }

export class EmberhollowGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = new LanternAudio();
    this.particles = new ParticlePool();
    this.screen = 'title'; // title | levels | play | clear | over | victory | relic
    this.mode = 'campaign';
    this.nightIndex = 0;
    this.endlessDepth = 0;
    this.score = 0;
    this.lives = 3;
    this.relicsOwned = new Set();
    this.relicChoices = [];
    this.stars = this.loadJson('emberhollow-stars', {});
    this.best = this.loadJson('emberhollow-best', { score: 0, endless: 0 });
    this.buttons = [];
    this.shotMode = null;
    this.time = 0;
    this.shake = 0;
    this.banner = '';
    this.bannerUntil = 0;
    this.lastClear = null;
    this.achievements = [];
  }

  loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }

  saveJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
  }

  hasRelic(id) { return this.relicsOwned.has(id); }

  // --- night setup -------------------------------------------------------

  startRun(mode, nightIndex = 0) {
    this.mode = mode;
    this.nightIndex = nightIndex;
    this.endlessDepth = 0;
    this.score = 0;
    this.lives = 3 + (this.hasRelic('second-heart') ? 1 : 0);
    this.achievements = [];
    this.startNight();
  }

  currentNightDef() {
    if (this.mode === 'endless') return endlessNight(this.endlessDepth);
    if (this.mode === 'daily') return dailyNight();
    return NIGHTS[this.nightIndex];
  }

  seedText() {
    if (this.mode === 'daily') {
      const now = new Date();
      const stamp = now.getUTCFullYear() * 10000 + (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
      return 'daily-' + stamp;
    }
    if (this.mode === 'endless') return 'endless-' + this.endlessDepth + '-' + (this.runSalt || 7);
    return 'campaign-' + seedForNight(20261212, this.nightIndex);
  }

  startNight() {
    const def = this.currentNightDef();
    this.def = def;
    const seed = this.seedText();
    const mazeRng = rngStream(seed, 'maze');
    const lootRng = rngStream(seed, 'loot');
    this.wispRng = rngStream(seed, 'wisps');
    this.maze = generateMaze(def.type, def.w, def.h, mazeRng);
    this.start = { x: 0, y: def.h - 1 };
    const distFromStart = bfsDistances(this.maze, this.start.x, this.start.y);
    // Heart Shrine: the farthest reachable cell from the gate.
    let shrine = this.start, bestDist = -1;
    for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
      const d = distFromStart[cellIndex(this.maze, x, y)];
      if (d > bestDist) { bestDist = d; shrine = { x, y }; }
    }
    this.shrine = shrine;
    // Brass key: a forward dead end, far from start, off the shrine path.
    const onSolution = new Set((bfsPath(this.maze, this.start.x, this.start.y, shrine.x, shrine.y) || [])
      .map((c) => cellIndex(this.maze, c.x, c.y)));
    const distFromShrine = bfsDistances(this.maze, shrine.x, shrine.y);
    let key = null, keyScore = -1;
    for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
      const i = cellIndex(this.maze, x, y);
      const degree = DIRS.filter((d) => this.maze.open[i] & d.bit).length;
      const d = distFromStart[i];
      // Far from the gate, far from the shrine, ideally off the direct
      // route: the key is a detour worth planning, never a neighbour.
      if (degree === 1 && d > def.w * 0.7 && distFromShrine[i] >= 8) {
        const score = d + distFromShrine[i] * 0.6 + (onSolution.has(i) ? 0 : def.w);
        if (score > keyScore) { keyScore = score; key = { x, y }; }
      }
    }
    if (!key) key = { x: def.w - 1, y: def.h - 1 };
    this.keyCell = key;
    this.hasKey = false;
    // Ember shards on a seeded share of corridors.
    this.shards = new Set();
    for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
      if ((x === this.start.x && y === this.start.y) || (x === shrine.x && y === shrine.y) ||
          (x === key.x && y === key.y)) continue;
      if (lootRng.float() < 0.42) this.shards.add(cellIndex(this.maze, x, y));
    }
    this.shardsTotal = this.shards.size;
    this.shardsGot = 0;
    // Three power-ups near far corners, away from the keeper's gate.
    this.powerUps = [];
    const corners = [
      { x: 0, y: 0 }, { x: def.w - 1, y: 0 }, { x: def.w - 1, y: def.h - 1 }, { x: 0, y: def.h - 1 },
    ].filter((c) => distFromStart[cellIndex(this.maze, c.x, c.y)] >= 6);
    const kinds = ['flare', 'frost', 'oil'];
    lootRng.shuffle(corners).slice(0, 3).forEach((cell, i) => {
      this.powerUps.push({ x: cell.x, y: cell.y, kind: kinds[i % kinds.length], taken: false });
    });
    // Keeper + wisps. Wisps spawn far from the gate, spread by quadrant.
    this.keeper = {
      x: this.start.x, y: this.start.y, dir: DIR_BY_NAME.E, want: null,
      speed: 5.4 * (this.hasRelic('swift-boots') ? 1.08 : 1), invuln: 0, combo: 0, comboTimer: 0,
    };
    this.wisps = [];
    const spawnCells = [
      { x: def.w - 1, y: 0 }, { x: Math.floor(def.w / 2), y: 0 },
      { x: def.w - 1, y: Math.floor(def.h / 2) }, { x: Math.floor(def.w / 2), y: Math.floor(def.h / 2) },
    ];
    for (let i = 0; i < def.wisps; i++) {
      const cell = spawnCells[i % spawnCells.length];
      this.wisps.push({
        def: WISPS[i], x: cell.x, y: cell.y, home: { ...cell },
        dir: DIR_BY_NAME.W, speed: (4.15 + this.nightIndex * 0.05 + (this.mode === 'endless' ? this.endlessDepth * 0.08 : 0)) *
          (this.hasRelic('fox-charm') ? 0.9 : 1),
        eaten: 0, frozen: 0,
      });
    }
    this.visited = new Set([cellIndex(this.maze, this.start.x, this.start.y)]);
    this.trail = [{ ...this.start }];
    this.lanternMax = def.lantern * (this.hasRelic('brass-wick') ? 1.2 : 1);
    this.lantern = this.lanternMax;
    this.elapsed = 0;
    this.modeClock = 0;
    this.wispMode = 'scatter';
    this.frightened = 0;
    this.frightChain = 0;
    this.shiftClock = def.shiftEvery || 0;
    this.shiftFlash = null;
    this.metrics = mazeMetrics(this.maze, this.start, this.shrine);
    this.screen = 'play';
    this.paused = false;
    this.showBanner(def.name + ' — ' + MAZE_TYPES[def.type].label + ' maze');
  }

  showBanner(text) {
    this.banner = text;
    this.bannerUntil = this.time + 2.6;
  }

  exploredShare() {
    return this.visited.size / (this.maze.w * this.maze.h);
  }

  // --- input -------------------------------------------------------------

  pressDirection(name) {
    this.audio.ensureStarted();
    if (this.screen !== 'play') return;
    this.keeper.want = DIR_BY_NAME[name];
  }

  pressKey(code) {
    this.audio.ensureStarted();
    const dirs = {
      ArrowUp: 'N', KeyW: 'N', ArrowRight: 'E', KeyD: 'E',
      ArrowDown: 'S', KeyS: 'S', ArrowLeft: 'W', KeyA: 'W',
    };
    if (dirs[code]) { this.pressDirection(dirs[code]); return; }
    if (code === 'KeyM') { this.audio.toggleMute(); return; }
    if (code === 'KeyP' || code === 'Escape') {
      if (this.screen === 'play') this.paused = !this.paused;
      else if (this.screen === 'levels') this.screen = 'title';
      return;
    }
    if (code === 'KeyR' && this.screen === 'play') { this.startNight(); return; }
    if (code === 'Enter' || code === 'Space') {
      if (this.screen === 'title') this.screen = 'levels';
      else if (this.screen === 'clear') this.advanceAfterClear();
      else if (this.screen === 'over' || this.screen === 'victory') this.screen = 'levels';
    }
  }

  clickAt(px, py) {
    this.audio.ensureStarted();
    for (const b of this.buttons) {
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
        this.audio.uiClick();
        b.action();
        return;
      }
    }
    if (this.screen === 'play' && !this.paused) {
      // Click a neighbouring corridor to head that way.
      const cell = this.pixelToCell(px, py);
      if (cell) {
        const dx = cell.x - Math.round(this.keeper.x);
        const dy = cell.y - Math.round(this.keeper.y);
        if (Math.abs(dx) > Math.abs(dy) && dx !== 0) this.pressDirection(dx > 0 ? 'E' : 'W');
        else if (dy !== 0) this.pressDirection(dy > 0 ? 'S' : 'N');
      }
    }
  }

  cellSize() {
    return Math.min(MAZE_BOX.w / this.maze.w, MAZE_BOX.h / this.maze.h);
  }

  mazeOrigin() {
    const cs = this.cellSize();
    return {
      x: MAZE_BOX.x + (MAZE_BOX.w - cs * this.maze.w) / 2,
      y: MAZE_BOX.y + (MAZE_BOX.h - cs * this.maze.h) / 2,
      cs,
    };
  }

  cellCenter(x, y) {
    const o = this.mazeOrigin();
    return { px: o.x + (x + 0.5) * o.cs, py: o.y + (y + 0.5) * o.cs, cs: o.cs };
  }

  pixelToCell(px, py) {
    const o = this.mazeOrigin();
    const x = Math.floor((px - o.x) / o.cs);
    const y = Math.floor((py - o.y) / o.cs);
    if (x < 0 || y < 0 || x >= this.maze.w || y >= this.maze.h) return null;
    return { x, y };
  }

  // --- movement ----------------------------------------------------------

  // Move an actor along corridors. decide(actor, cellX, cellY) returns the
  // direction to take at a centre, or null to keep going / stop.
  moveActor(actor, dt, decide) {
    let remaining = actor.speed * dt;
    let guard = 0;
    while (remaining > 0 && guard++ < 10) {
      const cx = Math.round(actor.x), cy = Math.round(actor.y);
      const atCentre = Math.abs(actor.x - cx) < 0.0001 && Math.abs(actor.y - cy) < 0.0001;
      if (atCentre) {
        actor.x = cx; actor.y = cy;
        const next = decide(actor, cx, cy);
        if (next) actor.dir = next;
        if (!actor.dir || !canGo(this.maze, cx, cy, actor.dir)) {
          actor.dir = null;
          return;
        }
      }
      if (!actor.dir) return;
      if (actor.want && actor.want === oppositeOf(actor.dir)) {
        actor.dir = actor.want;
        actor.want = null;
      }
      // Corner-cutting: a buffered turn may start just before the centre
      // when the side corridor is open, snapping the cross axis in. This
      // is where a fast keeper wins seconds back at every junction.
      if (actor.want && actor.want !== actor.dir && actor.want !== oppositeOf(actor.dir)) {
        const along = actor.dir.dx !== 0 ? actor.x : actor.y;
        const centre = Math.round(along);
        const distToCentre = Math.abs(along - centre);
        const aheadX = actor.dir.dx !== 0 ? centre : Math.round(actor.x);
        const aheadY = actor.dir.dy !== 0 ? centre : Math.round(actor.y);
        const passedCentre = (actor.dir.dx > 0 && actor.x > centre) ||
          (actor.dir.dx < 0 && actor.x < centre) ||
          (actor.dir.dy > 0 && actor.y > centre) ||
          (actor.dir.dy < 0 && actor.y < centre);
        if (!passedCentre && distToCentre < 0.34 && distToCentre > 0.0001 &&
            canGo(this.maze, aheadX, aheadY, actor.want)) {
          actor.x = aheadX; actor.y = aheadY;
          actor.dir = actor.want;
          actor.want = null;
          continue;
        }
      }
      // Move exactly to the next centre at most, so a junction decision
      // can never be skipped by floating-point drift through a hedge.
      const nextCentreX = actor.dir.dx > 0 ? Math.floor(actor.x) + 1
        : actor.dir.dx < 0 ? Math.ceil(actor.x) - 1 : actor.x;
      const nextCentreY = actor.dir.dy > 0 ? Math.floor(actor.y) + 1
        : actor.dir.dy < 0 ? Math.ceil(actor.y) - 1 : actor.y;
      const distToNext = Math.abs(nextCentreX - actor.x) + Math.abs(nextCentreY - actor.y);
      const step = Math.min(remaining, distToNext > 0.0001 ? distToNext : remaining);
      actor.x += actor.dir.dx * step;
      actor.y += actor.dir.dy * step;
      if (step >= distToNext - 0.0001 && distToNext > 0.0001) {
        actor.x = actor.dir.dx !== 0 ? nextCentreX : actor.x;
        actor.y = actor.dir.dy !== 0 ? nextCentreY : actor.y;
      }
      // Snap the cross axis toward the corridor centreline.
      if (actor.dir.dx !== 0) actor.y += (Math.round(actor.y) - actor.y) * Math.min(1, step * 14);
      else actor.x += (Math.round(actor.x) - actor.x) * Math.min(1, step * 14);
      remaining -= step;
    }
  }

  keeperDecide(actor, cx, cy) {
    if (actor.want && canGo(this.maze, cx, cy, actor.want)) {
      const chosen = actor.want;
      actor.want = null;
      return chosen;
    }
    if (actor.dir && canGo(this.maze, cx, cy, actor.dir)) return actor.dir;
    return null;
  }

  wispTarget(wisp) {
    const keeperCell = { x: Math.round(this.keeper.x), y: Math.round(this.keeper.y) };
    if (this.wispMode === 'scatter') {
      return {
        x: wisp.def.scatter.x ? this.maze.w - 1 : 0,
        y: wisp.def.scatter.y ? this.maze.h - 1 : 0,
      };
    }
    const facing = this.keeper.dir || DIR_BY_NAME.E;
    switch (wisp.def.id) {
      case 'ember': return keeperCell;
      case 'lure': return {
        x: Math.max(0, Math.min(this.maze.w - 1, keeperCell.x + facing.dx * 4)),
        y: Math.max(0, Math.min(this.maze.h - 1, keeperCell.y + facing.dy * 4)),
      };
      case 'mirror': {
        const ember = this.wisps[0] || wisp;
        const pivotX = keeperCell.x + facing.dx * 2;
        const pivotY = keeperCell.y + facing.dy * 2;
        return {
          x: Math.max(0, Math.min(this.maze.w - 1, pivotX * 2 - Math.round(ember.x))),
          y: Math.max(0, Math.min(this.maze.h - 1, pivotY * 2 - Math.round(ember.y))),
        };
      }
      case 'wander': {
        const dx = wisp.x - keeperCell.x, dy = wisp.y - keeperCell.y;
        if (dx * dx + dy * dy > 64) return keeperCell;
        return { x: 0, y: this.maze.h - 1 };
      }
      default: return keeperCell;
    }
  }

  wispDecide(wisp, cx, cy) {
    const options = DIRS.filter((d) => canGo(this.maze, cx, cy, d) &&
      !(wisp.dir && d === oppositeOf(wisp.dir)));
    const choices = options.length ? options
      : DIRS.filter((d) => canGo(this.maze, cx, cy, d));
    if (!choices.length) return null;
    if (this.frightened > 0) return this.wispRng.pick(choices);
    const target = this.wispTarget(wisp);
    let best = choices[0], bestScore = Infinity;
    for (const d of choices) {
      const nx = cx + d.dx, ny = cy + d.dy;
      const score = (nx - target.x) ** 2 + (ny - target.y) ** 2;
      if (score < bestScore) { bestScore = score; best = d; }
    }
    return best;
  }

  // --- update ------------------------------------------------------------

  update(dt) {
    if (this.shotMode) return; // frozen deterministic screenshot frame
    this.time += dt;
    this.particles.update(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.screen !== 'play' || this.paused || this.shotMode) return;
    this.elapsed += dt;
    this.lantern -= dt;
    if (this.lantern <= 0) { this.lantern = 0; this.loseLife('The lantern died.'); return; }
    if (this.keeper.invuln > 0) this.keeper.invuln -= dt;
    if (this.keeper.comboTimer > 0) {
      this.keeper.comboTimer -= dt;
      if (this.keeper.comboTimer <= 0) this.keeper.combo = 0;
    }
    // Scatter / Chase rhythm; a mode turn reverses every wisp, honestly
    // telegraphed in the legend, so patterns can be learned.
    this.modeClock += dt;
    const phaseLength = this.wispMode === 'scatter' ? 7 : 20;
    if (this.modeClock >= phaseLength && this.frightened <= 0) {
      this.modeClock = 0;
      this.wispMode = this.wispMode === 'scatter' ? 'chase' : 'scatter';
      for (const w of this.wisps) if (w.dir) w.dir = oppositeOf(w.dir);
      this.audio.modeTurn(this.wispMode === 'chase');
      this.showBanner(this.wispMode === 'chase' ? 'The wisps hunt!' : 'The wisps scatter…');
    }
    if (this.frightened > 0) this.frightened -= dt;
    // Hedge shifting on shifting nights.
    if (this.def.shiftEvery > 0) {
      this.shiftClock -= dt;
      if (this.shiftClock <= 0) {
        this.shiftClock = this.def.shiftEvery;
        this.doShift();
      }
    }
    this.moveActor(this.keeper, dt, (a, x, y) => this.keeperDecide(a, x, y));
    const keeperCell = { x: Math.round(this.keeper.x), y: Math.round(this.keeper.y) };
    const keeperIndex = cellIndex(this.maze, keeperCell.x, keeperCell.y);
    if (!this.visited.has(keeperIndex)) {
      this.visited.add(keeperIndex);
      this.trail.push({ ...keeperCell });
      if (this.trail.length > 90) this.trail.shift();
    }
    const centre = this.cellCenter(this.keeper.x, this.keeper.y);
    if (this.time % 0.08 < dt) this.particles.trail(centre.px, centre.py - 8, '#ffb84d');
    this.collectAt(keeperCell);
    for (const wisp of this.wisps) {
      if (wisp.eaten > 0) { wisp.eaten -= dt; continue; }
      if (wisp.frozen > 0) { wisp.frozen -= dt; continue; }
      const savedSpeed = wisp.speed;
      if (this.frightened > 0) wisp.speed = savedSpeed * 0.55;
      this.moveActor(wisp, dt, (a, x, y) => this.wispDecide(a, x, y));
      wisp.speed = savedSpeed;
      const dx = wisp.x - this.keeper.x, dy = wisp.y - this.keeper.y;
      if (dx * dx + dy * dy < 0.32) this.touchWisp(wisp);
    }
    this.audio.updateMusic(dt, this.lantern / this.lanternMax, true);
  }

  doShift() {
    const keeperCell = { x: Math.round(this.keeper.x), y: Math.round(this.keeper.y) };
    const change = shiftHedge(this.maze, this.wispRng,
      [this.keyCell, this.shrine], keeperCell);
    if (!change) return;
    this.shiftFlash = { ...change, until: this.time + 1.6 };
    this.audio.hedgeShift();
    this.showBanner('The hedge rearranges itself!');
    const o = this.mazeOrigin();
    this.particles.leafFall(o.x, o.y, this.maze.w * o.cs, this.maze.h * o.cs);
    this.metrics = mazeMetrics(this.maze, this.start, this.shrine);
  }

  collectAt(cell) {
    const i = cellIndex(this.maze, cell.x, cell.y);
    const centre = this.cellCenter(cell.x, cell.y);
    const magnet = this.hasRelic('ember-magnet');
    const grab = (index) => {
      this.shards.delete(index);
      this.shardsGot++;
      this.keeper.combo++;
      this.keeper.comboTimer = 2.5;
      this.score += 10 + Math.min(this.keeper.combo, 10) * 2;
      this.lantern = Math.min(this.lanternMax, this.lantern + 0.35);
      this.audio.shard(this.keeper.combo);
    };
    if (this.shards.has(i)) {
      grab(i);
      this.particles.burst(centre.px, centre.py, 10, '#ffb84d', 80, 0.5, 2.6);
    } else if (magnet) {
      for (const d of DIRS) {
        const nx = cell.x + d.dx, ny = cell.y + d.dy;
        if (nx < 0 || ny < 0 || nx >= this.maze.w || ny >= this.maze.h) continue;
        const ni = cellIndex(this.maze, nx, ny);
        if (this.shards.has(ni)) { grab(ni); break; }
      }
    }
    if (!this.hasKey && cell.x === this.keyCell.x && cell.y === this.keyCell.y) {
      this.hasKey = true;
      this.score += 150;
      this.audio.key();
      this.showBanner('Brass key taken — the Heart Shrine gate opens!');
      this.particles.burst(centre.px, centre.py, 22, '#ffd94d', 120, 0.8, 3.2);
    }
    for (const pu of this.powerUps) {
      if (pu.taken || pu.x !== cell.x || pu.y !== cell.y) continue;
      pu.taken = true;
      this.applyPowerUp(pu.kind, centre);
    }
    if (cell.x === this.shrine.x && cell.y === this.shrine.y) {
      if (this.hasKey) this.clearNight();
      else if (this.time % 1 < 0.02) this.showBanner('Locked. The brass key opens this gate.');
    }
  }

  applyPowerUp(kind, centre) {
    if (kind === 'flare') {
      this.frightened = 6 + (this.hasRelic('flare-heart') ? 2 : 0);
      this.frightChain = 0;
      for (const w of this.wisps) if (w.dir) w.dir = oppositeOf(w.dir);
      this.audio.flare();
      this.showBanner('FLARE! The wisps flee — hunt them!');
      this.particles.burst(centre.px, centre.py, 34, '#ffd94d', 190, 0.9, 3.6);
    } else if (kind === 'frost') {
      for (const w of this.wisps) w.frozen = Math.max(w.frozen, 4);
      this.audio.frost();
      this.showBanner('FROST! Wisps frozen for 4 seconds.');
      this.particles.burst(centre.px, centre.py, 28, '#a8ecff', 140, 0.9, 3);
    } else if (kind === 'oil') {
      const refill = 18 * (this.hasRelic('oil-flask') ? 1.5 : 1);
      this.lantern = Math.min(this.lanternMax, this.lantern + refill);
      this.audio.oil();
      this.showBanner('Lantern Oil: +' + Math.round(refill) + 's of light.');
      this.particles.burst(centre.px, centre.py, 20, '#9dff70', 110, 0.8, 3);
    }
    this.score += 50;
  }

  touchWisp(wisp) {
    if (this.frightened > 0) {
      const points = 200 * Math.pow(2, this.frightChain);
      this.frightChain++;
      this.score += points;
      wisp.eaten = 3;
      wisp.x = wisp.home.x; wisp.y = wisp.home.y; wisp.dir = DIR_BY_NAME.W;
      this.audio.wispEaten(this.frightChain);
      const centre = this.cellCenter(this.keeper.x, this.keeper.y);
      this.particles.burst(centre.px, centre.py, 26, '#7db4ff', 150, 0.8, 3.4);
      this.showBanner(wisp.def.name + ' banished! +' + points);
      return;
    }
    if (this.keeper.invuln > 0) return;
    this.loseLife(wisp.def.name + ' caught you.');
  }

  loseLife(reason) {
    this.lives--;
    this.shake = 1;
    this.audio.hurt();
    if (this.lives <= 0) {
      this.screen = 'over';
      this.gameOverReason = reason;
      this.audio.gameOver();
      if (this.score > this.best.score) {
        this.best.score = this.score;
        this.saveJson('emberhollow-best', this.best);
      }
      return;
    }
    this.showBanner(reason + ' ' + this.lives + (this.lives === 1 ? ' life' : ' lives') + ' left.');
    this.keeper.x = this.start.x; this.keeper.y = this.start.y;
    this.keeper.dir = DIR_BY_NAME.E; this.keeper.want = null;
    this.keeper.invuln = 2.5;
    this.lantern = Math.max(this.lantern, this.lanternMax * 0.45);
    for (const w of this.wisps) { w.x = w.home.x; w.y = w.home.y; }
  }

  clearNight() {
    const timeBonus = Math.round(this.lantern) * 5;
    const shardShare = this.shardsTotal ? this.shardsGot / this.shardsTotal : 1;
    const stars = 1 + (shardShare >= 0.5 ? 1 : 0) + (this.lantern > this.lanternMax * 0.35 ? 1 : 0);
    this.score += 300 + timeBonus;
    this.lastClear = {
      night: this.def.name, stars, timeBonus, shardShare,
      elapsed: this.elapsed, explored: this.exploredShare(), score: this.score,
    };
    if (this.mode === 'campaign') {
      const key = String(this.nightIndex);
      if (!this.stars[key] || stars > this.stars[key]) {
        this.stars[key] = stars;
        this.saveJson('emberhollow-stars', this.stars);
      }
    }
    if (this.mode === 'endless' && this.endlessDepth + 1 > this.best.endless) {
      this.best.endless = this.endlessDepth + 1;
      this.saveJson('emberhollow-best', this.best);
    }
    this.audio.clear();
    this.audio.gate();
    const centre = this.cellCenter(this.shrine.x, this.shrine.y);
    this.particles.burst(centre.px, centre.py, 60, '#ffd94d', 220, 1.2, 4);
    this.particles.burst(centre.px, centre.py, 40, '#ff9ecb', 170, 1.1, 3.4);
    const unowned = RELICS.filter((r) => !this.relicsOwned.has(r.id));
    if (unowned.length && !(this.mode === 'campaign' && this.nightIndex === NIGHTS.length - 1)) {
      const rng = rngStream(this.seedText(), 'relics');
      this.relicChoices = rng.shuffle(unowned).slice(0, 3);
      this.screen = 'relic';
    } else if (this.mode === 'campaign' && this.nightIndex === NIGHTS.length - 1) {
      this.screen = 'victory';
    } else {
      this.screen = 'clear';
    }
  }

  chooseRelic(relic) {
    this.relicsOwned.add(relic.id);
    this.showBanner(relic.name + ' claimed.');
    this.advanceAfterClear();
  }

  advanceAfterClear() {
    if (this.mode === 'campaign') {
      if (this.nightIndex >= NIGHTS.length - 1) { this.screen = 'victory'; return; }
      this.nightIndex++;
    } else if (this.mode === 'endless') {
      this.endlessDepth++;
    } else {
      this.screen = 'victory';
      return;
    }
    this.startNight();
  }
}
