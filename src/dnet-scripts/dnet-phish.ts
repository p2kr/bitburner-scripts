import { NS } from '@ns';

// const FARM_FILES = ["dnet-prep.ts", "dnet-phish.ts"];

export async function main(ns: NS) {
  const host = ns.getHostname();

  while (true) {
    let res = await ns.dnet.phishingAttack();

    // TODO: promote stock

    // phishingAttack() occasionally drops .cache files onto the local server
    for (const file of ns.ls(host, '.cache')) {
      ns.dnet.openCache(file, true);
    }

    ns.dnet.unleashStormSeed();
  }
}
