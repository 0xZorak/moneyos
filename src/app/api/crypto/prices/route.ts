import { NextResponse } from "next/server";

const TOKEN_IDS = [
  "ethereum",
  "usd-coin",
  "tether",
  "arbitrum",
  "matic-network",
  "aerodrome-finance",
  "bitcoin",
  "wrapped-bitcoin",
].join(",");

export async function GET() {
  try {
    // Fetch prices in BOTH usd and ngn simultaneously
    const [priceRes, ngnRateRes] = await Promise.all([
      fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${TOKEN_IDS}&vs_currencies=usd,ngn`,
        {
          next: { revalidate: 60 },
          headers: {
            Accept: "application/json",
            ...(process.env.COINGECKO_API_KEY
              ? { "x-cg-demo-api-key": process.env.COINGECKO_API_KEY }
              : {}),
          },
        }
      ),
      // Fallback: also get USD/NGN rate from exchangerate-api (free, no key needed)
      fetch("https://open.er-api.com/v6/latest/USD", { next: { revalidate: 3600 } }),
    ]);

    if (!priceRes.ok) throw new Error(`CoinGecko returned ${priceRes.status}`);

    const data = await priceRes.json();

    // Get NGN rate - prefer CoinGecko's own NGN price for ETH, fallback to exchange rate API
    let usdToNgn = 1600; // sensible current fallback
    if (data.ethereum?.ngn && data.ethereum?.usd) {
      // Derive NGN rate from ETH price in both currencies
      usdToNgn = Math.round(data.ethereum.ngn / data.ethereum.usd);
    } else if (ngnRateRes.ok) {
      const rateData = await ngnRateRes.json();
      usdToNgn = rateData?.rates?.NGN ?? 1600;
    }

    const prices = {
      ethereum:          data.ethereum?.usd ?? 0,
      "usd-coin":        data["usd-coin"]?.usd ?? 1,
      tether:            data.tether?.usd ?? 1,
      arbitrum:          data.arbitrum?.usd ?? 0,
      "matic-network":   data["matic-network"]?.usd ?? 0,
      "aerodrome-finance": data["aerodrome-finance"]?.usd ?? 0,
      bitcoin:           data.bitcoin?.usd ?? 0,
      "wrapped-bitcoin": data["wrapped-bitcoin"]?.usd ?? 0,
    };

    return NextResponse.json({ prices, usdToNgn, timestamp: Date.now() });
  } catch (err) {
    const error = err as Error;
    return NextResponse.json({
      prices: {
        ethereum: 3200,
        "usd-coin": 1,
        tether: 1,
        arbitrum: 0.85,
        "matic-network": 0.45,
        "aerodrome-finance": 0.18,
        bitcoin: 68000,
        "wrapped-bitcoin": 68000,
      },
      usdToNgn: 1600,
      timestamp: Date.now(),
      fallback: true,
      error: error.message,
    });
  }
}
