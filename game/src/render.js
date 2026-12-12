// Rendering for EMBERHOLLOW: a night hedge maze in warm lantern light.
// Walls read instantly (thick green hedges), the exit is always findable
// (gold Heart Shrine + key state in the HUD), and the side panel carries
// the run at a glance: time, score, shards, lantern, the map filling in,
// and the four wisps with the rule each one hunts by.

import { DIRS, MAZE_TYPES, cellIndex } from './maze.js';
import { NIGHTS, WISPS, POWER_UPS, RELICS, MODES } from './levels.js';
import { VIEW_W, VIEW_H } from './game.js';

const INK = '#f4ead2';
const DIM = '#b8c4b2';
const GOLD = '#ffd94d';
const EMBER = '#ffb84d';
const PANEL = 'rgba(13, 30, 32, 0.92)';
const PANEL_LINE = 'rgba(255, 217, 77, 0.35)';

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color = INK, align = 'left', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px Georgia, "Times New Roman", serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function button(game, x, y, w, h, label, action, accent = false, size = 17) {
  const ctx = game.ctx;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = accent ? '#8a5a1d' : 'rgba(24, 48, 44, 0.95)';
  ctx.fill();
  ctx.strokeStyle = accent ? GOLD : PANEL_LINE;
  ctx.lineWidth = accent ? 2 : 1;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, size, accent ? '#fff3cf' : INK, 'center');
  game.buttons.push({ x, y, w, h, action });
}

