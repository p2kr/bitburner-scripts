import { GangMemberInfo, NS } from '@ns';

export const RECRUIT_PREFIX = 'recruit-';
export const ASCEND_MULT_CUTOFF = 1.25;
const TERRORISM_MULT_THRESHOLD = 2.0;

const FLAGS = [
  ['task', false],
  ['ascend', true],
  ['equipment', false],
] as any;

export async function main(ns: NS) {
  const flags = ns.flags(FLAGS);

  const task = flags['task']
    ? ((await ns.prompt('Choose task', {
        type: 'select',
        choices: ns.gang.getTaskNames(),
      })) as string)
    : undefined;

  const ascend = flags['ascend'] as boolean;

  const equipment = flags['equipment']
    ? ((await ns.prompt('Choose equipment', {
        type: 'select',
        choices: [
          'ALL',
          ...ns.gang.getEquipmentNames().map((v) => {
            const eqType = ns.gang.getEquipmentType(v);
            const singleEqCost = ns.gang.getEquipmentCost(v);
            const totalEqCost = singleEqCost * ns.gang.getMemberNames().length;
            return [eqType, v, `${ns.format.number(totalEqCost)} (${ns.format.number(singleEqCost)}/u)`].join(' - ');
          }),
        ],
      })) as string)
    : undefined;

  const members = ns.gang.getMemberNames();

  while (ns.gang.canRecruitMember()) {
    recruitNewMember(ns);
  }

  for (let i = 0; i <= members.length - 1; i++) {
    const member = RECRUIT_PREFIX + i;
    let details = ns.gang.getMemberInformation(member);

    // Manage tasks
    if (task) {
      ns.gang.setMemberTask(member, task);
    }

    // Manage ascension
    if (ascend && shouldAscend(ns, details)) {
      ns.gang.ascendMember(member);
      ns.tprint(`Ascended ${member}`);
      details = ns.gang.getMemberInformation(member);
    }

    // Manage weapons
    if (equipment) {
      if (equipment != 'ALL') {
        ns.gang.purchaseEquipment(member, equipment.split(' - ')[1].trim());
      } else {
        ns.gang.getEquipmentNames().forEach((eq) => {
          ns.gang.purchaseEquipment(member, eq);
        });
      }
    }
  }
}

export function shouldAscend(ns: NS, details: GangMemberInfo): boolean {
  const res = ns.gang.getAscensionResult(details.name);
  if (!res) return false;

  return (
    res.str >= ASCEND_MULT_CUTOFF &&
    res.def >= ASCEND_MULT_CUTOFF &&
    res.dex >= ASCEND_MULT_CUTOFF &&
    res.agi >= ASCEND_MULT_CUTOFF
  );
}

export function recruitNewMember(ns: NS) {
  const existing = new Set(ns.gang.getMemberNames());
  let index = existing.size;
  while (existing.has(`${RECRUIT_PREFIX}${index}`)) {
    index++;
  }

  const newMemberName = `${RECRUIT_PREFIX}${index}`;
  if (!ns.gang.recruitMember(newMemberName)) {
    ns.tprint(`ERROR: Failed to recruit ${newMemberName}`);
    return;
  }

  ns.tprint(`Recruited ${newMemberName}`);
  ns.gang.setMemberTask(newMemberName, 'Train Combat');
}

export function pickTask(details: GangMemberInfo, assignVigilante: boolean): string {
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
