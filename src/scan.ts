import { AutocompleteData, NS } from '@ns';

export async function main(ns: NS) {
  const target = ns.args[0] as string;
  if (!target) throw 'no target selected';

  const queue: string[][] = [['home']];
  const visited = new Set<string>(['home']);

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
  let cmd = '';
  for (const p of path) {
    cmd += `connect ${p}; `;
  }
  ns.tprint(cmd);

  const hasFormulas = ns.fileExists('Formulas.exe', 'home');

  // Print server details
  const details = ns.getServer(target);
  const player = ns.getPlayer();

  const growTime = ns.getGrowTime(target);
  const hackExpPerSec = hasFormulas ? ns.formulas.hacking.hackExp(details, player) / (growTime / 1000) : 0;
  const perHackMoney = ns.hackAnalyze(target) * (details.moneyAvailable || 0);
  const res = {
    ramMax: ns.format.ram(details.maxRam),
    ramAvail: ns.format.ram(details.maxRam - details.ramUsed),
    moneyMax: ns.format.money(details.moneyMax || 0),
    moneyAvail: ns.format.money(details.moneyAvailable || 0),
    hackTime: ns.format.time(ns.getHackTime(target)),
    growTime: ns.format.time(growTime),
    weakenTime: ns.format.time(ns.getWeakenTime(target)),
    hackExpPerSec: hackExpPerSec ? ns.format.number(hackExpPerSec) : '?',
    perHackMoney: ns.format.money(perHackMoney),
    security: ns.getServerSecurityLevel(target) + '/' + (details.minDifficulty ?? 0),
  };
  ns.tprint(JSON.stringify(res, undefined, 2));
}

export function autocomplete(data: AutocompleteData) {
  return data.servers;
}
