import { getAllServers } from "@/utils/getAllServers";
import table from "@/utils/table";
import { NS } from "@ns";

export async function main(ns: NS) {
  getCodingContracts(ns);
}

export function getCodingContracts(ns: NS): void {
  const servers = getAllServers(ns);
  const byType: Record<string, [number, string[]]> = {};

  for (const server of servers) {
    const contracts = ns.ls(server, ".cct");
    if (contracts.length === 0) {
      continue;
    }

    for (const cct of contracts) {
      const type = ns.codingcontract.getContractType(cct, server);

      if (!byType[type]) {
        byType[type] = [0, []];
      }

      byType[type][0]++;
      if (!byType[type][1].includes(server)) {
        byType[type][1].push(server);
      }
    }
  }

  // Sort by total count descending
  const sorted = Object.fromEntries(Object.entries(byType).sort(([, a], [, b]) => b[0] - a[0]));

  table(ns, sorted);
}
