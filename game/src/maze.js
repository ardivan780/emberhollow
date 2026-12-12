// Maze generation for EMBERHOLLOW: four generators with four textures.
// Classic = recursive backtracker (long winding corridors, few dead ends).
// Bramble = randomized Prim (short branchy thickets, many dead ends).
// Braid   = Kruskal, then extra walls knocked down so loops give escape
//           routes while something hunts you.
// Shifting = Wilson loop-erased random walk (a fair, unbiased maze) whose
//           hedges then rearrange themselves on a timer, every shift
//           re-validated by BFS so the key and shrine stay reachable.
//
// A maze is { w, h, open: Uint8Array } where open[i] is a bitmask of the
// passages leaving cell i: 1=N, 2=E, 4=S, 8=W.

export const DIRS = [
  { name: 'N', dx: 0, dy: -1, bit: 1, opposite: 4 },
  { name: 'E', dx: 1, dy: 0, bit: 2, opposite: 8 },
  { name: 'S', dx: 0, dy: 1, bit: 4, opposite: 1 },
  { name: 'W', dx: -1, dy: 0, bit: 8, opposite: 2 },
];

export function cellIndex(maze, x, y) { return y * maze.w + x; }
export function cellX(maze, i) { return i % maze.w; }
export function cellY(maze, i) { return Math.floor(i / maze.w); }
export function inside(maze, x, y) { return x >= 0 && y >= 0 && x < maze.w && y < maze.h; }

function blankMaze(w, h) { return { w, h, open: new Uint8Array(w * h) }; }

export function carvePassage(maze, x, y, dir) {
  const nx = x + dir.dx, ny = y + dir.dy;
  if (!inside(maze, nx, ny)) return false;
  maze.open[cellIndex(maze, x, y)] |= dir.bit;
  maze.open[cellIndex(maze, nx, ny)] |= dir.opposite;
  return true;
}

export function sealPassage(maze, x, y, dir) {
  const nx = x + dir.dx, ny = y + dir.dy;
  if (!inside(maze, nx, ny)) return false;
  maze.open[cellIndex(maze, x, y)] &= ~dir.bit;
  maze.open[cellIndex(maze, nx, ny)] &= ~dir.opposite;
  return true;
}

export function neighboursOf(maze, x, y) {
  const mask = maze.open[cellIndex(maze, x, y)];
  const out = [];
  for (const dir of DIRS) {
    if (mask & dir.bit) out.push({ x: x + dir.dx, y: y + dir.dy, dir });
  }
  return out;
}

export function canGo(maze, x, y, dir) {
  return (maze.open[cellIndex(maze, x, y)] & dir.bit) !== 0;
}

// --- the four generators -------------------------------------------------

