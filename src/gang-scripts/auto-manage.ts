import { killDuplicates } from '@/utils/killDuplicates';
import { GangMemberInfo, NS } from '@ns';
import { recruitNewMember, shouldAscend } from './manage';

export async function main(ns: NS) {
  killDuplicates(ns);

  // Cache static equipment list once outside the loop
  // const allEquipment = ns.gang.getEquipmentNames();

  while (true) {
    // 1. Recruit members if possible
    while (ns.gang.canRecruitMember()) {
      recruitNewMember(ns);
    }

    const members = ns.gang.getMemberNames();

    // 2. Ascend members & purchase equipment/augmentations
    for (const member of members) {
      const details = ns.gang.getMemberInformation(member);

      if (shouldAscend(ns, details)) {
        ns.gang.ascendMember(member);
        ns.tprint(`Ascended ${member}`);
      }

      // TODO:
      // for (const equip of allEquipment) {
      //   ns.gang.purchaseEquipment(member, equip);
      // }
    }

    // 3. Enable territory warfare when min win chance >= 75% (and territory < 100%)
    const myGang = ns.gang.getGangInformation();
    const otherGangs = ns.gang.getAllGangInformation();
    delete otherGangs[myGang.faction];

    let minChance = 1;
    for (const [gangName, info] of Object.entries(otherGangs)) {
      if (info.territory > 0) {
        minChance = Math.min(minChance, ns.gang.getChanceToWinClash(gangName));
      }
    }

    const shouldClash = members.length === 12 && myGang.territory < 1 && minChance >= 0.75;

    ns.gang.setTerritoryWarfare(shouldClash);

    await ns.gang.nextUpdate();
  }
}

const TERRORISM_MULT_THRESHOLD = 2.0;

function pickTask(details: GangMemberInfo, assignVigilante: boolean): string {
  if (assignVigilante) return 'Vigilante Justice';

  const minCombatStat = Math.min(details.str, details.def, details.dex, details.agi);
  const avgCombatMult = (details.str_asc_mult + details.def_asc_mult + details.dex_asc_mult + details.agi_asc_mult) / 4;

  if (minCombatStat < 75) {
    return 'Train Combat';
  }

  if (avgCombatMult >= TERRORISM_MULT_THRESHOLD && minCombatStat >= 150) {
    return 'Terrorism';
  }

  return 'Mug People';
}
