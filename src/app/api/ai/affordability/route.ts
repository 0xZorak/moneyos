import { NextResponse } from "next/server";

interface Goal {
  name?: string;
  targetAmountMinor: number;
  savedAmountMinor: number;
}

export async function POST(req: Request) {
  try {
    const { item, price, balance, goal } = await req.json() as {
      item: string;
      price: number;
      balance: number;
      goal: Goal | null;
    };

    const deepseekKey = process.env.DEEPSEEK_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    const goalText = goal
      ? `Goal: "${goal.name || "Savings Goal"}" — $${(goal.savedAmountMinor / 100).toFixed(2)} saved of $${(goal.targetAmountMinor / 100).toFixed(2)} target.`
      : "No active savings goal configured.";

    const systemPrompt = `You are a crypto-native financial AI advisor. A user wants to check if they can afford a purchase.
---
[ITEM]: ${item || "Unspecified"}
[PRICE]: $${price ? price.toFixed(2) : "0.00"}
[PORTFOLIO BALANCE]: $${balance ? balance.toFixed(2) : "0.00"}
[SAVINGS GOAL]: ${goalText}
---
Respond ONLY with a valid JSON object (no markdown, no backticks) matching this exact shape:
{
  "decisionLabel": "Highly Affordable" | "Affordable" | "Caution Recommended" | "Postpone Recommended" | "Not Advisable",
  "decisionScore": <integer 0-100 where 100 = definitely afford, 0 = definitely cannot>,
  "portfolioImpact": "<1-2 sentences about how this purchase affects their wallet holdings>",
  "goalProgression": "<1-2 sentences about how this purchase affects their savings goal>",
  "recommendations": ["<tactical step 1>", "<tactical step 2>", "<tactical step 3>"]
}`;

    let reply = "";

    // 1. Try DeepSeek first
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
            messages: [{ role: "user", content: systemPrompt }],
            temperature: 0.3,
            response_format: { type: "json_object" }
          })
        });
        if (response.ok) {
          const data = await response.json();
          reply = data?.choices?.[0]?.message?.content || "";
        }
      } catch (e) {
        console.error("DeepSeek affordability failed", e);
      }
    }

    // 2. Fallback to Gemini
    if (!reply && geminiKey) {
      try {
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`;
        const response = await fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt }] }],
            generationConfig: { temperature: 0.3, responseMimeType: "application/json" }
          })
        });
        if (response.ok) {
          const data = await response.json();
          reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        }
      } catch (e) {
        console.error("Gemini affordability failed", e);
      }
    }

    // 3. Parse and return structured response
    if (reply) {
      try {
        const jsonStr = reply.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/, "").trim();
        const parsed = JSON.parse(jsonStr);
        if (parsed.decisionLabel && typeof parsed.decisionScore === "number") {
          return NextResponse.json({ result: parsed });
        }
      } catch (e) {
        console.error("Failed to parse affordability JSON", e, reply);
      }
    }

    // 4. Offline fallback — deterministic heuristic
    const pct = balance > 0 ? (price / balance) * 100 : 100;
    let decisionLabel = "Highly Affordable";
    let decisionScore = 90;
    if (pct > 80) { decisionLabel = "Not Advisable"; decisionScore = 10; }
    else if (pct > 50) { decisionLabel = "Postpone Recommended"; decisionScore = 30; }
    else if (pct > 30) { decisionLabel = "Caution Recommended"; decisionScore = 55; }
    else if (pct > 15) { decisionLabel = "Affordable"; decisionScore = 72; }

    return NextResponse.json({
      result: {
        decisionLabel,
        decisionScore,
        portfolioImpact: `This purchase represents ${pct.toFixed(1)}% of your $${balance.toFixed(2)} portfolio. ${pct > 30 ? "Consider liquidating a portion of stablecoins rather than volatile assets." : "Your remaining reserves should remain healthy after this purchase."}`,
        goalProgression: goal
          ? `Spending $${price.toFixed(2)} will reduce funds that could accelerate your "${goal.name || "active"}" savings goal. ${pct > 20 ? "Consider delaying until after the next milestone." : "Impact on your goal should be minimal."}`
          : "No active savings goal is affected by this purchase.",
        recommendations: [
          "Fund this purchase using stablecoin reserves (USDC/USDT) to avoid triggering taxable ETH liquidation.",
          "Check gas fees before executing any token swaps required to pool funds.",
          "Wait 24–48 hours to confirm the purchase is a firm commitment before proceeding."
        ]
      }
    });
  } catch (error) {
    const err = error as Error;
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
