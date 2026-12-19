import { parseNumber } from "@/utils/common";
import { AutocompleteData, CorpMaterialName, NS } from "@ns";
import { cities, div_1 } from "./utils";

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
  static baseRam(ns: NS, additonalRam: number) {
    return ns.ramOverride(additonalRam + ns.getScriptRam(ns.getScriptName()));
  }
  static upSize(ns: NS) {
    this.baseRam(ns, 20);
    for (const city of cities(ns)) {
      ns.corporation["upgradeOfficeSize"](div_1, city, (ns.args[0] as number) || 1);
    }
  }
  static setSP(ns: NS) {
    this.baseRam(ns, 20);
    const materials: CorpMaterialName[] = ["Food", "Plants"];
    for (const city of cities(ns)) {
      for (const material of materials) {
        // Find optimal sp
        // ns.corporation.setMaterialMarketTA2(agricultureDivision, city, material, true);
        ns.corporation["sellMaterial"](div_1, city, material, "MAX", "MP");
      }
    }
  }

  static hire(ns: NS) {
    this.baseRam(ns, 20);
    for (const city of cities(ns)) {
      while (ns.corporation["hireEmployee"](div_1, city, "Research & Development")) {
        // Do nothing
      }
    }
  }

  static buyBoosters(ns: NS) {
    this.baseRam(ns, 20);
    const budget = parseNumber(ns.args[0] as string);
    for (const city of cities(ns)) {
      ns.corporation.bulkPurchase(div_1, city, "Real Estate", 1_000);
    }
  }

  static enableSmartSupply(ns: NS) {
    this.baseRam(ns, 20);
    for (const city of cities(ns)) {
      ns.corporation.setSmartSupply(div_1, city, true);
    }
  }
}
