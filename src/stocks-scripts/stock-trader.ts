/** stock-trader-advanced.ts
 * Advanced automated stock trading with portfolio management.
 *
 * Usage: run stocks/stock-trader-advanced.js [max-stocks] [total-capital] [profit-target] [stop-loss] [refresh-rate-ms]
 * Example: run stocks/stock-trader-advanced.js 10 50000000000 0.25 0.15 6000
 */
import { killDuplicates } from "@/utils/killDuplicates";
import { NS } from "@ns";

const LONG_THRESHOLD = 0.55; // Go long if forecast > 55%
const SHORT_THRESHOLD = 0.45; // Go short if forecast < 45%
const EXIT_THRESHOLD = 0.02; // Exit if forecast moves within 2% of neutral
const COMMISSION = 100000; // Transaction commission
const MAX_POSITION_SIZE = 0.1; // Max 10% of portfolio per stock

function formatMoney(ns: NS, value: number, format: string): string {
  try {
    return ns.format.number(value, 2);
  } catch {
    const units = ["", "k", "m", "b", "t", "q", "Q", "s", "S", "o", "n"];
    let i = 0;
    let n = Math.abs(value);
    while (n >= 1000 && i < units.length - 1) {
      n /= 1000;
      i++;
    }
    const decimals = format.includes(".00") ? 2 : format.includes(".000") ? 3 : 0;
    const prefix = format.startsWith("$") ? (value < 0 ? "-$" : "$") : value < 0 ? "-" : "";
    return `${prefix}${n.toFixed(decimals)}${units[i]}`;
  }
}

