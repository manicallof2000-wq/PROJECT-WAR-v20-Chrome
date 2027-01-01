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
    "§8┌─────┐§r"
  );
  const values = symbols.map((symbol, i) =>
    "§8│§f" + symbol + ":" + compactSlotCount(amounts[i]).padStart(2, " ") + "§8│§r"
  );
  const bottoms = symbols.map(() => "§8└─────┘§r");
  return [
    cells.join(" "),
    values.join(" "),
    bottoms.join(" ")
  ].join("\n");
}

function bankAccountSlotRow() {
  return Array.from({ length: 6 }, () => "§8[     ]§r").join(" ");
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

async function openBank(player) {
  if (!playerIsValid(player)) return;
  const inv = getInventory(player);
  if (!inv) {
    player.sendMessage("§c[BANNA] کوله‌پشتی بازیکن در دسترس نیست.");
    return;
  }

  const symbols = ["N", "D", "E", "G", "I", "S"];
  const currencyRow = symbols.map((symbol) => "§8[ §f" + symbol + " §8]§r").join(" ");
  const menu = new MessageFormData()
    .title("Main")
    .body(
      "§fWithdraw or Deposit\n\n" +
      currencyRow + "\n\n" +
      "§fBANNA's Bank Account\n" +
      bankAccountSlotRow()
    )
    .button1("§a§lDeposit")
    .button2("§c§lWithdraw");
  const result = await menu.show(player);
  if (result.canceled || !playerIsValid(player)) return;

  if (result.selection === 0) {
    await openDepositBag(player);
    return;
  }

  if (result.selection === 1) {
    const withdrawForm = new ModalFormData()
      .title("§l§eبرداشت از بانک")
      .dropdown("نوع سکه", coins.map(c => c[1]), 0)
      .textField("تعداد برای برداشت", "مثلاً 10", "1");
    const answer = await withdrawForm.show(player);
    if (answer.canceled || !playerIsValid(player)) return;
    const index = Number(answer.formValues[0]);
    const amount = Math.floor(Number(answer.formValues[1]));
    const coin = coins[index];
    if (!coin || !Number.isSafeInteger(amount) || amount < 1) {
      player.sendMessage("§c[BANNA] تعداد واردشده معتبر نیست.");
      return;
    }
    const current = balance(player, coin[0]);
    if (amount > current) {
      player.sendMessage("§c[BANNA] موجودی حساب کافی نیست. موجودی: "+current);
      return;
    }
    const added = giveCoins(player, coin[0], amount);
    setBalance(player, coin[0], current - added);
    player.sendMessage("§a[BANNA] "+added+" سکه "+coin[1]+" برداشت شد.");
    if (added < amount) player.sendMessage("§eفضای کیف پر بود؛ فقط "+added+" سکه تحویل شد.");
    return;
  }

  const lines = coins.map(c => "§f"+c[1]+": §b"+balance(player, c[0])).join("\n");
  await new ActionFormData().title("§l§bموجودی بانک").body(lines).button("بازگشت").show(player);
}

// One guarded entry point for both supported interaction routes.
// The lock prevents a single tap from opening two forms if both events fire.
const playersOpeningBank = new Set();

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
    openBank(player)
      .catch((error) => {
        try { player.sendMessage("§c[BANNA] خطای بانک: " + String(error)); } catch {}
      })
      .finally(() => playersOpeningBank.delete(key));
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
