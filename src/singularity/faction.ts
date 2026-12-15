import { NS, FactionName, CityRequirement, CityName, PlayerRequirement, Player, Skills } from "@ns";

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
  ns.disableLog("ALL");

  const player = ns.getPlayer();
  const joinedFactions = new Set(player.factions);
  const invitations = new Set(ns.singularity.checkFactionInvitations());

  const cityToTravel = new Set<CityName>();
  const currCity = player.city;

  for (const faction of FACTIONS) {
    if (joinedFactions.has(faction) || invitations.has(faction)) continue;

    // Skip city factions until you've manually joined an allied one.
    const friendlyFactions = CITY_FACTIONS[faction];
    if (friendlyFactions && !friendlyFactions.some((f) => joinedFactions.has(f))) {
      continue;
    }

    const req = ns.singularity.getFactionInviteRequirements(faction);
    const factionCity = getRequiredCity(ns, player, req);
    if (factionCity) {
      ns.print(`INFO: Queued travel to ${factionCity} for ${faction}.`);
      cityToTravel.add(factionCity);
    }
  }

  // Travel to cities if budget allows (including return trip).
  const travelCost = 200_000;
  const totalTravelCost = (cityToTravel.size + 1) * travelCost;
  if (cityToTravel.size > 0) {
    if (player.money >= 2 * totalTravelCost) {
      for (const city of cityToTravel) {
        ns.print(`INFO: Traveling to ${city}...`);
        ns.singularity.travelToCity(city);
        await ns.sleep(3000);
      }
      ns.print(`INFO: Returning to ${currCity}.`);
      ns.singularity.travelToCity(currCity);
    } else {
      ns.print(
        `WARN: Skipping travel to [${[...cityToTravel].join(", ")}] — need ${ns.format.number(
          2 * totalTravelCost,
        )}, have ${ns.format.number(player.money)}.`,
      );
    }
  }

  // Join all safe invitations (non-city factions, or city factions allied with one already joined).
  for (const faction of ns.singularity.checkFactionInvitations()) {
    const friendlyFactions = CITY_FACTIONS[faction];
    if (friendlyFactions) {
      const hasAlliedCity = friendlyFactions.some((f) => joinedFactions.has(f));
      if (!hasAlliedCity) {
        ns.print(`INFO: Skipping city faction invite: ${faction}.`);
        continue;
      }
    }

    if (ns.singularity.joinFaction(faction)) {
      ns.print(`SUCCESS: Joined faction ${faction}.`);
      joinedFactions.add(faction);
    } else {
      ns.print(`ERROR: Failed to join faction ${faction}.`);
    }
  }
}

function getRequiredCity(ns: NS, player: Player, reqs: PlayerRequirement[]): CityName | undefined {
  let targetCity: CityName | undefined;

  const check = (req: PlayerRequirement): boolean => {
    switch (req.type) {
      case "city":
        if (req.city !== player.city) targetCity = req.city;
        return true;
      case "money":
        return player.money >= req.money;
      case "skills":
        return Object.entries(req.skills).every(([skill, level]) => player.skills[skill as keyof Skills] >= level);
      case "karma":
        return (ns as unknown as { heart: { break(): number } }).heart.break() <= req.karma;
      case "numPeopleKilled":
        return player.numPeopleKilled >= req.numPeopleKilled;
      case "employedBy":
        return req.company in player.jobs;
      case "not":
        return !check(req.condition);
      case "someCondition": {
        const cityReqs = req.conditions.filter((c): c is CityRequirement => c.type === "city");
        if (cityReqs.length > 0) {
          if (!cityReqs.some((c) => c.city === player.city)) targetCity = cityReqs[0].city;
          return true;
        }
        return req.conditions.some(check);
      }
      case "everyCondition":
        return req.conditions.every(check);
      default:
        return true;
    }
  };

  return reqs.every(check) ? targetCity : undefined;
}
