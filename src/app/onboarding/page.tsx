"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Globe, Coins, ArrowRight, ArrowLeft, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/supabase/env";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isFirebaseConfigured, getFirebaseAuth } from "@/lib/firebase/client";

const currencies = [
  { code: "NGN", name: "Nigerian Naira (₦)", symbol: "₦" },
  { code: "USD", name: "US Dollar ($)", symbol: "$" },
  { code: "EUR", name: "Euro (€)", symbol: "€" },
  { code: "GBP", name: "British Pound (£)", symbol: "£" },
];

const timezones = [
  { value: "Africa/Lagos", label: "Lagos (WAT)" },
  { value: "America/New_York", label: "New York (EST/EDT)" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "UTC", label: "Coordinated Universal Time (UTC)" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [timezone, setTimezone] = useState("Africa/Lagos");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch initial metadata display_name
  useEffect(() => {
    async function loadUser() {
      if (isDemoMode()) {
        // Read from name cookie if saved during register
        const match = document.cookie.match(/moneyos-demo-name=([^;]+)/);
        if (match) {
          setDisplayName(decodeURIComponent(match[1]));
        }
        return;
      }

      if (isFirebaseConfigured()) {
        const auth = getFirebaseAuth();
        if (auth) {
          const unsubscribe = auth.onAuthStateChanged(async (user) => {
            if (user) {
              const { getUserProfile } = await import("@/lib/db");
              const profile = await getUserProfile(user.uid);
              setDisplayName(profile?.display_name || user.displayName || "");
            }
          });
          return unsubscribe;
        }
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setDisplayName(user.user_metadata?.display_name || "");
      }
    }
    const cleanUp = loadUser();
    if (typeof cleanUp === "function") return cleanUp;
  }, [supabase]);

  const handleNext = () => {
    if (step === 1 && !displayName.trim()) {
      setError("Please enter a display name.");
      return;
    }
    setError(null);
    setStep((prev) => prev + 1);
  };

  const handleBack = () => {
    setError(null);
    setStep((prev) => prev - 1);
  };

  const handleComplete = async () => {
    setLoading(true);
    setError(null);

    if (isDemoMode()) {
      // Local Demo Mode Auth Bypass
      document.cookie = "moneyos-demo-onboarding=true; path=/; max-age=86400";
      router.refresh();
      router.push("/");
      return;
    }

    if (isFirebaseConfigured()) {
      try {
        const auth = getFirebaseAuth();
        const user = auth?.currentUser;
        if (!user) throw new Error("No authenticated user found.");

        const { updateUserProfile } = await import("@/lib/db");
        await updateUserProfile(user.uid, {
          display_name: displayName.trim(),
          currency,
          timezone,
          onboarding_completed_at: new Date().toISOString(),
        });

        document.cookie = "moneyos-firebase-onboarding=true; path=/; max-age=86400";
        router.refresh();
        router.push("/");
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Unable to complete onboarding. Please try again.";
        setError(errorMsg);
        setLoading(false);
      }
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No authenticated user found.");

      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          display_name: displayName.trim(),
          currency,
          timezone,
          onboarding_completed_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (updateError) {
        setError(updateError.message);
        setLoading(false);
      } else {
        router.refresh();
        router.push("/");
      }
    } catch {
      setError("Unable to complete onboarding. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f7f2] px-4 py-12">
      <div className="absolute -left-20 -top-20 size-80 rounded-full border border-[#dde5de]/20 bg-transparent lg:block" />
      <div className="absolute -right-20 -bottom-20 size-96 rounded-full border border-[#dde5de]/20 bg-transparent lg:block" />
      
      <div className="w-full max-w-[500px]">
        {/* Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="grid size-12 place-items-center rounded-2xl bg-[#176b50] text-white shadow-md">
            <Sparkles size={24} />
          </div>
          <span className="mt-3 text-2xl font-black tracking-[-0.05em] text-[#17231f]">MoneyOS</span>
          <p className="mt-1 text-sm text-[#6d7d77]">Set up your private financial intelligence assistant</p>
        </div>

        {/* Step indicators */}
        <div className="flex items-center justify-between px-10 mb-6">
          <div className="flex items-center gap-2">
            <span className={`grid size-6 place-items-center rounded-full text-xs font-bold ${step >= 1 ? "bg-[#176b50] text-white" : "bg-[#edf2ec] text-[#6d7d77]"}`}>1</span>
            <span className="text-xs font-bold text-[#17231f] hidden sm:inline">Identity</span>
          </div>
          <div className="h-0.5 w-12 bg-[#edf2ec]" />
          <div className="flex items-center gap-2">
            <span className={`grid size-6 place-items-center rounded-full text-xs font-bold ${step >= 2 ? "bg-[#176b50] text-white" : "bg-[#edf2ec] text-[#6d7d77]"}`}>2</span>
            <span className="text-xs font-bold text-[#17231f] hidden sm:inline">Preferences</span>
          </div>
          <div className="h-0.5 w-12 bg-[#edf2ec]" />
          <div className="flex items-center gap-2">
            <span className={`grid size-6 place-items-center rounded-full text-xs font-bold ${step >= 3 ? "bg-[#176b50] text-white" : "bg-[#edf2ec] text-[#6d7d77]"}`}>3</span>
            <span className="text-xs font-bold text-[#17231f] hidden sm:inline">Ready</span>
          </div>
        </div>

        <Card className="p-8 border border-[#dde5de] bg-white shadow-[0_12px_40px_rgba(23,61,50,0.03)] overflow-hidden">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-xl font-black tracking-[-0.04em] text-[#17231f]">Let&apos;s start with your name</h2>
                  <p className="mt-1 text-sm text-[#6d7d77]">What should the MoneyOS financial chief-of-staff call you?</p>
                </div>

                {error && (
                  <div className="rounded-2xl bg-[#fbeae8] p-4 text-xs font-semibold text-[#a33d36] border border-[#f5c6c2]">
                    {error}
                  </div>
                )}

                <div>
                  <label htmlFor="displayName" className="block text-xs font-bold uppercase tracking-wider text-[#70817b]">
                    Display name
                  </label>
                  <input
                    id="displayName"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ada"
                    className="mt-2.5 w-full h-11 rounded-full border border-[#dde5de] px-4 text-sm outline-none focus:border-[#176b50] focus:ring-2 focus:ring-[#176b50]/10 transition text-[#17231f]"
                  />
                </div>

                <div className="flex justify-end pt-4 border-t border-[#f2f4f1]">
                  <Button onClick={handleNext} className="w-full sm:w-auto h-11">
                    Continue <ArrowRight size={16} />
                  </Button>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-xl font-black tracking-[-0.04em] text-[#17231f]">Select base currency & timezone</h2>
                  <p className="mt-1 text-sm text-[#6d7d77]">This ensures all affordability and goal pacing rules map correctly.</p>
                </div>

                {error && (
                  <div className="rounded-2xl bg-[#fbeae8] p-4 text-xs font-semibold text-[#a33d36] border border-[#f5c6c2]">
                    {error}
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#70817b] mb-2">
                      Base Currency
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {currencies.map((curr) => (
                        <button
                          key={curr.code}
                          type="button"
                          onClick={() => setCurrency(curr.code)}
                          className={`flex items-center gap-3 px-4 py-3 rounded-2xl border text-left text-sm font-semibold transition ${currency === curr.code ? "border-[#176b50] bg-[#dcefe7] text-[#176b50]" : "border-[#dde5de] hover:bg-[#f5f8f5] text-[#263630]"}`}
                        >
                          <Coins size={16} />
                          <div>
                            <p className="font-bold leading-none">{curr.code}</p>
                            <p className="text-[10px] text-[#6d7d77] mt-1 leading-none">{curr.name}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="timezone" className="block text-xs font-bold uppercase tracking-wider text-[#70817b]">
                      Timezone
                    </label>
                    <div className="relative mt-2.5">
                      <select
                        id="timezone"
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        className="w-full h-11 rounded-full border border-[#dde5de] px-4 text-sm outline-none focus:border-[#176b50] focus:ring-2 focus:ring-[#176b50]/10 transition appearance-none bg-white text-[#17231f]"
                      >
                        {timezones.map((tz) => (
                          <option key={tz.value} value={tz.value}>
                            {tz.label}
                          </option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-[#6d7d77]">
                        <Globe size={16} />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-4 border-t border-[#f2f4f1]">
                  <Button variant="secondary" onClick={handleBack} className="h-11">
                    <ArrowLeft size={16} /> Back
                  </Button>
                  <Button onClick={handleNext} className="h-11">
                    Continue <ArrowRight size={16} />
                  </Button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
                className="space-y-6"
              >
                <div className="text-center">
                  <div className="mx-auto grid size-14 place-items-center rounded-full bg-[#dcefe7] text-[#176b50] mb-4">
                    <CheckCircle2 size={32} />
                  </div>
                  <h2 className="text-2xl font-black tracking-[-0.04em] text-[#17231f]">You&apos;re all set!</h2>
                  <p className="mt-2 text-sm text-[#6d7d77] max-w-sm mx-auto leading-relaxed">
                    Your preferences are saved privately. We&apos;re ready to boot the MoneyOS daily dashboard.
                  </p>
                </div>

                {error && (
                  <div className="rounded-2xl bg-[#fbeae8] p-4 text-xs font-semibold text-[#a33d36] border border-[#f5c6c2]">
                    {error}
                  </div>
                )}

                <div className="rounded-2xl border border-[#dde5de] bg-[#f9faf6] p-4 text-xs space-y-2 text-[#6d7d77]">
                  <div className="flex justify-between font-semibold"><span className="text-[#70817b]">Display Name:</span> <span className="text-[#17231f]">{displayName}</span></div>
                  <div className="flex justify-between font-semibold"><span className="text-[#70817b]">Base Currency:</span> <span className="text-[#17231f]">{currency}</span></div>
                  <div className="flex justify-between font-semibold"><span className="text-[#70817b]">Timezone:</span> <span className="text-[#17231f]">{timezones.find(tz => tz.value === timezone)?.label}</span></div>
                </div>

                <div className="flex justify-between items-center pt-4 border-t border-[#f2f4f1]">
                  <Button variant="secondary" onClick={handleBack} disabled={loading} className="h-11">
                    <ArrowLeft size={16} /> Back
                  </Button>
                  <Button onClick={handleComplete} disabled={loading} className="h-11">
                    {loading ? "Preparing your dashboard..." : "Finish Setup"} <ArrowRight size={16} />
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      </div>
    </div>
  );
}
