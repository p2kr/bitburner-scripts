import { NS } from "@ns";

/**
 * @remarks Ram cost: 0.7 GB
 */
export function killDuplicates(ns: NS, checkArgs = false) {
  const currentScript = ns.getScriptName();
  const currentArgs = JSON.stringify(ns.args);

  for (const proc of ns.ps()) {
    if (proc.filename !== currentScript) {
      continue;
    }
    if (checkArgs && JSON.stringify(proc.args) !== currentArgs) {
      continue;
    }
    if (proc.pid !== ns.pid) {
      ns.kill(proc.pid);
    }
  }
}
