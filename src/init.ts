import { FactionName, NS, ProgramName } from "@ns";
import { getNonBackdoored } from "./utils/getNonBackdoored";
import { killDuplicates } from "./utils/killDuplicates";

const FLAGS = [
  ["once", false],
  ["auto", false], // shutdown when all programs are unlocked.
  ["reserved", 50],
] as any;

export async function main(ns: NS) {
  ns.disableLog("scan");
  ns.disableLog("getServerMoneyAvailable");

  const flags = ns.flags(FLAGS);

  const once = flags.once as boolean;
  let reserved = flags.reserved as number;
  const autoKill = flags.auto as boolean;

  if (ns.getServerMaxRam("home") <= 100) {
    reserved = 15;
  }

  killDuplicates(ns);

  // Abort if not home
  if (ns.getHostname() != "home") {
    return ns.tprint("ERROR: Running outside home");
  }

  do {
    handleWork(ns);
    buyPrograms(ns);
    upgradeHomeServer(ns);
    launchScripts(ns, reserved);
    await backdoorFactions(ns);
    joinFactions(ns);

    // If has all usefulPrograms and auto; kill.
    if (autoKill && usefulPrograms.every((v) => ns.fileExists(v))) {
      break;
    }
  } while (!once && (await ns.sleep(5000)));
}

function handleWork(ns: NS) {
  const currWork = ns.singularity.getCurrentWork();
  if (currWork !== null && currWork.type !== "CRIME") return;
  if (ns.bladeburner.getCurrentAction() != null) return;

  const crimeType = currWork?.crimeType;
  const targetCrime = ns.singularity.getCrimeChance("Homicide") >= 1 ? "Homicide" : "Mug";

  if (crimeType !== targetCrime) {
    ns.singularity.commitCrime(targetCrime, false);
  }
}

const usefulPrograms: ProgramName[] = [
  "BruteSSH.exe",
  "FTPCrack.exe",
  "relaySMTP.exe",
  "HTTPWorm.exe",
  "DarkscapeNavigator.exe",
  "SQLInject.exe",
  "Formulas.exe",
];

function buyPrograms(ns: NS): void {
  // 1. Buy TOR router first; skip darkweb loop until we actually own TOR
  if (ns.hasTorRouter() || ns.singularity.purchaseTor()) {
    for (const prog of usefulPrograms) {
      if (ns.fileExists(prog, "home")) continue;

      const cost = ns.singularity.getDarkwebProgramCost(prog);
      if (cost > 0 && ns.getServerMoneyAvailable("home") >= cost) {
        ns.singularity.purchaseProgram(prog);
      }
    }
  }

  // 2. Buy Stock Market access in logical dependency & utility order:
  //    WSE Account ($200m) -> TIX API ($5b) -> 4S Market Data ($1b) -> 4S TIX API ($25b)
  if (!ns.stock.hasWseAccount()) {
    ns.stock.purchaseWseAccount();
  }
  if (ns.stock.hasWseAccount()) {
    if (!ns.stock.hasTixApiAccess()) {
      ns.stock.purchaseTixApi();
    }
    if (!ns.stock.has4SData()) {
      ns.stock.purchase4SMarketData();
    }
    if (ns.stock.hasTixApiAccess() && ns.stock.has4SData() && !ns.stock.has4SDataTixApi()) {
      ns.stock.purchase4SMarketDataTixApi();
    }
  }
}

function upgradeHomeServer(ns: NS) {
  const ratio = 0.5;
  if (ns.singularity.getUpgradeHomeRamCost() <= ns.getServerMoneyAvailable("home") * ratio) {
    ns.singularity.upgradeHomeRam();
  }
  if (ns.singularity.getUpgradeHomeCoresCost() <= ns.getServerMoneyAvailable("home") * ratio) {
    ns.singularity.upgradeHomeCores();
  }
}

