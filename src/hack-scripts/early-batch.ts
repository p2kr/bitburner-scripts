import { NS } from '@ns';

export async function main(ns: NS) {
  const target = ns.args[0] as string;
  if (!target) {
    ns.toast('no server selected', 'warning');
    return;
  }

  const securityThresh = ns.getServerMinSecurityLevel(target) + 1;
  const moneyThresh = ns.getServerMaxMoney(target) * 0.95;

  ns.print(`Running on ${target} with ${ns.self().threads} threads`);

  if (ns.getServerSecurityLevel(target) > securityThresh) {
    await ns.weaken(target);
  } else if (ns.getServerMoneyAvailable(target) < moneyThresh) {
    await ns.grow(target);
  } else {
    await ns.hack(target);
  }
}
