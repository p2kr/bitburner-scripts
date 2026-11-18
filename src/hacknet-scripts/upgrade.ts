import { NS } from '@ns';

const buyBuget = 10_000_000;

export async function main(ns: NS) {
  const maxLevel = (ns.args[0] as number) || 10;
  const max = ns.hacknet.numNodes();
  for (let i = 0; i < max; i++) {
    const stats = ns.hacknet.getNodeStats(i);
    const remLevel = maxLevel - stats.level;
    if (remLevel > 0 && !ns.hacknet.upgradeLevel(i, remLevel)) {
      ns.toast(`Failed to upgrade level of node ${i}`, 'warning');
    }
  }
}
