import { NS } from "@ns";
import {
  accountsManager42,
  bellaCuore,
  cloudblare,
  deskMemo31,
  freshInstall10,
  laika4,
  octantVoxel,
  php54,
  zeroLogon,
} from "./solvers";

const files = {
  worm: "/dnet-scripts/worm.js",
  solvers: "/dnet-scripts/solvers.js",
} as const;

const VERSION = 1;

export async function main(ns: NS) {
  ns.atExit(() => exit(ns));
  do {
    // Get a list of all darknet hostnames directly connected to the current server
    const nearbyServers = ns.dnet.probe();

    // Attempt to authenticate with each of the nearby servers, and spread this script to them
    for (const hostname of nearbyServers) {
      const authenticationSuccessful = await serverSolver(ns, hostname);
      if (!authenticationSuccessful) {
        continue; // If we failed to auth, just move on to the next server
      }

      // If we have successfully authenticated, we can now copy and run this script on the target server
      ns.scp([ns.getScriptName(), files.solvers], hostname, "home");
      const pid = ns.exec(
        ns.getScriptName(),
        hostname,
        {
          preventDuplicates: true, // This prevents running multiple copies of this script
        },
        VERSION,
      );
      if (pid == 0) {
        ns.print("WARN", `[${hostname}] `, "Failed to run worm");
      }
    }

    if (ns.getHostname() == "home") {
      // This loops makes sure latest code is being run
      await ns.dnet.nextMutation();
      continue;
    }

    await ns.dnet.memoryReallocation();

    // Take advantage of the extra ram on darknet servers to run ns.dnet.phishingAttack calls for money
    await ns.dnet.phishingAttack();

    // Look for .cache files on this server and open them
    const caches = ns.ls(ns.getHostname(), ".cache");
    for (const cache of caches) {
      const resp = ns.dnet.openCache(cache, true);
      if (resp.success && resp.message.indexOf("exe") != -1) {
        ns.tprint(`SUCCESS: [${ns.getHostname()}] DARKNET: `, resp.message);
      }
    }

    ns.dnet.unleashStormSeed();
    // await ns.dnet.promoteStock('MGCP')

    await ns.dnet.nextMutation();
  } while (true);
}

export async function serverSolver(ns: NS, hostname: string): Promise<boolean> {
  // Get key info about the server, so we know what kind it is and how to authenticate with it
  const details = ns.dnet.getServerDetails(hostname);
  if (!details.isConnectedToCurrentServer || !details.isOnline) {
    // If the server isn't connected or is offline, we can't authenticate
    return false;
  }
  // If you are already authenticated to that server with this script, you don't need to do it again
  if (details.hasSession) {
    return true;
  }

  switch (details.modelId) {
    case "ZeroLogon":
      return zeroLogon(ns, hostname, details);
    case "CloudBlare(tm)":
      return cloudblare(ns, hostname, details);
    case "DeskMemo_3.1":
      return deskMemo31(ns, hostname, details);
    case "FreshInstall_1.0":
      return freshInstall10(ns, hostname, details);
    case "OctantVoxel":
      return octantVoxel(ns, hostname, details);
    case "PHP 5.4":
      return php54(ns, hostname, details);
    case "Laika4":
      return laika4(ns, hostname, details);
    case "AccountsManager_4.2":
      return accountsManager42(ns, hostname, details);
    case "BellaCuore":
      return bellaCuore(ns, hostname, details);

    // TODO: handle other models of darknet servers here
    // TODO: get recent server logs with `await ns.dnet.heartbleed(hostname)` for more detailed logging on failed auth attempts
    default:
      ns.print(`Unrecognized modelId: ${details.modelId}`);
      return false;
  }
}

function exit(ns: NS) {
  // TODO: Stop all worms
}
