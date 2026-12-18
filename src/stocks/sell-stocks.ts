import { NS } from "@ns";

export async function main(ns: NS) {
  // Usage: run sell-all.js --profitOnly (or -p)
  const flags = ns.flags([
    ["profitOnly", false],
    ["p", false],
  ]);

  const profitOnly = Boolean(flags.profitOnly || flags.p);
  const commission = ns.stock.getConstants().StockMarketCommission;
  let soldAnything = false;
  let totalNetProfit = 0;

  for (const sym of ns.stock.getSymbols()) {
    const [sharesLong, avgPriceLong, sharesShort, avgPriceShort] = ns.stock.getPosition(sym);

    // Handle Long Positions
    if (sharesLong > 0) {
      const netGain = ns.stock.getSaleGain(sym, sharesLong, "L");
      const costBasis = sharesLong * avgPriceLong;
      const estimatedProfit = netGain - costBasis;

      if (!profitOnly || estimatedProfit > 0) {
        const salePrice = ns.stock.sellStock(sym, sharesLong);
        if (salePrice > 0) {
          const actualProfit = (salePrice - avgPriceLong) * sharesLong - commission;
          totalNetProfit += actualProfit;
          soldAnything = true;
          ns.tprint(
            `[SOLD LONG] ${sym}: ${ns.format.number(sharesLong, 0)} shares | Net Profit: $${ns.format.number(
              actualProfit,
            )}`,
          );
        }
      }
    }

    // Handle Short Positions
    if (sharesShort > 0) {
      const netGain = ns.stock.getSaleGain(sym, sharesShort, "S");
      const costBasis = sharesShort * avgPriceShort;
      const estimatedProfit = netGain - costBasis;

      if (!profitOnly || estimatedProfit > 0) {
        const salePrice = ns.stock.sellShort(sym, sharesShort);
        if (salePrice > 0) {
          const actualProfit = (avgPriceShort - salePrice) * sharesShort - commission;
          totalNetProfit += actualProfit;
          soldAnything = true;
          ns.tprint(
            `[SOLD SHORT] ${sym}: ${ns.format.number(sharesShort, 0)} shares | Net Profit: $${ns.format.number(
              actualProfit,
            )}`,
          );
        }
      }
    }
  }

  if (soldAnything) {
    ns.tprint(`--- Operation Complete | Total Net Profit: $${ns.format.number(totalNetProfit)} ---`);
  } else {
    ns.tprint("No shares sold. (Portfolio empty or no profitable positions found)");
  }
}
