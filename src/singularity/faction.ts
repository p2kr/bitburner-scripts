import { NS, FactionName, CityRequirement, CityName, PlayerRequirement, SomeRequirement } from "@ns";

const CITY_FACTIONS: Partial<Record<FactionName, FactionName[]>> = {
  "Sector-12": ["Aevum"],
  Aevum: ["Sector-12"],
  Volhaven: [],
  Chongqing: ["New Tokyo", "Ishima"],
  "New Tokyo": ["Chongqing", "Ishima"],
  Ishima: ["Chongqing", "New Tokyo"],
} satisfies Record<CityName, CityName[]>;

const FACTIONS = [
  "Illuminati",
  "Daedalus",
  "The Covenant",
  "ECorp",
  "MegaCorp",
  "Bachman & Associates",
  "Blade Industries",
  "NWO",
  "Clarke Incorporated",
  "OmniTek Incorporated",
  "Four Sigma",
  "KuaiGong International",
  "Fulcrum Secret Technologies",
  "BitRunners",
  "The Black Hand",
  "NiteSec",
  "Aevum",
  "Chongqing",
  "Ishima",
  "New Tokyo",
  "Sector-12",
  "Volhaven",
  "Speakers for the Dead",
  "The Dark Army",
  "The Syndicate",
  "Silhouette",
  "Tetrads",
  "Slum Snakes",
  "Netburners",
  "Tian Di Hui",
  "CyberSec",
  "Bladeburners",
  "Church of the Machine God",
  "Shadows of Anarchy",
] satisfies FactionName[];

export async function main(ns: NS) {
  const player = ns.getPlayer();
  // Get current factions.
  const joinedFactions = new Set(player.factions);
  const invitations = new Set(ns.singularity.checkFactionInvitations());

  const cityToTravel = new Set<CityName>();
  const currCity = player.city;

  // Map factions to city.
  for (const faction of FACTIONS) {
    if (joinedFactions.has(faction) || invitations.has(faction)) continue;

    const req = ns.singularity.getFactionInviteRequirements(faction);

    // Is eligible
    const factionCity = checkFactionEligibility(req);
    if (factionCity) {
      cityToTravel.add(factionCity);
    }
  }

  // Travel to city (if budget available).
  const travelCost = 200_000;
  const totalTravelCost = cityToTravel.size * (travelCost + 1); // one extra for returning
  if (player.money >= 2 * totalTravelCost && cityToTravel.size > 0) {
    for (const city of cityToTravel) {
      ns.singularity.travelToCity(city);
      await ns.sleep(1000);
    }
    ns.singularity.travelToCity(currCity);
  }

  // Join all safe invitatons.
  for (const faction of ns.singularity.checkFactionInvitations()) {
    const joinedFactions = new Set(ns.getPlayer().factions); // Get fresh factions
    const friendlyFactions = CITY_FACTIONS[faction];
    if (friendlyFactions) {
      for (const f of friendlyFactions) {
        if (!joinedFactions.has(f)) {
          // Not Good to join city faction.
          continue;
        }
      }
    }
    ns.singularity.joinFaction(faction);
  }
}

// TODO: Add more eligiblilty checks.
function checkFactionEligibility(req: PlayerRequirement[]): CityName | undefined {
  const playerReq = req.find((v) => v.type == "someCondition" && v.conditions.find((t) => t.type == "city"));
  if (!playerReq || playerReq.type != "someCondition") return undefined;

  const cityReq = playerReq.conditions.find((v) => v.type == "city") as CityRequirement;
  return cityReq.city;
}
