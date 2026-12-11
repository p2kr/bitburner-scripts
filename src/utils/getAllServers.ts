import { NS } from "@ns";

/** Breadth-first search across the entire network (except home and home-) */
export function getAllServers(ns: NS, includePurchased = false): string[] {
  ns.disableLog("scan");

  const visited = new Set<string>(["home"]);
  const queue = ["home"];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const neighbor of ns.scan(current)) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }

  visited.delete("home");
  visited.delete("darkweb");
  if (!includePurchased) {
    const purchased = new Set(ns.cloud.getServerNames());
    for (const svr of visited) {
      if (svr.startsWith("home-") || purchased.has(svr)) {
        visited.delete(svr);
      }
    }
  }

  return Array.from(visited);
}