function drawBackdrop(game) {
  const ctx = game.ctx;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0a1a24');
  grad.addColorStop(0.55, '#0d2226');
  grad.addColorStop(1, '#08141c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Deterministic stars and distant hedge silhouettes.
  for (let i = 0; i < 90; i++) {
    const sx = hash2(i, 7) * VIEW_W, sy = hash2(i, 13) * 300;
    ctx.globalAlpha = 0.25 + hash2(i, 29) * 0.6;
    ctx.fillStyle = '#ffe9b0';
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(18, 46, 36, 0.55)';
  for (let i = 0; i < 14; i++) {
    const bx = i * 98 - 30, bh = 60 + hash2(i, 41) * 90;
    ctx.beginPath();
    ctx.arc(bx, VIEW_H + 10, bh, Math.PI, 0);
    ctx.fill();
  }
  // Moon.
  ctx.fillStyle = '#f7e7b8';
  ctx.beginPath(); ctx.arc(1196, 52, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0a1a24';
  ctx.beginPath(); ctx.arc(1208, 44, 21, 0, Math.PI * 2); ctx.fill();
}

function drawHeader(game, subtitle) {
  const ctx = game.ctx;
  text(ctx, 'EMBERHOLLOW', 28, 34, 34, GOLD, 'left', '900');
  text(ctx, subtitle, 30, 64, 16, DIM, 'left', '400');
  text(ctx, '12 nights · 4 maze types · 4 wisps · 8 relics · 3 modes', VIEW_W - 96, 34, 16, EMBER, 'right');
}

function drawMaze(game) {
  const ctx = game.ctx;
  const maze = game.maze;
  const o = game.mazeOrigin();
  const cs = o.cs;
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((hash2(Math.floor(game.time * 40), 3) - 0.5) * 10 * game.shake,
      (hash2(Math.floor(game.time * 40), 5) - 0.5) * 10 * game.shake);
  }
  // Soil.
  roundRect(ctx, o.x - 10, o.y - 10, maze.w * cs + 20, maze.h * cs + 20, 16);
  ctx.fillStyle = '#16281f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Corridor floor, warmer where the keeper has walked: the trail is the
  // map filling in, visible in the maze itself.
  for (let y = 0; y < maze.h; y++) for (let x = 0; x < maze.w; x++) {
    const visited = game.visited.has(cellIndex(maze, x, y));
    ctx.fillStyle = visited ? '#3e3524' : '#21382a';
    ctx.fillRect(o.x + x * cs + 1, o.y + y * cs + 1, cs - 2, cs - 2);
    if (visited) {
      ctx.fillStyle = 'rgba(255,184,77,0.16)';
      ctx.fillRect(o.x + x * cs + 1, o.y + y * cs + 1, cs - 2, cs - 2);
    }
  }
  // Breadcrumb glow along the recent trail.
  ctx.strokeStyle = 'rgba(255,184,77,0.5)';
  ctx.lineWidth = Math.max(3, cs * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (game.trail.length > 1) {
    ctx.beginPath();
    game.trail.forEach((c, i) => {
      const px = o.x + (c.x + 0.5) * cs, py = o.y + (c.y + 0.5) * cs;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  drawItems(game, o);
  drawHedges(game, o);
  drawShrineAndKey(game, o);
  for (const wisp of game.wisps) drawWisp(game, wisp, o);
  drawKeeper(game, o);
  game.particles.draw(ctx);
  ctx.restore();
}

function drawHedges(game, o) {
  const ctx = game.ctx;
  const maze = game.maze;
  const cs = o.cs;
  const flash = game.shiftFlash && game.time < game.shiftFlash.until ? game.shiftFlash : null;
  ctx.lineCap = 'round';
  const segment = (x1, y1, x2, y2, color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  for (let y = 0; y < maze.h; y++) for (let x = 0; x < maze.w; x++) {
    const mask = maze.open[cellIndex(maze, x, y)];
    const left = o.x + x * cs, top = o.y + y * cs;
    if (!(mask & 1)) segment(left, top, left + cs, top, '#2e5d33', cs * 0.34);
    if (!(mask & 8)) segment(left, top, left, top + cs, '#2e5d33', cs * 0.34);
    if (y === maze.h - 1 && !(mask & 4)) segment(left, top + cs, left + cs, top + cs, '#2e5d33', cs * 0.34);
    if (x === maze.w - 1 && !(mask & 2)) segment(left + cs, top, left + cs, top + cs, '#2e5d33', cs * 0.34);
  }
  // Leaf speckle on hedge lines, deterministic per cell.
  for (let y = 0; y < maze.h; y++) for (let x = 0; x < maze.w; x++) {
    const mask = maze.open[cellIndex(maze, x, y)];
    for (let k = 0; k < 3; k++) {
      const r = hash2(x * 3 + k, y * 5 + k);
      ctx.fillStyle = r > 0.5 ? '#4c8a4a' : '#69a854';
      if (!(mask & 1)) {
        ctx.beginPath();
        ctx.arc(o.x + (x + r) * cs, o.y + y * cs + (hash2(x, y + k) - 0.5) * cs * 0.2, cs * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!(mask & 8)) {
        ctx.beginPath();
        ctx.arc(o.x + x * cs + (hash2(y, x + k) - 0.5) * cs * 0.2, o.y + (y + r) * cs, cs * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (flash) {
    const mark = (cell, color) => {
      const cx = o.x + (cell.x + 0.5 + cell.dir.dx * 0.5) * cs;
      const cy = o.y + (cell.y + 0.5 + cell.dir.dy * 0.5) * cs;
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, cs * 0.42, 0, Math.PI * 2); ctx.stroke();
    };
    mark(flash.opened, '#9dff70');
    mark(flash.sealed, '#ff5a3c');
  }
}

function drawItems(game, o) {
  const ctx = game.ctx;
  const cs = o.cs;
  const pulse = 1 + Math.sin(game.time * 5) * 0.15;
  for (const index of game.shards) {
    const x = index % game.maze.w, y = Math.floor(index / game.maze.w);
    const px = o.x + (x + 0.5) * cs, py = o.y + (y + 0.5) * cs;
    const r = cs * 0.13 * pulse;
    ctx.fillStyle = EMBER;
    ctx.beginPath();
    ctx.moveTo(px, py - r); ctx.lineTo(px + r * 0.7, py); ctx.lineTo(px, py + r); ctx.lineTo(px - r * 0.7, py);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath(); ctx.arc(px, py, r * 0.32, 0, Math.PI * 2); ctx.fill();
  }
  for (const pu of game.powerUps) {
    if (pu.taken) continue;
    const px = o.x + (pu.x + 0.5) * cs, py = o.y + (pu.y + 0.5) * cs;
    const info = POWER_UPS[pu.kind];
    ctx.fillStyle = 'rgba(10,20,24,0.85)';
    ctx.beginPath(); ctx.arc(px, py, cs * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, cs * 0.36 * pulse, 0, Math.PI * 2); ctx.stroke();
    text(ctx, pu.kind === 'flare' ? 'F' : pu.kind === 'frost' ? '❄' : 'O',
      px, py + 1, Math.max(15, cs * 0.42), info.color, 'center', '900');
  }
}

function drawShrineAndKey(game, o) {
  const ctx = game.ctx;
  const cs = o.cs;
  // Heart Shrine: gold arch + heart, gated until the key is taken.
  const sx = o.x + (game.shrine.x + 0.5) * cs;
  const sy = o.y + (game.shrine.y + 0.5) * cs;
  const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, cs * 1.5);
  glow.addColorStop(0, 'rgba(255,217,77,0.55)');
  glow.addColorStop(1, 'rgba(255,217,77,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - cs * 1.5, sy - cs * 1.5, cs * 3, cs * 3);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(3, cs * 0.1);
  ctx.beginPath();
  ctx.arc(sx, sy + cs * 0.1, cs * 0.38, Math.PI, 0);
  ctx.moveTo(sx - cs * 0.38, sy + cs * 0.1); ctx.lineTo(sx - cs * 0.38, sy + cs * 0.42);
  ctx.moveTo(sx + cs * 0.38, sy + cs * 0.1); ctx.lineTo(sx + cs * 0.38, sy + cs * 0.42);
  ctx.stroke();
  // Heart.
  const hr = cs * 0.2 * (1 + Math.sin(game.time * 4) * 0.1);
  ctx.fillStyle = game.hasKey ? '#ff5a7a' : '#8a6a72';
  ctx.beginPath();
  ctx.moveTo(sx, sy + hr * 1.1);
  ctx.bezierCurveTo(sx - hr * 1.6, sy - hr * 0.2, sx - hr * 0.7, sy - hr * 1.3, sx, sy - hr * 0.45);
  ctx.bezierCurveTo(sx + hr * 0.7, sy - hr * 1.3, sx + hr * 1.6, sy - hr * 0.2, sx, sy + hr * 1.1);
  ctx.fill();
  if (!game.hasKey) {
    ctx.strokeStyle = 'rgba(200,200,210,0.9)';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(sx + i * cs * 0.2, sy - cs * 0.34);
      ctx.lineTo(sx + i * cs * 0.2, sy + cs * 0.42);
      ctx.stroke();
    }
  }
  text(ctx, 'EXIT', sx, sy - cs * 0.62, Math.max(12, cs * 0.34), GOLD, 'center', '900');
  // Brass key.
  if (!game.hasKey) {
    const kx = o.x + (game.keyCell.x + 0.5) * cs;
    const ky = o.y + (game.keyCell.y + 0.5) * cs + Math.sin(game.time * 3.4) * 2;
    const kGlow = ctx.createRadialGradient(kx, ky, 2, kx, ky, cs);
    kGlow.addColorStop(0, 'rgba(255,217,77,0.5)');
    kGlow.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = kGlow;
    ctx.fillRect(kx - cs, ky - cs, cs * 2, cs * 2);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = Math.max(3, cs * 0.09);
    ctx.beginPath(); ctx.arc(kx - cs * 0.14, ky, cs * 0.16, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(kx, ky); ctx.lineTo(kx + cs * 0.34, ky);
    ctx.moveTo(kx + cs * 0.24, ky); ctx.lineTo(kx + cs * 0.24, ky + cs * 0.16);
    ctx.moveTo(kx + cs * 0.34, ky); ctx.lineTo(kx + cs * 0.34, ky + cs * 0.2);
    ctx.stroke();
    text(ctx, 'KEY', kx, ky - cs * 0.55, Math.max(11, cs * 0.3), GOLD, 'center', '900');
  }
}

function drawKeeper(game, o) {
  const ctx = game.ctx;
  const cs = o.cs;
  const px = o.x + (game.keeper.x + 0.5) * cs;
  const py = o.y + (game.keeper.y + 0.5) * cs;
  if (game.keeper.invuln > 0 && Math.floor(game.time * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  const lanternShare = game.lantern / game.lanternMax;
  const glowR = cs * (2.2 + lanternShare * 1.6);
  const glow = ctx.createRadialGradient(px, py, 4, px, py, glowR);
  glow.addColorStop(0, 'rgba(255,184,77,0.42)');
  glow.addColorStop(1, 'rgba(255,184,77,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - glowR, py - glowR, glowR * 2, glowR * 2);
  const bob = Math.sin(game.time * 10) * cs * 0.03;
  // Cloak.
  ctx.fillStyle = '#7a3b2e';
  ctx.beginPath();
  ctx.moveTo(px, py - cs * 0.42 + bob);
  ctx.quadraticCurveTo(px + cs * 0.34, py - cs * 0.1, px + cs * 0.3, py + cs * 0.4);
  ctx.lineTo(px - cs * 0.3, py + cs * 0.4);
  ctx.quadraticCurveTo(px - cs * 0.34, py - cs * 0.1, px, py - cs * 0.42 + bob);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#a34a36';
  ctx.beginPath(); ctx.arc(px, py - cs * 0.22 + bob, cs * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(px, py - cs * 0.18 + bob, cs * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a1a12';
  const facing = game.keeper.dir || { dx: 1, dy: 0 };
  ctx.beginPath();
  ctx.arc(px + facing.dx * cs * 0.05 - cs * 0.05, py - cs * 0.2 + bob, cs * 0.028, 0, Math.PI * 2);
  ctx.arc(px + facing.dx * cs * 0.05 + cs * 0.05, py - cs * 0.2 + bob, cs * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand, swinging.
  const swing = Math.sin(game.time * 6) * cs * 0.05;
  const lx = px + cs * 0.34 + swing, ly = py + cs * 0.14;
  ctx.strokeStyle = '#5a4020';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px + cs * 0.18, py + cs * 0.05); ctx.lineTo(lx, ly - cs * 0.16); ctx.stroke();
  ctx.fillStyle = '#3a2c14';
  roundRect(ctx, lx - cs * 0.11, ly - cs * 0.16, cs * 0.22, cs * 0.3, 4); ctx.fill();
  ctx.fillStyle = lanternShare < 0.2 && Math.floor(game.time * 8) % 2 ? '#ff5a3c' : '#ffd94d';
  ctx.beginPath(); ctx.arc(lx, ly, cs * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawWisp(game, wisp, o) {
  if (wisp.eaten > 0) return;
  const ctx = game.ctx;
  const cs = o.cs;
  const px = o.x + (wisp.x + 0.5) * cs;
  const py = o.y + (wisp.y + 0.5) * cs + Math.sin(game.time * 5 + wisp.x) * cs * 0.05;
  const frightened = game.frightened > 0;
  const color = frightened ? '#3c6bff' : wisp.def.color;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, cs * 0.95);
  glow.addColorStop(0, color + 'aa');
  glow.addColorStop(1, color + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(px - cs, py - cs, cs * 2, cs * 2);
  // Flame body with a wavy skirt.
  const r = cs * 0.32;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(px, py - r * 1.25);
  ctx.quadraticCurveTo(px + r, py - r * 0.4, px + r * 0.92, py + r * 0.75);
  for (let i = 0; i < 4; i++) {
    const wx = px + r * 0.92 - (i + 0.5) * (r * 1.84 / 4);
    ctx.quadraticCurveTo(wx, py + r * (0.35 + ((i + Math.floor(game.time * 8)) % 2) * 0.3),
      px + r * 0.92 - (i + 1) * (r * 1.84 / 4), py + r * 0.75);
  }
  ctx.quadraticCurveTo(px - r, py - r * 0.4, px, py - r * 1.25);
  ctx.fill();
  // Eyes look toward travel; frightened wisps get a wavy mouth.
  const dir = wisp.dir || { dx: 0, dy: 0 };
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px - r * 0.34 + dir.dx * 3, py - r * 0.28 + dir.dy * 3, r * 0.24, 0, Math.PI * 2);
  ctx.arc(px + r * 0.34 + dir.dx * 3, py - r * 0.28 + dir.dy * 3, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1024';
  ctx.beginPath();
  ctx.arc(px - r * 0.34 + dir.dx * 5, py - r * 0.28 + dir.dy * 5, r * 0.11, 0, Math.PI * 2);
  ctx.arc(px + r * 0.34 + dir.dx * 5, py - r * 0.28 + dir.dy * 5, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
  if (frightened) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const mx = px - r * 0.45 + i * r * 0.225;
      const my = py + r * 0.3 + (i % 2 ? -r * 0.12 : r * 0.12);
      if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
    }
    ctx.stroke();
  }
  if (wisp.frozen > 0) {
    ctx.strokeStyle = '#a8ecff';
    ctx.lineWidth = 3;
    roundRect(ctx, px - r * 1.15, py - r * 1.35, r * 2.3, r * 2.3, 8);
    ctx.stroke();
    text(ctx, '❄', px, py - r * 1.55, 17, '#a8ecff', 'center', '900');
  }
  text(ctx, wisp.def.name.toUpperCase(), px, py + r * 1.55, Math.max(10, cs * 0.26), color, 'center', '900');
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function drawPanel(game) {
  const ctx = game.ctx;
  const x = 908, w = 344;
  roundRect(ctx, x, 92, w, 596, 16);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const def = game.def;
  const nightLabel = game.mode === 'campaign'
    ? 'NIGHT ' + (game.nightIndex + 1) + ' / 12'
    : game.mode === 'endless' ? 'ENDLESS · DEPTH ' + (game.endlessDepth + 1) : 'DAILY SEED';
  text(ctx, nightLabel, x + 20, 120, 15, EMBER, 'left', '900');
  text(ctx, def.name, x + 20, 148, 27, INK, 'left', '900');
  text(ctx, MAZE_TYPES[def.type].label + ' maze · ' + MAZE_TYPES[def.type].blurb,
    x + 20, 174, 15, DIM, 'left', '400');
  // Timed and counted, big.
  text(ctx, 'TIME', x + 20, 206, 14, DIM, 'left', '900');
  text(ctx, formatTime(game.elapsed), x + 20, 236, 40, INK, 'left', '900');
  text(ctx, 'SCORE', x + 180, 206, 14, DIM, 'left', '900');
  text(ctx, String(game.score), x + 180, 236, 40, GOLD, 'left', '900');
  text(ctx, '◆ Shards ' + game.shardsGot + ' / ' + game.shardsTotal, x + 20, 272, 19, EMBER);
  text(ctx, game.hasKey ? '⚿ Key held!' : '⚿ Key hidden',
    x + 196, 272, 18, game.hasKey ? '#9dff70' : DIM);
  // Lantern meter.
  text(ctx, 'LANTERN', x + 20, 302, 14, DIM, 'left', '900');
  text(ctx, Math.ceil(game.lantern) + 's', x + w - 20, 302, 17, EMBER, 'right', '900');
  roundRect(ctx, x + 20, 314, w - 40, 18, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  const share = Math.max(0, game.lantern / game.lanternMax);
  roundRect(ctx, x + 20, 314, Math.max(18, (w - 40) * share), 18, 9);
  ctx.fillStyle = share < 0.2 ? '#ff5a3c' : share < 0.45 ? EMBER : GOLD;
  ctx.fill();
  drawMinimap(game, x + 20, 348, w - 40, 150);
  // Wisp legend with live mode.
  const modeLabel = game.frightened > 0
    ? 'WISPS FLEEING ' + Math.ceil(game.frightened) + 's'
    : game.wispMode === 'chase' ? 'WISPS HUNTING' : 'WISPS SCATTERING';
  text(ctx, modeLabel, x + 20, 522, 15,
    game.frightened > 0 ? '#7db4ff' : game.wispMode === 'chase' ? '#ff8a70' : DIM, 'left', '900');
  text(ctx, '♥'.repeat(Math.max(0, game.lives)), x + w - 20, 522, 20, '#ff5a7a', 'right');
  game.wisps.forEach((wisp, i) => {
    const lx = x + 20 + (i % 2) * 162;
    const ly = 548 + Math.floor(i / 2) * 26;
    ctx.fillStyle = game.frightened > 0 ? '#3c6bff' : wisp.def.color;
    ctx.beginPath(); ctx.arc(lx + 8, ly, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, wisp.def.name + ' ' + wisp.def.rule, lx + 24, ly, 14, INK, 'left', '400');
  });
  text(ctx, game.hasKey ? 'Objective: reach the Heart Shrine EXIT'
    : 'Objective: find the KEY, then the EXIT', x + 20, 612, 16, GOLD);
  // D-pad + utility buttons (mouse play).
  const pad = [
    ['◀', () => game.pressDirection('W')],
    ['▲', () => game.pressDirection('N')],
    ['▼', () => game.pressDirection('S')],
    ['▶', () => game.pressDirection('E')],
    [game.paused ? '▶' : '❚❚', () => { game.paused = !game.paused; }],
    [game.audio.muted ? '✕♪' : '♪', () => game.audio.toggleMute()],
  ];
  pad.forEach(([label, action], i) => {
    button(game, x + 36 + i * 46, 632, 42, 42, label, action, false, 16);
  });
}

function drawMinimap(game, x, y, w, h) {
  const ctx = game.ctx;
  const maze = game.maze;
  text(ctx, 'MAP FILLS AS YOU GO', x, y - 8, 14, DIM, 'left', '900');
  text(ctx, Math.round(game.exploredShare() * 100) + '% explored',
    x + w, y - 8, 16, EMBER, 'right', '900');
  roundRect(ctx, x, y + 4, w, h - 4, 10);
  ctx.fillStyle = 'rgba(8,18,16,0.9)';
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.stroke();
  const cs = Math.min((w - 16) / maze.w, (h - 20) / maze.h);
  const ox = x + (w - cs * maze.w) / 2;
  const oy = y + 8 + (h - 20 - cs * maze.h) / 2;
  const inked = game.hasRelic('map-ink');
  for (let cy = 0; cy < maze.h; cy++) for (let cx = 0; cx < maze.w; cx++) {
    const seen = game.visited.has(cellIndex(maze, cx, cy));
    if (seen) {
      ctx.fillStyle = '#8a5a1d';
      ctx.fillRect(ox + cx * cs, oy + cy * cs, cs - 0.5, cs - 0.5);
    } else if (inked) {
      ctx.fillStyle = 'rgba(120,160,130,0.18)';
      ctx.fillRect(ox + cx * cs, oy + cy * cs, cs - 0.5, cs - 0.5);
    }
  }
  // Walls of explored cells, so the filled map reads as a real map.
  ctx.strokeStyle = 'rgba(244,234,210,0.75)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let cy = 0; cy < maze.h; cy++) for (let cx = 0; cx < maze.w; cx++) {
    if (!game.visited.has(cellIndex(maze, cx, cy)) && !inked) continue;
    const mask = maze.open[cellIndex(maze, cx, cy)];
    const left = ox + cx * cs, top = oy + cy * cs;
    if (!(mask & 1)) { ctx.moveTo(left, top); ctx.lineTo(left + cs, top); }
    if (!(mask & 8)) { ctx.moveTo(left, top); ctx.lineTo(left, top + cs); }
  }
  ctx.stroke();
  const dot = (cell, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cell.x + 0.5) * cs, oy + (cell.y + 0.5) * cs, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(game.shrine, GOLD, 4.5);
  if (!game.hasKey) dot(game.keyCell, '#ffd94d', 3.5);
  for (const wisp of game.wisps) if (wisp.eaten <= 0) dot(wisp, wisp.def.color, 3);
  dot(game.keeper, '#ffffff', 4.5);
  ctx.strokeStyle = EMBER;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (game.keeper.x + 0.5) * cs, oy + (game.keeper.y + 0.5) * cs, 7, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBanner(game) {
  if (!game.banner || game.time > game.bannerUntil) return;
  const ctx = game.ctx;
  const label = game.banner;
  ctx.font = '900 26px Georgia, serif';
  const w = ctx.measureText(label).width + 56;
  roundRect(ctx, 28 + (856 - w) / 2, 104, w, 46, 23);
  ctx.fillStyle = 'rgba(10,22,20,0.88)';
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.stroke();
  text(ctx, label, 28 + 856 / 2, 128, 26, GOLD, 'center', '900');
}

function drawPlay(game) {
  drawHeader(game, 'the hedge maze that rearranges itself — find the key, light the Heart Shrine');
  drawMaze(game);
  drawPanel(game);
  drawBanner(game);
  const ctx = game.ctx;
  text(ctx, 'WASD / arrows move · buffered turns · R restart · P pause · M mute · click corridors or D-pad',
    28, 706, 15, DIM, 'left', '400');
  if (game.paused) {
    ctx.fillStyle = 'rgba(6,14,18,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'PAUSED', VIEW_W / 2, 320, 64, GOLD, 'center', '900');
    text(ctx, 'P to resume · the hedge waits, for once', VIEW_W / 2, 372, 20, INK, 'center', '400');
  }
}

function drawTitle(game) {
  const ctx = game.ctx;
  text(ctx, 'EMBERHOLLOW', VIEW_W / 2, 128, 92, GOLD, 'center', '900');
  text(ctx, 'the hedge maze that rearranges itself', VIEW_W / 2, 186, 30, INK, 'center', '400');
  text(ctx, '12 nights · 4 maze types · 4 hunting wisps · 8 lantern relics · 3 modes + daily seed',
    VIEW_W / 2, 228, 21, EMBER, 'center');
  text(ctx, 'Gather ember shards, steal the brass key, dodge Ember, Lure, Mirror and Wander —',
    VIEW_W / 2, 272, 20, DIM, 'center', '400');
  text(ctx, 'each hunts a different way — and reach the Heart Shrine before your lantern dies.',
    VIEW_W / 2, 300, 20, DIM, 'center', '400');
  // Wisp roster.
  WISPS.forEach((wisp, i) => {
    const x = 300 + i * 178;
    ctx.fillStyle = wisp.color;
    ctx.beginPath(); ctx.arc(x, 356, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x - 8, 350, 6, 0, Math.PI * 2);
    ctx.arc(x + 8, 350, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, wisp.name, x, 396, 21, INK, 'center', '900');
    text(ctx, wisp.rule, x, 420, 16, DIM, 'center', '400');
  });
  button(game, 440, 462, 400, 58, '▶  CAMPAIGN — 12 NIGHTS', () => game.startRun('campaign', 0), true, 22);
  button(game, 290, 536, 220, 50, 'ENDLESS', () => game.startRun('endless'), false, 19);
  button(game, 530, 536, 220, 50, 'DAILY SEED', () => game.startRun('daily'), false, 19);
  button(game, 770, 536, 220, 50, 'LEVEL SELECT', () => { game.screen = 'levels'; }, false, 19);
  text(ctx, 'WASD / arrows · buffered turns, corner-cutting · R restart · P pause · M mute',
    VIEW_W / 2, 630, 17, DIM, 'center', '400');
  text(ctx, 'Best score ' + game.best.score + ' · deepest endless ' + game.best.endless +
    ' · relics held ' + game.relicsOwned.size + ' / 8',
    VIEW_W / 2, 660, 17, EMBER, 'center');
}

function drawLevels(game) {
  const ctx = game.ctx;
  drawHeader(game, 'choose a night — cards fill with stars as the hedge is beaten');
  const totalStars = Object.values(game.stars).reduce((a, b) => a + b, 0);
  text(ctx, '★ ' + totalStars + ' / 36 stars · relics ' + game.relicsOwned.size + ' / 8 · best ' + game.best.score,
    VIEW_W - 28, 64, 17, GOLD, 'right');
  NIGHTS.forEach((night, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 28 + col * 312, y = 96 + row * 138, w = 296, h = 124;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = i % 2 ? 'rgba(20,44,40,0.95)' : 'rgba(26,50,38,0.95)';
    ctx.fill();
    ctx.strokeStyle = PANEL_LINE;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, 'NIGHT ' + (i + 1), x + 18, y + 24, 14, EMBER, 'left', '900');
    const stars = game.stars[String(i)] || 0;
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), x + w - 18, y + 24, 18, GOLD, 'right');
    text(ctx, night.name, x + 18, y + 54, 23, INK, 'left', '900');
    text(ctx, MAZE_TYPES[night.type].label + ' · ' + night.w + '×' + night.h +
      ' · ' + night.wisps + (night.wisps === 1 ? ' wisp' : ' wisps') +
      (night.shiftEvery ? ' · shifts ' + night.shiftEvery + 's' : ''),
      x + 18, y + 82, 16, DIM, 'left', '400');
    text(ctx, night.lesson, x + 18, y + 106, 13.5, DIM, 'left', '400');
    game.buttons.push({ x, y, w, h, action: () => game.startRun('campaign', i) });
  });
  const modeLabels = ['CAMPAIGN · 12 nights', 'ENDLESS · grows forever', 'DAILY SEED · today'];
  MODES.forEach((mode, i) => {
    button(game, 28 + i * 312, 522, 296, 54, modeLabels[i],
      () => game.startRun(mode.id, 0), i === 0, 17);
  });
  // Relic shelf.
  text(ctx, 'LANTERN RELICS', 28, 612, 15, EMBER, 'left', '900');
  RELICS.forEach((relic, i) => {
    const x = 28 + i * 154;
    const owned = game.relicsOwned.has(relic.id);
    roundRect(ctx, x, 630, 144, 62, 10);
    ctx.fillStyle = owned ? 'rgba(90,64,20,0.95)' : 'rgba(18,36,34,0.8)';
    ctx.fill();
    ctx.strokeStyle = owned ? GOLD : 'rgba(255,255,255,0.14)';
    ctx.stroke();
    text(ctx, owned ? '✦' : '·', x + 72, 648, 18, owned ? GOLD : DIM, 'center', '900');
    const words = relic.name.split(' ');
    text(ctx, words[0], x + 72, 668, 14, owned ? INK : DIM, 'center');
    text(ctx, words.slice(1).join(' ') || '', x + 72, 684, 14, owned ? INK : DIM, 'center');
  });
  button(game, 1096, 522, 156, 54, '◀ TITLE', () => { game.screen = 'title'; }, false, 17);
}

function overlayCard(game, title, lines, accent = GOLD) {
  const ctx = game.ctx;
  ctx.fillStyle = 'rgba(6,14,18,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  roundRect(ctx, 340, 150, 600, 420, 20);
  ctx.fillStyle = 'rgba(13,30,32,0.97)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, title, VIEW_W / 2, 208, 44, accent, 'center', '900');
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, 262 + i * 34, 21, INK, 'center', i === 0 ? '700' : '400');
  });
}

function drawClear(game) {
  drawPlay(game);
  const c = game.lastClear;
  overlayCard(game, 'NIGHT CLEARED', [
    c.night + '  ' + '★'.repeat(c.stars) + '☆'.repeat(3 - c.stars),
    'Time ' + formatTime(c.elapsed) + ' · explored ' + Math.round(c.explored * 100) + '% of the map',
    'Shards ' + Math.round(c.shardShare * 100) + '% · lantern bonus +' + c.timeBonus,
    'Score ' + c.score,
  ]);
  button(game, 490, 462, 300, 56, 'NEXT NIGHT ▶', () => game.advanceAfterClear(), true, 20);
}

function drawRelic(game) {
  drawPlay(game);
  const ctx = game.ctx;
  overlayCard(game, 'CHOOSE A RELIC', [
    game.lastClear.night + ' cleared  ' + '★'.repeat(game.lastClear.stars) + '☆'.repeat(3 - game.lastClear.stars) +
    ' · score ' + game.lastClear.score,
    'The hedge pays its keeper. One relic, kept for every run after.',
  ]);
  game.relicChoices.forEach((relic, i) => {
    const x = 380 + i * 180, y = 356, w = 164, h = 150;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = 'rgba(90,64,20,0.95)';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '✦', x + w / 2, y + 34, 30, GOLD, 'center', '900');
    const words = relic.name.split(' ');
    text(ctx, words[0], x + w / 2, y + 70, 19, INK, 'center', '900');
    text(ctx, words.slice(1).join(' '), x + w / 2, y + 94, 19, INK, 'center', '900');
    // Wrap the blurb by hand into short lines.
    const blurbWords = relic.blurb.split(' ');
    let line = '', ly = y + 120;
    for (const word of blurbWords) {
      if ((line + ' ' + word).length > 19) {
        text(ctx, line, x + w / 2, ly, 13.5, DIM, 'center', '400');
        ly += 17; line = word;
      } else line = line ? line + ' ' + word : word;
    }
    if (line) text(ctx, line, x + w / 2, ly, 13.5, DIM, 'center', '400');
    game.buttons.push({ x, y, w, h, action: () => game.chooseRelic(relic) });
  });
}

function drawOver(game) {
  drawPlay(game);
  overlayCard(game, 'THE HEDGE WINS', [
    game.gameOverReason || 'The lantern died.',
    'Score ' + game.score + ' · best ' + Math.max(game.best.score, game.score),
    'Explored ' + Math.round(game.exploredShare() * 100) + '% · shards ' +
      game.shardsGot + ' / ' + game.shardsTotal,
    'A wrong turn costs. Learn the wisps, cut the corners.',
  ], '#ff8a70');
  button(game, 400, 462, 220, 56, 'TRY AGAIN', () => game.startRun(game.mode, game.nightIndex), true, 19);
  button(game, 660, 462, 220, 56, 'LEVELS', () => { game.screen = 'levels'; }, false, 19);
}

function drawVictory(game) {
  drawPlay(game);
  const totalStars = Object.values(game.stars).reduce((a, b) => a + b, 0);
  overlayCard(game, 'HEART LIT ✦', [
    'The Heart Shrine burns again. The hedge sleeps.',
    'Final score ' + game.score + ' · stars ★ ' + totalStars + ' / 36',
    'Relics held ' + game.relicsOwned.size + ' / 8 · lives left ' + game.lives,
    'Try Endless, or today\'s Daily Seed against the clock.',
  ]);
  button(game, 400, 462, 220, 56, 'ENDLESS ▶', () => game.startRun('endless'), true, 19);
  button(game, 660, 462, 220, 56, 'LEVELS', () => { game.screen = 'levels'; }, false, 19);
}

export function drawGame(game) {
  game.buttons = [];
  drawBackdrop(game);
  switch (game.screen) {
    case 'title': drawTitle(game); break;
    case 'levels': drawLevels(game); break;
    case 'play': drawPlay(game); break;
    case 'clear': drawClear(game); break;
    case 'relic': drawRelic(game); break;
    case 'over': drawOver(game); break;
    case 'victory': drawVictory(game); break;
    default: drawTitle(game);
  }
}
