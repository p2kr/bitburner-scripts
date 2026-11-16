import { NS } from '@ns';

export async function main(ns: NS) {
  const server = ns.args[0] as string;
  if (!server || server.length == 0) {
    throw 'no server selected';
  }
  while (true) {
    await ns.hack(server as string);
  }
}
