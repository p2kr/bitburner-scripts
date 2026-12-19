import { division_1 } from "./utils";
import { AutocompleteData, CorpIndustryData, Division, Material, NS, Office } from "@ns";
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

  do {
    setMaterialSP_v1(ns, div, isDryRun);
  } while (!once && (await ns.sleep(ns.corporation.getConstants().secondsPerMarketCycle * 1000)));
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

function getPotentialSalesVol(
  div: Division,
  ind: CorpIndustryData,
  info: Material,
  office: Office,
  salesBotsBonus: number,
) {
  const itemMult = info.quality + 0.001;

  const businessProd = 1 + office.employeeProductionByJob["Business"];
  const businessFactor = Math.pow(businessProd, 0.26) + businessProd * 0.0001;

  const awarenessFactor = Math.pow(div.awareness + 1, ind.advertisingFactor || 0);
  const popularityFactor = Math.pow(div.popularity + 1, ind.advertisingFactor || 0);
  const ratioFactor = div.awareness === 0 ? 0.01 : Math.max(0.01, (div.popularity + 0.001) / div.awareness);
  const advertFactor = Math.pow(awarenessFactor * popularityFactor * ratioFactor, 0.85);

  // Only if Market Research - Demand and Competition are unlocked:
  const marketFactor = Math.max(0.1, ((info.demand ?? 50) * (100 - (info.competition ?? 50))) / 100);
  // const marketFactor = 1;

  return itemMult * businessFactor * advertFactor * marketFactor * salesBotsBonus;
}
