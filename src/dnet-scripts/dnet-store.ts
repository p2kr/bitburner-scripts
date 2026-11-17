import { NS } from '@ns';

export const PASS_PORT = 1;
export const PASS_FILE = '/dnet-scripts/dnet-passwords.json';

export type PasswordMap = Record<string, string>;

export function loadPasswords(ns: NS): PasswordMap {
  if (!ns.fileExists(PASS_FILE)) return {};
  try {
    return JSON.parse(ns.read(PASS_FILE));
  } catch {
    return {};
  }
}

export function reportPassword(ns: NS, host: string, password: string) {
  // Update local copy immediately so this node stops re-cracking
  const passwords = loadPasswords(ns);
  passwords[host] = password;
  ns.write(PASS_FILE, JSON.stringify(passwords, null, 2), 'w');

  // Notify home to persist in master file
  ns.writePort(PASS_PORT, JSON.stringify([host, password]));
}

export function invalidatePassword(ns: NS, host: string) {
  // Remove stale entry locally so we don't retry a dead password every 5s
  const passwords = loadPasswords(ns);
  if (host in passwords) {
    delete passwords[host];
    ns.write(PASS_FILE, JSON.stringify(passwords, null, 2), 'w');
  }

  // Notify home to purge from master file
  ns.writePort(PASS_PORT, JSON.stringify([host, null]));
}

/** Home drains discovered/invalidated [host, password] pairs from Port 1 */
export function syncPortToDisk(ns: NS) {
  const passwords = loadPasswords(ns);
  let dirty = false;

  let raw: string | number;
  while ((raw = ns.readPort(PASS_PORT)) !== 'NULL PORT DATA') {
    const [host, pass] = JSON.parse(String(raw)) as [string, string | null];

    if (pass === null) {
      if (host in passwords) {
        delete passwords[host];
        dirty = true;
        ns.print(`[PURGED] Stale password for ${host}`);
      }
    } else if (passwords[host] !== pass) {
      passwords[host] = pass;
      dirty = true;
      ns.print(`[SAVED] ${host} -> "${pass}"`);
    }
  }

  if (dirty) {
    ns.write(PASS_FILE, JSON.stringify(passwords, null, 2), 'w');
  }
}
