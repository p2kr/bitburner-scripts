import { getAllServers } from "@/utils/getAllServers";
import { getNonBackdoored } from "@/utils/getNonBackdoored";
import { tryRoot } from "@/utils/tryRoot";
import { AutocompleteData, NS } from "@ns";

const SCHEMA: [string, string | boolean][] = [
  ["all", false],
  ["dry-run", false],
];

export async function main(ns: NS) {
  const flags = ns.flags(SCHEMA);
  const allFlag = Boolean(flags["all"]);
  const dryRun = Boolean(flags["dry-run"]);
  const positionalTarget = typeof flags._[0] === "string" ? flags._[0] : undefined;

  let targets = new Set<string>();
  if (allFlag || positionalTarget === "all") {
    targets = new Set(getAllServers(ns));
  } else if (positionalTarget) {
    targets = new Set([positionalTarget]);
  } else {
    targets = getNonBackdoored(ns);
  }

  const playerHack = ns.getHackingLevel();

  for (const target of targets) {
    const server = ns.getServer(target);
    if (server.backdoorInstalled || !tryRoot(ns, target)) {
      continue;
    }

    if ((server.requiredHackingSkill ?? 0) > playerHack) {
      ns.print(`Skipping ${target}: requires hacking ${server.requiredHackingSkill} (have ${playerHack})`);
      continue;
    }

    const networkPath = scanAll(ns, "home", target, ["home"]);
    if (networkPath === null) {
      ns.tprint(`Could not find path to ${target}`);
      continue;
    }

    if (dryRun) {
      ns.tprint(`[DRY-RUN] ${target}: ${networkPath.join(" -> ")}`);
      continue;
    }

    for (const host of networkPath) {
      ns.singularity.connect(host);
      if (host === target) {
        await ns.singularity.installBackdoor();
        ns.tprint(`Installed backdoor on ${host}`);
        ns.singularity.connect("home");
        break;
      }
    }
  }
}

function scanAll(ns: NS, start: string, target: string, path: string[]): string[] | null {
  for (const host of ns.scan(start)) {
    if (path.includes(host)) {
      continue;
    }

    path.push(host);
    if (host === target) {
      ns.print(`Found path: ${path.join(" -> ")}`);
      return [...path];
    }

    const finalPath = scanAll(ns, host, target, path);
    if (finalPath !== null) {
      return finalPath;
    }

    path.pop();
  }
  return null;
}

export function autocomplete(data: AutocompleteData) {
  return ["--all", "--dry-run", "all", ...data.servers];
}
