import { NS, _ValueOf } from "@ns";
import { usefulPrograms } from "./singularity/programs";
import { killDuplicates } from "./utils/killDuplicates";

const FLAGS = [
  ["once", false],
  ["auto", false], // shutdown when all programs are unlocked.
  ["reserved", 50],
] as any;

type DuplicateOf<T extends Record<string, string>> = _ValueOf<{
  [K in keyof T]: T[K] extends _ValueOf<Omit<T, K>> ? `Duplicate path: ${T[K]}` : never;
}>;

// Fails compile-time check if any two entries have the same path
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _uniqueScripts: [DuplicateOf<typeof SCRIPTS>] extends [never] ? true : DuplicateOf<typeof SCRIPTS> = true;

export const SCRIPTS = {
  earlyExploit: "/hack-scripts/early-exploit.js",
  midExploit: "/hack-scripts/mid-exploit.js",
  worm: "/dnet-scripts/worm.js",
  cct: "/cct-scripts/cct.js",
  stocks: "/stocks-scripts/stock-trader.js",
  gang: "/gang-scripts/auto-manage-gang.js",
  backdoor: "/singularity/backdoor.js",
  faction: "/singularity/faction.js",
  ram: "/singularity/ram.js",
  program: "/singularity/programs.js",
  work: "/singularity/work.js",
  bladeburner: "/bladeburners/bladeburner.js",
} as const satisfies Record<string, `${string}.js`>;

export async function main(ns: NS) {
  ns.disableLog("scan");
  ns.disableLog("getServerMoneyAvailable");

  const flags = ns.flags(FLAGS);

  const once = flags.once as boolean;
  let reserved = flags.reserved as number;
  const autoKill = flags.auto as boolean;

  if (ns.getServerMaxRam("home") < 256) {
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
    backdoorFactions(ns);
    joinFactions(ns);
    startBladeburner(ns);

    // If has all usefulPrograms and auto; kill.
    if (autoKill && usefulPrograms.every((v) => ns.fileExists(v))) {
      break;
    }
  } while (!once && (await ns.sleep(5000)));
}

function launchScripts(ns: NS, reserved: number) {
  const hasFormulas = ns.fileExists("Formulas.exe");
  const isDarknetUnlocked = ns.fileExists("DarkscapeNavigator.exe");

  // 1. Background daemons (launch before hacking scripts consume remaining RAM)
  if (isDarknetUnlocked && !ns.scriptRunning(SCRIPTS.worm, "home")) {
    ns.run(SCRIPTS.worm);
  }

  if (!ns.scriptRunning(SCRIPTS.cct, "home")) {
    ns.run(SCRIPTS.cct);
  }

  const hasSuffBalance = ns.getServerMoneyAvailable("home") >= 10e9;
  const hasStocksApiAccess =
    ns.stock.hasWseAccount() && ns.stock.hasTixApiAccess() && ns.stock.has4SData() && ns.stock.has4SDataTixApi();

  if (hasStocksApiAccess && hasSuffBalance && !ns.scriptRunning(SCRIPTS.stocks, "home")) {
    ns.run(SCRIPTS.stocks);
  }

  if (ns.gang.inGang() && !ns.scriptRunning(SCRIPTS.gang, "home")) {
    ns.run(SCRIPTS.gang);
  }

  // 2. Select single active exploit tier
  const homeMaxRam = ns.getServerMaxRam("home");
  const canRunEarly = homeMaxRam < 128;
  let targetExploit: string = SCRIPTS.earlyExploit;
  let targetArgs: (string | number)[] = ["--home", "--reserved", reserved];

  if (canRunEarly) {
    targetExploit = SCRIPTS.earlyExploit;
    targetArgs = [];
  } else if (hasFormulas) {
    targetExploit = SCRIPTS.midExploit;
  }

  if (!ns.scriptRunning(targetExploit, "home")) {
    const otherExploits = [SCRIPTS.earlyExploit, SCRIPTS.midExploit].filter((s) => s !== targetExploit);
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

function backdoorFactions(ns: NS) {
  ns.run(SCRIPTS.backdoor, {
    preventDuplicates: true,
  });
}

function joinFactions(ns: NS) {
  ns.run(SCRIPTS.faction, {
    preventDuplicates: true,
  });
}

function startBladeburner(ns: NS) {
  const player = ns.getPlayer();
  if (
    player.skills.strength >= 100 &&
    player.skills.defense >= 100 &&
    player.skills.dexterity >= 100 &&
    player.skills.agility >= 100 &&
    !ns.bladeburner.inBladeburner() &&
    !ns.scriptRunning(SCRIPTS.bladeburner, "home")
  ) {
    ns.run(SCRIPTS.bladeburner, {
      preventDuplicates: true,
    });
  }
}

function handleWork(ns: NS) {
  ns.run(SCRIPTS.work, {
    preventDuplicates: true,
  });
}

function buyPrograms(ns: NS): void {
  ns.run(SCRIPTS.program, {
    preventDuplicates: true,
  });
}

function upgradeHomeServer(ns: NS) {
  ns.run(SCRIPTS.ram, {
    preventDuplicates: true,
  });
}
