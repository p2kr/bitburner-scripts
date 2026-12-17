import { NS } from "@ns";

export async function main(ns: NS) {
  let purchaseSize = Math.pow(2, (ns.args[0] as number) || 15);
  // If money >= 20t, spend it all, costs $18.511t or $740.457b/u
  if (ns.getServerMoneyAvailable("home") >= 20e12) {
    purchaseSize = Math.pow(2, 20);
  }
  let totalCost = 0;
  const pservs = ns.cloud.getServerNames();
  for (const server of pservs) {
    const cost = ns.cloud.getServerUpgradeCost(server, purchaseSize);
    if (cost != -1) {
      totalCost += cost;
    }
  }
  ns.tprint(`Cost: ${ns.format.number(totalCost)} | ${ns.format.number(totalCost / pservs.length)}/u`);
  for (const server of pservs) {
    if (ns.cloud.upgradeServer(server, purchaseSize)) {
      ns.tprint(`upgraded ${server}`);
    } else {
      ns.tprint(`failed to upgrade ${server}`);
    }
  }
}
