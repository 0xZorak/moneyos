export type NormalizedTransaction = {
  id: string;
  date: string;
  description: string;
  amountMinor: number;
  category: string;
  status: "confirmed" | "uncertain";
  reason?: string;
  chain?: string;
  chainName?: string;
};

export type HealthScoreBreakdown = {
  score: number;
  status: "Excellent" | "Good" | "Steady" | "Vulnerable" | "Critical";
  savingsConsistency: number; // 0..25
  cashFlowStability: number;  // 0..20
  billCoverage: number;       // 0..20
  spendingControl: number;    // 0..20
  goalProgress: number;       // 0..15
  strengths: string[];
  weaknesses: string[];
  diagnosis: string;
};

export type SavingsGoal = {
  id: string;
  name: string;
  targetAmountMinor: number;
  savedAmountMinor: number;
  deadlineDate: string; // YYYY-MM-DD
};

export type AffordabilityResult = {
  score: number;
  risk: "low" | "moderate" | "high";
  recommendation: string;
  goalImpact: string;
  safetyBufferBreached: boolean;
  billsUncovered: boolean;
  projectedBalanceMinor: number;
  evidence: string[];
};

/**
 * Calculates a deterministic, explainable Money Health Score based on actual transactions
 * and active savings goals.
 */
export function calculateHealthScore(
  transactions: NormalizedTransaction[],
  goals: SavingsGoal[] = []
): HealthScoreBreakdown {
  // Safe fallbacks if no history exists
  if (transactions.length === 0) {
    return {
      score: 75,
      status: "Steady",
      savingsConsistency: 18,
      cashFlowStability: 15,
      billCoverage: 15,
      spendingControl: 15,
      goalProgress: 12,
      strengths: ["No active debt markers detected."],
      weaknesses: ["Sparse on-chain history. Connect your EVM wallet to fetch and analyze your transactions."],
      diagnosis: "Connect your EVM wallet to compute your personalized Crypto Health Score."
    };
  }

  // 1. Savings Consistency (0..25)
  // Calculate ratio of net-positive income vs expenses
  const totalIncome = transactions
    .filter(t => t.amountMinor > 0)
    .reduce((sum, t) => sum + t.amountMinor, 0);
  const totalExpenses = Math.abs(
    transactions
      .filter(t => t.amountMinor < 0)
      .reduce((sum, t) => sum + t.amountMinor, 0)
  );

  let savingsConsistency = 15; // default baseline
  if (totalIncome > 0) {
    const savingsRatio = (totalIncome - totalExpenses) / totalIncome;
    if (savingsRatio >= 0.3) savingsConsistency = 25;
    else if (savingsRatio >= 0.15) savingsConsistency = 21;
    else if (savingsRatio > 0) savingsConsistency = 17;
    else savingsConsistency = 8;
  }

  // 2. Cash-Flow Stability (0..20)
  // Volatility of spending patterns
  let cashFlowStability = 16;
  const discretionaryExp = transactions
    .filter(t => t.amountMinor < 0 && (t.category === "Food" || t.category === "Subscriptions" || t.category === "Transport"))
    .reduce((sum, t) => sum + Math.abs(t.amountMinor), 0);

  if (discretionaryExp > totalIncome * 0.5) {
    cashFlowStability = 10; // high burn rate penalty
  } else if (discretionaryExp > totalIncome * 0.3) {
    cashFlowStability = 14;
  } else if (totalIncome > 0) {
    cashFlowStability = 20;
  }

  // 3. Bill Coverage (0..20)
  // Essential bills vs income
  let billCoverage = 18;
  const billsExp = transactions
    .filter(t => t.category === "Bills")
    .reduce((sum, t) => sum + Math.abs(t.amountMinor), 0);

  if (billsExp > totalIncome * 0.4) {
    billCoverage = 10;
  } else if (billsExp > totalIncome * 0.25) {
    billCoverage = 15;
  } else if (totalIncome > 0) {
    billCoverage = 20;
  }

  // 4. Spending Control (0..20)
  // Discretionary spend category trend comparison
  let spendingControl = 16;
  if (totalExpenses > totalIncome * 0.9) {
    spendingControl = 10;
  } else if (totalExpenses > totalIncome * 0.7) {
    spendingControl = 14;
  } else if (totalIncome > 0) {
    spendingControl = 20;
  }

  // 5. Goal Progress (0..15)
  let goalProgress = 12;
  if (goals.length > 0) {
    const avgProgress = goals.reduce((sum, g) => sum + (g.savedAmountMinor / g.targetAmountMinor), 0) / goals.length;
    if (avgProgress >= 0.8) goalProgress = 15;
    else if (avgProgress >= 0.5) goalProgress = 12;
    else if (avgProgress >= 0.2) goalProgress = 9;
    else goalProgress = 5;
  }

  const score = savingsConsistency + cashFlowStability + billCoverage + spendingControl + goalProgress;

  let status: HealthScoreBreakdown["status"] = "Steady";
  let diagnosis = "Your financial pulse is stable. Discretionary spending remains within safety limits.";

  if (score >= 85) {
    status = "Excellent";
    diagnosis = "Exceptional financial safety margin! Your savings consistency is robust, and bills are covered with high buffer.";
  } else if (score >= 70) {
    status = "Good";
    diagnosis = "Healthy state. Your discretionary spending is controlled, but consider increasing your goal deposits.";
  } else if (score >= 50) {
    status = "Steady";
    diagnosis = "Stable with watchpoints. High food or transport cash burn is narrowing your monthly safety buffers.";
  } else if (score >= 30) {
    status = "Vulnerable";
    diagnosis = "Caution: Monthly outlays are outpacing stable inflow. Safe-to-spend headroom is narrow.";
  } else {
    status = "Critical";
    diagnosis = "High alert: Substantial savings deficit. Focus entirely on reducing non-essential subscriptions and food costs.";
  }

  // Build granular list of explainable diagnostic criteria
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (savingsConsistency >= 20) strengths.push("Consistent net monthly savings surplus.");
  else weaknesses.push("Low net surplus. Expenses consume most of your inflow.");

  if (billCoverage >= 18) strengths.push("Fixed monthly bills are well-buffered against income.");
  else weaknesses.push("High fixed-bills obligation ratio.");

  if (cashFlowStability >= 16) strengths.push("Low discretionary volatility.");
  else weaknesses.push("Elevated burn rate on transport and food delivery.");

  return {
    score,
    status,
    savingsConsistency,
    cashFlowStability,
    billCoverage,
    spendingControl,
    goalProgress,
    strengths: strengths.slice(0, 2),
    weaknesses: weaknesses.slice(0, 2),
    diagnosis
  };
}

