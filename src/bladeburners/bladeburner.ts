import { killDuplicates } from "@/utils/killDuplicates";
import { AutocompleteData, BladeburnerCurAction, NS, Player, ResetInfo, ScriptArg } from "@ns";
import {
  ArgSchemaEntry,
  ToastStyle,
  disableLogs,
  formatDuration,
  formatNumberShort,
  getActiveSourceFiles,
  getConfiguration,
  getFilePath,
  getNsDataThroughFile,
  instanceCount,
  log,
} from "../helpers";

type BladeburnerActionType = "General" | "Contracts" | "Operations" | "Black Operations";

const cityNames = ["Sector-12", "Aevum", "Volhaven", "Chongqing", "New Tokyo", "Ishima"] as const;
const antiChaosOperation = "Stealth Retirement Operation"; // Note: Faster and more effective than Diplomacy at reducing city chaos
const simulacrumAugName = "The Blade's Simulacrum"; // This augmentation lets you do bladeburner actions while busy

// In general, we will buy the skill upgrade with the next highest cost, but to tweak the priority of various skills,
// we use the following configuration to change their relative cost. Higher number means lower priority
const costAdjustments: Record<string, number> = {
  Overclock: 0.8, // Speed up contracts/operations. More important now that sleeves remove the operation count bottleneck
  Reaper: 1.2, // Combat boost. Early effect is paltry (because stats are so low), will get plenty of points late game
  "Evasive Systems": 1.2, // Dex/Agi boost. Mildly deprioritized for same reasoning as above.
  Cloak: 1.5, // Cheap, and stealth ends up with plenty of boost, so we don't need to invest in Cloak as much.
  Hyperdrive: 2, // Improves stats gained, but not Rank gained. Less useful if training outside of BB
  Tracer: 2, // Only boosts Contract success chance, which are relatively easy to begin with.
  "Cyber's Edge": 5, // Boosts stamina, but contract counts are much more limiting than stamina, so isn't really needed
  "Hands of Midas": 10, // Improves money gain. It is assumed that Bladeburner will *not* be a main source of income
};

// Some bladeburner info gathered at startup and cached
let skillNames: string[] = [];
let generalActionNames: string[] = [];
let contractNames: string[] = [];
let operationNames: string[] = [];
let remainingBlackOpsNames: string[] = [];
let blackOpsRanks: Record<string, number> = {};

let inFaction = false;
let haveSimulacrum = false;
let lastBlackOpComplete = false;
let lowStaminaTriggered = false;
let timesTrained = 0;
let currentTaskEndTime = 0;
let maxRankNeeded = 0;
let lastAssignedTask: string | null = null;
let ownedSourceFiles: { [k: number]: number } = {};
let player: Player | undefined;
let resetInfo: ResetInfo | undefined;
let options: { [key: string]: ScriptArg | string[] } | null = null;

const argsSchema: ArgSchemaEntry[] = [
  ["success-threshold", 0.99], // Attempt the best action whose minimum chance of success exceeds this threshold
  ["chaos-recovery-threshold", 50], // Prefer to do "Stealth Retirement" operations to reduce chaos when it reaches this number
  ["max-chaos", 100], // If chaos exceeds this amount in every city, we will reluctantly resort to diplomacy to reduce it.
  ["toast-upgrades", false], // Set to true to toast each time a skill is upgraded
  ["toast-operations", false], // Set to true to toast each time we switch operations
  ["toast-relocations", false], // Set to true to toast each time we change cities
  ["low-stamina-pct", 0.5], // Switch to no-stamina actions when we drop below this stamina percent
  ["high-stamina-pct", 0.85], // Switch back to stamina-consuming actions when we rise above this stamina percent
  ["training-limit", 25], // Don't bother training more than this many times, since Training is slow and earns no rank
  ["update-interval", 2000], // How often to refresh bladeburner status
  ["ignore-busy-status", false], // If set to true, we will attempt to do bladeburner tasks even if we are currently busy and don't have The Blade's Simulacrum
  ["allow-raiding-highest-pop-city", false], // Set to true, we will allow Raid to be used even in our highest-population city (disabled by default)
  ["reserved-action-count", 200], // Some operation types are "reserved" for chaos reduction / population estimate increase. Start by reserving this many, reduced automatically as we approach maxRankNeeded
  ["disable-spending-hashes", false], // Set to true to not spawn spend-hacknet-hashes.js to spend hashes on bladeburner
];

