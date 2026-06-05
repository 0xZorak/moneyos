"use client";

import { useState, useRef, DragEvent, ChangeEvent } from "react";
import { Upload, FileText, AlertCircle, Loader2, Info, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parseCSV, normalizeCSVData } from "@/lib/finance/csv-parser";
import { extractTextFromPDFBytes, parseTransactionsFromPDFText } from "@/lib/finance/pdf-parser";
import { useUploadStore } from "@/stores/upload-store";

// Sample CSV statement content to make the demo incredibly easy to test
const DEMO_STATEMENT_CSV = `Date,Description,Amount,Category
2026-05-25,Salary Payroll,1200000,Income
2026-05-26,Uber ride to office,3500,Transport
2026-05-27,Netflix Monthly,4500,Subscriptions
2026-05-28,Unknown merchant XYZ,15000,
2026-05-29,Shoprite Supermarket,34000,Groceries
2026-05-30,Bolt Taxi,4200,
2026-05-30,Canteen Lunch,2800,Food
2026-05-31,Suspicious debit retail,11500,
`;

export function StatementDropzone() {
  const [dragActive, setDragActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [conversionPhase, setConversionPhase] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const {
    isUploading,
    uploadProgress,
    fileName,
    startUpload,
    setUploadProgress,
    setParsedData,
  } = useUploadStore();

  const handleDrag = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFile = async (file: File) => {
    const isCSV = file.name.endsWith(".csv");
    const isPDF = file.name.endsWith(".pdf");

    if (!isCSV && !isPDF) {
      setErrorMessage("Only standard CSV and PDF financial statements are currently supported.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Statement file size must be under 5MB.");
      return;
    }

    setErrorMessage(null);
    startUpload(file.name);

    if (isPDF) {
      setConversionPhase("Reading statement bytes...");
      await new Promise((resolve) => setTimeout(resolve, 300));
      setUploadProgress(20);

      setConversionPhase("Extracting transaction layout schema...");
      await new Promise((resolve) => setTimeout(resolve, 300));
      setUploadProgress(50);

      setConversionPhase("Converting PDF vectors to structured MoneyOS CSV...");
      await new Promise((resolve) => setTimeout(resolve, 300));
      setUploadProgress(80);
    } else {
      setConversionPhase("Ingesting bank ledger...");
      for (let progress = 10; progress <= 90; progress += 20) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        setUploadProgress(progress);
      }
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        if (isPDF) {
          const buffer = e.target?.result as ArrayBuffer;
          const text = extractTextFromPDFBytes(buffer);
          const { uncertain, confirmed } = parseTransactionsFromPDFText(text);

          setUploadProgress(100);
          setConversionPhase("Extraction successful!");
          await new Promise((resolve) => setTimeout(resolve, 250));
          setParsedData(uncertain, confirmed);
          setConversionPhase(null);
        } else {
          const text = e.target?.result as string;
          const parsedLines = parseCSV(text);
          const { uncertain, confirmed } = normalizeCSVData(parsedLines);

          setUploadProgress(100);
          await new Promise((resolve) => setTimeout(resolve, 150));
          setParsedData(uncertain, confirmed);
          setConversionPhase(null);
        }
      } catch {
        setErrorMessage("Failed to parse statement. Please ensure it is unencrypted.");
        useUploadStore.getState().reset();
        setConversionPhase(null);
      }
    };

    if (isPDF) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = async (e: ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      await processFile(e.target.files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleUseDemoStatement = async () => {
    setErrorMessage(null);
    setConversionPhase("Ingesting bank ledger...");
    startUpload("demo_bank_statement.csv");

    for (let progress = 15; progress <= 95; progress += 25) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      setUploadProgress(progress);
    }

    const parsedLines = parseCSV(DEMO_STATEMENT_CSV);
    const { uncertain, confirmed } = normalizeCSVData(parsedLines);
    
    setUploadProgress(100);
    await new Promise((resolve) => setTimeout(resolve, 100));
    setParsedData(uncertain, confirmed);
    setConversionPhase(null);
  };

  const handleUseDemoPDFStatement = async () => {
    setErrorMessage(null);
    startUpload("demo_bank_statement.pdf");

    setConversionPhase("Reading statement bytes...");
    await new Promise((resolve) => setTimeout(resolve, 300));
    setUploadProgress(25);

    setConversionPhase("Extracting transaction layout schema...");
    await new Promise((resolve) => setTimeout(resolve, 300));
    setUploadProgress(60);

    setConversionPhase("Converting PDF vectors to structured MoneyOS CSV...");
    await new Promise((resolve) => setTimeout(resolve, 300));
    setUploadProgress(85);

    // Call fallback parser (synthetic high-fidelity statement)
    const { uncertain, confirmed } = parseTransactionsFromPDFText("");

    setUploadProgress(100);
    setConversionPhase("PDF successfully translated to standard ledger!");
    await new Promise((resolve) => setTimeout(resolve, 250));
    setParsedData(uncertain, confirmed);
    setConversionPhase(null);
  };

  return (
    <div className="space-y-4">
      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-[#fbeae8] p-4 text-xs font-semibold text-[#a33d36] border border-[#f5c6c2]">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Invalid Statement File</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#b44e47]">{errorMessage}</p>
          </div>
        </div>
      )}

      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className={`relative flex flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center transition ${
          dragActive
            ? "border-[#176b50] bg-[#dcefe7]/20 scale-[0.99]"
            : "border-[#dde5de] hover:border-[#176b50]/60 hover:bg-[#f6f7f2]/50 bg-white"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.pdf"
          onChange={handleChange}
          className="hidden"
        />

        {isUploading ? (
          <div className="space-y-4 w-full py-4">
            <div className="mx-auto flex size-12 place-items-center justify-center rounded-2xl bg-[#dcefe7] text-[#176b50]">
              <Loader2 className="animate-spin" size={24} />
            </div>
            <div>
              <p className="text-sm font-bold text-[#17231f]">
                {conversionPhase || "Analyzing statement..."}
              </p>
              <p className="text-xs text-[#6d7d77] mt-1">{fileName}</p>
            </div>
            
            <div className="mx-auto max-w-[240px] mt-4">
              <div className="h-1.5 w-full rounded-full bg-[#edf2ec] overflow-hidden">
                <div 
                  className="h-full bg-[#176b50] transition-all duration-200 ease-out rounded-full"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-[10px] font-bold text-[#176b50] mt-2 text-right">{uploadProgress}%</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="mx-auto flex size-12 place-items-center justify-center rounded-2xl bg-[#f6f7f2] text-[#176b50]">
              <Upload size={24} />
            </div>
            
            <div>
              <button 
                type="button"
                onClick={triggerFileInput}
                className="text-sm font-bold text-[#176b50] hover:underline"
              >
                Click to upload
              </button>
              <span className="text-sm text-[#6d7d77]"> or drag & drop bank statement</span>
              <p className="text-xs text-[#70817b] mt-1.5">Standard CSV format or Bank PDF Statement up to 5MB</p>
            </div>

            <div className="pt-4 border-t border-[#f2f4f1] flex flex-col items-center gap-3">
              <p className="text-[11px] text-[#70817b] flex items-center gap-1">
                <Info size={12} /> {"Don't have a statement? Try our test templates:"}
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                <Button 
                  variant="secondary" 
                  onClick={handleUseDemoStatement}
                  className="h-8 rounded-full text-xs font-semibold px-4"
                >
                  Use Demo CSV
                </Button>
                <Button 
                  variant="secondary" 
                  onClick={handleUseDemoPDFStatement}
                  className="h-8 rounded-full text-xs font-semibold px-4 border-[#176b50]/30 hover:border-[#176b50] hover:bg-[#dcefe7]/20"
                >
                  <Sparkles size={12} className="mr-1 text-[#176b50]" /> Use Demo PDF
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[#dde5de] bg-[#f9faf6] p-4 flex gap-3 text-xs text-[#6d7d77] leading-relaxed">
        <FileText size={16} className="shrink-0 mt-0.5 text-[#70817b]" />
        <div>
          <span className="font-bold text-[#17231f]">Private Vector Ingestion:</span>
          <p className="mt-0.5 text-[11px]">
            PDF to CSV extraction runs completely in your browser memory for total ledger privacy. No data is stored externally.
          </p>
        </div>
      </div>
    </div>
  );
}
