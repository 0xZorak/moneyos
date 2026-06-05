import { NextResponse } from "next/server";

interface TokenHolding {
  symbol: string;
  name: string;
  amount: number;
  priceUSD: number;
  chain: string;
  chainName: string;
}

interface NormalizedTransaction {
  id: string;
  date: string;
  description: string;
  amountMinor: number;
  category: string;
  status: "confirmed" | "uncertain";
}

export async function POST(req: Request) {
  try {
    const { address, transactions, portfolio } = await req.json();

    const deepseekKey = process.env.DEEPSEEK_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    const ledgerText = transactions && transactions.length > 0
      ? transactions.slice(0, 15).map((t: NormalizedTransaction) => 
          `Date: ${t.date} | Desc: ${t.description} | Cat: ${t.category} | Amt: ${t.amountMinor > 0 ? "+" : ""}${(t.amountMinor / 100).toFixed(2)} USD`
        ).join("\n")
      : "No transactions recorded.";

    const balancesText = portfolio && portfolio.length > 0
      ? portfolio.map((t: TokenHolding) => 
          `- ${t.symbol} (${t.name}) on ${t.chainName}: ${t.amount} ($${(t.amount * t.priceUSD).toFixed(2)})`
        ).join("\n")
      : "No balances found.";

    const systemPrompt = `You are a crypto-native financial AI analyst. Analyze this user's EVM wallet portfolio:
---
[WALLET ADDRESS]: ${address || "Unknown"}
[BALANCES]:
${balancesText}
[LEDGER TRANSACTIONS]:
${ledgerText}
---
Generate exactly 2 behavioral/portfolio insights for this wallet.
Return a JSON object with an "insights" key containing an array of exactly 2 items. Each item must match this structure:
{
  "id": "unique-slug-1",
  "eyebrow": "e.g. YIELD WARNING, TRADING FREQUENCY, GAS AUDIT, PORTFOLIO BIAS",
  "title": "A short compelling title",
  "body": "A detailed 1-2 sentence explanation of the pattern, potential issues, or suggestions.",
  "tone": "emerald" or "amber" or "neutral",
  "value": "A short metrics value or percentage, e.g. '8.2% APY', 'High Gas', '74% ETH'"
}
Do not write any markdown formatting (like \`\`\`json) or other text besides valid JSON.`;

    let reply = "";

    // 1. Try DeepSeek API first if key exists
    if (deepseekKey) {
      try {
        const response = await fetch("https://api.deepseek.com/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${deepseekKey}`
          },
          body: JSON.stringify({
            model: "deepseek-chat",
            messages: [
              { role: "user", content: systemPrompt }
            ],
            temperature: 0.3,
            response_format: { type: "json_object" }
          })
        });

        if (response.ok) {
          const data = await response.json();
          reply = data?.choices?.[0]?.message?.content || "";
        }
      } catch (e) {
        console.error("DeepSeek API failed, falling back to Gemini", e);
      }
    }

    // 2. Fallback to Gemini if DeepSeek key missing or failed
    if (!reply && geminiKey) {
      try {
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`;
        const response = await fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: systemPrompt }]
              }
            ],
            generationConfig: {
              temperature: 0.3,
              responseMimeType: "application/json"
            }
          })
        });

        if (response.ok) {
          const data = await response.json();
          reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        }
      } catch (e) {
        console.error("Gemini API failed", e);
      }
    }

    // 3. Parse reply
    if (reply) {
      try {
        let jsonStr = reply.trim();
        if (jsonStr.startsWith("```")) {
          jsonStr = jsonStr.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
        }
        const parsed = JSON.parse(jsonStr);
        if (parsed.insights && Array.isArray(parsed.insights) && parsed.insights.length >= 2) {
          return NextResponse.json({ insights: parsed.insights.slice(0, 2) });
        }
      } catch (e) {
        console.error("Error parsing AI signals JSON", e, reply);
      }
    }

    // 4. Fallback default insights if no API or parsing failed
    const fallbackInsights = [
      {
        id: "gas-fee-alert",
        eyebrow: "GAS OPTIMIZATION",
        title: "Potential Gas Savings Found",
        body: "Your transaction history shows gas spending across Ethereum and L2 chains. Consolidating activities on Arbitrum or Base could save gas fees.",
        tone: "neutral",
        value: "Gas Saver"
      },
      {
        id: "portfolio-concentration",
        eyebrow: "PORTFOLIO SPREAD",
        title: "EVM Asset Spread",
        body: `Analyzing balances across ${portfolio?.length || 0} active assets shows your main holdings are denominated in USD. Keep monitoring yields.`,
        tone: "emerald",
        value: "Balanced"
      }
    ];

    return NextResponse.json({ insights: fallbackInsights });
  } catch (error) {
    const err = error as Error;
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