export function autocomplete(data: AutocompleteData, _args: string[]): string[] {
  data.flags(argsSchema);
  return [];
}

export async function main(ns: NS): Promise<void> {
  killDuplicates(ns);

  const runOptions = getConfiguration(ns, argsSchema);
  if (!runOptions || (await instanceCount(ns)) > 1) {
    return;
  } // Prevent multiple instances of this script from being started, even with different args.
  options = runOptions; // We don't set the global "options" until we're sure this is the only running instance
  disableLogs(ns, ["sleep"]);

  player = await getNsDataThroughFile<Player>(ns, "ns.getPlayer()");
  resetInfo = await getNsDataThroughFile<ResetInfo>(ns, "ns.getResetInfo()");

  // Ensure we have access to bladeburner (unlocked in BN6, BN7, or with SF7)
  ownedSourceFiles = await getActiveSourceFiles(ns);
  if (!ns.bladeburner.inBladeburner()) {
    log(ns, "ERROR: You have not yet unlocked the bladeburner", true, "error");
    return;
  }
  if (resetInfo.currentNode === 8) {
    log(ns, "ERROR: Bladeburner is completely disabled in Bitnode 8 :`(\nHappy stonking", true, "error");
    return;
  }

  // Ensure we've joined bladeburners before proceeding further
  await beingInBladeburner(ns);
  // Gather one-time info such as contract and operation names
  await gatherBladeburnerInfo(ns);

  // Start the main loop which monitors stats and changes activities as needed
  while (true) {
    try {
      await mainLoop(ns);
    } catch (err) {
      log(
        ns,
        `WARNING: bladeburner.js Caught (and suppressed) an unexpected error in the main loop:\n` +
          (typeof err === "string" ? err : err instanceof Error ? err.message : JSON.stringify(err)),
        false,
        "warning",
      );
    }
    const nextTaskComplete = currentTaskEndTime - Date.now();
    const updateInterval = Number(options["update-interval"]);
    await ns.sleep(Math.min(updateInterval, nextTaskComplete > 0 ? nextTaskComplete : Number.MAX_VALUE));
  }
}

// Calculate how long we've been in the current bitnode
function getTimeInBitnode(): number {
  return Date.now() - (resetInfo?.lastNodeReset ?? Date.now());
}

// Ram dodging helper to execute a bladeburner function
const getBBInfo = async <T>(ns: NS, strFunction: string, ...args: ScriptArg[]): Promise<T> =>
  await getNsDataThroughFile<T>(ns, `ns.bladeburner.${strFunction}`, null, args);

// Ram-dodging helper to get information for each item in a list.
const getBBDict = async <T>(
  ns: NS,
  strFunction: string,
  elements: readonly string[],
  ...args: ScriptArg[]
): Promise<Record<string, T>> =>
  await getNsDataThroughFile<Record<string, T>>(
    ns,
    `Object.fromEntries(JSON.parse(ns.args[0]).map(e => [e, ns.bladeburner.${strFunction.replace("%", "e")}]))`,
    `/Temp/bladeburner-${strFunction.split("(")[0]}-all.txt`,
    [JSON.stringify(elements), ...args],
  );

// Helper for dual-parameter bladeburner functions e.g. getActionCountRemaining(actionType, action)
const getBBDictByActionType = async <T>(
  ns: NS,
  strFunction: string,
  actionType: BladeburnerActionType,
  elements: readonly string[],
): Promise<Record<string, T>> => await getBBDict<T>(ns, `${strFunction}(ns.args[1], %)`, elements, actionType);

