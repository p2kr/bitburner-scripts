import { FactionName, NS, ProgramName } from '@ns';
import { getNonBackdoored } from './utils/getNonBackdoored';
import { killDuplicates } from './utils/killDuplicates';

const FLAGS = [
  ['once', false],
  ['reserved', 15],
] as any;

export async function main(ns: NS) {
  ns.disableLog('scan');
  ns.disableLog('getServerMoneyAvailable');

  const flags = ns.flags(FLAGS);

  const once = flags.once as boolean;
  const reserved = flags.reserved as number;

  killDuplicates(ns);

  // Abort if not home
  if (ns.getHostname() != 'home') {
    return ns.tprint('ERROR: Running outside home');
  }

  do {
    handleWork(ns);
    buyPrograms(ns);
    upgradeHomeServer(ns);
    launchScripts(ns, reserved);
    await backdoorFactions(ns);
    joinFactions(ns);
  } while (!once && (await ns.sleep(5000)));
}

function handleWork(ns: NS) {
  const currWork = ns.singularity.getCurrentWork();
  if (currWork !== null && currWork.type !== 'CRIME') return;

  const crimeType = currWork?.crimeType;
  const targetCrime = ns.singularity.getCrimeChance('Homicide') >= 1 ? 'Homicide' : 'Mug';

  if (crimeType !== targetCrime) {
    ns.singularity.commitCrime(targetCrime, false);
  }
}

function buyPrograms(ns: NS) {
  // Buy dark web programs
  if (!ns.hasTorRouter()) {
    ns.singularity.purchaseTor();
  }
  const usefulPrograms: ProgramName[] = [
    'BruteSSH.exe',
    'FTPCrack.exe',
    'relaySMTP.exe',
    'HTTPWorm.exe',
    'DarkscapeNavigator.exe',
    'SQLInject.exe',
  ];
  for (const prog of usefulPrograms) {
    if (!ns.fileExists(prog)) {
      ns.singularity.purchaseProgram(prog);
    }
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
  const ratio = 0.5;
  if (ns.singularity.getUpgradeHomeRamCost() <= ns.getServerMoneyAvailable('home') * ratio) {
    ns.singularity.upgradeHomeRam();
  }
  if (ns.singularity.getUpgradeHomeCoresCost() <= ns.getServerMoneyAvailable('home') * ratio) {
    ns.singularity.upgradeHomeCores();
  }
}

function launchScripts(ns: NS, reserved: number) {
  // Run each script (once only)
  const hasFormulas = ns.fileExists('Formulas.exe');

  // const programs: ProgramName[] = ['BruteSSH.exe', 'FTPCrack.exe', 'relaySMTP.exe', 'HTTPWorm.exe', 'SQLInject.exe'];

  // let isAllProgramsUnlocked = true;

  // for (const prog of programs) {
  //   if (ns.fileExists(prog)) {
  //     isAllProgramsUnlocked = false;
  //     break;
  //   }
  // }

  const isDarknetUnlocked = ns.fileExists('DarkscapeNavigator.exe');

  const midExploitScript = '/hack-scripts/mid-exploit.js';
  const earlyExploitScript = '/hack-scripts/early-exploit.js';
  const wormScript = '/dnet-scripts/worm.js';
  const cctScript = '/cct-scripts/cct.js';
  const stocksScript = '/stocks-scripts/stock-trader.js';

  const isEarlyExploitRunning = ns.scriptRunning(earlyExploitScript);
  const isMidExploitRunning = ns.scriptRunning(midExploitScript);
  const isWormRunning = ns.scriptRunning(wormScript);
  const isCctRunning = ns.scriptRunning(cctScript);
  const isStockRunning = ns.scriptRunning(stocksScript);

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
  const hasSuffBalance = ns.getServerMoneyAvailable('home') >= 1e9;
  const hasStocksApiAccess =
    ns.stock.hasWseAccount() && ns.stock.hasTixApiAccess() && ns.stock.has4SData() && ns.stock.has4SDataTixApi();
  if (hasStocksApiAccess && !isStockRunning && hasSuffBalance) {
    ns.run(stocksScript);
  }

  // Hacking scripts (run at last, because it occupies  remaining ram)
  if (hasFormulas && !isMidExploitRunning) {
    // Stop early exploit first.
    ns.scriptKill(earlyExploitScript, 'home');
    ns.run(midExploitScript, 1, '--home', '--reserved', reserved);
  } else if (!isEarlyExploitRunning && !isMidExploitRunning) {
    ns.run(earlyExploitScript, 1, '--home', '--reserved', reserved);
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
    if (path[path.length - 1] !== host) continue;
    for (const p of path) {
      ns.singularity.connect(p);
    }
    await ns.singularity.installBackdoor();
    ns.singularity.connect('home'); // Return home
  }
}

function joinFactions(ns: NS) {
  const CITY_FACTIONS: Set<FactionName> = new Set([
    'Sector-12',
    'Aevum',
    'Volhaven',
    'Chongqing',
    'New Tokyo',
    'Ishima',
  ]);
  for (const faction of ns.singularity.checkFactionInvitations()) {
    if (CITY_FACTIONS.has(faction)) continue;
    ns.singularity.joinFaction(faction);
  }
}
