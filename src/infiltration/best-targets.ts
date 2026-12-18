import table from "@/utils/table";
import { AutocompleteData, InfiltrationReward, NS } from "@ns";

const DEFAULT_DIFF = 3.5;
const DEFAULT_SORT = "tradeRep";

export async function main(ns: NS) {
  const sortBy = (ns.args[0] as keyof InfiltrationReward) || DEFAULT_SORT;
  const maxDiff = typeof sortBy === "number" ? sortBy : (ns.args[1] as number) || DEFAULT_DIFF;
  const rows = bestInfiltrationTargets(ns, sortBy, maxDiff);
  table(ns, rows as any, `desc ${sortBy}/lvl`);
}

export function autocomplete(_data: AutocompleteData, args: string[]) {
  const SORT_KEYS = ["tradeRep", "SoARep", "sellCash"] satisfies (keyof InfiltrationReward)[];
  return args.length <= 1 ? [...SORT_KEYS] : [];
}

export type InfiltrationTargets = ReturnType<typeof bestInfiltrationTargets>;

export function bestInfiltrationTargets(
  ns: NS,
  sort: keyof InfiltrationReward = DEFAULT_SORT,
  maxDifficulty: number = DEFAULT_DIFF,
) {
  const locations = ns.infiltration.getPossibleLocations();
  const res = [];

  for (const loc of locations) {
    const details = ns.infiltration.getInfiltration(loc.name);
    if (details.difficulty > maxDifficulty) {
      continue;
    }

    // Defaults to rep/lvl
    if (!Object.hasOwn(details.reward, sort)) {
      sort = "tradeRep";
    }

    const score = details.reward[sort] / details.maxClearanceLevel;

    res.push({ score, ...details });
  }

  if (res.length === 0) {
    ns.tprint(`No infiltration targets found with difficulty <= ${maxDifficulty}.`);
    return [];
  }

  res.sort((a, b) => b.score - a.score);

  const rows = res.map(({ location, reward, score, difficulty, maxClearanceLevel, startingSecurityLevel }) => ({
    name: location.name,
    city: location.city,
    [`${sort}/lvl`]: ns.format.number(score),
    tradeRep: ns.format.number(reward.tradeRep),
    sellCash: ns.format.money(reward.sellCash),
    SoARep: ns.format.number(reward.SoARep),
    difficulty: difficulty.toFixed(2),
    levels: maxClearanceLevel,
    security: startingSecurityLevel.toFixed(2),
  }));

  return rows;
}