function launchScripts(ns: NS, reserved: number) {
  const hasFormulas = ns.fileExists("Formulas.exe");
  const isDarknetUnlocked = ns.fileExists("DarkscapeNavigator.exe");

  const programs: ProgramName[] = ["BruteSSH.exe", "FTPCrack.exe", "relaySMTP.exe", "HTTPWorm.exe", "SQLInject.exe"];
  const hasAllPortPrograms = programs.every((prog) => ns.fileExists(prog));

  const earlyExploitScript = "/hack-scripts/early-exploit.js";
  const midExploitScript = "/hack-scripts/mid-exploit.js";
  const lateExploitScript = "/hack-scripts/late-exploit.js";
  const wormScript = "/dnet-scripts/worm.js";
  const cctScript = "/cct-scripts/cct.js";
  const stocksScript = "/stocks-scripts/stock-trader.js";
  const gangScript = "/gang-scripts/auto-manage-gang.js";

  // 1. Background daemons (launch before hacking scripts consume remaining RAM)
  if (isDarknetUnlocked && !ns.scriptRunning(wormScript, "home")) {
    ns.run(wormScript);
  }

  if (!ns.scriptRunning(cctScript, "home")) {
    ns.run(cctScript);
  }

  const hasSuffBalance = ns.getServerMoneyAvailable("home") >= 50e9;
  const hasStocksApiAccess =
    ns.stock.hasWseAccount() && ns.stock.hasTixApiAccess() && ns.stock.has4SData() && ns.stock.has4SDataTixApi();

  if (hasStocksApiAccess && hasSuffBalance && !ns.scriptRunning(stocksScript, "home")) {
    ns.run(stocksScript);
  }

  if (ns.gang.inGang() && !ns.scriptRunning(gangScript)) {
    ns.run(gangScript);
  }

  // 2. Select single active exploit tier
  const homeMaxRam = ns.getServerMaxRam("home");
  // const canRunLate = hasFormulas && hasAllPortPrograms && homeMaxRam >= 1024; // adjust RAM gate to match late-exploit's minimum
  const canRunLate = false;
  let targetExploit = earlyExploitScript;
  let targetArgs: (string | number)[] = ["--home", "--reserved", reserved];

  if (canRunLate) {
    targetExploit = lateExploitScript;
    targetArgs = [];
  } else if (hasFormulas) {
    targetExploit = midExploitScript;
  }

  if (!ns.scriptRunning(targetExploit, "home")) {
    const otherExploits = [earlyExploitScript, midExploitScript, lateExploitScript].filter((s) => s !== targetExploit);
    const freedRam = otherExploits.reduce(
      (sum, s) => sum + (ns.scriptRunning(s, "home") ? ns.getScriptRam(s, "home") : 0),
      0,
    );
    const freeRam = homeMaxRam - ns.getServerUsedRam("home") + freedRam;

    if (freeRam >= ns.getScriptRam(targetExploit, "home")) {
      for (const oldScript of otherExploits) {
        ns.scriptKill(oldScript, "home");
      }
      ns.run(targetExploit, 1, ...targetArgs);
    }
  }
}

async function backdoorFactions(ns: NS) {
  const servers = getNonBackdoored(ns);
  if (servers.size == 0) return;

  for (const host of servers) {
    const queue: string[][] = [["home"]];
    const visited = new Set<string>(["home"]);

    let path: string[] = [];

    while (queue.length > 0) {
      path = queue.shift() || [];
      const current = path[path.length - 1];

      if (current === host) {
        break;
      }

      for (const neighbor of ns.scan(current)) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push([...path, neighbor]);
        }
      }
    }
    if (path[path.length - 1] !== host) continue;
    for (const p of path) {
      ns.singularity.connect(p);
    }
    await ns.singularity.installBackdoor();
    ns.singularity.connect("home"); // Return home
  }
}

function joinFactions(ns: NS) {
  const CITY_FACTIONS: Set<FactionName> = new Set([
    "Sector-12",
    "Aevum",
    "Volhaven",
    "Chongqing",
    "New Tokyo",
    "Ishima",
  ]);
  for (const faction of ns.singularity.checkFactionInvitations()) {
    if (CITY_FACTIONS.has(faction)) continue;
    ns.singularity.joinFaction(faction);
  }
}
