# Signal roofs

Every district has a second route around the far corner of its seventh sector. The gold tile at the turn shows two dark chevrons. Look toward the route and use Align to face the first landing. You can return to the main street without climbing the signal house.

For the seal, reach the terrace and hold Grab while moving toward the gold ladder. Pull up onto the roof. To return, look down along the arrow, run off toward the low platform and tap Slide just before landing. Follow the remaining gold tiles. The full detour adds nine landings and one signal roof to the same physical map.

Each link opens the real route in a practice replay. Select **Try here** at any point. On an Xbox controller, use **LB / RB** to change chapters, **D-pad up** to retry and **D-pad right** to return to the replay. Find the seal in a regular campaign run to save the letter. The first and last seals award patches. Practice leaves the campaign untouched.

| District | Gold turnoff | Practice route |
| --- | ---: | --- |
| Ground District | 183 m | [Ten Past Ten](https://nearbycoder.github.io/uprift/play/?demo=signal-1) |
| Construction Spine | 495 m | [The Red Gantry](https://nearbycoder.github.io/uprift/play/?demo=signal-2) |
| Hanging City | 807 m | [Cinema 409](https://nearbycoder.github.io/uprift/play/?demo=signal-3) |
| Mechanical Expanse | 1,119 m | [The Bell Foundry](https://nearbycoder.github.io/uprift/play/?demo=signal-4) |
| Green Overgrowth | 1,431 m | [Winterglass](https://nearbycoder.github.io/uprift/play/?demo=signal-5) |
| Transit Graveyard | 1,743 m | [Terminus West](https://nearbycoder.github.io/uprift/play/?demo=signal-6) |
| Storm Belt | 2,055 m | [The Storm Lantern](https://nearbycoder.github.io/uprift/play/?demo=signal-7) |
| Observatory | 2,367 m | [The Brass Meridian](https://nearbycoder.github.io/uprift/play/?demo=signal-8) |
| Impossible Gardens | 2,679 m | [Hanging Spring](https://nearbycoder.github.io/uprift/play/?demo=signal-9) |
| Final Horizon | 2,991 m | [Paper Fleet](https://nearbycoder.github.io/uprift/play/?demo=signal-10) |

## Changing a route

The [district chart](../engine/src/world/landmarks.blood) places the supports, moving machinery, ladder and signal roof in local coordinates. The main street keeps its existing IDs and motion phases. [Direction markers](../worlds/landmarks.ts) and the [lesson driver](../game/movement/signal-line.ts) use the destination ID during streaming. [Bloodshot](../bloodshot/uprift/landmarks.blood) produces the architectural kit. See [assets](assets.md) for the build process and [testing](testing.md) for camera angles and replay checks.