/**
 * Calculates a scenario-based affordability score for a potential purchase.
 */
export function checkAffordability(
  purchaseAmountMinor: number,
  currentBalanceMinor: number,
  transactions: NormalizedTransaction[],
  goals: SavingsGoal[] = []
): AffordabilityResult {
  const totalIncome = transactions
    .filter(t => t.amountMinor > 0)
    .reduce((sum, t) => sum + t.amountMinor, 0);

  const monthlyBills = transactions
    .filter(t => t.category === "Bills")
    .reduce((sum, t) => sum + Math.abs(t.amountMinor), 0);

  // Safety buffer threshold is 20% of monthly income, or a flat 100,000 cents (1,000 units)
  const safetyBuffer = totalIncome > 0 ? Math.max(totalIncome * 0.2, 100000) : 100000;

  const projectedBalanceMinor = currentBalanceMinor - purchaseAmountMinor;
  
  let score = 100;
  const evidence: string[] = [];

  // Rules:
  // - 70 points if purchase exceeds current available balance
  if (purchaseAmountMinor > currentBalanceMinor) {
    score -= 60;
    evidence.push("Purchase exceeds currently available cash reserves.");
  }

  // - 25 points if projected balance becomes strictly negative
  if (projectedBalanceMinor < 0) {
    score -= 25;
    evidence.push("This action will force your ledger balance negative.");
  }

  // - 20 points if safety buffer is breached
  const safetyBufferBreached = projectedBalanceMinor < safetyBuffer && projectedBalanceMinor >= 0;
  if (safetyBufferBreached) {
    score -= 20;
    evidence.push("Balances will dip below your computed safety emergency reserve.");
  }

  // - 15 points if fixed bills become uncovered
  const billsUncovered = projectedBalanceMinor < monthlyBills;
  if (billsUncovered && projectedBalanceMinor >= 0) {
    score -= 15;
    evidence.push("Remaining cash is insufficient to cover standard recurring monthly bills.");
  }

  // - 10 points if it diverts savings from goals
  let goalDelayDays = 0;
  if (goals.length > 0) {
    score -= 10;
    goalDelayDays = Math.round(purchaseAmountMinor / 5000); // assume 5,000 cents/day contribution
    evidence.push(`Active goals will be delayed by approximately ${goalDelayDays} days.`);
  }

  // Bound score
  score = Math.max(score, 0);

  let risk: AffordabilityResult["risk"] = "low";
  let recommendation = "Safe to buy! This purchase leaves your emergency buffer and bill schedules fully intact.";

  if (score < 45) {
    risk = "high";
    recommendation = "High risk. Avoid this purchase right now. It directly threatens your bill coverage and pushes you into deficit.";
  } else if (score < 75) {
    risk = "moderate";
    recommendation = "Moderate risk. Feasible, but you will breach your standard emergency safety reserves. Consider postponing to next payday.";
  }

  let goalImpact = "No active savings goals are impacted.";
  if (goalDelayDays > 0) {
    goalImpact = `Your active goals will slide back by ${goalDelayDays} days due to diverted cash flow.`;
  }

  return {
    score,
    risk,
    recommendation,
    goalImpact,
    safetyBufferBreached,
    billsUncovered,
    projectedBalanceMinor,
    evidence
  };
}

