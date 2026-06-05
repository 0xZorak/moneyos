import { NormalizedTransaction } from "@/stores/upload-store";

const uuid = () => Math.random().toString(36).substring(2, 11);

export function categorizeMerchant(desc: string): { category: string; isCertain: boolean; reason?: string } {
  const normalized = desc.toLowerCase();

  if (normalized.includes("uber") || normalized.includes("bolt") || normalized.includes("taxi") || normalized.includes("transport") || normalized.includes("brt") || normalized.includes("ride")) {
    return { category: "Transport", isCertain: true };
  }
  if (normalized.includes("netflix") || normalized.includes("spotify") || normalized.includes("youtube premium") || normalized.includes("icloud") || normalized.includes("aws") || normalized.includes("github") || normalized.includes("chatgpt") || normalized.includes("openai")) {
    return { category: "Subscriptions", isCertain: true };
  }
  if (normalized.includes("starbucks") || normalized.includes("restaurant") || normalized.includes("kfc") || normalized.includes("buka") || normalized.includes("eats") || normalized.includes("food") || normalized.includes("canteen") || normalized.includes("diner") || normalized.includes("cafe") || normalized.includes("chicken") || normalized.includes("pizza") || normalized.includes("suya")) {
    return { category: "Food", isCertain: true };
  }
  if (normalized.includes("supermarket") || normalized.includes("grocery") || normalized.includes("mall") || normalized.includes("shoprite") || normalized.includes("spar") || normalized.includes("market")) {
    return { category: "Groceries", isCertain: true };
  }
  if (normalized.includes("salary") || normalized.includes("payroll") || normalized.includes("dividend") || normalized.includes("transfer from") || normalized.includes("inflow") || normalized.includes("credit") || normalized.includes("reversal") || normalized.includes("refund")) {
    return { category: "Income", isCertain: true };
  }
  if (normalized.includes("electric") || normalized.includes("utility") || normalized.includes("waste") || normalized.includes("water") || normalized.includes("rent") || normalized.includes("nepa") || normalized.includes("dstv") || normalized.includes("gotv") || normalized.includes("airtime") || normalized.includes("data bundle")) {
    return { category: "Bills", isCertain: true };
  }
  if (normalized.includes("atm") || normalized.includes("withdrawal") || normalized.includes("cash out")) {
    return { category: "Cash Withdrawal", isCertain: true };
  }
  if (normalized.includes("transfer") || normalized.includes("sent to") || normalized.includes("payment to") || normalized.includes("debit")) {
    return { category: "Transfer", isCertain: true };
  }

  return { category: "Other", isCertain: true, reason: undefined }; // Accept everything, just mark as Other
}

export function parseCSV(csvContent: string): string[][] {
  const lines: string[][] = [];
  let row: string[] = [];
  let inQuotes = false;
  let currentValue = "";

  for (let i = 0; i < csvContent.length; i++) {
    const char = csvContent[i];
    const nextChar = csvContent[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentValue += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(currentValue.trim());
      currentValue = "";
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') i++;
      row.push(currentValue.trim());
      if (row.some(val => val !== "")) lines.push(row);
      row = [];
      currentValue = "";
    } else {
      currentValue += char;
    }
  }

  if (currentValue !== "" || row.length > 0) {
    row.push(currentValue.trim());
    if (row.some(val => val !== "")) lines.push(row);
  }

  return lines;
}

// Try to detect if a header is a debit column and an amount is a credit column
function detectDebitCredit(headers: string[]): { debitIdx: number; creditIdx: number } {
  const debitIdx = headers.findIndex(h => h.includes("debit") || h.includes("withdrawal") || h.includes("dr"));
  const creditIdx = headers.findIndex(h => h.includes("credit") || h.includes("deposit") || h.includes("cr"));
  return { debitIdx, creditIdx };
}

function parseAmount(raw: string): number {
  if (!raw || raw.trim() === "" || raw.trim() === "-") return 0;
  // Remove currency symbols, spaces, commas
  const cleaned = raw.replace(/[₦$€£,\s]/g, "").replace(/\((.+)\)/, "-$1"); // (1000) → -1000
  return parseFloat(cleaned) || 0;
}

function parseDate(raw: string): string {
  if (!raw) return "";

  // Try standard ISO or common formats
  const attempts = [
    raw,
    raw.replace(/(\d{2})\/(\d{2})\/(\d{4})/, "$3-$2-$1"), // DD/MM/YYYY → YYYY-MM-DD
    raw.replace(/(\d{2})-(\d{2})-(\d{4})/, "$3-$2-$1"),   // DD-MM-YYYY
    raw.replace(/(\d{4})\/(\d{2})\/(\d{2})/, "$1-$2-$3"),  // YYYY/MM/DD
  ];

  for (const attempt of attempts) {
    const ts = Date.parse(attempt);
    if (!isNaN(ts)) return new Date(ts).toISOString().split("T")[0];
  }

  return raw; // return as-is if we can't parse
}

