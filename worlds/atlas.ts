// Coordinates are in metres. Each sector ends at the start of the next.
export const ROOT = 14,
  RISE = 26,
  PER_REGION = 12,
  HEIGHT = ROOT + RISE * PER_REGION * 10;
export const CAMPAIGN_SEED = 26527;
// A sector copied into Studio (zone 0) has an extra starting pad at tag 1.
// The detours keep their own numbering in both versions of the route.
export const streetTag = (zone: number, roof: number) => roof + (zone === 0 ? 1 : 0);
export const anchor = (index: number) => ({ x: 2.7, y: ROOT + index * RISE, z: 7.33 });
export const layer = (height: number) => Math.floor((height - ROOT) / RISE);
export const band = (height: number) => Math.max(0, Math.min(9, Math.floor(layer(height) / PER_REGION)));
export const regions = [
  [
    'Ground District',
    'Signal Yard',
    'The last working post office is standing on its roof. An undelivered letter bears your address, three kilometres overhead.',
    'Vault the freight crates and follow the lime arrows.',
  ],
  [
    'Construction Spine',
    'The Long Shift',
    'The welders drew a line across a crane every morning. Hundreds of lines, all labelled Tuesday.',
    'Work the scaffolds. Leave a moving hook at the top of its arc.',
  ],
  [
    'Hanging City',
    'Room 409',
    'A thousand apartments, still lit. Under every door, the same envelope with the same blue seal.',
    'Use the deep facades for wall runs and emergency catches.',
  ],
  [
    'Mechanical Expanse',
    'The Bell Works',
    'The machines once rang a bell to mark each departure. The last note is still travelling up the shaft.',
    'Read the yellow edges. Look for the pause between piston strokes.',
  ],
  [
    'Green Overgrowth',
    'The Seed Exchange',
    'In the glasshouse a gardener filed seeds by the height they could reach without soil. One drawer is empty.',
    'Jump into a stream of pollen above a pink archive to ride the updraft.',
  ],
  [
    'Transit Graveyard',
    'Last Service',
    'The destination boards all show the same stop. Nobody punched a ticket for the return trip.',
    'Land near the middle of a carriage. Its velocity carries into your next leap.',
  ],
  [
    'Storm Belt',
    'The Quiet Eye',
    'Lightning reveals writing inside the clouds. Someone has been sending directions back down.',
    'Lean into the crosswind. Watch the drift of the rain.',
  ],
  [
    'Observatory',
    'Long Exposure',
    'The telescope points down. On a plate of blue glass, the city is rising to meet you.',
    'Match the turning dishes and use the cables to cut a corner.',
  ],
  [
    'Impossible Gardens',
    'Inverted Spring',
    'The missing seed has taken root in the sky. The streets grew up around its roots.',
    'Find the amber switches. The central bridge rises when you touch one.',
  ],
  [
    'Final Horizon',
    'Return Address',
    'The letter is a map drawn by a child. Follow the last fold across the light and send it home.',
    'Carry Flow across the last gaps. The gold beacon marks the summit.',
  ],
].map(([name, place, story, hint], index) => ({
  name,
  place,
  story,
  hint,
  index,
  start: index === 0 ? 0 : ROOT + index * PER_REGION * RISE,
}));
export function dailySeed(date = new Date()) {
  const stamp = date.toISOString().slice(0, 10);
  return Number(stamp.replaceAll('-', ''));
}
export function nameOf(seed: number, index: number) {
  const a = [
    'Copper',
    'Salt',
    'Amber',
    'North',
    'Sunday',
    'Kite',
    'Cinder',
    'Half-light',
    'Signal',
    'Red',
    'South',
    'Twin',
  ];
  const b = [
    'Station',
    'Loop',
    'Cut',
    'Pass',
    'Rise',
    'Line',
    'Exchange',
    'Row',
    'Drift',
    'Arc',
    'Square',
    'Turn',
  ];
  return (
    a[(index * 5 + seed) % 12] + ' ' + b[(Math.floor(index / 12) * 7 + seed * 3 + Math.floor(index / 7)) % 12]
  );
}

export function jetstream(region: number, time: number, weather = 0) {
  const force = (region === 6 ? 1 : 0) + weather;
  if (!force) return { wind_x: 0, wind_z: 0 };
  return {
    wind_x: force * (2.24 * Math.sin(time * 0.53) + 1.27),
    wind_z: force * 1.22 * Math.sin(time * 0.37),
  };
}