/**
 * Computes savings goals progress metrics and weekly adaptive pacing.
 */
export function calculateGoalPace(
  goal: SavingsGoal
): {
  progressPercentage: number;
  remainingMinor: number;
  daysRemaining: number;
  weeklyTargetMinor: number;
  behindByMinor: number;
  paceRatio: number;
  status: "On Track" | "At Risk" | "Critical";
  suggestion: string;
} {
  const today = new Date();
  const deadline = new Date(goal.deadlineDate);
  const diffTime = deadline.getTime() - today.getTime();
  const daysRemaining = Math.max(Math.ceil(diffTime / (1000 * 60 * 60 * 24)), 1);

  const progressPercentage = Math.min(
    Math.round((goal.savedAmountMinor / goal.targetAmountMinor) * 100),
    100
  );

  const remainingMinor = Math.max(goal.targetAmountMinor - goal.savedAmountMinor, 0);
  
  // Weekly pacing requirement
  const weeklyTargetMinor = Math.ceil(remainingMinor / (daysRemaining / 7));

  // Simulating target baseline expecting straight-line progress
  const expectedSavedMinor = (goal.targetAmountMinor / 30) * Math.max(30 - daysRemaining, 1);
  const behindByMinor = Math.max(expectedSavedMinor - goal.savedAmountMinor, 0);

  const paceRatio = expectedSavedMinor > 0 ? goal.savedAmountMinor / expectedSavedMinor : 1;

  let status: "On Track" | "At Risk" | "Critical" = "On Track";
  let suggestion = "Excellent! You are meeting your savings milestones completely.";

  if (paceRatio < 0.6) {
    status = "Critical";
    suggestion = `You are behind. Cut weekly transport or food delivery to save $${(behindByMinor / 100).toLocaleString()} and restore target pace.`;
  } else if (paceRatio < 0.95) {
    status = "At Risk";
    suggestion = `Close the small gap! Cut minor subscriptions to save $${(behindByMinor / 100).toLocaleString()} this week.`;
  }

  return {
    progressPercentage,
    remainingMinor,
    daysRemaining,
    weeklyTargetMinor,
    behindByMinor,
    paceRatio,
    status,
    suggestion
  };
}
