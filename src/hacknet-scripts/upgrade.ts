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

function buyHacknets(ns: NS) {
  const curr = ns.hacknet.numNodes();
  for (let i = curr; i <= 30; i++) {
    if (ns.hacknet.purchaseNode() == -1) {
      ns.toast('cannot purchase #, ' + ns.hacknet.numNodes(), 'warning');
      break;
    }
  }
}
