import { DarknetServerDetails, NS } from "@ns";

export async function zeroLogon(ns: NS, hostname: string, _: DarknetServerDetails): Promise<boolean> {
  const result = await ns.dnet.authenticate(hostname, "");
  // TODO: store discovered passwords somewhere safe, in case we need them later
  return result.success;
}

export async function cloudblare(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  const password = details.data.replace(/\D/g, "");

  const result = await ns.dnet.authenticate(hostname, password);
  return result.success;
}

export async function deskMemo31(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  const matches = details.passwordHint.match(/\d+/g);
  const password = matches ? matches[matches.length - 1] : "";
  const res = await ns.dnet.authenticate(hostname, password);
  return res.success;
}

// FreshInstall_1.0
export async function freshInstall10(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  if (details.passwordFormat == "alphabetic") {
    const password = details.passwordLength == 5 ? "admin" : "password";
    const res = await ns.dnet.authenticate(hostname, password);
    if (res.success) {
      return true;
    }
  }

  if (details.passwordFormat != "numeric") {
    ns.toast(`[${hostname}] new format for fresh install 1.0 :  + ${details.passwordFormat}`);
  }

  const len = details.passwordLength;

  let password = "0".repeat(len);
  let res = await ns.dnet.authenticate(hostname, password);
  if (res.success) {
    return true;
  }

  password = [...Array(len)].map((_, i) => i + 1).join(""); // 12345...
  res = await ns.dnet.authenticate(hostname, password);
  return res.success;
}

// OctantVoxel
export async function octantVoxel(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  const [baseStr, numStr] = details.data.split(",");
  const base = parseInt(baseStr);
  const password = String(parseInt(numStr, base));
  const res = await ns.dnet.authenticate(hostname, password);
  return res.success;
}

// PHP 5.4
export async function php54(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  const str = details.data;
  const arr = str.split("");
  const n = arr.length;
  if (n > 6) {
    return false;
  } // Too heavy computation
  const result = new Set([str]);
  const c = new Array(n).fill(0);
  let i = 1;

  while (i < n) {
    if (c[i] < i) {
      const j = i % 2 ? c[i] : 0;
      [arr[j], arr[i]] = [arr[i], arr[j]];
      result.add(arr.join(""));
      c[i]++;
      i = 1;
    } else {
      c[i] = 0;
      i++;
    }
  }

  for (const password of result) {
    const res = await ns.dnet.authenticate(hostname, password);
    if (res.success) {
      return true;
    }
  }
  return false;
}

// Laika4
export async function laika4(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  const guesses = {
    3: ["max"],
    4: ["fido", "spot"],
    5: ["rover"],
  } as Record<number, string[]>;

  const guess = guesses[details.passwordLength];
  for (const password of guess) {
    const res = await ns.dnet.authenticate(hostname, password);
    if (res.success) {
      ns.print(`[${hostname}] model=${details.modelId} , password=${password}`);
      return true;
    }
  }
  return false;
}

// AccountsManager_4.2
export async function accountsManager42(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  // use binary search for number between 0 and 100
  // heartbleed willl give lower/higher
  return false; // TODO:
}

// BellaCuore - Roman to decimal
export async function bellaCuore(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  const roman = details.data;

  const romanValues = {
    I: 1,
    V: 5,
    X: 10,
    L: 50,
    C: 100,
    D: 500,
    M: 1000,
  } as Record<string, number>;

  let total = 0;

  for (let i = 0; i < roman.length; i++) {
    const current = romanValues[roman[i]];
    const next = romanValues[roman[i + 1]];

    // Subtract if current is smaller than the next (e.g., IV = 4)
    if (next && current < next) {
      total -= current;
    } else {
      total += current;
    }
  }

  const password = String(total);
  const res = await ns.dnet.authenticate(hostname, password);
  return res.success;
}
