import { NS } from "@ns";

/**
 * Utility to purchase cloud servers.
 */
export async function main(ns: NS) {
  const maxServ = ns.cloud.getServerLimit();
  const ramLimit = ns.cloud.getRamLimit();
  const owned = ns.cloud.getServerNames().length;
  const remaining = maxServ - owned;

  if (remaining <= 0) {
    ns.tprint("Server limit already reached.");
    return;
  }

  const exponent = typeof ns.args[0] === "number" ? ns.args[0] : 15;
  let purchaseSize = Math.min(2 ** exponent, ramLimit);

  const maxCost = remaining * ns.cloud.getServerCost(ramLimit);
  if (ns.getServerMoneyAvailable("home") >= maxCost * 1.1) {
    purchaseSize = ramLimit;
  }

  const unitCost = ns.cloud.getServerCost(purchaseSize);
  ns.tprint(
    `Buying ${remaining}x ${ns.format.ram(purchaseSize)} | ` +
      `Total: ${ns.format.money(unitCost * remaining)} (${ns.format.money(unitCost)}/u)`,
  );

  for (let i = 0; i < remaining; i++) {
    ns.tprint(ns.cloud.purchaseServer("home", purchaseSize) || `No transaction #${i}`);
  }
}
