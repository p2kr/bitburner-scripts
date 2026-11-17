import { NS } from '@ns';

const PHISH_SCRIPT = '/dnet-scripts/dnet-phish.js';

export async function main(ns: NS) {
  const host = ns.getHostname();

  // 1. Free all blocked RAM on this Darknet server
  while (ns.dnet.getBlockedRam(host) > 0) {
    await ns.dnet.memoryReallocation(host);
  }

  // 2. Open any .cache files uncovered by memory reallocation or already on disk
  for (const file of ns.ls(host, '.cache')) {
    ns.dnet.openCache(file, true);
  }

  ns.dnet.unleashStormSeed();

  // 3. Fill all available RAM (including the RAM this prep script is about to free) with phishing threads
  const phishRam = ns.getScriptRam(PHISH_SCRIPT, host);
  if (phishRam === 0) {
    ns.tprint(`[ERROR] ${PHISH_SCRIPT} missing on ${host}`);
    return;
  }

  const maxRam = ns.getServerMaxRam(host);
  const otherUsedRam = ns.getServerUsedRam(host) - ns.getScriptRam(ns.getScriptName(), host);
  const availableRam = maxRam - otherUsedRam;
  const threads = Math.floor(availableRam / phishRam);

  if (threads > 0) {
    // ns.spawn replaces the current script cleanly, freeing its RAM for the new threads
    ns.spawn(PHISH_SCRIPT, { threads, spawnDelay: 50 });
  }
}
