import { parseNumber } from "@/utils/common";
import table from "@/utils/table";
import { AutocompleteData, CorpMaterialName, NS } from "@ns";
import { agriMaterials, cities, division_1 } from "./utils";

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
  static upSize(ns: NS) {
    this.ramOverride(ns, 20);
    for (const city of cities(ns)) {
      ns.corporation["upgradeOfficeSize"](division_1, city, (ns.args[0] as number) || 1);
    }
  }

  static hire(ns: NS) {
    this.ramOverride(ns, 20);
    for (const city of cities(ns)) {
      while (ns.corporation["hireEmployee"](division_1, city, "Research & Development")) {
        // Do nothing
      }
    }
  }

  static buyBoosters(ns: NS) {
    this.ramOverride(ns, 20);
    const budget = parseNumber(ns.args[0] as string);
    for (const city of cities(ns)) {
      ns.corporation["bulkPurchase"](division_1, city, "Real Estate", 1_000);
    }
  }

  static enableSmartSupply(ns: NS) {
    this.ramOverride(ns, 20);
    for (const city of cities(ns)) {
      ns.corporation["setSmartSupply"](division_1, city, true);
    }
  }

  static markupMult(ns: NS) {
    this.ramOverride(ns, 20);
    const res = [];
    for (const city of cities(ns)) {
      for (const material of agriMaterials) {
        const data = ns.corporation.getMaterialData(material);
        const info = ns.corporation.getMaterial(division_1, city, material);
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
}
