import table from "@/utils/table";
import { NS } from "@ns";

export async function main(ns: NS) {
  cloudInfo(ns);
  ns.args.forEach((v) => {
    upgrade(ns, v as string);
  });
  if (ns.args.length > 0) {
    cloudInfo(ns);
  }
}
function cloudInfo(ns: NS) {
  const servers = ns.cloud.getServerNames();
  const maxServers = ns.cloud.getServerLimit();
  const res = [];
  for (const server of servers) {
    const size = ns.getServerMaxRam(server);
    res.push({
      name: server,
      size: ns.format.ram(size),
      upgradeCost: ns.format.number(ns.cloud.getServerUpgradeCost(server, size * 2)),
      upgradeSize: ns.format.ram(size * 2),
    });
  }
  table(ns, res, {
    title: `pserv count = ${servers.length} / ${maxServers}`,
  });
}

function upgrade(ns: NS, server: string) {
  const upSize = ns.getServerMaxRam(server) * 2;
  const res = ns.cloud.upgradeServer(server, upSize);
  if (res) {
    ns.tprint(`Upgraded ${server} to ${ns.format.ram(upSize)}`);
  } else {
    ns.toast(`Failed to upgrade ${server}`);
  }
}
