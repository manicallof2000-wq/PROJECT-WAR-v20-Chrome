import { world, ItemStack, system } from "@minecraft/server";
import { ActionFormData, MessageFormData, ModalFormData } from "@minecraft/server-ui";

const coins = [
  ["banna:netherite_coin", "Netherite"],
  ["banna:diamond_coin", "Diamond"],
  ["banna:emerald_coin", "Emerald"],
  ["banna:gold_coin", "Gold"],
  ["banna:iron_coin", "Iron"],
  ["banna:silver_coin", "Silver"]
];

function playerIsValid(player) {
  // Script API 2.x exposes Entity.isValid as a boolean property, not a method.
  try { return Boolean(player && player.isValid === true); }
  catch { return false; }
}

const bankKey = (id) => "banna_bank_" + id.replace("banna:", "");

function getInventory(player) {
  return player.getComponent("minecraft:inventory")?.container;
}
function countCoins(inv, id) {
  let total = 0;
  for (let i = 0; i < inv.size; i++) {
    const item = inv.getItem(i);
    if (item?.typeId === id) total += item.amount;
  }
  return total;
}
function removeCoins(inv, id, amount) {
  let remaining = amount;
  for (let i = 0; i < inv.size && remaining > 0; i++) {
    const item = inv.getItem(i);
    if (item?.typeId !== id) continue;
    const take = Math.min(remaining, item.amount);
    remaining -= take;
    if (take === item.amount) inv.setItem(i);
    else {
      item.amount -= take;
      inv.setItem(i, item);
    }
  }
  return amount - remaining;
}
function giveCoins(player, id, amount) {
  const inv = getInventory(player);
  if (!inv) return 0;
  let remaining = amount;
  while (remaining > 0) {
    const stack = Math.min(64, remaining);
    const leftover = inv.addItem(new ItemStack(id, stack));
    if (leftover) {
      remaining -= stack - leftover.amount;
      break;
    }
    remaining -= stack;
  }
  return amount - remaining;
}
function balance(player, id) {
  return Number(player.getDynamicProperty(bankKey(id))) || 0;
}
function setBalance(player, id, value) {
  player.setDynamicProperty(bankKey(id), Math.max(0, value));
}

function compactSlotCount(value) {
  const n = Math.max(0, Number(value) || 0);
  if (n < 1000) return String(n);
  if (n < 1_000_000) return Math.floor(n / 1000) + "k";
  if (n < 1_000_000_000) return Math.floor(n / 1_000_000) + "m";
  if (n < 1_000_000_000_000) return Math.floor(n / 1_000_000_000) + "b";
  return "MAX";
}

// Six fixed display cells arranged as a 2-by-3 bank tray.
// Six fixed display cells arranged horizontally in one row.
function sixSlotGrid(amounts) {
  const symbols = ["N", "D", "E", "G", "I", "S"];
  const cells = symbols.map((symbol, i) =>
    "§8┌──┐§r"
  );
  const values = symbols.map((symbol, i) =>
    "§8│§f" + symbol + " §8│§r"
  );
  const bottoms = symbols.map(() => "§8└──┘§r");
  return [
    cells.join(" "),
    values.join(" "),
    bottoms.join(" ")
  ].join("\n");
}

function bankAccountSlotRow() {
  return Array.from({ length: 6 }, () => "§8[   ]§r").join(" ");
}


