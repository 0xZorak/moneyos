export type Insight = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  tone: "emerald" | "amber" | "neutral";
  value: string;
};

export type DashboardSnapshot = {
  userName: string;
  health: {
    score: number;
    label: string;
    diagnosis: string;
    strength: string;
    weakness: string;
  };
  safeToSpendMinor: number;
  spentThisMonthMinor: number;
  spentDeltaPercent: number;
  goal: {
    title: string;
    progressPercent: number;
    savedMinor: number;
    targetMinor: number;
    paceLabel: string;
  };
  priority: {
    title: string;
    body: string;
    action: string;
  };
  chart: { label: string; amountMinor: number }[];
  insights: Insight[];
};

export const dashboardFixture: DashboardSnapshot = {
  userName: "Ada",
  health: {
    score: 74,
    label: "Steady",
    diagnosis: "Your finances are stable, but late-month cash burn needs attention.",
    strength: "Savings consistency",
    weakness: "Transport overspending",
  },
  safeToSpendMinor: 8_640_000,
  spentThisMonthMinor: 18_420_000,
  spentDeltaPercent: 12,
  goal: {
    title: "Laptop fund",
    progressPercent: 62,
    savedMinor: 31_000_000,
    targetMinor: 50_000_000,
    paceLabel: "₦12,000 behind pace",
  },
  priority: {
    title: "Transport is pulling your laptop goal off pace.",
    body: "You spent 28% more on rides this month. Saving ₦4,000 this week keeps your goal within reach.",
    action: "See the pattern",
  },
  chart: [
    { label: "Mon", amountMinor: 760_000 },
    { label: "Tue", amountMinor: 420_000 },
    { label: "Wed", amountMinor: 1_140_000 },
    { label: "Thu", amountMinor: 680_000 },
    { label: "Fri", amountMinor: 1_520_000 },
    { label: "Sat", amountMinor: 2_090_000 },
    { label: "Sun", amountMinor: 930_000 },
  ],
  insights: [
    {
      id: "awaiting-wallet",
      eyebrow: "Portfolio Scan",
      title: "Connect your wallet to see signals",
      body: "Once your EVM wallet is connected, Wei-Agent will analyse your on-chain transaction history and asset balances to surface real spending patterns.",
      tone: "neutral",
      value: "Pending",
    },
    {
      id: "awaiting-ai",
      eyebrow: "AI Analysis",
      title: "Live insights load automatically",
      body: "After your wallet syncs, our AI will audit gas fees, stablecoin concentration, yield opportunities and trading frequency to highlight what matters most.",
      tone: "neutral",
      value: "Pending",
    },
  ],
};
