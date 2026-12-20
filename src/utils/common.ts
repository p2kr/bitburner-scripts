import { NS } from "@ns";

/**
 *
 * @returns IF SF 4.3 is unlocked
 */
export function isFullSingularityAvailable(ns: NS) {
  const { ownedSF } = ns.getResetInfo();
  if (ownedSF.get(4) == 3) {
    return true;
  }
  return false;
}

const MULTIPLIERS: Record<string, number> = {
  k: 1e3,
  m: 1e6,
  b: 1e9,
  t: 1e12,
  q: 1e15,
  Q: 1e18,
  s: 1e21,
  S: 1e24,
  o: 1e27,
  n: 1e30,
};

export function parseNumber(input: string | number = 10_000): number {
  if (typeof input === "number") {
    return Number.isFinite(input) ? input : NaN;
  }

  const trimmed = input.trim();
  const match = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)([a-zA-Z]*)$/.exec(trimmed);
  if (!match) {
    return NaN;
  }

  const [, numPart, suffix] = match;
  const base = Number(numPart);
  if (!Number.isFinite(base)) {
    return NaN;
  }
  if (!suffix) {
    return base;
  }

  // Check exact case first (important for Bitburner's lowercase 'q'/'s' vs uppercase 'Q'/'S')
  if (suffix in MULTIPLIERS) {
    return base * MULTIPLIERS[suffix];
  }

  // Fallback for common user input like "10K" or "1.23M"
  const lower = suffix.toLowerCase();
  if (lower === "k" || lower === "m" || lower === "b" || lower === "t") {
    return base * MULTIPLIERS[lower];
  }

  return NaN;
}

export function getPrice(value: string | number, replacement: number, text = "MP") {
  if (typeof value === "string") {
    return eval(value.replace(text, String(replacement))) as number;
  }
  return value;
}
