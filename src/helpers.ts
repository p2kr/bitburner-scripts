import { BitNodeMultipliers, NS, ResetInfo, RunOptions, ScriptArg } from "@ns";

/**
 * Return a formatted representation of the monetary amount using scale symbols (e.g. $6.50M)
 * @param num - The number to format
 * @param maxSignificantFigures - (default: 6) The maximum significant figures you wish to see (e.g. 123, 12.3 and 1.23 all have 3 significant figures)
 * @param maxDecimalPlaces - (default: 3) The maximum decimal places you wish to see, regardless of significant figures. (e.g. 12.3, 1.2, 0.1 all have 1 decimal)
 */
export function formatMoney(num: number, maxSignificantFigures = 6, maxDecimalPlaces = 3): string {
  const numberShort = formatNumberShort(num, maxSignificantFigures, maxDecimalPlaces);
  return num >= 0 ? `$${numberShort}` : numberShort.replace("-", "-$");
}

const symbols = ["", "k", "m", "b", "t", "q", "Q", "s", "S", "o", "n", "e33", "e36", "e39"];

/**
 * Return a formatted representation of the monetary amount using scale symbols (e.g. 6.50m)
 * @param num - The number to format
 * @param maxSignificantFigures - (default: 6) The maximum significant figures you wish to see (e.g. 123, 12.3 and 1.23 all have 3 significant figures)
 * @param maxDecimalPlaces - (default: 3) The maximum decimal places you wish to see, regardless of significant figures. (e.g. 12.3, 1.2, 0.1 all have 1 decimal)
 */
export function formatNumberShort(num: number, maxSignificantFigures = 6, maxDecimalPlaces = 3): string {
  if (typeof num !== "number") {
    console.warn(
      `formatNumberShort called with "num" set to a non-numeric "${typeof num}" value ${JSON.stringify(num)}`,
    );
    num = Number(num);
  }
  if (Math.abs(num) > 10 ** (3 * symbols.length)) {
    // If we've exceeded our max symbol, switch to exponential notation
    return num.toExponential(Math.min(maxDecimalPlaces, maxSignificantFigures - 1));
  }
  const sign = Math.sign(num);
  let absNum = Math.abs(num);
  let i = 0;
  for (; absNum >= 1000 && i < symbols.length - 1; i++) {
    absNum /= 1000;
  }
  const decimals =
    absNum === 0
      ? 0
      : Math.max(0, Math.min(maxDecimalPlaces, maxSignificantFigures - Math.floor(1 + Math.log10(absNum))));
  return `${sign < 0 ? "-" : ""}${absNum.toFixed(decimals)}${symbols[i]}`;
}

/** Convert a shortened number back into a value */
export function parseShortNumber(text = "0"): number {
  const parsed = Number(text);
  if (!Number.isNaN(parsed)) {
    return parsed;
  }
  for (const sym of symbols.slice(1)) {
    if (text.toLowerCase().endsWith(sym.toLowerCase())) {
      return Number.parseFloat(text.slice(0, text.length - sym.length)) * Math.pow(10, 3 * symbols.indexOf(sym));
    }
  }
  return Number.NaN;
}

/**
 * Return a number formatted with the specified number of significant figures or decimal places, whichever is more limiting.
 * @param num - The number to format
 * @param minSignificantFigures - (default: 3) The minimum significant figures you wish to see (e.g. 123, 12.3 and 1.23 all have 3 significant figures)
 * @param minDecimalPlaces - (default: 1) The minimum decimal places you wish to see, regardless of significant figures. (e.g. 12.3, 1.2, 0.1 all have 1 decimal)
 */
export function formatNumber(num: number, minSignificantFigures = 3, minDecimalPlaces = 1): string {
  return num === 0.0
    ? "0"
    : num.toFixed(
        Math.max(minDecimalPlaces, Math.max(0, minSignificantFigures - Math.ceil(Math.log10(Math.abs(num))))),
      );
}

const memorySuffixes = ["GB", "TB", "PB", "EB"];

/** Formats some RAM amount as a round number of GB/TB/PB/EB with thousands separators e.g. `1.028 TB` */
export function formatRam(num: number, printGB = false): string {
  if (printGB) {
    return `${Math.round(num).toLocaleString("en")} GB`;
  }
  let idx = Math.floor(Math.log10(num) / 3) || 0;
  if (idx >= memorySuffixes.length) {
    idx = memorySuffixes.length - 1;
  } else if (idx < 0) {
    idx = 0;
  }
  const scaled = num / 1000 ** idx;
  const formatted = scaled - Math.round(scaled) === 0 ? Math.round(scaled).toLocaleString("en") : formatNumber(scaled);
  return `${formatted} ${memorySuffixes[idx]}`;
}

/** Return a datetime in ISO format */
export function formatDateTime(datetime: Date): string {
  return datetime.toISOString();
}

/** Format a duration (in milliseconds) as e.g. '1h 21m 6s' for big durations or e.g '12.5s' / '23ms' for small durations */
export function formatDuration(duration: number): string {
  if (duration < 1000) {
    return `${duration.toFixed(0)}ms`;
  }
  if (!Number.isFinite(duration)) {
    return "forever (Infinity)";
  }
  const portions: string[] = [];
  const msInHour = 1000 * 60 * 60;
  const hours = Math.trunc(duration / msInHour);
  if (hours > 0) {
    portions.push(`${hours}h`);
    duration -= hours * msInHour;
  }
  const msInMinute = 1000 * 60;
  const minutes = Math.trunc(duration / msInMinute);
  if (minutes > 0) {
    portions.push(`${minutes}m`);
    duration -= minutes * msInMinute;
  }
  const seconds = duration / 1000.0;
  const formattedSeconds = hours === 0 && minutes === 0 ? seconds.toPrecision(3) : seconds.toFixed(0);
  if (Number(formattedSeconds) > 0) {
    portions.push(`${formattedSeconds}s`);
  }
  return portions.join(" ");
}

/** Generate a hashCode for a string that is pretty unique most of the time */
export function hashCode(s: string): number {
  return s.split("").reduce((a, b) => {
    const hash = (a << 5) - a + b.charCodeAt(0);
    return hash & hash;
  }, 0);
}

/** Disable a list of NS logs */
export function disableLogs(ns: NS, listOfLogs: string[]): void {
  ["disableLog", ...listOfLogs].forEach((logName) => checkNsInstance(ns, '"disableLogs"').disableLog(logName));
}

/** Joins all arguments as components in a path, e.g. pathJoin("foo", "bar", "/baz") = "foo/bar/baz" */
export function pathJoin(...args: string[]): string {
  return args
    .filter((s) => Boolean(s))
    .join("/")
    .replace(/\/\/+/g, "/");
}

/** Gets the path for the given local file, taking into account optional subfolder relocation via git-pull.js */
export function getFilePath(file: string): string {
  const subfolder = ""; // git-pull.js optionally modifies this when downloading
  return pathJoin(subfolder, file);
}

// FUNCTIONS THAT PROVIDE ALTERNATIVE IMPLEMENTATIONS TO EXPENSIVE NS FUNCTIONS