/** Gather all one-time bladeburner info using ram-dodging scripts. */
async function gatherBladeburnerInfo(ns: NS): Promise<void> {
  skillNames = await getBBInfo<string[]>(ns, "getSkillNames()");
  generalActionNames = await getBBInfo<string[]>(ns, "getGeneralActionNames()");
  contractNames = (await getBBInfo<string[]>(ns, "getContractNames()")).reverse(); // Reversed to put in order of highest rep to lowest
  operationNames = (await getBBInfo<string[]>(ns, "getOperationNames()")).reverse(); // Reversed to put in order of highest rep to lowest

  // Blackops data is a bit special, each can be completed one time, they should be done in order
  const blackOpsNames = await getBBInfo<string[]>(ns, "getBlackOpNames()");
  blackOpsRanks = await getBBDict<number>(ns, "getBlackOpRank(%)", blackOpsNames);
  const blackOpsToBeDone = await getBBDictByActionType<number>(
    ns,
    "getActionCountRemaining",
    "Black Operations",
    blackOpsNames,
  );
  remainingBlackOpsNames = blackOpsNames
    .filter((n) => blackOpsToBeDone[n] === 1)
    .sort((b1, b2) => blackOpsRanks[b1] - blackOpsRanks[b2]);

  log(
    ns,
    `There are ${remainingBlackOpsNames.length} remaining BlackOps operations to complete in order:\n` +
      remainingBlackOpsNames.map((n) => `${n} (${blackOpsRanks[n]})`).join(", "),
  );
  maxRankNeeded =
    remainingBlackOpsNames.length > 0 ? blackOpsRanks[remainingBlackOpsNames[remainingBlackOpsNames.length - 1]] : 0;

  // Check if we have the aug that lets us do bladeburner while otherwise busy
  haveSimulacrum = !(4 in ownedSourceFiles)
    ? true // If player doesn't have SF4, we cannot check, so hope for the best.
    : await getNsDataThroughFile<boolean>(
        ns,
        `ns.singularity.getOwnedAugmentations().includes("${simulacrumAugName}")`,
        "/Temp/bladeburner-hasSimulacrum.txt",
      );

  // Initialize some flags that may change over time
  lastAssignedTask = null;
  lastBlackOpComplete = false; // Flag will track whether we've notified the user that the last black-op is ready
  lowStaminaTriggered = false; // Flag will track whether we've previously switched to stamina recovery to reduce noise
  timesTrained = 0; // Count of how many times we've trained (capped at --training-limit)
  currentTaskEndTime = 0; // When set to a date, we will not assign new tasks until that date.
  inFaction = player?.factions.includes("Bladeburners") ?? false; // Whether we've joined the Bladeburner faction yet
}

// Helpers to determine the dict keys with the lowest/highest value (returns an array [key, minValue] for destructuring)
const getMinKeyValue = (dict: Record<string, number>, filteredKeys?: readonly string[]): [string | null, number] =>
  (filteredKeys ?? Object.keys(dict)).reduce<[string | null, number]>(
    ([k, min], key) => (dict[key] < min ? [key, dict[key]] : [k, min]),
    [null, Number.MAX_VALUE],
  );

const getMaxKeyValue = (dict: Record<string, number>, filteredKeys?: readonly string[]): [string | null, number] =>
  (filteredKeys ?? Object.keys(dict)).reduce<[string | null, number]>(
    ([k, max], key) => (dict[key] > max ? [key, dict[key]] : [k, max]),
    [null, -Number.MAX_VALUE],
  );

