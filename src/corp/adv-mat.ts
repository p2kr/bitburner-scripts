import { division_1, getPotentialSalesVol } from "./utils";
import { AutocompleteData, NS } from "@ns";
import table from "@/utils/table";
import { killDuplicates } from "@/utils/killDuplicates";

const FLAGS = [
  ["dry-run", false],
  ["once", false],
  ["div", division_1],
] as any;

export function autocomplete(data: AutocompleteData) {
  data.flags(FLAGS);
  return [];
}

export async function main(ns: NS) {
  killDuplicates(ns, true);

  const flags = ns.flags(FLAGS);
  const isDryRun = flags["dry-run"] as boolean;
  const once = flags.once as boolean;
  const div = flags.div as string;

  let state: string | undefined;
  do {
    if (!state || state === "SALE") {
      setMaterialSP_v1(ns, div, isDryRun);
    }
  } while (!once && (state = await ns.corporation.nextUpdate()));
}
function setMaterialSP_v1(ns: NS, division: string, isDryRun: boolean) {
  const res = [];
  const div = ns.corporation.getDivision(division);
  const ind = ns.corporation.getIndustryData(div.industry);
  const materials = ind.producedMaterials ?? [];
  const salesBotsBonus = 1 + 0.01 * ns.corporation.getUpgradeLevel("ABC SalesBots");

  for (const city of div.cities) {
    const office = ns.corporation.getOffice(division, city);
    for (const material of materials) {
      const data = ns.corporation.getMaterialData(material);
      const info = ns.corporation.getMaterial(division, city, material);
      const expectedSalesVol = Math.max(info.stored / 10, info.productionAmount);

      if (expectedSalesVol <= 0) {
        continue;
      }

      const baseMarkupLimit = info.quality / data.baseMarkup;
      const potentialSalesVol = getPotentialSalesVol(div, ind, info, office, salesBotsBonus);
      const sp = baseMarkupLimit * Math.sqrt(potentialSalesVol / expectedSalesVol);

      res.push({
        city,
        material,
        sp: `MP+${ns.format.number(sp)}`,
      });

      if (!isDryRun) {
        ns.corporation.sellMaterial(division, city, material, "MAX", `MP+${sp}`);
      }
    }
  }

  table(ns, res, { terminal: false });
}
