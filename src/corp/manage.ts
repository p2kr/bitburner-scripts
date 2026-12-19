import { parseNumber } from "@/utils/common";
import table from "@/utils/table";
import { AutocompleteData, CorpMaterialName, NS } from "@ns";
import { agriMaterials, chemMaterials, cities, division_1, division_2 } from "./utils";

export function autocomplete(_data: AutocompleteData, _args: string[]) {
  return Object.getOwnPropertyNames(Commands).filter((k) => typeof (Commands as Record<string, any>)[k] === "function");
}

export async function main(ns: NS) {
  const cmd = String(ns.args.shift());
  const fn = (Commands as Record<string, any>)[cmd];

  if (typeof fn !== "function") {
    ns.tprint(`Unknown command: "${cmd}"`);
    return;
  }

  await fn.call(Commands, ns);
}

class Commands {
  static ramOverride(ns: NS, additonalRam: number) {
    return ns.ramOverride(additonalRam + ns.getScriptRam(ns.getScriptName()));
  }
  static upgradeOffice(ns: NS) {
    this.ramOverride(ns, 20);
    const size = (ns.args[0] as number) || 1;
    const div = (ns.args[1] as string) || division_1;
    for (const city of cities(ns)) {
      ns.corporation["upgradeOfficeSize"](div, city, size);
    }
  }

  static hire(ns: NS) {
    this.ramOverride(ns, 20);
    const div = (ns.args[0] as string) || division_1;

    for (const city of cities(ns)) {
      while (ns.corporation["hireEmployee"](div, city, "Research & Development")) {
        // Do nothing
      }
    }
  }

  static buyBoosters(ns: NS) {
    this.ramOverride(ns, 20);
    const div = (ns.args[0] as string) || division_1;

    const budget = parseNumber(ns.args[0] as string);
    for (const city of cities(ns)) {
      ns.corporation["bulkPurchase"](div, city, "Real Estate", 1_000);
    }
  }

  static enableSmartSupply(ns: NS) {
    this.ramOverride(ns, 20);
    const div = (ns.args[0] as string) || division_1;
    for (const city of cities(ns)) {
      ns.corporation["setSmartSupply"](div, city, true);
    }
  }

  static markupMult(ns: NS) {
    this.ramOverride(ns, 20);
    const res = [];
    const div = (ns.args[0] as string) || division_1;

    for (const city of cities(ns)) {
      for (const material of agriMaterials) {
        const data = ns.corporation.getMaterialData(material);
        const info = ns.corporation.getMaterial(div, city, material);
        const markup = info.quality / data.baseMarkup;

        let sp = info.desiredSellPrice;
        if (typeof sp === "string") {
          sp = eval(sp.replace("MP", String(info.marketPrice))) as number;
        }

        let markupMult = Math.pow(10, 12);
        if (sp > 0 && sp <= info.marketPrice) {
          markupMult = info.marketPrice / sp;
        } else if (sp > info.marketPrice && sp + markup) {
          markupMult = 1;
        } else {
          markupMult = Math.pow(markup / (sp - info.marketPrice), 2);
        }
        res.push({
          name: material,
          mp: ns.format.money(info.marketPrice),
          sp: ns.format.money(sp ?? 0),
          markup: ns.format.number(markup),
          markupMult,
        });
      }
    }
    table(ns, res);
  }

  static setExport(ns: NS) {
    this.ramOverride(ns, 40);
    for (const city of cities(ns)) {
      for (const material of chemMaterials) {
        // ns.corporation["setSmartSupplyOption"]((ns.args[0] as string) || division_1, city, material, "leftovers");
        ns.corporation["cancelExportMaterial"](division_2, city, division_1, city, material);
        ns.corporation["exportMaterial"](division_2, city, division_1, city, material, "-IPROD");
      }
    }
  }

  static resetMaterialSp(ns: NS) {
    this.ramOverride(ns, 20);
    const division = (ns.args[0] as string) || division_2;
    for (const city of cities(ns)) {
      for (const material of ns.corporation.getConstants().materialNames) {
        ns.corporation.sellMaterial(division, city, material, "0", "MP");
      }
    }
  }
}
