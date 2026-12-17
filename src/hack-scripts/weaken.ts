import { NS } from "@ns";

export async function main(ns: NS) {
  const target = (ns.args[0] as string) || undefined;
  await ns.weaken(target, {
    additionalMsec: ns.args[1] as number,
  });
}
