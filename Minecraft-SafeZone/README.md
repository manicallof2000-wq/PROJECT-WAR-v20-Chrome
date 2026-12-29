# King SafeZone — Minecraft Bedrock

A script-based Behavior Pack for Minecraft Bedrock 26.33.

## Automatic behavior
- The saved four-point horizontal polygon is monitored automatically every tick; there is no on/off command.
- Every living entity inside the polygon is removed, including hostile mobs and harmless animals.
- Players and wolves (including tamed dogs) are exempt and are never removed by the zone.
- Damage to players inside the polygon is cancelled.
- Block placement, block breaking, and ordinary item use remain enabled.
- The polygon is checked in the Overworld and applies at every height.

## Saved horizontal vertices
- (-51, 131)
- (74, 131)
- (74, 154)
- (51, 154)

These are X/Z coordinates; Y is not used to define the horizontal polygon.

## Compatibility
- Manifest dependency: `@minecraft/server` 2.8.0
- Minimum engine version declared: 1.26.33

## Testing status
The package build validates the archive and script syntax only. It does not run Minecraft; in-game behavior still needs testing in Bedrock 26.33.
