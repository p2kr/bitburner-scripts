import { getActiveSourceFiles, getNsDataThroughFile } from "@/helpers";
import { NS } from "@ns";

const simulacrumAugName = "The Blade's Simulacrum"; // This augmentation lets you do bladeburner actions while busy
const bladeBurnerScript = "/bladeburners/bladeburner.js";

export async function main(ns: NS) {
  const currWork = ns.singularity.getCurrentWork();
  if (currWork !== null && currWork.type !== "CRIME") {
    return;
  }

  const haveSimulacrum = !(4 in (await getActiveSourceFiles(ns)))
    ? false // If player doesn't have SF4, we cannot check, so hope for the best.
    : await getNsDataThroughFile<boolean>(
        ns,
        `ns.singularity.getOwnedAugmentations().includes("${simulacrumAugName}")`,
        "/Temp/bladeburner-hasSimulacrum.txt",
      );

  if (ns.bladeburner.inBladeburner() && !haveSimulacrum && ns.isRunning(bladeBurnerScript)) {
    return;
  }

  const crimeType = currWork?.crimeType;
  const targetCrime = ns.singularity.getCrimeChance("Homicide") >= 1 ? "Homicide" : "Mug";

  if (crimeType !== targetCrime) {
    ns.singularity.commitCrime(targetCrime, false);
  }
}
