import { world, system } from "@minecraft/server";

const VERSION = "1.0.16";
const PREFIX = "§6[King]§r ";
const ZONE = [
  { x: -51, z: 131 },
  { x: 74, z: 131 },
  { x: 74, z: 154 },
  { x: 51, z: 154 }
];
const DIMENSION_ID = "minecraft:overworld";
const CENTER = { x: 31.1419, z: 139.8581 };
let lastDiagnostic = "";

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

function reportOnce(message) {
  if (message === lastDiagnostic) return;
  lastDiagnostic = message;
  try { world.sendMessage(PREFIX + message); } catch {}
}

world.afterEvents.playerSpawn.subscribe((event) => {
  if (!event.initialSpawn) return;
  system.run(() => {
    try {
      event.player.sendMessage(PREFIX + "محافظت خودکار فعال است. نسخه " + VERSION);
      event.player.sendMessage(PREFIX + "ساخت‌وساز و گذاشتن بلوک در محدوده آزاد است.");
    } catch {}
  });
});

// Only player damage is cancelled. Block placement, block breaking,
// and normal item use are intentionally left enabled.
world.beforeEvents.entityHurt.subscribe((event) => {
  const victim = event.hurtEntity;
  if (victim.typeId !== "minecraft:player") return;
  if (victim.dimension.id !== DIMENSION_ID) return;
  if (isInside(victim.location)) event.cancel = true;
});

function makeExitCandidates(position) {
  const dx = position.x - CENTER.x;
  const dz = position.z - CENTER.z;
  const base = Math.atan2(dz, dx);
  const offsets = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.9, -1.9, Math.PI];
  const distances = [4, 8, 12, 16, 24, 32, 48, 64];
  const candidates = [];

  for (const distance of distances) {
    for (const offset of offsets) {
      const angle = base + offset;
      const candidate = {
        x: position.x + Math.cos(angle) * distance,
        y: position.y,
        z: position.z + Math.sin(angle) * distance
      };
      if (!isInside(candidate)) candidates.push(candidate);
    }
  }
  candidates.sort((a, b) =>
    Math.hypot(a.x - position.x, a.z - position.z) -
    Math.hypot(b.x - position.x, b.z - position.z)
  );
  return candidates;
}

system.runInterval(() => {
  let dimension;
  try {
    dimension = world.getDimension(DIMENSION_ID);
  } catch (error) {
    reportOnce("خطا در دسترسی به دنیای اصلی: " + String(error));
    return;
  }

  let monsters;
  try {
    monsters = dimension.getEntities({ families: ["monster"] });
  } catch (error) {
    reportOnce("خطا در شناسایی ماب‌ها: " + String(error));
    return;
  }

  let insideCount = 0;
  let movedCount = 0;
  let failedCount = 0;

  for (const entity of monsters) {
    try {
      const position = entity.location;
      if (!isInside(position)) continue;
      insideCount++;

      let moved = false;
      for (const destination of makeExitCandidates(position)) {
        try {
          if (entity.tryTeleport(destination, { dimension, checkForBlocks: true })) {
            moved = true;
            movedCount++;
            break;
          }
        } catch {
          // Try the next candidate if this destination is unavailable.
        }
      }
      if (!moved) failedCount++;
    } catch {
      failedCount++;
    }
  }

  if (insideCount > 0 && failedCount > 0) {
    reportOnce("گزارش ماب‌ها: داخل محدوده " + insideCount +
      "، منتقل‌شده " + movedCount + "، ناموفق " + failedCount +
      ". مقصدها ممکن است مسدود یا چانک مقصد بارگذاری‌نشده باشد.");
  } else if (insideCount > 0 && movedCount > 0) {
    reportOnce("گزارش ماب‌ها: " + movedCount + " ماب از محدوده خارج شد.");
  } else if (insideCount === 0) {
    lastDiagnostic = "";
  }
}, 20);
