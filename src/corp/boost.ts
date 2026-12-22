import { CityName, CorpIndustryData, CorpMaterialName, Division, NS } from "@ns";
import table from "@/utils/table";
import { Ceres } from "@/utils/ceres";

export async function main(ns: NS) {
  const res = [];
  const corp = ns.corporation.getCorporation();
  const constants = ns.corporation.getConstants();
  const timer = constants.secondsPerMarketCycle;
  for (const division of corp.divisions) {
    const div = ns.corporation.getDivision(division);
    const ind = ns.corporation.getIndustryData(div.industry);
    for (const city of div.cities) {
      const { size } = ns.corporation.getWarehouse(div.name, city);

      const buffer = getBufferSpace(ns, ind, div, city, timer);
      const usableSize = size - buffer;

      res.push({
        div: div.name,
        city,
        buffer,
        size,
        usableSize,
      });
    }
  }
  table(ns, res);
  await ceresLoading(ns);
}

async function ceresLoading(ns: NS) {
  const solver = new Ceres();

  const jsonSystem = {
    variables: {
      a: {
        lowerbound: -3,
        guess: 1,
      },
      b: {
        upperbound: 5,
        guess: 2,
      },
    },
    functions: ["a + 10 * b - 20", "sqrt(5) * a - b * b"],
  };
  const solution = await solver.run(jsonSystem);
  ns.tprint(solution.report);
}

/**
 * Calculate Buffer warehouse space to reserve for production. Use remaining for boost materials.
 */
function getBufferSpace(ns: NS, ind: CorpIndustryData, div: Division, city: CityName, timer: number) {
  let outputSpace = 0;
  let totalOutputRate = 0;

  // Produced materials (e.g., Agriculture -> Plants, Food)
  for (const material of ind.producedMaterials ?? []) {
    const mat = ns.corporation.getMaterial(div.name, city, material);
    const info = ns.corporation.getMaterialData(material);
    totalOutputRate += mat.productionAmount;
    outputSpace += mat.productionAmount * timer * info.size;
  }

  // Products (e.g., Tobacco -> Product 1, 2, 3)
  if (ind.makesProducts) {
    for (const productName of div.products) {
      const prod = ns.corporation.getProduct(div.name, city, productName);
      if (prod.developmentProgress < 100) {
        continue;
      }
      totalOutputRate += prod.productionAmount;
      outputSpace += prod.productionAmount * timer * prod.size;
    }
  }

  // Input space per cycle based on total output production rate
  let inputSpace = 0;
  for (const [material, ratio] of Object.entries(ind.requiredMaterials) as [CorpMaterialName, number][]) {
    const info = ns.corporation.getMaterialData(material);
    inputSpace += totalOutputRate * ratio * timer * info.size;
  }

  return (inputSpace + outputSpace) * 2;
}
