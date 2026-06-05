import { NextResponse } from "next/server";

const ZERION_BASE = "https://api.zerion.io/v1";

function zerionAuthHeader(): string {
  const key = process.env.ZERION_API_KEY ?? "";
  // Zerion uses HTTP Basic auth with the API key as username and empty password
  const encoded = Buffer.from(`${key}:`).toString("base64");
  return `Basic ${encoded}`;
}

export interface ZerionPosition {
  symbol: string;
  name: string;
  amount: number;
  priceUSD: number;
  valueUSD: number;
  chain: string;
  chainName: string;
  logo: string | null;
  /** e.g. "wallet" | "deposit" | "staked" | "loan" | "locked" | "reward" */
  positionType: string;
  /** Zerion fungible id (useful for deduplication) */
  fungibleId: string;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const address = searchParams.get("address");

  if (!address) {
    return NextResponse.json({ error: "Missing address" }, { status: 400 });
  }

  const apiKey = process.env.ZERION_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "ZERION_API_KEY not configured", positions: [] },
      { status: 400 }
    );
  }

  try {
    const url = new URL(`${ZERION_BASE}/wallets/${address}/positions/`);
    url.searchParams.set("filter[position_types]", "wallet,deposit,staked,locked,reward");
    url.searchParams.set("sort", "-value");
    url.searchParams.set("page[size]", "100");
    // Include prices in the response
    url.searchParams.set("currency", "usd");

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: zerionAuthHeader(),
        Accept: "application/json",
      },
      next: { revalidate: 30 },
    });

    // 202 = wallet is being indexed — return empty with a flag
    if (res.status === 202) {
      return NextResponse.json({ positions: [], indexing: true });
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error(`Zerion /positions/ error ${res.status}:`, errText);
      return NextResponse.json(
        { error: `Zerion API returned ${res.status}`, positions: [] },
        { status: res.status }
      );
    }

    const json = await res.json();
    const data: unknown[] = json?.data ?? [];

    const positions: ZerionPosition[] = [];

    for (const item of data) {
      const record = item as Record<string, unknown>;
      const attrs = record.attributes as Record<string, unknown> | null;
      if (!attrs) continue;

      const fungibleInfo = attrs.fungible_info as Record<string, unknown> | null;
      const quantity = attrs.quantity as Record<string, unknown> | null;
      const value = attrs.value as number | null;
      const price = attrs.price as number | null;
      const positionType = (attrs.position_type as string) ?? "wallet";

      const symbol: string = (fungibleInfo?.symbol as string) ?? "";
      const name: string = (fungibleInfo?.name as string) ?? symbol;
      const amount = parseFloat((quantity?.float as string | number | null)?.toString() ?? "0");

      if (!symbol || amount < 1e-9) continue;

      // icon
      const implementations = fungibleInfo?.implementations as unknown[] | null;
      let logo: string | null = null;
      if (Array.isArray(implementations) && implementations.length > 0) {
        const impl = implementations[0] as Record<string, unknown>;
        logo = (impl?.icon as Record<string, unknown>)?.url as string | null ?? null;
      }
      // Also check top-level icon
      if (!logo && fungibleInfo?.icon) {
        const iconObj = fungibleInfo.icon as Record<string, unknown>;
        logo = (iconObj.url as string | null) ?? null;
      }

      // Chain / relationship
      const relationships = record.relationships as Record<string, unknown> | null;
      const chainRel = (relationships?.chain as Record<string, unknown> | null)?.data as Record<string, unknown> | null;
      const chainId = (chainRel?.id as string) ?? "ethereum";

      const CHAIN_NAMES: Record<string, string> = {
        ethereum: "Ethereum",
        arbitrum: "Arbitrum",
        base: "Base",
        polygon: "Polygon",
        "binance-smart-chain": "Binance Smart Chain",
        optimism: "Optimism",
        avalanche: "Avalanche",
        solana: "Solana",
        fantom: "Fantom",
        linea: "Linea",
      };
      const chainName = CHAIN_NAMES[chainId] ?? chainId;

      const fungibleId = (fungibleInfo?.implementations as unknown[])?.[0] !== undefined
        ? `${symbol}-${chainId}`
        : `${symbol}-${chainId}`;

      positions.push({
        symbol,
        name,
        amount,
        priceUSD: price ?? 0,
        valueUSD: value ?? amount * (price ?? 0),
        chain: chainId,
        chainName,
        logo,
        positionType,
        fungibleId,
      });
    }

    // Also pull overall portfolio totals for reference
    const links = json?.links as Record<string, unknown> | null;

    return NextResponse.json({
      positions,
      total: positions.length,
      nextPage: (links?.next as string | null) ?? null,
    });
  } catch (err) {
    const error = err as Error;
    console.error("Zerion portfolio fetch failed:", error.message);
    return NextResponse.json(
      { error: error.message, positions: [] },
      { status: 500 }
    );
  }
}
