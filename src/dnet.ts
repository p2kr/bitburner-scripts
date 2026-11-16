import { NS } from '@ns';

const hacked_servers = {
  '🅱️ung0': '300',
  'net:industries': '353',
} as Record<string, string>;

export async function main(ns: NS) {
  const servers = hacked_servers; //ns.dnet.probe()
  let res: DarknetResult;

  for (const server in servers) {
    ns.tprint('Working on ', server);

    res = ns.dnet.connectToSession(server, hacked_servers[server]);
    printRes(ns, server, res);
    if (!res.success) {
      continue;
    }

    // res = await ns.dnet.setStasisLink(true);
    // printRes(ns, server, res)

    // copy files to home
    const copied = ns.scp(ns.ls(server), 'home');
    if (!copied) {
      printRes(ns, server, { message: 'copied: false' });
    }

    // res = await ns.dnet.memoryReallocation(server)
    // printRes(ns, server, res)

    // res = await ns.dnet.phishingAttack()
    // printRes(ns, server, res)
  }
}

function printRes(ns: NS, server: string, res: Partial<DarknetResult>) {
  ns.tprint(`[${server}] ${JSON.stringify(res)}`);
}

export function setStatisLink(ns: NS) {}
