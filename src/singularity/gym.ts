import { killDuplicates } from "@/utils/killDuplicates";
import { GymLocationName, GymType, NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  killDuplicates(ns);

  const minStats = (ns.args[0] as number) || 100;
  const gym: GymLocationName = "Powerhouse Gym";

  const startCity = ns.getPlayer().city;

  const targets: [keyof ReturnType<NS["getPlayer"]>["skills"], GymType][] = [
    ["strength", "str" as GymType],
    ["defense", "def" as GymType],
    ["dexterity", "dex" as GymType],
    ["agility", "agi" as GymType],
  ];

  let activeStat: GymType | null = null;

  while (true) {
    const { skills, city } = ns.getPlayer();
    if (city != "Sector-12") {
      ns.singularity.travelToCity("Sector-12");
    }

    const next = targets.filter(([skill]) => skills[skill] < minStats).sort(([a], [b]) => skills[a] - skills[b])[0];

    if (!next) {
      ns.singularity.stopAction();
      ns.tprint(`All combat stats reached ${minStats}.`);
      ns.singularity.travelToCity(startCity);
      return;
    }

    const [, gymStat] = next;
    if (activeStat !== gymStat) {
      ns.singularity.gymWorkout(gym, gymStat, false);
      activeStat = gymStat;
    }

    await ns.sleep(1000);
  }
}
