# Mani AI Guard – SafeZone (Minecraft Bedrock)

A script-based Behavior Pack for Minecraft Bedrock.

## Commands
- `!guard help` — show commands.
- `!guard pos1` — save the first corner at the player's current block.
- `!guard pos2` — save the opposite corner.
- `!guard on` — enable protection after both corners are set.
- `!guard off` — disable protection.
- `!guard status` — show saved bounds and state.
- `!guard clear` — clear the saved zone.
- Alternative route: `/scriptevent mani:guard status` (requires cheats).

## Behavior
- The zone is a 3D cuboid and is saved as a world dynamic property.
- All damage to players inside the active zone is cancelled.
- Entities in the monster family found inside the zone are moved to the nearest outside edge. Teleports are skipped if the destination is blocked.
- The zone applies only in the dimension where it was created.

## Compatibility and testing
- Manifest dependency remains `@minecraft/server` 2.0.0 to avoid raising the required API level without a confirmed mapping for the user's exact game build.
- The chat command listener uses the cancellable `world.beforeEvents.chatSend` event and defers command work to the next tick.
- GitHub Actions packaging success only confirms archive creation. The pack still requires in-game testing on Minecraft Bedrock 26.33; damage cancellation and mob movement must be verified there.
