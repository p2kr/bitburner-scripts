import { division_1, industry_1 } from "./utils";
import { AutocompleteData, CorpIndustryData, Division, Material, NS, Office } from "@ns";
import table from "@/utils/table";
import { killDuplicates } from "@/utils/killDuplicates";

const FLAGS = [
  ["dry-run", false],
  ["once", false],
] as any;

export function autocomplete(data: AutocompleteData) {
  data.flags(FLAGS);
  return [];
}

export async function main(ns: NS) {
  killDuplicates(ns);

  const flags = ns.flags(FLAGS);
  const isDryRun = flags["dry-run"] as boolean;

  setMaterialSP_v1(ns, isDryRun);
}

function setMaterialSP_v1(ns: NS, isDryRun: boolean) {
  const res = [];
  const div = ns.corporation.getDivision(division_1);
  const ind = ns.corporation.getIndustryData(industry_1);
  const materials = ind.producedMaterials ?? [];
  const salesBotsBonus = 1 + 0.01 * ns.corporation.getUpgradeLevel("ABC SalesBots");

  for (const city of div.cities) {
    const office = ns.corporation.getOffice(division_1, city);
    for (const material of materials) {
      const data = ns.corporation.getMaterialData(material);
      const info = ns.corporation.getMaterial(division_1, city, material);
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
        ns.corporation.sellMaterial(division_1, city, material, "MAX", `MP+${sp}`);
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
  // const marketFactor = Math.max(0.1, ((info.demand ?? 50) * (100 - (info.competition ?? 50))) / 100);
  const marketFactor = 1;

  return itemMult * businessFactor * advertFactor * marketFactor * salesBotsBonus;
}
