import { BladeburnerContractName, NS } from "@ns";

const FLAGS = [
  ["min-chance", 0.75],
  ["stamina-low", 0.5],
  ["stamina-high", 0.85],
] satisfies [string, string | number | boolean | string[]][];

export async function main(ns: NS) {
  const flags = ns.flags(FLAGS);
  let recoveringStamina = false;

  while (true) {
    const action = ns.bladeburner.getCurrentAction();
    const [curStamina, maxStamina] = ns.bladeburner.getStamina();
    const staminaRatio = maxStamina > 0 ? curStamina / maxStamina : 1;

    // Hysteresis loop to prevent action thrashing
    if (staminaRatio <= (flags["stamina-low"] as number)) {
      recoveringStamina = true;
    } else if (staminaRatio >= (flags["stamina-high"] as number)) {
      recoveringStamina = false;
    }

    if (recoveringStamina) {
      if (action?.type !== "General" || action?.name !== "Hyperbolic Regeneration Chamber") {
        ns.bladeburner.startAction("General", "Hyperbolic Regeneration Chamber");
      }
      await ns.sleep(10_000);
      continue;
    }

    const contract = bestAvailableContract(ns, flags["min-chance"] as number);
    if (contract) {
      if (action?.type !== "Contracts" || action?.name !== contract) {
        ns.bladeburner.startAction("Contracts", contract);
      }
    } else if (action?.type !== "General" || action?.name !== "Training") {
      // Fallback if no contracts have remaining count or meet min-chance
      ns.bladeburner.startAction("General", "Training");
    }

    await ns.sleep(10_000);
  }
}

function bestAvailableContract(ns: NS, minChance: number): BladeburnerContractName | null {
  const contracts = ns.bladeburner.getContractNames();
  let bestContract: BladeburnerContractName | null = null;
  let maxSuccess = -1;

  for (const contract of contracts) {
    const remaining = ns.bladeburner.getActionCountRemaining("Contracts", contract);
    if (remaining < 1) {
      continue;
    }

    const [minEstChance] = ns.bladeburner.getActionEstimatedSuccessChance("Contracts", contract);
    if (minEstChance < minChance) {
      continue;
    }

    const successes = ns.bladeburner.getActionSuccesses("Contracts", contract);
    if (successes > maxSuccess) {
      maxSuccess = successes;
      bestContract = contract;
    }
  }

  return bestContract;
}
