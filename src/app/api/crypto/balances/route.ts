import { NextResponse } from "next/server";

const EXPLORER_CONFIGS: Record<number, { apiUrl: string; keyEnv: string; name: string }> = {
  1:     { apiUrl: "https://api.etherscan.io/api",     keyEnv: "ETHERSCAN_API_KEY",   name: "Ethereum" },
  56:    { apiUrl: "https://api.bscscan.com/api",      keyEnv: "BSCSCAN_API_KEY",     name: "Binance Smart Chain" },
  137:   { apiUrl: "https://api.polygonscan.com/api",  keyEnv: "POLYGONSCAN_API_KEY", name: "Polygon" },
  8453:  { apiUrl: "https://api.basescan.org/api",     keyEnv: "BASESCAN_API_KEY",    name: "Base" },
  42161: { apiUrl: "https://api.arbiscan.io/api",      keyEnv: "ARBISCAN_API_KEY",    name: "Arbitrum" },
};

interface TokenBalance {
  contractAddress: string;
  symbol: string;
  name: string;
  decimals: string;
  balance: string; // raw string balance from explorer
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const address = searchParams.get("address");
  const chainIdParam = searchParams.get("chainId");

  if (!address || !chainIdParam) {
    return NextResponse.json({ error: "Missing address or chainId" }, { status: 400 });
  }

  const chainId = parseInt(chainIdParam, 10);
  const config = EXPLORER_CONFIGS[chainId] || EXPLORER_CONFIGS[1];
  const apiKey = process.env[config.keyEnv] || "";

  if (!apiKey) {
    return NextResponse.json({ error: `${config.keyEnv} not configured`, transactions: [] }, { status: 400 });
  }

  try {
    const keyParam = apiKey ? `&apikey=${apiKey}` : "";
    
    // 1. Fetch normal (ETH) transactions
    const txUrl = `${config.apiUrl}?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&sort=desc&page=1&offset=50${keyParam}`;
    
    // 2. Fetch ERC-20 token transfer history to discover all tokens held
    const tokenTxUrl = `${config.apiUrl}?module=account&action=tokentx&address=${address}&startblock=0&endblock=99999999&sort=desc&page=1&offset=100${keyParam}`;
    
    // 3. Fetch native token balance
    const nativeBalUrl = `${config.apiUrl}?module=account&action=balance&address=${address}&tag=latest${keyParam}`;

    const [txRes, tokenTxRes, nativeBalRes] = await Promise.all([
      fetch(txUrl, { next: { revalidate: 30 } }),
      fetch(tokenTxUrl, { next: { revalidate: 30 } }),
      fetch(nativeBalUrl, { next: { revalidate: 30 } }),
    ]);

    const [txData, tokenTxData, nativeBalData] = await Promise.all([
      txRes.json(),
      tokenTxRes.json(),
      nativeBalRes.json(),
    ]);

    const normalTxs = txData.status === "1" && Array.isArray(txData.result) ? txData.result : [];
    const tokenTxs = tokenTxData.status === "1" && Array.isArray(tokenTxData.result) ? tokenTxData.result : [];
    const nativeBalanceRaw = nativeBalData.status === "1" ? nativeBalData.result : "0";

    // 4. Discover unique token contract addresses from transfer history
    const seenContracts = new Map<string, { symbol: string; name: string; decimals: string }>();
    for (const tx of tokenTxs) {
      if (tx.contractAddress && !seenContracts.has(tx.contractAddress.toLowerCase())) {
        seenContracts.set(tx.contractAddress.toLowerCase(), {
          symbol: tx.tokenSymbol || "",
          name: tx.tokenName || "",
          decimals: tx.tokenDecimal || "18",
        });
      }
    }

    // 5. Fetch actual live balance for each discovered token (parallel)
    const balancePromises = Array.from(seenContracts.entries()).map(async ([contractAddress, meta]) => {
      try {
        const balUrl = `${config.apiUrl}?module=account&action=tokenbalance&contractaddress=${contractAddress}&address=${address}&tag=latest${keyParam}`;
        const res = await fetch(balUrl, { next: { revalidate: 30 } });
        const data = await res.json();
        const rawBalance = data.status === "1" ? data.result : "0";
        
        return {
          contractAddress,
          symbol: meta.symbol,
          name: meta.name,
          decimals: meta.decimals,
          balance: rawBalance,
        } satisfies TokenBalance;
      } catch {
        return null;
      }
    });

    const balanceResults = (await Promise.all(balancePromises)).filter(Boolean) as TokenBalance[];

    // Filter out zero balances
    const tokenBalances = balanceResults.filter(t => {
      const decimals = parseInt(t.decimals) || 18;
      const humanBalance = parseFloat(t.balance) / Math.pow(10, decimals);
      return humanBalance > 0.0001; // dust threshold
    });

    return NextResponse.json({
      chainId,
      chainName: config.name,
      address,
      nativeBalance: nativeBalanceRaw,
      normalTxs,
      tokenTxs,
      tokenBalances,
    });
  } catch (err) {
    const error = err as Error;
    return NextResponse.json({ error: error.message, transactions: [] }, { status: 500 });
  }
}
