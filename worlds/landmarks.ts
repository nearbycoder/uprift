import { KIND, type Body } from '../engine/abi.ts';
import { PER_REGION, ROOT, RISE, streetTag } from './atlas.ts';

export const sealGold = '#ffb43e';
export const landmarks = [
  ['Ten Past Ten', 'The clocks stopped at ten past ten. Under the minute hand I found a blue thread.'],
  ['The Red Gantry', 'I tied one end to the hook. The crane hauled up a whole street of washing.'],
  ['Cinema 409', 'On the screen our neighbours waved from their windows. The film was still warm.'],
  ['The Bell Foundry', 'Every time I pulled the thread a new bell rang, one street higher.'],
  ['Winterglass', 'The gardener showed me how to tie the thread to the stem without hurting it.'],
  ['Terminus West', 'I wound it round my ticket. The conductor punched a little moon through both.'],
  ['The Storm Lantern', 'In the rain the thread shrank. For an instant I could touch the roof of our house.'],
  ['The Brass Meridian', 'When I looked down the telescope you were already halfway here.'],
  ['Hanging Spring', 'You climbed so fast the thread went slack. The birds began to weave it into nests.'],
  ['Paper Fleet', 'I folded the last of it into a plane. Hold it by the belly when you throw it back.'],
].map(([name, note], i) => ({ name, note, fork: ROOT + (i * PER_REGION + 6) * RISE + 13 }));

export const landmarkIndex = (zone: number) => Math.floor((zone - 1) / PER_REGION) % landmarks.length;

export function nextInLandmark(items: Body[], b: Body) {
  if (b.kind === KIND.LADDER)
    return items.find(n => n.zone === b.zone && n.route === 6 && n.kind === KIND.TOWER);
  const tag = b.kind === KIND.TOWER ? 6 : b.tag + 1;
  return tag === 10
    ? items.find(n => n.zone === b.zone && n.route === 0 && n.tag === streetTag(b.zone, 15))
    : items.find(n => n.zone === b.zone && n.route === 6 && n.tag === tag);
}

// The default line remains the campaign. Looking directly at a side road
// changes the target for the compass and the Align action, including touch.
export function atFork(items: Body[], b: Body, yaw?: number) {
  if (b.route !== 0 || yaw === undefined) return;
  const route = b.tag === streetTag(b.zone, 10) ? 6 : b.tag === streetTag(b.zone, 5) ? 5 : 0;
  if (!route) return;
  const next = items.find(n => n.zone === b.zone && n.route === route && n.tag === 1);
  if (!next) return;
  const x = next.x - b.x,
    z = next.z - b.z;
  if (Math.sin(yaw) * x - Math.cos(yaw) * z > Math.hypot(x, z) * 0.85) return next;
}
