import { GangMemberInfo, GangMemberUpgradeName, GangTaskName, NS } from "@ns";

export const RECRUIT_PREFIX = "recruit-";
export const ASCEND_MULT_CUTOFF = 1.3;

const FLAGS = [
  ["task", false],
  ["ascend", true],
  ["equipment", false],
] as any;

export async function main(ns: NS) {
  const flags = ns.flags(FLAGS);

  const task = flags["task"]
    ? ((await ns.prompt("Choose task", {
        type: "select",
        choices: ns.gang.getTaskNames(),
      })) as GangTaskName)
    : undefined;

  const ascend = flags["ascend"] as boolean;

  while (ns.gang.canRecruitMember()) {
    recruitNewMember(ns);
  }

  const members = ns.gang.getMemberNames();
  const equipmentToBuy = flags["equipment"] ? await promptEquipment(ns, members.length) : [];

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

    // Manage equipment
    for (const eq of equipmentToBuy) {
      ns.gang.purchaseEquipment(member, eq);
    }
  }
}

export function shouldAscend(ns: NS, details: GangMemberInfo): boolean {
  const res = ns.gang.getAscensionResult(details.name);
  if (!res) {
    return false;
  }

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
  ns.gang.setMemberTask(newMemberName, "Train Combat");
}

async function promptEquipment(ns: NS, memberCount: number): Promise<GangMemberUpgradeName[]> {
  const allEquipment = ns.gang.getEquipmentNames();
  const byType = new Map<string, GangMemberUpgradeName[]>();

  for (const eq of allEquipment) {
    const type = ns.gang.getEquipmentType(eq);
    const list = byType.get(type) ?? [];
    list.push(eq);
    byType.set(type, list);
  }

  const labelToItems = new Map<string, GangMemberUpgradeName[]>();
  const formatCost = (items: GangMemberUpgradeName[]) => {
    const unit = items.reduce((sum, eq) => sum + ns.gang.getEquipmentCost(eq), 0);
    return `${ns.format.number(unit * memberCount)} (${ns.format.number(unit)}/u)`;
  };

  // 1. All equipment
  labelToItems.set(`ALL - ${formatCost(allEquipment)}`, allEquipment);

  // 2. All per category
  for (const [type, items] of byType) {
    labelToItems.set(`ALL ${type} - ${formatCost(items)}`, items);
  }

  // 3. Individual items
  for (const [type, items] of byType) {
    for (const eq of items) {
      labelToItems.set(`${type} - ${eq} - ${formatCost([eq])}`, [eq]);
    }
  }

  const selected = (await ns.prompt("Choose equipment", {
    type: "select",
    choices: [...labelToItems.keys()],
  })) as string;

  return labelToItems.get(selected) ?? [];
}
