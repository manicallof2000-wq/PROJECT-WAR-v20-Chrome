import { world, system } from "@minecraft/server";

const VERSION = "1.0.15";
const PREFIX = "§6[King]§r ";
const ZONE = [
  { x: -51, z: 131 },
  { x: 74, z: 131 },
  { x: 74, z: 154 },
  { x: 51, z: 154 }
];
const DIMENSION_ID = "minecraft:overworld";

// Ray-casting point-in-polygon test. Protection covers the full height
// above and below the saved horizontal four-point area.
function isInside(location) {
  const x = location.x;
  const z = location.z;
  let inside = false;

  for (let i = 0, j = ZONE.length - 1; i < ZONE.length; j = i++) {
    const a = ZONE[i];
    const b = ZONE[j];
    const crosses = ((a.z > z) !== (b.z > z)) &&
      (x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x);
    if (crosses) inside = !inside;
  }
  return inside;
}

// There is deliberately no on/off command or toggle.
// The protection is active automatically whenever this pack is loaded.
try {
  world.afterEvents.playerSpawn.subscribe((event) => {
    if (event.initialSpawn) {
      system.run(() => {
        try {
          event.player.sendMessage(PREFIX + "محافظت دائمی محدوده فعال است. نسخه " + VERSION);
        } catch {}
      });
    }
  });
} catch (error) {
  // Protection event registration below is independent of the welcome message.
}

try {
  world.beforeEvents.entityHurt.subscribe((event) => {
    const victim = event.hurtEntity;
    if (victim?.typeId !== "minecraft:player") return;
    if (victim.dimension.id !== DIMENSION_ID) return;
    if (isInside(victim.location)) event.cancel = true;
  });
} catch (error) {
  // If the game API does not expose this event, the script cannot protect damage.
}

// Keep hostile mobs outside the protected polygon.
system.runInterval(() => {
  let dimension;
  try {
    dimension = world.getDimension(DIMENSION_ID);
  } catch {
    return;
  }

  let monsters;
  try {
    monsters = dimension.getEntities({ families: ["monster"] });
  } catch {
    return;
  }

  for (const entity of monsters) {
    try {
      const p = entity.location;
      if (!isInside(p)) continue;
      const candidates = [
        { x: -53, y: p.y, z: p.z },
        { x: 76, y: p.y, z: p.z },
        { x: p.x, y: p.y, z: 129 },
        { x: p.x, y: p.y, z: 156 },
        { x: -53, y: p.y, z: 129 },
        { x: -53, y: p.y, z: 156 },
        { x: 76, y: p.y, z: 129 },
        { x: 76, y: p.y, z: 156 }
      ];
      candidates.sort((a, b) =>
        Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)
      );

      // Try every outside position. A blocked nearest point must not stop
      // the mob from being moved to another available exit.
      for (const destination of candidates) {
        try {
          const moved = entity.tryTeleport(destination, { dimension, checkForBlocks: true });
          if (moved === true) break;
        } catch {}
      }
    } catch {}
  }
}, 20);
