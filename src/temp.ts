import { _ValueOf, CrimeEnumType, NS } from '@ns';
import { getAllServers } from './helpers';

export async function main(ns: NS) {
  // getNonBackdoored(ns);
  // ns.codingcontract.createDummyContract("Encryption I: Caesar Cipher")
  // getCodingContracts(ns);
  // purchacse cloud
  // ns.alert(ns.cloud.getServerCost(Math.pow(2, 15)));
  // ns.cloud.purchaseServer('home-1', Math.pow(2, 15));
  // Upgrade cloud
  ns.alert(ns.cloud.getServerUpgradeCost('home-4', Math.pow(2, 15)).toLocaleString());
  if (ns.cloud.upgradeServer('home-4', Math.pow(2, 15))) {
    ns.toast('upgraded');
  }
  // fastestHackTimeToMoney(ns);
  // buyHacknets(ns);
  // bestWork(ns);
  // bestInfiltrationTargets(ns);
  // ns.tprint(getAllServers(ns, true))

  // cloudInfo(ns);
}

function cloudInfo(ns: NS) {
  const servers = ns.cloud.getServerNames();
  const res = [];
  for (const server of servers) {
    const size = ns.getServerMaxRam(server);
    res.push({
      name: server,
      size: ns.format.ram(size),
      upgradeCost: ns.format.number(ns.cloud.getServerUpgradeCost(server, size * 2)),
      upgradeSize: ns.format.ram(size * 2),
    });
  }

  ns.tprint(JSON.stringify(res, undefined, 2));
}

function bestInfiltrationTargets(ns: NS) {
  const locations = ns.infiltration.getPossibleLocations();
  const res = [];
  for (const loc of locations) {
    const details = ns.infiltration.getInfiltration(loc.name);

    if (details.difficulty >= 3) continue;

    // Filter out impossible
    let score = 0;

    score += details.reward.sellCash;

    res.push({
      score: score,
      ...details,
    });
  }
  // sort
  res.sort((a, b) => {
    return b.score - a.score;
  });

  ns.alert(JSON.stringify(res, undefined, 2));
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
    const moneyGains = gains.money;
    const successChance = ns.formulas.work.crimeSuccessChance(player, crime);

    const score =
      moneyGains *
      successChance *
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
    res.push({
      hostName: details.hostname,
      moneyMax: details.moneyMax?.toLocaleString(),
      moneyAvail: details.moneyAvailable?.toLocaleString(),
      hackTime: ns.format.time(hackTime),
      growTime: ns.format.time(growTime),
      weakenTime: ns.format.time(weakenTime),
      hackChance: ns.format.percent(hackChance),
      score: score,
    });
  }

  // sort
  res.sort((a, b) => {
    // const left = parseInt(a.moneyMax?.replaceAll(',', '') || '0');
    // const right = parseInt(b.moneyMax?.replaceAll(',', '') || '0');
    // return right - left;
    return b.score - a.score;
  });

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
