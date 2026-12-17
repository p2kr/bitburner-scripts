import { getAllServers } from "@/utils/getAllServers";
import { NS } from "@ns";
import { FILES } from "./utils";

const FLAGS: [string, string | number | boolean | string[]][] = [
  ["home", false],
  ["purchased", false],
  ["all", false],
  ["reserved", 50], // Always reserve RAM on 'home' server
];

export async function main(ns: NS) {
  ns.disableLog("ALL");
  const flags = ns.flags(FLAGS);

  const includeHome = flags["home"] as boolean;
  const includePurchased = flags["purchased"] as boolean;
  const includeAllHosts = flags["all"] as boolean;
  const reservedHomeRam = flags["reserved"] as number;

  const weakenRam = ns.getScriptRam(FILES.weaken);
  const growRam = ns.getScriptRam(FILES.grow);

  let oldTarget = "";
  while (true) {
    // Exploit joesguns for max hacking XP
    const target = findBestTarget(ns); //"joesguns";
    if (oldTarget != target) {
      ns.tprint("Changing exp farm to ", target);
      oldTarget = target;
    }

    // Refresh hosts dynamically so newly rooted or purchased servers join automatically
    let hosts = includeAllHosts ? getAllServers(ns) : [];
    if (includePurchased) {
      hosts = hosts.concat(ns.cloud.getServerNames());
    }
    if (includeHome) {
      hosts.push("home");
    }

    if (hosts.length == 0) {
      ns.tprint("ERROR: No host selected");
      return;
    }

    const availMoney = ns.getServerMoneyAvailable(target);
    const maxMoney = ns.getServerMaxMoney(target);
    const currSec = ns.getServerSecurityLevel(target);
    const minSec = ns.getServerMinSecurityLevel(target);

    let totalLaunched = 0;

    for (const host of hosts) {
      if (host !== "home") {
        ns.scp([FILES.weaken, FILES.grow], host, "home");
      }

      const resRam = host === "home" ? reservedHomeRam : 0;
      const freeRam = Math.max(0, ns.getServerMaxRam(host) - ns.getServerUsedRam(host) - resRam);

      // 1. Min out security first so grow/weaken run at maximum speed
      if (currSec > minSec) {
        ns.print("Reducing security");
        const thW = Math.floor(freeRam / weakenRam);
        if (thW > 0) {
          ns.exec(FILES.weaken, host, thW, target);
          totalLaunched += thW;
        }
        continue;
      }

      // 2. Max out money with a 12:1 grow-to-weaken ratio so security never drifts up
      if (availMoney < maxMoney) {
        ns.print("Maximizing money");
        const maxScriptRam = Math.max(weakenRam, growRam);
        const totalThreads = Math.floor(freeRam / maxScriptRam);
        if (totalThreads > 0) {
          const thW = Math.max(1, Math.ceil(totalThreads / 13));
          const thG = totalThreads - thW;

          if (thW > 0) {
            ns.exec(FILES.weaken, host, thW, target);
          }
          if (thG > 0) {
            ns.exec(FILES.grow, host, thG, target);
          }
          totalLaunched += totalThreads;
        }
        continue;
      }

      // 3. Target is prepped (min security + max money): spam pure grow for max XP/sec
      const thG = Math.floor(freeRam / growRam);
      if (thG > 0) {
        ns.exec(FILES.grow, host, thG, target);
        totalLaunched += thG;
      }
    }

    if (totalLaunched > 0) {
      ns.print(`Dispatched ${totalLaunched} threads against ${target}.`);
    }

    // Sleep briefly so completed single-shot workers free RAM for the next wave
    await ns.sleep(1000);
  }
}

function findBestTarget(ns: NS) {
  const servers = getAllServers(ns);

  const player = ns.getPlayer();
  let maxHackExpPerSec = 0;
  let bestServer = "joesguns";
  for (const host of servers) {
    const details = ns.getServer(host);
    const hackExpPerSec = ns.formulas.hacking.hackExp(details, player) / ns.formulas.hacking.growTime(details, player);
    if (hackExpPerSec > maxHackExpPerSec) {
      maxHackExpPerSec = hackExpPerSec;
      bestServer = host;
    }
  }
  return bestServer;
}
