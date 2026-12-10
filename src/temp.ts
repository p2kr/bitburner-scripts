import { _ValueOf, CrimeEnumType, NS, CrimeType } from "@ns";
import { getAllServers } from "./utils/getAllServers";
import { getNonBackdoored } from "./utils/getNonBackdoored";

export async function main(ns: NS) {
  // const myGang = ns.gang.getGangInformation();
  // const otherGangs = ns.gang.getAllGangInformation();
  // delete otherGangs[myGang.faction];
  // ns.tprint(JSON.stringify(otherGangs, undefined, 2));
  //
  const svr = getNonBackdoored(ns);
  ns.tprint(JSON.stringify([...svr], null, 2));
  // ns.gang.renameMember('Thug-10', 'recruit-10');
  //
  // ns.codingcontract.createDummyContract('Algorithmic Stock Trader IV');
  // getCodingContracts(ns);
  //
  // purchacse cloud
  // const purchaseSize = Math.pow(2, 15);
  // ns.tprint(ns.format.number(ns.cloud.getServerCost(purchaseSize)));
  // for (let i = 0; i < ns.cloud.getServerLimit(); i++) {
  //   ns.tprint(ns.cloud.purchaseServer("home", purchaseSize) || "No transaction #" + i);
  // }
  //
  // Upgrade cloud
  // let totalCost = 0;
  // for (const server of ns.cloud.getServerNames()) {
  //   const cost = ns.cloud.getServerUpgradeCost(server, Math.pow(2, 15));
  //   if (cost != -1) totalCost += cost;
  // }
  // ns.tprint('Total cost = ', ns.format.number(totalCost));
  // let budget = Number.POSITIVE_INFINITY; // 3e9;
  // const upSize = Math.pow(2, 15);
  // for (const server of ns.cloud.getServerNames()) {
  //   const upCost = ns.cloud.getServerUpgradeCost(server, upSize);
  //   if (budget < upCost) break;
  //   if (ns.cloud.upgradeServer(server, upSize)) {
  //     ns.toast(`upgraded ${server}`);
  //     budget -= upCost;
  //   } else {
  //     ns.tprint(`failed to upgrade ${server}`);
  //   }
  // }
  //
  // fastestHackTimeToMoney(ns);
  // buyHacknets(ns);
  // bestCrime(ns);
  // ns.tprint(getAllServers(ns, true))
  //
  // await xpTime(ns);
  // repRequired(ns);
  // donationRequired(ns);
  // await gangFormRemTime(ns);
  // findBestExpTarget(ns);
}