async function openDepositBag(player) {
  if (!playerIsValid(player)) return;
  const inv = getInventory(player);
  if (!inv) {
    player.sendMessage("§c[BANNA] کوله‌پشتی بازیکن در دسترس نیست.");
    return;
  }

  const counts = coins.map(([id]) => countCoins(inv, id));
  const symbols = ["N", "D", "E", "G", "I", "S"];
  const legend = coins.map(([id, name], i) => symbols[i] + "=" + name).join("   ");
  const form = new ActionFormData()
    .title("§l§aکیف پول بانک")
    .body("§fکیف پول ۶ خانه‌ای\n§7موجودی هر نوع سکه در خانهٔ خودش نمایش داده می‌شود.\n\n" +
      sixSlotGrid(counts) + "\n\n§f" + legend +
      "\n\n§aبرای واریز، نوع سکه را از دکمه‌های زیر انتخاب کن؛ یا همه را یک‌جا واریز کن.");
  for (let i = 0; i < coins.length; i++) {
    form.button("§bواریز همهٔ " + coins[i][1] + " §7(×" + counts[i] + ")");
  }
  form.button("§a§lواریز همهٔ پول‌ها");
  form.button("§cبازگشت");

  const answer = await form.show(player);
  if (answer.canceled || !playerIsValid(player)) return;

  if (answer.selection === 7) return;
  if (answer.selection === 6) {
    const report = [];
    let totalTypes = 0;
    for (const [id, name] of coins) {
      const amount = countCoins(inv, id);
      if (amount < 1) continue;
      const removed = removeCoins(inv, id, amount);
      if (removed > 0) {
        setBalance(player, id, balance(player, id) + removed);
        report.push(name + ": " + removed);
        totalTypes++;
      }
    }
    if (totalTypes === 0) {
      player.sendMessage("§e[BANNA] پولی برای واریز در کیف تو نیست.");
    } else {
      player.sendMessage("§a[BANNA] همهٔ پول‌ها واریز شدند:\n§f" + report.join("\n"));
    }
    return;
  }

  if (answer.selection >= 0 && answer.selection < coins.length) {
    const [id, name] = coins[answer.selection];
    const amount = countCoins(inv, id);
    if (amount < 1) {
      player.sendMessage("§e[BANNA] از این نوع سکه در کیف تو نیست.");
      return;
    }
    const removed = removeCoins(inv, id, amount);
    if (removed > 0) {
      setBalance(player, id, balance(player, id) + removed);
      player.sendMessage("§a[BANNA] " + removed + " سکه " + name + " واریز شد.");
    }
  }
}

const virtualBankSessions = new WeakMap();
const playersOpeningBank = new Set();

// Keep the per-player lock for the entire time the bank screen is open.
// The lock is released only by the virtual-container close event.

function makeBankUiItem(typeId, label) {
  const item = new ItemStack(typeId, 1);
  item.nameTag = "§r§f" + label;
  return item;
}

function refreshVirtualBank(player, container, selected) {
  const selectorLabels = ["Netherite", "Diamond", "Emerald", "Gold", "Iron", "Silver"];
  for (let i = 0; i < 6; i++) {
    const item = makeBankUiItem("minecraft:paper",
      (i === selected ? "§a» " : "§f") + selectorLabels[i]);
    container.setItem(i, item);
  }
  container.setItem(9, makeBankUiItem("minecraft:lime_dye", "§a§lDeposit"));
  container.setItem(10, makeBankUiItem("minecraft:red_dye", "§c§lWithdraw"));
  container.setItem(13, makeBankUiItem("minecraft:gray_stained_glass_pane", "§fBANNA Bank Account"));
  for (let i = 0; i < coins.length; i++) {
    const amount = balance(player, coins[i][0]);
    if (amount > 0) {
      const display = new ItemStack(coins[i][0], Math.min(64, amount));
      display.nameTag = "§b" + coins[i][1] + " §7| Balance: " + amount;
      container.setItem(18 + i, display);
    } else {
      container.setItem(18 + i);
    }
  }
  for (let i = 6; i < 9; i++) container.setItem(i);
  for (let i = 11; i < 13; i++) container.setItem(i);
  for (let i = 14; i < 18; i++) container.setItem(i);
  for (let i = 24; i < 27; i++) container.setItem(i);
}

function clearVirtualCursor(player) {
  try {
    const cursor = player.getComponent("minecraft:cursor_inventory")?.container;
    if (!cursor) return undefined;
    const item = cursor.getItem(0);
    cursor.setItem(0);
    return item;
  } catch {
    return undefined;
  }
}

