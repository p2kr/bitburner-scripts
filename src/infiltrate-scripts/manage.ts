import { parseNumber } from "@/utils/common";
import { initializeHud } from "@/utils/hud";
import prettyMs from "@/vendor/pretty-ms";
import { AutocompleteData, FactionName, ILocation, NS, ToastVariant } from "@ns";
import { bestInfiltrationTargets } from "./best-targets";

const FLAGS: [string, string | number | boolean | string[]][] = [
  ["money", false],
  ["rep", ""],
  ["limit", "10k"],
  ["test", false],
];

// FIXED: document costs 25 GB ram. window costs another 25 GB ram.
const doc: Document = globalThis["document"];

interface RunConfig {
  runForMoney: boolean;
  repForFaction: FactionName;
  limit: number;
  isTest: boolean;
}

export function autocomplete(data: AutocompleteData, args: string[]): string[] {
  data.flags(FLAGS);
  if (args.at(-1) === "--rep" || args.at(-2) === "--rep") {
    return Object.values(data.enums.FactionName).map((f) => (f.includes(" ") ? `"${f}"` : f));
  }
  return [];
}

export async function main(ns: NS) {
  ns.ui.openTail();
  ns.disableLog("ALL");

  const config = parseConfig(ns);
  if (!config) {
    return;
  }

  const initialMetric = getMetric(ns, config);
  const modeLabel = config.runForMoney ? "Money" : `Rep (${config.repForFaction})`;
  ns.print(`INFO: Starting infiltration | Mode: ${modeLabel} | Limit: ${ns.format.number(config.limit)}`);

  const startTime = Date.now();
  let runCount = 0;
  let prevProgress = 0;

  // TODO: Replace with <curr turn>/<max turns> or <current time>/<eta>
  const { hudUpdate, hudCleanup } = initializeHud("Turns", "0/?");
  ns.atExit(hudCleanup);

  do {
    const target = resolveTarget(ns, config);
    if (!target) {
      return;
    }

    if (!ensureInCity(ns, target.city)) {
      return;
    }

    if (runCount === 0) {
      hudUpdate(formatHudProgress(ns, config, target, 0, 0, startTime));
    }

    runCount++;
    ns.print(`INFO: Run #${runCount} -> ${target.name} (${target.city})`);

    if (!(await startInfiltration(ns, target))) {
      return;
    }
    if (!(await chooseReward(ns, config.runForMoney ? "money" : "rep", config.repForFaction))) {
      return;
    }

    const progress = getMetric(ns, config) - initialMetric;
    logProgress(ns, runCount, progress, prevProgress, config.limit, startTime);
    hudUpdate(formatHudProgress(ns, config, target, runCount, progress, startTime));
    prevProgress = progress;

    if (progress >= config.limit) {
      print(
        ns,
        `SUCCESS: Finished ${runCount} runs in ${prettyMs(Date.now() - startTime)} | Total: +${ns.format.number(
          progress,
        )}`,
      );
      break;
    }
  } while (await ns.sleep(1000));
}

// ==============================================================
// Config & Loop Helpers
// ==============================================================

function parseConfig(ns: NS): RunConfig | null {
  const flags = ns.flags(FLAGS);

  const repForFaction = String(flags.rep) as FactionName;
  const runForMoney = Boolean(flags.money) || !repForFaction;
  const rawLimit = flags.limit;
  const limit = rawLimit ? parseNumber(String(rawLimit)) : Infinity;

  if (flags.rep != "" && runForMoney) {
    ns.tprint("ERROR: Use either --money or --rep, not both");
    return null;
  }

  if (Number.isNaN(limit) || limit <= 0) {
    ns.tprint("ERROR: Invalid --limit value");
    return null;
  }

  const factions = new Set(Object.values(ns.enums.FactionName));
  if (!runForMoney && !factions.has(repForFaction)) {
    ns.tprint(`ERROR: Invalid faction name: "${repForFaction}"`);
    return null;
  }

  return {
    runForMoney,
    repForFaction,
    limit,
    isTest: Boolean(flags.test),
  };
}

