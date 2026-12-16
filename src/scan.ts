import { AutocompleteData, NS, ProgramName } from "@ns";
import table from "./utils/table";

export async function main(ns: NS) {
  const target = ns.args[0] as string;
  if (!target) {
    throw "no target selected";
  }

  const queue: string[][] = [["home"]];
  const visited = new Set<string>(["home"]);

  let path: string[] = [];

  while (queue.length > 0) {
    path = queue.shift() || [];
    const current = path[path.length - 1];

    if (current === target) {
      break;
    }

    for (const neighbor of ns.scan(current)) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push([...path, neighbor]);
      }
    }
  }
  let cmd = "";
  for (const p of path) {
    cmd += `connect ${p}; `;
  }
  if (ns.fileExists("AutoLink.exe" as ProgramName)) {
    ns.ramOverride(ns.getScriptRam(ns.getScriptName()) + 5);
    const link = ns["ui"]["createConnectLink"](path, `Connect to ${target}`);
    ns.tprintRaw(link);
  } else {
    ns.tprint("\n", cmd);
  }

  const hasFormulas = ns.fileExists("Formulas.exe", "home");

  // Print server details
  const details = ns.getServer(target);
  const player = ns.getPlayer();

  const growTime = ns.getGrowTime(target);
  const hackExpPerSec = hasFormulas ? ns.formulas.hacking.hackExp(details, player) / (growTime / 1000) : 0;
  const perHackMoney = ns.formulas.hacking.hackPercent(details, player) * (details.moneyAvailable || 0);
  const res = {
    ramMax: ns.format.ram(details.maxRam),
    ramAvail: ns.format.ram(details.maxRam - details.ramUsed),
    moneyMax: ns.format.money(details.moneyMax || 0),
    moneyAvail: ns.format.money(details.moneyAvailable || 0),
    hackTime: ns.format.time(ns.formulas.hacking.hackTime(details, player)),
    growTime: ns.format.time(growTime),
    weakenTime: ns.format.time(ns.formulas.hacking.weakenTime(details, player)),
    hackExpPerSec: hackExpPerSec ? ns.format.number(hackExpPerSec) : "?",
    perHackMoney: ns.format.money(perHackMoney),
    security: (details.hackDifficulty || 0) + "/" + (details.minDifficulty ?? 0),
  } as Record<string, unknown>;

  if (!details.hasAdminRights) {
    res.hasAdminRights = false;
  }
  if ((details.requiredHackingSkill || 0) > player.skills.hacking) {
    res.requiredHackingSkill = details.requiredHackingSkill;
  }
  if ((details.numOpenPortsRequired || 0) > (details.openPortCount || 0)) {
    res.ports = `${details.openPortCount || 0}/${details.numOpenPortsRequired || 0}`;
  }

  table(ns, res);
}

export function autocomplete(data: AutocompleteData) {
  return data.servers;
}
