import { NS } from "@ns";
import { division_1 } from "./utils";

export async function main(ns: NS) {
  setSimpleSP(ns);
}

function setSimpleSP(ns: NS) {
  const division = (ns.args[0] as string) || division_1;
  const div = ns.corporation.getDivision(division);
  const materials = ns.corporation.getIndustryData(div.industry).producedMaterials ?? [];
  for (const city of div.cities) {
    for (const material of materials) {
      // Find optimal sp
      const data = ns.corporation.getMaterialData(material);
      const info = ns.corporation.getMaterial(div.name, city, material);
      const markup = info.quality / data.baseMarkup;

      // ns.tprint(`${city}: ${material}: MP+${markup.toFixed(2)}`);
      ns.corporation.sellMaterial(div.name, city, material, "MAX", "MP+" + markup);
    }
  }
}
