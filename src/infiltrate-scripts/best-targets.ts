import { NS } from '@ns';

export async function main(ns: NS) {
  bestInfiltrationTargets(ns);
}

function bestInfiltrationTargets(ns: NS) {
  const locations = ns.infiltration.getPossibleLocations();
  const res = [];
  for (const loc of locations) {
    const details = ns.infiltration.getInfiltration(loc.name);

    if (details.difficulty >= 3) continue;

    // Filter out impossible
    let score = 0;

    score += details.reward.tradeRep;

    res.push({
      score: score,
      ...details,
    });
  }
  // sort
  res.sort((a, b) => {
    return b.score - a.score;
  });

  ns.tprint(JSON.stringify(res[0], undefined, 2));
  ns.alert(JSON.stringify(res, undefined, 2));
}
