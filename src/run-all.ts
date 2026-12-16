import { NS } from "@ns";
import { getAllServers } from "./utils/getAllServers";

const FLAGS = [
  ["home", false],
  ["script", "temp.js"],
  ["purchased", false],
  ["onlyPurchased", false],
  ["args", []],
  ["reserved", 50],
] as any;

export async function main(ns: NS) {
  const flags = ns.flags(FLAGS);

  const script = flags["script"] as string;

  // Run script with maximum threads on all servers
  const servers = flags["onlyPurchased"] ? ns.cloud.getServerNames() : getAllServers(ns, flags["purchased"] as boolean);
  if (flags["home"]) {
    servers.push("home");
  }
  for (const host of servers) {
    // copy script
    const r = ns.scp(script, host, "home");
    if (!r) {
      ns.tprint("ERROR: failed to copy");
      continue;
    }

    // Run script
    const reservedRam = host == "home" ? (flags["reserved"] as number) : 0;
    const scriptRam = ns.getScriptRam(script, host);
    const availRam = ns.getServerMaxRam(host) - ns.getServerUsedRam(host) - reservedRam;
    const maxThreads = Math.floor(availRam / scriptRam);
    if (maxThreads <= 0) {
      continue;
    }

    const res = ns.exec(script, host, maxThreads, ...(flags["args"] as string[]));
    ns.print(`[${host}] [${script}] Running: ${res}`);
  }
}