/** The main loop that decides what we should be doing in bladeburner. */
async function mainLoop(ns: NS): Promise<void> {
  if (!options) {
    return;
  }

  const successThreshold = Number(options["success-threshold"]);
  const chaosRecoveryThreshold = Number(options["chaos-recovery-threshold"]);
  const maxChaosThreshold = Number(options["max-chaos"]);
  const lowStaminaPct = Number(options["low-stamina-pct"]);
  const highStaminaPct = Number(options["high-stamina-pct"]);
  const trainingLimit = Number(options["training-limit"]);
  const updateInterval = Number(options["update-interval"]);
  const allowRaidingHighestPopCity = Boolean(options["allow-raiding-highest-pop-city"]);
  const reservedActionCount = Number(options["reserved-action-count"]);
  const toastOperations = Boolean(options["toast-operations"]);

  // Get player's updated rank
  const rank = await getBBInfo<number>(ns, "getRank()");
  // Ensure we're in the bladeburner faction ASAP
  if (!inFaction) {
    await tryJoinFaction(ns, rank);
  }
  // Spend any un-spent skill points
  await spendSkillPoints(ns);
  // See if we are able to do bladeburner work
  if (!(await canDoBladeburnerWork(ns))) {
    return;
  }

  // NEXT STEP: Gather data needed to determine what and where to work
  // If any blackops have been completed, remove them from the list of remaining blackops
  const blackOpsToBeDone = await getBBDictByActionType<number>(
    ns,
    "getActionCountRemaining",
    "Black Operations",
    remainingBlackOpsNames,
  );
  remainingBlackOpsNames = remainingBlackOpsNames.filter((n) => blackOpsToBeDone[n] === 1);
  const nextBlackOp = remainingBlackOpsNames.length === 0 ? null : remainingBlackOpsNames[0];

  // If we have completed the last bladeburner operation notify the user that they can leave the BN
  if (nextBlackOp === null && !lastBlackOpComplete) {
    const msg =
      `Bladeburner has completed the last BlackOp! (At ${formatDuration(getTimeInBitnode())}). ` +
      `You can destroy the Bitnode on the Bladeburner > BlackOps tab.`;
    log(ns, `SUCCESS: ${msg}`, true, "success");
    ns.alert(msg);
    lastBlackOpComplete = true;
  }

  // Gather the count of available contracts / operations
  const contractCounts = await getBBDictByActionType<number>(ns, "getActionCountRemaining", "Contracts", contractNames);
  const operationCounts = await getBBDictByActionType<number>(
    ns,
    "getActionCountRemaining",
    "Operations",
    operationNames,
  );

  // Define a helper that gets the count for an action based only on the name (type is auto-determined)
  const getCount = (actionName: string): number =>
    contractNames.includes(actionName)
      ? contractCounts[actionName]
      : operationNames.includes(actionName)
      ? operationCounts[actionName]
      : generalActionNames.includes(actionName)
      ? Number.POSITIVE_INFINITY
      : remainingBlackOpsNames.includes(actionName)
      ? 1
      : 0;

  // Create some quick-reference collections of action names that are limited in count and/or reserved for special purpose
  const limitedActions = [...operationNames, ...contractNames];
  if (nextBlackOp) {
    limitedActions.unshift(nextBlackOp);
  }
  const populationActions = ["Undercover Operation", "Investigation", "Tracking"];
  const rankScale = maxRankNeeded > 0 ? Math.max(0, 1 - rank / (0.99 * maxRankNeeded)) : 0;
  const reservedActions = ["Raid", "Stealth Retirement Operation"].concat(
    populationActions.filter((a) => getCount(a) <= reservedActionCount * rankScale),
  );
  if (nextBlackOp && rank < blackOpsRanks[nextBlackOp]) {
    reservedActions.push(nextBlackOp);
  }
  const unreservedActions = limitedActions.filter((o) => !reservedActions.includes(o));

  // NEXT STEP: Determine which city to work in
  const populationByCity = await getBBDict<number>(ns, "getCityEstimatedPopulation(%)", cityNames);
  const communitiesByCity = await getBBDict<number>(ns, "getCityCommunities(%)", cityNames);
  const chaosByCity = await getBBDict<number>(ns, "getCityChaos(%)", cityNames);

  let goToCity: string | null = null;
  let population = 0;
  let travelReason = "";
  let goingRaiding = false;

  // SPECIAL CASE: GO TO LOWEST-POPULATION CITY
  if (getCount("Raid") > 0 && unreservedActions.every((c) => getCount(c) === 0)) {
    const raidableCities = cityNames.filter((c) => communitiesByCity[c] > 0);
    const [highestPopCity] = getMaxKeyValue(populationByCity, cityNames);
    goingRaiding = raidableCities.length > 0 && (raidableCities[0] !== highestPopCity || allowRaidingHighestPopCity);
    if (goingRaiding) {
      [goToCity, population] = getMinKeyValue(populationByCity, raidableCities);
      if (goToCity) {
        travelReason = `Lowest population (${formatNumberShort(population)}) city with communities (${
          communitiesByCity[goToCity]
        }) to use up ${getCount("Raid")} Raid operations`;
      }
    }
  }

  // SPECIAL CASE: GO TO HIGHEST-CHAOS CITY
  if (!goToCity && unreservedActions.every((c) => getCount(c) === 0)) {
    const [maxChaosCity, maxChaos] = getMaxKeyValue(chaosByCity, cityNames);
    if (maxChaosCity) {
      if (getCount("Stealth Retirement Operation") > 0 && maxChaos > chaosRecoveryThreshold) {
        goToCity = maxChaosCity;
        travelReason = `Highest-chaos (${maxChaos.toFixed(1)}) city to use up Stealth Retirement Operations`;
      } else if (maxChaos > maxChaosThreshold) {
        goToCity = maxChaosCity;
        travelReason = `Nothing better to do, and city chaos ${maxChaos.toFixed(
          1,
        )} is above --max-chaos threshold ${maxChaosThreshold} - should use Diplomacy`;
      }
    }
  }

  // GENERAL CASE: GO TO HIGHEST-POPULATION CITY
  if (!goToCity) {
    const acceptableCities = cityNames.filter((city) => chaosByCity[city] <= chaosRecoveryThreshold);
    [goToCity, population] = getMaxKeyValue(
      populationByCity,
      acceptableCities.length > 0 ? acceptableCities : cityNames,
    );
    if (goToCity) {
      travelReason =
        `Highest population (${formatNumberShort(population)}) city, with chaos ${chaosByCity[goToCity].toFixed(1)}` +
        (acceptableCities.length === 0 ? ` (all cities above chaos threshold of ${chaosRecoveryThreshold})` : "");
    }
  }

  let currentCity = await getBBInfo<string>(ns, "getCity()");
  if (
    goToCity &&
    currentCity !== goToCity &&
    Date.now() > currentTaskEndTime &&
    (await switchToCity(ns, goToCity, travelReason))
  ) {
    currentCity = goToCity;
  }

  // Gather the success chance of contracts (based on our current city)
  const contractChances = await getBBDictByActionType<[number, number]>(
    ns,
    "getActionEstimatedSuccessChance",
    "Contracts",
    contractNames,
  );
  const operationChances = await getBBDictByActionType<[number, number]>(
    ns,
    "getActionEstimatedSuccessChance",
    "Operations",
    operationNames,
  );
  const blackOpsChance: [number, number] =
    nextBlackOp === null || rank < blackOpsRanks[nextBlackOp]
      ? [0, 0]
      : (
          await getBBDictByActionType<[number, number]>(ns, "getActionEstimatedSuccessChance", "Black Operations", [
            nextBlackOp,
          ])
        )[nextBlackOp];

  // Define some helpers for determining min/max chance for each action
  const getChance = (actionName: string): [number, number] =>
    contractNames.includes(actionName)
      ? contractChances[actionName]
      : operationNames.includes(actionName)
      ? operationChances[actionName]
      : generalActionNames.includes(actionName)
      ? [1, 1]
      : nextBlackOp === actionName
      ? blackOpsChance
      : [0, 0];
  const minChance = (actionName: string): number => getChance(actionName)[0];
  const maxChance = (actionName: string): number => getChance(actionName)[1];

  // NEXT STEP: Pick the action we should be working on.
  let bestActionName: string | undefined;
  let reason = "";
  const actionSummaryString = (action: string): string =>
    `Success Chance: ${(100 * minChance(action)).toFixed(1)}%` +
    (maxChance(action) - minChance(action) < 0.001 ? "" : ` to ${(100 * maxChance(action)).toFixed(1)}%`) +
    `, Remaining: ${getCount(action)}`;

  // Trigger stamina recovery if we drop below our --low-stamina-pct configuration, and remain triggered until we've recovered to --high-stamina-pct
  const stamina = await getBBInfo<[number, number]>(ns, "getStamina()");
  const staminaPct = stamina[0] / stamina[1];
  lowStaminaTriggered = staminaPct < lowStaminaPct || (lowStaminaTriggered && staminaPct < highStaminaPct);

  if (lowStaminaTriggered) {
    bestActionName = chaosByCity[currentCity] > maxChaosThreshold ? "Diplomacy" : "Field Analysis";
    reason = `Stamina is low: ${(100 * staminaPct).toFixed(1)}% < ${(100 * lowStaminaPct).toFixed(1)}%`;
  } else if (
    chaosByCity[currentCity] > chaosRecoveryThreshold &&
    getCount(antiChaosOperation) > 0 &&
    minChance(antiChaosOperation) > 0.99
  ) {
    bestActionName = antiChaosOperation;
    reason = `Chaos is high: ${chaosByCity[currentCity].toFixed(
      2,
    )} > ${chaosRecoveryThreshold} (--chaos-recovery-threshold) ${actionSummaryString(bestActionName)}`;
  } else if (chaosByCity[currentCity] > maxChaosThreshold) {
    bestActionName =
      getCount(antiChaosOperation) > 0 && minChance(antiChaosOperation) > 0.8 ? antiChaosOperation : "Diplomacy";
    reason = `Out of ${antiChaosOperation}s, and chaos ${chaosByCity[currentCity].toFixed(
      2,
    )} is higher than --max-chaos ${maxChaosThreshold}`;
  } else if (goingRaiding && maxChance("Raid") > successThreshold) {
    bestActionName = "Raid";
    reason = `Only remaining Operations. ${actionSummaryString(bestActionName)}`;
  } else {
    let candidateActions = limitedActions;
    const populationUncertain = candidateActions.some(
      (a) => maxChance(a) > successThreshold && minChance(a) < successThreshold,
    );
    candidateActions = populationUncertain ? populationActions : unreservedActions;
    candidateActions = candidateActions.filter((a) => getCount(a) > 0);

    if (!populationUncertain) {
      bestActionName = candidateActions.find((a) => minChance(a) > successThreshold && getCount(a) >= 1);
    } else {
      bestActionName = candidateActions.find((a) => maxChance(a) > successThreshold && getCount(a) >= 1);
    }

    if (!bestActionName) {
      bestActionName = candidateActions.find(
        (a) => minChance(a) > 0.5 && maxChance(a) > successThreshold && getCount(a) >= 1,
      );
    }
    if (bestActionName) {
      reason = actionSummaryString(bestActionName);
    }

    if (!bestActionName) {
      if (populationUncertain) {
        bestActionName = "Field Analysis";
        reason = `High population uncertainty in ${currentCity}`;
      } else if (
        unreservedActions.every((a) => getCount(a) === 0) &&
        cityNames.every((c) => chaosByCity[c] < maxChaosThreshold)
      ) {
        bestActionName = "Incite Violence";
        const [maxChaosCity, maxChaos] = getMaxKeyValue(chaosByCity, cityNames);
        reason =
          `No work available, and max city chaos is ${maxChaos.toFixed(1)} in ${maxChaosCity ?? "unknown"}, ` +
          `which is less than --max-chaos threshold ${maxChaosThreshold}`;
      } else if (
        unreservedActions.some((a) => maxChance(a) < successThreshold) &&
        staminaPct > highStaminaPct &&
        timesTrained < trainingLimit
      ) {
        timesTrained += updateInterval / 30000;
        bestActionName = "Training";
        reason =
          `Nothing better to do, times trained (${timesTrained.toFixed(
            0,
          )}) < --training-limit (${trainingLimit}), and ` +
          `actions are below success threshold: ` +
          unreservedActions
            .filter((a) => maxChance(a) < successThreshold)
            .map((a) => `${a} (${(100 * maxChance(a)).toFixed(1)}%)`)
            .join(", ");
      } else {
        bestActionName = "Field Analysis";
        reason = "Nothing better to do";
      }
    }
  }

  // Detect our current action
  const currentAction = await getBBInfo<BladeburnerCurAction | null>(ns, "getCurrentAction()");
  // Special case: If the user has manually kicked off the last BlackOps, don't interrupt it, let it be our last task
  const lastBlackOpName =
    remainingBlackOpsNames.length > 0 ? remainingBlackOpsNames[remainingBlackOpsNames.length - 1] : null;
  if (lastBlackOpName && currentAction?.name === lastBlackOpName) {
    lastAssignedTask = currentAction.name;
  }

  // Warn the user if it looks like a task was interrupted by something else (user activity or bladeburner automation).
  if (lastAssignedTask && lastAssignedTask !== currentAction?.name && getCount(lastAssignedTask) > 0) {
    // Silence no-task period during switching.
    if (currentAction?.name) {
      log(
        ns,
        `WARNING: The last task this script assigned was "${lastAssignedTask}", but you're now doing "${
          currentAction?.name || "(nothing)"
        }". ` +
          `Have you been using Bladeburner Automation? If so, try typing "automate dis" in the Bladeburner Console.`,
        false,
        "warning",
      );
    }
  } else if (currentAction?.name) {
    const currentDuration = await getBBInfo<number>(
      ns,
      "getActionTime(ns.args[0], ns.args[1])",
      currentAction.type,
      currentAction.name,
    );
    if (!lastAssignedTask) {
      log(
        ns,
        `INFO: At startup, Bladeburner was already doing "${currentAction.name}", ` +
          (bestActionName !== currentAction.name
            ? `but we would prefer to do "${bestActionName}", so we will be switching.`
            : `which is what we were planning to do, so we will leave the current task alone.`),
      );
      lastAssignedTask = bestActionName;
    }
    if (currentDuration < currentTaskEndTime - Date.now()) {
      log(
        ns,
        `INFO: ${bestActionName === currentAction.name ? "Restarting" : "Cancelling"} action "${
          currentAction.name
        }" because its new duration ` +
          `is less than the time remaining (${formatDuration(currentDuration)} < ${formatDuration(
            currentTaskEndTime - Date.now(),
          )})`,
      );
    } else if (Date.now() < currentTaskEndTime || bestActionName === currentAction.name) {
      return;
    }
  }

  // Change actions if we're not currently doing the desired action
  const bestActionType: BladeburnerActionType =
    nextBlackOp === bestActionName
      ? "Black Operations"
      : contractNames.includes(bestActionName)
      ? "Contracts"
      : operationNames.includes(bestActionName)
      ? "Operations"
      : "General";

  const success = await getBBInfo<boolean>(ns, "startAction(ns.args[0], ns.args[1])", bestActionType, bestActionName);
  const expectedDuration = await getBBInfo<number>(
    ns,
    "getActionTime(ns.args[0], ns.args[1])",
    bestActionType,
    bestActionName,
  );
  const toastStyle: ToastStyle = success ? (toastOperations ? "info" : "") : "error";

  log(
    ns,
    success
      ? `INFO: Switched to Bladeburner ${bestActionType} "${bestActionName}" (${reason}). ETA: ${formatDuration(
          expectedDuration,
        )}`
      : `ERROR: Failed to switch to Bladeburner ${bestActionType} "${bestActionName}" (Count: ${getCount(
          bestActionName,
        )}, ` + `ETA: ${formatDuration(expectedDuration)}, Details: ${reason})`,
    !success,
    toastStyle,
  );

  // Ensure we perform this new action at least once before interrupting it
  lastAssignedTask = bestActionName;
  currentTaskEndTime = !success ? 0 : Date.now() + expectedDuration + 10;
}