export type FnRun = (scriptPath: string, threadOrOptions?: number | RunOptions, ...args: ScriptArg[]) => number;
export type FnIsAlive = (pid: number) => boolean | Promise<boolean>;
export type FnGetNsDataThroughFile = <T = unknown>(
  ns: NS,
  command: string,
  fName?: string | null,
  args?: ScriptArg[],
  verbose?: boolean | null,
  maxRetries?: number | null,
  retryDelayMs?: number | null,
  silent?: boolean | null,
) => Promise<T>;

/** Use where a function is required to run a script and you have already referenced ns.run in your script */
export function getFnRunViaNsRun(ns: NS): FnRun {
  return checkNsInstance(ns, '"getFnRunViaNsRun"').run;
}

/** Use where a function is required to run a script and you have already referenced ns.exec in your script */
export function getFnRunViaNsExec(ns: NS, host = "home"): FnRun {
  checkNsInstance(ns, '"getFnRunViaNsExec"');
  return (scriptPath: string, threadOrOptions?: number | RunOptions, ...args: ScriptArg[]): number =>
    ns.exec(scriptPath, host, threadOrOptions, ...args);
}

/** Use where a function is required to check if a script is running and you have already referenced ns.isRunning in your script */
export function getFnIsAliveViaNsIsRunning(ns: NS): FnIsAlive {
  return checkNsInstance(ns, '"getFnIsAliveViaNsIsRunning"').isRunning;
}

/** Use where a function is required to check if a script is running and you have already referenced ns.ps in your script */
export function getFnIsAliveViaNsPs(ns: NS): (pid: number, host?: string) => boolean {
  checkNsInstance(ns, '"getFnIsAliveViaNsPs"');
  return (pid: number, host?: string): boolean => ns.ps(host).some((process) => process.pid === pid);
}

/**
 * Retrieve the result of an ns command by executing it in a temporary .js script, writing the result to a file, then shutting it down
 */
export async function getNsDataThroughFile<T = unknown>(
  ns: NS,
  command: string,
  fName: string | null = null,
  args: ScriptArg[] = [],
  verbose: boolean | null = false,
  maxRetries: number | null = 5,
  retryDelayMs: number | null = 50,
  silent: boolean | null = false,
): Promise<T> {
  checkNsInstance(ns, '"getNsDataThroughFile"');
  if (!verbose) {
    disableLogs(ns, ["run", "isRunning"]);
  }
  return await getNsDataThroughFile_Custom<T>(
    ns,
    ns.run,
    command,
    fName,
    args,
    verbose,
    maxRetries,
    retryDelayMs,
    silent,
  );
}

/**
 * Checks the command for functions that had a different name in older versions of bitburner,
 * and fixes the command to be executed to be compatible with the current game version.
 */
function checkBackwardsCompatibility(ns: NS, command: string): string {
  if (isV3(ns)) {
    return command;
  }
  let alteredCommand = command
    .replaceAll("hasWseAccount", "hasWSEAccount")
    .replaceAll("hasTixApiAccess", "hasTIXAPIAccess")
    .replaceAll("has4SDataTixApi", "has4SDataTIXAPI")
    .replaceAll("cloud.getServerCost", "getPurchasedServerCost")
    .replaceAll("cloud.purchaseServer", "purchaseServer")
    .replaceAll("cloud.getServerUpgradeCost", "getPurchasedServerUpgradeCost")
    .replaceAll("cloud.upgradeServer", "upgradePurchasedServer")
    .replaceAll("cloud.renameServer", "renamePurchasedServer")
    .replaceAll("cloud.deleteServer", "deleteServer")
    .replaceAll("cloud.getServerNames", "getPurchasedServers")
    .replaceAll("cloud.getServerLimit", "getPurchasedServerLimit")
    .replaceAll("cloud.getRamLimit", "getPurchasedServerMaxRam")
    .replaceAll("getAllGangInformation", "getOtherGangInformation");

  if (alteredCommand !== command) {
    log(
      ns,
      `INFO: Command was converted to be backwards-compatible with v2 APIs:\nOriginal: ${command}\n Updated: ${alteredCommand}`,
    );
  }

  if (command === "ns.getPlayer()") {
    alteredCommand = `( ()=> { let player = ns.getPlayer();
            const excludeProperties = ['playtimeSinceLastAug', 'playtimeSinceLastBitnode', 'bitNodeN'];
            return Object.keys(player).reduce((pCopy, key) => {
                if (!excludeProperties.includes(key))
                   pCopy[key] = player[key];
                return pCopy;
            }, {});
        })()`;
  }

  return alteredCommand;
}

/** Convert a command name like "ns.namespace.someFunction(args, args)" into
 * a default file path for running that command "/Temp/namespace-someFunction.txt" */
function getDefaultCommandFileName(command: string, ext = ".txt"): string {
  let fname = command;
  const nsIndex = fname.indexOf("ns.");
  if (nsIndex !== -1) {
    fname = fname.substring(nsIndex);
  }
  const openParen = fname.indexOf("(");
  if (openParen !== -1) {
    fname = fname.substring(0, openParen);
  }
  fname = fname.replaceAll(".", "-");
  return `/Temp/${fname}${ext}`;
}

/**
 * An advanced version of getNsDataThroughFile that lets you pass your own "fnRun" implementation to reduce RAM
 * requirements (if you already reference ns.exec in your script, pass the result of `getFnRunViaNsExec(ns)`)
 */
export async function getNsDataThroughFile_Custom<T = unknown>(
  ns: NS,
  fnRun: FnRun,
  command: string,
  fName: string | null = null,
  args: ScriptArg[] | null = [],
  verbose: boolean | null = false,
  maxRetries: number | null = 5,
  retryDelayMs: number | null = 50,
  silent: boolean | null = false,
): Promise<T> {
  checkNsInstance(ns, '"getNsDataThroughFile_Custom"');
  const resolvedArgs = args ?? [];
  const resolvedVerbose = verbose ?? false;
  const resolvedMaxRetries = maxRetries ?? 5;
  const resolvedRetryDelayMs = retryDelayMs ?? 50;
  const resolvedSilent = silent ?? false;
  if (!resolvedVerbose) {
    disableLogs(ns, ["read"]);
  }

  command = checkBackwardsCompatibility(ns, command);

  const resolvedFName = fName || getDefaultCommandFileName(command);
  const fNameCommand = `${resolvedFName}.js`;
  const initialContents = "<Insufficient RAM>";
  ns.write(resolvedFName, initialContents, "w");

  const commandToFile =
    `let r;try{r=JSON.stringify(\n` +
    `    ${command}\n` +
    `, jsonReplacer);}catch(e){r="ERROR: "+(typeof e=='string'?e:e?.message??JSON.stringify(e));}\n` +
    `const f="${resolvedFName}"; if(ns.read(f)!==r) ns.write(f,r,'w')`;

  const pid = await runCommand_Custom(
    ns,
    fnRun,
    commandToFile,
    fNameCommand,
    resolvedArgs,
    resolvedVerbose,
    resolvedMaxRetries,
    resolvedRetryDelayMs,
    resolvedSilent,
  );
  const fnIsAlive = (): boolean => ns.read(resolvedFName) === initialContents;
  await waitForProcessToComplete_Custom(ns, fnIsAlive, pid, resolvedVerbose);

  if (resolvedVerbose) {
    log(ns, `Process ${pid} is done. Reading the contents of ${resolvedFName}...`);
  }

  let lastRead: string | undefined;
  const fileData = await autoRetry<string>(
    ns,
    () => ns.read(resolvedFName),
    (f) => {
      lastRead = f;
      return (
        f !== undefined && f !== "" && f !== initialContents && !(typeof f === "string" && f.startsWith("ERROR: "))
      );
    },
    () =>
      `\nns.read('${resolvedFName}') returned a bad result: "${lastRead}".` +
      `\n  Script:  ${fNameCommand}\n  Args:    ${JSON.stringify(resolvedArgs)}\n  Command: ${command}` +
      (lastRead === undefined
        ? "\nThe developer has no idea how this could have happened. Please post a screenshot of this error on discord."
        : lastRead === initialContents
        ? "\nThe script that ran this will likely recover and try again later once you have more free ram."
        : lastRead === ""
        ? "\nThe file appears to have been deleted before a result could be retrieved. Perhaps there is a conflicting script."
        : lastRead.includes("API ACCESS ERROR")
        ? "\nThis script should not have been run until you have the required Source-File upgrades. Sorry about that."
        : "\nThe script was likely passed invalid arguments. Please post a screenshot of this error on discord."),
    resolvedMaxRetries,
    resolvedRetryDelayMs,
    undefined,
    resolvedVerbose,
    resolvedVerbose,
    resolvedSilent,
  );

  if (resolvedVerbose) {
    log(ns, `Read the following data for command ${command}:\n${fileData}`);
  }
  return JSON.parse(fileData, jsonReviver) as T;
}

