import { _ValueOf, CrimeEnumType, NS, AutocompleteData, LocationName, ToastVariant } from "@ns";
import table from "./utils/table";
import { getAllServers } from "./utils/getAllServers";
import { BACKDOOR_SERVERS } from "./utils/getNonBackdoored";

export async function main(ns: NS) {
  const cmd = String(ns.args.shift());
  const fn = (Commands as Record<string, any>)[cmd];

  if (typeof fn !== "function") {
    ns.tprint(`Unknown command: "${cmd}"`);
    return;
  }

  await fn.call(Commands, ns);
}

export function autocomplete(data: AutocompleteData, args: string[]): string[] {
  if (args.length <= 1) {
    // Filter out built-in class properties: "length", "name", "prototype"
    return Object.getOwnPropertyNames(Commands).filter(
      (k) => typeof (Commands as Record<string, any>)[k] === "function",
    );
  }
  if (args[0] === Commands.avgStatsForInfiltration.name) {
    return Object.values(data.enums.LocationName);
  }
  return [];
}

class Commands {
  static fastestHackTimeToMoney(ns: NS) {
    const flags = ns.flags([["B", false]]);

    const servers = getAllServers(ns);
    const player = ns.getPlayer();
    const res = [];
    for (const host of servers) {
      const details = ns.getServer(host);
      const canBeHacked = (details.requiredHackingSkill || 0) <= player.skills.hacking;
      if ((details.moneyMax ?? 0) <= 0 || !canBeHacked) {
        continue;
      }
      if (flags["B"] && (details.moneyMax || 0) < 1_000_000_000) {
        continue;
      }
      const hackTime = ns.formulas.hacking.hackTime(details, player);
      const growTime = ns.formulas.hacking.growTime(details, player);
      const weakenTime = ns.formulas.hacking.weakenTime(details, player);
      const hackChance = ns.formulas.hacking.hackChance(details, player);
      // const score = ((details.moneyMax || 0) / hackTime) * hackChance;
      const score = ((details.moneyMax || 0) / weakenTime) * hackChance;
      // const score = details.moneyMax || 0;
      res.push({
        hostName: details.hostname,
        moneyMax: ns.format.money(details.moneyMax || 0),
        moneyAvail: ns.format.money(details.moneyAvailable || 0),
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

    // format
    res.forEach((v) => (v.score = ns.format.number(v.score) as any));
    table(ns, res);
  }

  static donationRequired(ns: NS) {
    const reps = (ns.args[0] as number) || 2.5e6;
    const donation = ns.formulas.reputation.donationForRep(reps, ns.getPlayer());
    ns.tprint(ns.format.number(donation));
  }

  static repRequired(ns: NS) {
    const repRequired = (ns.args[0] as number) || 0;
    const targetFavor = 150;
    const totalRepNeeded =
      ns.formulas.reputation.calculateFavorToRep(targetFavor) - ns.formulas.reputation.calculateFavorToRep(repRequired);
    ns.tprint(`Total rep required for ${targetFavor} favor: ${ns.format.number(totalRepNeeded)}`);
  }

  static async xpTime(ns: NS) {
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

  static bestCrime(ns: NS) {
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

    table(ns, resp);
  }

  static async gangFormRemTime(ns: NS) {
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

  static findBestExpTarget(ns: NS) {
    const servers = getAllServers(ns);

    const player = ns.getPlayer();
    const hackExp = [];
    for (const host of servers) {
      const details = ns.getServer(host);
      const hackExpPerSec =
        ns.formulas.hacking.hackExp(details, player) / (ns.formulas.hacking.growTime(details, player) / 1000);
      hackExp.push({
        server: host,
        score: hackExpPerSec,
      });
    }
    hackExp.sort((l, r) => r.score - l.score);

    hackExp.forEach((v) => (v.score = ns.format.number(v.score) as any));

    table(ns, hackExp);
  }

  static getNoOfPeopleKilled(ns: NS) {
    const player = ns.getPlayer();
    ns.tprint("no of people killed: ", player.numPeopleKilled);
  }

  static getBackdoorable(ns: NS) {
    const playerHack = ns.getHackingLevel();
    const out = [];

    for (const server of BACKDOOR_SERVERS) {
      if (!ns.serverExists(server)) {
        continue;
      }

      const details = ns.getServer(server);
      const isBackdoored = Boolean(details.backdoorInstalled);
      const reqPorts = details.numOpenPortsRequired ?? 0;
      const openPorts = details.openPortCount ?? 0;
      const reqSkill = details.requiredHackingSkill ?? 0;
      const skillGap = reqSkill - playerHack;

      const status = isBackdoored
        ? "DONE"
        : !details.hasAdminRights
        ? openPorts >= reqPorts
          ? "NEED NUKE"
          : "LOCKED"
        : skillGap > 0
        ? "LOW SKILL"
        : "READY";

      out.push({
        name: server,
        status,
        ports: isBackdoored ? `${reqPorts}` : `${openPorts} / ${reqPorts}`,
        skill: isBackdoored ? `${reqSkill}` : skillGap > 0 ? `${reqSkill} (+${skillGap})` : `${reqSkill} (OK)`,
        reqSkill,
      });
    }

    out.sort((a, b) => a.reqSkill - b.reqSkill);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const rows = out.map(({ reqSkill, ...row }) => row);

    table(ns, rows);
    return rows;
  }

  static avgStatsForInfiltration(ns: NS) {
    ns.ramOverride(20);

    const MAX_INFILTRATABLE_DIFF = 3.5;
    const STAT_DIVISOR = 100;

    // Note: if dispatching via subcommand (e.g. `run temp.js avgStatsForInfiltration "Omnia Cybersystems"`), use ns.args[1]
    const target = String(ns.args[1] ?? ns.args[0] ?? "") as LocationName;
    const validLocations = ns.infiltration.getPossibleLocations().map((l) => l.name);

    if (!target || !validLocations.includes(target)) {
      ns.tprint(`ERROR: Invalid location "${target}". Valid targets: ${validLocations.join(", ")}`);
      return;
    }

    const details = ns["infiltration"]["getInfiltration"](target);
    const { strength, defense, dexterity, agility, charisma } = ns.getPlayer().skills;

    const currentAvgStats = (strength + defense + dexterity + agility + charisma) / 5;
    const requiredAvgStats = Math.max(1, (details.startingSecurityLevel - MAX_INFILTRATABLE_DIFF) * STAT_DIVISOR);
    const gap = Math.max(0, requiredAvgStats - currentAvgStats);

    table(
      ns,
      {
        status:
          details.difficulty <= MAX_INFILTRATABLE_DIFF ? "UNLOCKED" : `LOCKED (+${ns.format.number(gap)} avg needed)`,
        "required avg stats": ns.format.number(requiredAvgStats),
        "current avg stats": ns.format.number(currentAvgStats),
        "ui difficulty": `${ns.format.percent(details.difficulty / MAX_INFILTRATABLE_DIFF)}`,
      },
      { title: target },
    );
  }

  static test(ns: NS) {
    const text = "WARNING: Hello World";

    print(ns, text);
  }
}

function print(ns: NS, ...args: string[]): void {
  const text = args.join(" ");
  ns.tprint(text);

  const variants: Record<string, ToastVariant> = {
    success: "success",
    info: "info",
    warn: "warning",
    error: "error",
  };
  const lower = text.toLowerCase().trim();
  const key = Object.keys(variants).find((k) => lower.startsWith(k));
  ns.toast(text, key ? variants[key] : "info");
}
