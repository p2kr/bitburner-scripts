import { NS } from "@ns";

/**
 * @remarks Ram cost: 0.7 GB
 */
export function killDuplicates(ns: NS) {
  // Kill duplicates
  for (const proc of ns.ps()) {
    if (proc.filename === ns.getScriptName() && proc.pid !== ns.pid) {
      ns.kill(proc.pid);
    }
  }
}
