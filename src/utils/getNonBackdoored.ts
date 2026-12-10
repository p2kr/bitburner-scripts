import { NS } from "@ns";
import { getAllServers } from "./getAllServers";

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
      server !== "darkweb" &&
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
