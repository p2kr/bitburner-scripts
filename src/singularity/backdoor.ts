import { getAllServers } from "@/utils/getAllServers";
import { getNonBackdoored } from "@/utils/getNonBackdoored";
import { AutocompleteData, NS } from "@ns";

export async function main(ns: NS) {
  let targets = new Set<string>();
  if (!ns.args[0]) {
    targets = getNonBackdoored(ns);
  } else if (ns.args[0] === "all") {
    targets = new Set(getAllServers(ns));
  } else {
    targets = new Set([ns.args[0] as string]);
  }
  for (const target of targets) {
    ns.print(`Searching network path to ${target}`);

    const networkPath = scanAll(ns, "home", target, ["home"]);
    if (networkPath === null) {
      ns.tprint(`Could not find path to ${target}`);
      return;
    }

    for (const server of networkPath) {
      ns.singularity.connect(server);
      if (server === target) {
        await ns.singularity.installBackdoor();
        ns.tprint(`Installed backdoor on ${server}`);
        ns.singularity.connect("home");
        break;
      }
    }
  }
}

function scanAll(ns: NS, start: string, target: string, path: string[]): string[] | null {
  const connectedHosts = ns.scan(start);
  for (const host of connectedHosts) {
    if (!path.includes(host)) {
      path.push(host);
      if (host === target) {
        ns.print(`Found path: ${path.join(" -> ")}`);
        return path;
      }
      const finalPath = scanAll(ns, host, target, path);
      if (finalPath !== null) {
        return finalPath;
      }
      // Target not found along this branch; backtrack.
      path.pop();
    }
  }
  return null;
}

export function autocomplete(data: AutocompleteData) {
  return ["all", ...data.servers];
}
