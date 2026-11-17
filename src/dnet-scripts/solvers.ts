import { DarknetServerDetails, NS } from '@ns';

export async function zeroLogon(ns: NS, hostname: string, _: DarknetServerDetails): Promise<boolean> {
  const result = await ns.dnet.authenticate(hostname, '');
  // TODO: store discovered passwords somewhere safe, in case we need them later
  return result.success;
}

export async function cloudblare(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  const password = details.data.replace(/\D/g, '');

  const result = await ns.dnet.authenticate(hostname, password);
  return result.success;
}

export async function deskMemo31(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  const matches = details.passwordHint.match(/\d+/g);
  const password = matches ? matches[matches.length - 1] : '';
  const res = await ns.dnet.authenticate(hostname, password);
  return res.success;
}

export async function freshInstall10(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  if (details.passwordFormat == 'alphabetic') {
    let password = details.passwordLength == 5 ? 'admin' : 'password';
    let res = await ns.dnet.authenticate(hostname, password);
    if (res.success) {
      return true;
    }
  }

  if (details.passwordFormat != 'numeric') {
    ns.toast('new format for fresh install 1.0 : ' + details.passwordFormat);
  }

  const len = details.passwordLength;

  let password = '0'.repeat(len);
  let res = await ns.dnet.authenticate(hostname, password);
  if (res.success) return true;

  password = [...Array(len)].map((_, i) => i + 1).join(''); // 12345...
  res = await ns.dnet.authenticate(hostname, password);
  return res.success;
}

export async function octantVoxel(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  const [baseStr, numStr] = details.data.split(',');
  const base = parseInt(baseStr);
  const password = String(parseInt(numStr, base));
  const res = await ns.dnet.authenticate(hostname, password);
  return res.success;
}
export async function php54(ns: NS, hostname: string, details: DarknetServerDetails): Promise<boolean> {
  const str = details.data;
  const arr = str.split('');
  const n = arr.length;
  if (n > 6) return false; // Too heavy computation
  const result = new Set([str]);
  const c = new Array(n).fill(0);
  let i = 1;

  while (i < n) {
    if (c[i] < i) {
      const j = i % 2 ? c[i] : 0;
      [arr[j], arr[i]] = [arr[i], arr[j]];
      result.add(arr.join(''));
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
