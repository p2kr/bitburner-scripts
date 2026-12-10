import { killDuplicates } from "@/utils/killDuplicates";
import { FactionName, GangGenInfo, GangMemberUpgradeName, GangTaskName, NS } from "@ns";

export async function main(ns: NS) {
  killDuplicates(ns);

  ns.disableLog("ALL");
  if (!ns.gang.inGang()) {
    joinGang(ns);
  }

  let territoryWinChance = 1;
  while (true) {
    recruit(ns);
    equipMembers(ns);
    ascend(ns);
    territoryWinChance = territoryWar(ns);
    assignMembers(ns, territoryWinChance);
    await ns.gang.nextUpdate();
  }
}

function territoryWar(ns: NS): number {
  const minWinChanceToStartWar = 0.8;
  const gangInfo = ns.gang.getGangInformation();
  // ns.print("Territory: " + gangInfo.territory);
  // sometimes territory is stuck at something like 99.99999999999983%
  // since clash chance takes time to decrease anyways, should not be an issue to stop a bit before 100,000000%
  if (gangInfo.territory < 0.9999) {
    const otherGangInfos = ns.gang.getAllGangInformation();
    delete otherGangInfos[gangInfo.faction];
    const myGangPower = gangInfo.power;
    //ns.print("My gang power: " + myGangPower);
    let lowestWinChance = 1;
    for (const otherGang of combatGangs.concat(hackingGangs)) {
      if (otherGang === gangInfo.faction) {
        continue;
      } else if (otherGangInfos[otherGang].territory <= 0) {
        continue;
      } else {
        const otherGangPower = otherGangInfos[otherGang].power;
        const winChance = myGangPower / (myGangPower + otherGangPower);
        lowestWinChance = Math.min(lowestWinChance, winChance);
      }
    }
    if (lowestWinChance > minWinChanceToStartWar) {
      if (!gangInfo.territoryWarfareEngaged) {
        ns.print("WARN start territory warfate");
        ns.toast("Start territory warfare");
        ns.gang.setTerritoryWarfare(true);
      }
      ns.print("Territory win chance: " + lowestWinChance);
    }
    return lowestWinChance;
  }

  if (gangInfo.territoryWarfareEngaged) {
    ns.print("WARN stop territory warfate");
    ns.toast("Stop territory warfare");
    ns.gang.setTerritoryWarfare(false);
  }
  return 1;
}

function ascend(ns: NS): void {
  const members = ns.gang.getMemberNames();
  for (const member of members) {
    const memberAscensionResult = ns.gang.getAscensionResult(member);
    if (memberAscensionResult !== undefined) {
      const memberAscensionResultMultiplier =
        (memberAscensionResult.agi +
          memberAscensionResult.def +
          memberAscensionResult.dex +
          memberAscensionResult.str) /
        4;
      //ns.print("Member ascension result: " + memberNewAscensionMultiplier);
      if (memberAscensionResultMultiplier > 1.3) {
        ns.print("Ascent gang member " + member);
        ns.gang.ascendMember(member);
      }
    }
  }
}

function equipMembers(ns: NS): void {
  const members = ns.gang.getMemberNames();
  for (const member of members) {
    const memberInfo = ns.gang.getMemberInformation(member);
    if (memberInfo.augmentations.length < augmentationNames.length) {
      for (const augmentation of augmentationNames) {
        if (ns.gang.getEquipmentCost(augmentation) < 0.01 * ns.getServerMoneyAvailable("home")) {
          ns.print("Purchase augmentation for " + member + ": " + augmentation);
          ns.gang.purchaseEquipment(member, augmentation);
        }
      }
    }
  }
}

