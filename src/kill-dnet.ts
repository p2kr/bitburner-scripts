import { NS } from '@ns';

const PASS_FILE = 'dnet-passwords.json';

type PasswordMap = Record<string, string>;

export async function main(ns: NS) {
  const self = ns.getScriptName();
  const host = ns.getHostname();

  // Track visited servers in args so cyclic Darknet links don't loop infinitely
  const visited = new Set<string>(ns.args.map(String));
  visited.add(host);

  // Stop worm and farm scripts on the current server first
  for (const proc of ns.ps(host)) {
    if (proc.filename !== self) {
      ns.kill(proc.pid);
    }
  }

  const passwords = loadPasswords(ns);
  const visitedArgs = Array.from(visited);

  for (const neighbor of ns.dnet.probe()) {
    if (visited.has(neighbor)) continue;

    const unlocked = await unlockNeighbor(ns, neighbor, passwords);
    if (!unlocked) {
      ns.tprint(`[SKIP] Could not unlock ${neighbor} (not in ${PASS_FILE})`);
      continue;
    }

    // Wipe all running scripts on neighbor (stops worm + frees all RAM)
    ns.killall(neighbor);

    await ns.scp([self, PASS_FILE], neighbor);
    const pid = ns.exec(self, neighbor, 1, ...visitedArgs);
    if (pid === 0) {
      ns.tprint(`[WARN] Cleared ${neighbor}, but not enough RAM to hop further`);
    }
  }
}

function loadPasswords(ns: NS): PasswordMap {
  if (!ns.fileExists(PASS_FILE)) return {};
  try {
    return JSON.parse(ns.read(PASS_FILE));
  } catch {
    return {};
  }
}

async function unlockNeighbor(ns: NS, host: string, passwords: PasswordMap): Promise<boolean> {
  const details = ns.dnet.getServerDetails(host);
  if (!details.isConnectedToCurrentServer || !details.isOnline) return false;
  if (details.hasSession) return true;

  if (host in passwords) {
    const pass = passwords[host];
    if (ns.dnet.connectToSession(host, pass)) return true;
    const res = await ns.dnet.authenticate(host, pass);
    if (res.success) return true;
  }

  if (details.modelId === 'ZeroLogon') {
    const res = await ns.dnet.authenticate(host, '');
    return res.success;
  }

  return false;
}
