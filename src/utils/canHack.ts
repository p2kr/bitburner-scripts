import { NS } from '@ns';

/** Checks if we have root access and sufficient hacking level for a target */
export function canHack(ns: NS, server: string): boolean {
  return (
    ns.hasRootAccess(server) &&
    ns.getServerMaxMoney(server) > 0 &&
    ns.getServerRequiredHackingLevel(server) <= ns.getHackingLevel()
  );
}
