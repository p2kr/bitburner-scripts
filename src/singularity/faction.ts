import { NS, FactionName } from "@ns";

export async function main(ns: NS) {
  const CITY_FACTIONS: Set<FactionName> = new Set([
    "Sector-12",
    "Aevum",
    "Volhaven",
    "Chongqing",
    "New Tokyo",
    "Ishima",
  ]);
  for (const faction of ns.singularity.checkFactionInvitations()) {
    if (CITY_FACTIONS.has(faction)) continue;
    ns.singularity.joinFaction(faction);
  }
}
