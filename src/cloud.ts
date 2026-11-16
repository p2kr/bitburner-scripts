import { NS } from '@ns';

const WORKER = 'share.js';

export async function main(ns: NS) {
  const servers = ns.cloud.getServerNames();
  if (servers.length === 0) {
    ns.tprint('No cloud servers found.');
    return;
  }

  const scriptRam = ns.getScriptRam(WORKER, 'home');
  let totalThreads = 0;

  for (const server of servers) {
    const maxRam = ns.getServerMaxRam(server);
    const threads = Math.floor(maxRam / scriptRam);
    if (threads < 1) continue;

    ns.killall(server);
    ns.scp(WORKER, server, 'home');
    ns.exec(WORKER, server, threads);
    totalThreads += threads;
  }

  // Wait 1 tick for workers to register, then show the new rep multiplier
  await ns.sleep(1000);
  const boost = ((ns.getSharePower() - 1) * 100).toFixed(1);
  ns.tprint(`[SHARE] Running ${totalThreads} threads across ${servers.length} servers (+${boost}% faction rep)`);
}
