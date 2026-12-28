import { world, system } from "@minecraft/server";

const KEY = "ai_guard_safezone_v1";
const PREFIX = "§b[AI Guard]§r ";

function loadZone() {
  try {
    const raw = world.getDynamicProperty(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveZone(zone) {
  world.setDynamicProperty(KEY, JSON.stringify(zone));
}

function inside(p, z) {
  return p.x >= z.min.x && p.x <= z.max.x &&
    p.y >= z.min.y && p.y <= z.max.y &&
    p.z >= z.min.z && p.z <= z.max.z;
}

function tell(player, message) {
  player.sendMessage(PREFIX + message);
}

world.beforeEvents.chatSend.subscribe((ev) => {
  const message = ev.message.trim().toLowerCase();
  if (!message.startsWith("!guard")) return;
  ev.cancel = true;

  const player = ev.sender;
  const args = message.split(/\s+/);
  const action = args[1];
  let zone = loadZone();

  if (action === "pos1" || action === "pos2") {
    const point = {
      x: Math.floor(player.location.x),
      y: Math.floor(player.location.y),
      z: Math.floor(player.location.z)
    };
    zone ??= { enabled: false, p1: null, p2: null };
    zone[action] = point;
    saveZone(zone);
    tell(player, action.toUpperCase() + " ثبت شد: " + point.x + ", " + point.y + ", " + point.z);
    return;
  }

  if (action === "on" || action === "off") {
    if (!zone?.p1 || !zone?.p2) {
      tell(player, "اول دو گوشه را با !guard pos1 و !guard pos2 مشخص کن.");
      return;
    }
    zone.enabled = action === "on";
    zone.min = {
      x: Math.min(zone.p1.x, zone.p2.x),
      y: Math.min(zone.p1.y, zone.p2.y),
      z: Math.min(zone.p1.z, zone.p2.z)
    };
    zone.max = {
      x: Math.max(zone.p1.x, zone.p2.x),
      y: Math.max(zone.p1.y, zone.p2.y),
      z: Math.max(zone.p1.z, zone.p2.z)
    };
    saveZone(zone);
    tell(player, zone.enabled ? "محافظت روشن شد." : "محافظت خاموش شد.");
    return;
  }

  if (action === "status") {
    tell(player, zone?.enabled ? "محافظت روشن است." : "محافظت خاموش است.");
    return;
  }

  tell(player, "دستورها: pos1، pos2، on، off، status");
});

// Prevent player-caused damage while the victim is inside the active zone,
// when this server API version exposes the cancellable before-event.
const hurtBefore = world.beforeEvents.entityHurt;
if (hurtBefore?.subscribe) {
  hurtBefore.subscribe((ev) => {
    const zone = loadZone();
    if (!zone?.enabled || !zone.min || !zone.max) return;
    if (ev.hurtEntity?.typeId === "minecraft:player" &&
        ev.damageSource?.damagingEntity?.typeId === "minecraft:player" &&
        inside(ev.hurtEntity.location, zone)) {
      ev.cancel = true;
    }
  });
}

// Keep hostile mobs out by moving them just beyond the nearest horizontal edge.
system.runInterval(() => {
  const zone = loadZone();
  if (!zone?.enabled || !zone.min || !zone.max) return;

  for (const dimensionId of ["overworld", "nether", "the_end"]) {
    const dimension = world.getDimension(dimensionId);
    for (const entity of dimension.getEntities()) {
      if (entity.typeId === "minecraft:player") continue;
      const family = entity.getComponent("minecraft:type_family");
      if (!family?.hasTypeFamily("monster") || !inside(entity.location, zone)) continue;

      const p = entity.location;
      const candidates = [
        { x: zone.min.x - 2, z: p.z },
        { x: zone.max.x + 2, z: p.z },
        { x: p.x, z: zone.min.z - 2 },
        { x: p.x, z: zone.max.z + 2 }
      ];
      candidates.sort((a, b) =>
        Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)
      );
      try {
        entity.teleport(
          { x: candidates[0].x + 0.5, y: p.y, z: candidates[0].z + 0.5 },
          { dimension }
        );
      } catch {
        // Some entities cannot be teleported; skip them safely.
      }
    }
  }
}, 20);