function generateBacktracker(w, h, rng) {
  const maze = blankMaze(w, h);
  const seen = new Uint8Array(w * h);
  const stack = [{ x: 0, y: h - 1 }];
  seen[cellIndex(maze, 0, h - 1)] = 1;
  while (stack.length) {
    const top = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = top.x + d.dx, ny = top.y + d.dy;
      return inside(maze, nx, ny) && !seen[cellIndex(maze, nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = rng.pick(options);
    carvePassage(maze, top.x, top.y, dir);
    const next = { x: top.x + dir.dx, y: top.y + dir.dy };
    seen[cellIndex(maze, next.x, next.y)] = 1;
    stack.push(next);
  }
  return maze;
}

function generatePrim(w, h, rng) {
  const maze = blankMaze(w, h);
  const inTree = new Uint8Array(w * h);
  const frontier = [];
  const start = { x: Math.floor(w / 2), y: Math.floor(h / 2) };
  inTree[cellIndex(maze, start.x, start.y)] = 1;
  const addFrontier = (x, y) => {
    for (const dir of DIRS) {
      const nx = x + dir.dx, ny = y + dir.dy;
      if (inside(maze, nx, ny) && !inTree[cellIndex(maze, nx, ny)]) {
        frontier.push({ x: nx, y: ny, fromX: x, fromY: y, dir });
      }
    }
  };
  addFrontier(start.x, start.y);
  while (frontier.length) {
    const pickAt = rng.int(frontier.length);
    const edge = frontier[pickAt];
    frontier.splice(pickAt, 1);
    if (inTree[cellIndex(maze, edge.x, edge.y)]) continue;
    carvePassage(maze, edge.fromX, edge.fromY, edge.dir);
    inTree[cellIndex(maze, edge.x, edge.y)] = 1;
    addFrontier(edge.x, edge.y);
  }
  return maze;
}

function generateKruskal(w, h, rng) {
  const maze = blankMaze(w, h);
  const parent = Array.from({ length: w * h }, (_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const edges = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x + 1 < w) edges.push({ x, y, dir: DIRS[1] });
    if (y + 1 < h) edges.push({ x, y, dir: DIRS[2] });
  }
  for (const edge of rng.shuffle(edges)) {
    const a = cellIndex(maze, edge.x, edge.y);
    const b = cellIndex(maze, edge.x + edge.dir.dx, edge.y + edge.dir.dy);
    if (find(a) !== find(b)) {
      parent[find(a)] = find(b);
      carvePassage(maze, edge.x, edge.y, edge.dir);
    }
  }
  return maze;
}

function generateWilson(w, h, rng) {
  const maze = blankMaze(w, h);
  const inTree = new Uint8Array(w * h);
  inTree[cellIndex(maze, w - 1, 0)] = 1;
  const walkDir = new Int8Array(w * h).fill(-1);
  for (let sy = 0; sy < h; sy++) for (let sx = 0; sx < w; sx++) {
    if (inTree[cellIndex(maze, sx, sy)]) continue;
    let x = sx, y = sy;
    while (!inTree[cellIndex(maze, x, y)]) {
      const options = DIRS.map((d, i) => i).filter((i) =>
        inside(maze, x + DIRS[i].dx, y + DIRS[i].dy));
      const chosen = rng.pick(options);
      walkDir[cellIndex(maze, x, y)] = chosen;
      x += DIRS[chosen].dx; y += DIRS[chosen].dy;
    }
    x = sx; y = sy;
    while (!inTree[cellIndex(maze, x, y)]) {
      const dir = DIRS[walkDir[cellIndex(maze, x, y)]];
      carvePassage(maze, x, y, dir);
      inTree[cellIndex(maze, x, y)] = 1;
      x += dir.dx; y += dir.dy;
    }
  }
  return maze;
}

// Braid: knock down a share of dead-end walls so the maze gains loops.
export function braidMaze(maze, rng, share) {
  let knocked = 0;
  for (let y = 0; y < maze.h; y++) for (let x = 0; x < maze.w; x++) {
    const mask = maze.open[cellIndex(maze, x, y)];
    const degree = DIRS.filter((d) => mask & d.bit).length;
    if (degree !== 1 || rng.float() > share) continue;
    const closed = DIRS.filter((d) => !(mask & d.bit) &&
      inside(maze, x + d.dx, y + d.dy));
    if (closed.length && carvePassage(maze, x, y, rng.pick(closed))) knocked++;
  }
  return knocked;
}

export const MAZE_TYPES = {
  classic: { label: 'Classic', blurb: 'long winding corridors', make: generateBacktracker },
  bramble: { label: 'Bramble', blurb: 'short branchy thickets', make: generatePrim },
  braid: { label: 'Braid', blurb: 'loops and escape routes', make: generateKruskal },
  shifting: { label: 'Shifting', blurb: 'the hedge rearranges itself', make: generateWilson },
};

export function generateMaze(typeKey, w, h, rng) {
  const maze = MAZE_TYPES[typeKey].make(w, h, rng);
  if (typeKey === 'braid') braidMaze(maze, rng, 0.55);
  if (typeKey === 'shifting') braidMaze(maze, rng, 0.18);
  return maze;
}

// --- analysis: BFS distances, paths, quality metrics ---------------------

export function bfsDistances(maze, sx, sy) {
  const dist = new Int32Array(maze.w * maze.h).fill(-1);
  const queue = [cellIndex(maze, sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    const x = cellX(maze, i), y = cellY(maze, i);
    for (const n of neighboursOf(maze, x, y)) {
      const ni = cellIndex(maze, n.x, n.y);
      if (dist[ni] < 0) { dist[ni] = dist[i] + 1; queue.push(ni); }
    }
  }
  return dist;
}

export function bfsPath(maze, sx, sy, tx, ty) {
  const prev = new Int32Array(maze.w * maze.h).fill(-2);
  const start = cellIndex(maze, sx, sy), goal = cellIndex(maze, tx, ty);
  prev[start] = -1;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    if (i === goal) break;
    const x = cellX(maze, i), y = cellY(maze, i);
    for (const n of neighboursOf(maze, x, y)) {
      const ni = cellIndex(maze, n.x, n.y);
      if (prev[ni] === -2) { prev[ni] = i; queue.push(ni); }
    }
  }
  if (prev[goal] === -2) return null;
  const path = [];
  for (let i = goal; i !== -1; i = prev[i]) path.push({ x: cellX(maze, i), y: cellY(maze, i) });
  return path.reverse();
}

export function mazeMetrics(maze, start, goal) {
  let deadEnds = 0, junctions = 0, passages = 0;
  for (let i = 0; i < maze.w * maze.h; i++) {
    const degree = DIRS.filter((d) => maze.open[i] & d.bit).length;
    if (degree === 1) deadEnds++;
    if (degree >= 3) junctions++;
    passages += degree;
  }
  const dist = bfsDistances(maze, start.x, start.y);
  const cells = maze.w * maze.h;
  return {
    cells,
    deadEndShare: deadEnds / cells,
    junctionShare: junctions / cells,
    solutionCells: dist[cellIndex(maze, goal.x, goal.y)],
    reachable: dist.filter((d) => d >= 0).length,
    loops: passages / 2 - (cells - 1),
  };
}

// One hedge shift: open a closed wall and seal an open passage elsewhere,
// accepted only when BFS still reaches every protected cell (key, shrine,
// keeper). Returns the change for animation, or null when no safe shift
// was found in the tries allowed.
export function shiftHedge(maze, rng, protectedCells, keeperCell) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const x = rng.int(maze.w), y = rng.int(maze.h);
    const closed = DIRS.filter((d) => !canGo(maze, x, y, d) &&
      inside(maze, x + d.dx, y + d.dy));
    if (!closed.length) continue;
    const openDir = rng.pick(closed);
    const ax = rng.int(maze.w), ay = rng.int(maze.h);
    const openOnes = DIRS.filter((d) => canGo(maze, ax, ay, d));
    if (!openOnes.length) continue;
    const sealDir = rng.pick(openOnes);
    const touchesKeeper = (cx, cy, d) =>
      (cx === keeperCell.x && cy === keeperCell.y) ||
      (cx + d.dx === keeperCell.x && cy + d.dy === keeperCell.y);
    if (touchesKeeper(ax, ay, sealDir)) continue;
    carvePassage(maze, x, y, openDir);
    sealPassage(maze, ax, ay, sealDir);
    const dist = bfsDistances(maze, keeperCell.x, keeperCell.y);
    const safe = protectedCells.every((c) => dist[cellIndex(maze, c.x, c.y)] >= 0) &&
      dist.every((d) => d >= 0);
    if (safe) {
      return {
        opened: { x, y, dir: openDir },
        sealed: { x: ax, y: ay, dir: sealDir },
      };
    }
    sealPassage(maze, x, y, openDir);
    carvePassage(maze, ax, ay, sealDir);
  }
  return null;
}
