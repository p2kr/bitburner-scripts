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
  const singleServerCost = ns.cloud.getServerCost(purchaseSize);
  const maxServ = ns.cloud.getServerLimit();
  ns.tprint(`Cost: ${ns.format.money(singleServerCost * maxServ)} | ${ns.format.money(singleServerCost)}/u`);
  for (let i = 0; i < ns.cloud.getServerLimit(); i++) {
    ns.tprint(ns.cloud.purchaseServer("home", purchaseSize) || "No transaction #" + i);
  }
}
