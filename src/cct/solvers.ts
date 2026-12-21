import { _ValueOf, CodingContractNameEnumType } from "@ns";

type ContractSolver = Partial<Record<_ValueOf<CodingContractNameEnumType>, (data: any) => any>>;

export const SOLVERS: ContractSolver = {
  "Total Ways to Sum": (n: number): number => {
    const ways = new Array<number>(n + 1).fill(0);
    ways[0] = 1;

    for (let num = 1; num < n; num++) {
      for (let i = num; i <= n; i++) {
        ways[i] += ways[i - num];
      }
    }

    return ways[n];
  },
  "Total Ways to Sum II": function ([target, coins]: [number, number[]]): number {
    const dp: number[] = new Array<number>(target + 1).fill(0);
    dp[0] = 1;

    for (const coin of coins) {
      for (let sum = coin; sum <= target; sum++) {
        dp[sum] += dp[sum - coin];
      }
    }

    return dp[target];
  },
  "Subarray with Maximum Sum": function (nums: number[]): number {
    let best = nums[0];
    let curr = nums[0];

    for (let i = 1; i < nums.length; i++) {
      curr = Math.max(nums[i], curr + nums[i]);
      best = Math.max(best, curr);
    }

    return best;
  },
  "Find Largest Prime Factor": function (n: number): number {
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
  "Algorithmic Stock Trader I": function (prices: number[]): number {
    let minPrice = Infinity;
    let maxProfit = 0;

    for (const price of prices) {
      if (price < minPrice) {
        minPrice = price;
      } else if (price - minPrice > maxProfit) {
        maxProfit = price - minPrice;
      }
    }

    return maxProfit;
  },
  "Encryption I: Caesar Cipher": function ([text, shift]: [string, number]): string {
    const s = ((shift % 26) + 26) % 26;
    return [...text]
      .map((ch) => {
        if (ch === " ") {
          return " ";
        }
        const code = ch.charCodeAt(0) - 65;
        return String.fromCharCode(((code - s + 26) % 26) + 65);
      })
      .join("");
  },
  "Proper 2-Coloring of a Graph": function ([n, edges]: [number, [number, number][]]): number[] {
    const adj: number[][] = Array.from({ length: n }, () => []);

    // Build undirected adjacency list
    for (const [u, v] of edges) {
      adj[u].push(v);
      adj[v].push(u);
    }

    // -1 = uncolored, 0 = color A, 1 = color B
    const colors: number[] = new Array<number>(n).fill(-1);

    // Loop through all vertices to handle disconnected components
    for (let start = 0; start < n; start++) {
      if (colors[start] !== -1) {
        continue;
      }

      colors[start] = 0;
      const queue: number[] = [start];

      while (queue.length > 0) {
        const u = queue.shift()!;
        const nextColor = colors[u] ^ 1; // Flip 0 <-> 1

        for (const v of adj[u]) {
          if (colors[v] === -1) {
            colors[v] = nextColor;
            queue.push(v);
          } else if (colors[v] === colors[u]) {
            // Odd cycle detected: not 2-colorable
            return [];
          }
        }
      }
    }

    return colors;
  },
  "Algorithmic Stock Trader III": function (prices: number[]): number {
    let buy1 = -Infinity;
    let sell1 = 0;
    let buy2 = -Infinity;
    let sell2 = 0;

    for (const price of prices) {
      buy1 = Math.max(buy1, -price); // Best balance after 1st buy
      sell1 = Math.max(sell1, buy1 + price); // Best profit after 1st sell
      buy2 = Math.max(buy2, sell1 - price); // Best balance after 2nd buy
      sell2 = Math.max(sell2, buy2 + price); // Best profit after 2nd sell
    }

    return sell2;
  },
  "HammingCodes: Integer to Encoded Binary": function (value: number): string {
    const dataBits = value.toString(2).split("").map(Number);
    const encoded: number[] = [0]; // Index 0 reserved for overall parity bit

    let dataIdx = 0;
    for (let pos = 1; dataIdx < dataBits.length; pos++) {
      // Reserve powers of 2 for parity bits
      if ((pos & (pos - 1)) === 0) {
        encoded.push(0);
      } else {
        encoded.push(dataBits[dataIdx++]);
      }
    }

    // Calculate each power-of-2 parity bit
    for (let p = 1; p < encoded.length; p <<= 1) {
      let parity = 0;
      for (let i = p; i < encoded.length; i++) {
        if ((i & p) !== 0) {
          parity ^= encoded[i];
        }
      }
      encoded[p] = parity;
    }

    // Set overall parity bit at index 0
    let overallParity = 0;
    for (let i = 1; i < encoded.length; i++) {
      overallParity ^= encoded[i];
    }
    encoded[0] = overallParity;

    return encoded.join("");
  },
  "Generate IP Addresses": function (data: string): string[] {
    const res: string[] = [];

    function backtrack(start: number, parts: string[]): void {
      if (parts.length === 4) {
        if (start === data.length) {
          res.push(parts.join("."));
        }
        return;
      }

      // Prune branches where remaining digits cannot fit in remaining octets
      const remainingChars = data.length - start;
      const remainingParts = 4 - parts.length;
      if (remainingChars < remainingParts || remainingChars > remainingParts * 3) {
        return;
      }

      for (let len = 1; len <= 3 && start + len <= data.length; len++) {
        const segment = data.slice(start, start + len);
        if (segment.length > 1 && segment[0] === "0") {
          break;
        } // No leading zeros
        if (Number(segment) > 255) {
          break;
        }

        parts.push(segment);
        backtrack(start + len, parts);
        parts.pop();
      }
    }

    backtrack(0, []);
    return res;
  },
  "Spiralize Matrix": function (matrix: number[][]): number[] {
    if (matrix.length === 0 || matrix[0].length === 0) {
      return [];
    }

    const res: number[] = [];
    let top = 0;
    let bottom = matrix.length - 1;
    let left = 0;
    let right = matrix[0].length - 1;

    while (top <= bottom && left <= right) {
      // Traverse top row (left -> right)
      for (let col = left; col <= right; col++) {
        res.push(matrix[top][col]);
      }
      top++;

      // Traverse right column (top -> bottom)
      for (let row = top; row <= bottom; row++) {
        res.push(matrix[row][right]);
      }
      right--;

      // Traverse bottom row (right -> left) if rows remain
      if (top <= bottom) {
        for (let col = right; col >= left; col--) {
          res.push(matrix[bottom][col]);
        }
        bottom--;
      }

      // Traverse left column (bottom -> top) if columns remain
      if (left <= right) {
        for (let row = bottom; row >= top; row--) {
          res.push(matrix[row][left]);
        }
        left++;
      }
    }

    return res;
  },
  "Array Jumping Game": function (data: number[]): 0 | 1 {
    let maxReach = 0;

    for (let i = 0; i < data.length; i++) {
      if (i > maxReach) {
        return 0;
      }
      maxReach = Math.max(maxReach, i + data[i]);
      if (maxReach >= data.length - 1) {
        return 1;
      }
    }

    return 1;
  },

  "Array Jumping Game II": function (data: number[]): number {
    if (data.length <= 1) {
      return 0;
    }

    let jumps = 0;
    let currentEnd = 0;
    let farthest = 0;

    for (let i = 0; i < data.length - 1; i++) {
      farthest = Math.max(farthest, i + data[i]);

      if (i === currentEnd) {
        if (farthest <= i) {
          return 0;
        } // Unreachable
        jumps++;
        currentEnd = farthest;
        if (currentEnd >= data.length - 1) {
          break;
        }
      }
    }

    return currentEnd >= data.length - 1 ? jumps : 0;
  },
  "Compression II: LZ Decompression": function (data: string): string {
    const out: string[] = [];
    let i = 0;
    let isLiteral = true;

    while (i < data.length) {
      const len = data.charCodeAt(i++) - 48; // '0'..'9' -> 0..9

      if (len === 0) {
        isLiteral = !isLiteral;
        continue;
      }

      if (isLiteral) {
        for (let j = 0; j < len; j++) {
          out.push(data[i++]);
        }
      } else {
        const offset = data.charCodeAt(i++) - 48;
        for (let j = 0; j < len; j++) {
          out.push(out[out.length - offset]);
        }
      }

      isLiteral = !isLiteral;
    }

    return out.join("");
  },
  "Encryption II: Vigenère Cipher": function ([plaintext, keyword]: [string, string]): string {
    const A = 65; // 'A'.charCodeAt(0)
    let out = "";

    for (let i = 0; i < plaintext.length; i++) {
      const p = plaintext.charCodeAt(i) - A;
      const k = keyword.charCodeAt(i % keyword.length) - A;
      out += String.fromCharCode(((p + k) % 26) + A);
    }

    return out;
  },
  "Largest Rectangle in a Matrix": function (matrix: (0 | 1)[][]): [[number, number], [number, number]] {
    const rows = matrix.length;
    const cols = matrix[0].length;
    const heights: number[] = new Array<number>(cols).fill(0);

    let maxArea = 0;
    let best: [[number, number], [number, number]] = [
      [0, 0],
      [0, 0],
    ];

    for (let r = 0; r < rows; r++) {
      // Update consecutive zero heights for this row
      for (let c = 0; c < cols; c++) {
        heights[c] = matrix[r][c] === 0 ? heights[c] + 1 : 0;
      }

      // Monotonic increasing stack of column indices
      const stack: number[] = [];
      for (let c = 0; c <= cols; c++) {
        const currHeight = c === cols ? 0 : heights[c];

        while (stack.length > 0 && currHeight < heights[stack[stack.length - 1]]) {
          const h = heights[stack.pop()!];
          const leftCol = stack.length === 0 ? 0 : stack[stack.length - 1] + 1;
          const rightCol = c - 1;
          const area = h * (rightCol - leftCol + 1);

          if (area > maxArea) {
            maxArea = area;
            best = [
              [r - h + 1, leftCol],
              [r, rightCol],
            ];
          }
        }

        stack.push(c);
      }
    }

    return best;
  },
  "Unique Paths in a Grid I": function ([rows, cols]: [number, number]): number {
    const dp: number[] = new Array<number>(cols).fill(1);

    for (let r = 1; r < rows; r++) {
      for (let c = 1; c < cols; c++) {
        dp[c] += dp[c - 1];
      }
    }

    return dp[cols - 1];
  },
  "Merge Overlapping Intervals": function (intervals: [number, number][]): [number, number][] {
    if (intervals.length === 0) {
      return [];
    }

    const sorted: [number, number][] = intervals
      .map(([start, end]): [number, number] => [start, end])
      .sort((a, b) => a[0] - b[0]);

    const merged: [number, number][] = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {
      const last = merged[merged.length - 1];
      const [start, end] = sorted[i];

      if (start <= last[1]) {
        last[1] = Math.max(last[1], end);
      } else {
        merged.push([start, end]);
      }
    }

    return merged;
  },
  "Algorithmic Stock Trader II": function (prices: number[]): number {
    let profit = 0;

    for (let i = 1; i < prices.length; i++) {
      if (prices[i] > prices[i - 1]) {
        profit += prices[i] - prices[i - 1];
      }
    }

    return profit;
  },
  "Minimum Path Sum in a Triangle": function (triangle: number[][]): number {
    const dp: number[] = [...triangle[triangle.length - 1]];

    for (let row = triangle.length - 2; row >= 0; row--) {
      for (let col = 0; col <= row; col++) {
        dp[col] = triangle[row][col] + Math.min(dp[col], dp[col + 1]);
      }
    }

    return dp[0];
  },
  "Compression I: RLE Compression": function (data: string): string {
    if (data.length === 0) {
      return "";
    }

    const out: string[] = [];
    let count = 1;

    for (let i = 1; i <= data.length; i++) {
      if (i < data.length && data[i] === data[i - 1] && count < 9) {
        count++;
      } else {
        out.push(`${count}${data[i - 1]}`);
        count = 1;
      }
    }

    return out.join("");
  },
  "Unique Paths in a Grid II": function (grid: (0 | 1)[][]): number {
    const rows = grid.length;
    const cols = grid[0].length;
    if (grid[0][0] === 1 || grid[rows - 1][cols - 1] === 1) {
      return 0;
    }

    const dp: number[] = new Array<number>(cols).fill(0);
    dp[0] = 1;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] === 1) {
          dp[c] = 0;
        } else if (c > 0) {
          dp[c] += dp[c - 1];
        }
      }
    }

    return dp[cols - 1];
  },
  "Shortest Path in a Grid": function (grid: (0 | 1)[][]): string {
    const rows = grid.length;
    const cols = grid[0].length;
    if (grid[0][0] === 1 || grid[rows - 1][cols - 1] === 1) {
      return "";
    }

    const visited: boolean[][] = Array.from({ length: rows }, () => new Array<boolean>(cols).fill(false));
    visited[0][0] = true;

    const dirs: [number, number, string][] = [
      [-1, 0, "U"],
      [1, 0, "D"],
      [0, -1, "L"],
      [0, 1, "R"],
    ];

    const queue: [number, number, string][] = [[0, 0, ""]];
    let head = 0;

    while (head < queue.length) {
      const [r, c, path] = queue[head++];
      if (r === rows - 1 && c === cols - 1) {
        return path;
      }

      for (const [dr, dc, move] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr][nc] && grid[nr][nc] === 0) {
          visited[nr][nc] = true;
          queue.push([nr, nc, path + move]);
        }
      }
    }

    return "";
  },
  "Total Number of Primes": function ([low, high]: [number, number]): number {
    if (high < 2 || low > high) {
      return 0;
    }

    const start = Math.max(2, low);
    const limit = Math.floor(Math.sqrt(high));

    // Base sieve up to sqrt(high)
    const baseSieve = new Uint8Array(limit + 1);
    const basePrimes: number[] = [];
    for (let i = 2; i <= limit; i++) {
      if (baseSieve[i] === 0) {
        basePrimes.push(i);
        for (let j = i * i; j <= limit; j += i) {
          baseSieve[j] = 1;
        }
      }
    }

    // Segmented sieve for [start, high]
    const segment = new Uint8Array(high - start + 1);
    for (const p of basePrimes) {
      const first = Math.max(p * p, Math.ceil(start / p) * p);
      for (let j = first; j <= high; j += p) {
        segment[j - start] = 1;
      }
    }

    let count = 0;
    for (let i = 0; i < segment.length; i++) {
      if (segment[i] === 0) {
        count++;
      }
    }

    return count;
  },
  "Square Root": function (n: bigint): string {
    if (n < 2n) {
      return n.toString();
    }

    let x0 = 1n << (BigInt(n.toString(2).length + 1) >> 1n);
    let x1 = (x0 + n / x0) >> 1n;

    while (x1 < x0) {
      x0 = x1;
      x1 = (x0 + n / x0) >> 1n;
    }

    // Round to nearest integer: if n - x0^2 > (x0 + 1)^2 - n, round up to x0 + 1
    if (n - x0 * x0 > (x0 + 1n) * (x0 + 1n) - n) {
      x0 += 1n;
    }

    return x0.toString();
  },
  "Algorithmic Stock Trader IV": function ([k, prices]: [number, number[]]): number {
    const n = prices.length;
    if (n < 2 || k <= 0) {
      return 0;
    }

    // Unlimited transactions optimization when k >= floor(n / 2)
    if (k >= Math.floor(n / 2)) {
      let profit = 0;
      for (let i = 1; i < n; i++) {
        if (prices[i] > prices[i - 1]) {
          profit += prices[i] - prices[i - 1];
        }
      }
      return profit;
    }

    const buy: number[] = new Array<number>(k + 1).fill(-Infinity);
    const sell: number[] = new Array<number>(k + 1).fill(0);

    for (const price of prices) {
      for (let t = 1; t <= k; t++) {
        buy[t] = Math.max(buy[t], sell[t - 1] - price);
        sell[t] = Math.max(sell[t], buy[t] + price);
      }
    }

    return sell[k];
  },
  "HammingCodes: Encoded Binary to Integer": function (encoded: string): number {
    const bits: number[] = encoded.split("").map(Number);

    // Calculate syndrome across all power-of-2 parity groups
    let errorPos = 0;
    for (let p = 1; p < bits.length; p <<= 1) {
      let parity = 0;
      for (let i = p; i < bits.length; i++) {
        if ((i & p) !== 0) {
          parity ^= bits[i];
        }
      }
      if (parity !== 0) {
        errorPos |= p;
      }
    }

    // Flip the corrupted bit if syndrome points to a non-zero index
    if (errorPos > 0 && errorPos < bits.length) {
      bits[errorPos] ^= 1;
    }

    // Extract non-power-of-2 data bits (MSB first)
    let value = 0;
    for (let i = 1; i < bits.length; i++) {
      if ((i & (i - 1)) !== 0) {
        value = value * 2 + bits[i];
      }
    }

    return value;
  },
};