function assignMembers(ns: NS, territoryWinChance: number): void {
  const members = ns.gang.getMemberNames();
  members.sort((a, b) => memberCombatStats(ns, b) - memberCombatStats(ns, a));
  const gangInfo = ns.gang.getGangInformation();
  let workJobs = Math.floor(members.length / 2);
  let wantedLevelIncrease = 0;
  for (const member of members) {
    let highestTaskValue = 0;
    let highestValueTask: GangTaskName = "Train Combat";
    const memberInfo = ns.gang.getMemberInformation(member);

    if (workJobs > 0 && gangInfo.territory < 1 && members.length >= 12 && territoryWinChance < 0.95) {
      // support territory warfare if max team size, not at max territory yet and win chance not high enough yet
      // workJobs--;
      highestValueTask = "Territory Warfare";
    } else if (memberCombatStats(ns, member) < 50) {
      highestValueTask = "Train Combat";
    } else if (workJobs >= 0 && wantedLevelIncrease > 0) {
      workJobs--;
      highestValueTask = "Vigilante Justice";
      //ns.print("Wanted Level for Vigilante: " + ns.formulas.gang.wantedLevelGain(gangInfo, ns.gang.getMemberInformation(member), ns.gang.getTaskStats(highestValueTask)))
      wantedLevelIncrease += ns.formulas.gang.wantedLevelGain(
        gangInfo,
        ns.gang.getMemberInformation(member),
        ns.gang.getTaskStats(highestValueTask),
      );
    } else if (workJobs > 0 && memberCombatStats(ns, member) > 50) {
      workJobs--;
      for (const task of tasks) {
        if (taskValue(ns, gangInfo, member, task) > highestTaskValue) {
          highestTaskValue = taskValue(ns, gangInfo, member, task);
          highestValueTask = task;
        }
      }
      wantedLevelIncrease += ns.formulas.gang.wantedLevelGain(
        gangInfo,
        ns.gang.getMemberInformation(member),
        ns.gang.getTaskStats(highestValueTask),
      );
      //ns.print("Wanted Level for Increase: " + ns.formulas.gang.wantedLevelGain(gangInfo, ns.gang.getMemberInformation(member), ns.gang.getTaskStats(highestValueTask)))
    }

    if (memberInfo.task !== highestValueTask) {
      ns.print("Assign " + member + " to " + highestValueTask);
      ns.gang.setMemberTask(member, highestValueTask);
    }
  }
}

function taskValue(ns: NS, gangInfo: GangGenInfo, member: string, task: GangTaskName): number {
  // determine money and reputation gain for a task
  const respectGain = ns.formulas.gang.respectGain(
    gangInfo,
    ns.gang.getMemberInformation(member),
    ns.gang.getTaskStats(task),
  );
  let moneyGain = ns.formulas.gang.moneyGain(
    gangInfo,
    ns.gang.getMemberInformation(member),
    ns.gang.getTaskStats(task),
  );
  const wantedLevelIncrease = ns.formulas.gang.wantedLevelGain(
    gangInfo,
    ns.gang.getMemberInformation(member),
    ns.gang.getTaskStats(task),
  );
  const vigilanteWantedDecrease = ns.formulas.gang.wantedLevelGain(
    gangInfo,
    ns.gang.getMemberInformation(member),
    ns.gang.getTaskStats("Vigilante Justice"),
  );
  if (wantedLevelIncrease + vigilanteWantedDecrease > 0) {
    // avoid tasks where more than one vigilante justice is needed to compensate
    return 0;
  } else if (2 * wantedLevelIncrease + vigilanteWantedDecrease > 0) {
    // Simple compensation for wanted level since we need more vigilante then
    // ToDo: Could be a more sophisticated formula here
    moneyGain *= 0.75;
  }

  const moneyLimit = (ns.args[0] as number) || 2e12; // 10e12; // 10t
  if (ns.getServerMoneyAvailable("home") > moneyLimit) {
    // if we got all augmentations, money from gangs is probably not relevant anymore; so focus on respect
    // set money gain at least to respect gain in case of low money gain tasks like terrorism
    moneyGain /= 100; // compare money to respect gain value; give respect more priority
    moneyGain = Math.max(moneyGain, respectGain);
  }

  // return a value based on money gain and respect gain
  return respectGain * moneyGain;
}

function memberCombatStats(ns: NS, member: string): number {
  const memberInfo = ns.gang.getMemberInformation(member);
  return (memberInfo.str + memberInfo.def + memberInfo.dex + memberInfo.agi) / 4;
}

function recruit(ns: NS): void {
  if (ns.gang.canRecruitMember()) {
    const members = ns.gang.getMemberNames();
    const memberName = "recruit-" + members.length;
    ns.print("Recruit new gang member " + memberName);
    ns.gang.recruitMember(memberName);
  }
}

function joinGang(ns: NS): void {
  for (const myGang of combatGangs) {
    if (ns.gang.createGang(myGang)) {
      return;
    }
  }
}

const tasks: GangTaskName[] = [
  "Mug People",
  "Deal Drugs",
  "Strongarm Civilians",
  "Run a Con",
  "Armed Robbery",
  "Traffick Illegal Arms",
  "Threaten & Blackmail",
  "Human Trafficking",
  "Terrorism",
];

const augmentationNames: GangMemberUpgradeName[] = [
  "Bionic Arms",
  "Bionic Legs",
  "Bionic Spine",
  "BrachiBlades",
  "Nanofiber Weave",
  "Synthetic Heart",
  "Synfibril Muscle",
  "Graphene Bone Lacings",
  "BitWire",
  "Neuralstimulator",
  "DataJack",
];

const combatGangs: FactionName[] = [
  "Speakers for the Dead",
  "The Dark Army",
  "The Syndicate",
  "Tetrads",
  "Slum Snakes",
];

const hackingGangs: FactionName[] = ["NiteSec", "The Black Hand"];
