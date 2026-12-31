# Engine architecture

The engine runs a numerical simulation in Blood and a browser host in TypeScript. The separation is deliberate. Blood owns simulation time, movement, contacts, the procedural course, contract scoring and pose targets. The host owns browser APIs, typed memory views, presentation, input devices and interfaces.

## Frame path

1. [Boot](../game/main.ts) starts the renderer and WebAssembly fetch concurrently. The browser compiles a module once. Four instances isolate play, playback and fitting, the editor viewport and its scratch jump test. The game needs no native server or user account.
2. [Input](../engine/input/controls.ts) polls the standard Gamepad API and collects key, mouse and touch events. Dead zones, press edges and remapping happen before the controller receives a camera-relative vector.
3. [PhysicsClock](../engine/runtime.ts) accumulates elapsed time and ticks at 120 Hz. A long frame can contribute up to 125 ms. Further delay is counted separately. The clock interpolates selected position, motion and pose channels for the renderer. The Speedrun stopwatch uses real elapsed time after the first input, including pauses.
4. [Run](../game/session.ts) folds in assistance, wind, switches and mode rules, appends the replay journal, ticks the Blood simulation and advances [Stream](../worlds/stream.ts). Landing events feed checkpoints, activities, unlocks, sound and UI.
5. [View](../engine/rendering/view.ts) updates the streamed landscape, avatar, weather and camera and submits a frame. A paused menu keeps polling input each display frame. The frozen world only redraws for changes such as a resize or camera adjustment. The editor and replay use independent cameras and simulation state.

## WebAssembly contract

[contract.blood](../engine/src/contract.blood) defines C-layout structs of 64-bit floats, tuning defaults and stable numeric constants. [abi.mjs](../tools/abi.mjs) generates the field order, TypeScript types and defaults for [abi.ts](../engine/abi.ts). The bridge allocates fixed-capacity memory for runners, controls, bodies, posture and forecast results. Stable views expose this data to the host without serializing a scene each tick.

To change the contract, edit Blood first and run `npm run engine`. Keep existing identifiers stable for stored traces. Append new fields to versioned formats or ship a reader for the old shape. Re-run the native and browser suites. CI fails if a fresh build changes the committed bindings or WASM file. Release builds link LLVM bitcode. [The browser build](../tools/build-wasm.sh) fetches a matching Clang and LLD 22.1.0 from WASI SDK 33 for Linux x86-64, Linux ARM64 and Apple Silicon. This SDK avoids the loop-vectorization bug Blood reports in Clang 23.1.6. The target stays `wasm32-unknown-unknown` without WASI imports. Set both `BLOOD_CC` and `BLOOD_WASM_LD` for a local override. Release CI uses the pinned pair.

## World and collision

- The first roof is at zero. The playground ends at 14 m. Twelve 26 m sectors form a district. Ten districts put the summit at 3,134 m. A sector is a streaming unit in the same coordinate space as the rest of the climb.
- [Blood world functions](../engine/src/world) construct the yard, three-dimensional routes, side streets, signal roofs and contracts from a seed. [Atlas](../worlds/atlas.ts) supplies positions, district identity and weather. [Shops](../worlds/shops.ts) holds the side-street correspondence.
- The active window normally spans two sectors below, the current one and one above. Vertical hysteresis limits reloads while a runner jumps across a boundary. On a fall the window moves back down. A second window of lighter scenery extends the sight line.
- The campaign starts with the yard and the first two sectors resident. This prepares the first side street and its materials before the player jumps from the crane. Standalone yard modes load only the yard.
- The [route camera](../game/movement/route-camera.ts) resolves the last support by ID during a jump. It estimates horizontal reach at each lower deck during a fall. Automatic turns begin only on a new marked landing, require assistance and stop on takeoff or manual look.
- A moving platform transforms each handhold, the start of a vault or mantle and its destination separately. This keeps contact points fixed relative to a rotating or orbiting support throughout the move.
- Each body has a persistent numeric identity and a dense memory slot. Movement, pose, collision and rendering identify objects by ID across slot changes. [Batch](../engine/rendering/batch.ts) reuses instance buffers and binds moving pieces to the new slots. Scenery and render instances stay separate from collision state.
- The broad phase rejects by active altitude and local horizontal bounds. The narrow phase uses oriented, sloped support surfaces and swept tests. The courier interacts with analytical decks, beams, walls, rails and cables. Distant scenery is decorative. The exported collision kit is for authoring and interchange.
- [Motion](../engine/src/physics/platform.blood) is deterministic from the simulation clock except for stateful breakaways and switched bridges. The replay snapshot includes those states. [Forecast](../engine/src/physics/forecast.blood) copies up to 128 nearby bodies, runs the same solver for up to 192 ticks and leaves play untouched.