interface SerializedSpecialValue {
  $type: "number" | "bigint" | "Map" | "Set";
  $value: string | [unknown, unknown][] | unknown[];
}

/** Allows us to serialize types not normally supported by JSON.stringify */
export function jsonReplacer(_key: string, val: unknown): unknown {
  if (val === Infinity) {
    return { $type: "number", $value: "Infinity" };
  }
  if (val === -Infinity) {
    return { $type: "number", $value: "-Infinity" };
  }
  if (typeof val === "number" && Number.isNaN(val)) {
    return { $type: "number", $value: "NaN" };
  }
  if (typeof val === "bigint") {
    return { $type: "bigint", $value: val.toString() };
  }
  if (val instanceof Map) {
    return { $type: "Map", $value: [...val] };
  }
  if (val instanceof Set) {
    return { $type: "Set", $value: [...val] };
  }
  return val;
}

/** Allows us to deserialize special values created by the above jsonReplacer */
export function jsonReviver(_key: string, val: unknown): unknown {
  if (val == null || typeof val !== "object" || !("$type" in val)) {
    return val;
  }
  const typedVal = val as SerializedSpecialValue;
  if (typedVal.$type === "number" && typeof typedVal.$value === "string") {
    return Number.parseFloat(typedVal.$value);
  }
  if (typedVal.$type === "bigint" && typeof typedVal.$value === "string") {
    return BigInt(typedVal.$value);
  }
  if (typedVal.$type === "Map" && Array.isArray(typedVal.$value)) {
    return new Map(typedVal.$value as [unknown, unknown][]);
  }
  if (typedVal.$type === "Set" && Array.isArray(typedVal.$value)) {
    return new Set(typedVal.$value as unknown[]);
  }
  return val;
}

/** Evaluate an arbitrary ns command by writing it to a new script and then running or executing it. */
export async function runCommand(
  ns: NS,
  command: string,
  fileName?: string | null,
  args: ScriptArg[] = [],
  verbose = false,
  maxRetries = 5,
  retryDelayMs = 50,
  silent = false,
): Promise<number> {
  checkNsInstance(ns, '"runCommand"');
  if (!verbose) {
    disableLogs(ns, ["run"]);
  }
  return await runCommand_Custom(ns, ns.run, command, fileName, args, verbose, maxRetries, retryDelayMs, silent);
}

const _cachedExports: string[] = [];

function getExports(ns: NS): string[] {
  if (_cachedExports.length > 0) {
    return _cachedExports;
  }
  const scriptHelpersRows = ns.read(getFilePath("helpers.js")).split("\n");
  for (const row of scriptHelpersRows) {
    if (!row.startsWith("export")) {
      continue;
    }
    const funcNameStart = row.indexOf("function") + "function".length + 1;
    const funcNameEnd = row.indexOf("(", funcNameStart);
    if (funcNameStart > "function".length && funcNameEnd > funcNameStart) {
      _cachedExports.push(row.substring(funcNameStart, funcNameEnd));
    }
  }
  return _cachedExports;
}

/**
 * An advanced version of runCommand that lets you pass your own "fnRun" implementation to reduce RAM requirements
 */
export async function runCommand_Custom(
  ns: NS,
  fnRun: FnRun,
  command: string,
  fileName?: string | null,
  args: ScriptArg[] = [],
  verbose = false,
  maxRetries = 5,
  retryDelayMs = 50,
  silent = false,
): Promise<number> {
  checkNsInstance(ns, '"runCommand_Custom"');
  if (!Array.isArray(args)) {
    throw new Error(`args specified were a ${typeof args}, but an array is required.`);
  }
  if (!verbose) {
    disableLogs(ns, ["sleep"]);
  }

  command = checkBackwardsCompatibility(ns, command);

  const importFunctions = getExports(ns)
    .filter((e) => command.includes(e))
    .filter((e) => new RegExp(`(^|[^\\w])${e}([^\\w]|$)`).test(command));

  const script =
    (importFunctions.length > 0 ? `import { ${importFunctions.join(", ")} } from 'helpers.js'\n` : "") +
    `export async function main(ns) { ${command} }`;

  const resolvedFileName = fileName || getDefaultCommandFileName(command, ".js");
  if (verbose) {
    log(
      ns,
      `INFO: Using a temporary script (${resolvedFileName}) to execute the command:\n  ${command}\nWith the following arguments:    ${JSON.stringify(
        args,
      )}`,
    );
  }

  return await autoRetry<number>(
    ns,
    async () => {
      const oldContents = ns.read(resolvedFileName);
      if (oldContents !== script) {
        if (oldContents) {
          ns.tprint(
            `WARNING: Had to overwrite temp script ${resolvedFileName}\nOld Contents:\n${oldContents}\nNew Contents:\n${script}` +
              `\nThis warning is generated as part of an effort to switch over to using only 'immutable' temp scripts. ` +
              `Please paste a screenshot in Discord at https://discord.com/channels/415207508303544321/935667531111342200`,
          );
        }
        ns.write(resolvedFileName, script, "w");
        await autoRetry<string>(
          ns,
          () => ns.read(resolvedFileName),
          (c) => c === script,
          () =>
            `Temporary script ${resolvedFileName} is not available, despite having written it. (Did a competing process delete or overwrite it?)`,
          maxRetries,
          retryDelayMs,
          undefined,
          verbose,
          verbose,
          silent,
        );
      }
      return fnRun(resolvedFileName, { temporary: true }, ...args);
    },
    (pid) => pid !== 0,
    async () => {
      if (silent) {
        return "(silent = true)";
      }
      let reason = " (likely due to insufficient RAM)";
      try {
        const reqRam = await getNsDataThroughFile_Custom<number>(
          ns,
          fnRun,
          "ns.getScriptRam(ns.args[0])",
          null,
          [resolvedFileName],
          false,
          1,
          0,
          true,
        );
        const homeMaxRam = await getNsDataThroughFile_Custom<number>(
          ns,
          fnRun,
          "ns.getServerMaxRam(ns.args[0])",
          null,
          ["home"],
          false,
          1,
          0,
          true,
        );
        const homeUsedRam = await getNsDataThroughFile_Custom<number>(
          ns,
          fnRun,
          "ns.getServerUsedRam(ns.args[0])",
          null,
          ["home"],
          false,
          1,
          0,
          true,
        );
        if (reqRam > homeMaxRam) {
          reason = ` as it requires ${formatRam(reqRam)} RAM, but home only has ${formatRam(homeMaxRam)}`;
        } else if (reqRam > homeMaxRam - homeUsedRam) {
          reason = ` as it requires ${formatRam(reqRam)} RAM, but home only has ${formatRam(
            homeMaxRam - homeUsedRam,
          )} of ${formatRam(homeMaxRam)} free.`;
        } else {
          reason =
            `, but the reason is unclear. (Perhaps a syntax error?) This script requires ${formatRam(
              reqRam,
            )} RAM, and ` +
            `home has ${formatRam(homeMaxRam - homeUsedRam)} of ${formatRam(
              homeMaxRam,
            )} free, which appears to be sufficient. ` +
            `If you wish to troubleshoot, you can try manually running the script with the arguments listed below:`;
        }
      } catch {
        /* Stick with the generic error message */
      }
      return (
        `The temp script was not run${reason}.` +
        `\n  Script:  ${resolvedFileName}\n  Args:    ${JSON.stringify(args)}\n  Command: ${command}` +
        `\nThe script that ran this will likely recover and try again later.`
      );
    },
    maxRetries,
    retryDelayMs,
    undefined,
    verbose,
    verbose,
    silent,
  );
}

