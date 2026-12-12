// Seeded randomness for EMBERHOLLOW. Every layout, placement and wisp
// decision draws from these streams, so a seed always rebuilds the same
// night: the daily maze is identical for every keeper, and the screenshot
// scenes (?shot=...&seed=1) render the same frame on every machine.
// No Math.random and no wall clock anywhere in game logic.

export function xmur3Hash(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function nextHash() {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextFloat() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One named stream per system (maze, loot, wisps) so tuning one system
// never reshuffles the others.
export function rngStream(seedText, streamName) {
  const seed = xmur3Hash(seedText + '::' + streamName)();
  const next = mulberry32(seed);
  return {
    float: () => next(),
    int: (n) => Math.floor(next() * n),
    range: (lo, hi) => lo + next() * (hi - lo),
    pick: (list) => list[Math.floor(next() * list.length)],
    shuffle: (list) => {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
      }
      return copy;
    },
  };
}

export function seedForNight(baseSeed, nightIndex) {
  return xmur3Hash(String(baseSeed) + ':night:' + nightIndex)();
}