/** Helper to switch cities. */
async function switchToCity(ns: NS, city: string, reason: string): Promise<boolean> {
  const success = await getBBInfo<boolean>(ns, "switchCity(ns.args[0])", city);
  const toastRelocations = Boolean(options?.["toast-relocations"]);
  const toastStyle: ToastStyle = success ? (toastRelocations ? "info" : "") : "error";
  log(
    ns,
    (success ? "INFO: Switched" : "ERROR: Failed to switch") + ` to Bladeburner city "${city}" (${reason})`,
    !success,
    toastStyle,
  );
  return success;
}

/** Decides how to spend skill points. */
async function spendSkillPoints(ns: NS): Promise<void> {
  const toastUpgrades = Boolean(options?.["toast-upgrades"]);
  while (true) {
    const unspent = await getBBInfo<number>(ns, "getSkillPoints()");
    if (unspent === 0) {
      return;
    }
    const skillLevels = await getBBDict<number>(ns, "getSkillLevel(%)", skillNames);
    const skillCosts = await getBBDict<number>(ns, "getSkillUpgradeCost(%)", skillNames);

    let skillToUpgrade: string | undefined;
    let minPerceivedCost = Number.MAX_SAFE_INTEGER;
    for (const skillName of skillNames) {
      let perceivedCost = (skillCosts[skillName] ?? Number.POSITIVE_INFINITY) * (costAdjustments[skillName] || 1);
      if (skillName === "Overclock" && skillLevels[skillName] === 90) {
        perceivedCost = Number.POSITIVE_INFINITY;
      }
      if (perceivedCost < minPerceivedCost) {
        [skillToUpgrade, minPerceivedCost] = [skillName, perceivedCost];
      }
    }

    if (!skillToUpgrade || minPerceivedCost > unspent || skillCosts[skillToUpgrade] > unspent) {
      return;
    }

    if (await getBBInfo<boolean>(ns, "upgradeSkill(ns.args[0])", skillToUpgrade)) {
      log(ns, `SUCCESS: Upgraded Bladeburner skill ${skillToUpgrade}`, false, toastUpgrades ? "success" : "");
    } else {
      log(
        ns,
        `WARNING: Something went wrong while trying to upgrade Bladeburner skill ${skillToUpgrade}. ` +
          `Currently have ${unspent} SP, upgrade should cost ${skillCosts[skillToUpgrade]} SP.`,
        false,
        "warning",
      );
    }
    await ns.sleep(10);
  }
}

