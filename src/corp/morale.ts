import { NS } from "@ns";
import { cities, division_1 } from "./utils";

export async function main(ns: NS) {
  const t = ns.corporation.getConstants();
  for (const city of cities(ns)) {
    const office = ns.corporation.getOffice(division_1, city);
    const isLowEnery = office.avgEnergy / office.maxEnergy < 0.95;
    const isLowMorale = office.avgMorale / office.maxMorale < 0.95;

    const teaCost = office.size * t.teaCostPerEmployee;
    // ns.corporation.te
  }
}
