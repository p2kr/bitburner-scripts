import { NS } from '@ns';

export async function main(ns: NS) {
  const host = (ns.args[0] as string) || 'home-1';

  const script = ns.args[1] as string;

  if (String(script).trim().length <= 0) {
    ns.toast('no script selected', 'error');
    return;
  }

  // copy script
  const r = ns.scp(script, host, 'home');
  if (!r) {
    ns.toast('failed to copy', 'error');
    return;
  }

  // Run script with maximum threads
  const scriptRam = ns.getScriptRam(script, host);
  const availRam = ns.getServerMaxRam(host) - ns.getServerUsedRam(host);
  const maxThreads = Math.floor(availRam / scriptRam);

  const res = ns.exec(script, host, maxThreads, ...ns.args.slice(2));
  ns.toast(`[${host}] [${script}] Running: ${res}`);
}