/** Helper to try and join the Bladeburner faction ASAP. */
async function tryJoinFaction(ns: NS, rank: number): Promise<void> {
  if (inFaction) {
    return;
  }
  if (rank >= 25 && (await getBBInfo<boolean>(ns, "joinBladeburnerFaction()"))) {
    log(ns, "SUCCESS: Joined the Bladeburner Faction!", false, "success");
    inFaction = true;
  } else if (rank >= 25) {
    log(ns, `WARNING: Failed to join the Bladeburner faction despite rank of ${rank.toFixed(1)}`, false, "warning");
  }
}

let lastCanWorkCheckIdle = true;

/** Helper to see if we are able to do bladeburner work */
async function canDoBladeburnerWork(ns: NS): Promise<boolean> {
  if (options?.["ignore-busy-status"] || haveSimulacrum) {
    return true;
  }
  const busy = await getNsDataThroughFile<boolean>(ns, "ns.singularity.isBusy()");
  if (!busy) {
    lastCanWorkCheckIdle = true;
    return true;
  }
  if (lastCanWorkCheckIdle) {
    log(
      ns,
      `WARNING: Cannot perform Bladeburner actions because the player is busy ` +
        `and hasn't installed the augmentation "${simulacrumAugName}"...`,
      false,
      "warning",
    );
  }
  lastCanWorkCheckIdle = false;
  return false;
}

