# Wei-Agent 🪙

### *Your Sovereign, Non-Custodial AI Financial Chief-of-Staff*

Wei-Agent is a premium, privacy-first personal financial copilot designed to help Web3 native users understand their money, track their assets, and make smarter spending decisions with confidence. 

Unlike traditional portfolio trackers that overwhelm users with rows of spreadsheets, token lists, and complex charts, **Wei-Agent focuses on high-signal, actionable intelligence**. 

---

## 💡 Why Wei-Agent is Needed

1. **Information Overload in Web3**: Most crypto trackers show lists of balances and transactions without context. Wei-Agent translates raw on-chain data into simple, actionable insights.
2. **Action Over Analytics**: By calculating a deterministic **Crypto Health Score** and proposing **"One Move that Matters"** today, Wei-Agent guides users toward positive financial habits rather than passive tracking.
3. **Private by Design**: Financial data is deeply sensitive. Wei-Agent is built with sovereign, private principles. Plaintext keys and credentials remain server-only, and browser calculations handle local interaction securely.
4. **Context-Aware Decisions**: With the **Adaptive Pacing Engine** and the **AI Affordability Check**, you can test scenario changes (like making a major purchase) against your active savings goals before spending a single dollar.

---

## 🚀 Key Features

* **⛓️ EVM Multi-Chain Portfolio**: Connect any EVM Web3 wallet to track your assets and balances across Ethereum, Arbitrum, Base, Polygon, Optimism, and Binance Smart Chain (BSC).
* **🧠 Deterministic Crypto Health Score**: A robust, versioned score (0–100) based on savings consistency, cash-flow stability, bill coverage, spending control, and savings milestone pace.
* **📈 Adaptive Pacing Engine**: Define custom savings milestones (e.g., buying a laptop) and let the engine monitor your pace relative to spending and portfolio value.
* **🔍 AI Affordability Scenario Calculator**: Run instant checks on planned purchases (e.g., *"Can I buy a MacBook Pro?"*). The system evaluates your current buffers and savings goals to calculate an AI Decision Score (0–100) and risk level.
* **💬 Grounded AI Assistant Drawer**: Ask open-ended questions about your financial health, transaction histories, or allocation. Your queries are processed securely, utilizing Google Gemini.

---

## 🛠️ Tech Stack

* **Framework**: [Next.js 15](https://nextjs.org) (App Router, Turbopack) & React 19
* **Styling**: TailwindCSS v4 with harmonious premium dark/emerald styling
* **Web3 Integration**: [RainbowKit](https://www.rainbowkit.com) & [Wagmi](https://wagmi.sh) (v2) for wallet connectivity
* **Charts & Animations**: [Recharts](https://recharts.org) & [Framer Motion](https://www.framer.com/motion) for smooth interactive transitions
* **AI Orchestration**: Google Gemini (via `@google/genai` API) with deterministic local fallbacks
* **Database & Auth**: Supabase (PostgreSQL)

---

## ⚙️ Getting Started

### Prerequisites

You need a free Google Gemini API Key. Get one from [Google AI Studio](https://aistudio.google.com/).

### Local Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/0xZorak/wei-agent.git
   cd wei-agent/web
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables. Create a `.env.local` file in the `web` folder:
   ```env
   # Google Gemini API key for live AI assistant grounding
   GEMINI_API_KEY=your_gemini_api_key_here

   # RainbowKit / WalletConnect project ID (optional - default testing key is configured)
   NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
   ```

4. Run the development server:
   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000) to view the application.
