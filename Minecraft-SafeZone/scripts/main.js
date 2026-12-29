import { world, system } from "@minecraft/server";

const VERSION = "1.0.19";
const PREFIX = "§6[bnaa]§r ";
const ZONE = [
  { x: -51, z: 131 },
  { x: 74, z: 131 },
  { x: 74, z: 154 },
  { x: 51, z: 154 }
];
const DIMENSION_ID = "minecraft:overworld";
const EDGE_EPSILON = 0.000001;

// Treat points on the border as protected too.
function isInside(location) {
  const x = location.x;
  const z = location.z;
  let inside = false;

  for (let i = 0, j = ZONE.length - 1; i < ZONE.length; j = i++) {
    const a = ZONE[i];
    const b = ZONE[j];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const cross = (x - a.x) * dz - (z - a.z) * dx;
    const withinSegment =
      x >= Math.min(a.x, b.x) - EDGE_EPSILON &&
      x <= Math.max(a.x, b.x) + EDGE_EPSILON &&
      z >= Math.min(a.z, b.z) - EDGE_EPSILON &&
      z <= Math.max(a.z, b.z) + EDGE_EPSILON;

    if (Math.abs(cross) <= EDGE_EPSILON && withinSegment) return true;

    const crosses = ((a.z > z) !== (b.z > z)) &&
      (x < (dx * (z - a.z)) / dz + a.x);
    if (crosses) inside = !inside;
  }
  return inside;
}

// Players and wolves (including tamed dogs) are exempt.
// Every other living entity inside the zone is removed.
function removeIfNotExempt(entity) {
  try {
    if (!entity || entity.typeId === "minecraft:player" ||
        entity.typeId === "minecraft:wolf") return;
    if (entity.dimension.id !== DIMENSION_ID) return;
    if (!isInside(entity.location)) return;
    if (!entity.getComponent("minecraft:health")) return;
    entity.kill();
  } catch {
    // The entity may have become invalid between detection and removal.
  }
}

world.afterEvents.playerSpawn.subscribe((event) => {
  if (!event.initialSpawn) return;
  system.run(() => {
    try {
      event.player.sendMessage(PREFIX + "محافظت خودکار فعال است. نسخه " + VERSION);
      event.player.sendMessage(PREFIX + "پلیرها و سگ‌ها مستثنا هستند؛ ساخت‌وساز آزاد است.");
    } catch {}
  });
});

// Players and wolves are protected from damage while inside the zone.
world.beforeEvents.entityHurt.subscribe((event) => {
  try {
    const victim = event.hurtEntity;
    if (victim.dimension.id !== DIMENSION_ID) return;
    if (victim.typeId !== "minecraft:player" &&
        victim.typeId !== "minecraft:wolf") return;
    if (isInside(victim.location)) event.cancel = true;
  } catch {
    // Ignore entities that become invalid during the event.
  }
});

// Remove entities as soon as they spawn inside the protected area.
world.afterEvents.entitySpawn.subscribe((event) => {
  removeIfNotExempt(event.entity);
});

// Also catch entities that walk or are brought into the zone.
// Scan every two ticks to reduce overhead while keeping detection responsive.
system.runInterval(() => {
  try {
    const dimension = world.getDimension(DIMENSION_ID);
    for (const entity of dimension.getEntities()) {
      removeIfNotExempt(entity);
    }
  } catch {
    // Retry on the next interval if the dimension is temporarily unavailable.
  }
}, 2);
