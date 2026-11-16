import { NS } from '@ns';
import { getAllServers } from './utils';

export async function main(ns: NS) {
  // getNonBackdoored(ns)

  // ns.codingcontract.createDummyContract("Encryption I: Caesar Cipher")
  // getCodingContract(ns)

  // purchacse cloud
  // ns.alert(ns.cloud.getServerUpgradeCost("home-1", Math.pow(2, 15)).toLocaleString())

  // ns.cloud.upgradeServer("home-1", Math.pow(2, 15))
  // ns.cloud.purchaseServer('home-1', 128)

  // fastestHackTimeToMoney(ns)

  // Remove all .ts scripts
  // const files = ns.ls('home', '.ts');
  // for (const file of files) {
  //   ns.tprint(`[${file}] ${ns.rm(file, 'home')}`);
  // }
}

function fastestHackTimeToMoney(ns: NS) {
  const servers = getAllServers(ns);
  const res = [];
  for (const host of servers) {
    const details = ns.getServer(host);
    if (details.maxRam <= 0) continue;
    const hackTime = ns.formulas.hacking.hackTime(details, ns.getPlayer());
    const score = (details.moneyMax || 0) / hackTime;
    res.push([host, score]);
  }

  // sort
  res.sort((a, b) => {
    return (b[1] as number) - (a[1] as number);
  });

  ns.alert(JSON.stringify(res, undefined, 2));
}

function getCodingContract(ns: NS) {
  const servers = getAllServers(ns);
  const svr: Record<any, any> = {};

  for (const server of servers) {
    const contracts = ns.ls(server, '.cct');
    if (!contracts || contracts.length == 0) continue;
    const types = [];
    for (const cct of contracts) {
      types.push(ns.codingcontract.getContractType(cct, server));
    }
    svr[server] = types;
  }

  ns.alert(JSON.stringify(svr, null, 2));
}

function getNonBackdoored(ns: NS) {
  const servers = getAllServers(ns);
  const svr = new Set<string>();
  const playerHackSkill = ns.getPlayer().skills.hacking;

  for (const server of servers) {
    const details = ns.getServer(server);
    if (
      !details.purchasedByPlayer &&
      server !== 'darkweb' &&
      !details.backdoorInstalled &&
      (details.moneyMax ?? 0) === 0 &&
      (details.requiredHackingSkill ?? 0) <= playerHackSkill
    ) {
      svr.add(server);
    }
  }

  ns.alert(JSON.stringify([...svr], null, 2));
}
