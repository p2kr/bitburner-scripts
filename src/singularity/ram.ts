import { NS } from "@ns";

export async function main(ns: NS) {
  const ratio = 0.5;
  if (ns.singularity.getUpgradeHomeRamCost() <= ns.getServerMoneyAvailable("home") * ratio) {
    ns.singularity.upgradeHomeRam();
  }
  if (ns.singularity.getUpgradeHomeCoresCost() <= ns.getServerMoneyAvailable("home") * ratio) {
    ns.singularity.upgradeHomeCores();
  }
}
