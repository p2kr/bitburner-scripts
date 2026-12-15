import { NS } from "@ns";
import asciiTable from "@/vendor/ascii-table3";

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

export function table(ns: NS, data: object[], title?: string, terminal = true) {
  const headers = Object.keys(data[0]);
  const rows = data.map((obj) => Object.values(obj));

  const table = new asciiTable.AsciiTable3(title).setHeading(...headers).addRowMatrix(rows);

  if (terminal) ns.tprint("\n", table.toString());
  ns.print(table.toString());
}
