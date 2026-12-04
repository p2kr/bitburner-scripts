import { NS, ProgramName } from '@ns';
import { getNonBackdoored, killDuplicates } from './helpers';

export async function main(ns: NS) {
  killDuplicates(ns);

  while (true) {
    handleWork(ns);
    buyPrograms(ns);
    upgradeHomeServer(ns);
    launchScripts(ns);
    await backdoorFactions(ns);

    await ns.sleep(5000);
  }
}

function handleWork(ns: NS) {
  const currWork = ns.singularity.getCurrentWork();
  const homicideChance = ns.singularity.getCrimeChance('Homicide');

  if (currWork == null || currWork.type == 'CRIME') {
    const crimeType = currWork!.crimeType;
    if (homicideChance >= 1 && crimeType != 'Homicide') {
      ns.singularity.commitCrime('Homicide', false);
      return;
    }
    if (crimeType != 'Mug') {
      ns.singularity.commitCrime('Mug', false);
      return;
    }
  }
}

function buyPrograms(ns: NS) {
  // Buy dark web programs
  ns.singularity.purchaseTor();
  const usefulPrograms: ProgramName[] = [
    'BruteSSH.exe',
    'FTPCrack.exe',
    'relaySMTP.exe',
    'HTTPWorm.exe',
    'DarkscapeNavigator.exe',
    'SQLInject.exe',
  ];
  for (const programs of usefulPrograms) {
    ns.singularity.purchaseProgram(programs);
  }

  // Buy stock api accesses
  if (!ns.stock.hasWseAccount()) {
    ns.stock.purchaseWseAccount();
  }
  if (!ns.stock.hasTixApiAccess()) {
    ns.stock.purchaseTixApi();
  }
  if (!ns.stock.has4SData()) {
    ns.stock.purchase4SMarketData();
  } else if (!ns.stock.has4SDataTixApi()) {
    ns.stock.purchase4SMarketDataTixApi();
  }
}

function upgradeHomeServer(ns: NS) {
  // Buy ram/core whenever money >= 50%
  const availMoney = ns.getPlayer().money + 1;
  const upRamCost = ns.singularity.getUpgradeHomeRamCost();
  if (upRamCost / availMoney >= 0.5) {
    ns.singularity.upgradeHomeRam();
  }
  const upCoreCost = ns.singularity.getUpgradeHomeCoresCost();
  if (upCoreCost / availMoney >= 0.5) {
    ns.singularity.upgradeHomeCores();
  }
}

function launchScripts(ns: NS) {
  // Run each script (once only)
  const hasFormulas = ns.ls('home', 'Formulas.exe')[0] == 'Formulas.exe';

  // const programs: ProgramName[] = ['BruteSSH.exe', 'FTPCrack.exe', 'relaySMTP.exe', 'HTTPWorm.exe', 'SQLInject.exe'];

  // let isAllProgramsUnlocked = true;

  // for (const prog of programs) {
  //   if (ns.ls('home', prog)[0] != prog) {
  //     isAllProgramsUnlocked = false;
  //     break;
  //   }
  // }

  const isDarknetUnlocked = ns.ls('home', 'DarkscapeNavigator.exe')[0] == 'DarkscapeNavigator.exe';

  const midExploitScript = '/hack-scripts/mid-exploit.js';
  const earlyExploitScript = '/hack-scripts/early-exploit.js';
  const wormScript = '/dnet-scripts/worm.js';
  const cctScript = '/cct-scripts/cct.ts';
  const stocksScript = '/stocks-scripts/stock-trader.js';

  const isEarlyExploitRunning = ns.scriptRunning(earlyExploitScript);
  const isMidExploitRunning = ns.scriptRunning(midExploitScript);
  const isWormRunning = ns.scriptRunning(wormScript);
  const isCctRunning = ns.scriptRunning(cctScript);
  const isStockRunning = ns.scriptRunning(stocksScript);

  // Hacking scripts
  if (hasFormulas && !isMidExploitRunning) {
    // Stop early exploit first.
    ns.scriptKill(earlyExploitScript, 'home');
    ns.run(midExploitScript, 1, '--home');
  } else if (!isEarlyExploitRunning && !isMidExploitRunning) {
    ns.run(earlyExploitScript, 1, '--home');
  }

  // Darknet scripts.
  if (!isWormRunning && isDarknetUnlocked) {
    ns.run(wormScript);
  }

  // Coding Contract scripts.
  if (!isCctRunning) {
    ns.run(cctScript);
  }

  // Stocks scripts.
  // If forex api is unlocked and avail balance >= $50b
  const hasSuffBalance = ns.getPlayer().money >= 50e9;
  const hastocksApiAccess =
    ns.stock.hasWseAccount() && ns.stock.hasTixApiAccess() && ns.stock.has4SData() && ns.stock.has4SDataTixApi();
  if (hastocksApiAccess && !isStockRunning && hasSuffBalance) {
    ns.run(stocksScript);
  }
}

async function backdoorFactions(ns: NS) {
  const servers = getNonBackdoored(ns);
  if (servers.size == 0) return;

  for (const host of servers) {
    const queue: string[][] = [['home']];
    const visited = new Set<string>(['home']);

    let path: string[] = [];

    while (queue.length > 0) {
      path = queue.shift() || [];
      const current = path[path.length - 1];

      if (current === host) {
        break;
      }

      for (const neighbor of ns.scan(current)) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push([...path, neighbor]);
        }
      }
    }
    for (const p of path) {
      ns.singularity.connect(p);
    }
    await ns.singularity.installBackdoor();
    ns.singularity.connect('home'); // Return home
  }
}
