# Controls and first climb

[Start in Training](https://nearbycoder.github.io/uprift/play/?mode=yard&training) · [Open Xbox controls](https://nearbycoder.github.io/uprift/play/?mode=yard&controls=gamepad) · [Open touch settings](https://nearbycoder.github.io/uprift/play/?mode=yard&controls=touch)

Use **Pause → Settings → Controls** to switch layouts and edit bindings. Settings are stored in this browser. The HUD follows the device you use. You can change devices mid-run.

## Default bindings

| Action | Keyboard and mouse | Xbox layout | Touch |
| --- | --- | --- | --- |
| Move | W A S D | Left stick | Left stick area |
| Look | Mouse or arrows | Right stick | Swipe the view |
| Jump | Space or captured left mouse | A | Jump |
| Parkour and grab | E or right mouse | X | Grab |
| Sprint | Shift | RT | Run or push beyond the ring |
| Slow down and aim | Q | LT | Slow |
| Crouch, slide or roll | C or Ctrl | B | Slide |
| Trick | F | Y | Flip |
| Dive | X | RB | Dive |
| Align to the next route marker | Z or middle mouse | Left stick click | Align |
| Change shoulder | B | LB | Pause → Shoulder |
| First person | V | Right stick click | Pause → First person |
| Pause | Escape | Menu | Pause icon |
| Move guide | Tab | D-pad left | Gamepad icon |
| Replay | L | D-pad right | Pause → Instant replay |
| Photo mode | P | View | Camera icon |
| Return or restart | R | D-pad up | Pause → Return or Restart |
| Training anchor | T | D-pad down | Pause → Anchor |
| Camera distance | Wheel | Camera settings | Camera settings |
| Fullscreen | F11 or screen icon | Pause → Settings → Graphics | Fullscreen icon |
| HUD visibility | H | Stream tools | Stream tools |
| Debug display | Backquote | Pause → Physics lab | Pause → Physics lab |

**Return** goes to your most recent allowed landing. Merciless, Iron, Speedrun, Daily and Ghost attempts restart when the retry binding is used. Choose the mode and difficulty before setting out. Speedrun time includes pauses. Changing catch assistance applies to the next run.

## Your first five minutes

1. Move forward along the arrows and hold Grab as you reach the crates. At speed, the courier plants both hands and carries their momentum over. Approach slowly to try a safer vault.
2. Take off near the edge. Hold Jump to keep rising. Ease off Sprint and use Slow to reduce your approach speed before a narrow landing.
   If you come up short on a beam, use **Q + E** or **LT + X** in the air to plant on top. On touch, tap **Slow** and hold **Grab**. Tap Slow again when you want to run.
3. If the next roof looks too high, hold Grab into it. Keep holding to pull up. Release and move sideways to shimmy, or tap Slide to drop.
4. Follow the arrows around the turn. Run, jump and hold Grab at the yellow bar. Press Jump as you rise through the far side of the swing. The longer outside route also leads to the next roof.
5. Climb the ladder, use Slow on the beam and ride the moving pads to 14 m. In The Ascent, this is the entrance to the rest of the city. In Signal Yard, it is the finish.

Open **Move guide** and choose [Signal Yard](https://nearbycoder.github.io/uprift/play/?demo=yard), [Crane shortcut](https://nearbycoder.github.io/uprift/play/?demo=lift), [Archive shortcut](https://nearbycoder.github.io/uprift/play/?demo=archive) or [Roof to roll](https://nearbycoder.github.io/uprift/play/?demo=signal-1). Arrows or **LB / RB** step between moves. The input strip follows the current device and bindings.

Drag the replay slider to pause on a frame. Choose **Try here** to practice with the exact velocity, platform and grip from that frame. Move, jump or grab to start. **R**, **D-pad up** or **Retry** repeats the takeoff. **L**, **D-pad right** or **Replay** goes back to the recording. Your own instant replay works the same way. Practice actions never update progress or post a result. Speedrun time still includes time spent off the course.

To practice a [signal roof](landmarks.md), open **Logbook → Districts**, choose a district and select **Practice this route**. Use Back to return to the same district.

In Training, stand on a fixed surface and set an anchor before attempting a trick. Look for a projecting arc and a landing indicator. The forecast estimates the initial jump. A later wall catch, flip or change in steering can change the result.

## Xbox controller

![UPRIFT controller response and button layout](images/xbox.png)

1. Connect a standard-layout controller over Bluetooth or USB. Focus the play page and press a button. Some browsers hide the device until that first press.
2. Use the D-pad or left stick to move between menu items. A selects, B goes back and Menu pauses. LB and RB change tabs. Use left and right on a slider.
3. Open **Test inputs**. Sticks move in the illustration, the triggers report pressure and buttons light up as you use them. The tester isolates button presses from the game. The white rings show the physical sticks. The lime dots show what the game receives after the orange dead zones and response curves. Use Menu or the on-screen control to leave the test.
4. To remap, choose an action and press the desired button. You can also click or tap the new button on the drawing with no controller connected. An existing assignment swaps with it. Menu stays available. **Bumper Jump** puts Jump on LB, Grab on RB, shoulder swap on A and Dive on X so the right thumb can stay on the camera.
5. If the camera or runner moves on its own, open **Test inputs** and rest both sticks. Tap **Calibrate** or hold View for one second. A short sample estimates drift and saves both dead zones. Moving a stick cancels the sample. You can also adjust the sliders manually. On short landscape displays, use **Tuning**. **Vibrate** sends a short pulse on compatible hardware when vibration is enabled.

Losing the active gamepad pauses play. Prompts for controllers with other labels still follow the Xbox layout. Browser gamepad APIs expose standard button positions. An uncommon or unmapped device may need an OS mapping.

## Mouse and keyboard

Click the canvas to capture the pointer. Escape releases it. If pointer lock is unavailable, drag to look or use the arrow keys. Click an action in the keyboard layout and press a new key or mouse button to change it. Escape cancels the change. The browser or OS can reserve shortcuts.

## Touch

Keep one thumb on the movement pad and use the other to look or act. Dragging from Grab to Jump, Jump to Grab or Slide to Jump keeps the first action held until you lift your thumb. You can also hold actions with separate fingers. Run and Slow are toggles.

Choose the mirrored layout, control size, opacity, camera swipe speed and outer-ring sprint under **Touch**. On small screens try landscape orientation and the Performance graphics preset. Fullscreen support depends on the browser.

## Comfort, storage and troubleshooting

- In **Camera**, change sensitivity, shoulder offset, follow distance, field of view and vertical inversion. Turn off speed-sensitive FOV and motion blur, choose a steady horizon and reduce shake. In **Graphics**, turn off lightning flashes if appropriate.
- **Camera → Follow route turns** is off by default. On assisted runs it gently rotates toward the next marked roof when you land. Manual look cancels the turn. Leaving the platform stops it, so steering stays under your control in the air.
- **Align** works even with assistance off. Press **Z**, click the left stick or tap **Align**. In midair it uses the route from your takeoff. During a longer fall it looks for a lower platform within steering or grab range. It changes camera direction only.
- **Gameplay** can hide guidance, turn on high contrast, simplify the HUD and show or hide the timer, altitude and falls. Changing quality reloads the game. Pause on a safe roof first.
- For a black screen or a WebGPU failure, [try the light WebGL 2 build](https://nearbycoder.github.io/uprift/play/?gl&q=0). Check hardware acceleration, WebAssembly and current browser graphics support.
- The browser may require a tap, click or key press before sound can begin. If it stays silent, check both the tab and the Audio settings.
- An installed offline copy is tied to this browser and website. Bookmark the play page. Private browsing and storage eviction can remove local data. Export important runs and routes. See [storage and privacy](privacy.md).
- To report a problem, give the [issue tracker](https://github.com/nearbycoder/uprift/issues) the region, height, mode, assistance, browser, device and input sequence. Never include account tokens.
