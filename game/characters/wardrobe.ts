import type { Outfit } from '../../engine/animation/rig.ts';
import type { Profile, Wardrobe } from '../progression/profile.ts';

export const cast = [
  [
    'Iri',
    'Post runner',
    'Learned the roof route by delivering breakfast before the streets lifted.',
    '#f2a977',
    '#222134',
    0,
    0,
    0,
    0,
  ],
  [
    'Sol',
    'Rigger',
    'Carries a pocket spirit level. Calls everything a little crooked.',
    '#86513c',
    '#231b24',
    3,
    1,
    3,
    1,
  ],
  [
    'Nima',
    'Roof gardener',
    'Collects letters that smell of distant places.',
    '#d08768',
    '#34242a',
    5,
    0,
    7,
    3,
  ],
  [
    'Pax',
    'Sign painter',
    'Left a tiny signature under every arrow in the yard.',
    '#603828',
    '#d3c4a7',
    2,
    4,
    5,
    2,
  ],
  [
    'Kite',
    'Tower technician',
    'Knows which direction the wind blows by the sound of a cable.',
    '#df9c74',
    '#86351d',
    1,
    2,
    12,
    0,
  ],
  [
    'Tavi',
    'Night driver',
    'Parked the last train before the city let go. Still has the keys.',
    '#b97053',
    '#170f1d',
    4,
    3,
    1,
    4,
  ],
  [
    'Edda',
    'Weather reader',
    'Puts a name and a date on every gust that catches her.',
    '#edb992',
    '#f5d1ae',
    6,
    0,
    10,
    3,
  ],
  [
    'Zen',
    'Archivist',
    'Has never lost a single piece of mail. Lost the building once.',
    '#8b5642',
    '#304157',
    3,
    0,
    13,
    4,
  ],
  [
    'Rue',
    'Bell tuner',
    'Climbs by ear. Can hear a loose stair from the floor below.',
    '#cf8964',
    '#76352e',
    5,
    1,
    8,
    1,
  ],
  [
    'Oro',
    'Cartographer',
    'Draws tomorrow’s skyline on the back of yesterday’s receipts.',
    '#4c302a',
    '#eac499',
    7,
    0,
    14,
    2,
  ],
].map(([name, job, bio, skin, hair, cut, hat, coat, pack]) => ({
  name: String(name),
  job: String(job),
  bio: String(bio),
  skin: String(skin),
  hair: String(hair),
  cut: +cut,
  hat: +hat,
  coat: +coat,
  pack: +pack,
}));