function openBank(player, attempt = 0) {
  if (!playerIsValid(player)) {
    if (player?.id) playersOpeningBank.delete(player.id);
    return;
  }
  try {
    const manager = world.virtualContainerManager;
    if (!manager || typeof manager.create !== "function") {
      throw new Error("VirtualContainer API در این نسخه در دسترس نیست؛ Beta APIs را بررسی کن.");
    }
    const container = manager.create({ size: 27, title: "Main" });
    const session = { player, selected: 0 };
    virtualBankSessions.set(container, session);
    refreshVirtualBank(player, container, session.selected);
    container.open(player);
  } catch (error) {
    const reason = String(error?.reason ?? error?.message ?? error);
    const transient = /PlayerNotReady|PreviousScreenClosing|ContainerScreenOpen|PlayerSleeping|UserBusy/i.test(reason);
    if (transient && attempt < 4) {
      // The game may still be closing the block's default screen; retry after a short delay.
      system.runTimeout(() => {
        if (playerIsValid(player)) openBank(player, attempt + 1);
      }, 5);
      return;
    }
    playersOpeningBank.delete(player.id);
    try {
      player.sendMessage("§c[BANNA] بانک باز نشد: " + reason);
      player.sendMessage("§7اگر خطا تکرار شد، از متن همین پیام عکس بفرست.");
    } catch {}
  }
}

const virtualContainerChangeSignal = world.afterEvents?.virtualContainerItemChange;
if (virtualContainerChangeSignal?.subscribe) {
virtualContainerChangeSignal.subscribe((event) => {
  const session = virtualBankSessions.get(event.container);
  if (!session) return;
  const player = event.player;
  if (!playerIsValid(player)) return;

  system.run(() => {
    if (!playerIsValid(player)) return;
    const inv = getInventory(player);
    if (!inv) return;

    // Any real item accidentally moved into a display/button cell is returned.
    const inserted = event.itemStack;
    if (inserted && event.slot >= 0 && event.slot < 18) {
      const insertedLabel = String(inserted.nameTag || "");
      const isUiPaper = inserted.typeId === "minecraft:paper" &&
        ["Netherite", "Diamond", "Emerald", "Gold", "Iron", "Silver"]
          .some((label) => insertedLabel.includes(label));
      const isUiButton = (inserted.typeId === "minecraft:lime_dye" ||
        inserted.typeId === "minecraft:red_dye" ||
        inserted.typeId === "minecraft:gray_stained_glass_pane") &&
        String(inserted.nameTag || "").trim().length > 0;
      if (!isUiPaper && !isUiButton) {
        const leftover = inv.addItem(inserted);
        if (leftover) player.dimension.spawnItem(leftover, player.location);
      }
    }

    const cursorItem = clearVirtualCursor(player);
    if (cursorItem) {
      const label = String(cursorItem.nameTag || "");
      const isUi = label.includes("Netherite") || label.includes("Diamond") ||
        label.includes("Emerald") || label.includes("Gold") ||
        label.includes("Iron") || label.includes("Silver") ||
        label.includes("Deposit") || label.includes("Withdraw") ||
        cursorItem.typeId === "minecraft:gray_stained_glass_pane";
      if (!isUi) {
        const leftover = inv.addItem(cursorItem);
        if (leftover) player.dimension.spawnItem(leftover, player.location);
      }
    }

    const slot = event.slot;
    if (slot >= 0 && slot < 6) {
      session.selected = slot;
    } else if (slot === 9) {
      const [id, name] = coins[session.selected];
      const amount = countCoins(inv, id);
      if (amount > 0) {
        const removed = removeCoins(inv, id, amount);
        if (removed > 0) {
          setBalance(player, id, balance(player, id) + removed);
          player.sendMessage("§a[BANNA] " + removed + " سکه " + name + " واریز شد.");
        }
      } else {
        player.sendMessage("§e[BANNA] از این نوع سکه در کیف تو نیست.");
      }
    } else if (slot === 10) {
      const [id, name] = coins[session.selected];
      const current = balance(player, id);
      if (current > 0) {
        const added = giveCoins(player, id, current);
        setBalance(player, id, current - added);
        player.sendMessage("§a[BANNA] " + added + " سکه " + name + " برداشت شد.");
        if (added < current) player.sendMessage("§eفضای کیف پر بود؛ باقی پول در بانک ماند.");
      } else {
        player.sendMessage("§e[BANNA] از این نوع سکه در حساب بانکی نیست.");
      }
    }

    refreshVirtualBank(player, event.container, session.selected);
  });
});
} else {
  console.warn("[BANNA] virtualContainerItemChange is unavailable; bank slot actions are disabled.");
}

