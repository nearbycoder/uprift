# Bloodshot and asset production

![World module contact sheet](../assets/generated/library.webp)

For normal game development run `npm ci` and `npm run dev`. The browser uses the optimized GLBs and WebP textures checked into [public/models](../public/models). Run `npm run assets:check` to validate without installing any native tooling.

## Pinned toolchain

| Dependency | Revision used |
| --- | --- |
| [Blood for asset generation](https://blood-lang.org/) | 0.0.23 with the [source snapshot selected by Bloodshot](https://github.com/anomalyco/blood/tree/f3fc22cb0beab5bef698feaf274a7d472deb61af) |
| [Bloodshot](https://github.com/anomalyco/bloodshot/tree/c3226e3b375bb0b9acabe508093c81f6b97066c8) | c3226e3b375bb0b9acabe508093c81f6b97066c8 |
| [wgpu-native](https://github.com/gfx-rs/wgpu-native/releases/tag/v29.0.1.1) | 29.0.1.1 for the Linux native export |
| glTF Transform, meshoptimizer, sharp and Three.js | Exact versions in [package-lock.json](../package-lock.json) |

The tested authoring host is Linux x86-64. Read the [native prerequisites](https://github.com/anomalyco/bloodshot/blob/c3226e3b375bb0b9acabe508093c81f6b97066c8/docs/setup.md#linux-headless) for the pinned revision. They include a compatible C compiler, development headers for the media, window and graphics libraries, Vulkan and fonts. The separate [engine setup](../README.md#change-the-blood-engine) installs Blood 0.0.28.

~~~sh
npm ci
bash tools/setup.sh
npm run assets
npm run assets:check
~~~

[Setup](../tools/setup.sh) stages the pinned checkout and its toolchain under `.tools`. On Linux x86-64 it fetches and checks the wgpu-native archive if a local `WGPU_HOME` was not supplied. Use `npm run assets -- --force` for a full clean regeneration. Leave `BLOOD_BIN` unset for asset builds so the sky and paving generators use Bloodshot’s pinned compiler.

## How the kit is built

1. [main.blood](../bloodshot/uprift/main.blood) defines a four-second Bloodshot turntable film. The frame-zero geometry bank contains all joint, equipment and environment pieces. Edit the sources in [bloodshot/uprift](../bloodshot/uprift). Staging copies in `.tools` are temporary.
2. [The exporter](../tools/export.sh) builds the native film and writes its scene to `build/studio.glb`. [The packer](../tools/pack.mjs) validates slot names, indices, positions and normals. It partitions runner and yard assets, resets world pivots, welds vertices, removes collapsed triangles and bakes 24-ray local cavity shading into courier parts.
3. Each bundle has a full and simplified mesh. [modules.json](../assets/generated/modules.json) records slot membership, bounds, triangle counts and hashes. The [collision export](../tools/collision.mjs) samples support points in 98 directions per module to build convex proxies. They are stored in [collision.glb](../assets/generated/collision.glb). The game uses matching analytic bodies for stable wall, grip and support tests.
4. [The thumbnail renderer](../tools/thumbnails.mjs) rasterizes orthographic colour and depth on the CPU, then produces transparent WebP tiles for Route Studio and the sheet above. [The sky program](../assets/source/sky) generates the clouds, normal map and packed surface channels. The data textures use lossless WebP.
5. [The pipeline](../tools/pipeline.mjs) compares source, dependency and output digests with the [dependency manifest](../assets/generated/dependencies.json). It skips unchanged stages, validates GLBs with the Khronos validator and checks texture sizes. Commit edited sources, generated files and manifests together.

[Landmark models](../bloodshot/uprift/landmarks.blood) include a railway clock, bell, marquee, greenhouse cupola, lantern and folded letter. The [signal house renderer](../worlds/signals.ts) instances them on a [playable detour](../engine/src/world/landmarks.blood). The middle of each façade is reserved for the ladder. Inspect the roof from its return direction as well as the approach before placing new ornament.

## Adding a kit piece

Use a unique alphabetic `module__slot` name for each painted part. Work in metres, centre the mesh horizontally and document whether Y zero is its roof or its base. Keep hard fittings in a separate slot if they should retain different colours. Register the part through the existing kit or courier film functions.

For a world prop, use [architecture.ts](../worlds/architecture.ts) to fit the visible mesh to its collision body. Add a matching preset to [kit.ts](../editor/kit.ts) if it should be placeable. For a wearable, use [wardrobe.ts](../game/characters/wardrobe.ts) for visibility, palette and progression, then inspect joints at full stretch and both LODs. A new joint requires updating the skin hierarchy, slot mapping and pose code.

## Capturing original media

Install the Playwright Chromium browser. The following commands drive the development game with input sequences, control the camera and export stills or footage. Film encoding also needs FFmpeg with H.264, VP9, AAC and Opus support.

~~~sh
npx playwright install chromium
node tools/cast.mjs
node tools/film.mjs scout
node tools/film.mjs gallery
WIDTH=1176 node tools/film.mjs gallery switchback turntable shards
node tools/film.mjs full
node tools/trailer.mjs
~~~

The [shot list](../tools/shots.mjs) uses 120 Hz simulation ticks and independent camera keys. Use one or more shot IDs after the mode for selective capture. Scout images and raw frames stay in `build/film`. The gallery, eight move demonstrations and 30-second trailer ship in [public/photos](../public/photos) and [public/reel](../public/reel). The film uses the game renderer, with lighting and camera direction selected for each shot. The cover is a separate [illustration](../assets/source/art/liftoff.png).

The [score](../audio/catalog.ts) contains an exploration cue and a faster cue for each district. All 20 MP3s are included and ready to use. If you have original local WAV takes named `take-0.wav` through `take-19.wav`, use `bash tools/audio.sh /path/to/takes` to normalize and encode them. Local takes are optional. See [asset rights](../ASSETS.md) before distributing replacement material.
