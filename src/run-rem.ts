import { NS } from '@ns';

const FLAGS = [
  ['script', 'temp.js'],
  ['purchased', false],
  ['host', 'home-0'],
  ['args', []],
  ['reserved', 50],
] as any;

export async function main(ns: NS) {
  const flags = ns.flags(FLAGS);

  const host = flags['host'] as string;
  const script = flags['script'] as string;
  const args = flags['args'] as string[];

  // copy script
  const r = ns.scp(script, host, 'home');
  if (!r) {
    ns.toast('failed to copy', 'error');
    return;
  }

  // Run script with max available threads
  const reservedRam = host == 'home' ? (flags['reserved'] as number) : 0;
  const scriptRam = ns.getScriptRam(script, host);
  const availRam = ns.getServerMaxRam(host) - ns.getServerUsedRam(host) - reservedRam;
  const maxThreads = Math.floor(availRam / scriptRam);
  if (maxThreads <= 0) {
    ns.toast(`Insufficient ram ${availRam}`);
  }
  const res = ns.exec(script, host, maxThreads, ...args);
  ns.toast(`[${host}] [${script}] Running: ${res}`);
}