export async function main(ns: NS): Promise<void> {
  killDuplicates(ns);

  const hudElement = initializeHud();
  ns.atExit(() => {
    const parent = hudElement?.parentElement?.parentElement;
    parent?.parentElement?.removeChild(parent);
  });

  // Validate API access
  if (!ns.stock.hasWseAccount() || !ns.stock.hasTixApiAccess()) {
    ns.tprint("ERROR: You need TIX API Access! ($5 billion from WSE)");
    return;
  }

  if (!ns.stock.has4SDataTixApi()) {
    ns.tprint("ERROR: You need 4S Market Data TIX API! ($1 billion)");
    return;
  }

  // Parse parameters safely from ScriptArg
  const maxStocks = Number(ns.args[0] ?? 10); // Default: Buy up to 10 different stocks
  const initialCapitalArg = Number(ns.args[1] ?? 50e9); // Default: $50 billion total investment
  const profitTarget = Number(ns.args[2] ?? 0.15); // Default: 15% profit target
  const stopLoss = Number(ns.args[3] ?? 0.1); // Default: 10% stop loss
  const refreshRate = Number(ns.args[4] ?? 6000); // Default: 6 seconds

  if (Number.isNaN(maxStocks) || maxStocks <= 0) {
    ns.tprint("ERROR: max-stocks must be a positive number");
    return;
  }

  if (Number.isNaN(initialCapitalArg) || initialCapitalArg <= 0) {
    ns.tprint("ERROR: total-capital must be a positive number");
    return;
  }

  // Validate profit target
  if (Number.isNaN(profitTarget) || profitTarget <= 0 || profitTarget > 1) {
    ns.tprint("ERROR: Profit target must be between 0 and 1 (e.g., 0.15 for 15%)");
    return;
  }

  // Validate stop loss
  if (Number.isNaN(stopLoss) || stopLoss <= 0 || stopLoss > 1) {
    ns.tprint("ERROR: Stop loss must be between 0 and 1 (e.g., 0.10 for 10%)");
    return;
  }

  if (Number.isNaN(refreshRate) || refreshRate <= 0) {
    ns.tprint("ERROR: refresh-rate-ms must be a positive number");
    return;
  }

  // Check if short functions exist (requires BitNode-8 or Source-File 8 Level 2)
  let canShort = typeof ns.stock.buyShort === "function" && typeof ns.stock.sellShort === "function";

  // Calculate per-stock investment accounting for commissions
  const totalCommissionReserve = maxStocks * COMMISSION;
  const investableCapital = initialCapitalArg - totalCommissionReserve;
  const investmentPerStock = Math.floor(investableCapital / maxStocks);

  if (investmentPerStock <= 0) {
    ns.tprint("ERROR: Total capital too low for the number of stocks!");
    ns.tprint(`Need at least ${formatMoney(ns, maxStocks * COMMISSION * 2, "$0.00a")} for ${maxStocks} stocks`);
    return;
  }

  ns.disableLog("ALL");
  ns.clearLog();
  // ns.ui.openTail();

  ns.print("═".repeat(70));
  ns.print("ADVANCED STOCK TRADER - STARTING");
  ns.print("═".repeat(70));
  ns.print(`Max Different Stocks: ${maxStocks}`);
  ns.print(`Total Capital: ${formatMoney(ns, initialCapitalArg, "$0.00a")}`);
  ns.print(
    `Investment per Stock: ${formatMoney(ns, investmentPerStock, "$0.00a")} (after ${formatMoney(
      ns,
      COMMISSION,
      "$0.00a",
    )} commission)`,
  );
  ns.print(`Short Positions: ${canShort ? "ENABLED" : "DISABLED (not available in this version)"}`);
  if (!canShort) {
    ns.print("  Note: Trading long positions only");
  }
  ns.print(`Refresh Rate: ${refreshRate}ms`);
  ns.print(`Long Threshold: ${(LONG_THRESHOLD * 100).toFixed(0)}%`);
  if (canShort) {
    ns.print(`Short Threshold: ${(SHORT_THRESHOLD * 100).toFixed(0)}%`);
  }
  ns.print(`Profit Target: +${(profitTarget * 100).toFixed(1)}% (take profit)`);
  ns.print(`Stop Loss: -${(stopLoss * 100).toFixed(1)}% (limit losses)`);
  ns.print(`${"═".repeat(70)}\n`);

  let cycleCount = 0;
  let totalProfit = 0;
  let tradesExecuted = 0;
  let biggestWin = 0;
  let biggestLoss = 0;

  while (true) {
    cycleCount++;
    ns.print(`\n${"─".repeat(70)}`);
    ns.print(`Cycle ${cycleCount} - ${new Date().toLocaleTimeString()}`);
    ns.print("─".repeat(70));

    const symbols = ns.stock.getSymbols();
    let actionsThisCycle = 0;

    // First pass: Check existing positions for exits
    for (const symbol of symbols) {
      const forecast = ns.stock.getForecast(symbol);
      const [longShares, longPrice, shortShares, shortPrice] = ns.stock.getPosition(symbol);
      const askPrice = ns.stock.getAskPrice(symbol);
      const bidPrice = ns.stock.getBidPrice(symbol);

      // Check long positions
      if (longShares > 0) {
        const grossProfit = (bidPrice - longPrice) * longShares;
        const netProfit = grossProfit - 2 * COMMISSION; // Buy + sell commission
        const netReturnPct = netProfit / (longShares * longPrice);

        const hitProfitTarget = netReturnPct >= profitTarget;
        const hitStopLoss = netReturnPct <= -stopLoss;
        const badForecast = forecast < 0.5 + EXIT_THRESHOLD;
        const shouldExit = hitProfitTarget || hitStopLoss || badForecast;

        if (shouldExit) {
          const salePrice = ns.stock.sellStock(symbol, longShares);
          if (salePrice > 0) {
            const profit = (salePrice - longPrice) * longShares - 2 * COMMISSION;
            totalProfit += profit;
            tradesExecuted++;
            actionsThisCycle++;

            if (profit > biggestWin) biggestWin = profit;
            if (profit < biggestLoss) biggestLoss = profit;

            const reason = hitProfitTarget ? "PROFIT TARGET" : hitStopLoss ? "STOP LOSS" : "FORECAST";
            ns.print(
              `✓ SELL LONG ${symbol}: ${formatMoney(ns, longShares, "0.0a")} @ ${formatMoney(ns, salePrice, "$0.00a")}`,
            );
            ns.print(
              `  Reason: ${reason} | Net Return: ${(netReturnPct * 100).toFixed(2)}% | Profit: ${formatMoney(
                ns,
                profit,
                "$0.00a",
              )}`,
            );
          }
        }
      }

      // Check short positions
      if (shortShares > 0 && canShort) {
        const grossProfit = (shortPrice - askPrice) * shortShares;
        const netProfit = grossProfit - 2 * COMMISSION; // Buy short + sell short commission
        const netReturnPct = netProfit / (shortShares * shortPrice);

        const hitProfitTarget = netReturnPct >= profitTarget;
        const hitStopLoss = netReturnPct <= -stopLoss;
        const badForecast = forecast > 0.5 - EXIT_THRESHOLD;
        const shouldExit = hitProfitTarget || hitStopLoss || badForecast;

        if (shouldExit) {
          try {
            const salePrice = ns.stock.sellShort(symbol, shortShares);
            if (salePrice > 0) {
              const profit = (shortPrice - salePrice) * shortShares - 2 * COMMISSION;
              totalProfit += profit;
              tradesExecuted++;
              actionsThisCycle++;

              if (profit > biggestWin) biggestWin = profit;
              if (profit < biggestLoss) biggestLoss = profit;

              const reason = hitProfitTarget ? "PROFIT TARGET" : hitStopLoss ? "STOP LOSS" : "FORECAST";
              ns.print(
                `✓ CLOSE SHORT ${symbol}: ${formatMoney(ns, shortShares, "0.0a")} @ ${formatMoney(
                  ns,
                  salePrice,
                  "$0.00a",
                )}`,
              );
              ns.print(
                `  Reason: ${reason} | Net Return: ${(netReturnPct * 100).toFixed(2)}% | Profit: ${formatMoney(
                  ns,
                  profit,
                  "$0.00a",
                )}`,
              );
            }
          } catch {
            // Short access not available - disable shorts
            canShort = false;
            ns.print("⚠ Short positions not available (requires BitNode-8 or Source-File 8 Level 2)");
          }
        }
      }
    }

    // Second pass: Look for new entry opportunities
    const portfolioValue = calculatePortfolioValue(ns, hudElement);
    let availableCash = ns.getServerMoneyAvailable("home");
    const currentTotalCapital = portfolioValue + availableCash;
    const maxPositionValue = currentTotalCapital * MAX_POSITION_SIZE;

    // Track current positions dynamically within the loop
    let currentPositions = symbols.filter((s) => {
      const [longShares, , shortShares] = ns.stock.getPosition(s);
      return longShares > 0 || shortShares > 0;
    }).length;

    for (const symbol of symbols) {
      if (currentPositions >= maxStocks) break;

      const forecast = ns.stock.getForecast(symbol);
      const [longShares, , shortShares] = ns.stock.getPosition(symbol);

      // Skip if we already have a position
      if (longShares > 0 || shortShares > 0) continue;

      const askPrice = ns.stock.getAskPrice(symbol);
      const bidPrice = ns.stock.getBidPrice(symbol);
      const maxShares = ns.stock.getMaxShares(symbol);

      // Check for long opportunity
      if (forecast > LONG_THRESHOLD) {
        const confidence = forecast - 0.5;
        const positionSize = Math.min(maxPositionValue * (confidence * 4), maxPositionValue);
        const sharesToBuy = Math.min(
          Math.floor(positionSize / askPrice),
          Math.floor((availableCash - COMMISSION) / askPrice),
          maxShares,
        );

        if (sharesToBuy > 0) {
          const purchasePrice = ns.stock.buyStock(symbol, sharesToBuy);
          if (purchasePrice > 0) {
            const totalCost = sharesToBuy * purchasePrice + COMMISSION;
            availableCash -= totalCost;
            currentPositions++;
            tradesExecuted++;
            actionsThisCycle++;

            ns.print(
              `✓ BUY LONG ${symbol}: ${formatMoney(ns, sharesToBuy, "0.0a")} @ ${formatMoney(
                ns,
                purchasePrice,
                "$0.00a",
              )}`,
            );
            ns.print(
              `  Forecast: ${(forecast * 100).toFixed(1)}% | Confidence: ${(confidence * 100).toFixed(
                1,
              )}% | Cost: ${formatMoney(ns, totalCost, "$0.00a")}`,
            );
            ns.print(`  Positions: ${currentPositions}/${maxStocks}`);
          }
        }
      }
      // Check for short opportunity (shorts open at bidPrice in Bitburner)
      else if (forecast < SHORT_THRESHOLD && canShort) {
        const confidence = 0.5 - forecast;
        const positionSize = Math.min(maxPositionValue * (confidence * 4), maxPositionValue);
        const sharesToShort = Math.min(
          Math.floor(positionSize / bidPrice),
          Math.floor((availableCash - COMMISSION) / bidPrice),
          maxShares,
        );

        if (sharesToShort > 0) {
          try {
            const purchasePrice = ns.stock.buyShort(symbol, sharesToShort);
            if (purchasePrice > 0) {
              const totalCost = sharesToShort * purchasePrice + COMMISSION;
              availableCash -= totalCost;
              currentPositions++;
              tradesExecuted++;
              actionsThisCycle++;

              ns.print(
                `✓ SHORT ${symbol}: ${formatMoney(ns, sharesToShort, "0.0a")} @ ${formatMoney(
                  ns,
                  purchasePrice,
                  "$0.00a",
                )}`,
              );
              ns.print(
                `  Forecast: ${(forecast * 100).toFixed(1)}% | Confidence: ${(confidence * 100).toFixed(
                  1,
                )}% | Cost: ${formatMoney(ns, totalCost, "$0.00a")}`,
              );
              ns.print(`  Positions: ${currentPositions}/${maxStocks}`);
            }
          } catch {
            // Short access not available - disable shorts and continue with longs only
            canShort = false;
            ns.print("⚠ Short positions not available (requires BitNode-8 or Source-File 8 Level 2)");
            ns.print("  Continuing with long positions only...");
          }
        }
      }
    }

    if (actionsThisCycle === 0) {
      ns.print("No trading opportunities this cycle.");
    }

    // Display comprehensive portfolio summary
    displayAdvancedSummary(ns, totalProfit, tradesExecuted, biggestWin, biggestLoss);

    await ns.sleep(refreshRate);
  }
}

