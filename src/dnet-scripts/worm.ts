import { NS } from '@ns';
import { solveByModel } from './dnet-solvers';
import {
  invalidatePassword,
  loadPasswords,
  PASS_FILE,
  PasswordMap,
  reportPassword,
  syncPortToDisk,
} from './dnet-store';

const VERSION = 1; // Bump this when editing worm files to push updates across the network
const WORM_FILES = ['/dnet-scripts/worm.js', '/dnet-scripts/dnet-solvers.js', '/dnet-scripts/dnet-store.js'];
const FARM_FILES = ['/dnet-scripts/dnet-prep.js', '/dnet-scripts/dnet-phish.js'];

export async function main(ns: NS) {
  const self = ns.getScriptName();
  const isHome = ns.getHostname() === 'home';

  while (true) {
    if (isHome) {
      syncPortToDisk(ns);
    }

    const passwords = loadPasswords(ns);
    for (const host of ns.dnet.probe()) {
      const unlocked = await tryUnlock(ns, host, passwords);
      if (!unlocked) continue;

      await deployToNeighbor(ns, self, host);
    }

    await ns.sleep(5000);
  }
}

async function tryUnlock(ns: NS, host: string, passwords: PasswordMap): Promise<boolean> {
  const details = ns.dnet.getServerDetails(host);
  if (!details.isConnectedToCurrentServer || !details.isOnline) return false;
  if (details.hasSession) return true;

  // 1. Check known passwords from dnet-passwords.json
  if (host in passwords) {
    const knownPass = passwords[host];
    if (ns.dnet.connectToSession(host, knownPass)) return true;

    const res = await ns.dnet.authenticate(host, knownPass);
    if (res.success) return true;

    // Server is online but rejected the saved password (it likely rebooted)
    ns.print(`[STALE] ${host}: saved password failed, purging and re-cracking...`);
    invalidatePassword(ns, host);
  }

  // 2. Try automated model solvers
  const cracked = await solveByModel(ns, host, details);
  if (cracked !== null) {
    reportPassword(ns, host, cracked);
    return true;
  }

  ns.print(`[LOCKED] ${host} (${details.modelId}) - Hint: ${details.passwordHint}`);
  return false;
}

async function deployToNeighbor(ns: NS, self: string, host: string) {
  const procs = ns.ps(host);
  const runningWorm = procs.find((p) => p.filename === self);
  const needsUpdate = !runningWorm || runningWorm.args[0] !== VERSION;

  // Only copy files on first deploy or when VERSION changes
  if (needsUpdate) {
    if (runningWorm) ns.scriptKill(self, host);
    await ns.scp([...WORM_FILES, PASS_FILE, ...FARM_FILES], host);
    ns.exec(self, host, 1, VERSION);
  }

  // Start RAM unblocker + phishing farm if not already running
  const isFarming = procs.some((p) => FARM_FILES.includes(p.filename));
  if (!isFarming) {
    await ns.scp(FARM_FILES, host);
    ns.exec('dnet-prep.js', host, { preventDuplicates: true });
  }
}
