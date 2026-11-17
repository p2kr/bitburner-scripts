import { NS } from '@ns';

export async function main(ns: NS) {
  const server = ns.args[0] as string;

  while (true) {
    await ns.weaken(server);
  }
}
