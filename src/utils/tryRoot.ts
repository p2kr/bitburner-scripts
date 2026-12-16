import { NS, ProgramName } from "@ns";

const PORT_OPENERS: [ProgramName, (ns: NS, host: string) => void][] = [
  ["BruteSSH.exe", (ns, h) => ns.brutessh(h)],
  ["FTPCrack.exe", (ns, h) => ns.ftpcrack(h)],
  ["relaySMTP.exe", (ns, h) => ns.relaysmtp(h)],
  ["HTTPWorm.exe", (ns, h) => ns.httpworm(h)],
  ["SQLInject.exe", (ns, h) => ns.sqlinject(h)],
];

/** Opens all available ports and nukes the server if port requirements are met */
export function tryRoot(ns: NS, server: string): boolean {
  if (ns.hasRootAccess(server)) {
    return true;
  }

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
