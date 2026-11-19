import { _ValueOf, CrimeEnumType, NS } from '@ns';
import { getAllServers } from './helpers';

export async function main(ns: NS) {
  // getNonBackdoored(ns);
  // ns.codingcontract.createDummyContract("Encryption I: Caesar Cipher")
  // getCodingContracts(ns);
  // purchacse cloud
  // ns.alert(ns.cloud.getServerCost(Math.pow(2, 15)).toLocaleString());
  // ns.tprint(ns.cloud.purchaseServer('home', Math.pow(2, 14)) || 'No transaction');
  // ns.cloud.renameServer('hoome-6', 'home-6');
  // Upgrade cloud
  // ns.alert(ns.cloud.getServerUpgradeCost('home-4', Math.pow(2, 15)).toLocaleString());
  // if (ns.cloud.upgradeServer('home-4', Math.pow(2, 15))) {
  //   ns.toast('upgraded');
  // }
  fastestHackTimeToMoney(ns);
  // buyHacknets(ns);
  // bestWork(ns);
  // ns.tprint(getAllServers(ns, true))

  // await xpTime(ns);
  // favorRequired(ns);
}

async function favorRequired(ns: NS) {
  const currRep = (ns.args[0] as number) || 0;
  const targetFavor = 150;
  const totalRepNeeded = ns.formulas.reputation.calculateFavorToRep(targetFavor);
  ns.tprint(`Total rep required for ${targetFavor} favor: ${Math.ceil(totalRepNeeded - currRep)}`);
}

async function xpTime(ns: NS) {
  const target = 2500; // lvl

  const player = ns.getPlayer();
  const currentExp = player.exp.hacking;

  // await ns.sleep(5000)
  // const rate = (ns.getPlayer().exp.hacking - currentExp) / 5
  const rate = 135e6;

  const effectiveMult = player.mults.hacking;

  const targetExp = ns.formulas.skills.calculateExp(2500, effectiveMult);
  const remExp = targetExp - currentExp;
  const secLeft = remExp / rate;

  ns.tprint(`Time to ${target}: ${ns.format.time(secLeft * 1000)}`);
}

function bestHackExpTarget(ns: NS) {
  // hack exp/sec
  const servers = getAllServers(ns);
  for (const server of servers) {
    const hackExp = ns.formulas.hacking.hackExp;
  }
}

function bestWork(ns: NS) {
  const player = ns.getPlayer();
  const crimes: _ValueOf<CrimeEnumType>[] = [
    'Shoplift',
    'Rob Store',
    'Mug',
    'Larceny',
    'Deal Drugs',
    'Bond Forgery',
    'Traffick Arms',
    'Homicide',
    'Grand Theft Auto',
    'Kidnap',
    'Assassination',
    'Heist',
  ];
  const resp = [];
  for (const crime of crimes) {
    const gains = ns.formulas.work.crimeGains(player, crime);
    const mainGain = gains.hackExp;
    const successChance = ns.formulas.work.crimeSuccessChance(player, crime);

    const score =
      mainGain * successChance +
      Math.log(
        gains.agiExp +
          gains.chaExp +
          gains.defExp +
          gains.dexExp +
          gains.hackExp +
          gains.intExp +
          gains.strExp +
          gains.reputation,
      );

    resp.push({
      crime,
      score,
    });
  }

  resp.sort((a, b) => {
    return b.score - a.score;
  });

  ns.alert(JSON.stringify(resp, undefined, 2));
}

function fastestHackTimeToMoney(ns: NS) {
  const flags = ns.flags([['B', false]]);

  const servers = getAllServers(ns);
  const player = ns.getPlayer();
  const res = [];
  for (const host of servers) {
    const details = ns.getServer(host);
    const canBeHacked = (details.requiredHackingSkill || 0) <= player.skills.hacking;
    if ((details.moneyMax ?? 0) <= 0 || !canBeHacked) continue;
    if (flags['B'] && (details.moneyMax || 0) < 1_000_000_000) continue;
    const hackTime = ns.getHackTime(host);
    const growTime = ns.getGrowTime(host);
    const weakenTime = ns.getWeakenTime(host);
    const hackChance = ns.hackAnalyzeChance(host);
    const score = ((details.moneyMax || 0) / hackTime) * hackChance;
    // const score = details.moneyMax || 0;
    res.push({
      hostName: details.hostname,
      moneyMax: ns.format.number(details.moneyMax || 0),
      moneyAvail: ns.format.number(details.moneyAvailable || 0),
      hackTime: ns.format.time(hackTime),
      growTime: ns.format.time(growTime),
      weakenTime: ns.format.time(weakenTime),
      hackChance: ns.format.percent(hackChance),
      score: score,
    });
  }

  // sort
  res.sort((a, b) => {
    return b.score - a.score;
  });

  ns.tprint(JSON.stringify(res[0], undefined, 2));
  ns.alert(JSON.stringify(res, undefined, 2));
}

function getCodingContracts(ns: NS) {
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

  ns.tprint(JSON.stringify(svr, null, 2));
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

  ns.tprint(JSON.stringify([...svr], null, 2));
}
