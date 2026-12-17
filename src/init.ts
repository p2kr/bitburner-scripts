import { AutocompleteData, NS, _ValueOf } from "@ns";
import { usefulPrograms } from "./singularity/programs";
import { killDuplicates } from "./utils/killDuplicates";

const FLAGS = [
  ["once", false],
  ["auto", false], // shutdown when all programs are unlocked.
  ["reserved", 50],
  ["disableBladeburner", false],
  ["disableGo", false],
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
  go: "/go/play.js",
} as const satisfies Record<string, `${string}.js`>;

export async function main(ns: NS) {
  ns.disableLog("ALL");

  // Abort if not home
  if (ns.getHostname() != "home") {
    return ns.tprint("ERROR: Running outside home");
  }

  killDuplicates(ns);

  const flags = ns.flags(FLAGS);

  const once = flags.once as boolean;
  let reserved = flags.reserved as number;
  const autoKill = flags.auto as boolean;
  const disableBladeburner = flags.disableBladeburner as boolean;

  if (ns.getServerMaxRam("home") < 256) {
    reserved = Math.min(reserved, 15);
  }

  ns.print(
    `INFO: Orchestrator started | once=${once} | auto=${autoKill} | reserved=${reserved}GB | homeMaxRam=${ns.format.ram(
      ns.getServerMaxRam("home"),
    )}`,
  );

  do {
    await runAndWait(ns, SCRIPTS.work);
    await runAndWait(ns, SCRIPTS.program);
    await runAndWait(ns, SCRIPTS.ram);
    await runAndWait(ns, SCRIPTS.backdoor);
    await runAndWait(ns, SCRIPTS.faction);
    if (!flags.disableGo) {
      await runAndWait(ns, SCRIPTS.go);
    }

    if (!disableBladeburner) {
      await startBladeburner(ns);
    }
    launchScripts(ns, reserved);

    // If has all usefulPrograms and auto; kill.
    if (autoKill && usefulPrograms.every((v) => ns.fileExists(v))) {
      ns.print("SUCCESS: All useful programs unlocked (--auto). Shutting down.");
      break;
    }
  } while (!once && (await ns.sleep(5000)));
}

export function autocomplete(data: AutocompleteData) {
  data.flags(FLAGS);
  return [];
}

function launchDaemon(ns: NS, script: string, label: string) {
  const pid = ns.run(script);
  if (pid > 0) {
    ns.print(`SUCCESS: Launched ${label} (${script}, PID ${pid})`);
  } else {
    ns.print(
      `WARN: Failed to launch ${label} (${script}) — insufficient RAM (${ns.format.ram(
        ns.getScriptRam(script, "home"),
      )} needed)`,
    );
  }
}

function launchScripts(ns: NS, reserved: number) {
  const hasFormulas = ns.fileExists("Formulas.exe");
  const isDarknetUnlocked = ns.fileExists("DarkscapeNavigator.exe");

  // 1. Background daemons (launch before hacking scripts consume remaining RAM)
  if (isDarknetUnlocked && !ns.scriptRunning(SCRIPTS.worm, "home")) {
    launchDaemon(ns, SCRIPTS.worm, "Darknet Worm");
  }

  if (!ns.scriptRunning(SCRIPTS.cct, "home")) {
    launchDaemon(ns, SCRIPTS.cct, "CCT Solver");
  }

  const hasSuffBalance = ns.getServerMoneyAvailable("home") >= 10e9;
  const hasStocksApiAccess =
    ns.stock.hasWseAccount() && ns.stock.hasTixApiAccess() && ns.stock.has4SData() && ns.stock.has4SDataTixApi();

  if (hasStocksApiAccess && hasSuffBalance && !ns.scriptRunning(SCRIPTS.stocks, "home")) {
    launchDaemon(ns, SCRIPTS.stocks, "Stock Trader");
  }

  if (ns.gang.inGang() && !ns.scriptRunning(SCRIPTS.gang, "home")) {
    launchDaemon(ns, SCRIPTS.gang, "Gang Manager");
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
    const neededRam = ns.getScriptRam(targetExploit, "home");

    if (freeRam >= neededRam) {
      for (const oldScript of otherExploits) {
        if (ns.scriptRunning(oldScript, "home")) {
          ns.print(`INFO: Stopping ${oldScript} to switch to ${targetExploit}`);
          ns.scriptKill(oldScript, "home");
        }
      }
      const pid = ns.run(targetExploit, 1, ...targetArgs);
      if (pid > 0) {
        ns.print(`SUCCESS: Launched exploit ${targetExploit} (PID ${pid}) args=[${targetArgs.join(" ")}]`);
      } else {
        ns.print(`ERROR: Failed to start ${targetExploit} despite free RAM check`);
      }
    } else {
      ns.print(
        `WARN: Waiting for RAM to launch ${targetExploit} (free: ${ns.format.ram(freeRam)}, needed: ${ns.format.ram(
          neededRam,
        )})`,
      );
    }
  }
}

async function startBladeburner(ns: NS) {
  const player = ns.getPlayer();
  if (
    ((player.skills.strength >= 100 &&
      player.skills.defense >= 100 &&
      player.skills.dexterity >= 100 &&
      player.skills.agility >= 100) ||
      ns.bladeburner.inBladeburner()) &&
    !ns.scriptRunning(SCRIPTS.bladeburner, "home")
  ) {
    const pid = ns.run(SCRIPTS.bladeburner, {
      preventDuplicates: true,
    });
    if (pid > 0) {
      ns.print(`SUCCESS: Launched Bladeburner (${SCRIPTS.bladeburner}, PID ${pid})`);
    } else {
      ns.print(`WARN: Failed to launch Bladeburner (${SCRIPTS.bladeburner}) — insufficient RAM`);
    }
  }
}

async function runAndWait(ns: NS, script: string, maxPolls = 100) {
  const pid = ns.run(script, { preventDuplicates: true });
  if (pid <= 0) {
    if (!ns.scriptRunning(script, "home")) {
      ns.print(
        `WARN: Could not run ${script} — insufficient RAM (${ns.format.ram(ns.getScriptRam(script, "home"))} needed)`,
      );
    }
    return;
  }

  for (let i = 0; i < maxPolls && ns.isRunning(pid); i++) {
    await ns.sleep(100);
  }

  if (ns.isRunning(pid)) {
    ns.print(`WARN: ${script} (PID ${pid}) timed out after ${(maxPolls * 100) / 1000}s; continuing loop`);
  }
}