/**
 * Wait for a process id to complete running
 */
export async function waitForProcessToComplete(ns: NS, pid: number, verbose = false): Promise<void> {
  checkNsInstance(ns, '"waitForProcessToComplete"');
  if (!verbose) {
    disableLogs(ns, ["isRunning"]);
  }
  await waitForProcessToComplete_Custom(ns, ns.isRunning, pid, verbose);
}

/**
 * An advanced version of waitForProcessToComplete that lets you pass your own "isAlive" test to reduce RAM requirements
 */
export async function waitForProcessToComplete_Custom(
  ns: NS,
  fnIsAlive: FnIsAlive,
  pid: number,
  verbose = false,
): Promise<void> {
  checkNsInstance(ns, '"waitForProcessToComplete_Custom"');
  if (!verbose) {
    disableLogs(ns, ["sleep"]);
  }
  const start = Date.now();
  let sleepMs = 1;
  let done = false;
  for (let retries = 0; retries < 1000; retries++) {
    if (!(await fnIsAlive(pid))) {
      done = true;
      break;
    }
    if (verbose && retries % 100 === 0) {
      ns.print(`Waiting for pid ${pid} to complete... (${formatDuration(Date.now() - start)})`);
    }
    await ns.sleep(sleepMs);
    sleepMs = Math.min(sleepMs * 2, 200);
  }
  if (!done) {
    const errorMessage = `run-command pid ${pid} is running much longer than expected. Max retries exceeded.`;
    ns.print(errorMessage);
    throw new Error(errorMessage);
  }
}

/** If the argument is an Error instance, returns it as is, otherwise, returns a new Error instance. */
function asError(error: unknown): Error {
  return error instanceof Error
    ? error
    : new Error(typeof error === "string" ? error : JSON.stringify(error, jsonReplacer));
}

/** Helper to retry something that failed temporarily (can happen when e.g. we temporarily don't have enough RAM to run) */
export async function autoRetry<T>(
  ns: NS,
  fnFunctionThatMayFail: () => T | Promise<T>,
  fnSuccessCondition: (result: T) => boolean | Promise<boolean>,
  errorContext: string | ((result: T) => string | Promise<string>) | null = "Success condition not met",
  maxRetries: number | null = 5,
  initialRetryDelayMs: number | null = 50,
  backoffRate: number | null = 3,
  verbose: boolean | null = false,
  tprintFatalErrors: boolean | null = true,
  silent: boolean | null = false,
): Promise<T> {
  const resolvedErrorContext = errorContext ?? "Success condition not met";
  const resolvedMaxRetries = maxRetries ?? 5;
  let retryDelayMs = initialRetryDelayMs ?? 50;
  const resolvedBackoffRate = backoffRate ?? 3;
  const resolvedVerbose = verbose ?? false;
  const resolvedTprintFatalErrors = tprintFatalErrors ?? true;
  const resolvedSilent = silent ?? false;

  checkNsInstance(ns, '"autoRetry"');
  let attempts = 0;
  while (attempts++ <= resolvedMaxRetries) {
    if (attempts > 1) {
      await ns.sleep(retryDelayMs);
      retryDelayMs *= resolvedBackoffRate;
    }
    try {
      const result = await fnFunctionThatMayFail();
      const successConditionMet = await fnSuccessCondition(result);
      if (!successConditionMet) {
        if (attempts < resolvedMaxRetries) {
          if (!resolvedSilent) {
            log(
              ns,
              `INFO: Attempt ${attempts} of ${resolvedMaxRetries} failed. Trying again in ${retryDelayMs}ms...`,
              false,
              !resolvedVerbose ? undefined : "info",
            );
          }
          continue;
        }
        const errorMessage =
          typeof resolvedErrorContext === "string" ? resolvedErrorContext : await resolvedErrorContext(result);
        throw asError(errorMessage);
      }
      return result;
    } catch (error) {
      const fatal = attempts >= resolvedMaxRetries;
      if (!resolvedSilent) {
        log(
          ns,
          `${fatal ? "FAIL" : "INFO"}: Attempt ${attempts} of ${resolvedMaxRetries} raised an error` +
            (fatal ? `: ${getErrorInfo(error)}` : `. Trying again in ${retryDelayMs}ms...`),
          resolvedTprintFatalErrors && fatal,
          !resolvedVerbose ? undefined : fatal ? "error" : "info",
        );
      }
      if (fatal) {
        throw asError(error);
      }
    }
  }
  throw new Error("Unexpected return from autoRetry");
}

export type ToastStyle = "" | "success" | "warning" | "error" | "info";

