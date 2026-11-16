import { NS } from "@ns";

const PORT_OPENERS: [string, (ns: NS, host: string) => void][] = [
  ["BruteSSH.exe", (ns, h) => ns.brutessh(h)],
  ["FTPCrack.exe", (ns, h) => ns.ftpcrack(h)],
  ["relaySMTP.exe", (ns, h) => ns.relaysmtp(h)],
  ["HTTPWorm.exe", (ns, h) => ns.httpworm(h)],
  ["SQLInject.exe", (ns, h) => ns.sqlinject(h)],
];

export type Mode = "drain" | "prep";

export interface TargetState {
  target: string;
  mode: Mode;
  lastDrained?: string;
}

const DRAIN_FLOOR = 0.01; // Deep drain to 1%
const PREP_CEILING = 0.9;
const SECURITY_BUFFER = 5;

/** Breadth-first search across the entire network */
export function getAllServers(ns: NS, includePurchased = false): string[] {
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

/** Opens all available ports and nukes the server if port requirements are met */
export function tryRoot(ns: NS, server: string): boolean {
  if (ns.hasRootAccess(server)) return true;

  let openPorts = 0;
  for (const [exe, openFn] of PORT_OPENERS) {
    if (ns.fileExists(exe, "home")) {
      openFn(ns, server);
      openPorts++;
    }
  }

  if (openPorts >= ns.getServerNumPortsRequired(server)) {
    ns.nuke(server);
    return true;
  }

  return false;
}

/** Checks if we have root access and sufficient hacking level for a target */
export function canHack(ns: NS, server: string): boolean {
  return (
    ns.hasRootAccess(server) &&
    ns.getServerMaxMoney(server) > 0 &&
    ns.getServerRequiredHackingLevel(server) <= ns.getHackingLevel()
  );
}

/** Returns valid hackable servers sorted highest-to-lowest by efficiency */
export function getRankedTargets(ns: NS, servers: string[]): string[] {
  const candidates: { server: string; score: number }[] = [];
  const playerLevel = ns.getHackingLevel();

  for (const server of servers) {
    tryRoot(ns, server);
    if (!canHack(ns, server)) continue;

    let score = ns.getServerMaxMoney(server) / ns.getServerMinSecurityLevel(server);
    const reqLevel = ns.getServerRequiredHackingLevel(server);

    // FIX: Progressive Penalty. If the server is >50% of your max level, 
    // it will have a low hack chance and long hack time. Divide score by 100 
    // so we only target it if we have literally no other options.
    if (reqLevel > 1 && reqLevel > playerLevel * 0.5) {
      score /= 100;
    }

    candidates.push({ server, score });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.map((c) => c.server);
}

/**
 * Robust Rotation State Machine
 */
export function selectTargetAndMode(
  ns: NS,
  servers: string[],
  current?: TargetState
): TargetState {
  const ranked = getRankedTargets(ns, servers);
  if (ranked.length === 0) {
    return { target: "n00dles", mode: "drain" };
  }

  let lastDrained = current?.lastDrained;

  // 1. Maintain Phase Transitions for current target
  if (current && canHack(ns, current.target)) {
    const moneyRatio = ns.getServerMoneyAvailable(current.target) / ns.getServerMaxMoney(current.target);
    const secDiff = ns.getServerSecurityLevel(current.target) - ns.getServerMinSecurityLevel(current.target);

    if (current.mode === "prep") {
      if (moneyRatio < PREP_CEILING || secDiff > SECURITY_BUFFER) {
        return current;
      }
      return { target: current.target, mode: "drain", lastDrained };
    }

    if (current.mode === "drain") {
      // FIX: If security spikes wildly during a drain, pivot back to prep to fix it!
      if (secDiff > SECURITY_BUFFER) {
        return { target: current.target, mode: "prep", lastDrained };
      }
      if (moneyRatio > DRAIN_FLOOR) {
        return current;
      }
      // Hit 1% floor -> log it to force rotation, pick a new target
      lastDrained = current.target;
    }
  }

  // 2. Select Next Target (Rotation)
  const validTargets = ranked.filter((s) => s !== lastDrained);
  const nextTarget = validTargets.length > 0 ? validTargets[0] : ranked[0];

  // 3. Evaluate new target requirements
  const moneyRatio = ns.getServerMoneyAvailable(nextTarget) / ns.getServerMaxMoney(nextTarget);
  const secDiff = ns.getServerSecurityLevel(nextTarget) - ns.getServerMinSecurityLevel(nextTarget);

  // FIX: Never drain at high security! High security causes 5-minute hack times.
  // We must weaken it to minimum security before trying to take its money.
  if (secDiff > SECURITY_BUFFER || moneyRatio <= DRAIN_FLOOR) {
    return { target: nextTarget, mode: "prep", lastDrained };
  }

  return { target: nextTarget, mode: "drain", lastDrained };
}