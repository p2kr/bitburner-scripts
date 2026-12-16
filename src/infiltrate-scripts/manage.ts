import { parseNumber } from "@/utils/common";
import { AutocompleteData, FactionName, ILocation, NS } from "@ns";
import { bestInfiltrationTargets } from "./best-targets";

const FLAGS: [string, string | number | boolean | string[]][] = [
  ["money", false],
  ["rep", ""],
  ["limit", "10k"],
  ["test", false],
];

export function autocomplete(data: AutocompleteData, args: string[]): string[] {
  data.flags(FLAGS);
  if (args.at(-1) === "--rep" || args.at(-2) === "--rep") {
    return Object.values(data.enums.FactionName).map((f) => (f.includes(" ") ? `"${f}"` : f));
  }
  return [];
}

export async function main(ns: NS) {
  ns.ui.openTail();
  ns.disableLog("sleep");

  const flags = ns.flags(FLAGS);

  const repForFaction = String(flags.rep) as FactionName;
  const runForMoney = Boolean(flags.money) || !repForFaction;
  const rawLimit = flags.limit;
  const limit = rawLimit ? parseNumber(String(rawLimit)) : Infinity;

  if (flags.rep != "" && runForMoney) {
    ns.tprint("ERROR: Use either --money or --rep, not both");
    return;
  }

  if (Number.isNaN(limit) || limit <= 0) {
    ns.tprint("ERROR: Invalid --limit value");
    return;
  }

  const factions = new Set(Object.values(ns.enums.FactionName));
  if (!runForMoney && !factions.has(repForFaction)) {
    ns.tprint(`ERROR: Invalid faction name: "${repForFaction}"`);
    return;
  }

  // Inital limit check.
  const currMoney = runForMoney ? ns.getPlayer().money : 0;
  const currFactionRep = runForMoney ? 0 : ns.singularity.getFactionRep(repForFaction);

  do {
    // TODO: Reduce 15 GB RAM cost if bestInfiltrationTargets imports Singularity/heavy NS APIs.
    // Often caching target rankings in a small JSON file or port reduces main script RAM.
    const bestTarget: ILocation = flags.test
      ? { city: "Sector-12", name: "Joe's Guns" }
      : bestInfiltrationTargets(ns, runForMoney ? "sellCash" : "tradeRep")[0];
    if (!bestTarget) {
      ns.tprint("ERROR: No possible infiltration target");
      return;
    }

    const player = ns.getPlayer();
    if (bestTarget.city !== player.city) {
      const travelCost = 200_000;
      if (player.money < travelCost) {
        ns.tprint("ERROR: Not enough money to travel");
        return;
      }
      ns.singularity.travelToCity(bestTarget.city);
    }

    if (!(await startInfiltration(ns, bestTarget))) {
      return;
    }

    if (!(await chooseReward(ns, runForMoney ? "money" : "rep", repForFaction))) {
      return;
    }

    // Validate limits.
    const progress = runForMoney
      ? ns.getPlayer().money - currMoney
      : ns.singularity.getFactionRep(repForFaction) - currFactionRep;

    if (progress >= limit) {
      break;
    }
  } while (await ns.sleep(1000));
}

// FIXED:  document costs 25 GB ram. window costs another 25 Gb ram.
const doc: Document = globalThis["document"];

async function startInfiltration(ns: NS, bestTarget: ILocation): Promise<boolean> {
  const cityEl = getDivFromText("City");
  if (cityEl) {
    cityEl.click();
    await ns.sleep(100);
  }

  const locBtn = getCityLocationBtn(bestTarget.name);
  if (!locBtn) {
    print(ns, `ERROR: Unable to find location: ${bestTarget.name}`);
    return false;
  }
  locBtn.click();
  await ns.sleep(100);

  const infilBtn = getBtnFromText("Infiltrate Company");
  if (!infilBtn) {
    print(ns, "ERROR: Unable to find Infiltrate Company button");
    return false;
  }
  if (!clickTrusted(infilBtn)) {
    print(ns, "ERROR: Unable to click Infiltrate Company button");
    return false;
  }

  await ns.sleep(1000);

  // Re-query inside the loop so it actually detects when infiltration ends.
  while (getBtnFromText("Cancel Infiltration")) {
    await ns.sleep(1000);
  }

  return true;
}

async function chooseReward(ns: NS, reward: "money" | "rep", repForFaction: FactionName): Promise<boolean> {
  let failedRep = false;
  if (reward === "rep") {
    openMuiSelect();
    await ns.sleep(150);
    const factionOption = getFactionBtn(repForFaction);
    if (factionOption) {
      factionOption.click();
      await ns.sleep(150);
      const tradeBtn = getBtnFromText("Trade for", true);
      if (tradeBtn) {
        tradeBtn.click();
        ns.print("SUCCESS: Collected rep for ", repForFaction);
        return true;
      }
    }
    print(ns, "WARNING: Faction not found or trade button missing. Selling for money instead.");
    failedRep = true;
  }

  const sellBtn = getBtnFromText("Sell for", true);
  if (!sellBtn) {
    print(ns, "ERROR: No 'Sell for' button found");
    return false;
  }
  sellBtn.click();
  ns.print("SUCCESS: Collected cash");
  return !failedRep;
}

function getDivFromText(text: string) {
  const btns = doc.querySelectorAll<HTMLDivElement>('div[role="button"]');
  for (let i = 0; i < btns.length; i++) {
    const el = btns.item(i);
    if (el?.textContent?.trim() === text) {
      return el;
    }
  }
  return undefined;
}

function getCityLocationBtn(text: string) {
  return doc.querySelector<HTMLSpanElement>(`span[aria-label="${text}"]`);
}

function getBtnFromText(text: string, startsWith = false) {
  const btns = doc.querySelectorAll<HTMLButtonElement>('button[type="button"]');
  for (let i = 0; i < btns.length; i++) {
    const el = btns.item(i);
    const label = el?.textContent?.trim() ?? "";
    if ((!startsWith && label === text) || (startsWith && label.startsWith(text))) {
      return el;
    }
  }
  return undefined;
}

function getFactionBtn(text: FactionName) {
  const factions = doc.querySelectorAll<HTMLLIElement>('ul[role="listbox"] li[role="option"]');
  for (let i = 0; i < factions.length; i++) {
    const el = factions.item(i);
    if (el?.textContent?.trim() === text) {
      return el;
    }
  }
  return undefined;
}

function print(ns: NS, ...args: string[]): void {
  ns.print(args.join(" "));
  ns.toast(args.join("\n"));
}

function openMuiSelect(selector = 'div[role="combobox"]') {
  const el = doc.querySelector<HTMLDivElement>(selector);
  if (!el) return null;

  el.dispatchEvent(
    new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
      view: globalThis as any,
    }),
  );
  el.click();
  return el;
}

function clickTrusted(el: HTMLElement | null | undefined): boolean {
  if (!el) return false;

  const propsKey = Object.keys(el).find((k) => k.startsWith("__reactProps$"));
  if (!propsKey) return false;

  const props = (el as unknown as Record<string, { onClick?: (e: unknown) => void }>)[propsKey];
  if (typeof props?.onClick !== "function") return false;

  props.onClick({
    isTrusted: true,
    target: el,
    currentTarget: el,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    preventDefault: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    stopPropagation: () => {},
  });
  return true;
}
