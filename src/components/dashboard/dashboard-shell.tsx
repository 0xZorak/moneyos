"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  Goal as GoalIcon,
  Home,
  LineChart,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
  Send,
  Compass,
  Coins,
  Upload
} from "lucide-react";

import { Area, AreaChart, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis } from "recharts";

import { useAccount, useBalance } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";

function AgentLogo({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <defs>
        <linearGradient id="agent-logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10" stroke="url(#agent-logo-grad)" strokeWidth="1.5" strokeDasharray="3 3" className="animate-[spin_40s_linear_infinite]" />
      <path d="M12 5.5L16.5 10L12 14.5L7.5 10L12 5.5Z" fill="url(#agent-logo-grad)" />
      <circle cx="12" cy="10" r="1.5" fill="white" />
      <path d="M12 13V15.5" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { WebGLBackground } from "@/components/ui/WebGLBackground";
import { NormalizedTransaction, useUploadStore } from "@/stores/upload-store";
import { StatementDropzone } from "./statement-dropzone";
import { UncertainReview } from "./uncertain-review";
import type { DashboardSnapshot, Insight } from "@/lib/demo/dashboard-fixture";
import { cn, formatMoney } from "@/lib/utils";
import {
  calculateHealthScore,
  calculateGoalPace,
  SavingsGoal,
} from "@/lib/finance/engine";

interface AffResult {
  decisionLabel: string;
  decisionScore: number;
  portfolioImpact: string;
  goalProgression: string;
  recommendations: string[];
}




const DEFAULT_ONCHAIN_TRANSACTIONS: NormalizedTransaction[] = [
  {
    id: "tx-1",
    date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    description: "Swapped ETH for 250 USDC (Uniswap)",
    category: "DeFi Swap",
    amountMinor: -4500, // -$45.00 gas fee
    status: "confirmed"
  },
  {
    id: "tx-2",
    date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    description: "Received from 0x71C...893a",
    category: "Income",
    amountMinor: 80000, // +$800.00
    status: "confirmed"
  },
  {
    id: "tx-3",
    date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    description: "Smart Contract Interaction (Base)",
    category: "DeFi Swap",
    amountMinor: -12000, // -$120.00
    status: "confirmed"
  },
  {
    id: "tx-4",
    date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    description: "Gas Fee for Swap (Arbitrum)",
    category: "Gas Fees",
    amountMinor: -2500, // -$25.00
    status: "confirmed"
  },
  {
    id: "tx-5",
    date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    description: "Sent to 0x3fA...12bc",
    category: "Transfer",
    amountMinor: -15000, // -$150.00
    status: "confirmed"
  },
  {
    id: "tx-6",
    date: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    description: "DeFi Staking Reward (Aave)",
    category: "Income",
    amountMinor: 35000, // +$350.00
    status: "confirmed"
  }
];

const navItems = [
  { label: "Overview", icon: Home, key: "overview" },
  { label: "Goals", icon: GoalIcon, key: "goals" },
  { label: "Assets", icon: Coins, key: "crypto" },
];

interface TokenHolding {
  symbol: string;
  name: string;
  amount: number;
  priceUSD: number;
  /** Zerion chain slug, e.g. "ethereum", "arbitrum", "base" */
  chain: string;
  chainName: string;
  logo: string | null;
}

interface LivePrices {
  ethereum: number;
  "usd-coin": number;
  tether: number;
  arbitrum: number;
  "matic-network": number;
  "aerodrome-finance": number;
  binancecoin: number;
  [key: string]: number;
}

const DEFAULT_LIVE_PRICES: LivePrices = {
  ethereum: 3200,
  "usd-coin": 1,
  tether: 1,
  arbitrum: 0.85,
  "matic-network": 0.45,
  "aerodrome-finance": 0.18,
  binancecoin: 580,
  bitcoin: 68000,
  "wrapped-bitcoin": 68000,
};





function InsightCard({ insight, onUnderstand }: { insight: Insight; onUnderstand: (q: string) => void }) {
  return (
    <Card className="flex min-h-48 flex-col justify-between p-5 border-[#dde5de] shadow-sm bg-white hover:shadow-md transition">
      <div>
        <div className="flex items-start justify-between gap-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#70817b]">{insight.eyebrow}</p>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-bold",
              insight.tone === "amber" ? "bg-[#fdf5e2] text-[#a56518]" : "bg-[#e8f6f0] text-[#176b50]",
            )}
          >
            {insight.value}
          </span>
        </div>
        <h3 className="mt-5 text-lg font-bold tracking-[-0.02em] text-[#17231f]">{insight.title}</h3>
        <p className="mt-2 text-sm leading-6 text-[#6d7d77]">{insight.body}</p>
      </div>
      <button
        onClick={() => onUnderstand(`Explain in detail: "${insight.title}" — ${insight.body} What should I do about this?`)}
        className="mt-5 flex items-center gap-1.5 text-sm font-bold text-[#176b50] hover:gap-2.5 transition-all"
      >
        Understand why <ArrowRight size={15} />
      </button>
    </Card>
  );
}

const VITAL_RECOMMENDATIONS = [
  "Can I afford to spend $500 on a new device right now given my crypto balance?",
  "If I spend $200 today, will I still hit my savings milestone on time?",
  "How much can I safely spend this week without touching my emergency buffer?",
  "Should I spend from my USDC or liquidate ETH for a $300 purchase?",
  "Is it a good time to spend on a large purchase given my current portfolio?",
  "What is the minimum I need to keep in my wallet to cover 3 months of expenses?",
  "Can I spend $1,000 today without falling behind on any active savings goals?",
  "Am I overspending on gas fees compared to what my portfolio earns?",
  "How much USDC do I need to keep liquid for unexpected spending?",
  "If I spend 10% of my ETH now, how long will it delay my savings goal?",
  "Which chain gives me the lowest cost for everyday spending transactions?",
  "Is my monthly spending trend sustainable relative to my incoming crypto earnings?",
  "How much did I spend on DeFi transactions versus direct transfers this month?",
  "Can I spend $800 without impacting my stablecoin emergency reserve?",
  "What is the most cost-effective way to spend from my cross-chain assets?",
  "If ETH drops 20%, will my current spending pace still be sustainable?",
  "How much of my portfolio is safe to spend without risking my long-term goals?",
  "Should I convert to stablecoins before making a large spending decision?"
];

