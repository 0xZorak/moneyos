"use client";

import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Check, CheckCheck, Compass, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useUploadStore, NormalizedTransaction } from "@/stores/upload-store";
import { formatMoney } from "@/lib/utils";

const availableCategories = ["Income", "Transport", "Groceries", "Food", "Subscriptions", "Bills"];

type UncertainReviewProps = {
  onSave: (confirmedTxs: NormalizedTransaction[]) => void;
};

export function UncertainReview({ onSave }: UncertainReviewProps) {
  const {
    uncertainTransactions,
    confirmedTransactions,
    fileName,
    updateUncertainTransaction,
    confirmTransaction,
    confirmAll,
    setShowReviewModal,
  } = useUploadStore();

  const handleCategorySelect = (id: string, category: string) => {
    updateUncertainTransaction(id, { category });
  };

  const handleSaveAll = () => {
    // Confirm all remaining uncertain in store
    confirmAll();
    
    // Get full list of merged confirmed transactions
    const allConfirmed = [
      ...confirmedTransactions,
      ...uncertainTransactions.map(tx => ({ ...tx, status: "confirmed" as const }))
    ];
    
    onSave(allConfirmed);
    setShowReviewModal(false);
  };

  // Combine both arrays so the user sees ALL parsed transactions!
  // Sort them so that the ones that still need attention (uncertain) are at the top,
  // followed by the already auto-categorized ones.
  const allImportedTransactions = [
    ...uncertainTransactions,
    ...confirmedTransactions
  ].sort((a, b) => {
    if (a.status === "uncertain" && b.status === "confirmed") return -1;
    if (a.status === "confirmed" && b.status === "uncertain") return 1;
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });

  const totalCount = uncertainTransactions.length + confirmedTransactions.length;
  const needsReviewCount = uncertainTransactions.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#dde5de] pb-5">
        <div>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f6f0] border border-[#bcecd7] px-2.5 py-1 text-xs font-bold text-[#176b50]">
              <Sparkles size={13} /> {totalCount} Transactions Parsed
            </span>
            {needsReviewCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fdf5e2] border border-[#f5dca2] px-2.5 py-1 text-xs font-bold text-[#a56518]">
                <AlertTriangle size={13} /> {needsReviewCount} Require Mapping
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f6f0] border border-[#bcecd7] px-2.5 py-1 text-xs font-bold text-[#176b50]">
                <Check size={13} className="text-[#176b50]" /> All Verified
              </span>
            )}
          </div>
          <h2 className="text-xl font-black tracking-[-0.04em] text-[#17231f] mt-3">
            Review Statement: {fileName}
          </h2>
          <p className="text-sm text-[#6d7d77] mt-1">
            Confirm auto-matched columns or map the remaining items to finalize your ledger insights.
          </p>
        </div>
        {needsReviewCount > 0 && (
          <div className="flex gap-2">
            <Button 
              variant="secondary" 
              onClick={handleSaveAll}
              className="h-9 text-xs rounded-full px-3.5"
            >
              <CheckCheck size={14} className="mr-1" /> Auto-confirm All
            </Button>
          </div>
        )}
      </div>

      {/* Review List */}
      <div className="max-h-[480px] overflow-y-auto pr-1 space-y-4">
        <AnimatePresence initial={false}>
          {allImportedTransactions.map((tx) => (
            <motion.div
              key={tx.id}
              layout
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <Card className={`p-5 border transition shadow-sm space-y-4 ${
                tx.status === "confirmed" 
                  ? "border-[#dde5de] bg-[#fcfdfc] opacity-90" 
                  : "border-[#f5dca2] bg-white hover:border-[#176b50]/30"
              }`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                      tx.status === "confirmed" 
                        ? "bg-[#e8f6f0] text-[#176b50]" 
                        : "bg-[#fdf5e2] text-[#a56518]"
                    }`}>
                      <Compass size={18} />
                    </div>
                    <div>
                      <p className="text-sm font-black tracking-[-0.02em] text-[#17231f]">{tx.description}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-[10px] font-bold text-[#70817b]">{tx.date}</span>
                        <span className="size-1 rounded-full bg-[#dde5de]" />
                        {tx.status === "confirmed" ? (
                          <span className="inline-flex items-center gap-1 rounded bg-[#e8f6f0] text-[#176b50] text-[9px] font-bold px-1.5 py-0.5 border border-[#bcecd7]/50">
                            <Check size={10} /> Auto-Matched
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-[#fdf5e2] text-[#a56518] text-[9px] font-bold px-1.5 py-0.5 border border-[#f5dca2]/40">
                            <AlertTriangle size={10} /> {tx.reason || "Uncertain Category"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <span className={`text-sm font-black tracking-tight ${tx.amountMinor > 0 ? "text-[#176b50]" : "text-[#17231f]"}`}>
                      {tx.amountMinor > 0 ? "+" : ""}{formatMoney(tx.amountMinor)}
                    </span>
                  </div>
                </div>

                {/* Category Selection Grid */}
                <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#f2f4f1]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#70817b] mr-2 block w-full sm:w-auto mb-1.5 sm:mb-0">
                    Category:
                  </span>
                  
                  {tx.status === "confirmed" ? (
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#dcefe7] text-[#176b50] border border-[#176b50]/20">
                        {tx.category}
                      </span>
                      <span className="text-[10px] text-[#70817b] font-bold flex items-center gap-0.5">
                        <Check size={12} className="text-[#176b50]" /> Verified and ready
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-1.5">
                        {availableCategories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => handleCategorySelect(tx.id, cat)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                              tx.category === cat
                                ? "bg-[#dcefe7] text-[#176b50] border-[#176b50]"
                                : "bg-[#f6f7f2] text-[#6d7d77] border-transparent hover:bg-[#edf2ec] hover:text-[#263630]"
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>

                      <div className="sm:ml-auto pt-3 sm:pt-0 w-full sm:w-auto flex justify-end">
                        <Button
                          onClick={() => confirmTransaction(tx.id)}
                          className="h-8 rounded-full text-xs font-bold px-3 py-1 bg-[#176b50] text-white"
                        >
                          <Check size={14} className="mr-1" /> Confirm
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-[#f2f4f1]">
        <Button 
          variant="secondary" 
          onClick={() => setShowReviewModal(false)}
          className="rounded-full h-10 px-5 text-xs font-bold"
        >
          Cancel
        </Button>
        <Button 
          onClick={handleSaveAll}
          className="rounded-full h-10 px-6 text-xs font-bold"
        >
          <CheckCheck size={16} className="mr-1.5" /> Save and Apply to Dashboard
        </Button>
      </div>
    </div>
  );
}
