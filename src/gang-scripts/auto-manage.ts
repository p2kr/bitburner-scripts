import { killDuplicates } from '@/helpers';
import { NS } from '@ns';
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
