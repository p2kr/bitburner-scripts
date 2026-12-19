import { killDuplicates } from "@/utils/killDuplicates";
import { NS } from "@ns";
import { agriMaterials, cities, division_1 } from "./utils";

const FLAGS = [["once", false]] as any;

export async function main(ns: NS) {
  const flags = ns.flags(FLAGS);
  const once = flags.once as boolean;
  if (!once) {
    killDuplicates(ns);
  }
  do {
    setSimpleSP(ns);
    const cycle = ns.corporation.getConstants().secondsPerMarketCycle;
    await ns.sleep(cycle * 1000);
  } while (!once);
}

function setSimpleSP(ns: NS) {
  for (const city of cities(ns)) {
    for (const material of agriMaterials) {
      // Find optimal sp
      const data = ns.corporation.getMaterialData(material);
      const info = ns.corporation.getMaterial(division_1, city, material);
      const markup = info.quality / data.baseMarkup;
      //
      ns.corporation.sellMaterial(division_1, city, material, "MAX", "MP+" + markup);
    }
  }
}
