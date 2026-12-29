import { world, system, CustomCommandParamType, CommandPermissionLevel, CustomCommandStatus } from "@minecraft/server";

const VERSION = "1.0.11";
const KEY = "king_safezone_v1";
const PREFIX = "§6[King]§r ";
const DIMENSIONS = new Set(["minecraft:overworld", "minecraft:nether", "minecraft:the_end"]);

function tell(player, message) {
  try { player.sendMessage(PREFIX + message); } catch {}
}

function loadZone() {
  try {
    const raw = world.getDynamicProperty(KEY);
    if (typeof raw !== "string" || !raw.length) return null;
    const zone = JSON.parse(raw);
    if (!zone || typeof zone !== "object") return null;
    return zone;
  } catch { return null; }
}

function saveZone(zone) {
  world.setDynamicProperty(KEY, JSON.stringify(zone));
}

function buildBounds(zone) {
  const points = Array.isArray(zone?.points) && zone.points.length >= 4
    ? zone.points
    : (zone?.p1 && zone?.p2 ? [zone.p1, zone.p2] : null);
  if (!points) return false;
  zone.min = {
    x: Math.min(...points.map(p => p.x)),
    y: Math.min(...points.map(p => p.y)),
    z: Math.min(...points.map(p => p.z))
  };
  zone.max = {
    x: Math.max(...points.map(p => p.x)),
    y: Math.max(...points.map(p => p.y)),
    z: Math.max(...points.map(p => p.z))
  };
  return true;
}

function ensureDefaultZone() {
  let zone = loadZone();
  if (zone) return zone;
  zone = {
    enabled: true,
    dimensionId: "minecraft:overworld",
    points: [
      { x: -51, y: 71, z: 131 },
      { x: 74, y: 71, z: 131 },
      { x: 74, y: 71, z: 154 },
      { x: 51, y: 71, z: 154 }
    ],
    p1: null,
    p2: null
  };
  buildBounds(zone);
  saveZone(zone);
  return zone;
}

function isInside(location, zone) {
  if (!zone?.min || !zone?.max) return false;
  const x = Math.floor(location.x);
  const y = Math.floor(location.y);
  const z = Math.floor(location.z);
  return x >= zone.min.x && x <= zone.max.x &&
    y >= zone.min.y && y <= zone.max.y &&
    z >= zone.min.z && z <= zone.max.z;
}

function help(player) {
  tell(player, "دستورها: /king:guard help | pos1 | pos2 | on | off | status | clear");
}

function handleCommand(player, rawMessage) {
  const message = String(rawMessage ?? "").trim();
  const match = /^[!/]?(?:king:)?guard(?:\s+(.*))?$/i.exec(message);
  if (!match) return;
  const action = (match[1] || "help").trim().toLowerCase().split(/\s+/)[0];
  let zone = loadZone();

  if (action === "help") { help(player); return; }

  if (action === "pos1" || action === "pos2") {\n    if (zone?.points) zone.points = null;
    const point = {
      x: Math.floor(player.location.x),
      y: Math.floor(player.location.y),
      z: Math.floor(player.location.z)
    };
    if (!zone || zone.dimensionId !== player.dimension.id) {
      zone = { enabled: false, p1: null, p2: null, dimensionId: player.dimension.id };
    }
    zone.enabled = false;
    zone.dimensionId = player.dimension.id;
    zone[action] = point;
    buildBounds(zone);
    saveZone(zone);
    tell(player, action.toUpperCase() + " ثبت شد: " + point.x + ", " + point.y + ", " + point.z);
    if (zone.p1 && zone.p2) tell(player, "هر دو گوشه ثبت شدند. برای فعال‌سازی /king:guard on را بزن.");
    else tell(player, "حالا به گوشهٔ مقابل برو و !guard " + (action === "pos1" ? "pos2" : "pos1") + " را بزن.");
    return;
  }

  if (action === "status") {
    if (!zone) { tell(player, "هنوز محدوده‌ای ثبت نشده است."); return; }
    if (!buildBounds(zone)) { tell(player, "فقط یک گوشه ثبت شده؛ گوشهٔ دوم را هم مشخص کن."); return; }
    saveZone(zone);
    tell(player, (zone.enabled ? "محافظت روشن است. " : "محافظت خاموش است. ") +
      "بُعد: " + zone.dimensionId + " | از " +
      zone.min.x + "," + zone.min.y + "," + zone.min.z + " تا " +
      zone.max.x + "," + zone.max.y + "," + zone.max.z);
    return;
  }

  if (action === "on" || action === "off") {
    if (!zone?.p1 || !zone?.p2) {
      tell(player, "اول دو گوشه را با /king:guard pos1 و /king:guard pos2 مشخص کن.");
      return;
    }
    if (zone.dimensionId !== player.dimension.id) {
      tell(player, "برای تغییر وضعیت وارد همان بُعدی شو که محدوده را ساختی.");
      return;
    }
    buildBounds(zone);
    zone.enabled = action === "on";
    saveZone(zone);
    tell(player, zone.enabled ? "محافظت روشن شد." : "محافظت خاموش شد.");
    return;
  }

  if (action === "clear") {
    saveZone({ enabled: false, p1: null, p2: null, min: null, max: null, dimensionId: player.dimension.id });
    tell(player, "محدوده پاک شد.");
    return;
  }

  tell(player, "دستور ناشناخته است. برای راهنما /king:guard help را بزن.");
}

