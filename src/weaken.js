/** @param {NS} ns */
export async function main(ns) {
  const server = ns.args[0] || ns.prompt("choose server", {
    type: "choices",
    choices: ns.scan()
  })
  if (!server) {
    throw "no server selected"
  }

  while (true) {
    await ns.weaken(server)
  }
}