export function normalizeCSVData(rawLines: string[][]): {
  uncertain: NormalizedTransaction[];
  confirmed: NormalizedTransaction[];
} {
  if (rawLines.length < 2) return { uncertain: [], confirmed: [] };

  // Skip comment/header rows until we find a row that looks like column headers
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rawLines.length, 10); i++) {
    const joined = rawLines[i].join(" ").toLowerCase();
    if (
      joined.includes("date") ||
      joined.includes("narration") ||
      joined.includes("description") ||
      joined.includes("amount") ||
      joined.includes("debit") ||
      joined.includes("credit")
    ) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = rawLines[headerRowIdx].map(h => h.toLowerCase().trim());

  // Flexible column detection
  let dateIdx = headers.findIndex(h => h.includes("date") || h.includes("time") || h.includes("value date") || h.includes("trans date"));
  let descIdx = headers.findIndex(h => h.includes("narration") || h.includes("description") || h.includes("desc") || h.includes("merchant") || h.includes("detail") || h.includes("memo") || h.includes("particulars") || h.includes("remarks") || h.includes("reference"));
  let amountIdx = headers.findIndex(h => h === "amount" || h === "value" || h === "sum");

  const { debitIdx, creditIdx } = detectDebitCredit(headers);

  // Auto-detect columns by scanning the actual data if flexible match fails
  if (dateIdx === -1 || descIdx === -1 || (amountIdx === -1 && debitIdx === -1)) {
    const colCount = Math.max(...rawLines.map(r => r.length));
    const dateScores = new Array(colCount).fill(0);
    const amountScores = new Array(colCount).fill(0);
    const textLengthSum = new Array(colCount).fill(0);

    const scanRows = rawLines.slice(headerRowIdx + 1, headerRowIdx + 50);
    for (const row of scanRows) {
      for (let c = 0; c < row.length; c++) {
        const val = row[c] || "";
        if (!val) continue;

        // Date-like format check (e.g. DD/MM/YYYY, YYYY-MM-DD, or Month Day)
        if (/^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$/.test(val) || /[A-Za-z]{3} \d{1,2}/.test(val)) {
          dateScores[c]++;
        }

        // Amount-like format check (numeric strings)
        const cleaned = val.replace(/[₦$€£,\s]/g, "");
        if (cleaned && !isNaN(parseFloat(cleaned)) && parseFloat(cleaned) !== 0) {
          amountScores[c]++;
        }

        textLengthSum[c] += val.length;
      }
    }

    if (dateIdx === -1) {
      const maxDateScore = Math.max(...dateScores);
      if (maxDateScore > 0) {
        dateIdx = dateScores.indexOf(maxDateScore);
      }
    }
    if (amountIdx === -1 && debitIdx === -1) {
      const maxAmtScore = Math.max(...amountScores);
      if (maxAmtScore > 0) {
        amountIdx = amountScores.indexOf(maxAmtScore);
      }
    }
    if (descIdx === -1) {
      let bestDescIdx = -1;
      let maxLen = -1;
      for (let c = 0; c < colCount; c++) {
        if (c === dateIdx || c === amountIdx) continue;
        if (textLengthSum[c] > maxLen) {
          maxLen = textLengthSum[c];
          bestDescIdx = c;
        }
      }
      if (bestDescIdx !== -1) {
        descIdx = bestDescIdx;
      }
    }
  }

  // Safe fallbacks
  if (dateIdx === -1) dateIdx = 0;
  if (descIdx === -1) descIdx = headers.length > 1 ? 1 : 0;

  const confirmed: NormalizedTransaction[] = [];
  const uncertain: NormalizedTransaction[] = [];

  for (let i = headerRowIdx + 1; i < rawLines.length; i++) {
    const row = rawLines[i];
    if (row.length === 0 || row.every(c => c === "")) continue;

    const rawDate = row[dateIdx] || "";
    const rawDesc = (row[descIdx] || "").trim() || "Unknown";

    // Amount resolution: prefer explicit debit/credit columns, fall back to single amount col
    let amountVal = 0;
    if (debitIdx !== -1 && creditIdx !== -1) {
      const debit = parseAmount(row[debitIdx] || "");
      const credit = parseAmount(row[creditIdx] || "");
      if (credit > 0) amountVal = credit;
      else if (debit > 0) amountVal = -debit;
    } else if (amountIdx !== -1) {
      amountVal = parseAmount(row[amountIdx] || "");
    } else if (row.length > 2) {
      // Last resort: try every cell looking for a number
      for (let c = row.length - 1; c >= 0; c--) {
        const v = parseAmount(row[c]);
        if (v !== 0) { amountVal = v; break; }
      }
    }

    const amountMinor = Math.round(amountVal * 100);
    const formattedDate = parseDate(rawDate);
    const { category } = categorizeMerchant(rawDesc);

    const transaction: NormalizedTransaction = {
      id: uuid(),
      date: formattedDate || rawDate,
      description: rawDesc,
      amountMinor,
      category,
      status: "confirmed",
    };

    // Only mark uncertain if critical data is missing
    if (!formattedDate || amountMinor === 0) {
      transaction.status = "uncertain";
      transaction.reason = !formattedDate ? "Could not parse date" : "Zero or missing amount";
      uncertain.push(transaction);
    } else {
      confirmed.push(transaction);
    }
  }

  return { uncertain, confirmed };
}
