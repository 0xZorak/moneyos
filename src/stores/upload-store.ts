import { create } from "zustand";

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

type UploadStore = {
  isUploading: boolean;
  uploadProgress: number;
  fileName: string | null;
  rawParsedCount: number;
  uncertainTransactions: NormalizedTransaction[];
  confirmedTransactions: NormalizedTransaction[];
  showReviewModal: boolean;
  showUploadModal: boolean;
  
  // Actions
  setUploading: (isUploading: boolean) => void;
  setUploadProgress: (progress: number) => void;
  startUpload: (fileName: string) => void;
  setParsedData: (
    uncertain: NormalizedTransaction[],
    confirmed: NormalizedTransaction[]
  ) => void;
  updateUncertainTransaction: (
    id: string,
    updates: Partial<NormalizedTransaction>
  ) => void;
  confirmTransaction: (id: string) => void;
  confirmAll: () => void;
  reset: () => void;
  setShowReviewModal: (show: boolean) => void;
  setShowUploadModal: (show: boolean) => void;
};

export const useUploadStore = create<UploadStore>((set) => ({
  isUploading: false,
  uploadProgress: 0,
  fileName: null,
  rawParsedCount: 0,
  uncertainTransactions: [],
  confirmedTransactions: [],
  showReviewModal: false,
  showUploadModal: false,

  setUploading: (isUploading) => set({ isUploading }),
  setUploadProgress: (uploadProgress) => set({ uploadProgress }),
  startUpload: (fileName) =>
    set({
      isUploading: true,
      uploadProgress: 0,
      fileName,
      uncertainTransactions: [],
      confirmedTransactions: [],
      rawParsedCount: 0,
    }),
  setParsedData: (uncertain, confirmed) =>
    set({
      uncertainTransactions: uncertain,
      confirmedTransactions: confirmed,
      rawParsedCount: uncertain.length + confirmed.length,
      isUploading: false,
      uploadProgress: 100,
      showReviewModal: uncertain.length > 0,
      showUploadModal: false,
    }),
  updateUncertainTransaction: (id, updates) =>
    set((state) => ({
      uncertainTransactions: state.uncertainTransactions.map((tx) =>
        tx.id === id ? { ...tx, ...updates } : tx
      ),
    })),
  confirmTransaction: (id) =>
    set((state) => {
      const txToConfirm = state.uncertainTransactions.find((tx) => tx.id === id);
      if (!txToConfirm) return {};
      
      const updatedTx: NormalizedTransaction = {
        ...txToConfirm,
        status: "confirmed",
      };

      return {
        uncertainTransactions: state.uncertainTransactions.filter((tx) => tx.id !== id),
        confirmedTransactions: [...state.confirmedTransactions, updatedTx],
      };
    }),
  confirmAll: () =>
    set((state) => ({
      confirmedTransactions: [
        ...state.confirmedTransactions,
        ...state.uncertainTransactions.map((tx) => ({
          ...tx,
          status: "confirmed" as const,
        })),
      ],
      uncertainTransactions: [],
      showReviewModal: false,
    })),
  reset: () =>
    set({
      isUploading: false,
      uploadProgress: 0,
      fileName: null,
      rawParsedCount: 0,
      uncertainTransactions: [],
      confirmedTransactions: [],
      showReviewModal: false,
      showUploadModal: false,
    }),
  setShowReviewModal: (showReviewModal) => set({ showReviewModal }),
  setShowUploadModal: (showUploadModal) => set({ showUploadModal }),
}));
