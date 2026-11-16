import { DarknetServerDetails, NS } from '@ns';

export type OnlineServerDetails = DarknetServerDetails & {
  isOnline: boolean;
};

type ModelSolver = (ns: NS, host: string, details: OnlineServerDetails) => Promise<string | null>;

const MODEL_SOLVERS: Record<string, ModelSolver> = {
  ZeroLogon: async (ns, host) => {
    const res = await ns.dnet.authenticate(host, '');
    return res.success ? '' : null;
  },

  'CloudBlare(tm)': async (ns, host, details) => {
    const password = details.data.replace(/\D/g, '');
    const res = await ns.dnet.authenticate(host, password);
    return res.success ? password : null;
  },

  'DeskMemo_3.1': async (ns, host, details) => {
    const matches = details.passwordHint.match(/\d+/g);
    const password = matches ? matches[matches.length - 1] : '';
    const res = await ns.dnet.authenticate(host, password);
    return res.success ? password : null;
  },

  'FreshInstall_1.0': async (ns, host, details) => {
    if (details.passwordFormat == 'alphabetic') {
      const password = 'password';
      let res = await ns.dnet.authenticate(host, password);
      if (res.success) {
        return password;
      }
      return password;
    }
    if (details.passwordFormat == 'numeric') {
      const len = Number(details.data.match(/\d+/)?.[0] ?? 0);
      // try "00000..."
      let password = '0'.repeat(len);
      let res = await ns.dnet.authenticate(host, password);
      if (res.success) {
        return password;
      }
      // try "12345..."
      password = [...Array(len)].map((_, i) => i + 1).join('');
      res = await ns.dnet.authenticate(host, password);
      return res.success ? password : null;
    }

    return null;
  },
  OctantVoxel: async (ns, host, details) => {
    const [baseStr, numStr] = details.data.split(',');
    const base = parseInt(baseStr);
    const password = String(parseInt(numStr, base));
    const res = await ns.dnet.authenticate(host, password);
    return res.success ? password : null;
  },
};

/** Dispatches to the matching solver for a server's modelId */
export async function solveByModel(ns: NS, host: string, details: OnlineServerDetails): Promise<string | null> {
  const solver = MODEL_SOLVERS[details.modelId];
  if (!solver) return null;
  try {
    return await solver(ns, host, details);
  } catch (e) {
    ns.print(
      `[${host}] Failed to solve ${details.modelId} (${e}) | Data: ${details.data}, Hint: ${details.passwordHint}`,
    );
    return null;
  }
}
