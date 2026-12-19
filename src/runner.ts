import { AutocompleteData, NS, ScriptArg } from "@ns";
import { killDuplicates } from "./utils/killDuplicates";

const FLAGS: [string, string | number | boolean | string[]][] = [
  ["h", "home"],
  ["s", ""],
  ["d", 1],
];

export function autocomplete(data: AutocompleteData) {
  data.flags(FLAGS);
  const filteredScripts = data.scripts.filter((v) => !v.startsWith("Temp") && !v.startsWith("vendor"));
  return [...filteredScripts, ...data.servers];
}

export async function main(ns: NS) {
  killDuplicates(ns, true);
  const { host, script, delay, args } = parseArgs(ns.args);

  if (!script) {
    ns.tprint("ERROR: Missing required flag -s <script>");
    return;
  }

  if (!ns.fileExists(script, "home")) {
    ns.tprint(`ERROR: Script "${script}" not found on home`);
    return;
  }

  if (host !== "home") {
    const filesToCopy = collectDependencies(ns, script);
    ns.scp(filesToCopy, host, "home");
  }

  while (true) {
    if (!ns.isRunning(script, host, ...args)) {
      const pid = ns.exec(script, host, 1, ...args);
      if (pid === 0) {
        ns.print(`WARN: Failed to start ${script} on ${host} (check RAM/root access)`);
      }
    }

    await ns.sleep(delay * 1000);
  }
}

function parseArgs(rawArgs: ScriptArg[]) {
  let host = "home";
  let script = "";
  let delay = 1;
  const args: ScriptArg[] = [];

  for (let i = 0; i < rawArgs.length; i++) {
    const token = rawArgs[i];

    if (token === "--") {
      args.push(...rawArgs.slice(i + 1));
      break;
    }

    if (token === "-h" && i + 1 < rawArgs.length) {
      host = String(rawArgs[++i]);
    } else if (token === "-s" && i + 1 < rawArgs.length) {
      script = String(rawArgs[++i]);
    } else if (token === "-d" && i + 1 < rawArgs.length) {
      delay = Number(rawArgs[++i]);
    } else {
      args.push(token);
    }
  }

  return { host, script, delay, args };
}

function collectDependencies(ns: NS, entryScript: string): string[] {
  const visited = new Set<string>();
  const queue = [normalizePath(entryScript)];
  const importRegex = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current) || !ns.fileExists(current, "home")) {
      continue;
    }

    visited.add(current);
    const content = ns.read(current);

    for (const match of content.matchAll(importRegex)) {
      const resolved = resolveImportPath(ns, current, match[1]);
      if (resolved && !visited.has(resolved)) {
        queue.push(resolved);
      }
    }
  }

  return Array.from(visited);
}

function resolveImportPath(ns: NS, fromFile: string, specifier: string): string | null {
  const basePath = specifier.startsWith(".")
    ? `${fromFile.includes("/") ? fromFile.slice(0, fromFile.lastIndexOf("/")) : ""}/${specifier}`
    : specifier;

  const candidates = specifier.endsWith(".js")
    ? [normalizePath(basePath)]
    : [normalizePath(`${basePath}.js`), normalizePath(`${basePath}/index.js`)];

  return candidates.find((p) => ns.fileExists(p, "home")) ?? null;
}

function normalizePath(path: string): string {
  const parts: string[] = [];
  for (const segment of path.split("/")) {
    if (!segment || segment === ".") {
      continue;
    }
    if (segment === "..") {
      parts.pop();
    } else {
      parts.push(segment);
    }
  }
  return parts.join("/");
}
