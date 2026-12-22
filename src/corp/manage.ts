import { killDuplicates } from "@/utils/killDuplicates";
import table from "@/utils/table";
import { AutocompleteData, CorpEmployeePosition, CorpMaterialName, NS } from "@ns";
import { agriMaterials, cities, division_1, division_2, division_3 } from "./utils";

export function autocomplete(_data: AutocompleteData, _args: string[]) {
  return Object.getOwnPropertyNames(Commands).filter((k) => typeof (Commands as Record<string, any>)[k] === "function");
}

export async function main(ns: NS) {
  killDuplicates(ns, true);
  const cmd = String(ns.args.shift());
  const fn = (Commands as Record<string, any>)[cmd];

  if (typeof fn !== "function") {
    ns.tprint(`Unknown command: "${cmd}"`);
    return;
  }

  await fn.call(Commands, ns);
}

class Commands {
  static ramOverride(ns: NS, additionalRam: number) {
    return ns.ramOverride(additionalRam + ns.getScriptRam(ns.getScriptName()));
  }
  static upgradeOffice(ns: NS) {
    this.ramOverride(ns, 20);
    const size = (ns.args[0] as number) || 1;
    const div = (ns.args[1] as string) || division_3;
    for (const city of cities.slice(1)) {
      ns.corporation["upgradeOfficeSize"](div, city, size);
    }
  }

  static hire(ns: NS) {
    this.ramOverride(ns, 60);
    const div = (ns.args[0] as string) || division_1;

    const internReq =
      !ns.corporation["hasResearched"](div, "AutoBrew") || !ns.corporation["hasResearched"](div, "AutoPartyManager");

    const internRatio = 1 / 8;

    const empPos: Exclude<CorpEmployeePosition, "Unassigned" | "Intern">[] = [
      "Research & Development",
      "Engineer",
      "Operations",
      "Management",
      "Business",
    ];

    for (const city of cities) {
      while (ns.corporation["hireEmployee"](div, city, "Unassigned")) {
        // Fill office
      }

      const office = ns.corporation["getOffice"](div, city);
      const total = office.numEmployees;
      if (total === 0) {
        continue;
      }
      // Unassign everyone first.
      for (const role of Object.keys(office.employeeJobs)) {
        if (role === "Unassigned") {
          continue;
        }
        ns.corporation["setJobAssignment"](div, city, role as any, 0);
      }

      // Assign ~1/8 to Intern
      const targetInterns = internReq ? Math.ceil(total * internRatio) : 0;
      ns.corporation["setJobAssignment"](div, city, "Intern", targetInterns);

      // Distribute the rest in order across empPos
      const remaining = total - targetInterns;
      const assignment = new Map<(typeof empPos)[0], number>();
      for (let i = 0; i < remaining; i++) {
        const role = empPos[i % empPos.length];
        assignment.set(role, (assignment.get(role) ?? 0) + 1);
      }

      // Set them
      for (const [role, count] of assignment) {
        ns.corporation["setJobAssignment"](div, city, role, count);
      }
    }
  }

  static buyBoosters(ns: NS) {
    this.ramOverride(ns, 20);
    const div = (ns.args[0] as string) || division_1;
    const material = (ns.args[1] as CorpMaterialName) || "Real Estate";
    const quantity = (ns.args[2] as number) || 1_000;

    // const budget = parseNumber(ns.args[0] as string);
    for (const city of cities) {
      ns.corporation["bulkPurchase"](div, city, material, quantity);
    }
  }

  static enableSmartSupply(ns: NS) {
    this.ramOverride(ns, 20);
    const div = (ns.args[0] as string) || division_1;
    for (const city of cities) {
      ns.corporation["setSmartSupply"](div, city, true);
    }
  }

  static markupMult(ns: NS) {
    this.ramOverride(ns, 20);
    const res = [];
    const div = (ns.args[0] as string) || division_1;

    for (const city of cities) {
      for (const material of agriMaterials) {
        const data = ns.corporation["getMaterialData"](material);
        const info = ns.corporation["getMaterial"](div, city, material);
        const markup = info.quality / data.baseMarkup;

        let sp = info.desiredSellPrice;
        if (typeof sp === "string") {
          sp = eval(sp.replace("MP", String(info.marketPrice))) as number;
        }

        let markupMult: number;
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
    this.ramOverride(ns, 60);
    const source = (ns.args[0] as string) || division_1;
    const target = (ns.args[1] as string) || division_3;

    // Find union of materials.
    const sourceDiv = ns.corporation["getDivision"](source);
    const targetDiv = ns.corporation["getDivision"](target);
    const sourceInd = ns.corporation["getIndustryData"](sourceDiv.industry);
    const targetInd = ns.corporation["getIndustryData"](targetDiv.industry);

    const sourceMaterials = sourceInd.producedMaterials ?? [];
    const reqMaterials = Object.entries(targetInd.requiredMaterials)
      .filter(([mat, count]) => sourceMaterials.includes(mat as CorpMaterialName) && count > 0)
      .map((v) => v[0] as CorpMaterialName);

    for (const city of cities) {
      for (const material of reqMaterials) {
        // ns.corporation["setSmartSupplyOption"]((ns.args[0] as string) || division_1, city, material, "leftovers");
        ns.corporation["cancelExportMaterial"](source, city, target, city, material);
        ns.corporation["exportMaterial"](source, city, target, city, material, "(IPROD+IINV/10)*(-1)");
      }
    }
  }

  static resetMaterialSp(ns: NS) {
    this.ramOverride(ns, 20);
    const division = (ns.args[0] as string) || division_2;
    for (const city of cities) {
      for (const material of ns.corporation.getConstants().materialNames) {
        ns.corporation["sellMaterial"](division, city, material, "0", "MP");
      }
    }
  }

  static async hireAdvert(ns: NS) {
    this.ramOverride(ns, 70);
    const div = (ns.args[0] as string) || division_3;
    while (true) {
      const funds = ns.corporation["getCorporation"]().funds;
      const advertCost = ns.corporation["getHireAdVertCost"](div);
      const wilsonCost = ns.corporation["getUpgradeLevelCost"]("Wilson Analytics");
      if (advertCost / wilsonCost < 0.3 && funds > advertCost) {
        ns.corporation["hireAdVert"](division_3);
      } else if (funds > wilsonCost) {
        ns.corporation["levelUpgrade"]("Wilson Analytics");
      }
      await ns.sleep(10_000);
    }
  }

  static marketTA2(ns: NS) {
    this.ramOverride(ns, 120);
    const division = (ns.args[0] as string) || division_1;
    const div = ns.corporation["getDivision"](division);
    const ind = ns.corporation["getIndustryData"](div.industry);
    for (const city of div.cities) {
      for (const material of ind.producedMaterials || []) {
        ns.corporation["setMaterialMarketTA1"](div.name, city, material, false);
        ns.corporation["setMaterialMarketTA2"](div.name, city, material, true);
      }
      for (const products of div.products) {
        ns.corporation["setProductMarketTA1"](div.name, products, false);
        ns.corporation["setProductMarketTA2"](div.name, products, true);
      }
    }
  }
}
