import { killDuplicates } from '@/utils/killDuplicates';
import { GangGenInfo, GangMemberInfo, GangTaskName, NS } from '@ns';
import { recruitNewMember, shouldAscend } from './manage';

export async function main(ns: NS) {
  killDuplicates(ns);

  while (true) {
    while (ns.gang.canRecruitMember()) recruitNewMember(ns);

    const myGang = ns.gang.getGangInformation();
    const members = ns.gang.getMemberNames();

    let minChance = 1;
    for (const [name, info] of Object.entries(ns.gang.getAllGangInformation())) {
      if (name !== myGang.faction && info.territory > 0) {
        minChance = Math.min(minChance, ns.gang.getChanceToWinClash(name));
      }
    }

    const needsTerritory = members.length === 12 && myGang.territory < 0.9999;
    const shouldClash = needsTerritory && minChance >= 0.75;
    ns.gang.setTerritoryWarfare(shouldClash);

    assignOptimalTasks(ns, myGang, members, needsTerritory && !shouldClash);

    // TODO: Buy weapons/armors/vehicles/rootkit/augments

    await ns.gang.nextUpdate();
  }
}

function assignOptimalTasks(ns: NS, myGang: GangGenInfo, members: string[], buildPower: boolean): void {
  const vigStats = ns.gang.getTaskStats('Vigilante Justice');
  let totalWantedGain = 0;

  const plans = members.map((name) => {
    let details = ns.gang.getMemberInformation(name);
    if (shouldAscend(ns, details)) {
      ns.gang.ascendMember(name);
      ns.print(`Ascended ${name}`);
      details = ns.gang.getMemberInformation(name);
    }
    const farmMoney = members.length === 12 && myGang.territory >= 0.9999;
    const task = pickTask(ns, myGang, details, buildPower, farmMoney);
    const wantedGain = ns.formulas.gang.wantedLevelGain(myGang, details, ns.gang.getTaskStats(task));
    const vigGain = ns.formulas.gang.wantedLevelGain(myGang, details, vigStats);
    totalWantedGain += wantedGain;

    return { name, details, task, reduction: wantedGain - vigGain };
  });

  const maxVigilantes = Math.max(1, Math.floor(members.length / 4));
  let vigilantesAssigned = 0;

  if (myGang.wantedLevel > 2 && myGang.wantedPenalty < 0.95 && totalWantedGain > 0) {
    plans.sort((a, b) => b.reduction - a.reduction);
    for (const plan of plans) {
      if (totalWantedGain < 0 || vigilantesAssigned >= maxVigilantes) break;
      if (plan.task === 'Train Combat' || plan.reduction <= 0) continue;

      plan.task = 'Vigilante Justice';
      totalWantedGain -= plan.reduction;
      vigilantesAssigned++;
    }
  }

  for (const plan of plans) {
    if (plan.details.task !== plan.task) ns.gang.setMemberTask(plan.name, plan.task);
  }
}

const RESPECT_TASKS: GangTaskName[] = ['Mug People', 'Strongarm Civilians', 'Traffick Illegal Arms', 'Terrorism'];
const MONEY_TASKS: GangTaskName[] = ['Mug People', 'Traffick Illegal Arms', 'Human Trafficking'];

function pickTask(
  ns: NS,
  myGang: GangGenInfo,
  details: GangMemberInfo,
  buildPower: boolean,
  farmMoney: boolean,
): GangTaskName {
  const minStat = Math.min(details.str, details.def, details.dex, details.agi);
  if (minStat < 75) return 'Train Combat';
  if (buildPower && minStat >= 150) return 'Territory Warfare';

  const tasks = farmMoney ? MONEY_TASKS : RESPECT_TASKS;
  let bestTask: GangTaskName = 'Mug People';
  let bestScore = -1;

  for (const task of tasks) {
    const stats = ns.gang.getTaskStats(task);
    const score = farmMoney
      ? ns.formulas.gang.moneyGain(myGang, details, stats)
      : ns.formulas.gang.respectGain(myGang, details, stats);

    if (score > bestScore) {
      bestScore = score;
      bestTask = task;
    }
  }

  return bestTask;
}