export const colors = [
  '#ff4a18',
  '#83cde4',
  '#dae932',
  '#027e82',
  '#ebddc0',
  '#d62644',
  '#252a3b',
  '#f9bd22',
  '#a972e4',
  '#41dfa7',
  '#3453e2',
  '#f16584',
  '#ef963a',
  '#42678c',
  '#f5f3ed',
  '#221e27',
  '#ee5bae',
  '#7eac5e',
];
const shades = [
  'Flare',
  'Glacier',
  'Citron',
  'Estuary',
  'Oat',
  'Cherry',
  'Ink',
  'Taxi',
  'Orchid',
  'Mint',
  'Relay blue',
  'Blush',
  'Canyon',
  'Steel',
  'Chalk',
  'Obsidian',
  'Fuchsia',
  'Olive',
];
const cuts = ['Topknot', 'Crop', 'Twin buns', 'Curls', 'Sweep', 'Braids', 'Braid & bun', 'Halo'];
const hats = ['None', 'Peak cap', 'Knit hat', 'Bucket', 'Headband'];
const bags = ['Letter pack', 'Bottle rack', 'Map tubes', 'No pack', 'Mail satchel'];
const kits = [
  'Standard',
  'Rigger',
  'Botanical',
  'Paint belt',
  'Radio',
  'Conductor',
  'Weather',
  'Archive',
  'Bells',
  'Mapper',
];
const kitPieces = [
  [],
  ['rigger', 'coil', 'safety'],
  ['apron', 'bib', 'seedbags', 'flaps', 'seedling', 'fruit'],
  ['paint', 'paintbelt', 'specks', 'caps'],
  ['radio', 'signal', 'rigger', 'safety'],
  ['mic', 'scarf'],
  ['mantle', 'hem'],
  ['scarf'],
  ['bells', 'wrap', 'mic'],
  ['scarf', 'signal', 'radio'],
];
const accents = [
  '#dcff42',
  '#ffc041',
  '#85f59b',
  '#80ffeb',
  '#6efbec',
  '#ffb847',
  '#ff8264',
  '#ffc35a',
  '#feaa5f',
  '#fe6645',
];
const pants = [
  '#30364a',
  '#192e37',
  '#465646',
  '#4d2a47',
  '#30343f',
  '#2e405a',
  '#162d4d',
  '#714137',
  '#313761',
  '#44535b',
];
const footwear = [
  '#fff0da',
  '#ffb640',
  '#56382d',
  '#f5dbcd',
  '#232938',
  '#d94132',
  '#f3e8d6',
  '#6b3741',
  '#edeffd',
  '#d57c36',
];
const sizes = [1, 1.14, 0.92, 1.04, 0.97, 1.076, 0.94, 1.09, 0.93, 1.115];
const eyewear = [0, 0, 0, 0, 1, 0, 0, 1, 0, 1];
function shadeOf(hex: string, factor: number) {
  return (
    '#' +
    [1, 3, 5]
      .map(i =>
        Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * factor)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
const poses = ['Two hands', 'Wave', 'Salute', 'Skyline'];
const gaits = ['Compact', 'Looser', 'Sprinter', 'Wide'];
export const categories: Record<string, { label: string; options: string[] }> = {
  kit: { label: 'Trade equipment', options: kits },
  specs: { label: 'Eyewear', options: ['None', 'Readers'] },
  cut: { label: 'Haircut', options: cuts },
  hair: { label: 'Hair colour', options: shades },
  hat: { label: 'Headwear', options: hats },
  cap: { label: 'Hat colour', options: shades },
  shell: { label: 'Windbreaker', options: shades },
  shirt: { label: 'Shirt', options: shades },
  cargo: { label: 'Trousers', options: shades },
  shoes: { label: 'Shoes', options: shades },
  gloves: { label: 'Gloves', options: shades },
  bag: { label: 'Bag', options: bags },
  pack: { label: 'Bag colour', options: shades },
  lens: { label: 'Headphones', options: shades },
  stripe: { label: 'Stripes', options: shades },
  badge: { label: 'Patches', options: shades },
  trail: { label: 'Streamer', options: shades },
  gait: { label: 'Running form', options: gaits },
  pose: { label: 'Victory', options: poses },
};
export const itemCount = Object.values(categories).reduce((total, slot) => total + slot.options.length, 0);
export function rank(profile: Profile) {
  return Math.min(
    12,
    Math.floor(
      profile.metrics.freeZone +
        profile.achievements.length / 3 +
        profile.finds.length / 4 +
        profile.trials.length / 6,
    ),
  );
}
export function cost(slot: string, i: number) {
  return slot === 'gait' || slot === 'pose'
    ? i * 2
    : categories[slot]?.options === shades && i >= 9
      ? i - 8
      : 0;
}
export function defaultOption(courier: number, category: string) {
  const c = cast[courier];
  return (
    {
      kit: courier,
      specs: eyewear[courier],
      cut: c.cut,
      hat: c.hat,
      bag: c.pack,
      shell: c.coat,
      gait: 0,
      pose: 0,
    } as Record<string, number>
  )[category];
}
export function outfit(d: Wardrobe, trail = true): Outfit {
  const person = cast[d.courier] ?? cast[0],
    slots = d.items;
  const pick = (name: string, base: string) => colors[slots[name]] ?? base;
  const shade = pick('hair', person.hair),
    coat = pick('shell', colors[person.coat]);
  const cap = pick('cap', d.courier % 2 ? coat : '#2b3549');
  const bag = slots.bag ?? person.pack;
  const accent = pick('badge', accents[d.courier]),
    stripe = pick('stripe', '#fff3da');
  const cargo = pick('cargo', pants[d.courier]);
  const kit = slots.kit ?? d.courier;
  const equip = new Set(kitPieces[kit] ?? []);
  const extras = ['specs', 'hinge', 'satchel', 'piping', 'cover', 'clasp', ...kitPieces.flat()];
  if (slots.specs ?? eyewear[d.courier]) {
    equip.add('specs');
    equip.add('hinge');
  }
  if (bag === 4) for (const key of ['satchel', 'cover', 'piping', 'clasp']) equip.add(key);

  const hat = slots.hat ?? person.hat,
    cut = slots.cut ?? person.cut;
  const hide = new Set([
    ...extras.filter(slot => !equip.has(slot)),
    'bands',
    'bill',
    'embroidery',
    'label',
    'brim',
    'halo',
    'knotband',
    'braids',
    'duo',
    'fringe',
    'curls',
    'knot',
    'locks',
    'tie',
    'cap',
    'wool',
    'bucket',
    'band',
    'post',
    'canister',
  ]);
  if (cut === 0 || cut === 6) {
    hide.delete('knot');
    hide.delete('locks');
    hide.delete('tie');
  }
  if (cut === 2) {
    hide.delete('duo');
    hide.delete('knotband');
  }
  if (cut === 3 || cut === 7) hide.delete('curls');
  if (cut === 4) hide.delete('fringe');
  if (cut === 7) hide.delete('halo');
  if (cut === 5 || cut === 6) {
    hide.delete('braids');
    hide.delete('bands');
  }
  if (hat > 0) {
    hide.delete(['', 'cap', 'wool', 'bucket', 'band'][hat]);
    if (hat === 1) {
      hide.delete('bill');
      hide.delete('embroidery');
    }
    if (hat === 2) hide.delete('label');
    if (hat === 3) hide.delete('brim');
    if (hat <= 3)
      for (const key of ['knot', 'duo', 'tie', 'fringe', 'curls', 'locks', 'halo', 'knotband']) hide.add(key);
  }
  if (bag === 1) hide.delete('canister');
  if (bag === 2) hide.delete('post');
  if (bag === 3 || bag === 4)
    for (const key of ['pack', 'webbing', 'badge', 'harness', 'rib', 'thread']) hide.add(key);
  if (!trail) hide.add('streamer');
  const color = {
    skin: person.skin,
    lips: shadeOf(person.skin, 0.39),
    nostril: shadeOf(person.skin, 0.53),
    brows: shadeOf(
      d.courier === 3 || d.courier === 9 ? '#452f2d' : d.courier === 6 ? '#ae774d' : shade,
      0.76,
    ),
    hair: shade,
    knot: shade,
    halo: shade,
    strand: shadeOf(shade, 1.41),
    locks: shadeOf(shade, 1.43),
    bands: accent,
    knotband: accent,
    brim: accent,
    label: accent,
    embroidery: accent,
    iris: [
      '#9d5425',
      '#594b3f',
      '#4c755e',
      '#855537',
      '#567393',
      '#81600e',
      '#7d4636',
      '#997346',
      '#785444',
      '#6f513a',
    ][d.courier],
    braids: shade,
    duo: shade,
    fringe: shade,
    curls: shade,
    shell: coat,
    hood: coat,
    lining: shadeOf(coat, 0.61),
    tie: coat,
    cap,
    wool: cap,
    bucket: cap,
    band: cap,
    signal: accent,
    rigger: accent,
    hem: stripe,
    mantle: shadeOf(coat, 0.71),
    scarf: accent,
    clasp: accent,
    piping: stripe,
    cover: pick('pack', '#43343c'),
    shirt: pick('shirt', '#1e293c'),
    cargo,
    pocket: shadeOf(cargo, 1.18),
    flap: shadeOf(cargo, 0.8),
    stitch: shadeOf(cargo, 1.61),
    shoes: pick('shoes', footwear[d.courier]),
    stripe: stripesOrShell(slots, coat),
    stripes: stripe,
    sock: stripe,
    gloves: pick('gloves', '#293247'),
    pack: pick('pack', d.courier % 3 === 2 ? '#583c43' : '#283342'),
    canister: accent,
    badge: accent,
    lens: pick('lens', d.courier % 2 ? '#e67248' : '#25a5bd'),
    tag: accent,
  };
  return {
    build: sizes[d.courier],
    shape: [-0.22, 0.84, 0.1, 0.61, -0.55, 0.33, 0.26, -0.34, -0.68, 0.82][d.courier],
    colors: color,
    hide: [...hide],
    hat,
    identity: d.courier,
    hair: cut,
    gait: slots.gait ?? 0,
    pose: slots.pose ?? 0,
    trail: pick('trail', coat),
  };
}
function stripesOrShell(slots: Record<string, number>, coat: string) {
  return colors[slots.stripe] ?? coat;
}