export function DashboardShell({ snapshot }: { snapshot: DashboardSnapshot }) {
  // Web3 & EVM Wallet State via Real-time Wagmi Hooks
  const { address: walletAddress, isConnected: walletConnected } = useAccount();
  const { data: ethBalance } = useBalance({ address: walletAddress || undefined });

  // Upload & review state from Zustand store
  const {
    showUploadModal,
    setShowUploadModal,
    showReviewModal,
    setShowReviewModal
  } = useUploadStore();

  const [currentSnapshot, setCurrentSnapshot] = useState<DashboardSnapshot>(snapshot);

  // AI & Slideshow states
  const [loadingSignals, setLoadingSignals] = useState(false);
  const [loadingAffAdvice, setLoadingAffAdvice] = useState(false);
  const [loadingAIHealth, setLoadingAIHealth] = useState(false);
  const [recommendationIndex, setRecommendationIndex] = useState(0);

  // Fetch AI behavioral insights dynamically based on wallet contents
  // Fetch AI health score whenever the wallet's portfolio loads
  const fetchAIHealth = useCallback(async (
    portfolio: TokenHolding[],
    txs: NormalizedTransaction[],
    goal: SavingsGoal | null
  ) => {
    if (!walletAddress) return;
    setLoadingAIHealth(true);
    try {
      const res = await fetch("/api/ai/health", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: walletAddress, portfolio, transactions: txs, activeGoal: goal })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.health) {
          setCurrentSnapshot(prev => ({
            ...prev,
            health: {
              score: data.health.score,
              label: data.health.label,
              diagnosis: data.health.diagnosis,
              strength: data.health.strength,
              weakness: data.health.weakness,
            },
            priority: data.health.priority || prev.priority
          }));
        }
      }
    } catch (e) {
      console.warn("AI health fetch failed", e);
    } finally {
      setLoadingAIHealth(false);
    }
  }, [walletAddress]);

  // Fetch AI signals when wallet connected and on-chain data loads
  const fetchAISignals = useCallback(async (addr: string, txs: NormalizedTransaction[], port: TokenHolding[]) => {
    try {
      setLoadingSignals(true);
      const res = await fetch("/api/ai/signals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: addr,
          transactions: txs,
          portfolio: port,
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.insights && Array.isArray(data.insights)) {
          setCurrentSnapshot(prev => ({
            ...prev,
            insights: data.insights,
          }));
        }
      }
    } catch (err) {
      console.warn("Failed to fetch AI signals:", err);
    } finally {
      setLoadingSignals(false);
    }
  }, []);

  // Recommendation query rotation loop
  useEffect(() => {
    const interval = setInterval(() => {
      setRecommendationIndex((prev) => (prev + 1) % VITAL_RECOMMENDATIONS.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  // App navigation state
  const [activeTab, setActiveTab] = useState<"overview" | "goals" | "crypto">("overview");



  // Live crypto prices from CoinGecko (via our server proxy)
  const [livePrices, setLivePrices] = useState<LivePrices>(DEFAULT_LIVE_PRICES);
  const [loadingPrices, setLoadingPrices] = useState(false);

  // Live on-chain portfolio (populated via Zerion API when wallet connects)
  const [onChainPortfolio, setOnChainPortfolio] = useState<TokenHolding[]>([]);
  // Zerion provides prices inside position data — keep a local ETH balance from Wagmi as fallback
  const liveETH = ethBalance ? parseFloat(ethBalance.formatted) : 0;

  // activeCryptoPortfolio = positions returned by Zerion (with live prices baked in)
  // When wallet not connected, show empty list rather than mock defaults
  const activeCryptoPortfolio: TokenHolding[] = useMemo(() => {
    return walletConnected
      ? onChainPortfolio.length > 0
        ? onChainPortfolio
        : liveETH > 0
          ? [{ symbol: "ETH", name: "Ethereum", amount: liveETH, priceUSD: livePrices.ethereum ?? 3200, chain: "ethereum", chainName: "Ethereum", logo: null }]
          : []
      : [];
  }, [walletConnected, onChainPortfolio, liveETH, livePrices.ethereum]);

  const [loadingOnChain, setLoadingOnChain] = useState(false);
  const [zerionIndexing, setZerionIndexing] = useState(false);


  // Fetch live crypto prices from our server proxy
  const fetchLivePrices = useCallback(async () => {
    try {
      setLoadingPrices(true);
      const res = await fetch("/api/crypto/prices");
      if (res.ok) {
        const data = await res.json();
        if (data.prices) {
          setLivePrices(data.prices);
        }

      }
    } catch (err) {
      console.warn("Live price fetch failed, using cached values:", err);
    } finally {
      setLoadingPrices(false);
    }
  }, []);

  // Financial tracking state
  const [transactions, setTransactions] = useState<NormalizedTransaction[]>(DEFAULT_ONCHAIN_TRANSACTIONS);
  // Goals are wallet-scoped: empty until the user creates one for their specific wallet
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [activeGoalId, setActiveGoalId] = useState<string>("");
  const activeGoal = goals.find(g => g.id === activeGoalId) || goals[0] || null;

  const [chartPeriod, setChartPeriod] = useState<"7d" | "30d" | "yearly">("30d");

  const aggregatedChartData = useMemo(() => {
    if (!walletConnected) {
      return [];
    }

    const now = new Date();
    
    if (chartPeriod === "7d") {
      const result = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(now.getDate() - i);
        const dateString = d.toISOString().split("T")[0];
        const dayLabel = d.toLocaleDateString("en-US", { weekday: "short" });
        
        const dayTxs = transactions.filter(t => t.date === dateString);
        const volumeUSD = dayTxs.reduce((sum, t) => sum + Math.abs(t.amountMinor) / 100, 0);
        
        result.push({
          label: dayLabel,
          amount: volumeUSD,
          txCount: dayTxs.length
        });
      }
      return result;
    } else if (chartPeriod === "30d") {
      const result = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(now.getDate() - i);
        const dateString = d.toISOString().split("T")[0];
        const dayLabel = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        
        const dayTxs = transactions.filter(t => t.date === dateString);
        const volumeUSD = dayTxs.reduce((sum, t) => sum + Math.abs(t.amountMinor) / 100, 0);
        
        result.push({
          label: dayLabel,
          amount: volumeUSD,
          txCount: dayTxs.length
        });
      }
      return result;
    } else {
      const result = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date();
        d.setMonth(now.getMonth() - i);
        const year = d.getFullYear();
        const month = d.getMonth();
        
        const monthLabel = d.toLocaleDateString("en-US", { month: "short" });
        
        const monthTxs = transactions.filter(t => {
          try {
            const txDate = new Date(t.date);
            return txDate.getFullYear() === year && txDate.getMonth() === month;
          } catch {
            return false;
          }
        });
        
        const volumeUSD = monthTxs.reduce((sum, t) => sum + Math.abs(t.amountMinor) / 100, 0);
        
        result.push({
          label: monthLabel,
          amount: volumeUSD,
          txCount: monthTxs.length
        });
      }
      return result;
    }
  }, [transactions, chartPeriod, walletConnected]);

  // Load on-chain portfolio & transactions via Zerion API
  useEffect(() => {
    if (!walletConnected || !walletAddress) return;

    async function loadZerionData() {
      if (!walletAddress) return;
      setLoadingOnChain(true);
      setZerionIndexing(false);

      try {
        // Fetch portfolio positions and transaction history in parallel
        const [portRes, txRes] = await Promise.all([
          fetch(`/api/crypto/zerion/portfolio?address=${walletAddress}`),
          fetch(`/api/crypto/zerion/transactions?address=${walletAddress}&page[size]=100`),
        ]);

        // ── Portfolio ─────────────────────────────────────────────────────
        const portData = portRes.ok ? await portRes.json() : null;
        if (portData?.indexing) setZerionIndexing(true);

        const parsedHoldings: TokenHolding[] = [];
        if (portData?.positions && Array.isArray(portData.positions)) {
          for (const pos of portData.positions as {
            symbol: string; name: string; amount: number;
            priceUSD: number; valueUSD: number; chain: string;
            chainName: string; logo: string | null; positionType: string;
          }[]) {
            if (pos.amount < 1e-9) continue;
            parsedHoldings.push({
              symbol: pos.symbol,
              name: pos.name,
              amount: pos.amount,
              // Zerion already provides live prices — no CoinGecko look-up needed
              priceUSD: pos.priceUSD,
              chain: pos.chain,
              chainName: pos.chainName,
              logo: pos.logo,
            });
          }
        }

        setOnChainPortfolio(parsedHoldings);

        // ── Transactions ──────────────────────────────────────────────────
        const txData = txRes.ok ? await txRes.json() : null;
        const parsedTransactions: NormalizedTransaction[] = [];

        if (txData?.transactions && Array.isArray(txData.transactions)) {
          for (const tx of txData.transactions as {
            id: string; date: string; description: string; category: string;
            amountMinor: number; status: string; chain: string; chainName?: string;
          }[]) {
            parsedTransactions.push({
              id: tx.id,
              date: tx.date,
              description: tx.description,
              category: tx.category,
              amountMinor: tx.amountMinor,
              // NormalizedTransaction only accepts "confirmed" | "uncertain"
              // Map Zerion's pending/failed → "uncertain", everything else → "confirmed"
              status: (tx.status === "pending" || tx.status === "failed") ? "uncertain" : "confirmed",
              chain: tx.chain,
              chainName: tx.chainName || "Ethereum",
            });
          }
        }

        if (parsedTransactions.length > 0) {
          setTransactions(parsedTransactions);
        } else {
          // Keep showing the placeholder data if nothing came back
          setTransactions([]);
        }

        // Fire AI analysis in parallel once we have fresh data
        fetchAISignals(walletAddress, parsedTransactions, parsedHoldings);
        fetchAIHealth(parsedHoldings, parsedTransactions, activeGoal);
      } catch (err) {
        console.warn("Zerion data load failed:", err);
      } finally {
        setLoadingOnChain(false);
      }
    }

    loadZerionData();
  }, [walletConnected, walletAddress, fetchAISignals, fetchAIHealth, activeGoal]);

  // When wallet address changes, load that wallet's saved goals (empty for new wallets)
  const prevWalletRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (walletAddress === prevWalletRef.current) return;
    prevWalletRef.current = walletAddress;

    if (!walletAddress) {
      // No wallet connected — clear goals
      setGoals([]);
      setActiveGoalId("");
      return;
    }

    const storageKey = `moneyos-goals-${walletAddress.toLowerCase()}`;
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const parsed: SavingsGoal[] = JSON.parse(saved);
        setGoals(parsed);
        setActiveGoalId(parsed[0]?.id || "");
      } catch (err) {
        console.warn("Failed to parse saved goals:", err);
        setGoals([]);
        setActiveGoalId("");
      }
    } else {
      // Fresh wallet — no goals
      setGoals([]);
      setActiveGoalId("");
    }
  }, [walletAddress]);

  // Save goals to localStorage keyed by wallet address
  const isGoalsMounted = useRef(false);
  useEffect(() => {
    if (!walletAddress) return; // only persist when a wallet is connected
    if (isGoalsMounted.current) {
      const storageKey = `moneyos-goals-${walletAddress.toLowerCase()}`;
      localStorage.setItem(storageKey, JSON.stringify(goals));
    } else {
      isGoalsMounted.current = true;
    }
  }, [goals, walletAddress]);

  // Whenever the active goal changes, re-fetch AI health and priority insights
  const prevGoalRef = useRef<string | null>(null);
  useEffect(() => {
    if (walletConnected && walletAddress && (activeCryptoPortfolio.length > 0 || transactions.length > 0)) {
      const currentGoalId = activeGoal ? activeGoal.id : "none";
      if (prevGoalRef.current !== currentGoalId) {
        prevGoalRef.current = currentGoalId;
        fetchAIHealth(activeCryptoPortfolio, transactions, activeGoal);
      }
    }
  }, [activeGoal, walletConnected, walletAddress, activeCryptoPortfolio, transactions, fetchAIHealth]);

  // Goal Creation/Editing Modal State
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [goalFormName, setGoalFormName] = useState("");
  const [goalFormTarget, setGoalFormTarget] = useState("");
  const [goalFormSaved, setGoalFormSaved] = useState("");
  const [goalFormDeadline, setGoalFormDeadline] = useState("");


  // Affordability Check Modal State
  const [showAffordabilityModal, setShowAffordabilityModal] = useState(false);
  const [affPrice, setAffPrice] = useState<string>("");
  const [affItem, setAffItem] = useState<string>("");
  const [affResult, setAffResult] = useState<AffResult | null>(null);

  // AI Assistant Drawer State
  const [showAIDrawer, setShowAIDrawer] = useState(false);
  const [chatMessages, setChatMessages] = useState<{ sender: "user" | "bot"; text: string; time: string }[]>([
    {
      sender: "bot",
      text: "Hi, I'm MoneyOS, your AI Financial Chief-of-Staff. I can analyze your connected EVM wallet transactions and portfolio assets to track yields, audit goals, and run purchase affordability scenarios. Let me know what you'd like to analyze!",
      time: "10:30 AM"
    }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [isAISending, setIsAISending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);



  useEffect(() => {
    // Fetch live prices on mount
    fetchLivePrices();
  }, [fetchLivePrices]);

  // Scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);


  // Recalculates all top-level signals dynamically
  const runDynamicCalculations = useCallback((updatedTxs: NormalizedTransaction[]) => {
    // 1. Calculate new Health Score
    const breakdown = calculateHealthScore(updatedTxs, goals);

    // 2. Calculate dynamic balances
    const totalIncome = updatedTxs
      .filter(t => t.amountMinor > 0)
      .reduce((sum, t) => sum + t.amountMinor, 0);
    const totalExpenses = updatedTxs
      .filter(t => t.amountMinor < 0)
      .reduce((sum, t) => sum + Math.abs(t.amountMinor), 0);

    const safeToSpend = totalIncome - totalExpenses - Math.max(totalIncome * 0.2, 100000); // subtract emergency buffer

    // 3. Goal Pacing
    const goalPace = activeGoal ? calculateGoalPace(activeGoal) : null;

    // 4. Recalculate Spending rhythm chart
    const weekdayMap: Record<string, number> = {
      "Mon": 0, "Tue": 1, "Wed": 2, "Thu": 3, "Fri": 4, "Sat": 5, "Sun": 6,
      "monday": 0, "tuesday": 1, "wednesday": 2, "thursday": 3, "friday": 4, "saturday": 5, "sunday": 6
    };
    const newChart = [
      { label: "Mon", amountMinor: 0 },
      { label: "Tue", amountMinor: 0 },
      { label: "Wed", amountMinor: 0 },
      { label: "Thu", amountMinor: 0 },
      { label: "Fri", amountMinor: 0 },
      { label: "Sat", amountMinor: 0 },
      { label: "Sun", amountMinor: 0 },
    ];
    updatedTxs.forEach(t => {
      if (t.amountMinor < 0) {
        try {
          const d = new Date(t.date);
          const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
          const idx = weekdayMap[dayName];
          if (idx !== undefined) {
            newChart[idx].amountMinor += Math.abs(t.amountMinor);
          }
        } catch {
          // ignore parsing error
        }
      }
    });

    setCurrentSnapshot(prev => ({
      ...prev,
      health: {
        score: breakdown.score,
        label: breakdown.status,
        diagnosis: breakdown.diagnosis,
        strength: breakdown.strengths[0] || "No alert markers",
        weakness: breakdown.weaknesses[0] || "No warning markers",
      },
      safeToSpendMinor: Math.max(safeToSpend, 0),
      spentThisMonthMinor: totalExpenses,
      goal: {
        title: activeGoal ? activeGoal.name : "No active goal",
        progressPercent: goalPace ? goalPace.progressPercentage : 0,
        savedMinor: activeGoal ? activeGoal.savedAmountMinor : 0,
        targetMinor: activeGoal ? activeGoal.targetAmountMinor : 0,
        paceLabel: goalPace ? `${goalPace.status} - ${goalPace.suggestion}` : "Set a goal to track your pace.",
      },
      priority: {
        title: breakdown.score < 50 ? "High Discretionary Spending Alert" : "Dynamic savings milestones met.",
        body: breakdown.score < 50 
          ? `Discretionary expenditures occupy ${(totalExpenses / Math.max(totalIncome, 1) * 100).toFixed(0)}% of earnings. Restrict non-essential expenses to restore safety margins.`
          : goalPace
            ? `Excellent progress! Saving surplus funds at a steady weekly target of ${formatMoney(goalPace.weeklyTargetMinor)} guarantees milestones.`
            : "Configure a goal to receive adaptive paced recommendations.",
        action: "Configure target parameters"
      },
      chart: newChart,
    }));
  }, [activeGoal, goals]);

  useEffect(() => {
    runDynamicCalculations(transactions);
  }, [transactions, runDynamicCalculations]);



  // Run Affordability Check — AI only
  const handleCheckAffordability = async () => {
    const priceNum = parseFloat(affPrice);
    if (isNaN(priceNum) || priceNum <= 0) return;

    const totalBalanceUSD = activeCryptoPortfolio.reduce((sum, t) => sum + (t.amount * t.priceUSD), 0);

    setAffResult(null);
    setLoadingAffAdvice(true);
    try {
      const res = await fetch("/api/ai/affordability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item: affItem || "Purchase",
          price: priceNum,
          balance: totalBalanceUSD,
          goal: activeGoal ? {
            name: activeGoal.name,
            targetAmountMinor: activeGoal.targetAmountMinor,
            savedAmountMinor: activeGoal.savedAmountMinor,
          } : null,
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.result) {
          setAffResult(data.result);
        }
      }
    } catch (err) {
      console.warn("Affordability check failed:", err);
    } finally {
      setLoadingAffAdvice(false);
    }
  };

  // AI Assistant message posting
  const handleSendChatMessage = (textToSend?: string) => {
    const text = textToSend || chatInput;
    if (!text.trim()) return;

    const newUserMessage = {
      sender: "user" as const,
      text,
      time: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    };

    setChatMessages(prev => [...prev, newUserMessage]);
    setChatInput("");
    setIsAISending(true);

    // Try querying the live online AI endpoint, falling back beautifully if keys are unconfigured
    fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        transactions,
        health: currentSnapshot.health,
        goal: currentSnapshot.goal,
        crypto: walletConnected ? {
          address: walletAddress,
          portfolio: activeCryptoPortfolio,
        } : null
      })
    })
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "GATEWAY_ERROR");
        }
        return res.json();
      })
      .then((data) => {
        setChatMessages(prev => [...prev, {
          sender: "bot",
          text: data.reply,
          time: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
        }]);
        setIsAISending(false);
      })
      .catch((err) => {
        // Safe Grounded local offline fallback responder
        let replyText = "";
        const lower = text.toLowerCase();

        if (lower.includes("wallet") || lower.includes("crypto") || lower.includes("eth") || lower.includes("balance") || lower.includes("base") || lower.includes("usdc")) {
          if (walletConnected) {
            const combinedValUSD = activeCryptoPortfolio.reduce((sum, t) => sum + (t.amount * t.priceUSD), 0);
            const ethValUSD = (liveETH * livePrices.ethereum);
            const portfolioLines = activeCryptoPortfolio
              .filter(t => t.amount > 0)
              .map(t => `• ${t.symbol} on ${t.chainName}: ${t.amount.toFixed(4)} ($${(t.amount * t.priceUSD).toFixed(2)})`)
              .join("\n");
            replyText = `Your EVM Wallet (${walletAddress?.slice(0, 6)}...${walletAddress?.slice(-4)}) is connected.\n\nPortfolio:\n${portfolioLines || `• ${liveETH.toFixed(4)} ETH ($${ethValUSD.toFixed(2)})`}\n\nTotal: ${formatMoney(combinedValUSD * 100)}`;
          } else {
            replyText = `[Offline Mode] You haven't connected an EVM wallet yet. Click "Connect EVM Wallet" in the Assets tab to load your decentralized token balances (ETH, USDC, ARB, POL) and track yields!`;
          }
        } else if (lower.includes("netflix") || lower.includes("subscription")) {
          const netflixTx = transactions.find(t => t.description.toLowerCase().includes("netflix"));
          if (netflixTx) {
            replyText = `[Offline Mode] I noticed a recurring charge of ${formatMoney(Math.abs(netflixTx.amountMinor))} for "${netflixTx.description}" on ${netflixTx.date}. Mapped under "Subscriptions", this counts as discretionary outlay. Trimming this will boost your safe-to-spend surplus.`;
          } else {
            replyText = "[Offline Mode] No active subscription billing lines matched the 'Netflix' query in your uploaded transactions ledger.";
          }
        } else if (lower.includes("salary") || lower.includes("income") || lower.includes("earn")) {
          const incomes = transactions.filter(t => t.amountMinor > 0);
          if (incomes.length > 0) {
            const totalInc = incomes.reduce((sum, t) => sum + t.amountMinor, 0);
            replyText = `[Offline Mode] Your income ledger lists ${incomes.length} inflow stream(s) totaling ${formatMoney(totalInc)}. The most recent entry is "${incomes[0].description}" on ${incomes[0].date}. This maintains your Cash-Flow Stability score at a robust 20/20.`;
          } else {
            replyText = "[Offline Mode] No positive deposit streams have been parsed in the statement ledger yet. Inflow logs are necessary to build safety reserves.";
          }
        } else if (lower.includes("health") || lower.includes("score")) {
          const breakdown = calculateHealthScore(transactions, goals);
          replyText = `[Offline Mode] Your Money Health Score is ${breakdown.score}/100. Diagnostic metrics show:\n\n` +
            `• Savings Consistency: ${breakdown.savingsConsistency}/25\n` +
            `• Cash-Flow Stability: ${breakdown.cashFlowStability}/20\n` +
            `• Bill Coverage: ${breakdown.billCoverage}/20\n` +
            `• Spending Control: ${breakdown.spendingControl}/20\n` +
            `• Goal Progress: ${breakdown.goalProgress}/15\n\n` +
            `Primary warning: ${breakdown.weaknesses[0] || "None detected."}`;
        } else if (lower.includes("shoprite") || lower.includes("grocery")) {
          const shoprites = transactions.filter(t => t.description.toLowerCase().includes("shoprite"));
          if (shoprites.length > 0) {
            replyText = `[Offline Mode] You have made transaction(s) at Shoprite Lekki totaling ${formatMoney(shoprites.reduce((sum, t) => sum + Math.abs(t.amountMinor), 0))}. These have been categorized under "Groceries" and are accounted for in your monthly spending charts.`;
          } else {
            replyText = "[Offline Mode] No grocery ledger lines matching 'Shoprite' were found in the uploaded statement records.";
          }
        } else if (lower.includes("laptop") || lower.includes("goal")) {
          const pace = calculateGoalPace(activeGoal);
          replyText = `[Offline Mode] Your "${activeGoal.name}" goal status is currently: **${pace.status}** (${pace.progressPercentage}% complete).\n\n` +
            `• Target: ${formatMoney(activeGoal.targetAmountMinor)}\n` +
            `• Saved: ${formatMoney(activeGoal.savedAmountMinor)}\n` +
            `• Deadline: ${activeGoal.deadlineDate} (${pace.daysRemaining} days remaining)\n` +
            `• Pace Indicator: ${pace.suggestion}`;
        } else {
          replyText = `[Offline Mode] Your current safe-to-spend headroom is ${formatMoney(currentSnapshot.safeToSpendMinor)} after reserving emergency buffers.`;
        }

        // Add key setup instruction alert if unconfigured
        if (err.message === "MISSING_KEY") {
          replyText += "\n\n💡 To enable the live online model completely FREE, create a `.env.local` file in your web project folder and add your Google Gemini API key:\n`GEMINI_API_KEY=your_key` (Get a free key from Google AI Studio!)";
        }

        setChatMessages(prev => [...prev, {
          sender: "bot",
          text: replyText,
          time: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
        }]);
        setIsAISending(false);
      });
  };

  return (
    <div className="min-h-screen bg-transparent text-[#17231f]">
      <WebGLBackground />
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-[#dde5de] bg-white/80 px-5 py-6 backdrop-blur-xl lg:block">
        <div className="flex items-center gap-2.5 px-2">
          <div className="grid size-9 place-items-center rounded-xl bg-[#176b50] text-white">
            <AgentLogo size={18} />
          </div>
          <span className="text-xl font-black tracking-[-0.05em]">MoneyOS</span>
        </div>
        <nav className="mt-12 space-y-1.5">
          {navItems.map((item) => (
            <button
              key={item.key}
              onClick={() => setActiveTab(item.key as "overview" | "goals" | "crypto")}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition",
                activeTab === item.key 
                  ? "bg-[#dcefe7] text-[#176b50]" 
                  : "text-[#6d7d77] hover:bg-[#f3f6f3] hover:text-[#263630]"
              )}
            >
              <item.icon size={18} /> {item.label}
            </button>
          ))}
          <button
            onClick={() => setShowAIDrawer(true)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-[#6d7d77] hover:bg-[#f3f6f3] hover:text-[#263630] transition"
          >
            <AgentLogo size={18} /> Ask MoneyOS
          </button>
        </nav>

        <div className="absolute inset-x-5 bottom-6 rounded-2xl bg-[#173d32] p-4 text-white">
          <ShieldCheck size={18} className="text-[#a9dfcc]" />
          <p className="mt-3 text-sm font-bold">Sovereign Intelligence</p>
          <p className="mt-1 text-xs leading-5 text-[#c1ddd3]">Zero-knowledge tracking and private, non-custodial advice by design.</p>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="pb-24 lg:ml-64 lg:pb-10">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#dde5de] bg-[#f6f7f2]/85 px-4 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="grid size-8 place-items-center rounded-xl bg-[#176b50] text-white">
              <AgentLogo size={16} />
            </div>
            <span className="text-lg font-black tracking-[-0.05em]">MoneyOS</span>
          </div>
          <div className="hidden items-center gap-2 text-sm text-[#70817b] lg:flex">
            <BookOpen size={16} /> Daily crypto briefing
          </div>
          <div className="flex items-center gap-2">
            <ConnectButton chainStatus="none" />
            <button 
              onClick={() => setShowAIDrawer(true)} 
              title="Open AI Chat Support"
              className="grid size-10 place-items-center rounded-full text-[#176b50] bg-white border border-[#dde5de] hover:shadow-sm transition"
            >
              <AgentLogo size={18} />
            </button>
            <button className="grid size-10 place-items-center rounded-full text-[#6d7d77] hover:bg-white">
              <Bell size={18} />
            </button>
          </div>
        </header>

        {/* Tab Selection Switch */}
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-8 sm:py-9">
          <AnimatePresence mode="wait">
            {activeTab === "overview" && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.15 }}
                className="space-y-8"
              >
                {!walletConnected ? (
                  /* Connect Wallet Hero Section with rich premium glassmorphism styling on Overview */
                  <Card className="flex flex-col items-center justify-center text-center p-12 border-[#dde5de] shadow-sm bg-white rounded-3xl min-h-[450px]">
                    <div className="size-16 rounded-3xl bg-[#dcefe7] flex items-center justify-center text-[#176b50] animate-bounce">
                      <AgentLogo size={32} />
                    </div>
                    <h2 className="text-2xl font-black tracking-[-0.03em] text-[#17231f] mt-6">
                      Welcome to MoneyOS
                    </h2>
                    <p className="text-sm text-[#6d7d77] max-w-sm mt-3 leading-6">
                      Connect your EVM Web3 wallet to load your on-chain transactions, calculate crypto health score, and initialize your portfolio overview dashboard.
                    </p>
                    <div className="mt-8">
                      <ConnectButton chainStatus="none" />
                    </div>
                  </Card>
                ) : (
                  <>
                    {/* Header Welcome Card */}
                    <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                      <div>
                        <p className="text-sm font-semibold text-[#176b50]">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
                        <h1 className="mt-2 text-3xl font-black tracking-[-0.055em] sm:text-4xl">
                          Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, {walletConnected && walletAddress ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}` : "Guest"}.
                        </h1>
                        <p className="mt-2 text-sm text-[#6d7d77]">Here is the one move that matters most for your crypto portfolio today.</p>
                      </div>
                    </section>

                    {/* Score & Priority Insight Grid */}
                    <section className="grid gap-4 xl:grid-cols-[0.8fr_1.7fr]">
                      <Card className="relative h-full overflow-hidden bg-[#173d32] p-6 text-white shadow-md border-transparent">
                        <div className="absolute -right-14 -top-14 size-44 rounded-full border border-white/10" />
                        <div className="absolute -right-5 top-5 size-28 rounded-full border border-white/10" />
                        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#a9dfcc]">Crypto health</p>
                        {loadingAIHealth ? (
                          <div className="mt-6 space-y-3 animate-pulse">
                            <div className="h-16 w-24 rounded-xl bg-white/10" />
                            <div className="h-4 w-32 rounded bg-white/10" />
                            <div className="h-3 w-48 rounded bg-white/10" />
                          </div>
                        ) : (
                          <>
                            <div className="mt-6 flex items-end gap-3">
                              <span className="text-7xl font-black tracking-[-0.1em]">{currentSnapshot.health.score}</span>
                              <span className="pb-2 text-base text-[#a9dfcc]">/ 100</span>
                            </div>
                            <p className="mt-4 text-lg font-bold">{currentSnapshot.health.label}</p>
                            <p className="mt-2 max-w-xs text-sm leading-6 text-[#c1ddd3]">{currentSnapshot.health.diagnosis}</p>
                          </>
                        )}
                        <button
                          onClick={() => {
                            setShowAIDrawer(true);
                            handleSendChatMessage(`Give me a detailed breakdown of my crypto portfolio health score of ${currentSnapshot.health.score}/100. My wallet is ${walletAddress}. Main strengths: ${currentSnapshot.health.strength}. Main weakness: ${currentSnapshot.health.weakness}. What should I prioritise to improve my score?`);
                          }}
                          className="mt-7 flex items-center gap-2 text-sm font-bold text-[#bde8d8] hover:text-white transition"
                        >
                          Audit score metrics <ArrowRight size={15} />
                        </button>
                      </Card>

                      <Card className="h-full p-6 sm:p-7 shadow-sm border-[#dde5de]">
                        <div className="flex items-center gap-2 text-[#176b50]">
                          <Sparkles size={17} />
                          <p className="text-[11px] font-bold uppercase tracking-[0.18em]">One portfolio move that matters</p>
                        </div>
                        <h2 className="mt-6 max-w-2xl text-2xl font-black leading-tight tracking-[-0.045em] sm:text-3xl">
                          {currentSnapshot.priority.title}
                        </h2>
                        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#6d7d77]">{currentSnapshot.priority.body}</p>
                        <div className="mt-6 flex flex-wrap gap-3">
                          <Button onClick={() => setActiveTab("goals")} className="rounded-full">
                            {currentSnapshot.priority.action} <ArrowRight size={16} />
                          </Button>
                          <Button 
                            variant="secondary" 
                            onClick={() => {
                              setShowAIDrawer(true);
                              handleSendChatMessage("Analyze my discretionary spending patterns");
                            }}
                            className="rounded-full border-[#dde5de] text-[#176b50]"
                          >
                            <Bot size={16} className="mr-1.5" /> Ask a follow-up
                          </Button>
                        </div>
                      </Card>
                    </section>

                    {/* Key Cards Row — ETH price, Portfolio Value, Active Goal */}
                    <section className="grid gap-4 md:grid-cols-3">
                      {/* On-chain Activity */}
                      <Card className="p-5 border-[#dde5de] bg-white">
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#70817b]">On-chain Activity</p>
                        <p className="mt-3 text-2xl font-black tracking-[-0.04em]">
                          {walletConnected ? `${transactions.length} Transactions` : "0 Transactions"}
                        </p>
                        <p className="mt-2 text-xs text-[#6d7d77] leading-relaxed">
                          {walletConnected && transactions.length > 0
                            ? `Executed across ${Array.from(new Set(transactions.map(t => t.chainName || "Ethereum"))).join(", ") || "Ethereum"}.`
                            : "Connect your wallet to analyze your recent transaction history."}
                        </p>
                      </Card>
                      {/* Total Portfolio Value */}
                      <Card className="p-5 border-[#dde5de]">
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#70817b]">Portfolio value (USD)</p>
                        <p className="mt-3 text-2xl font-black tracking-[-0.04em]">
                          ${activeCryptoPortfolio.reduce((s, t) => s + t.amount * t.priceUSD, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                        <p className="mt-2 text-xs text-[#6d7d77] leading-relaxed">
                          Total value of ETH, USDC, USDT and all detected tokens across all connected chains.
                        </p>
                      </Card>
                      <Card 
                        onClick={() => setActiveTab("goals")}
                        className="p-5 hover:border-[#176b50]/30 transition hover:shadow-md cursor-pointer border-[#dde5de] group"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#70817b]">{currentSnapshot.goal.title}</p>
                          <span className="text-sm font-black text-[#176b50]">{currentSnapshot.goal.progressPercent}%</span>
                        </div>
                        <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#edf2ec]">
                          <div 
                            className="h-full rounded-full bg-[#176b50] transition-all duration-300" 
                            style={{ width: `${currentSnapshot.goal.progressPercent}%` }} 
                          />
                        </div>
                        <p className="mt-3 text-[10px] font-bold text-[#a56518] truncate group-hover:text-[#176b50] transition">
                          {currentSnapshot.goal.paceLabel}
                        </p>
                      </Card>
                    </section>

                    {/* Portfolio allocation + Ask prompt */}
                    <section className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
                      <Card className="p-5 sm:p-6 border-[#dde5de] shadow-sm bg-white">
                        <div className="flex items-start justify-between gap-4 mb-6">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#70817b]">On-chain History</p>
                            <h2 className="mt-2 text-xl font-black tracking-[-0.04em]">Transaction Volume</h2>
                          </div>
                          
                          <div className="flex gap-1 rounded-full bg-[#f3f6f3] p-1">
                            {(["7d", "30d", "yearly"] as const).map((period) => (
                              <button
                                key={period}
                                onClick={() => setChartPeriod(period)}
                                className={cn(
                                  "rounded-full px-3 py-1 text-xs font-bold transition",
                                  chartPeriod === period
                                    ? "bg-[#176b50] text-white shadow-sm"
                                    : "text-[#6d7d77] hover:text-[#17231f]"
                                )}
                              >
                                {period === "7d" ? "7D" : period === "30d" ? "30D" : "Yearly"}
                              </button>
                            ))}
                          </div>
                        </div>

                        {!walletConnected ? (
                          <div className="flex flex-col items-center justify-center py-16 gap-3">
                            <LineChart size={32} className="text-[#c1ddd3] animate-pulse" />
                            <p className="text-xs text-[#70817b] text-center max-w-xs">
                              Connect your wallet to visualize your historical on-chain transaction volumes.
                            </p>
                          </div>
                        ) : (
                          <div className="h-[210px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={aggregatedChartData} margin={{ top: 10, right: 5, left: 5, bottom: 0 }}>
                                <defs>
                                  <linearGradient id="history-chart-grad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#176b50" stopOpacity={0.2} />
                                    <stop offset="100%" stopColor="#176b50" stopOpacity={0} />
                                  </linearGradient>
                                </defs>
                                <XAxis 
                                  dataKey="label" 
                                  axisLine={false} 
                                  tickLine={false} 
                                  tick={{ fill: "#7b8a84", fontSize: 10, fontWeight: 600 }} 
                                />
                                <RechartsTooltip
                                  cursor={{ stroke: "#b7c8c0", strokeDasharray: "4 4" }}
                                  formatter={(value) => [
                                    `$${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                                    "Volume"
                                  ]}
                                  labelClassName="font-bold text-[#17231f] text-xs"
                                  contentStyle={{ 
                                    borderRadius: 14, 
                                    borderColor: "#dde5de", 
                                    boxShadow: "0 8px 20px rgba(31,54,45,.08)",
                                    fontSize: 12
                                  }}
                                />
                                <Area 
                                  type="monotone" 
                                  dataKey="amount" 
                                  stroke="#176b50" 
                                  strokeWidth={2.5} 
                                  fill="url(#history-chart-grad)" 
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </Card>

                      <Card className="flex flex-col justify-between bg-[#e8f6f0] border border-[#bcecd7] p-6 rounded-3xl shadow-sm relative overflow-hidden">
                        <div className="absolute -bottom-10 -right-10 size-40 rounded-full bg-white/30" />
                        <div>
                          <div className="grid size-11 place-items-center rounded-2xl bg-white text-[#176b50] shadow-sm">
                            <Bot size={20} />
                          </div>
                          <h2 className="mt-5 text-2xl font-black tracking-[-0.05em] text-[#17231f]">Ask before spending.</h2>
                          <div 
                            className="mt-2 text-sm leading-6 text-[#495b56] cursor-pointer hover:text-[#176b50] transition min-h-[48px] flex items-center"
                            onClick={() => {
                              setShowAIDrawer(true);
                              handleSendChatMessage(VITAL_RECOMMENDATIONS[recommendationIndex]);
                            }}
                          >
                            <span className="italic">“{VITAL_RECOMMENDATIONS[recommendationIndex]}”</span>
                          </div>
                        </div>
                        <div className="flex gap-2 z-10">
                          <Button 
                            onClick={() => {
                              setShowAIDrawer(true);
                              handleSendChatMessage(VITAL_RECOMMENDATIONS[recommendationIndex]);
                            }}
                            className="mt-6 rounded-full shadow-sm"
                          >
                            Ask MoneyOS <ArrowRight size={16} />
                          </Button>
                          <Button 
                            variant="secondary"
                            onClick={() => setShowAffordabilityModal(true)}
                            className="mt-6 rounded-full bg-white/80 hover:bg-white text-[#176b50] border-transparent"
                          >
                            Run Check
                          </Button>
                        </div>
                      </Card>
                    </section>

                    {/* Behavioral Insights */}
                    <section>
                      <div className="flex items-end justify-between gap-4">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#70817b]">Your latest signals</p>
                          <h2 className="mt-2 text-2xl font-black tracking-[-0.05em]">Patterns worth noticing</h2>
                        </div>
                      </div>
                      <div className="mt-4 grid gap-4 md:grid-cols-2">
                        {loadingSignals ? (
                          <>
                            <Card className="flex min-h-[192px] flex-col justify-between p-5 border-[#dde5de] shadow-sm bg-white animate-pulse">
                              <div className="space-y-4">
                                <div className="h-3 w-1/4 rounded bg-gray-200" />
                                <div className="h-6 w-3/4 rounded bg-gray-200" />
                                <div className="space-y-2">
                                  <div className="h-4 w-full rounded bg-gray-200" />
                                  <div className="h-4 w-5/6 rounded bg-gray-200" />
                                </div>
                              </div>
                              <div className="h-4 w-1/3 rounded bg-gray-200" />
                            </Card>
                            <Card className="flex min-h-[192px] flex-col justify-between p-5 border-[#dde5de] shadow-sm bg-white animate-pulse">
                              <div className="space-y-4">
                                <div className="h-3 w-1/4 rounded bg-gray-200" />
                                <div className="h-6 w-3/4 rounded bg-gray-200" />
                                <div className="space-y-2">
                                  <div className="h-4 w-full rounded bg-gray-200" />
                                  <div className="h-4 w-5/6 rounded bg-gray-200" />
                                </div>
                              </div>
                              <div className="h-4 w-1/3 rounded bg-gray-200" />
                            </Card>
                          </>
                        ) : (
                          currentSnapshot.insights.map((insight) => (
                            <InsightCard
                              key={insight.id}
                              insight={insight}
                              onUnderstand={(q) => {
                                setShowAIDrawer(true);
                                handleSendChatMessage(q);
                              }}
                            />
                          ))
                        )}
                      </div>
                    </section>
                  </>
                )}
              </motion.div>
            )}

            {/* TAB: GOALS (Savings pacing) */}
            {activeTab === "goals" && (
              <motion.div
                key="goals"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
              <div className="flex items-center justify-between border-b border-[#dde5de] pb-5">
                <div>
                  <h1 className="text-3xl font-black tracking-[-0.05em] text-[#17231f]">Savings Milestones</h1>
                  <p className="text-sm text-[#6d7d77] mt-1">Review your active goal paces, deadlines, and adaptive recommendations.</p>
                </div>
              </div>

              {!walletConnected ? (
                <Card className="flex flex-col items-center justify-center text-center p-12 border-[#dde5de] shadow-sm bg-white rounded-3xl min-h-[400px]">
                  <div className="size-16 rounded-3xl bg-[#dcefe7] flex items-center justify-center text-[#176b50] animate-bounce">
                    <GoalIcon size={32} />
                  </div>
                  <h2 className="text-2xl font-black tracking-[-0.03em] text-[#17231f] mt-6">Connect Your Wallet</h2>
                  <p className="text-sm text-[#6d7d77] max-w-sm mt-3 leading-6">
                    Connect your EVM wallet to track your savings goals against your real on-chain crypto portfolio.
                  </p>
                  <div className="mt-8">
                    <ConnectButton chainStatus="none" />
                  </div>
                </Card>
              ) : (
                <>
                <div className="grid gap-6 md:grid-cols-2">
                  {activeGoal ? (
                    <Card className="p-6 border-[#dde5de] shadow-sm bg-white space-y-6">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#dcefe7] px-2.5 py-1 text-xs font-bold text-[#176b50] border border-[#a9dfcc]">
                            <GoalIcon size={12} /> Active Goal
                          </span>
                          <h2 className="text-2xl font-black tracking-[-0.04em] text-[#17231f] mt-3">{activeGoal.name}</h2>
                        </div>
                        <div className="text-right">
                          <span className="text-xs text-[#70817b] font-bold block uppercase tracking-wider">Remaining</span>
                          <span className="text-lg font-black text-[#17231f] mt-1 block">
                            {formatMoney(activeGoal.targetAmountMinor - activeGoal.savedAmountMinor)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-sm font-bold">
                          <span className="text-[#6d7d77]">Pace Ratio Progress</span>
                          <span className="text-[#176b50]">{((activeGoal.savedAmountMinor / activeGoal.targetAmountMinor)*100).toFixed(0)}%</span>
                        </div>
                        <div className="h-3 overflow-hidden rounded-full bg-[#edf2ec]">
                          <div 
                            className="h-full rounded-full bg-[#176b50]" 
                            style={{ width: `${(activeGoal.savedAmountMinor / activeGoal.targetAmountMinor)*100}%` }} 
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#f2f4f1] text-center">
                        <div>
                          <span className="text-[10px] font-bold text-[#70817b] block uppercase">Target</span>
                          <span className="text-sm font-black text-[#17231f] mt-1 block">{formatMoney(activeGoal.targetAmountMinor)}</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-[#70817b] block uppercase">Saved</span>
                          <span className="text-sm font-black text-[#17231f] mt-1 block">{formatMoney(activeGoal.savedAmountMinor)}</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-[#70817b] block uppercase">Deadline</span>
                          <span className="text-xs font-black text-[#a56518] mt-1.5 block">{activeGoal.deadlineDate}</span>
                        </div>
                      </div>
                    </Card>
                  ) : (
                    <Card className="p-6 border-[#dde5de] shadow-sm bg-[#fbfcfb] flex flex-col items-center justify-center text-center min-h-[220px]">
                      <GoalIcon size={32} className="text-[#6d7d77]" />
                      <p className="mt-4 text-sm font-bold text-[#17231f]">No active goals</p>
                      <p className="text-xs text-[#6d7d77] max-w-xs mt-1">Create a new milestone below to start tracking your savings pacing.</p>
                    </Card>
                  )}

                  <Card className="p-6 border-[#dde5de] shadow-sm bg-white flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-[#176b50] font-black uppercase text-[11px] tracking-wider">
                        <Sparkles size={14} /> Adaptive Pacing Engine
                      </div>
                      <h3 className="text-lg font-black tracking-[-0.02em] text-[#17231f] mt-3">Restore Milestones</h3>
                      <p className="text-sm leading-6 text-[#6d7d77] mt-2">
                        Our engine compares your daily savings contribution rate to recent category spend volatility. Saving more this week locks your deadline.
                      </p>

                      {activeGoal ? (
                        <div className="mt-4 p-4 rounded-2xl bg-[#fdf5e2] border border-[#f5dca2] text-xs font-bold text-[#a56518] leading-relaxed">
                          {calculateGoalPace(activeGoal).suggestion}
                        </div>
                      ) : (
                        <div className="mt-4 p-4 rounded-2xl bg-[#f3f6f3] border border-[#dde5de] text-xs font-semibold text-[#6d7d77] leading-relaxed">
                          Configure a goal to receive adaptive paced recommendations.
                        </div>
                      )}
                    </div>

                    <div className="mt-6 flex justify-end gap-2">
                      <Button onClick={() => setShowAffordabilityModal(true)} variant="secondary" className="rounded-full" disabled={!activeGoal}>
                        Run Purchase Impact
                      </Button>
                    </div>
                  </Card>
                </div>

                <div className="mt-8 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-black tracking-[-0.03em] text-[#17231f]">All Milestones</h2>
                      <p className="text-xs text-[#6d7d77] mt-0.5">Track, select, edit or create new targets.</p>
                    </div>
                    <Button
                      onClick={() => {
                        setEditingGoal(null);
                        setGoalFormName("");
                        setGoalFormTarget("");
                        setGoalFormSaved("");
                        setGoalFormDeadline("");
                        setShowGoalModal(true);
                      }}
                      className="rounded-full bg-[#176b50] hover:bg-[#11523d] text-white text-xs font-bold px-4 py-2"
                    >
                      + Add New Goal
                    </Button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {goals.map((g) => {
                      const isActive = activeGoal ? g.id === activeGoal.id : false;
                      const progress = Math.min(Math.round((g.savedAmountMinor / g.targetAmountMinor) * 100), 100);
                      return (
                        <Card key={g.id} className={cn("p-5 border-[#dde5de] shadow-sm bg-white flex flex-col justify-between hover:shadow-md transition relative rounded-3xl", isActive && "border-[#176b50] ring-1 ring-[#176b50]")}>
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <span className="font-black text-[#17231f] tracking-tight text-base block break-words max-w-[70%]">{g.name}</span>
                              {isActive ? (
                                <span className="rounded-full bg-[#e8f6f0] border border-[#a9dfcc] text-[10px] font-black text-[#176b50] px-2 py-0.5 uppercase tracking-wider">Active</span>
                              ) : (
                                <button
                                  onClick={() => setActiveGoalId(g.id)}
                                  className="text-[10px] font-black text-[#6d7d77] hover:text-[#176b50] hover:underline text-left"
                                >
                                  Make Active
                                </button>
                              )}
                            </div>
                            
                            <div className="space-y-1.5">
                              <div className="flex justify-between text-xs font-bold text-[#6d7d77]">
                                <span>Progress</span>
                                <span>{progress}%</span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-[#edf2ec]">
                                <div className="h-full rounded-full bg-[#176b50]" style={{ width: `${progress}%` }} />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs border-t border-[#f2f4f1] pt-3">
                              <div>
                                <span className="text-[9px] font-bold text-[#70817b] uppercase block">Target</span>
                                <span className="font-black text-[#17231f]">{formatMoney(g.targetAmountMinor)}</span>
                              </div>
                              <div>
                                <span className="text-[9px] font-bold text-[#70817b] uppercase block">Saved</span>
                                <span className="font-black text-[#17231f]">{formatMoney(g.savedAmountMinor)}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between mt-5 pt-3 border-t border-[#f2f4f1]">
                            <span className="text-[10px] font-bold text-[#a56518]">Deadline: {g.deadlineDate}</span>
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  setEditingGoal(g);
                                  setGoalFormName(g.name);
                                  setGoalFormTarget((g.targetAmountMinor / 100).toString());
                                  setGoalFormSaved((g.savedAmountMinor / 100).toString());
                                  setGoalFormDeadline(g.deadlineDate);
                                  setShowGoalModal(true);
                                }}
                                className="text-[10px] font-black text-[#176b50] hover:underline"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => {
                                  setGoals(prev => {
                                    const next = prev.filter(item => item.id !== g.id);
                                    if (isActive) {
                                      if (next.length > 0) {
                                        setActiveGoalId(next[0].id);
                                      } else {
                                        setActiveGoalId("");
                                      }
                                    }
                                    return next;
                                  });
                                }}
                                className="text-[10px] font-black text-red-600 hover:underline"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              </>
              )}
            </motion.div>
          )}

            {activeTab === "crypto" && (
              <motion.div
                key="crypto"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.15 }}
                className="space-y-8"
              >
                {/* Header segment — no connect button here */}
                <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                  <div>
                    <p className="text-sm font-semibold text-[#176b50]">Crypto Asset Dashboard</p>
                    <h1 className="text-3xl font-black tracking-[-0.04em] text-[#17231f] sm:text-4xl">
                      EVM Crypto Portfolio
                    </h1>
                  </div>
                </section>

                {!walletConnected ? (
                  <Card className="flex flex-col items-center justify-center text-center p-12 border-[#dde5de] shadow-sm bg-white rounded-3xl min-h-[400px]">
                    <div className="size-16 rounded-3xl bg-[#dcefe7] flex items-center justify-center text-[#176b50] animate-bounce">
                      <Coins size={32} />
                    </div>
                    <h2 className="text-2xl font-black tracking-[-0.03em] text-[#17231f] mt-6">
                      Connect Your EVM Wallet
                    </h2>
                    <p className="text-sm text-[#6d7d77] max-w-md mt-3 leading-6">
                      Use the Connect Wallet button in the top navigation bar to link your EVM wallet and load your real-time multi-chain portfolio.
                    </p>
                    <div className="mt-8">
                      <ConnectButton chainStatus="none" />
                    </div>
                  </Card>
                ) : (
                  /* Connected Wallet Portfolio Desk */
                  <div className="space-y-8">
                    {/* All Chains — Total Overview */}
                    <section>
                      <div className="flex items-center gap-2 mb-4">
                        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#70817b]">All Chains</span>
                        <span className="h-px flex-1 bg-[#dde5de]" />
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                        <div className="lg:col-span-1">
                          <Card className="p-6 border-[#dde5de] shadow-sm bg-white rounded-3xl h-full">
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-[#70817b] font-bold uppercase tracking-wider block">Portfolio Net Worth</span>
                              <button
                                onClick={fetchLivePrices}
                                className="flex items-center gap-1 text-[10px] font-bold text-[#176b50] hover:opacity-70 transition"
                              >
                                <RefreshCw size={12} className={loadingPrices ? "animate-spin" : ""} />
                                {loadingPrices ? "Updating…" : "Refresh"}
                              </button>
                            </div>
                            <div className="mt-3 flex items-baseline gap-2">
                              <span className="text-4xl font-black text-[#17231f] tracking-tight">
                                {formatMoney(
                                  activeCryptoPortfolio.reduce((sum, t) => sum + (t.amount * t.priceUSD), 0) * 100
                                )}
                              </span>
                            </div>
                            <p className="text-xs text-[#6d7d77] mt-1.5">
                              Address: <code className="bg-[#f3f6f3] px-2 py-0.5 rounded font-mono font-bold text-[#176b50] break-all">{walletAddress}</code>
                            </p>
                            <div className="mt-5 pt-4 border-t border-[#f2f4f1] grid grid-cols-3 gap-3 text-center">
                              {(["ETH", "USDC", "USDT"] as const).map(sym => {
                                const total = activeCryptoPortfolio
                                  .filter(t => t.symbol === sym)
                                  .reduce((sum, t) => sum + (t.amount * t.priceUSD), 0);
                                return (
                                  <div key={sym}>
                                    <span className="text-[9px] font-bold text-[#70817b] block uppercase">{sym}</span>
                                    <span className="text-sm font-black text-[#17231f] mt-1 block">${total.toFixed(2)}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </Card>
                        </div>
                        <div className="lg:col-span-2">
                          <Card className="p-6 border-[#dde5de] shadow-sm bg-white rounded-3xl">
                            <div className="flex items-center justify-between mb-4">
                              <h3 className="text-md font-black tracking-[-0.02em] text-[#17231f] lowercase">all assets</h3>
                              {loadingOnChain && (
                                <span className="text-[10px] text-[#176b50] font-bold uppercase tracking-wider animate-pulse">Syncing via Zerion...</span>
                              )}
                              {!loadingOnChain && zerionIndexing && (
                                <span className="text-[10px] text-[#a56518] font-bold uppercase tracking-wider animate-pulse">Indexing wallet...</span>
                              )}
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-sm">
                                <thead>
                                  <tr className="border-b border-[#dde5de] text-xs font-bold text-[#70817b] uppercase tracking-wider">
                                    <th className="pb-3">Asset</th>
                                    <th className="pb-3 text-right">Balance</th>
                                    <th className="pb-3 text-right">Price</th>
                                    <th className="pb-3 text-right">Value (USD)</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#f2f4f1]">
                                  {activeCryptoPortfolio.map((t, idx) => (
                                    <tr key={idx} className="hover:bg-[#fcfdfc]">
                                      <td className="py-4 flex items-center gap-3">
                                        <div className="size-8 rounded-full bg-[#f3f6f3] flex items-center justify-center font-extrabold text-sm border border-[#dde5de] overflow-hidden">
                                          {t.logo && t.logo.startsWith("http") ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={t.logo} alt={t.symbol} className="size-full object-cover" />
                                          ) : t.logo ? (
                                            t.logo
                                          ) : (
                                            <span className="text-[#176b50]">{t.symbol[0]}</span>
                                          )}
                                        </div>
                                        <div>
                                          <span className="font-bold text-[#17231f] block">{t.symbol}</span>
                                          <span className="text-[10px] text-[#70817b] uppercase font-bold">{t.chainName}</span>
                                        </div>
                                      </td>
                                      <td className="py-4 text-right font-mono font-bold text-[#17231f]">
                                        {t.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })}
                                      </td>
                                      <td className="py-4 text-right text-xs text-[#6d7d77] font-semibold">
                                        ${t.priceUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                                      </td>
                                      <td className="py-4 text-right font-black text-[#176b50]">
                                        ${(t.amount * t.priceUSD).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        {t.amount === 0 && <span className="text-[10px] text-[#aaa] ml-1">$0.00</span>}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </Card>
                        </div>
                      </div>
                    </section>

                    {/* Per-chain breakdown — built dynamically from Zerion data */}
                    {(() => {
                      const chainEmoji: Record<string, string> = {
                        ethereum: "⛓️", arbitrum: "🔵", base: "🛡️",
                        polygon: "🟣", "binance-smart-chain": "🟡",
                        optimism: "🔴", avalanche: "🔺", solana: "🟢",
                      };
                      // Collect unique chain slugs from the portfolio
                      const chains = Array.from(new Set(activeCryptoPortfolio.map(t => t.chain)));
                      return chains.map(chainSlug => {
                        const chainAssets = activeCryptoPortfolio.filter(t => t.chain === chainSlug);
                        const chainTotal = chainAssets.reduce((sum, t) => sum + (t.amount * t.priceUSD), 0);
                        const chainName = chainAssets[0]?.chainName ?? chainSlug;
                        return (
                          <section key={chainSlug}>
                            <div className="flex items-center gap-2 mb-4">
                              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#70817b]">
                                {chainEmoji[chainSlug] ?? "🔗"} {chainName}
                              </span>
                              <span className="h-px flex-1 bg-[#dde5de]" />
                              <span className="text-xs font-black text-[#176b50]">${chainTotal.toFixed(2)}</span>
                            </div>
                            <Card className="p-5 border-[#dde5de] shadow-sm bg-white rounded-2xl">
                              <div className="divide-y divide-[#f2f4f1]">
                                {chainAssets.map((t, idx) => (
                                  <div key={idx} className="flex items-center justify-between py-3">
                                    <div className="flex items-center gap-3">
                                      <div className="size-8 rounded-full bg-[#f3f6f3] flex items-center justify-center font-extrabold text-sm border border-[#dde5de] overflow-hidden">
                                        {t.logo && t.logo.startsWith("http") ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img src={t.logo} alt={t.symbol} className="size-full object-cover" />
                                        ) : t.logo ? (
                                          t.logo
                                        ) : (
                                          <span className="text-[#176b50]">{t.symbol[0]}</span>
                                        )}
                                      </div>
                                      <div>
                                        <span className="font-bold text-[#17231f] text-sm block">{t.symbol}</span>
                                        <span className="text-[10px] text-[#70817b]">{t.amount.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 6 })} tokens</span>
                                      </div>
                                    </div>
                                    <div className="text-right">
                                      <span className="font-black text-[#176b50] text-sm block">${(t.amount * t.priceUSD).toFixed(2)}</span>
                                      <span className="text-[10px] text-[#70817b]">${t.priceUSD.toFixed(2)} / token</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </Card>
                          </section>
                        );
                      });
                    })()}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Bottom Tab Selection */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#dde5de] bg-white/95 px-2 py-2 backdrop-blur-xl lg:hidden">
        {navItems.map((item) => (
          <button
            key={item.key}
            onClick={() => setActiveTab(item.key as "overview" | "goals" | "crypto")}
            className={cn(
              "flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-bold transition",
              activeTab === item.key ? "text-[#176b50]" : "text-[#7b8a84]"
            )}
          >
            <item.icon size={18} />
            {item.label}
          </button>
        ))}
        <button
          onClick={() => setShowAIDrawer(true)}
          className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-bold text-[#7b8a84] hover:text-[#176b50] transition"
        >
          <Bot size={18} />
          Ask
        </button>
      </nav>



      {/* MODAL: Affordability Check */}
      {showAffordabilityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl border border-[#dde5de] space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#f2f4f1]">
              <div className="flex items-center gap-1.5 text-[#176b50]">
                <Compass size={18} />
                <h2 className="text-lg font-black tracking-[-0.04em]">Affordability Check</h2>
              </div>
              <button 
                onClick={() => {
                  setShowAffordabilityModal(false);
                  setAffResult(null);
                }}
                className="rounded-full p-1.5 text-[#6d7d77] hover:bg-[#f6f7f2]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#70817b]">What are you buying?</label>
                  <input
                    type="text"
                    value={affItem}
                    onChange={(e) => setAffItem(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl border border-[#dde5de] text-sm focus:outline-none focus:border-[#176b50] font-semibold text-[#17231f] placeholder:font-normal placeholder:text-[#aab5b0]"
                    placeholder="e.g. MacBook Pro, Tesla, Holiday"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#70817b]">Price (USD)</label>
                  <input
                    type="number"
                    value={affPrice}
                    onChange={(e) => setAffPrice(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl border border-[#dde5de] text-sm focus:outline-none focus:border-[#176b50] font-semibold text-[#17231f] placeholder:font-normal placeholder:text-[#aab5b0]"
                    placeholder="e.g. 1500"
                  />
                </div>
              </div>

              <Button
                onClick={handleCheckAffordability}
                disabled={loadingAffAdvice}
                className="w-full rounded-xl py-6 font-bold shadow-sm"
              >
                {loadingAffAdvice ? "Analysing with AI…" : "Run AI Affordability Check"}
              </Button>
            </div>

            <AnimatePresence mode="wait">
              {loadingAffAdvice && !affResult && (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-3 p-5 rounded-2xl border border-[#dde5de] bg-[#fbfcfb] animate-pulse"
                >
                  <div className="h-4 w-1/3 rounded-full bg-[#edf2ec]" />
                  <div className="h-8 w-1/2 rounded-full bg-[#edf2ec]" />
                  <div className="h-3 w-full rounded-full bg-[#edf2ec]" />
                  <div className="h-3 w-5/6 rounded-full bg-[#edf2ec]" />
                  <div className="h-3 w-4/5 rounded-full bg-[#edf2ec]" />
                </motion.div>
              )}
              {affResult && (
                <motion.div
                  key="result"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-5 max-h-[420px] overflow-y-auto"
                >
                  {/* Decision score header */}
                  <div className="p-5 rounded-2xl bg-[#173d32] text-white flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a9dfcc]">AI Decision Score</p>
                      <p className="mt-2 text-4xl font-black tracking-[-0.08em]">{affResult.decisionScore}<span className="text-sm font-normal text-[#a9dfcc] ml-1">/ 100</span></p>
                    </div>
                    <span className={cn(
                      "px-4 py-1.5 rounded-full text-xs font-black tracking-wide",
                      affResult.decisionScore >= 70 ? "bg-[#176b50] text-white" :
                      affResult.decisionScore >= 45 ? "bg-[#a56518] text-white" :
                      "bg-[#bd2e2e] text-white"
                    )}>
                      {affResult.decisionLabel}
                    </span>
                  </div>

                  {/* Portfolio impact */}
                  <div className="px-1 space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#70817b]">Portfolio Impact</p>
                    <p className="text-sm font-semibold text-[#17231f] leading-relaxed">{affResult.portfolioImpact}</p>
                  </div>

                  {/* Goal progression */}
                  <div className="px-1 space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#70817b]">Goal Progression</p>
                    <p className="text-sm font-semibold text-[#17231f] leading-relaxed">{affResult.goalProgression}</p>
                  </div>

                  {/* Recommendations */}
                  {affResult.recommendations?.length > 0 && (
                    <div className="px-1 space-y-2">
                      <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#70817b]">Advisor Recommendations</p>
                      <ul className="space-y-2">
                        {affResult.recommendations.map((rec, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-sm font-semibold text-[#17231f] leading-relaxed">
                            <span className="mt-1.5 size-1.5 rounded-full bg-[#176b50] shrink-0" />
                            {rec}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}      {/* MODAL: Goal Creation / Editing */}
      {showGoalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-[#dde5de] space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#f2f4f1]">
              <div className="flex items-center gap-1.5 text-[#176b50]">
                <GoalIcon size={18} />
                <h2 className="text-lg font-black tracking-[-0.04em]">
                  {editingGoal ? "Edit Savings Milestone" : "Add Savings Milestone"}
                </h2>
              </div>
              <button
                onClick={() => setShowGoalModal(false)}
                className="rounded-full p-1.5 text-[#6d7d77] hover:bg-[#f6f7f2]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#70817b]">Milestone Name</label>
                <input
                  type="text"
                  value={goalFormName}
                  onChange={(e) => setGoalFormName(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl border border-[#dde5de] text-sm focus:outline-none focus:border-[#176b50] font-black text-[#17231f]"
                  placeholder="e.g. New Macbook Pro"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#70817b]">Target Amount ($)</label>
                  <input
                    type="number"
                    value={goalFormTarget}
                    onChange={(e) => setGoalFormTarget(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl border border-[#dde5de] text-sm focus:outline-none focus:border-[#176b50] font-black text-[#17231f]"
                    placeholder="e.g. 2000"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#70817b]">Saved Amount ($)</label>
                  <input
                    type="number"
                    value={goalFormSaved}
                    onChange={(e) => setGoalFormSaved(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl border border-[#dde5de] text-sm focus:outline-none focus:border-[#176b50] font-black text-[#17231f]"
                    placeholder="e.g. 1200"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#70817b]">Deadline Date</label>
                <input
                  type="date"
                  value={goalFormDeadline}
                  onChange={(e) => setGoalFormDeadline(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl border border-[#dde5de] text-sm focus:outline-none focus:border-[#176b50] font-black text-[#17231f]"
                />
              </div>

              <Button
                onClick={() => {
                  const targetVal = parseFloat(goalFormTarget);
                  const savedVal = parseFloat(goalFormSaved);
                  if (!goalFormName.trim() || isNaN(targetVal) || targetVal <= 0 || isNaN(savedVal) || savedVal < 0 || !goalFormDeadline) {
                    alert("Please provide valid inputs for all fields.");
                    return;
                  }

                  const targetMinor = Math.round(targetVal * 100);
                  const savedMinor = Math.round(savedVal * 100);

                  if (editingGoal) {
                    setGoals(prev => prev.map(g => g.id === editingGoal.id ? {
                      ...g,
                      name: goalFormName,
                      targetAmountMinor: targetMinor,
                      savedAmountMinor: savedMinor,
                      deadlineDate: goalFormDeadline
                    } : g));
                  } else {
                    const newGoal: SavingsGoal = {
                      id: Math.random().toString(36).substring(2, 11),
                      name: goalFormName,
                      targetAmountMinor: targetMinor,
                      savedAmountMinor: savedMinor,
                      deadlineDate: goalFormDeadline
                    };
                    setGoals(prev => [...prev, newGoal]);
                    setActiveGoalId(newGoal.id);
                  }

                  setShowGoalModal(false);
                }}
                className="w-full rounded-full bg-[#176b50] hover:bg-[#11523d] text-white py-4 text-xs font-bold mt-2"
              >
                {editingGoal ? "Save Goal Changes" : "Create New Goal"}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
      {/* DRAWER: Grounded AI Assistant chat */}
      <AnimatePresence>
        {showAIDrawer && (
          <>
            {/* Backdrop */}
            <div 
              onClick={() => setShowAIDrawer(false)}
              className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            />
            {/* Drawer */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white border-l border-[#dde5de] shadow-2xl flex flex-col justify-between"
            >
              {/* Drawer Header */}
              <div className="p-5 border-b border-[#dde5de] flex items-center justify-between bg-[#fbfcfb]">
                <div className="flex items-center gap-2">
                  <div className="grid size-9 place-items-center rounded-xl bg-[#176b50] text-white">
                    <Bot size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black tracking-tight text-[#17231f]">Ask MoneyOS</h3>
                    <span className="text-[10px] font-bold text-[#176b50] flex items-center gap-0.5">
                      <span className="size-1.5 bg-[#176b50] rounded-full animate-pulse" /> Grounded Assistant Live
                    </span>
                  </div>
                </div>
                <button 
                  onClick={() => setShowAIDrawer(false)}
                  className="rounded-full p-1.5 text-[#6d7d77] hover:bg-[#f6f7f2]"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Chat Thread */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#fbfcfb]/50">
                {chatMessages.map((msg, idx) => (
                  <div 
                    key={idx} 
                    className={cn(
                      "flex flex-col max-w-[85%] rounded-2xl p-4 text-xs shadow-sm",
                      msg.sender === "user" 
                        ? "ml-auto bg-[#176b50] text-white rounded-tr-none" 
                        : "mr-auto bg-white border border-[#dde5de] text-[#17231f] rounded-tl-none leading-relaxed"
                    )}
                  >
                    <p className="font-semibold whitespace-pre-line">{msg.text}</p>
                    <span className={cn(
                      "text-[9px] mt-1.5 text-right block",
                      msg.sender === "user" ? "text-white/60" : "text-[#70817b]"
                    )}>
                      {msg.time}
                    </span>
                  </div>
                ))}
                {isAISending && (
                  <div className="mr-auto bg-white border border-[#dde5de] text-[#17231f] rounded-2xl rounded-tl-none p-4 max-w-[85%] shadow-sm flex items-center gap-2">
                    <span className="size-1.5 bg-[#176b50] rounded-full animate-bounce" />
                    <span className="size-1.5 bg-[#176b50] rounded-full animate-bounce [animation-delay:0.2s]" />
                    <span className="size-1.5 bg-[#176b50] rounded-full animate-bounce [animation-delay:0.4s]" />
                    <span className="text-[10px] text-[#70817b] font-bold ml-1">Fact-checking offline ledger...</span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>


              {/* Chat Input */}
              <div className="p-4 border-t border-[#dde5de] bg-white flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendChatMessage()}
                  className="flex-1 px-4 py-2.5 rounded-full border border-[#dde5de] text-xs focus:outline-none focus:border-[#176b50]"
                  placeholder="Ask a question..."
                />
                <button
                  onClick={() => handleSendChatMessage()}
                  className="size-9 rounded-full bg-[#176b50] text-white flex items-center justify-center shadow-md hover:shadow-lg transition"
                >
                  <Send size={14} />
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* MODAL: Statement Ingestion */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl border border-[#dde5de] space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#f2f4f1]">
              <div className="flex items-center gap-1.5 text-[#176b50]">
                <Upload size={18} />
                <h2 className="text-lg font-black tracking-[-0.04em]">Upload Bank Statement</h2>
              </div>
              <button
                onClick={() => setShowUploadModal(false)}
                className="rounded-full p-1.5 text-[#6d7d77] hover:bg-[#f6f7f2]"
              >
                <X size={18} />
              </button>
            </div>
            <StatementDropzone />
          </motion.div>
        </div>
      )}

      {/* MODAL: Uncertain Transactions Review */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl border border-[#dde5de] space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#f2f4f1]">
              <div className="flex items-center gap-1.5 text-[#176b50]">
                <Compass size={18} />
                <h2 className="text-lg font-black tracking-[-0.04em]">Review Ingested Statement</h2>
              </div>
              <button
                onClick={() => setShowReviewModal(false)}
                className="rounded-full p-1.5 text-[#6d7d77] hover:bg-[#f6f7f2]"
              >
                <X size={18} />
              </button>
            </div>
            <UncertainReview onSave={(confirmedTxs) => {
              // Merge uploaded transactions with existing ones
              setTransactions(prev => {
                const existingIds = new Set(prev.map(t => t.id));
                const uniqueNew = confirmedTxs.filter(t => !existingIds.has(t.id));
                return [...uniqueNew, ...prev];
              });
            }} />
          </motion.div>
        </div>
      )}
    </div>
  );
}
