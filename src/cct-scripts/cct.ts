import { _ValueOf, CodingContractNameEnumType, NS } from '@ns';
import { getAllServers } from '../helpers';

export async function main(ns: NS) {
  while (true) {
    const servers = getAllServers(ns);
    // const servers = ["home"];
    const svr = new Set<string>();
    let count = 0;

    for (const server of servers) {
      const contracts = ns.ls(server, '.cct');

      // attempt solving contracts
      for (const cct of contracts) {
        solveContract(ns, cct, server);
        count++;
      }
    }
    ns.print('Checked ', count, ' contracts');
    await ns.sleep(1000 * 60 * 10); // 10 min
  }
}

function solveContract(ns: NS, cct: string, host: string) {
  const details = ns.codingcontract.getContract(cct, host);

  const solver = SOLVERS[details.type];
  if (!solver) return;

  const ans = solver(details.data);
  const resp = ns.codingcontract.attempt(ans, cct, host);
  if (resp) {
    ns.tprint(`[${host}][${cct}] ${resp}`);
  } else {
    ns.tprint(`[${host}][${cct}][${details.type}] Failed to solve`);
  }
}

type ContractSolver = Partial<Record<_ValueOf<CodingContractNameEnumType>, (data: any) => any>>;

const SOLVERS: ContractSolver = {
  'Total Ways to Sum': (n: number): number => {
    const ways = new Array<number>(n + 1).fill(0);
    ways[0] = 1;

    for (let num = 1; num < n; num++) {
      for (let i = num; i <= n; i++) {
        ways[i] += ways[i - num];
      }
    }

    return ways[n];
  },
  'Subarray with Maximum Sum': function (nums: number[]): number {
    let best = nums[0];
    let curr = nums[0];

    for (let i = 1; i < nums.length; i++) {
      curr = Math.max(nums[i], curr + nums[i]);
      best = Math.max(best, curr);
    }

    return best;
  },
  'Find Largest Prime Factor': function (n: number): number {
    let factor = 2;
    let lastFactor = 1;

    while (n > 1) {
      if (n % factor === 0) {
        lastFactor = factor;
        while (n % factor === 0) {
          n /= factor;
        }
      }
      factor++;
      if (factor * factor > n && n > 1) {
        return n;
      }
    }

    return lastFactor;
  },
  'Algorithmic Stock Trader I': function (prices: number[]): number {
    let minPrice = Infinity;
    let maxProfit = 0;

    for (const price of prices) {
      if (price < minPrice) minPrice = price;
      else if (price - minPrice > maxProfit) maxProfit = price - minPrice;
    }

    return maxProfit;
  },
  'Encryption I: Caesar Cipher': function ([text, shift]: [string, number]): string {
    const s = ((shift % 26) + 26) % 26;
    return [...text]
      .map((ch) => {
        if (ch === ' ') return ' ';
        const code = ch.charCodeAt(0) - 65;
        return String.fromCharCode(((code - s + 26) % 26) + 65);
      })
      .join('');
  },
};
