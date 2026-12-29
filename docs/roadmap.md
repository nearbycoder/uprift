# Public roadmap

UPRIFT is a playable first release. Priorities here reflect the biggest remaining risks to the feel of the climb. They are not promises of dates.

## Available in 0.1

- A continuous climb from Signal Yard to 3,134 m with ten districts, marked roofs, moving machinery, cross routes, switches, lower catches, ten signal houses and 60 side-street deliveries.
- One shared parkour simulation for keyboard and mouse, Xbox-layout controllers and touch. The movement regression suite exercises 79 events and transitions.
- A skinned courier cast, adaptive contact poses, a clothing and equipment collection, 19 achievement patches, 20 music cues and per-district weather.
- The campaign, practice yard, timed and scored rules, free exploration, endless and daily courses, local ghost races, a route editor and three featured remixes.
- Local saves and replays, self-reported community results, optional Twitch voting and a removable offline game download.

## Next playtesting priorities

1. **Actual hardware.** Collect repeatable controller and touch feedback on different screen sizes, stick wear, Bluetooth latency, mobile thermal throttling and haptics. Validate left-handed layouts, large text, colour contrast and motion comfort with players.
2. **The opening ten minutes.** Watch first-time players attempt the bar transfer, emergency catches, the return route and the first exposed crane. Compare assisted and manual input. Look at how often players backtrack without understanding where to go.
3. **Route variety and difficulty.** Test lateral exploration and shortcut lines across every district. Expand the set of hand-authored landmarks, suspension types and alternate approaches. Measure the time to a first successful summit against the 8–15 hour design target.
4. **Performance.** Compare frame-time percentiles on integrated graphics, phones, WebGL and WebGPU. Check the most expensive turns, sky transitions and replay scrubs. Keep the full climb and fall tests running on every change.
5. **Community.** Check the optional Twitch path against a consenting live broadcaster. Improve route discovery, ghost portability and moderation. Explore a separate opt-in verified leaderboard if there is demand.

## Known boundaries

- Districts use modular, procedural architecture. Distant skyline buildings are scenery. The editor's reach estimates and pilot can miss a viable advanced combination.
- The instant replay keeps the latest 32 seconds or less after a return. Ghost recordings sample the runner pose and can reduce sample density during long attempts. They cannot establish competitive integrity.
- Public leaderboards read self-reported GitHub posts on request. Anyone can play and use local records without signing in. Live viewer voting needs Twitch app registration.
- The continuous scripted climb is a route proof. A human first-clear time and a universal hardware frame rate have not been established.

See the [testing guide](testing.md) and [open issues](https://github.com/nearbycoder/uprift/issues) to help.
