import { PER_REGION, streetTag } from './atlas.ts';
import type { Body } from '../engine/abi.ts';

// One sequence of six postmarks per district, ordered from street to sky.
// Keeping each note attached to its address also lets you read them out of order.
export const counters = (
  [
    [
      'Daybreak Dispatch',
      '#d94923',
      [
        'The morning paper arrived folded into a plane.',
        'Somebody paid for air mail with two bus tickets.',
        'All the keys are here. Only the houses went up.',
        'A dog still waits by the slot at half past eight.',
        'The last parcel is ticking. It smells of toast.',
        'On the back of the receipt, a child drew a ladder.',
      ],
    ],
    [
      'Rivet & Rope',
      '#bb4e17',
      [
        'The night shift tied the city down with bootlaces.',
        'We found a lunchbox with six tiny cranes inside.',
        'Somebody is counting Tuesdays on the tower.',
        'Every hammer on the site points to the same roof.',
        'The welders left a fresh chalk line in the sky.',
        'The foreman signed off on a staircase of birds.',
      ],
    ],
    [
      'Post 409',
      '#326d8e',
      [
        'All the doorbells play the same three notes.',
        'A blue envelope slipped in under a painted door.',
        'One neighbour sent her shadow ahead to make tea.',
        'The last lift here had a button for Yesterday.',
        'A window box arrived full of loose front teeth.',
        'Every tenant gave the same forwarding address.',
      ],
    ],
    [
      'Brass & Bell',
      '#9d4226',
      [
        'A little brass bell came wrapped in a towel.',
        'All the clocks lost a minute at the same time.',
        'The new sorter reads letters by their weight.',
        'Two cogs came for repair. One was made of ice.',
        'Someone sent the sound of a door swinging shut.',
        'The bell is quiet. The envelope is still ringing.',
      ],
    ],
    [
      'Fern & Fold',
      '#186552',
      [
        'The red flowers grow wherever a courier stops.',
        'A packet marked MINT contains a tiny forest.',
        'Water runs uphill here, even in the kettle.',
        'A map of the river is growing on a single leaf.',
        'The gardener lost a seed the size of a marble.',
        'Its roots have already reached the next stop.',
      ],
    ],
    [
      'Night Line',
      '#245575',
      [
        'The first train dropped a sack full of stars.',
        'We stamp tickets for stations yet to be built.',
        'A conductor called your name over the tannoy.',
        'Each sleeping car is dreaming of the sea.',
        'Someone left a kite in the lost property bin.',
        'The last passenger got off with a spool of blue.',
      ],
    ],
    [
      'Static Radio',
      '#515690',
      [
        'We hear footsteps before they hit the roof.',
        'Lightning signed for a parcel at dawn.',
        'A blue thread came down from the eye of the storm.',
        'At six, the clouds broadcast the shipping news.',
        'The forecast for the ground is falling letters.',
        'A small voice on the wire asks if you can see it.',
      ],
    ],
    [
      'North Lens',
      '#1c6080',
      [
        'The telescope arrived without a sky to point at.',
        'We made the first lens from a bus window.',
        'The long exposure shows two sets of footprints.',
        'A cloud has scratched a name into the glass.',
        'The city is a dot of light on a blue postcard.',
        'Through the eyepiece, someone waves from home.',
      ],
    ],
    [
      'Lucid Flora',
      '#954981',
      [
        'The missing seed split open at midnight.',
        'Its flowers smell of ink and warm bread.',
        'Look up. Every root is holding a front door.',
        'For the first time we can pick our own streets.',
        'A school of paper planes nests in the rafters.',
        'The branches are spelling out your address.',
      ],
    ],
    [
      'Return Address',
      '#b14428',
      [
        'We saved a seat by the window for the post.',
        'A child has traced every turn of the climb.',
        'The folding lines match the creases in your palm.',
        'Open the letter. Hold it out against the light.',
        'The shortest route home is a straight blue line.',
        'Postage paid in full. The rest is up to you.',
      ],
    ],
  ] satisfies [string, string, string[]][]
).map(([name, colour, notes]) => ({ name, colour, notes }));
export function postmark(zone: number) {
  const id = Math.floor((zone - 1) / PER_REGION) % counters.length;
  const n = Math.floor(((zone - 1) % PER_REGION) / 2);
  const shop = counters[id];
  return { id, n, shop, note: shop.notes[n], name: shop.name + ' · ' + (n + 1) + '/6' };
}
export function nextInStreet(items: Body[], b: Body) {
  return (
    items.find(n => n.zone === b.zone && n.route === 5 && n.tag === b.tag + 1) ??
    items.find(n => n.zone === b.zone && n.route === 0 && n.tag === streetTag(b.zone, 10))
  );
}