function fastestHackTimeToMoney(ns: NS) {
  const flags = ns.flags([["B", false]]);

  const servers = getAllServers(ns);
  const player = ns.getPlayer();
  const res = [];
  for (const host of servers) {
    const details = ns.getServer(host);
    const canBeHacked = (details.requiredHackingSkill || 0) <= player.skills.hacking;
    if ((details.moneyMax ?? 0) <= 0 || !canBeHacked) continue;
    if (flags["B"] && (details.moneyMax || 0) < 1_000_000_000) continue;
    const hackTime = ns.getHackTime(host);
    const growTime = ns.getGrowTime(host);
    const weakenTime = ns.getWeakenTime(host);
    const hackChance = ns.hackAnalyzeChance(host);
    // const score = ((details.moneyMax || 0) / hackTime) * hackChance;
    const score = ((details.moneyMax || 0) / weakenTime) * hackChance;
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

function donationRequired(ns: NS) {
  const reps = (ns.args[0] as number) || 2.5e6;
  const donation = ns.formulas.reputation.donationForRep(reps, ns.getPlayer());
  ns.tprint(ns.format.number(donation));
}

function repRequired(ns: NS) {
  const repRequired = (ns.args[0] as number) || 0;
  const targetFavor = 150;
  const totalRepNeeded =
    ns.formulas.reputation.calculateFavorToRep(targetFavor) - ns.formulas.reputation.calculateFavorToRep(repRequired);
  ns.tprint(`Total rep required for ${targetFavor} favor: ${ns.format.number(totalRepNeeded)}`);
}

async function xpTime(ns: NS) {
  const target = (ns.args[0] as number) || 2500; // lvl

  const player = ns.getPlayer();
  const currentExp = player.exp.hacking;

  await ns.sleep(5000);
  const rate = (ns.getPlayer().exp.hacking - currentExp) / 5;
  // const rate = 17e6; // Bypass rate

  const effectiveMult = player.mults.hacking;

  const targetExp = ns.formulas.skills.calculateExp(target, effectiveMult);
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

function bestCrime(ns: NS) {
  const player = ns.getPlayer();
  const crimes: _ValueOf<CrimeEnumType>[] = [
    "Shoplift",
    "Rob Store",
    "Mug",
    "Larceny",
    "Deal Drugs",
    "Bond Forgery",
    "Traffick Arms",
    "Homicide",
    "Grand Theft Auto",
    "Kidnap",
    "Assassination",
    "Heist",
  ];
  const resp = [];
  for (const crime of crimes) {
    const gains = ns.formulas.work.crimeGains(player, crime);
    const mainGain = gains.money; //hackExp;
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

  for (const k of resp) {
    k.score = ns.format.number(k.score) as any;
  }

  ns.tprint(JSON.stringify(resp[0], undefined, 2));
  ns.alert(JSON.stringify(resp, undefined, 2));
}
/*
function getCodingContracts(ns: NS): void {
  const servers = getAllServers(ns);
  const byType: Record<string, [number, string[]]> = {};

  for (const server of servers) {
    const contracts = ns.ls(server, '.cct');
    if (contracts.length === 0) continue;

    for (const cct of contracts) {
      const type = ns.codingcontract.getContractType(cct, server);

      if (!byType[type]) {
        byType[type] = [0, []];
      }

      byType[type][0]++;
      if (!byType[type][1].includes(server)) {
        byType[type][1].push(server);
      }
    }
  }

  // Sort by total count descending
  const sorted = Object.fromEntries(Object.entries(byType).sort(([, a], [, b]) => b[0] - a[0]));

  ns.tprint(JSON.stringify(sorted, null, 2));
}
*/

async function gangFormRemTime(ns: NS) {
  // Multiple of 3s (Homicide duration) for accurate sampling
  const sampleMs = ((ns.args[0] as number) || 6) * 1000;

  const oldKarma = ns.heart.break();
  if (oldKarma <= -54_000) {
    ns.tprint("Already at -54k karma!");
    return;
  }

  ns.tprint(`Waiting ${ns.format.time(sampleMs)}...`);
  await ns.sleep(sampleMs);

  const newKarma = ns.heart.break();
  const karmaRate = (oldKarma - newKarma) / sampleMs;

  if (karmaRate <= 0) {
    ns.tprint("No karma gained during sample window.");
    return;
  }

  const reqKarma = 54_000 + newKarma;
  const timeTo54k = reqKarma / karmaRate;

  ns.tprint(`Time to -54k karma: ${ns.format.time(timeTo54k)}`);
}

function findBestExpTarget(ns: NS) {
  const servers = getAllServers(ns);

  const player = ns.getPlayer();
  const hackExp = [];
  for (const host of servers) {
    const details = ns.getServer(host);
    const hackExpPerSec =
      ns.formulas.hacking.hackExp(details, player) / (ns.formulas.hacking.growTime(details, player) / 1000);
    hackExp.push({
      server: host,
      hackExpPerSec: ns.format.number(hackExpPerSec),
      score: hackExpPerSec,
    });
  }
  hackExp.sort((l, r) => r.score - l.score);

  ns.tprint(JSON.stringify(hackExp[0], undefined, 2));
  ns.alert(JSON.stringify(hackExp, undefined, 2));
}
