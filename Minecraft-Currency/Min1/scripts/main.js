import { world, ItemStack, system } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";

const coins = [
  ["banna:netherite_coin","Netherite", "§0", 1],
  ["banna:diamond_coin","Diamond", "§b", 10],
  ["banna:emerald_coin","Emerald", "§a", 150],
  ["banna:gold_coin","Gold", "§6", 200],
  ["banna:iron_coin","Iron", "§7", 4000],
  ["banna:silver_coin","Silver", "§f", 40000]
];
const key = (id) => "banna_bank_" + id.replace("banna:","");
function countItem(container, typeId) {
  let total=0;
  for(let i=0;i<container.size;i++){const it=container.getItem(i);if(it?.typeId===typeId) total+=it.amount;}
  return total;
}
function removeItems(container,typeId,amount){
  let left=amount;
  for(let i=0;i<container.size && left>0;i++){
    const it=container.getItem(i);
    if(it?.typeId!==typeId) continue;
    const take=Math.min(left,it.amount); left-=take;
    if(take===it.amount) container.setItem(i,undefined);
    else {it.amount-=take;container.setItem(i,it);}
  }
  return amount-left;
}
function addItems(player,typeId,amount){
  const inv=player.getComponent("minecraft:inventory")?.container;
  if(!inv) return 0;
  let left=amount;
  while(left>0){
    const n=Math.min(64,left);
    const rem=inv.addItem(new ItemStack(typeId,n));
    if(rem){left-=n-rem.amount;break;}
    left-=n;
  }
  return amount-left;
}
async function showBank(player){
 const form=new ActionFormData().title("§l§bBANNA ATM").body("§fبه خودپرداز بانّا خوش آمدید\nموجودی حساب و مدیریت سکه‌ها");
 form.button("§aواریز همهٔ سکه‌ها");
 form.button("§eبرداشت سکه");
 form.button("§bنمایش موجودی");
 const res=await form.show(player); if(res.canceled)return;
 if(res.selection===0){
   const inv=player.getComponent("minecraft:inventory")?.container;if(!inv)return;
   let deposited=0;
   for(const [id] of coins){const n=countItem(inv,id);if(n){removeItems(inv,id,n);player.setDynamicProperty(key(id),(Number(player.getDynamicProperty(key(id)))||0)+n);deposited+=n;}}
   player.sendMessage("§a[BANNA] تعداد "+deposited+" سکه واریز شد.");
 } else if(res.selection===1){
   const f=new ModalFormData().title("برداشت از خودپرداز").dropdown("نوع سکه",coins.map(c=>c[1]),0).textField("تعداد","مثلاً 10","1");
   const a=await f.show(player);if(a.canceled)return;
   const [idx,raw]=a.formValues;const c=coins[idx];const n=Math.floor(Number(raw));
   if(!Number.isFinite(n)||n<1||n>100000){player.sendMessage("§cتعداد نامعتبر است.");return;}
   const bal=Number(player.getDynamicProperty(key(c[0])))||0;
   if(n>bal){player.sendMessage("§cموجودی کافی نیست.");return;}
   const added=addItems(player,c[0],n);player.setDynamicProperty(key(c[0]),bal-added);
   player.sendMessage("§a[BANNA] "+added+" سکه برداشت شد.");
 } else {
   const lines=coins.map(c=>c[1]+": "+(Number(player.getDynamicProperty(key(c[0])))||0)).join("\n");
   player.sendMessage("§b[BANNA ATM]\n"+lines);
 }
}

// Interact with either half of the two-block ATM.
world.afterEvents.playerInteractWithBlock.subscribe((ev) => {
  const clicked = ev.block;
  if (clicked.typeId !== "banna:bank" && clicked.typeId !== "banna:bank_top") return;
  const player = ev.player;
  // Open the UI on the next tick so Bedrock has fully left the block interaction callback.
  system.runTimeout(() => {
    try {
      if (!player || !player.isValid()) return;
      showBank(player).catch((err) => {
        try { player.sendMessage("§c[BANNA] خطای منوی بانک: " + String(err)); } catch {}
      });
    } catch (err) {
      try { player.sendMessage("§c[BANNA] خطای باز کردن بانک: " + String(err)); } catch {}
    }
  }, 2);
});

// Place the upper half when the lower ATM block is placed.
world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  if (ev.block.typeId !== "banna:bank") return;
  const dim = ev.dimension;
  const p = ev.block.location;
  const player = ev.player;
  system.run(() => {
    try {
      const lower = dim.getBlock(p);
      if (lower?.typeId !== "banna:bank") return;
      const upper = dim.getBlock({ x:p.x, y:p.y+1, z:p.z });
      if (upper?.isAir) {
        upper.setType("banna:bank_top");
      } else {
        lower.setType("minecraft:air");
        player?.sendMessage("§cبرای نصب خودپرداز، فضای بالای آن باید خالی باشد.");
      }
    } catch {}
  });
});

// Breaking either half removes the other half.
world.afterEvents.playerBreakBlock.subscribe((ev) => {
  try {
    const id = ev.brokenBlockPermutation.type.id;
    if (id !== "banna:bank" && id !== "banna:bank_top") return;
    const p = ev.block.location;
    const other = id === "banna:bank"
      ? ev.dimension.getBlock({ x:p.x, y:p.y+1, z:p.z })
      : ev.dimension.getBlock({ x:p.x, y:p.y-1, z:p.z });
    if (other?.typeId === (id === "banna:bank" ? "banna:bank_top" : "banna:bank")) {
      other.setType("minecraft:air");
    }
  } catch {}
});
