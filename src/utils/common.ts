import { NS } from "@ns";

/**
 *
 * @returns IF SF 4.3 is unlocked
 */
export function isFullSingularityAvailable(ns: NS) {
  const { ownedSF } = ns.getResetInfo();
  if (ownedSF.get(4) == 3) {
    return true;
  }
  return false;
}
