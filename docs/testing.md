# Checks and performance

Run commands at the repository root after `npm ci`. The prebuilt WASM is sufficient for the host tests. The Blood compiler is required for the native tests and for edits to the simulation.

| Command | Coverage |
| --- | --- |
| `npm run check` | Formatting, generated assets, strict type checking and host tests |
| `npm run setup && npm run test:engine && npm run engine` | Pinned Blood toolchain, native tests, ABI and WASM |
| `npm test` | Movement, collision, animation, streaming, goals, inputs, editor, records, replay and ghost files |
| `npm run assets:check` | Dependency graph, Khronos glTF validation, hashes and texture dimensions |
| `npx playwright install chromium` | Browser for local interaction tests |
| `npm run test:browser` | Launch, move, jump, pause, resume, guide and demonstration |
| `npm run test:controls` | Keyboard, mouse, virtual gamepad, menus, live drawing, remapping, disconnection and multi-touch |
| `npm run test:landmarks` | Renders each district’s seventh sector and verifies its signal house, fork altitude and active body count |
| `npm run test:seeds` | Exercises every 2027 UTC Daily Climb and four 360-sector Endless routes through the same WebAssembly simulation |
| `npm run test:lessons` | Replay chapters, real-time practice, Xbox bumpers, instant replay takeover, multi-touch and compact screens |
| `npm run test:studio` | Visual pieces, undo, route validation, small screens, two-tab editing, previews and draft recovery |
| `npm run test:site` | Responsive pages, media, gallery, embedded game, wardrobe and simulated community responses |
| `npm run test:stream` | Simulated OAuth popup, read-only chat subscription, reconnects, revocation, votes, cancellation and ranked restrictions. No Twitch account required |
| `npm run test:ui` | Menus, photo export, kit changes, replay, ghost exchange, lab and custom runs |
| `npm run build && npm run test:release` | Black-box production build check of asset revisions, responsive controller display, a saved binding, a jump, challenge deep link, Studio, three-finger touch and offline controller mapping |
| `npm run build && npm run test:offline` | Rejection of stale files, interrupted download recovery, cold start with HTTP cache cleared and network disabled, media range response, offline controller layout and cache removal |

The browser probes use local Vite instances and isolated profiles. They never post community scores. Chromium defaults to the Vulkan path on the tested Linux host. Use `SW=1 GL=1 npm run test:browser` on a software renderer. `BROWSER=firefox GL=1` and `BROWSER=webkit GL=1` select other installed Playwright browsers. On supported Linux distributions, install native libraries with Playwright's `--with-deps` option. `UPRIFT_BROWSER_PATH` can specify a matching executable.

`BUILD=1` runs a production-compatible probe against the last build. Set the same `UPRIFT_BASE` at build and test time. `UPRIFT_URL` points a compatible test at an existing release and must end in a slash. Run `UPRIFT_URL=https://nearbycoder.github.io/uprift/ npm run test:release` to check the deployed game, including a public board read. The local checkout and the live site must be at the same revision. Detailed input diagnostics, shot production and profiling use development-only access to the simulation. That interface is absent from production.

## Continuous climb proof

[adventure.test.ts](../tests/adventure.test.ts) starts at Signal Yard and uses directional inputs, jump and grab through one ordinary Adventure session. It does not teleport between the 120 sectors. The test checks the position, single finish, stored result, accepted activities and trace. [routes.test.ts](../tests/routes.test.ts) checks individual sectors, neighbourhood eviction, side streets and a fall through the ten districts. [vocabulary.test.ts](../tests/vocabulary.test.ts) observes every movement event under stock physics.

[shortcuts.test.ts](../tests/shortcuts.test.ts) starts from each relay, tests the lift and archive branches with both grip settings and clears all 120 optional objectives with normal inputs. Each branch has to cross the real moving platforms. The archive line must find the letter and swing on a bar. [lessons.test.ts](../tests/lessons.test.ts) verifies the same movements from a chosen replay frame, including several identical midair retries.

[landmarks.test.ts](../tests/landmarks.test.ts) checks the ten gold forks at four clock offsets with both exit choices and both grip settings. It also checks replay seeks, ladder handover, saved messages and importing the route in Studio. For camera checks run `ANGLE=fork npm run test:landmarks`, then repeat with `ANGLE=ladder` and `ANGLE=roof`. Add district indices with `node tools/check-landmarks.mjs 0 4 9` to inspect individual districts.

The controller comparison in [input.test.ts](../tests/input.test.ts) runs at several render rates, including 30, 60, 120 and 240 Hz. Audio, browser event timing, hardware friction, gamepad drivers and display latency remain hardware concerns. A passing deterministic climb establishes a feasible route. It does not measure a first-time player's completion time.

## Generated routes

[check-seeds.mjs](../tools/check-seeds.mjs) starts each sector at its lower relay and makes 20 consecutive landings using the editor pilot. It uses ordinary inputs, moving platforms, live streaming, wind and manual grip. If one timing fails, the pilot tries up to five other approaches and reports the landing numbers for any unresolved sector. The default set includes 50,700 landings. Override the samples with `YEAR=2028 DEPTH=480 SEEDS=1,2,3 npm run test:seeds`. Use `SEEDS=""` to run the daily calendar alone.

## Measure before and after

~~~sh
Q=1 W=1440 H=900 N=1050 OUT=yard node tools/profile.mjs
Q=1 OUT=world node tools/streaming.mjs
TOP=160 N=49 OUT=opening node tools/streaming.mjs
GL=1 Q=0 OUT=low node tools/profile.mjs
~~~

The profile follows a repeatable line, records display frame intervals and CPU submission separately and records camera and player movement. The streaming probe exercises changes in the active window. Keep resolution, operating system, GPU, mode and browser fixed for comparisons. Warm the browser before collecting a second sample. A 60 Hz display has about 16.7 ms per frame. GPU capture and screenshot runs can skew the results.

Use the Physics lab overlay for a live forecast, current state, local geometry, simulation cost and renderer statistics. The developer URL `play/?sector=42&debug` opens a selected sector in a local development build. The normal verification path always starts at the ground.

## Before a public build

1. Reproduce generated files on a clean checkout. Check for new secrets, paths, unlicensed media and unexpected assets.
2. Run native tests, host tests, the production build, browser smoke probes and the offline test. Exercise at least one physical gamepad and one phone whenever available. Document what was simulated.
3. Open the site and direct play URL over HTTPS. Test a course link, the controller tester and a save after a reload. Check that the current WebAssembly revision and model files load.
4. Make sure the public board stays optional, local records remain usable offline and every posted URL is intentional.
