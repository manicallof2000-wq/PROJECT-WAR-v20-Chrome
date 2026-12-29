# BANNA — Minecraft Bedrock

A script-based Behavior Pack for Minecraft Bedrock 26.33.

## Automatic behavior
- A player standing directly on bedrock is protected from all damage sources, including mobs, projectiles, and other players.
- A player standing on bedrock cannot damage another player.
- PvP works normally when both players are standing on any non-bedrock block.
- The bedrock protection is automatic and has no on/off switch.
- In the saved Overworld polygon, players and wolves are exempt from removal; other living entities are removed.
- The saved polygon is checked at every height.

## Saved horizontal vertices
- (-51, 131)
- (74, 131)
- (74, 154)
- (51, 154)

## Compatibility
- Minecraft Bedrock 1.26.33 (26.33)
- Manifest dependency: `@minecraft/server` 2.8.0

## Testing status
The source and manifest were updated in GitHub for version 1.0.21. The package still needs an in-game test in Bedrock 26.33; this change is not claimed to be runtime-tested.
