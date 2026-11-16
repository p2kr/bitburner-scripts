import { NS } from '@ns';

export async function main(ns: NS) {
  const server =
    ns.args[0] ||
    ns.prompt('choose server', {
      type: 'select',
      choices: ns.scan(),
    });
  if (!server) {
    throw 'no server selected';
  }

  while (true) {
    await ns.weaken(server as string);
  }
}
