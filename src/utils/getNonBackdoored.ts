import { NS } from "@ns";

export const BACKDOOR_SERVERS = new Set([
  "CSEC",
  "I.I.I.I",
  "avmnite-02h",
  "run4theh111z",
  "clarkinc",
  "nwo",
  "omnitek",
  "fulcrumtech",
  "fulcrumassets",
  // "w0r1d_d43m0n",
]);

export function getNonBackdoored(ns: NS): Set<string> {
  const svr = new Set<string>();
  const playerHackSkill = ns.getHackingLevel();

  for (const server of BACKDOOR_SERVERS) {
    if (!ns.serverExists(server)) {
      continue;
    }

    const details = ns.getServer(server);
    const hasSufficientHackingSkill = (details.requiredHackingSkill ?? 0) <= playerHackSkill;

    if (!details.backdoorInstalled && details.hasAdminRights && hasSufficientHackingSkill) {
      svr.add(server);
    }
  }

  return svr;
}
