import { NextResponse } from "next/server";

interface TokenHolding {
  symbol: string;
  name: string;
  amount: number;
  priceUSD: number;
  chain: string;
  chainName: string;
  logo: string;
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
    const { message, transactions, health, goal, crypto } = await req.json();

    const geminiKey = process.env.GEMINI_API_KEY;
    const deepseekKey = process.env.DEEPSEEK_API_KEY;
    const openRouterKey = process.env.OPENROUTER_API_KEY;
    const openAIKey = process.env.OPENAI_API_KEY;

    if (!geminiKey && !deepseekKey && !openRouterKey && !openAIKey) {
      return NextResponse.json(
        {
          error: "MISSING_KEY",
          message: "Please configure GEMINI_API_KEY, DEEPSEEK_API_KEY, OPENAI_API_KEY, or OPENROUTER_API_KEY in your env settings to connect Wei-Agent to a live online AI model."
        },
        { status: 400 }
      );
    }

    // 1. Build a rich grounding context from actual parsed transactions
    const ledgerContext = transactions && transactions.length > 0
      ? transactions.map((t: NormalizedTransaction) => `Date: ${t.date} | Desc: ${t.description} | Cat: ${t.category} | Amt: ${t.amountMinor > 0 ? "+" : ""}${(t.amountMinor / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })}`).join("\n")
      : "No transactions loaded in the connected wallet.";
    // 2. Build a rich grounding context from connected EVM crypto wallets
    const cryptoContext = crypto
      ? `Connected Wallet: ${crypto.address}\nBalances:\n` +
        crypto.portfolio.map((t: TokenHolding) => `- ${t.symbol} (${t.name}) on ${t.chainName}: ${t.amount} ($${(t.amount * t.priceUSD).toLocaleString()})`).join("\n")
      : "No EVM web3 wallets are currently connected.";
    // 3. Format a system prompt with strict grounding guidelines
    const systemPrompt = `You are the Wei-Agent AI Financial Chief-of-Staff, a premium, privacy-first personal money advisor.
    Your primary role is to provide clear, actionable, and grounded financial insights to the user based on their connected EVM wallet transactions and web3 assets.

Here is the CURRENT deterministic user state:
---
[MONEY HEALTH SCORE]: ${health ? `${health.score}/100 - ${health.label}` : "Pending wallet connection"}
[HEALTH DIAGNOSIS]: ${health ? health.diagnosis : "N/A"}
[ACTIVE GOAL]: ${goal ? `${goal.title} (${goal.progressPercent}% saved)` : "None"}

[CONNECTED CRYPTO WALLET]:
${cryptoContext}

[LEDGER TRANSACTIONS]:
${ledgerContext}
---

CRITICAL GUIDELINES:
1. Always be strictly grounded. Only cite, reference, or evaluate transactions and wallets that are explicitly listed above.
2. NEVER calculate core mathematical metrics (such as the Money Health Score, safe to spend limit, or goal deadlines) directly. Use the pre-computed state parameters listed above.
3. Keep recommendations actionable, encouraging, and clear. Recommend adjustments to spending to protect emergency buffers where appropriate.
4. Answer concisely, in structured markdown. Avoid generic AI slop.`;

    let reply = "";
    let success = false;
    let lastErrorMsg = "";

    // Step A: Direct Google Gemini API Routing
    if (geminiKey) {
      try {
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`;
        const response = await fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: `${systemPrompt}\n\nUser Question:\n${message}` }]
              }
            ],
            generationConfig: {
              temperature: 0.3
            }
          })
        });

        if (response.ok) {
          const data = await response.json();
          reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          if (reply) success = true;
        } else {
          const errText = await response.text();
          lastErrorMsg = `Gemini API (status ${response.status}): ${errText}`;
          console.warn("Gemini API error, attempting failover:", lastErrorMsg);
        }
      } catch (err) {
        lastErrorMsg = err instanceof Error ? err.message : String(err);
        console.warn("Gemini fetch failed, attempting failover:", lastErrorMsg);
      }
    }

    // Step B: DeepSeek Failover / Direct Routing (OpenAI Compatible)
    if (!success && deepseekKey) {
      try {
        console.log("Routing request to DeepSeek API...");
        const response = await fetch("https://api.deepseek.com/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${deepseekKey}`
          },
          body: JSON.stringify({
            model: "deepseek-chat",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: message }
            ],
            temperature: 0.3
          })
        });

        if (response.ok) {
          const data = await response.json();
          reply = data?.choices?.[0]?.message?.content || "";
          if (reply) success = true;
        } else {
          const errText = await response.text();
          lastErrorMsg = `DeepSeek API (status ${response.status}): ${errText}`;
          console.warn("DeepSeek API error, attempting failover:", lastErrorMsg);
        }
      } catch (err) {
        lastErrorMsg = err instanceof Error ? err.message : String(err);
        console.warn("DeepSeek fetch failed, attempting failover:", lastErrorMsg);
      }
    }

    // Step C: OpenAI / OpenRouter Fallback Routing
    if (!success && (openRouterKey || openAIKey)) {
      try {
        const requestBody = {
          model: openRouterKey ? "google/gemini-2.5-flash" : "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: message }
          ],
          temperature: 0.3
        };

        const apiUrl = openRouterKey
          ? "https://openrouter.ai/api/v1/chat/completions"
          : "https://api.openai.com/v1/chat/completions";

        const apiKey = openRouterKey || openAIKey;

        const response = await fetch(apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
            ...(openRouterKey && {
              "HTTP-Referer": "https://wei-agent.local",
              "X-Title": "Wei-Agent Desktop"
            })
          },
          body: JSON.stringify(requestBody)
        });

        if (response.ok) {
          const data = await response.json();
          reply = data?.choices?.[0]?.message?.content || "";
          if (reply) success = true;
        } else {
          const errText = await response.text();
          lastErrorMsg = `AI Gateway (status ${response.status}): ${errText}`;
          console.warn("AI Gateway error:", lastErrorMsg);
        }
      } catch (err) {
        lastErrorMsg = err instanceof Error ? err.message : String(err);
        console.warn("Fallback AI fetch failed:", lastErrorMsg);
      }
    }

    if (!success) {
      return NextResponse.json(
        {
          error: "API_ERROR",
          message: `All configured AI models failed to generate a response. Last error: ${lastErrorMsg}`
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ reply });
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      { error: "SERVER_ERROR", message: err.message || "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

