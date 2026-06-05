import { NextResponse } from "next/server";

const ZERION_BASE = "https://api.zerion.io/v1";

function zerionAuthHeader(): string {
  const key = process.env.ZERION_API_KEY ?? "";
  const encoded = Buffer.from(`${key}:`).toString("base64");
  return `Basic ${encoded}`;
}

export interface ZerionTransaction {
  id: string;
  date: string;
  description: string;
  category: string;
  /** positive = in-flow, negative = out-flow, in USD cents */
  amountMinor: number;
  /** Raw USD value from Zerion */
  valueUSD: number;
  chain: string;
  chainName: string;
  status: "confirmed" | "pending" | "failed";
  hash: string;
  type: string;
}

const CHAIN_NAMES: Record<string, string> = {
  ethereum: "Ethereum",
  arbitrum: "Arbitrum",
  base: "Base",
  polygon: "Polygon",
  "binance-smart-chain": "Binance Smart Chain",
  optimism: "Optimism",
  avalanche: "Avalanche",
  solana: "Solana",
};

/** Map Zerion operation types to human-readable categories */
function mapCategory(operationType: string): string {
  const map: Record<string, string> = {
    send: "Transfer",
    receive: "Income",
    trade: "DeFi Swap",
    approve: "Approval",
    deposit: "DeFi Deposit",
    withdraw: "DeFi Withdraw",
    borrow: "DeFi Borrow",
    repay: "DeFi Repay",
    stake: "Staking",
    unstake: "Unstaking",
    claim: "Claim Reward",
    execute: "Smart Contract",
    deploy: "Contract Deploy",
  };
  return map[operationType] ?? "Other";
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const address = searchParams.get("address");
  const pageAfter = searchParams.get("page[after]") ?? null;
  const pageSize = parseInt(searchParams.get("page[size]") ?? "50", 10);

  if (!address) {
    return NextResponse.json({ error: "Missing address" }, { status: 400 });
  }

  const apiKey = process.env.ZERION_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "ZERION_API_KEY not configured", transactions: [] },
      { status: 400 }
    );
  }

  try {
    const url = new URL(`${ZERION_BASE}/wallets/${address}/transactions/`);
    url.searchParams.set("page[size]", String(Math.min(pageSize, 100)));
    url.searchParams.set("currency", "usd");
    if (pageAfter) {
      url.searchParams.set("page[after]", pageAfter);
    }

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: zerionAuthHeader(),
        Accept: "application/json",
      },
      next: { revalidate: 30 },
    });

    if (res.status === 202) {
      return NextResponse.json({ transactions: [], indexing: true });
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error(`Zerion /transactions/ error ${res.status}:`, errText);
      return NextResponse.json(
        { error: `Zerion API returned ${res.status}`, transactions: [] },
        { status: res.status }
      );
    }

    const json = await res.json();
    const data: unknown[] = json?.data ?? [];
    const links = json?.links as Record<string, unknown> | null;

    const transactions: ZerionTransaction[] = [];

    for (const item of data) {
      const record = item as Record<string, unknown>;
      const txId = record.id as string;
      const attrs = record.attributes as Record<string, unknown> | null;
      if (!attrs) continue;

      const relationships = record.relationships as Record<string, unknown> | null;
      const chainRel = (relationships?.chain as Record<string, unknown> | null)?.data as Record<string, unknown> | null;
      const chainId = (chainRel?.id as string) ?? "ethereum";
      const chainName = CHAIN_NAMES[chainId] ?? chainId;

      // Timestamp
      const minedAt = attrs.mined_at as string | null;
      const sentAt = attrs.sent_at as string | null;
      const dateStr = minedAt ?? sentAt ?? new Date().toISOString();
      const dateOnly = dateStr.split("T")[0];

      // Status
      const statusRaw = (attrs.status as string) ?? "confirmed";
      const status: ZerionTransaction["status"] =
        statusRaw === "pending" ? "pending" : statusRaw === "failed" ? "failed" : "confirmed";

      // Hash
      const hash = (attrs.hash as string) ?? txId;

      // Operation type
      const operationType = (attrs.operation_type as string) ?? "execute";
      const category = mapCategory(operationType);

      // Description from Zerion (if any)
      let description = (attrs.type as string) ?? operationType;

      // Transfers — build a readable description
      const transfers = attrs.transfers as unknown[] | null;
      let totalValueUSD = 0;
      let isInflow = false;

      if (Array.isArray(transfers) && transfers.length > 0) {
        const inTransfers = transfers.filter((t) => {
          const tt = t as Record<string, unknown>;
          return tt.direction === "in";
        });
        const outTransfers = transfers.filter((t) => {
          const tt = t as Record<string, unknown>;
          return tt.direction === "out";
        });

        // Figure out direction by value
        const inValue = inTransfers.reduce((sum: number, t) => {
          const tt = t as Record<string, unknown>;
          return sum + (parseFloat(String(tt.value ?? "0")) || 0);
        }, 0);
        const outValue = outTransfers.reduce((sum: number, t) => {
          const tt = t as Record<string, unknown>;
          return sum + (parseFloat(String(tt.value ?? "0")) || 0);
        }, 0);

        totalValueUSD = Math.max(inValue, outValue);
        isInflow = inValue >= outValue;

        // Build human description
        const allTransfers = transfers as Record<string, unknown>[];
        const firstTransfer = allTransfers[0];
        const fungible = firstTransfer?.fungible_info as Record<string, unknown> | null;
        const sym = (fungible?.symbol as string) ?? "";
        const qty = parseFloat(String((firstTransfer?.quantity as Record<string, unknown>)?.float ?? "0"));

        if (operationType === "send") {
          description = sym ? `Sent ${qty.toFixed(4)} ${sym}` : "Sent crypto";
        } else if (operationType === "receive") {
          description = sym ? `Received ${qty.toFixed(4)} ${sym}` : "Received crypto";
        } else if (operationType === "trade") {
          const inSym = inTransfers.length > 0
            ? ((inTransfers[0] as Record<string, unknown>)?.fungible_info as Record<string, unknown> | null)?.symbol as string ?? ""
            : "";
          const outSym = outTransfers.length > 0
            ? ((outTransfers[0] as Record<string, unknown>)?.fungible_info as Record<string, unknown> | null)?.symbol as string ?? ""
            : "";
          description = outSym && inSym ? `Swapped ${outSym} → ${inSym}` : "DeFi Swap";
        } else if (operationType === "deposit") {
          description = sym ? `Deposited ${qty.toFixed(4)} ${sym}` : "DeFi Deposit";
        } else if (operationType === "withdraw") {
          description = sym ? `Withdrew ${qty.toFixed(4)} ${sym}` : "DeFi Withdraw";
        } else if (operationType === "claim") {
          description = sym ? `Claimed ${qty.toFixed(4)} ${sym}` : "Claimed Reward";
        } else if (operationType === "stake") {
          description = sym ? `Staked ${qty.toFixed(4)} ${sym}` : "Staking";
        } else if (operationType === "unstake") {
          description = sym ? `Unstaked ${qty.toFixed(4)} ${sym}` : "Unstaking";
        } else if (operationType === "approve") {
          description = sym ? `Approved ${sym} spending` : "Token Approval";
        } else {
          description = category;
        }
      }

      // Fee in USD
      const fee = attrs.fee as Record<string, unknown> | null;
      const feeUSD = parseFloat(String(fee?.value ?? "0")) || 0;

      // For gas-only transactions (approve / execute with no value transfer)
      if (totalValueUSD === 0 && feeUSD > 0) {
        totalValueUSD = feeUSD;
        isInflow = false;
        if (operationType === "approve") {
          description = description || "Token Approval (Gas)";
        } else {
          description = description || "Smart Contract Execution";
        }
      }

      // Amount in minor units (USD cents)
      const amountMinor = Math.round(totalValueUSD * 100) * (isInflow ? 1 : -1);

      transactions.push({
        id: txId,
        date: dateOnly,
        description,
        category,
        amountMinor,
        valueUSD: totalValueUSD,
        chain: chainId,
        chainName,
        status,
        hash,
        type: operationType,
      });
    }

    return NextResponse.json({
      transactions,
      total: transactions.length,
      nextPage: (links?.next as string | null) ?? null,
    });
  } catch (err) {
    const error = err as Error;
    console.error("Zerion transactions fetch failed:", error.message);
    return NextResponse.json(
      { error: error.message, transactions: [] },
      { status: 500 }
    );
  }
}
