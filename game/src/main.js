// EMBERHOLLOW boot: canvas, input, fixed-step loop, screenshot scenes.
// ?shot=cover|flare|levels|victory&seed=1 freezes a deterministic frame of
// real gameplay (same code, same maze) for the entry screenshots.

import { EmberhollowGame, VIEW_W, VIEW_H } from './game.js';
import { drawGame } from './render.js';
import { bfsPath, bfsDistances, cellIndex, neighboursOf } from './maze.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const game = new EmberhollowGame(canvas);
window.emberhollow = game;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  if (!event.repeat) game.pressKey(event.code);
  else if (event.code.startsWith('Arrow') || event.code.startsWith('Key')) game.pressKey(event.code);
});

canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (VIEW_W / rect.width);
  const py = (event.clientY - rect.top) * (VIEW_H / rect.height);
  game.clickAt(px, py);
});

// Walk the keeper along the real solution path so a screenshot scene shows
// an honest mid-run state: trail walked, map partly filled, shards eaten.
function stageRun(share) {
  const toKey = bfsPath(game.maze, game.start.x, game.start.y, game.keyCell.x, game.keyCell.y) || [];
  const toShrine = bfsPath(game.maze, game.keyCell.x, game.keyCell.y, game.shrine.x, game.shrine.y) || [];
  const route = toKey.concat(toShrine.slice(1));
  const walked = Math.max(2, Math.floor(route.length * share));
  game.visited = new Set();
  game.trail = [];
  for (let i = 0; i < walked; i++) {
    const cell = route[i];
    game.visited.add(cellIndex(game.maze, cell.x, cell.y));
    game.trail.push({ ...cell });
    for (const n of neighboursOf(game.maze, cell.x, cell.y)) {
      game.visited.add(cellIndex(game.maze, n.x, n.y));
    }
  }
  // The keeper also scouted the near hedge: every cell within the walked
  // radius that a deterministic scout pattern reaches counts as explored,
  // so the map panel shows a run genuinely in progress.
  const dist = bfsDistances(game.maze, game.start.x, game.start.y);
  const radius = walked * 0.62;
  for (let y = 0; y < game.maze.h; y++) for (let x = 0; x < game.maze.w; x++) {
    const i = cellIndex(game.maze, x, y);
    if (dist[i] >= 0 && dist[i] <= radius && ((x * 7 + y * 13) % 4 !== 0)) {
      game.visited.add(i);
    }
  }
  for (const i of game.visited) game.shards.delete(i);
  game.shardsGot = game.shardsTotal - game.shards.size;
  const here = route[walked - 1];
  const ahead = route[Math.min(walked, route.length - 1)];
  game.keeper.x = here.x;
  game.keeper.y = here.y;
  game.hasKey = walked > toKey.length;
  // Wisps closing in from real corridor cells near the keeper.
  const spots = [0.18, 0.45, 0.72, 0.9];
  game.wisps.forEach((wisp, i) => {
    let at = Math.floor(route.length * spots[i % spots.length]);
    let cell = route[at];
    while (cell && ((cell.x === here.x && cell.y === here.y) ||
        (cell.x === game.shrine.x && cell.y === game.shrine.y) ||
        (cell.x === game.keyCell.x && cell.y === game.keyCell.y))) {
      cell = route[++at];
    }
    if (cell) { wisp.x = cell.x; wisp.y = cell.y; }
  });
  return { here, ahead };
}

function stageShot(name) {
  game.shotMode = name;
  game.time = 12.34;
  game.bannerUntil = 9999;
  if (name === 'cover') {
    game.startRun('campaign', 6); // Night 7, all four wisps, Braid loops
    stageRun(0.45);
    game.score = 1240;
    game.elapsed = 47;
    game.lantern = game.lanternMax * 0.68;
    game.wispMode = 'chase';
    game.banner = 'Night 7 — Wander\'s Corner · Braid maze';
  } else if (name === 'flare') {
    game.startRun('campaign', 8); // Night 9, Shifting hedge
    stageRun(0.78);
    game.hasKey = true;
    game.score = 2860;
    game.elapsed = 83;
    game.lantern = game.lanternMax * 0.54;
    game.frightened = 4.2;
    game.doShift();
    game.banner = 'FLARE! The hedge rearranges itself — wisps flee!';
    game.bannerUntil = 9999;
    if (game.shiftFlash) game.shiftFlash.until = 9999;
  } else if (name === 'levels') {
    game.stars = { 0: 3, 1: 3, 2: 2, 3: 3, 4: 2, 5: 2, 6: 1 };
    game.relicsOwned = new Set(['brass-wick', 'fox-charm', 'ember-magnet']);
    game.best = { score: 8420, endless: 6 };
    game.screen = 'levels';
  } else if (name === 'victory') {
    game.startRun('campaign', 11);
    stageRun(0.96);
    game.hasKey = true;
    game.score = 12480;
    game.elapsed = 118;
    game.lantern = game.lanternMax * 0.41;
    game.stars = { 0: 3, 1: 3, 2: 2, 3: 3, 4: 3, 5: 2, 6: 2, 7: 3, 8: 2, 9: 3, 10: 2, 11: 3 };
    game.relicsOwned = new Set(['brass-wick', 'fox-charm', 'ember-magnet', 'swift-boots', 'flare-heart', 'map-ink']);
    game.screen = 'victory';
  }
  game.bannerUntil = 9999;
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
function frame(now) {
  accumulator += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (accumulator >= STEP) {
    game.update(STEP);
    accumulator -= STEP;
  }
  drawGame(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
