# AI Guard SafeZone (Minecraft Bedrock)

This repository contains the source for a Bedrock Behavior Pack.

## Files
- `manifest.json`: pack manifest and Script API dependency.
- `scripts/main.js`: chat commands, saved zone corners, hostile-mob handling, and guarded PvP cancellation.

## Commands
- `!guard pos1` — save the first corner at your current position.
- `!guard pos2` — save the second corner.
- `!guard on` — enable the zone.
- `!guard off` — disable the zone.
- `!guard status` — show current status.

## Important compatibility note
The script uses the `@minecraft/server` 2.0.0 API. The cancellable `world.beforeEvents.entityHurt` hook is feature-checked; if the installed game API does not expose it, the mob handling and zone commands can still load but player-damage blocking will not be active. This source has not yet been runtime-tested in the user's Minecraft 26.33 installation.

## Packaging
Zip the contents of this folder (not the enclosing folder) so that `manifest.json` is at the archive root, then rename the ZIP to `.mcpack`.


## Version 1.0.1
- Command processing is deferred out of the read-only chat event.
- The safe zone is tied to the dimension where it was created.
- Player damage is cancelled inside the active zone.
- Hostile mobs are moved outside the zone on a periodic check.

Runtime behavior still needs to be tested in Minecraft Bedrock.
