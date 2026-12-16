import { parseNumber } from "@/utils/common";
import { AutocompleteData, FactionName, ILocation, NS } from "@ns";
import { bestInfiltrationTargets } from "./best-targets";

const FLAGS = [
  ["cash", false],
  ["rep", false],
  ["faction", undefined],
  ["limit", undefined],
] as any;

export function autocomplete(data: AutocompleteData, args: string[]): string[] {
  const flags = data.flags(FLAGS);

  // TODO: Enable auto complete only for --faction
  return Object.values(data.enums.FactionName);
}

export async function main(ns: NS) {
  const flags = ns.flags(FLAGS);

  const runForMoney = flags.cash as boolean;
  const runForRep = flags.rep as boolean;
  const repForFaction = flags.faction as FactionName;
  const limit = parseNumber(flags.limit as string);

  // Assertions.
  if (limit <= 0) {
    ns.tprint("ERROR: Invalid limit");
    return;
  }
  if (runForRep == runForMoney) {
    ns.tprint("ERROR: Only one option allowed");
    return;
  }
  const factions = new Set(Object.values(ns.enums.FactionName));
  if (runForRep && !factions.has(repForFaction)) {
    ns.tprint("ERROR: Invalid faction name");
    return;
  }

  // Find best target.
  // TODO: reduce 15gb cost of bestInfiltrationTargets
  const bestTarget = bestInfiltrationTargets(ns, runForRep ? "tradeRep" : "sellCash")[0];
  if (!bestTarget) {
    ns.tprint("ERROR: No possible infiltration target");
    return;
  }

  const player = ns.getPlayer();

  // Travel to city.
  const currCity = player.city;
  if (bestTarget.city != currCity) {
    const travelCost = 200_000;
    if (player.money >= 2 * travelCost) {
      ns.singularity.travelToCity(bestTarget.city);
    } else {
      ns.tprint("ERROR: Not enough money to travel");
      return;
    }
  }

  // Assuming autoinfiltrate script is running.
  if ((await startInfiltration(ns, bestTarget)) !== true) {
    return;
  }

  await chooseReward(ns, runForMoney ? "money" : "rep", repForFaction);
}

const wnd = (0, eval)("window") as Window;
const doc = wnd.document;

async function startInfiltration(ns: NS, bestTarget: ILocation): Promise<boolean> {
  // Goto city tab
  const cityEl = getDivFromText("City");
  if (!cityEl) {
    print(ns, "Unable to find city btn", "error");
    return false;
  }
  cityEl.click();

  // Click location.
  const locBtn = getCityLocationBtn(bestTarget.name);
  if (!locBtn) {
    print(ns, "Unable to find target city");
    return false;
  }
  locBtn.click();

  // Click infiltration btn.
  const infilBtn = getBtnFromText("Infiltrate Company");
  if (!infilBtn) {
    print(ns, "Unable to click infil btn");
    return false;
  }

  // Wait for infiltration to finish.
  const cancelBtn = getBtnFromText("Cancel Infiltration");
  while (cancelBtn) {
    await ns.sleep(1000);
  }

  return true;
}

async function chooseReward(ns: NS, reward: "money" | "rep", repForFaction: FactionName) {
  if (reward == "rep") {
    openMuiSelect();
    await ns.sleep(100);
    const btn = getFactionBtn(repForFaction);
    if (btn) {
      btn.click();
      await ns.sleep(100);
      const b = getBtnFromText("Trade for", true);
      if (b) {
        b.click();
      }
      return;
    }
    print(ns, "Faction not found. Selling for money instead");
  }

  const btn = getBtnFromText("Sell for", true);
  if (!btn) print(ns, "No Sell for money btn");
  return;
}

//  ==============================================================

function getDivFromText(text: string) {
  const btns = doc.querySelectorAll<HTMLDivElement>('div[role="button"]');
  for (let i = 0; i < btns.length; i++) {
    if (btns.item(i).textContent === text) {
      return btns.item(i);
    }
  }
}

function getCityLocationBtn(text: string) {
  return doc.querySelector<HTMLSpanElement>(`span[aria-label="${text}"]`);
}

function getBtnFromText(text: string, startsWith = false) {
  const btns = doc.querySelectorAll<HTMLButtonElement>('button[type="button"]');
  for (let i = 0; i < btns.length; i++) {
    if (
      (!startsWith && btns.item(i).textContent?.trim() === text) ||
      (startsWith && btns.item(i).textContent?.trim().startsWith(text))
    ) {
      return btns.item(i);
    }
  }
}

function getFactionBtn(text: FactionName) {
  const factions = document.querySelectorAll<HTMLLIElement>('ul[role="listbox"] li[role="option"');
  for (let i = 0; i < factions.length; i++) {
    if (factions.item(i).textContent === text) {
      return factions.item(i);
    }
  }
}

function openMuiSelect(selector = 'div[role="combobox"]') {
  const el = doc.querySelector<HTMLDivElement>(selector);
  if (!el) return null;

  el.dispatchEvent(
    new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
      view: window,
    }),
  );
  el.click();
  return el;
}

function print(ns: NS, ...args: string[]): void {
  ns.print(args);
  ns.toast(args.join("\n"));
}
