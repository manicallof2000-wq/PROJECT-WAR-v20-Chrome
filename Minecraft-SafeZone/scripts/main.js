import { world, system } from "@minecraft/server";

const VERSION = "1.0.21";
const PREFIX = "§6[BANNA]§r ";
const ZONE = [
  { x: -51, z: 131 },
  { x: 74, z: 131 },
  { x: 74, z: 154 },
  { x: 51, z: 154 }
];
const DIMENSION_ID = "minecraft:overworld";
const EDGE_EPSILON = 0.000001;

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

// A player counts as standing on bedrock when the block directly
// beneath their feet is bedrock.
function isStandingOnBedrock(player) {
  try {
    const p = player.location;
    const blockY = Math.floor(p.y - 0.05);
    const block = player.dimension.getBlock({
      x: Math.floor(p.x),
      y: blockY,
      z: Math.floor(p.z)
    });
    return block?.typeId === "minecraft:bedrock";
  } catch {
    return false;
  }
}

// A player standing on bedrock is protected from ALL damage sources,
// including mobs, projectiles, and other players. Also prevent a player
// standing on bedrock from damaging another player. Away from bedrock,
// player-vs-player damage remains normal.
world.beforeEvents.entityHurt.subscribe((event) => {
  try {
    const victim = event.hurtEntity;
    const attacker = event.damageSource?.damagingEntity;

    if (victim.typeId === "minecraft:player" &&
        isStandingOnBedrock(victim)) {
      event.cancel = true;
      return;
    }

    if (victim.typeId === "minecraft:player" &&
        attacker?.typeId === "minecraft:player" &&
        isStandingOnBedrock(attacker)) {
      event.cancel = true;
    }
  } catch {
    // Ignore entities that become invalid during the event.
  }
});

// Players and wolves (including tamed dogs) are exempt from removal.
// Every other living entity inside the saved area is removed.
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
      event.player.sendMessage(PREFIX + "محافظت بدراک فعال است. نسخه " + VERSION);
      event.player.sendMessage(PREFIX + "روی بدراک PvP خاموش است؛ روی بقیه بلاک‌ها عادی است.");
    } catch {}
  });
});

world.afterEvents.entitySpawn.subscribe((event) => {
  removeIfNotExempt(event.entity);
});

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
