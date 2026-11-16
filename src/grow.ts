import { NS } from '@ns';

export async function main(ns: NS) {
  const server = ns.args[0] as string;

  if (server.toString().length == 0) {
    throw 'no server selected';
  }
  while (true) {
    await ns.grow(server as string);
  }
}
