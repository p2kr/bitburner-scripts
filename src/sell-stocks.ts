import { NS } from '@ns';

export async function main(ns: NS) {
  // Parse command line flags: run sell-all.js --profitOnly
  const flags = ns.flags([['p', true]]);

  const profitOnly = flags.profitOnly;
  const COMMISSION = 100_000;
  let soldAnything = false;
  let totalTotalProfit = 0;

  const symbols = ns.stock.getSymbols();

  for (const sym of symbols) {
    const [sharesLong, avgPriceLong, sharesShort, avgPriceShort] = ns.stock.getPosition(sym);

    // Handle Long Positions (You sell at the Bid Price)
    if (sharesLong > 0) {
      const currentPrice = ns.stock.getBidPrice(sym);
      const profit = (currentPrice - avgPriceLong) * sharesLong - COMMISSION;

      if (!profitOnly || profit > 0) {
        const salePrice = ns.stock.sellStock(sym, sharesLong);
        if (salePrice > 0) {
          const actualProfit = (salePrice - avgPriceLong) * sharesLong - COMMISSION;
          totalTotalProfit += actualProfit;
          soldAnything = true;
          ns.tprint(`[SOLD LONG] ${sym}: ${sharesLong} shares | Profit: $${ns.format.number(actualProfit)}`);
        }
      }
    }

    // Handle Short Positions (You cover at the Ask Price)
    if (sharesShort > 0) {
      const currentPrice = ns.stock.getAskPrice(sym);
      const profit = (avgPriceShort - currentPrice) * sharesShort - COMMISSION;

      if (!profitOnly || profit > 0) {
        const salePrice = ns.stock.sellShort(sym, sharesShort);
        if (salePrice > 0) {
          const actualProfit = (avgPriceShort - salePrice) * sharesShort - COMMISSION;
          totalTotalProfit += actualProfit;
          soldAnything = true;
          ns.tprint(`[SOLD SHORT] ${sym}: ${sharesShort} shares | Profit: $${ns.format.number(actualProfit)}`);
        }
      }
    }
  }

  if (soldAnything) {
    ns.tprint(`--- Operation Complete | Total Net Profit: $${ns.format.number(totalTotalProfit)} ---`);
  } else {
    ns.tprint('No shares sold. (Portfolio empty or no profitable positions found)');
  }
}
