import { GangMemberInfo, NS } from '@ns';

const RECRUIT_PREFIX = 'recruit-';
const ASCEND_MULT_CUTOFF = 1.25;
const TERRORISM_MULT_THRESHOLD = 2.0;

export async function main(ns: NS) {
  ns.disableLog('ALL');

  while (true) {
    while (ns.gang.canRecruitMember()) {
      recruitNewMember(ns);
    }

    const gangInfo = ns.gang.getGangInformation();
    const members = ns.gang.getMemberNames();
    const needsWantedReduction = gangInfo.wantedPenalty < 0.9 && gangInfo.wantedLevel > 10;
    let vigilanteAssigned = false;

    for (const member of members) {
      let details = ns.gang.getMemberInformation(member);

      if (shouldAscend(ns, details)) {
        ns.gang.ascendMember(member);
        ns.print(`Ascended ${member}`);
        details = ns.gang.getMemberInformation(member);
      }

      const task = pickTask(details, needsWantedReduction && !vigilanteAssigned);
      if (task === 'Vigilante Justice') vigilanteAssigned = true;

      if (details.task !== task) {
        ns.print(`[${member}] working on `, task);
        ns.gang.setMemberTask(member, task);
      }
    }

    await ns.gang.nextUpdate();
  }
}

function shouldAscend(ns: NS, details: GangMemberInfo): boolean {
  const res = ns.gang.getAscensionResult(details.name);
  if (!res) return false;

  return (
    res.str >= ASCEND_MULT_CUTOFF &&
    res.def >= ASCEND_MULT_CUTOFF &&
    res.dex >= ASCEND_MULT_CUTOFF &&
    res.agi >= ASCEND_MULT_CUTOFF
  );
}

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

function recruitNewMember(ns: NS) {
  const existing = new Set(ns.gang.getMemberNames());
  let index = existing.size;
  while (existing.has(`${RECRUIT_PREFIX}${index}`)) {
    index++;
  }

  const newMemberName = `${RECRUIT_PREFIX}${index}`;
  if (!ns.gang.recruitMember(newMemberName)) {
    ns.print(`ERROR: Failed to recruit ${newMemberName}`);
    return;
  }

  ns.print(`Recruited ${newMemberName}`);
  ns.gang.setMemberTask(newMemberName, 'Train Combat');
}
