import { division_1, getPotentialSalesVol } from "./utils";
import { AutocompleteData, NS } from "@ns";
import table from "@/utils/table";
import { killDuplicates } from "@/utils/killDuplicates";
import { getPrice } from "@/utils/common";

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
      setProductSP_v1(ns, div, isDryRun);
    }
  } while (!once && (state = await ns.corporation.nextUpdate()));
}

const productMarkup: Record<string, number | undefined | "visited"> = {};

function setProductSP_v1(ns: NS, division: string, isDryRun: boolean) {
  const res = [];
  const div = ns.corporation.getDivision(division);
  const ind = ns.corporation.getIndustryData(div.industry);
  const salesBotsBonus = 1 + 0.01 * ns.corporation.getUpgradeLevel("ABC SalesBots");

  for (const city of div.cities) {
    const office = ns.corporation.getOffice(division, city);
    for (const product of div.products) {
      const info = ns.corporation.getProduct(div.name, city, product);

      const expectedSalesVol = Math.max(info.stored / 10, info.productionAmount);

      if (expectedSalesVol <= 0) {
        continue;
      }

      const potentialSalesVol = getPotentialSalesVol(div, ind, info, office, salesBotsBonus);

      const key = `${division}:${city}:${product}`;
      let baseMarkupLimit = productMarkup[key];
      const fakeSp = "MP*" + 1e6;

      if (baseMarkupLimit === undefined) {
        if (!isDryRun) {
          ns.corporation.sellProduct(division, city, product, "MAX", fakeSp, false);
          productMarkup[key] = "visited";
        }
        continue;
      }

      if (baseMarkupLimit === "visited") {
        if (info.actualSellAmount <= 0) {
          continue;
        } // avoid saving 0 if market cycle hasn't ticked
        baseMarkupLimit =
          (getPrice(fakeSp, info.productionCost) - info.productionCost) *
          Math.sqrt(info.actualSellAmount / potentialSalesVol);
        productMarkup[key] = baseMarkupLimit;
      }

      const sp = baseMarkupLimit * Math.sqrt(potentialSalesVol / expectedSalesVol);

      res.push({
        city,
        material: product,
        sp: `MP+${ns.format.number(sp)}`,
      });

      if (!isDryRun) {
        ns.corporation.sellProduct(division, city, product, "MAX", `MP+${sp}`, false);
      }
    }
  }

  table(ns, res, { terminal: false });
}