// Release the open-screen lock only after the virtual bank screen actually closes.
const virtualContainerCloseSignal = world.afterEvents?.virtualContainerClose;
if (virtualContainerCloseSignal?.subscribe) {
  virtualContainerCloseSignal.subscribe((event) => {
    if (virtualBankSessions.has(event.container) && event.player?.id) {
      playersOpeningBank.delete(event.player.id);
      virtualBankSessions.delete(event.container);
    }
  });
}
world.afterEvents.playerLeave.subscribe((event) => {
  playersOpeningBank.delete(event.playerId);
});

// One guarded entry point for all supported interaction routes.
// The lock remains active until the virtual bank screen closes.
function requestBankOpen(player) {
  if (!player || !playerIsValid(player)) return;
  const key = player.id;
  if (playersOpeningBank.has(key)) return;
  playersOpeningBank.add(key);

  system.run(() => {
    if (!playerIsValid(player)) {
      playersOpeningBank.delete(key);
      return;
    }
    try {
      openBank(player);
    } catch (error) {
      playersOpeningBank.delete(key);
      try { player.sendMessage("§c[BANNA] خطای بانک: " + String(error)); } catch {}
    }
  });
}

// Route A: block custom component (Bedrock custom component API).
const bankInteraction = {
  onPlayerInteract(event) {
    requestBankOpen(event.player);
  }
};

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
  try {
    blockComponentRegistry.registerCustomComponent("banna:bank_interact", bankInteraction);
  } catch (error) {
    // Keep the global interaction fallback available if component registration fails.
    console.warn("[BANNA] Bank component registration: " + String(error));
  }
});

// Route B: global BEFORE interaction event. The UI is opened in system.run
// so no form is shown inside the before-event execution context.
try {
  world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const typeId = event.block?.typeId;
    if (typeId !== "banna:bank" && typeId !== "banna:bank_top") return;
    requestBankOpen(event.player);
  });
} catch (error) {
  console.warn("[BANNA] Before-interaction listener unavailable: " + String(error));
}

// Route C: global AFTER interaction event.
try {
  world.afterEvents.playerInteractWithBlock.subscribe((event) => {
    const typeId = event.block?.typeId;
    if (typeId !== "banna:bank" && typeId !== "banna:bank_top") return;
    requestBankOpen(event.player);
  });
} catch (error) {
  console.warn("[BANNA] After-interaction listener unavailable: " + String(error));
}

// Place the upper block automatically with the lower ATM block.
world.afterEvents.playerPlaceBlock.subscribe((event) => {
  if (event.block?.typeId !== "banna:bank") return;
  const dimension = event.dimension;
  const location = event.block.location;
  const player = event.player;
  system.run(() => {
    try {
      const lower = dimension.getBlock(location);
      if (lower?.typeId !== "banna:bank") return;
      const upper = dimension.getBlock({ x: location.x, y: location.y + 1, z: location.z });
      if (upper?.isAir) upper.setType("banna:bank_top");
      else {
        lower.setType("minecraft:air");
        player?.sendMessage("§cبرای نصب بانک، فضای بالای آن باید خالی باشد.");
      }
    } catch (error) {
      try { player?.sendMessage("§c[BANNA] خطای نصب بانک: " + String(error)); } catch {}
    }
  });
});

// Breaking either half removes the other half.
world.afterEvents.playerBreakBlock.subscribe((event) => {
  try {
    const id = event.brokenBlockPermutation.type.id;
    if (id !== "banna:bank" && id !== "banna:bank_top") return;
    const p = event.block.location;
    const other = id === "banna:bank"
      ? event.dimension.getBlock({ x: p.x, y: p.y + 1, z: p.z })
      : event.dimension.getBlock({ x: p.x, y: p.y - 1, z: p.z });
    if (other?.typeId === (id === "banna:bank" ? "banna:bank_top" : "banna:bank")) {
      other.setType("minecraft:air");
    }
  } catch {}
});
