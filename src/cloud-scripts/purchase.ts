import { NS } from "@ns";

export async function main(ns: NS) {
  let purchaseSize = Math.pow(2, (ns.args[0] as number) || 15);
  // If money >= 20t, spend it all, costs $18.511t or $740.457b/u
  if (ns.getServerMoneyAvailable("home") >= 20e12) {
    purchaseSize = Math.pow(2, 20);
  }
  const singleServerCost = ns.cloud.getServerCost(purchaseSize);
  const maxServ = ns.cloud.getServerLimit();
  ns.tprint(`Cost: ${ns.format.money(singleServerCost * maxServ)} | ${ns.format.money(singleServerCost)}/u`);
  for (let i = 0; i < ns.cloud.getServerLimit(); i++) {
    ns.tprint(ns.cloud.purchaseServer("home", purchaseSize) || "No transaction #" + i);
  }
}
