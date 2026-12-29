import { world, system } from "@minecraft/server";

const VERSION = "1.0.17";
const PREFIX = "§6[King]§r ";
const ZONE = [
  { x: -51, z: 131 },
  { x: 74, z: 131 },
  { x: 74, z: 154 },
  { x: 51, z: 154 }
];
const DIMENSION_ID = "minecraft:overworld";

function isInside(location) {
  const x = location.x;
  const z = location.z;
  let inside = false;
  for (let i = 0, j = ZONE.length - 1; i < ZONE.length; j = i++) {
    const a = ZONE[i];
    const b = ZONE[j];
    const crosses = ((a.z > z) !== (b.z > z)) &&
      (x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x);
    if (crosses) inside = !inside;
  }
  return inside;
}

// Players and wolves (including tamed dogs) are always exempt.
// Other living entities, including hostile mobs and harmless animals,
// are removed when they enter the protected polygon.
function removeIfNotExempt(entity) {
  try {
    if (!entity || entity.typeId === "minecraft:player" ||
        entity.typeId === "minecraft:wolf") return;
    if (entity.dimension.id !== DIMENSION_ID) return;
    if (!isInside(entity.location)) return;
    if (!entity.getComponent("minecraft:health")) return;
    entity.kill();
  } catch {
    // Entities can become invalid between detection and removal.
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

// Protect players from damage while they are inside the zone.
world.beforeEvents.entityHurt.subscribe((event) => {
  const victim = event.hurtEntity;
  if (victim.typeId !== "minecraft:player") return;
  if (victim.dimension.id !== DIMENSION_ID) return;
  if (isInside(victim.location)) event.cancel = true;
});

// Catch entities that spawn directly inside the protected zone.
world.afterEvents.entitySpawn.subscribe((event) => {
  removeIfNotExempt(event.entity);
});

// Also catch entities that walk or are brought into the zone.
// One-tick interval keeps detection responsive.
system.runInterval(() => {
  try {
    const dimension = world.getDimension(DIMENSION_ID);
    for (const entity of dimension.getEntities()) {
      removeIfNotExempt(entity);
    }
  } catch {
    // Retry on the next tick if the dimension is temporarily unavailable.
  }
}, 1);
