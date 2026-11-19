import { AutocompleteData, NS } from '@ns';
import { getAllServers } from './helpers';

const WORKER = 'share.js';

export async function main(ns: NS) {
  const target = ns.args[0] as string;
  if (!target) throw 'no target selected';

  const queue: string[][] = [['home']];
  const visited = new Set<string>(['home']);

  let path: string[] = [];

  while (queue.length > 0) {
    path = queue.shift()!;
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
  const res = {
    ramMax: ns.format.ram(details.maxRam),
    ramAvail: ns.format.ram(details.maxRam - details.ramUsed),
    moneyMax: ns.format.number(details.moneyMax || 0),
    moneyAvail: ns.format.number(details.moneyAvailable || 0),
    hackTime: ns.format.time(ns.getHackTime(target)),
    growTime: ns.format.time(ns.getGrowTime(target)),
    weakenTime: ns.format.time(ns.getWeakenTime(target)),
    hackExp: hasFormulas ? ns.format.number(ns.formulas.hacking.hackExp(details, player)) : '?',
    security: ns.getServerSecurityLevel(target) + '/' + ns.getServerMinSecurityLevel(target),
    // growExp: ns.grow
  };
  ns.tprint(JSON.stringify(res, undefined, 2));
}

export function autocomplete(data: AutocompleteData) {
  return data.servers;
}
