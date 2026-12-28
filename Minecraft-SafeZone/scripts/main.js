import { world, system } from "@minecraft/server";

const KEY = "ai_guard_safezone_v1";
const PREFIX = "§b[AI Guard]§r ";
const DIMENSIONS = [
  { id: "minecraft:overworld", key: "overworld" },
  { id: "minecraft:nether", key: "nether" },
  { id: "minecraft:the_end", key: "the_end" }
];

function loadZone() {
  try {
    const raw = world.getDynamicProperty(KEY);
    if (!raw) return null;
    const zone = JSON.parse(raw);
    if (!zone || typeof zone !== "object") return null;
    return zone;
  } catch {
    return null;
  }
}

function saveZone(zone) {
  world.setDynamicProperty(KEY, JSON.stringify(zone));
}

function inside(point, zone) {
  return point.x >= zone.min.x && point.x <= zone.max.x &&
    point.y >= zone.min.y && point.y <= zone.max.y &&
    point.z >= zone.min.z && point.z <= zone.max.z;
}

function tell(player, message) {
  try {
    player.sendMessage(PREFIX + message);
  } catch {
    // Player may have left the world.
  }
}

function buildBounds(zone) {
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
}

function handleCommand(player, message) {
  const args = message.trim().toLowerCase().split(/\s+/);
  const action = args[1] ?? "help";
  let zone = loadZone();

  if (action === "pos1" || action === "pos2") {
    const point = {
      x: Math.floor(player.location.x),
      y: Math.floor(player.location.y),
      z: Math.floor(player.location.z)
    };
    zone ??= { enabled: false, p1: null, p2: null, dimensionId: player.dimension.id };
    zone.enabled = false;
    zone.dimensionId = player.dimension.id;
    zone[action] = point;
    if (zone.p1 && zone.p2) buildBounds(zone);
    saveZone(zone);
    tell(player, action.toUpperCase() + " ثبت شد: " + point.x + ", " + point.y + ", " + point.z);
    if (zone.p1 && zone.p2) tell(player, "هر دو گوشه ثبت شدند. برای فعال‌سازی: !guard on");
    return;
  }

  if (action === "on" || action === "off") {
    if (!zone?.p1 || !zone?.p2) {
      tell(player, "اول دو گوشه را با !guard pos1 و !guard pos2 مشخص کن.");
      return;
    }
    if (zone.dimensionId !== player.dimension.id) {
      tell(player, "برای تغییر وضعیت، وارد همان بُعدی شو که محدوده را در آن ساختی.");
      return;
    }
    buildBounds(zone);
    zone.enabled = action === "on";
    saveZone(zone);
    tell(player, zone.enabled ? "محافظت روشن شد." : "محافظت خاموش شد.");
    return;
  }

  if (action === "status") {
    if (!zone?.p1 || !zone?.p2) {
      tell(player, "هنوز محدوده‌ای ثبت نشده است.");
      return;
    }
    tell(player, (zone.enabled ? "محافظت روشن است. " : "محافظت خاموش است. ") +
      "بُعد: " + zone.dimensionId + " | از " +
      zone.min.x + "," + zone.min.y + "," + zone.min.z + " تا " +
      zone.max.x + "," + zone.max.y + "," + zone.max.z);
    return;
  }

  if (action === "clear") {
    saveZone({ enabled: false, p1: null, p2: null, dimensionId: player.dimension.id });
    tell(player, "محدوده پاک شد.");
    return;
  }

  tell(player, "دستورها: !guard pos1 | pos2 | on | off | status | clear");
}

// Startup diagnostic: confirms that the script module loaded in the world.
try {
  world.afterEvents.playerSpawn.subscribe((event) => {
    if (event.initialSpawn) {
      system.run(() => tell(event.player, "اسکریپت مود فعال شد. دستور آزمایش: /scriptevent mani:guard status"));
    }
  });
} catch (error) {
  // If this event is unavailable, the chat handler below can still run.
}

// Chat events are pre-release in some Bedrock API versions.
// Subscribe when available, but also provide the stable /scriptevent route.
for (const chatSignal of [world.afterEvents.chatSend, world.beforeEvents.chatSend]) {
  if (!chatSignal) continue;
  try {
    chatSignal.subscribe((event) => {
      const message = event.message.trim();
      if (!/^!guard(?:\s|$)/i.test(message)) return;
      if ("cancel" in event) event.cancel = true;
      const player = event.sender;
      system.run(() => {
        try {
          handleCommand(player, message);
        } catch (error) {
          tell(player, "خطا در اجرای دستور: " + String(error));
        }
      });
    });
  } catch {
    // This chat signal may not be enabled by the current API version.
  }
}

// Stable command route: /scriptevent mani:guard <action>
system.afterEvents.scriptEventReceive.subscribe((event) => {
  if (event.id !== "mani:guard") return;
  const player = event.sourceEntity ?? event.initiator;
  if (!player || player.typeId !== "minecraft:player") return;
  const action = (event.message || "help").trim();
  system.run(() => {
    try {
      handleCommand(player, "!guard " + action);
    } catch (error) {
      tell(player, "خطا در اجرای دستور: " + String(error));
    }
  });
});

// Cancel all damage to players while they are inside the active safe zone.
world.beforeEvents.entityHurt.subscribe((event) => {
  const zone = loadZone();
  if (!zone?.enabled || !zone.min || !zone.max) return;
  const victim = event.hurtEntity;
  if (victim?.typeId !== "minecraft:player") return;
  if (victim.dimension.id !== zone.dimensionId) return;
  if (inside(victim.location, zone)) event.cancel = true;
});

// Keep hostile mobs outside the zone. This checks only the dimension where
// the zone was created and uses the documented monster type family.
system.runInterval(() => {
  const zone = loadZone();
  if (!zone?.enabled || !zone.min || !zone.max || !zone.dimensionId) return;

  const dimensionInfo = DIMENSIONS.find((entry) => entry.id === zone.dimensionId);
  if (!dimensionInfo) return;

  let dimension;
  try {
    dimension = world.getDimension(dimensionInfo.key);
  } catch {
    return;
  }

  for (const entity of dimension.getEntities()) {
    try {
      if (entity.typeId === "minecraft:player") continue;
      const family = entity.getComponent("minecraft:type_family");
      if (!family?.hasTypeFamily("monster") || !inside(entity.location, zone)) continue;

      const p = entity.location;
      const candidates = [
        { x: zone.min.x - 2, y: p.y, z: p.z },
        { x: zone.max.x + 2, y: p.y, z: p.z },
        { x: p.x, y: p.y, z: zone.min.z - 2 },
        { x: p.x, y: p.y, z: zone.max.z + 2 }
      ];
      candidates.sort((a, b) =>
        Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)
      );

      entity.teleport(candidates[0], { dimension, checkForBlocks: false });
    } catch {
      // Ignore entities that unload or cannot be moved.
    }
  }
}, 10);
