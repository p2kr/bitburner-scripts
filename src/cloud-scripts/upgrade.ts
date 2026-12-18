import { NS } from "@ns";

/**
 * Utility to upgrade cloud servers.
 */
export async function main(ns: NS) {
  const ramLimit = ns.cloud.getRamLimit();
  const pservs = ns.cloud.getServerNames();

  if (pservs.length === 0) {
    ns.tprint("No cloud servers to upgrade.");
    return;
  }

  const exponent = typeof ns.args[0] === "number" ? ns.args[0] : 15;
  let purchaseSize = Math.min(2 ** exponent, ramLimit);

  // Check if we can afford upgrading all existing servers to max RAM
  const maxUpgradeCost = pservs.reduce((sum, s) => {
    const c = ns.cloud.getServerUpgradeCost(s, ramLimit);
    return c > 0 ? sum + c : sum;
  }, 0);

  if (maxUpgradeCost > 0 && ns.getServerMoneyAvailable("home") >= maxUpgradeCost * 1.1) {
    purchaseSize = ramLimit;
  }

  const upgradeable = pservs
    .map((server) => ({ server, cost: ns.cloud.getServerUpgradeCost(server, purchaseSize) }))
    .filter(({ cost }) => cost > 0);

  if (upgradeable.length === 0) {
    ns.tprint(`All ${pservs.length} servers are already at or above ${ns.format.ram(purchaseSize)}.`);
    return;
  }

  const totalCost = upgradeable.reduce((sum, u) => sum + u.cost, 0);
  ns.tprint(
    `Upgrading ${upgradeable.length}x to ${ns.format.ram(purchaseSize)} | ` +
      `Total: ${ns.format.money(totalCost)} (${ns.format.money(totalCost / upgradeable.length)}/u)`,
  );

  for (const { server } of upgradeable) {
    if (ns.cloud.upgradeServer(server, purchaseSize)) {
      ns.tprint(`Upgraded ${server}`);
    } else {
      ns.tprint(`Failed to upgrade ${server}`);
    }
  }
}