/** Ensure we're in the Bladeburner division */
async function beingInBladeburner(ns: NS): Promise<void> {
  const disableSpendingHashes = Boolean(options?.["disable-spending-hashes"]);

  while (!(await getNsDataThroughFile<boolean>(ns, "ns.bladeburner.inBladeburner()"))) {
    try {
      if (
        player &&
        (player.skills.strength < 100 ||
          player.skills.defense < 100 ||
          player.skills.dexterity < 100 ||
          player.skills.agility < 100)
      ) {
        log(
          ns,
          `Waiting for physical stats >100 to join bladeburner ` +
            `(Currently Str: ${player.skills.strength}, Def: ${player.skills.defense}, Dex: ${player.skills.dexterity}, Agi: ${player.skills.agility})`,
        );
      } else if (await getBBInfo<boolean>(ns, "joinBladeburnerDivision()")) {
        let message = `SUCCESS: Joined Bladeburner (At ${formatDuration(getTimeInBitnode())} into BitNode)`;
        if (9 in ownedSourceFiles && disableSpendingHashes) {
          message +=
            " --disable-spending-hashes is set, but consider running the following command to give it a boost:\n" +
            "run spend-hacknet-hashes.js --spend-on Exchange_for_Bladeburner_Rank --spend-on Exchange_for_Bladeburner_SP --liquidate";
        }
        log(ns, message, true, "success");
        break;
      } else {
        log(ns, "WARNING: Failed to join Bladeburner despite physical stats. Will try again...", false, "warning");
      }
      player = await getNsDataThroughFile<Player>(ns, "ns.getPlayer()");
    } catch (err) {
      log(
        ns,
        `WARNING: bladeburner.js Caught (and suppressed) an unexpected error while waiting to join bladeburner, but will keep going:\n` +
          (typeof err === "string" ? err : err instanceof Error ? err.message : JSON.stringify(err)),
        false,
        "warning",
      );
    }
    await ns.sleep(5000);
  }

  log(ns, "INFO: We are in Bladeburner. Starting main loop...");
  if (!(9 in ownedSourceFiles)) {
    return;
  }
  if (disableSpendingHashes) {
    log(ns, "INFO: Not spending hashes on bladeburner (--disable-spending-hashes flag is set)");
    return;
  }

  const fPath = getFilePath("spend-hacknet-hashes.js");
  const args = [
    "--spend-on",
    "Exchange_for_Bladeburner_Rank",
    "--spend-on",
    "Exchange_for_Bladeburner_SP",
    "--liquidate",
  ];
  if (ns.run(fPath, { preventDuplicates: true }, ...args)) {
    log(
      ns,
      `INFO: Launched '${fPath}' to gain Bladeburner Rank and Skill Points more quickly (Can be disabled with --disable-spending-hashes)`,
    );
  } else {
    log(ns, `WARNING: Failed to launch '${fPath}' (already running?)`);
  }
}
