import { NS } from "@ns";

const FLAGS = [
  ["ram", 15],
  ["pow", true],
] as any; // ram in GB

export async function main(ns: NS) {
  const flags = ns.flags(FLAGS);

  const isPower = flags.pow as boolean;
  let purchaseSize = isPower ? Math.pow(2, flags.ram) : (flags.ram as number);
  if (ns.getServerMoneyAvailable("home") >= 20e12) {
    purchaseSize = Math.pow(2, 20);
  }
  let totalCost = 0;
  const pservs = ns.cloud.getServerNames();
  for (const server of pservs) {
    const cost = ns.cloud.getServerUpgradeCost(server, purchaseSize);
    if (cost != -1) totalCost += cost;
  }
  ns.tprint(`Cost: ${ns.format.number(totalCost)} | ${ns.format.number(totalCost / pservs.length)}`);
  for (const server of pservs) {
    if (ns.cloud.upgradeServer(server, purchaseSize)) {
      ns.tprint(`upgraded ${server}`);
    } else {
      ns.tprint(`failed to upgrade ${server}`);
    }
  }
}
