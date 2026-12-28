# Mani AI Guard – SafeZone (Minecraft Bedrock)

A script-based Behavior Pack for Minecraft Bedrock.

## Commands
- `/mani:guard help` — show commands.
- `/mani:guard pos1` — save the first corner at the player's current block.
- `/mani:guard pos2` — save the opposite corner.
- `/mani:guard on` — enable protection after both corners are set.
- `/mani:guard off` — disable protection.
- `/mani:guard status` — show saved bounds and state.
- `/mani:guard clear` — clear the saved zone.
- Main route: `/mani:guard status` (custom Script API command).
- Alternative route: `/scriptevent mani:guard status` (requires cheats).

## Behavior
- The zone is a 3D cuboid and is saved as a world dynamic property.
- All damage to players inside the active zone is cancelled.
- Entities in the monster family found inside the zone are moved to the nearest outside edge. Teleports are skipped if the destination is blocked.
- The zone applies only in the dimension where it was created.

## Compatibility and testing
- The manifest uses the stable `@minecraft/server` 2.1.0 API needed for custom commands.
- Commands are registered during `system.beforeEvents.startup`; this avoids depending on the pre-release `world.beforeEvents.chatSend` event.
- Use `/mani:guard help` in chat to see the available actions.
- GitHub Actions packaging success only confirms archive creation. The pack still requires in-game testing on Minecraft Bedrock 26.33; damage cancellation and mob movement must be verified there.
