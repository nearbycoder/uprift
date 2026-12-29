# The parkour controller

The runner has eleven movement states and 79 non-idle events. A pose, a launch and a landing can produce different events within the same state. Every core ability is available to every courier from the first step.

## What to try

| Want to… | Try this |
| --- | --- |
| Keep speed over a crate | Sprint straight at it and hold Grab. Slow, lateral and oblique approaches produce different vaults. |
| Stretch a gap | Sprint and hold Grab at takeoff. Jump from a fast slide for a lower, longer arc. |
| Stop on a beam | Use Slow before launch to reduce horizontal speed. Keep holding as you arrive and steer along the beam. |
| Catch a beam at the apex | Hold Precision and Grab in the air to pull onto the top. Grab alone carries you over a vaultable beam. |
| Chain wall jumps | Jump along a wall while holding Grab or Jump. Press Jump again against the wall, turn toward another surface and reach again. |
| Climb a high lip | Jump toward it and hold Grab near the apex. Keep pressing into the wall to mantle. Release Grab and move sideways to hang and shimmy. |
| Launch away from a ledge | Steer away or hold Trick, then press Jump while hanging. |
| Choose what a rope does | Approach with speed and hold Grab for a swing. Hold Slow to climb. Pump forward and jump on the upswing. |
| Rotate in the air | Press Trick in flight. Forward, backward and lateral input select the flip. Combine with Grab for a twist or Slide for a tuck. |
| Rescue a fall | Face a wall and hold Grab. A near ledge, wall, rope or bar can catch you. For a hard landing, tap Slide just before impact. |
| Learn a difficult line | Pick Training, set an anchor, study the forecast and watch the short replay at reduced speed. |

See the [default bindings](controls.md). Touch supports simultaneous presses and several sliding combinations. Open the guide in play to see prompts for your current device.

## Inside the tower

Jump diagonally from a relay toward the narrow beam. Hold Grab and Slow on the cable, then jump toward the amber switch. Wait for the bridge to rise and transfer onto the rotor. Look toward one of the two routes and use Align to centre it.

- On the [crane line](https://nearbycoder.github.io/uprift/play/?demo=lift), time a leap to the lowered load. Its far beam leads back to the tenth roof.
- On the [archive line](https://nearbycoder.github.io/uprift/play/?demo=archive), land on the pink rings to collect the letter. Stop near the centre. Jump straight up, steer toward the moving wing, catch the bar and launch to the collapsing deck. The pipe climbs back to the next relay.

Flip early on an uphill jump. The first trick press estimates when the descending arc crosses the deck, including lift travel and slopes. It adjusts rotation without adding height or extending flight time. Very late rotations can still cause a stumble.

## Signal roofs

At the second corner of each district’s seventh sector, look for a gold tile with dark arrows. The fork passes a [signal house](landmarks.md). Its central ladder leads to a rooftop seal. Take the short route around the ladder to skip the drop, or run off the marked side of the roof and tap Slide just before landing. You can steer through the roll. The last gold tile leads to the main street.

## One simulation tick

The entry point is [simulate](../engine/src/sim.blood). Native tests and the WebAssembly build use the same code. The clock advances in steps of 1/120 s.

1. Age timers and buffers. A jump edge stays live for 160 ms. Leaving a ledge gives 115 ms of grace. A roll press is buffered for 330 ms.
2. Advance moving bodies from simulation time. Transfer translation and rotation to the current support. A belt moves the courier while its visible deck stays fixed.
3. Probe nearby oriented surfaces for clearance, grips, ledges, walls, a low ceiling and a candidate vault. Preserve intent from the move vector and facing. Reject blocked landings and prevent immediate reattachment after a launch.
4. Continue an active swing, climb, wall contact, hang or warped traversal. Otherwise arbitrate opportunities against the input and integrate the free runner. Jump takeoff inherits part of the support velocity. Releasing Jump early lowers the arc.
5. Resolve swept contacts, slope and ground support. Speed, drop, impact timing, balance and trick phase decide whether the landing preserves momentum. A deep impact excites a constrained upper-body response and a recovery phase.
6. Report a motion event, update Flow and feed the pose, audio, replay, HUD and progress systems. A new event serial distinguishes two consecutive instances of the same move.

The simulation uses metres, seconds, radians and positive Y up. Forward at yaw zero is negative Z. Coordinates in a body identify its horizontal centre and **top** height. Inputs represent held actions and edge presses separately. A single display frame may consume multiple physics ticks, so an edge must fire once.

## Flow and challenge

Chaining actions with speed builds a bounded Flow value. At full Flow the stock multipliers allow up to 14% more sprint speed, 5.5% more jump impulse and 32% more ground acceleration. Waiting, losing momentum or stumbling costs Flow. Combo grace is 2.15 seconds. View these defaults in [Tuning](../engine/src/contract.blood).

Automatic assistance allows extra catches when descending into a suitable ledge and automatic vaults at speed. Manual runs require more deliberate input. Guidance arrows, hints, the Training arc and camera comfort are separate display aids. Mode, difficulty and automatic assistance all enter the record bracket.

## Implement a transition

- Inspect [contact probes](../engine/src/parkour/sense.blood) before adding another sensor. Measure clearance and previous support in the same local frame as collision.
- Extend [ground](../engine/src/parkour/ground.blood), [traversal](../engine/src/parkour/traverse.blood), [wall](../engine/src/parkour/wall.blood) or [swing](../engine/src/parkour/swing.blood) behaviour. Keep existing event numbers stable. Add new constants to the [contract](../engine/src/contract.blood), then run `npm run engine`.
- Choose launch, cancellation and recovery conditions. Add hand and foot targets in [pose](../engine/src/animation/pose.blood) and [IK](../engine/src/animation/ik.blood). Sample the obstacle dimensions. The courier's costume must not change reach.
- Add a geometry-and-input test to [the vocabulary suite](../tests/vocabulary.test.ts). Confirm the event, contact, velocity and exit state. Re-run the [uninterrupted campaign](../tests/adventure.test.ts) and [deterministic replay suite](../tests/replay.test.ts).

Use **Pause → Physics lab** for live parameters and visible probes. Changes there make the current run ineligible for records. Start a fresh run to restore stock physics.
