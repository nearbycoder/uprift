# Changelog

## Signal roofs

- Take a gold fork to one of ten district landmarks. A seal on each roof unlocks part of a letter in **Logbook → Districts**.
- Try any of the ten routes in a playable replay. Launch it from the website’s district showcase or in the Logbook. The guide includes a lesson on rolling out of the drop.
- Hands and feet follow the actual ladder rungs in both directions. Approaching the edge of a ladder leaves room for a two-handed catch.
- Hold Precision and Grab in the air to land on a narrow beam. Handholds, facing and landing positions stay attached while a platform rotates.
- Align now uses the launch route in midair and looks for a reachable lower platform during a fall. Assisted runs have an optional **Follow route turns** camera setting.
- Improved the Studio test runner’s takeoffs near raised roofs. A new release check attempts 50,700 manual-grip landings across Daily and Endless courses.
- The campaign loads the first side street on entry to avoid a hitch at the last crane in Signal Yard.
- Offline downloads now check file integrity and retry missing files. A failed update leaves the previous download usable.
- Adjusted shadow filtering on WebGL for more consistent edges across drivers.

## Local route library

- Open several designs from **My routes**. Templates, imported routes and shared challenges start in preview. Changes create a new local remix.
- Keep the previous saved version when an old tab edits a project or storage fills up. Download session-only changes before closing the tab.

## Shortcut lessons

- Step through three playable lessons or take over a frame of your own replay. Practice a jump without replacing the original run. Xbox bumpers switch chapters.
- Follow the inside route by looking toward the crane or the archive. Live challenge counts track progress to the next relay.
- Cleared a rooftop obstruction around the moving wing. Tested both branches in every sector with manual and assisted grip.
- Flip timing now accounts for raised landings and moving lifts. All 120 optional objectives have automated completion runs.

## Controller update

- Redesigned the Xbox-layout settings to show the entire button map on short landscape displays. Choose an action, then tap a button on the illustration or press it on your gamepad.
- Added physical and filtered stick readings, live trigger pressure, vibration testing and automatic drift calibration. A second gamepad can take control without repeating a held input.
- Paused menus keep reading input at display speed while the 3D world stays still.
- Isolated cancelled Twitch approvals from new sessions. Tied votes follow the command order shown on screen.

## 0.1.0 · First delivery

### Play

- Added The Ascent from Signal Yard through ten connected districts, with a 3,134 m final delivery. Added alternate lines, relay points, switch bridges, archives, 120 optional contracts and 60 stamp counters.
- Built the 120 Hz Blood parkour controller with Flow, context probes, recoveries and adjustable movement parameters. Added animated ledge, pole, wall, rope and bar contact, moving-deck carry and landing rolls.
- Added Merciless, Adventure and Training rules, a separate practice yard, Free Runner, Speedrun, Iron Run, Endless Tower, Daily Climb, Ghost Race, Challenge Creator and Freestyle.

### Controls and presentation

- Added configurable keyboard and mouse input, touch chords and a mirrored control deck, plus Xbox-layout navigation and button hints. The live controller shows stick position, trigger pressure, pressed buttons and remapping. Bumper Jump and an isolated input tester are included.
- Added ten skinned couriers, individual faces, hairstyles, full clothing and trade kits, motion styles, victory poses and cloth follow-through.
- Added tiered WebGPU and WebGL 2 rendering, a moving sky, procedural materials, animated water, atmospheric lighting, a photo lens and 20 original tracks with movement sounds.

### Community and development

- Added local saves and records, 32-second replay, portable ghost and route files, opt-in Twitch votes and player-reviewed GitHub score and challenge drafts.
- Added a visual Route Studio library and an input-driven test pilot, with Switchback Express, Last Train East and Shatterproof as examples.
- Added a marketing site with a game trailer, move clips, gallery, interactive courier and district previews, and embedded Signal Yard. Added a direct play page and optional offline storage.
- Released the Blood and Bloodshot sources, reproducible GLB and texture pipeline, validation tools, documentation, tests and browser deployment workflow.
