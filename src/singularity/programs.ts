import { NS, ProgramName } from "@ns";

export const usefulPrograms: ProgramName[] = [
  "BruteSSH.exe",
  "FTPCrack.exe",
  "relaySMTP.exe",
  "HTTPWorm.exe",
  "DarkscapeNavigator.exe",
  "SQLInject.exe",
  "Formulas.exe",
]; // In that exact order.

export async function main(ns: NS) {
  // 1. Buy TOR router first; skip darkweb loop until we actually own TOR
  if (ns.hasTorRouter() || ns.singularity.purchaseTor()) {
    for (const prog of usefulPrograms) {
      if (ns.fileExists(prog, "home")) {
        continue;
      }

      const cost = ns.singularity.getDarkwebProgramCost(prog);
      if (cost > 0 && ns.getServerMoneyAvailable("home") >= cost) {
        ns.singularity.purchaseProgram(prog);
      }
    }
  }

  // 2. Buy Stock Market access in logical dependency & utility order:
  //    WSE Account ($200m) -> TIX API ($5b) -> 4S Market Data ($1b) -> 4S TIX API ($25b)
  if (!ns.stock.hasWseAccount()) {
    ns.stock.purchaseWseAccount();
  }
  if (ns.stock.hasWseAccount()) {
    if (!ns.stock.hasTixApiAccess()) {
      ns.stock.purchaseTixApi();
    }
    if (!ns.stock.has4SData()) {
      ns.stock.purchase4SMarketData();
    }
    if (ns.stock.hasTixApiAccess() && ns.stock.has4SData() && !ns.stock.has4SDataTixApi()) {
      ns.stock.purchase4SMarketDataTixApi();
    }
  }
}
