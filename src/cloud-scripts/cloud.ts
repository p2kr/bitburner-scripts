import { killDuplicates } from "@/utils/killDuplicates";
import { NS } from "@ns";

const WORKER = "/cloud-scripts/share.js";

const FLAGS = [
  ["home", false],
  ["reserved", 50],
] as any;

export async function main(ns: NS) {
  killDuplicates(ns);
  const flags = ns.flags(FLAGS);

  ns.disableLog("ALL");

  const scriptRam = ns.getScriptRam(WORKER, "home");
  if (scriptRam <= 0) {
    ns.tprint(`ERROR: ${WORKER} not found on home.`);
    return;
  }

  const isHomeEnabled = flags["home"] as boolean;
  while (true) {
    const servers = ns.cloud.getServerNames();
    if (isHomeEnabled) {
      servers.push("home");
    }
    if (servers.length === 0) {
      ns.print("No cloud servers found. Waiting...");
      await ns.sleep(5000);
      continue;
    }

    let totalThreads = 0;

    for (const server of servers) {
      const existing = ns.getRunningScript(WORKER, server);
      const existingThreads = existing?.threads ?? 0;

      const reservedRam = server == "home" ? (flags["reserved"] as number) : 0;
      const maxRam = ns.getServerMaxRam(server);
      const availRam = maxRam - ns.getServerUsedRam(server) - reservedRam;
      const freeThreads = Math.floor(availRam / scriptRam);

      // If server RAM was upgraded and existing instance isn't using full capacity, restart it
      if (existing && freeThreads > 0 && existingThreads === 0) {
        ns.kill(existing.pid);
      }

      if (freeThreads >= 1) {
        ns.scp(WORKER, server, "home");
        const pid = ns.exec(WORKER, server, freeThreads, Date.now());
        if (pid > 0) {
          totalThreads += existingThreads + freeThreads;
          continue;
        }
      }

      totalThreads += existingThreads;
    }

    // Wait 1s for new workers to register, then report accurate total threads & rep boost
    await ns.sleep(1000);
    const boost = ((ns.getSharePower() - 1) * 100).toFixed(1);
    ns.print(`[SHARE] Running ${totalThreads} threads across ${servers.length} servers (+${boost}% faction rep)`);
    await ns.sleep(1000);
  }
}
