# Route Studio

[Open the editor](https://nearbycoder.github.io/uprift/play/?mode=creator) or pause a shared challenge and select **Edit route**. Changes stay on this device unless you share them.

## My routes

**My routes** lists saved designs with titles, piece counts and dates. Choose a title to reopen it. The editor restores the last saved design when you visit without a shared link. Older single drafts stay accessible.

Templates, imported files and links open in **Preview**. The first edit saves a separate project. **Save route** keeps a preview unchanged. **Save a copy** duplicates the open project before you experiment. Undo and redo apply to the current design. If a second tab edits an older version, its next edit saves a separate copy.

The trash button asks you to confirm before deleting a draft. Clearing site data also removes saved designs. If storage is full or unavailable the editor marks the project **Session only**. Download the route before closing the tab. The downloaded JSON can be imported in another browser.

## Build a delivery

1. Choose **Blank** for a start, one landing and a goal. **Yard** loads a copy of Signal Yard. **Generate** creates a seeded group of interconnected obstacles.
2. Click a piece in the scene or use the selection list. The focus control frames the chosen piece. Drag to orbit, use the wheel for distance and WASD to pan. In the default keyboard layout E raises the camera and Q lowers it.
3. **Add** creates a roof. **Clone** keeps the shape and motion. In **Piece library**, set a direction relative to the selected piece and an edge-to-edge gap. Pick a thumbnail. Try a girder followed by a moving tram. Undo and redo keep up to 55 previous edits in this session.
4. Set dimensions, yaw, material and motion. Place a **Save** roof at the start and select **Spawn here** with the camera facing the first jump. Set the last landing to **Goal**. Land on that surface to finish.
5. Give the main route positive consecutive markers starting at 1. Leave alternate routes at zero. The numbers guide arrows, Align and the test pilot. They do not force a player to collect every marker.
6. Check the graph, test jumps, then try the course yourself. **Run** opens the route in Training. Pause and choose **Edit route** to see the recorded path in the editor.

## Reading the scene

The selected volume has a bright outline. Cyan outlines show estimated jumps from that surface. Red identifies an accessible surface with no estimated path back to a goal. The graph considers dimensions, oriented footprint, rise, gaps, lift travel and available reach. It does not prove that every edge is safe at every phase.

**Test jump** tries three different takeoff margins in a separate simulation. **Test route** drives a courier from the authored start without resets. It follows the marked sequence, or searches for a lower-risk candidate chain across unmarked geometry. The pass criterion is ground contact on the goal. The display follows the run and draws the path on completion. Select **Stop pilot** to interrupt the attempt. This driver can miss manual wall, grab or swing combinations.

## Geometry reference

- Coordinates are metres relative to the course origin. X and Z locate the centre. Y is the top. Width, height and depth are full dimensions. Yaw is radians around Y. The local forward direction at zero yaw is negative Z.
- Slope X and Z express change in height per unit distance. For a straight horizontal rail keep one of the two horizontal dimensions narrow. A bar is suspended at its grip height. The top of a rope is the pivot.
- Motion uses the solver clock. Travel is displacement in metres for linear motion, a rotation multiplier for a turntable, belt speed for a conveyor and the pre-collapse hold time for a breakaway. Period is seconds. Phase is radians.
- Use matching tags on a key and a gate to trigger a bridge. Keep these separate from the numbered main route. Compare the moving scene with its editable rest position.
- The version 1 file accepts 1 to 180 pieces, a spawn and a title of up to 44 characters. Axis coordinates must be between −300 and 300 m. A file stores structured numbers, never executable scripts.

## Share or keep a copy

**Download route** writes JSON. **Import route** validates the structure and ranges. **Copy play link** compresses a complete course into the link fragment. A very long design may work better as a file. **Share a challenge** prepares a draft for a public GitHub issue. You decide whether to submit it. The site reads public routes only on request. See [privacy and sharing](privacy.md).

Try [Switchback Express](https://nearbycoder.github.io/uprift/play/?challenge=switchback), [Last Train East](https://nearbycoder.github.io/uprift/play/?challenge=turntable) or [Shatterproof](https://nearbycoder.github.io/uprift/play/?challenge=shards) for examples. For development see [route encoding and survey](../editor/route.ts), [the pilot](../editor/playtest.ts), [presets](../editor/kit.ts) and [featured courses](../game/modes/featured.ts).
