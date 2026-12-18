import { GymType, NS, Skills } from "@ns";

const targets: [keyof Skills, GymType][] = [
  ["strength", "str"],
  ["defense", "def"],
  ["dexterity", "dex"],
  ["agility", "agi"],
];

// Train until each combat stat reaches 100 or args.
export async function main(ns: NS) {
  const minStats = (ns.args[0] as number) || 100;
  const sleeveCount = ns.sleeve.getNumSleeves();
  const activeStats: (GymType | null)[] = new Array(sleeveCount).fill(null);
  const done: boolean[] = new Array(sleeveCount).fill(false);

  do {
    for (let i = 0; i < sleeveCount; i++) {
      if (done[i]) {
        continue;
      }

      const { city, skills } = ns.sleeve.getSleeve(i);

      if (city !== "Sector-12") {
        ns.sleeve.travel(i, "Sector-12");
      }

      const next = targets.filter(([skill]) => skills[skill] < minStats).sort(([a], [b]) => skills[a] - skills[b])[0];

      if (!next) {
        ns.sleeve.setToCommitCrime(i, "Homicide");
        done[i] = true;
        continue;
      }

      const [, gymStat] = next;
      if (activeStats[i] !== gymStat) {
        ns.sleeve.setToGymWorkout(i, "Powerhouse Gym", gymStat);
        activeStats[i] = gymStat;
      }
    }

    if (done.every(Boolean)) {
      return;
    }
  } while (await ns.sleep(1000));
}