function calculatePortfolioValue(ns: NS, hudElement: HTMLElement | null): number {
  const symbols = ns.stock.getSymbols();
  let totalValue = 0;

  for (const symbol of symbols) {
    const [longShares, , shortShares] = ns.stock.getPosition(symbol);
    const askPrice = ns.stock.getAskPrice(symbol);
    const bidPrice = ns.stock.getBidPrice(symbol);

    if (longShares > 0) {
      totalValue += longShares * bidPrice;
    }
    if (shortShares > 0) {
      totalValue += shortShares * askPrice;
    }
  }

  if (hudElement) hudElement.innerText = ns.format.money(totalValue);

  return totalValue;
}

function displayAdvancedSummary(
  ns: NS,
  totalProfit: number,
  tradesExecuted: number,
  biggestWin: number,
  biggestLoss: number,
): void {
  const symbols = ns.stock.getSymbols();
  let portfolioValue = 0;
  let invested = 0;
  let longPositions = 0;
  let shortPositions = 0;

  for (const symbol of symbols) {
    const [longShares, longPrice, shortShares, shortPrice] = ns.stock.getPosition(symbol);
    const askPrice = ns.stock.getAskPrice(symbol);
    const bidPrice = ns.stock.getBidPrice(symbol);

    if (longShares > 0) {
      longPositions++;
      portfolioValue += longShares * bidPrice;
      invested += longShares * longPrice;
    }
    if (shortShares > 0) {
      shortPositions++;
      portfolioValue += shortShares * askPrice;
      invested += shortShares * shortPrice;
    }
  }

  const cash = ns.getServerMoneyAvailable("home");
  const totalCapital = portfolioValue + cash;
  const unrealizedProfit = portfolioValue - invested;

  ns.print(`\n${"═".repeat(70)}`);
  ns.print("PORTFOLIO SUMMARY");
  ns.print("─".repeat(70));
  ns.print(`Positions: ${longPositions} long / ${shortPositions} short`);
  ns.print(`Portfolio Value: ${formatMoney(ns, portfolioValue, "$0.00a")}`);
  ns.print(`Available Cash: ${formatMoney(ns, cash, "$0.00a")}`);
  ns.print(`Total Capital: ${formatMoney(ns, totalCapital, "$0.00a")}`);
  ns.print("─".repeat(70));
  ns.print(
    `Unrealized P/L: ${formatMoney(ns, unrealizedProfit, "$0.00a")} (${
      invested > 0 ? ((unrealizedProfit / invested) * 100).toFixed(2) : "0.00"
    }%)`,
  );
  ns.print(`Realized P/L: ${formatMoney(ns, totalProfit, "$0.00a")}`);
  ns.print(`Total Trades: ${tradesExecuted}`);
  if (tradesExecuted > 0) {
    ns.print(
      `Best Trade: ${biggestWin > 0 ? formatMoney(ns, biggestWin, "$0.00a") : "$0.00 (no profitable trades yet)"}`,
    );
    ns.print(`Worst Trade: ${formatMoney(ns, biggestLoss, "$0.00a")}`);
  }
  ns.print("═".repeat(70));
}

function initializeHud(): HTMLElement | null {
  const d = globalThis["document"];
  let htmlDisplay = d.getElementById("stock-display-1");
  if (htmlDisplay !== null) return htmlDisplay;

  const hook0 = d.getElementById("overview-extra-hook-0");
  const customElements = hook0?.parentElement?.parentElement;
  if (!customElements || !customElements.parentElement) return null;

  const stockValueTracker = customElements.cloneNode(true) as HTMLElement;
  stockValueTracker.querySelectorAll("p > p").forEach((el) => el.parentElement?.removeChild(el));
  stockValueTracker.querySelectorAll("p").forEach((el, i) => {
    el.id = `stock-display-${i}`;
  });

  htmlDisplay = stockValueTracker.querySelector("#stock-display-1");
  const labelEl = stockValueTracker.querySelectorAll("p")[0];
  if (labelEl) labelEl.innerText = "Stock";
  if (htmlDisplay) htmlDisplay.innerText = "$0.000 ";

  customElements.parentElement.insertBefore(stockValueTracker, customElements.parentElement.childNodes[2]);
  return htmlDisplay;
}