let commandRegistrationStatus = "در انتظار ثبت فرمان";

// Startup confirmation reports both script loading and custom-command registration.
try {
  world.afterEvents.playerSpawn.subscribe((event) => {
    system.run(() => {
      ensureDefaultZone();
      tell(event.player, "King نسخه " + VERSION + " بارگذاری شد. وضعیت فرمان: " + commandRegistrationStatus);
    });
  });
} catch {}

// Register a stable Script API custom command.
// Usage: /king:guard [help|pos1|pos2|on|off|status|clear]
try {
  system.beforeEvents.startup.subscribe((event) => {
    try {
      event.customCommandRegistry.registerCommand({
        name: "king:guard",
        description: "Manage Mani safe zone",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
          { type: CustomCommandParamType.String, name: "action" }
        ]
      }, (origin, action) => {
        const player = origin.sourceEntity ?? origin.initiator;
        if (player?.typeId !== "minecraft:player") {
          return { status: CustomCommandStatus.Failure, message: "This command can only be used by a player." };
        }
        system.run(() => {
          try { handleCommand(player, "!guard " + String(action ?? "help")); }
          catch (error) { tell(player, "خطای دستور: " + String(error)); }
        });
        return { status: CustomCommandStatus.Success };
      });
      commandRegistrationStatus = "ثبت شد؛ /king:guard help";
    } catch (error) {
      commandRegistrationStatus = "خطا در ثبت: " + String(error);
    }
  });
} catch (error) {
  commandRegistrationStatus = "خطا در آماده‌سازی: " + String(error);
}

// Alternate command route: /scriptevent king:guard <action>
try {
  system.afterEvents.scriptEventReceive.subscribe((event) => {
    if (event.id !== "king:guard") return;
    let player = event.sourceEntity ?? event.initiator;
    if (player?.typeId !== "minecraft:player") player = undefined;

    // Some command sources do not attach a player entity. Only use this
    // fallback in a single-player world; never guess in multiplayer.
    if (!player) {
      const players = world.getAllPlayers();
      if (players.length === 1) player = players[0];
    }
    if (!player) {
      world.sendMessage(PREFIX + "رویداد دریافت شد، اما بازیکن مشخص نیست. از فرمان /king:guard status استفاده کن.");
      return;
    }
    const action = String(event.message ?? "help").trim();
    system.run(() => {
      try { handleCommand(player, "!guard " + action); }
      catch (error) { tell(player, "خطای ScriptEvent: " + String(error)); }
    });
  });
} catch (error) {
  // The normal chat route can still work if ScriptEvent is unavailable.
}

// Protect players from all damage while they are inside the active zone.
try {
  world.beforeEvents.entityHurt.subscribe((event) => {
    const zone = loadZone();
    if (!zone?.enabled || !zone.dimensionId || !zone.min || !zone.max) return;
    const victim = event.hurtEntity;
    if (victim?.typeId !== "minecraft:player") return;
    if (victim.dimension.id !== zone.dimensionId) return;
    if (isInside(victim.location, zone)) event.cancel = true;
  });
} catch {}

// Move hostile mobs out of the protected cuboid. Teleport is attempted only
// after the entity is found inside the zone; blocked destinations are ignored.
system.runInterval(() => {
  const zone = loadZone();
  if (!zone?.enabled || !zone.min || !zone.max || !DIMENSIONS.has(zone.dimensionId)) return;
  let dimension;
  try { dimension = world.getDimension(zone.dimensionId); } catch { return; }

  let monsters;
  try { monsters = dimension.getEntities({ families: ["monster"] }); }
  catch { return; }

  for (const entity of monsters) {
    try {
      const p = entity.location;
      if (!isInside(p, zone)) continue;
      const candidates = [
        { x: zone.min.x - 2, y: p.y, z: p.z },
        { x: zone.max.x + 2, y: p.y, z: p.z },
        { x: p.x, y: p.y, z: zone.min.z - 2 },
        { x: p.x, y: p.y, z: zone.max.z + 2 }
      ];
      candidates.sort((a, b) =>
        Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)
      );
      entity.teleport(candidates[0], { dimension, checkForBlocks: true });
    } catch {}
  }
}, 20);
