import { getAllServers } from "@/utils/getAllServers";
import { killDuplicates } from "@/utils/killDuplicates";
import { NS } from "@ns";
import { SOLVERS } from "./solvers";

const FLAGS = [
  ["test", false],
  ["once", false],
] as any;

export async function main(ns: NS) {
  const flags = ns.flags(FLAGS);

  const isTest = flags.test as boolean;
  const runOnce = flags.once as boolean;

  if (isTest) {
    testSolver(ns);
    return;
  }

  if (!runOnce) {
    killDuplicates(ns);
  }

  do {
    const servers = getAllServers(ns);
    let count = 0;

    for (const server of servers) {
      const contracts = ns.ls(server, ".cct");

      // attempt solving contracts
      for (const cct of contracts) {
        solveContract(ns, cct, server);
        count++;
      }
    }
    ns.print("Checked ", count, " contracts");

    if (runOnce) {
      break;
    }
  } while (await ns.sleep(1000 * 60 * 10)); // 10 min
}

function testSolver(ns: NS) {
  const server = "home";
  let count = 0;
  const contracts = ns.ls(server, ".cct");

  // attempt solving contracts
  for (const cct of contracts) {
    solveContract(ns, cct, server);
    count++;
  }
  ns.tprint("Checked ", count, " contracts");
}

function solveContract(ns: NS, cct: string, host: string) {
  const details = ns.codingcontract.getContract(cct, host);
  const solver = SOLVERS[details.type];
  if (!solver) {
    ns.print(`WARNING: [${host}][${cct}][${details.type}] Missing solver`);
    return;
  }

  const ans = solver(details.data);
  const resp = ns.codingcontract.attempt(ans, cct, host);
  if (resp) {
    ns.tprint(`[${host}][${details.type}] ${resp}`);
  } else {
    ns.tprint(`ERROR: [${host}][${cct}][${details.type}] Failed to solve`);
  }
}
