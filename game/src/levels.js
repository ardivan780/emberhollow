// The twelve nights of EMBERHOLLOW, the four wisps, the eight relics.
// Difficulty is a sawtooth: three nights teach, three combine, three twist,
// three demand mastery, with breather nights after each spike so a keeper
// who just survived feels the relief before the hedge tightens again.

export const NIGHTS = [
  { name: 'First Light', type: 'classic', w: 13, h: 9, wisps: 1, lantern: 95, shiftEvery: 0,
    lesson: 'Learn the corridors. One wisp, one key, one shrine.' },
  { name: 'Bramble School', type: 'bramble', w: 15, h: 10, wisps: 2, lantern: 100, shiftEvery: 0,
    lesson: 'Branchy thickets. Lure cuts across your path.' },
  { name: 'The Long Corridor', type: 'classic', w: 17, h: 11, wisps: 2, lantern: 105, shiftEvery: 0,
    lesson: 'A winding classic. Dead ends are decisions now.' },
  { name: 'Loose Loops', type: 'braid', w: 17, h: 11, wisps: 3, lantern: 110, shiftEvery: 0,
    lesson: 'Breather: loops everywhere. Mirror flanks you.' },
  { name: 'Ember Market', type: 'bramble', w: 19, h: 12, wisps: 3, lantern: 110, shiftEvery: 0,
    lesson: 'Shards in every thicket. Greed burns light.' },
  { name: 'The Hedge Moves', type: 'shifting', w: 19, h: 12, wisps: 3, lantern: 115, shiftEvery: 14,
    lesson: 'The maze rearranges itself. Watch the map fill.' },
  { name: 'Wander\'s Corner', type: 'braid', w: 21, h: 13, wisps: 4, lantern: 120, shiftEvery: 0,
    lesson: 'All four wisps. Wander is shy, until it is not.' },
  { name: 'Oil and Frost', type: 'classic', w: 21, h: 13, wisps: 4, lantern: 115, shiftEvery: 0,
    lesson: 'Tight light. Power-ups are route choices, not gifts.' },
  { name: 'Second Rearrangement', type: 'shifting', w: 23, h: 14, wisps: 4, lantern: 125, shiftEvery: 11,
    lesson: 'Shifts come faster. Your breadcrumb trail is truth.' },
  { name: 'The Quiet Garden', type: 'braid', w: 23, h: 14, wisps: 4, lantern: 140, shiftEvery: 0,
    lesson: 'Breather before the heart. Bank shards, breathe.' },
  { name: 'Thicket of Teeth', type: 'bramble', w: 25, h: 15, wisps: 4, lantern: 130, shiftEvery: 0,
    lesson: 'The densest bramble. Every junction is a wager.' },
  { name: 'Heart of the Hollow', type: 'shifting', w: 27, h: 16, wisps: 4, lantern: 150, shiftEvery: 9,
    lesson: 'The hedge itself hunts. Light the Heart Shrine.' },
];

// Four hunters, four rules, readable from the legend and from behaviour.
// Ember chases your tile. Lure aims ahead of your facing. Mirror reflects
// Ember through you to flank. Wander charges from afar and flees up close.
export const WISPS = [
  { id: 'ember', name: 'Ember', rule: 'chases you', color: '#ff5a3c', scatter: { x: 1, y: 0 } },
  { id: 'lure', name: 'Lure', rule: 'cuts you off', color: '#ff9ecb', scatter: { x: 0, y: 0 } },
  { id: 'mirror', name: 'Mirror', rule: 'flanks you', color: '#59d7ff', scatter: { x: 1, y: 1 } },
  { id: 'wander', name: 'Wander', rule: 'shy, then bold', color: '#ffb84d', scatter: { x: 0, y: 1 } },
];

export const POWER_UPS = {
  flare: { name: 'Flare', color: '#ffd94d', blurb: 'wisps flee, hunt them' },
  frost: { name: 'Frost', color: '#a8ecff', blurb: 'wisps freeze 4s' },
  oil: { name: 'Lantern Oil', color: '#9dff70', blurb: '+18s of light' },
};

export const RELICS = [
  { id: 'brass-wick', name: 'Brass Wick', blurb: 'Lantern burns 20% longer every night.' },
  { id: 'fox-charm', name: 'Fox Charm', blurb: 'Wisps hunt 10% slower.' },
  { id: 'ember-magnet', name: 'Ember Magnet', blurb: 'Shards within reach drift to you.' },
  { id: 'swift-boots', name: 'Swift Boots', blurb: 'You move 8% faster, corners included.' },
  { id: 'second-heart', name: 'Second Heart', blurb: 'One extra life, every run.' },
  { id: 'flare-heart', name: 'Flare Heart', blurb: 'Flare frightens wisps 2s longer.' },
  { id: 'map-ink', name: 'Map Ink', blurb: 'The map sketches walls before you walk them.' },
  { id: 'oil-flask', name: 'Oil Flask', blurb: 'Lantern Oil refills half again as much.' },
];

export const MODES = [
  { id: 'campaign', name: 'Campaign', blurb: '12 nights to the Heart Shrine' },
  { id: 'endless', name: 'Endless', blurb: 'the hedge grows forever' },
  { id: 'daily', name: 'Daily Seed', blurb: 'one maze for everyone today' },
];

export function endlessNight(depth) {
  const types = ['classic', 'bramble', 'braid', 'shifting'];
  const type = types[depth % types.length];
  return {
    name: 'Endless Depth ' + (depth + 1),
    type,
    w: Math.min(13 + depth * 2, 29),
    h: Math.min(9 + depth, 17),
    wisps: Math.min(1 + depth, 4),
    lantern: 100 + depth * 8,
    shiftEvery: type === 'shifting' ? Math.max(14 - depth, 8) : 0,
    lesson: 'Depth ' + (depth + 1) + '. The hedge only grows.',
  };
}

export function dailyNight() {
  return {
    name: 'Daily Seed Maze', type: 'shifting', w: 21, h: 13, wisps: 4,
    lantern: 130, shiftEvery: 12,
    lesson: 'Same maze for every keeper today. Beat the clock.',
  };
}