For turning and traversing geometry, see [Movement](movement.md). For authoring a route, see [Route Studio](editor.md).

## Images and poses

The renderer builds its own scene, instancing, material, atmosphere, water, weather and post-processing pipeline using Three.js. Three's WebGPU renderer and shader nodes target WebGPU or WebGL 2. Shared geometry, materials and instancing batches keep the program set bounded when sectors turn over. The browser and GPU driver manage compiled shader caches.

| Detail | Implementation |
| --- | --- |
| Procedural noise, normals and roughness | [Blood texture fields](../assets/source/sky/src) and [paving material](../shaders/materials.ts) |
| Ambient occlusion | [Joint-local vertex bake](../tools/occlusion.mjs), paving channel and Cinematic screen-space occlusion |
| Soft directional shadows | Sun-following light and PCF filtering in the two higher quality presets |
| Subsurface scattering and Fresnel rim | Thickness response on leaves and skin, grazing-angle light on the runner |
| Planar reflection and water caustics | One shared reduced-resolution clipping plane with animated surface light patterns |
| Volumetric depth | A [baked cloud field](../shaders/atmosphere.ts) plus depth-clipped fog integration in four or seven steps |
| Bloom, focus and contrast | [HDR finish pass](../shaders/finish.ts), optional radial blur, photo depth of field and ACES filmic output |

Performance mode uses the smaller meshes, less expensive water and reduced effects. Balanced adds shadows, material maps, reflection, fog and bloom. Cinematic increases quality and adds screen-space ambient occlusion. Rendering choices do not change physics.

[Blood animation](../engine/src/animation) computes limb targets, IK, style and constrained impact recovery. [Skin](../engine/animation/skin.ts) assembles joint-local Bloodshot parts into a skinned athlete. [Rig](../engine/animation/rig.ts) applies the pose and contacts. [Streamer](../engine/animation/streamer.ts) handles fabric follow-through. The visual ragdoll response leaves gameplay collision and recovery under controller authority.

[Ladder pose](../engine/src/animation/ladder.blood) computes hand and foot contacts at the interpolated runner height. Each mesh segment has nine rungs spaced at one third of a metre before the renderer scales it to the support. The pose uses the same spacing and locks the target to the rung during stance. A catch leaves room for both hands within the stringers.

## Replay, audio and storage

The [journal](../engine/replay/history.ts) uses 32 seconds of inputs, tuning and per-second snapshots to replay the simulation forward from any recent point. The separate [trace](../engine/replay/trace.ts) samples a complete run, reduces density for long sessions and interpolates a non-colliding ghost. A ghost is a performance reference, not a verified input log.

[Audio](../engine/audio/mixer.ts) unlocks on a gesture and mixes two musical layers per district with synthesized impacts and wind. [Profile](../game/progression/profile.ts), [offline storage](../engine/storage/offline.ts) and the [cache worker](../tools/cache-worker.js) have distinct lifetimes. All build-time game assets receive revision keys. The optional worker preloads only a fixed list of local release resources. [Privacy](privacy.md) describes the public exchange and opt-in EventSub connection.
