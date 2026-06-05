import { NextResponse } from "next/server";

interface TokenHolding {
  symbol: string;
  amount: number;
  priceUSD: number;
  chainName: string;
}

export async function POST(req: Request) {
  try {
    const { address, portfolio, transactions, activeGoal } = await req.json() as {
      address: string;
      portfolio: TokenHolding[];
      transactions: { amountMinor: number; category: string; date: string }[];
      activeGoal?: { name: string; targetAmountMinor: number; savedAmountMinor: number; deadlineDate: string } | null;
    };

    const deepseekKey = process.env.DEEPSEEK_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    const totalUSD = portfolio.reduce((s, t) => s + t.amount * t.priceUSD, 0);
    const stableUSD = portfolio
      .filter(t => ["USDC", "USDT"].includes(t.symbol))
      .reduce((s, t) => s + t.amount * t.priceUSD, 0);
    const stableRatio = totalUSD > 0 ? (stableUSD / totalUSD) * 100 : 0;
    const txCount = transactions.length;
    const outflows = transactions.filter(t => t.amountMinor < 0).reduce((s, t) => s + Math.abs(t.amountMinor), 0);

    const portfolioText = portfolio.length > 0
      ? portfolio.map(t => `- ${t.symbol} on ${t.chainName}: ${t.amount.toFixed(4)} ($${(t.amount * t.priceUSD).toFixed(2)})`).join("\n")
      : "No holdings detected.";

    const goalText = activeGoal
      ? `Active Savings Goal: "${activeGoal.name}"
Target Amount: $${(activeGoal.targetAmountMinor / 100).toFixed(2)}
Currently Saved: $${(activeGoal.savedAmountMinor / 100).toFixed(2)}
Deadline: ${activeGoal.deadlineDate}`
      : "No active savings goals configured.";

    const systemPrompt = `You are a crypto-native financial health AI. Analyse this user's EVM wallet and active financial goal to return a portfolio health score and a prioritized portfolio recommendation.
---
[WALLET]: ${address}
[TOTAL PORTFOLIO USD]: $${totalUSD.toFixed(2)}
[STABLECOIN RATIO]: ${stableRatio.toFixed(1)}%
[TRANSACTION COUNT]: ${txCount}
[TOTAL OUTFLOWS (USD cents)]: ${outflows}
[HOLDINGS]:
${portfolioText}
---
[SAVINGS GOAL]:
${goalText}
---
Return ONLY a valid JSON object (no markdown, no backticks) with this exact shape:
{
  "score": <integer 0-100>,
  "label": "<one-word status e.g. Excellent, Strong, Steady, Fragile, Critical>",
  "diagnosis": "<1-2 sentences describing the overall portfolio health>",
  "strength": "<one key strength e.g. 'High stablecoin buffer'>",
  "weakness": "<one key weakness e.g. 'Low diversification'>",
  "tip": "<one concrete action to improve the score>",
  "priority": {
    "title": "<A short premium title for the prioritized recommendation based on their goal/portfolio. e.g. 'Boost Stablecoin Liquidity' or 'Savings Target At Risk' or 'Dynamic Milestones Achieved'>",
    "body": "<A detailed 1-2 sentence recommendation on what the user should prioritize today, referencing their portfolio balance and savings goal details if applicable>",
    "action": "<A short 2-3 word button label for the action to take, e.g. 'Optimize allocation', 'Rebalance assets', 'Modify goals'>"
  }
}`;

    let reply = "";

    if (deepseekKey) {
      try {
        const res = await fetch("https://api.deepseek.com/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${deepseekKey}` },
          body: JSON.stringify({
            model: "deepseek-chat",
            messages: [{ role: "user", content: systemPrompt }],
            temperature: 0.3,
            response_format: { type: "json_object" }
          })
        });
        if (res.ok) {
          const d = await res.json();
          reply = d?.choices?.[0]?.message?.content || "";
        }
      } catch (e) {
        console.error("DeepSeek health failed", e);
      }
    }

    if (!reply && geminiKey) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt }] }],
            generationConfig: { temperature: 0.3, responseMimeType: "application/json" }
          })
        });
        if (res.ok) {
          const d = await res.json();
          reply = d?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        }
      } catch (e) {
        console.error("Gemini health failed", e);
      }
    }

    if (reply) {
      try {
        const parsed = JSON.parse(reply.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/, "").trim());
        if (typeof parsed.score === "number") {
          return NextResponse.json({ health: parsed });
        }
      } catch (e) {
        console.error("Health parse failed", e);
      }
    }

    // Deterministic fallback
    let score = 50;
    let label = "Steady";
    if (totalUSD === 0) { score = 10; label = "Fragile"; }
    else if (stableRatio > 60) { score = 78; label = "Strong"; }
    else if (stableRatio > 30) { score = 62; label = "Steady"; }
    else if (stableRatio < 10 && totalUSD > 100) { score = 45; label = "Fragile"; }

    const priorityTitle = activeGoal 
      ? `Optimizing for ${activeGoal.name}` 
      : "Dynamic savings milestones met.";
    const priorityBody = activeGoal
      ? `Excellent progress! Saving surplus funds at a steady target towards your goal of ${activeGoal.name}.`
      : "Configure a goal to receive adaptive paced recommendations.";

    return NextResponse.json({
      health: {
        score,
        label,
        diagnosis: totalUSD === 0
          ? "No portfolio holdings detected. Connect your wallet and ensure API keys are configured."
          : `Portfolio value of $${totalUSD.toFixed(2)} with ${stableRatio.toFixed(0)}% in stablecoins. ${stableRatio < 20 ? "Heavy exposure to volatile assets." : "Good stablecoin buffer."}`,
        strength: stableRatio > 30 ? "Stablecoin buffer maintained" : txCount > 0 ? "Active on-chain presence" : "Wallet detected",
        weakness: stableRatio < 15 ? "High volatility exposure" : totalUSD < 100 ? "Low portfolio value" : "Limited diversification",
        tip: stableRatio < 30 ? "Convert 20-30% of ETH to USDC to build a stablecoin safety buffer." : "Consider spreading holdings across at least 2 chains.",
        priority: {
          title: priorityTitle,
          body: priorityBody,
          action: "Configure target parameters"
        }
      }
    });
  } catch (err) {
    const e = err as Error;
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
