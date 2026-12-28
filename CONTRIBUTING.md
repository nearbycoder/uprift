# Contributing to UPRIFT

Start with [local development](README.md#run-from-source), play Signal Yard and read [the architecture](docs/engine.md). For design changes, include a reproducible run, a seed or a short recording. Show how the change behaves on a missed jump as well as a successful one.

## Choose a place to work

| Change | Start here | What to verify |
| --- | --- | --- |
| A move or recovery | [Blood controller](engine/src/parkour) and [movement guide](docs/movement.md) | Entry, exit, cancellations, momentum, contact and animation under a range of approach angles |
| A building or courier | [Bloodshot kit](bloodshot/uprift) and [asset guide](docs/assets.md) | Pivots, both LODs, collision fit and skin seams |
| A district | [Generator](engine/src/world), [atlas](worlds/atlas.ts), [climate](worlds/climate.ts), [scenery](worlds/scenery.ts) | Continuity from both neighbours, a fall back through it and route regression tests |
| A custom route | [Route Studio](docs/editor.md) and [examples](game/modes/featured.ts) | Share round-trip, actual playthrough, alternate landings and safe recovery |
| A mode | [Rules](game/modes/catalog.ts), [session](game/session.ts), [screens](game/ui/screens.ts) | Start, finish, reset, bracket, replay and eligibility for local and public records |
| Input or accessibility | [Device bridge](engine/input), [HUD](game/ui/hud.ts), [controller](game/ui/gamepad.ts) | Keyboard traversal, D-pad focus, touch layout, remapping and transitions between devices |
| Sound | [Cue list](audio/catalog.ts) and [mixer](engine/audio/mixer.ts) | Volume, looping, mix transitions and silence after hiding the tab |

The game is designed around a common set of movement rules. New clothes and camera options should preserve competition across couriers. Keep user-assistance settings separate from score-bearing physics. Keep core movement available from the beginning.

## Sending changes

- Work on a branch. Keep source and generated files together. Run `npm run format` and `npm run check`. Use [the testing guide](docs/testing.md) to pick additional checks.
- For Blood changes, rebuild the ABI and WASM and run the native tests. For generated models, include the source film, both LODs, previews and updated manifests. Do not commit native binaries, build directories, secrets or personal recordings.
- Include an explanation of the player-visible effect and test results in the pull request. State any platform you could not check. Use original or compatibly licensed material and explain its provenance.
- Contributions to code and documentation use the [MIT licence](LICENSE). Original creative contributions follow [the asset terms](ASSETS.md). Preserve third-party copyright and licence notices.

For ordinary bug reports and proposals use [GitHub Issues](https://github.com/nearbycoder/uprift/issues). For shared runs and remixable routes, use the generated drafts in the game. Remove any private data from screenshots and files.
