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
}

export function autocomplete(data: AutocompleteData) {
  return data.servers;
}