/** Helper for extracting the error message from an error thrown by the game. */
export function getErrorInfo(err: unknown): string {
  if (err === undefined || err === null) {
    return "(null error)";
  }
  if (typeof err === "string") {
    return err;
  }
  let strErr: string | null = null;
  if (err instanceof Error) {
    if (err.stack) {
      strErr =
        "  " +
        err.stack
          .split("\n")
          .filter((s) => !s.includes("bitburner-official"))
          .join("\n    ");
    }
    if (err.cause) {
      strErr = `${strErr ? `${strErr}\n` : ""}${getErrorInfo(err.cause)}`;
    }
  }
  const errObj = err as Record<string, unknown>;
  const defaultToString = typeof errObj.toString === "function" ? String(errObj.toString()) : null;
  if (defaultToString && defaultToString !== "[object Object]") {
    if (!strErr) {
      strErr = defaultToString;
    } else if (!(err instanceof Error) || !err.stack || !err.stack.includes(defaultToString)) {
      strErr = `${defaultToString}\n  ${strErr}`;
    }
  }
  if (strErr) {
    return strErr.trimEnd();
  }
  let typeName: string = typeof err;
  if (typeName === "object") {
    const ctorName = (err as { constructor?: { name?: string } }).constructor?.name ?? "Object";
    typeName = `${typeName} (${ctorName})`;
  }
  return `non-Error type thrown: ${typeName} { ${Object.keys(errObj)
    .map((key) => `${key}: ${String(errObj[key])}`)
    .join(", ")} }`;
}

/** Helper to log a message, and optionally also tprint it and toast it */
export function log(
  ns: NS,
  message = "",
  alsoPrintToTerminal = false,
  toastStyle: ToastStyle = "",
  maxToastLength = Number.MAX_SAFE_INTEGER,
): string {
  checkNsInstance(ns, '"log"');
  ns.print(message);
  if (toastStyle) {
    ns.toast(message.length <= maxToastLength ? message : `${message.substring(0, maxToastLength - 3)}...`, toastStyle);
  }
  if (alsoPrintToTerminal) {
    ns.tprint(message);
  }
  return message;
}

/** Helper to get a list of all hostnames on the network */
export function scanAllServers(ns: NS): string[] {
  checkNsInstance(ns, '"scanAllServers"');
  const discoveredHosts: string[] = [];
  const hostsToScan = ["home"];
  let infiniteLoopProtection = 9999;
  while (hostsToScan.length > 0 && infiniteLoopProtection-- > 0) {
    const hostName = hostsToScan.pop()!;
    discoveredHosts.push(hostName);
    for (const connectedHost of ns.scan(hostName)) {
      if (!discoveredHosts.includes(connectedHost) && !hostsToScan.includes(connectedHost)) {
        hostsToScan.push(connectedHost);
      }
    }
  }
  return discoveredHosts;
}

/** Get a dictionary of active source files, taking into account the current active bitNode as well (optionally disabled). */
export async function getActiveSourceFiles(
  ns: NS,
  includeLevelsFromCurrentBitnode = true,
  silent = true,
): Promise<{ [k: number]: number }> {
  return await getActiveSourceFiles_Custom(ns, getNsDataThroughFile, includeLevelsFromCurrentBitnode, silent);
}

/** getActiveSourceFiles Helper that allows the user to pass in their chosen implementation of getNsDataThroughFile to minimize RAM usage */
export async function getActiveSourceFiles_Custom(
  ns: NS,
  fnGetNsDataThroughFile: FnGetNsDataThroughFile,
  includeLevelsFromCurrentBitnode = true,
  silent = true,
): Promise<{ [k: number]: number }> {
  checkNsInstance(ns, '"getActiveSourceFiles"');
  let dictSourceFiles: { [bitNodeN: number]: number } | null = null;
  try {
    dictSourceFiles = await fnGetNsDataThroughFile<{ [bitNodeN: number]: number }>(
      ns,
      `Object.fromEntries(ns.singularity.getOwnedSourceFiles().map(sf => [sf.n, sf.lvl]))`,
      "/Temp/getOwnedSourceFiles-asDict.txt",
      undefined,
      null,
      null,
      null,
      silent,
    );
  } catch {
    /* Default to empty dictionary on failure */
  }
  dictSourceFiles ??= {};

  let resetInfo: Partial<ResetInfo> | null = null;
  try {
    resetInfo = await fnGetNsDataThroughFile<ResetInfo>(
      ns,
      "ns.getResetInfo()",
      null,
      undefined,
      null,
      null,
      null,
      silent,
    );
  } catch {
    /* Fallback on low RAM */
  }
  resetInfo ??= { currentNode: 0 };

  if (includeLevelsFromCurrentBitnode && resetInfo.currentNode && resetInfo.currentNode !== 0) {
    const effectiveSfLevel = [4, 8].includes(resetInfo.currentNode) ? 3 : 1;
    dictSourceFiles[resetInfo.currentNode] = Math.max(effectiveSfLevel, dictSourceFiles[resetInfo.currentNode] || 0);
  }

  if ((resetInfo?.bitNodeOptions?.sourceFileOverrides?.size ?? 0) > 0) {
    resetInfo.bitNodeOptions!.sourceFileOverrides.forEach((sfLevel, bn) => {
      dictSourceFiles![bn] = sfLevel;
    });
    Object.keys(dictSourceFiles)
      .map(Number)
      .filter((bn) => dictSourceFiles![bn] === 0)
      .forEach((bn) => delete dictSourceFiles![bn]);
  }

  return dictSourceFiles;
}

/** Return bitNode multipliers, or a best guess based on hard-coded values if they cannot currently be retrieved (no SF5, or insufficient RAM) */
export async function tryGetBitNodeMultipliers(ns: NS): Promise<BitNodeMultipliers> {
  return await tryGetBitNodeMultipliers_Custom(ns, getNsDataThroughFile);
}

type LegacyBitNodeMultipliers = BitNodeMultipliers & {
  RepToDonateToFaction?: number;
  PurchasedServerCost?: number;
  PurchasedServerSoftcap?: number;
  PurchasedServerLimit?: number;
  PurchasedServerMaxRam?: number;
};

/** tryGetBitNodeMultipliers Helper that allows the user to pass in their chosen implementation of getNsDataThroughFile to minimize RAM usage */
export async function tryGetBitNodeMultipliers_Custom(
  ns: NS,
  fnGetNsDataThroughFile: FnGetNsDataThroughFile,
): Promise<BitNodeMultipliers> {
  checkNsInstance(ns, '"tryGetBitNodeMultipliers"');
  let canGetBitNodeMultipliers = false;
  try {
    canGetBitNodeMultipliers = 5 in (await getActiveSourceFiles_Custom(ns, fnGetNsDataThroughFile, true, true));
  } catch {
    /* Ignore */
  }
  if (canGetBitNodeMultipliers) {
    try {
      const mults = await fnGetNsDataThroughFile<LegacyBitNodeMultipliers>(
        ns,
        "ns.getBitNodeMultipliers()",
        "/Temp/bitNode-multipliers.txt",
        undefined,
        null,
        null,
        null,
        true,
      );
      mults.FavorToDonateToFaction ??= mults.RepToDonateToFaction ?? 1;
      mults.CloudServerCost ??= mults.PurchasedServerCost ?? 1;
      mults.CloudServerSoftcap ??= mults.PurchasedServerSoftcap ?? 1;
      mults.CloudServerLimit ??= mults.PurchasedServerLimit ?? 1;
      mults.CloudServerMaxRam ??= mults.PurchasedServerMaxRam ?? 1;
      return mults;
    } catch {
      /* Fallback to hardcoded */
    }
  }
  return await getHardCodedBitNodeMultipliers(ns, fnGetNsDataThroughFile);
}