function resolveTarget(ns: NS, config: RunConfig) {
  // TODO: Reduce 15 GB RAM cost if bestInfiltrationTargets imports Singularity/heavy NS APIs.
  // Often caching target rankings in a small JSON file or port reduces main script RAM.
  const bestTargets = bestInfiltrationTargets(ns, config.runForMoney ? "sellCash" : "tradeRep");
  const target = config.isTest ? bestTargets.at(-1) : bestTargets[0];

  if (!target) {
    print(ns, "ERROR: No possible infiltration target");
    return null;
  }

  return target;
}

function ensureInCity(ns: NS, targetCity: ILocation["city"]): boolean {
  const player = ns.getPlayer();
  if (targetCity === player.city) {
    return true;
  }

  const travelCost = 200_000;
  if (player.money < travelCost) {
    print(ns, "ERROR: Not enough money to travel");
    return false;
  }

  ns.print(`INFO: Traveling from ${player.city} to ${targetCity}`);
  ns.singularity.travelToCity(targetCity);
  return true;
}

function getMetric(ns: NS, config: RunConfig): number {
  return config.runForMoney ? ns.getPlayer().money : ns.singularity.getFactionRep(config.repForFaction);
}

function logProgress(
  ns: NS,
  runCount: number,
  progress: number,
  prevProgress: number,
  limit: number,
  startTime: number,
): void {
  const gained = progress - prevProgress;
  const pct = Number.isFinite(limit) ? ` (${((progress / limit) * 100).toFixed(1)}%)` : "";
  const rate = progress / ((Date.now() - startTime) / 1000);

  ns.print(
    `SUCCESS: Run #${runCount} +${ns.format.number(gained)} | ` +
      `Total: ${ns.format.number(progress)} / ${ns.format.number(limit)}${pct} | ` +
      `Rate: ${ns.format.number(rate)}/s`,
  );
}

function print(ns: NS, ...args: string[]): void {
  const text = args.join(" ");
  ns.print(text);
  const variants: ToastVariant[] = ["success", "info", "warning", "error"];
  const v = variants.find((v) => text.toLowerCase().trim().startsWith(v)) || "info";

  if (!globalThis["document"].hasFocus()) {
    Notification.requestPermission().then(
      (p) => {
        if (p === "granted") {
          new Notification("Infiltration Message", {
            body: text,
          });
        }
      },
      () => {
        // no-op
      },
    );
  }

  ns.toast(text, v);
}

// ==============================================================
// Infiltration & Rewards
// ==============================================================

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
        ns.print(`SUCCESS: Collected rep for ${repForFaction}`);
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

function formatHudProgress(
  ns: NS,
  config: RunConfig,
  target: { sellCash: string; tradeRep: string },
  runCount: number,
  progress: number,
  startTime: number,
): string {
  if (!Number.isFinite(config.limit)) {
    return `${runCount}/∞`;
  }

  if (runCount === 0 || progress <= 0) {
    const rewardStr = config.runForMoney ? target.sellCash : target.tradeRep;
    const rewardPerRun = parseNumber(rewardStr.replace(/^\$/, ""));
    const estTotal = rewardPerRun > 0 ? Math.ceil(config.limit / rewardPerRun) : null;
    return estTotal ? `${runCount}/${estTotal}` : `${runCount}/?`;
  }

  const remaining = Math.max(0, config.limit - progress);
  const totalRuns = runCount + Math.ceil(remaining / (progress / runCount));
  const eta =
    remaining > 0
      ? ` (${prettyMs((remaining / progress) * (Date.now() - startTime), {
          hideSeconds: true,
        })})`
      : "";

  return `${runCount}/${totalRuns}${eta}`;
}

// ==============================================================
// DOM Helpers
// ==============================================================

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

function openMuiSelect(selector = 'div[role="combobox"]') {
  const el = doc.querySelector<HTMLDivElement>(selector);
  if (!el) {
    return null;
  }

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
  if (!el) {
    return false;
  }

  const propsKey = Object.keys(el).find((k) => k.startsWith("__reactProps$"));
  if (!propsKey) {
    return false;
  }

  const props = (el as unknown as Record<string, { onClick?: (e: unknown) => void }>)[propsKey];
  if (typeof props?.onClick !== "function") {
    return false;
  }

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
