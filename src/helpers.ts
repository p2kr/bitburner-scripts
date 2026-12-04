import { NS } from '@ns';

const PORT_OPENERS: [string, (ns: NS, host: string) => void][] = [
  ['BruteSSH.exe', (ns, h) => ns.brutessh(h)],
  ['FTPCrack.exe', (ns, h) => ns.ftpcrack(h)],
  ['relaySMTP.exe', (ns, h) => ns.relaysmtp(h)],
  ['HTTPWorm.exe', (ns, h) => ns.httpworm(h)],
  ['SQLInject.exe', (ns, h) => ns.sqlinject(h)],
];

/** Breadth-first search across the entire network (except home and home-) */
export function getAllServers(ns: NS, includePurchased = false): string[] {
  const visited = new Set<string>(['home']);
  const queue = ['home'];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const neighbor of ns.scan(current)) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }

  visited.delete('home');
  visited.delete('darkweb');
  if (!includePurchased) {
    const purchased = new Set(ns.cloud.getServerNames());
    for (const svr of visited) {
      if (svr.startsWith('home-') || purchased.has(svr)) {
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
    if (ns.fileExists(exe, 'home')) {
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

export function killDuplicates(ns: NS) {
  // Kill duplicates
  for (const proc of ns.ps()) {
    if (proc.filename === ns.getScriptName() && proc.pid !== ns.pid) {
      ns.kill(proc.pid);
    }
  }
}

export function getNonBackdoored(ns: NS) {
  const servers = getAllServers(ns);
  const svr = new Set<string>();
  const playerHackSkill = ns.getPlayer().skills.hacking;

  for (const server of servers) {
    const details = ns.getServer(server);
    const hasReqPortsUnlocked = (details.numOpenPortsRequired || 0) <= (details.openPortCount || 0);
    const isRooted = details.hasAdminRights;
    const hasSufficientHackingSkill = (details.requiredHackingSkill ?? 0) <= playerHackSkill;
    const isFactionServer = (details.moneyMax ?? 0) === 0;
    if (
      !details.purchasedByPlayer &&
      server !== 'darkweb' &&
      !details.backdoorInstalled &&
      isFactionServer &&
      hasSufficientHackingSkill &&
      hasReqPortsUnlocked &&
      isRooted
    ) {
      svr.add(server);
    }
  }

  return svr;
}
