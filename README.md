# UPRIFT

[![The lifted city and its courier](public/art/liftoff.webp)](https://nearbycoder.github.io/uprift/play/)

**One letter. Ten districts. 3,134 metres of open sky.**

[Play now](https://nearbycoder.github.io/uprift/play/) · [Try the training yard](https://nearbycoder.github.io/uprift/play/?mode=yard&training) · [Test a controller](https://nearbycoder.github.io/uprift/play/?mode=yard&controls=gamepad) · [See the film](https://nearbycoder.github.io/uprift/) · [Build a route](https://nearbycoder.github.io/uprift/play/?mode=creator)

The Lift tore a neighbourhood apart. The post offices stayed open. Pick a courier, take the last letter and find a path from the rooftops of Signal Yard to the Final Horizon. No account is required.

UPRIFT is a playable open-source, third-person parkour game for modern browsers. Its fixed-step movement engine runs in Blood compiled to WebAssembly. Bloodshot produces the courier and world kit. The browser host streams one continuous world with a WebGPU renderer, a WebGL 2 fallback, procedural animation and speed-sensitive sound effects.

## First delivery

1. Push forward. Keep moving and hold **Grab** at the orange crates. Hold **Jump** for more airtime over the first gap.
2. Follow the yellow chevrons to the relay at 14 m. Use **Align** to turn the camera toward the next roof. Try the bar or take the wide outside route.
3. Missed a landing? Steer back and hold Grab near a ledge. Tap **Slide** just before impact to roll. A fall can take you back to a street many districts below.
4. In **The Ascent**, keep going past the relay. There are no district selection screens between the ground and the last delivery.

**Try a move from a replay.** Choose [Signal Yard](https://nearbycoder.github.io/uprift/play/?demo=yard), the [crane](https://nearbycoder.github.io/uprift/play/?demo=lift), the [archive](https://nearbycoder.github.io/uprift/play/?demo=archive) or a [rooftop drop at 3,000 m](https://nearbycoder.github.io/uprift/play/?demo=signal-10). Use the chapter arrows or Xbox bumpers, then select **Try here**. Retry from that exact frame as many times as you like. The same controls work on your own instant replay.

| Action | Keyboard and mouse | Xbox layout | Touch |
| --- | --- | --- | --- |
| Move and look | WASD and mouse | Left and right sticks | Move stick and swipe the view |
| Sprint | Shift | RT | Run or push past the ring |
| Jump | Space | A | Jump |
| Parkour and grab | E or right click | X | Grab |
| Slide or roll | C | B | Slide |
| Aim at next roof | Z | Left stick click | Align |
| Pause | Escape | Menu | Pause icon |

The [controls guide](docs/controls.md) covers remapping, precision, tricks and the practice tools. All core movements are available on the first run.

## What is in this build

- **The climb** includes a 14 m playground and 120 connected 26 m sectors across ten districts. There are 120 optional contracts, 120 archives, 60 side-street stamps, [ten signal roofs](docs/landmarks.md), timed machinery, moving vehicles, recovery routes and risky shortcuts.
- **Movement** has 79 named, testable movement events and transitions driven by a smaller set of physical states. Speed, approach direction, timing, surface geometry and held inputs determine the outcome.
- **Couriers** share the same collision and performance profile. Ten runners have 254 selectable wardrobe, colour and animation choices combined across the equipment slots. Nineteen patches recognise play and exploration.
- **Modes** include The Ascent, Signal Yard, Free Runner, Speedrun, Iron Run, Endless Tower, Daily Climb, Ghost Race, Challenge Creator and Freestyle. Choose Adventure, Training or Merciless where allowed.
- **Sound and pictures** include twenty original cues, generated effects, an adjustable camera, photo mode, instant replay, a launch film and eight movement demonstrations.
- **Community** supports local records, file-based ghosts, seed and route links, three remixable featured routes, optional public GitHub submissions and opt-in Twitch voting. Public results are self-reported. See [data and services](docs/privacy.md).

The built game has been exercised in Chromium, Firefox and WebKit. It requires WebAssembly and WebGPU or WebGL 2. Graphics quality, input and browser support vary by device. Use **Settings → Gameplay → Save for offline play** in an HTTPS release to store the game, including music, in this browser. Bookmark the play page. The marketing site and live services require connectivity.

## Run from source

Use Git and Node.js 22.18 or newer with npm. The repository contains the compiled game and optimized assets.

~~~sh
git clone https://github.com/nearbycoder/uprift.git
cd uprift
npm ci
npm run dev
~~~

Open the printed local address for the site or append `play/` to launch the game. Serve over HTTP on localhost or HTTPS. Opening an HTML file from disk bypasses module and asset loading.

### Change the Blood engine

Use Bash, Git, curl, tar and a C toolchain. The setup downloads Blood and a checksum-verified Clang and LLD pair from [WASI SDK 35](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-35) for the browser target. This native setup is only needed to change the engine.

~~~sh
npm run setup
npm run test:engine
npm run engine
npm run check
~~~

The installer uses a [pinned Bloodshot checkout](https://github.com/anomalyco/bloodshot/tree/c3226e3b375bb0b9acabe508093c81f6b97066c8) to install Blood 0.0.23. It leaves the native toolchain under the ignored `.tools` directory. The browser needs only the output. See [engine architecture](docs/engine.md) and [movement](docs/movement.md).

### Build the artwork

~~~sh
bash tools/setup.sh
npm run assets
npm run assets:check
~~~

Native Bloodshot has additional system dependencies. Read the [asset guide](docs/assets.md) before running the full setup. The check alone runs on a normal Node installation. It verifies the source and output hashes, glTF structure and image dimensions.

### Test and deploy

~~~sh
npm run check
npx playwright install chromium
npm run test:browser
npm run test:controls
npm run test:lessons
npm run test:landmarks
npm run test:studio
npm run test:site
npm run build
npm run test:offline
npm run preview
~~~

The browser scripts start disposable local test servers. For software rendering on Linux use `SW=1 GL=1 npm run test:browser`. The [testing guide](docs/testing.md) describes capture, profiling, more browsers and deterministic route checks.

Deploy the contents of `dist/` to a static HTTPS host. Set `UPRIFT_BASE=/uprift/` for a repository subpath when building and previewing. [GitHub Actions](.github/workflows/release.yml) rebuilds the engine, checks generated output, runs tests, plays the production build and deploys the verified artifact from main.

## Project map

| Directory | Purpose |
| --- | --- |
| [engine/src](engine/src) | Blood simulation, collision, context, pose solvers and procedural courses |
| [engine](engine) | WebAssembly bridge, graphics, animation, audio, input, replay and storage |
| [game](game) | Session rules, progression, mode selection, wardrobe, HUD and device-specific interfaces |
| [worlds](worlds) | Districts, streaming window, scenery, skies, shops and building kits |
| [shaders](shaders) | Material and post-processing nodes |
| [bloodshot/uprift](bloodshot/uprift) | Editable 3D film and kit sources |
| [assets](assets) and [public](public) | Source art, generated kit, distribution masters and browser resources |
| [editor](editor) | Route Studio, reach estimates and input-driven route testing |
| [website](website) and [play](play) | Marketing site and dedicated game entry |
| [tools](tools) and [tests](tests) | Production pipeline, film capture, profiling and regression suites |

See the [roadmap](docs/roadmap.md) for release limits and open work, the [changelog](CHANGELOG.md) for version history and [Contributing](CONTRIBUTING.md) for extending the game. Report reproducible problems under [Issues](https://github.com/nearbycoder/uprift/issues).

## Licensing

[MIT](LICENSE) for software and documentation. [Creative asset terms](ASSETS.md) for original art, music and footage. [Third-party notices](THIRD_PARTY.md) for the tools, fonts and icons used here.
