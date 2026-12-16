import { NS } from "@ns";

export async function main(ns: NS) {
  const currWork = ns.singularity.getCurrentWork();
  if (currWork !== null && currWork.type !== "CRIME") {
    return;
  }
  if (ns.bladeburner.inBladeburner() && ns.bladeburner.getCurrentAction() != null) {
    return;
  }

  const crimeType = currWork?.crimeType;
  const targetCrime = ns.singularity.getCrimeChance("Homicide") >= 1 ? "Homicide" : "Mug";

  if (crimeType !== targetCrime) {
    ns.singularity.commitCrime(targetCrime, false);
  }
}