/** Cheeky hard-coded values so that we can provide bitNode multipliers even without SF-5 or sufficient RAM to request them. */
export async function getHardCodedBitNodeMultipliers(
  ns: NS,
  fnGetNsDataThroughFile: FnGetNsDataThroughFile,
  bnOverride: number | null = null,
): Promise<BitNodeMultipliers> {
  let bn = bnOverride ?? 1;
  if (!bnOverride) {
    try {
      bn = (await fnGetNsDataThroughFile<ResetInfo>(ns, "ns.getResetInfo()", "/Temp/reset-info.txt")).currentNode;
    } catch {
      /* Fault-tolerant fallback */
    }
  }
  const rawMults: Record<keyof BitNodeMultipliers, number[]> = {
    AgilityLevelMultiplier: /*     */ [1, 1, 1, 1, 1, 1, 1, 1, 0.45, 0.4, 1, 1, 0.7, 0.5],
    AugmentationMoneyCost: /*      */ [1, 1, 3, 1, 2, 1, 3, 1, 1, 5, 2, 1, 1, 1.5],
    AugmentationRepCost: /*        */ [1, 1, 3, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1],
    BladeburnerRank: /*            */ [1, 1, 1, 1, 1, 1, 0.6, 0, 0.9, 0.8, 1, 1, 0.45, 0.6],
    BladeburnerSkillCost: /*       */ [1, 1, 1, 1, 1, 1, 2, 1, 1.2, 1, 1, 1, 2, 2],
    CharismaLevelMultiplier: /*    */ [1, 1, 1, 1, 1, 1, 1, 1, 0.45, 0.4, 1, 1, 1, 1],
    ClassGymExpGain: /*            */ [1, 1, 1, 0.5, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 1],
    CodingContractMoney: /*        */ [1, 1, 1, 1, 1, 1, 1, 0, 1, 0.5, 0.25, 1, 0.4, 1],
    CompanyWorkExpGain: /*         */ [1, 1, 1, 0.5, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 1],
    CompanyWorkMoney: /*           */ [1, 1, 0.25, 0.1, 1, 0.5, 0.5, 0, 1, 0.5, 0.5, 1, 0.4, 1],
    CompanyWorkRepGain: /*         */ [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.2],
    CorporationDivisions: /*       */ [1, 0.9, 1, 1, 0.75, 0.8, 0.8, 0, 0.8, 0.9, 0.9, 0.5, 0.4, 0.8],
    CorporationSoftcap: /*         */ [1, 0.9, 1, 1, 1, 0.9, 0.9, 0, 0.75, 0.9, 0.9, 0.8, 0.4, 0.9],
    CorporationValuation: /*       */ [1, 1, 1, 1, 0.75, 0.2, 0.2, 0, 0.5, 0.5, 0.1, 1, 0.001, 0.4],
    CrimeExpGain: /*               */ [1, 1, 1, 0.5, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 1],
    CrimeMoney: /*                 */ [1, 3, 0.25, 0.2, 0.5, 0.75, 0.75, 0, 0.5, 0.5, 3, 1, 0.4, 0.75],
    CrimeSuccessRate: /*           */ [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.4],
    DaedalusAugsRequirement: /*    */ [30, 30, 30, 30, 30, 35, 35, 30, 30, 30, 30, 31, 30, 30],
    DefenseLevelMultiplier: /*     */ [1, 1, 1, 1, 1, 1, 1, 1, 0.45, 0.4, 1, 1, 0.7, 1],
    DexterityLevelMultiplier: /*   */ [1, 1, 1, 1, 1, 1, 1, 1, 0.45, 0.4, 1, 1, 0.7, 0.5],
    FactionPassiveRepGain: /*      */ [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    FactionWorkExpGain: /*         */ [1, 1, 1, 0.5, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 1],
    FactionWorkRepGain: /*         */ [1, 0.5, 1, 0.75, 1, 1, 1, 1, 1, 1, 1, 1, 0.6, 0.2],
    FourSigmaMarketDataApiCost: /* */ [1, 1, 1, 1, 1, 1, 2, 1, 4, 1, 4, 1, 10, 1],
    FourSigmaMarketDataCost: /*    */ [1, 1, 1, 1, 1, 1, 2, 1, 5, 1, 4, 1, 10, 1],
    GangSoftcap: /*                */ [1, 1, 0.9, 1, 1, 0.7, 0.7, 0, 0.8, 0.9, 1, 0.8, 0.3, 0.7],
    GangUniqueAugs: /*             */ [1, 1, 0.5, 0.5, 0.5, 0.2, 0.2, 0, 0.25, 0.25, 0.75, 1, 0.1, 0.4],
    GoPower: /*                    */ [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4],
    HackExpGain: /*                */ [1, 1, 1, 0.4, 0.5, 0.25, 0.25, 1, 0.05, 1, 0.5, 1, 0.1, 1],
    HackingLevelMultiplier: /*     */ [1, 0.8, 0.8, 1, 1, 0.35, 0.35, 1, 0.5, 0.35, 0.6, 1, 0.25, 0.4],
    HackingSpeedMultiplier: /*     */ [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.3],
    HacknetNodeMoney: /*           */ [1, 1, 0.25, 0.05, 0.2, 0.2, 0.2, 0, 1, 0.5, 0.1, 1, 0.4, 0.25],
    HomeComputerRamCost: /*        */ [1, 1, 1.5, 1, 1, 1, 1, 1, 5, 1.5, 1, 1, 1, 1],
    InfiltrationMoney: /*          */ [1, 3, 1, 1, 1.5, 0.75, 0.75, 0, 1, 0.5, 2.5, 1, 1, 0.75],
    InfiltrationRep: /*            */ [1, 1, 1, 1, 1.5, 1, 1, 1, 1, 1, 2.5, 1, 1, 1],
    ManualHackMoney: /*            */ [1, 1, 1, 1, 1, 1, 1, 0, 1, 0.5, 1, 1, 1, 1],
    CloudServerCost: /*            */ [1, 1, 2, 1, 1, 1, 1, 1, 1, 5, 1, 1, 1, 1],
    CloudServerSoftcap: /*         */ [1, 1.3, 1.3, 1.2, 1.2, 2, 2, 4, 1, 1.1, 2, 1, 1.6, 1],
    CloudServerLimit: /*           */ [1, 1, 1, 1, 1, 1, 1, 1, 0, 0.6, 1, 1, 1, 1],
    CloudServerMaxRam: /*          */ [1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 1, 1, 1, 1],
    FavorToDonateToFaction: /*     */ [1, 1, 0.5, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
    ScriptHackMoney: /*            */ [1, 1, 0.2, 0.2, 0.15, 0.75, 0.5, 0.3, 0.1, 0.5, 1, 1, 0.2, 0.3],
    ScriptHackMoneyGain: /*        */ [1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
    ServerGrowthRate: /*           */ [1, 0.8, 0.2, 1, 1, 1, 1, 1, 1, 1, 0.2, 1, 1, 1],
    ServerMaxMoney: /*             */ [1, 0.08, 0.04, 0.1125, 1, 0.2, 0.2, 1, 0.01, 1, 0.01, 1, 0.3375, 0.7],
    ServerStartingMoney: /*        */ [1, 0.4, 0.2, 0.75, 0.5, 0.5, 0.5, 1, 0.1, 1, 0.1, 1, 0.75, 0.5],
    ServerStartingSecurity: /*     */ [1, 1, 1, 1, 2, 1.5, 1.5, 1, 2.5, 1, 1, 1.5, 3, 1.5],
    ServerWeakenRate: /*           */ [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1],
    StrengthLevelMultiplier: /*    */ [1, 1, 1, 1, 1, 1, 1, 1, 0.45, 0.4, 1, 1, 0.7, 0.5],
    StaneksGiftPowerMultiplier: /* */ [1, 2, 0.75, 1.5, 1.3, 0.5, 0.9, 1, 0.5, 0.75, 1, 1, 2, 0.5],
    StaneksGiftExtraSize: /*       */ [0, -6, -2, 0, 0, 2, -1, -99, 2, -3, 0, 1, 1, -1],
    WorldDaemonDifficulty: /*      */ [1, 5, 2, 3, 1.5, 2, 2, 1, 2, 2, 1.5, 1, 3, 5],
  };
  return Object.fromEntries(
    Object.entries(rawMults).map(([mult, values]) => [mult, values[bn - 1] ?? 1]),
  ) as unknown as BitNodeMultipliers;
}

/** Returns the number of instances of the current script running on the specified host. */
export async function instanceCount(ns: NS, onHost = "home", warn = true, tailOtherInstances = true): Promise<number> {
  checkNsInstance(ns, '"alreadyRunning"');
  const scriptName = ns.getScriptName();
  let otherInstancePids: number[] = [];
  try {
    otherInstancePids = await getNsDataThroughFile<number[]>(
      ns,
      "ns.ps(ns.args[0]).filter(p => p.filename == ns.args[1]).map(p => p.pid)",
      "/Temp/ps-other-instances.txt",
      [onHost, scriptName],
    );
  } catch (err) {
    if (err instanceof Error && err.message?.includes("insufficient RAM")) {
      log(
        ns,
        `ERROR: Not enough free RAM on ${onHost} to run ${scriptName}.` +
          `\nBuy more RAM or kill some other scripts first.` +
          `\nYou can run the 'top' command from the terminal to see what scripts are using RAM.`,
        true,
        "error",
      );
      return 2;
    }
    throw err;
  }
  if (otherInstancePids.length >= 2) {
    if (warn) {
      log(
        ns,
        `WARNING: You cannot start multiple versions of this script (${scriptName}). Please shut down the other instance(s) first: ${otherInstancePids.join(
          ", ",
        )}` + (tailOtherInstances ? " (To help with this, a tail window for the other instance will be opened)" : ""),
        true,
        "warning",
      );
    }
    if (tailOtherInstances) {
      otherInstancePids.slice(0, otherInstancePids.length - 1).forEach((pid) => tail(ns, pid));
    }
  }
  return otherInstancePids.length;
}

/** Helper function to get all stock symbols, or null if you do not have TIX api access. */
export async function getStockSymbols(ns: NS): Promise<string[] | null> {
  return await getNsDataThroughFile<string[] | null>(
    ns,
    `(() => { try { return ns.stock.getSymbols(); } catch { return null; } })()`,
    "/Temp/stock-symbols.txt",
  );
}

/** Helper function to get the total value of stocks using as little RAM as possible. */
export async function getStocksValue(ns: NS): Promise<number> {
  const stockSymbols = await getStockSymbols(ns);
  if (stockSymbols === null) {
    return 0;
  }
  const stockGetAll = async <T>(fn: string): Promise<Record<string, T> | null> =>
    await getNsDataThroughFile<Record<string, T> | null>(
      ns,
      `(() => { try { return Object.fromEntries(ns.args.map(sym => [sym, ns.stock.${fn}(sym)])); } catch { return null; } })()`,
      `/Temp/stock-${fn}-all.txt`,
      stockSymbols,
    );
  const askPrices = await stockGetAll<number>("getAskPrice");
  if (askPrices === null) {
    return 0;
  }
  const bidPrices = await stockGetAll<number>("getBidPrice");
  const positions = await stockGetAll<[number, number, number, number]>("getPosition");
  if (bidPrices === null || positions === null) {
    return 0;
  }

  return stockSymbols
    .map((sym) => ({ sym, pos: positions[sym], ask: askPrices[sym], bid: bidPrices[sym] }))
    .reduce(
      (total, stk) =>
        total +
        stk.pos[0] * stk.bid +
        stk.pos[2] * (stk.pos[3] * 2 - stk.ask) -
        100000 * (Math.sign(stk.pos[0]) + Math.sign(stk.pos[2])),
      0,
    );
}

/** Returns a helpful error message if we forgot to pass the ns instance to a function */
export function checkNsInstance(ns: NS, fnName = "this function"): NS {
  if (ns === undefined || typeof ns.print !== "function") {
    throw new Error(`The first argument to function ${fnName} should be a 'ns' instance.`);
  }
  return ns;
}

export type ArgSchemaEntry = [string, string | number | boolean | string[]];

/**
 * A helper to parse the command line arguments with a bunch of extra features, such as
 * - Loading a persistent defaults override from a local config file named after the script.
 * - Rendering "--help" output without all scripts having to explicitly specify it
 */
export function getConfiguration(ns: NS, argsSchema: ArgSchemaEntry[]): { [key: string]: ScriptArg | string[] } | null {
  checkNsInstance(ns, '"getConfig"');
  const scriptName = ns.getScriptName();
  const confName = `${scriptName}.config.txt`;
  const overrides = ns.read(confName);
  const overriddenSchema: ArgSchemaEntry[] = overrides ? [...argsSchema] : argsSchema;
  const dictArgsSchema = Object.fromEntries(argsSchema);

  if (overrides) {
    try {
      let parsedOverrides = JSON.parse(overrides, jsonReviver) as
        | Record<string, string | number | boolean | string[]>
        | ArgSchemaEntry[];
      if (Array.isArray(parsedOverrides)) {
        parsedOverrides = Object.fromEntries(parsedOverrides);
      }
      log(
        ns,
        `INFO: Applying ${Object.keys(parsedOverrides).length} overriding default arguments from "${confName}"...`,
      );
      for (const key of Object.keys(parsedOverrides)) {
        const override = parsedOverrides[key];
        const matchIndex = overriddenSchema.findIndex((o) => o[0] === key);
        const match = matchIndex === -1 ? null : overriddenSchema[matchIndex];
        if (!match) {
          throw new Error(
            `Unrecognized key "${key}" does not match any of this script's options: ${JSON.stringify(
              argsSchema.map((a) => a[0]),
            )}`,
          );
        }
        const strDefaultValue = match[1] === undefined ? "undefined" : JSON.stringify(match[1], jsonReplacer);
        const strFinalValue = override === undefined ? "undefined" : JSON.stringify(override, jsonReplacer);
        if (override === undefined) {
          throw new Error(
            `The key "${key}" appeared in the config with no value. Some value must be provided. Try null?`,
          );
        } else if (strDefaultValue !== strFinalValue) {
          log(ns, `INFO: Overriding "${key}" value: ${strDefaultValue}  ->  ${strFinalValue}`);
          overriddenSchema[matchIndex] = [match[0], override];
        }
      }
    } catch (err) {
      log(
        ns,
        `ERROR: There's something wrong with your config file "${confName}", it cannot be loaded.` +
          `\nThe error encountered was: ${getErrorInfo(err)}` +
          `\nYour config file should either be a dictionary e.g.: { "string-opt": "value", "num-opt": 123, "array-opt": ["one", "two"] }` +
          `\nor an array of dict entries (2-element arrays) e.g.: [ ["string-opt", "value"], ["num-opt", 123], ["array-opt", ["one", "two"]] ]` +
          `\n"${confName}" contains:\n${overrides}`,
        true,
        "error",
        80,
      );
      return null;
    }
  }

  try {
    const finalOptions = ns.flags(overriddenSchema);
    log(
      ns,
      `INFO: Running ${scriptName} with the following settings:` +
        Object.keys(finalOptions)
          .filter((a) => a !== "_")
          .map((key) => {
            const defaultValue = dictArgsSchema[key];
            const finalValue = finalOptions[key];
            const strDefaultValue =
              defaultValue === undefined ? "undefined" : JSON.stringify(defaultValue, jsonReplacer);
            const strFinalValue = finalValue === undefined ? "undefined" : JSON.stringify(finalValue, jsonReplacer);
            if (typeof finalValue !== typeof defaultValue && defaultValue !== null) {
              log(
                ns,
                `WARNING: A configuration value provided (${key}=${strFinalValue} - type="${typeof finalValue}") ` +
                  `does not match the expected type "${typeof defaultValue}" based on the default value ` +
                  `(${key}=${strDefaultValue}). The script may behave unpredictably.`,
                true,
                "warning",
              );
            }
            if (finalValue !== defaultValue && typeof finalValue === "number" && Number.isNaN(finalValue)) {
              log(
                ns,
                `WARNING: A numeric configuration value (--${key}) got a value of "NaN" (Not a Number), ` +
                  `which likely indicates it was set to a string value that could not be parsed. ` +
                  `The script may behave unpredictably. Please double-check the script arguments for mistakes or typos.`,
              );
            }
            return (
              `\n  ${key.length === 1 ? "-" : "--"}${key} = ${strFinalValue}` +
              (strDefaultValue === strFinalValue ? "" : ` (changed from default value of ${strDefaultValue})`)
            );
          })
          .join("") +
        `\nrun ${scriptName} --help  to get more information about these options.`,
    );
    return finalOptions;
  } catch (err) {
    const error = ns.args.includes("help") || ns.args.includes("--help") ? null : getErrorInfo(err);
    const source = ns.read(scriptName).split("\n");
    let argsRow = 1 + source.findIndex((row) => row.includes("argsSchema ="));
    const optionDescriptions: Record<string, string> = {};
    while (argsRow > 0 && argsRow < source.length) {
      const nextArgRow = source[argsRow++].trim();
      if (nextArgRow.length === 0) {
        continue;
      }
      if (nextArgRow[0] === "]" || nextArgRow.includes(";")) {
        break;
      }
      const commentSplit = nextArgRow.split("//").map((e) => e.trim());
      if (commentSplit.length !== 2) {
        continue;
      }
      const optionSplit = commentSplit[0].split("'");
      if (optionSplit.length < 2) {
        continue;
      }
      optionDescriptions[optionSplit[1]] = commentSplit[1];
    }
    log(
      ns,
      (error ? `ERROR: There was an error parsing the script arguments provided: ${error}\n` : "INFO: ") +
        `${scriptName} possible arguments:` +
        argsSchema
          .map(
            (a) =>
              `\n  ${a[0].length === 1 ? " -" : "--"}${a[0].padEnd(30)} ` +
              `Default: ${(a[1] === null ? "null" : JSON.stringify(a[1]) ?? "undefined").padEnd(10)}` +
              (a[0] in optionDescriptions ? ` // ${optionDescriptions[a[0]]}` : ""),
          )
          .join("") +
        "\n" +
        `\nTip: All argument names, and some values support auto-complete. Hit the <tab> key to autocomplete or see possible options.` +
        `\nTip: Array arguments are populated by specifying the argument multiple times, e.g.:` +
        `\n       run ${scriptName} --arrayArg first --arrayArg second --arrayArg third  to run the script with arrayArg=[first, second, third]` +
        (!overrides
          ? `\nTip: You can override the default values by creating a config file named "${confName}" containing e.g.: { "arg-name": "preferredValue" }`
          : overrides && !error
          ? `\nNote: The default values are being modified by overrides in your local "${confName}":\n${overrides}`
          : `\nThis error may have been caused by your local overriding "${confName}" (especially if you changed the types of any options):\n${overrides}`),
      true,
    );
    return null;
  }
}

/** In order to pass in args to pass along to the startup/completion script, they may have to be quoted, when given as
 * parameters to this script, but those quotes will have to be stripped when passing these along to a subsequent script as raw strings. */
export function unEscapeArrayArgs(args: string[]): string[] {
  if (args.length === 1 && args[0].startsWith("[")) {
    return JSON.parse(args[0]) as string[];
  }
  const escapeChars = ['"', "'", "`"];
  return args.map((arg) => (escapeChars.some((c) => arg.startsWith(c) && arg.endsWith(c)) ? arg.slice(1, -1) : arg));
}

/**
 * Custom tail function which also applies default resizes and tail window placement.
 */
export function tail(ns: NS, processId: number | undefined = undefined): void {
  checkNsInstance(ns, '"tail"');
  const resolvedPid = processId ?? ns.pid;
  ns.ui.openTail(resolvedPid);
  const tailFile = "/Temp/helpers-tailed-pids.txt";
  const fileContents = ns.read(tailFile);
  const tailedPids: number[] = fileContents.length > 1 ? (JSON.parse(fileContents) as number[]) : [];
  if (tailedPids.includes(resolvedPid)) {
    return;
  }

  const [width, height] = ns.ui.windowSize();
  ns.ui.resizeTail(width * 0.6, height * 0.25, resolvedPid);
  const offsetPct = (((tailedPids.length % 30.0) / 30.0 + tailedPids.length) % 6.0) / 6.0;
  ns.print(width, " ", height, " ", resolvedPid, " ", offsetPct, " ", tailedPids);
  ns.ui.moveTail(offsetPct * (width * 0.25 - 300) + 250, offsetPct * (height * 0.75 - 100) + 50, resolvedPid);
  tailedPids.push(resolvedPid);
  ns.write(tailFile, JSON.stringify(tailedPids), "w");
}

function isV3(ns: NS): boolean {
  return ns.ui.getGameInfo().versionNumber >= 44;
}

export function formatTime(ns: NS, milliseconds: number, milliPrecision?: boolean): string {
  if (isV3(ns)) {
    // return ns.ui.time(milliseconds, milliPrecision);
  }
  return ns.format.time(milliseconds, milliPrecision);
}
