# King SafeZone — Minecraft Bedrock

A script-based Behavior Pack for Minecraft Bedrock 26.33.

## Automatic behavior
- The saved four-point horizontal polygon is monitored automatically; there is no on/off command.
- Hostile entities in the `monster` family inside the polygon are detected and repeatedly offered several candidate positions outside it.
- Damage to players inside the polygon is cancelled.
- Block placement, block breaking, and ordinary item use are not blocked by this pack, so building remains possible.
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
GitHub Actions confirms only that the .mcpack archive was packaged. It does not run Minecraft or prove in-game mob movement. Test the pack in Minecraft Bedrock 26.33 and report the in-game diagnostic message if a mob remains inside. Teleport attempts can fail when candidate positions are blocked or their chunks are not loaded.
