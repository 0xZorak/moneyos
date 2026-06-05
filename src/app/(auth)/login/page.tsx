"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Sparkles, ShieldCheck, HelpCircle, ArrowRight, Eye, EyeOff, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { signIn } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await signIn(email, password);
      router.refresh();
      router.push("/");
    } catch (err) {
      const raw = err instanceof Error ? err.message : "An unexpected error occurred.";
      // Map Firebase error codes to human-readable messages
      const msg = raw.includes("invalid-credential") || raw.includes("wrong-password")
        ? "Incorrect email or password. Please try again."
        : raw.includes("user-not-found")
        ? "No account found with this email."
        : raw.includes("too-many-requests")
        ? "Too many failed attempts. Please wait a moment and try again."
        : raw.includes("network-request-failed")
        ? "Network error. Check your connection and try again."
        : raw;
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-[#f6f7f2] lg:grid-cols-12">
      {/* Brand Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#173d32] p-12 text-white lg:col-span-5 lg:flex xl:col-span-4">
        <div className="absolute -left-20 -top-20 size-80 rounded-full border border-white/5 bg-transparent" />
        <div className="absolute -right-20 -bottom-20 size-96 rounded-full border border-white/5 bg-transparent" />
        <div className="absolute left-1/4 top-1/3 size-64 rounded-full bg-[#176b50]/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-[#176b50] text-white">
            <Sparkles size={20} />
          </div>
          <span className="text-2xl font-black tracking-[-0.05em] text-white">MoneyOS</span>
        </div>

        <div className="relative z-10 my-auto space-y-8">
          <h1 className="text-4xl font-black leading-tight tracking-[-0.04em] text-white">
            Your bank and crypto.<br />One command centre.
          </h1>

          <div className="space-y-6">
            <div className="flex gap-4">
              <div className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-[#176b50] text-white">
                <ShieldCheck size={14} />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Private by Default</h3>
                <p className="text-xs text-[#c1ddd3] leading-relaxed mt-0.5">
                  Your transactions never leave your account. Parsed locally, stored securely.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-[#176b50] text-white">
                <Coins size={14} />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Live On-Chain Data</h3>
                <p className="text-xs text-[#c1ddd3] leading-relaxed mt-0.5">
                  Connect your EVM wallet and get real balances across Ethereum, Base, Arbitrum and Polygon.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-[#176b50] text-white">
                <HelpCircle size={14} />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Ask Anything</h3>
                <p className="text-xs text-[#c1ddd3] leading-relaxed mt-0.5">
                  Query your finances in plain English. AI answers are grounded in your actual data.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-[11px] text-[#c1ddd3]/60 leading-5">
          MoneyOS uses deterministic finance logic for calculation safety. AI serves only as your intuitive guide.
        </div>
      </div>

      {/* Form Side */}
      <div className="flex flex-col justify-center px-6 py-12 lg:col-span-7 lg:px-16 xl:col-span-8">
        <div className="mx-auto w-full max-w-[440px]">
          {/* Mobile logo */}
          <div className="flex items-center gap-2.5 lg:hidden mb-8">
            <div className="grid size-9 place-items-center rounded-xl bg-[#176b50] text-white">
              <Sparkles size={18} />
            </div>
            <span className="text-xl font-black tracking-[-0.05em] text-[#17231f]">MoneyOS</span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <Card className="p-8 border border-[#dde5de] bg-white shadow-[0_12px_40px_rgba(23,61,50,0.03)]">
              <div className="text-center sm:text-left">
                <h2 className="text-2xl font-black tracking-[-0.04em] text-[#17231f]">Welcome back</h2>
                <p className="mt-2 text-sm text-[#6d7d77]">Sign in to your financial command centre.</p>
              </div>

              {error && (
                <div className="mt-6 rounded-2xl bg-[#fbeae8] p-4 text-xs font-semibold text-[#a33d36] border border-[#f5c6c2]">
                  {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-bold uppercase tracking-wider text-[#70817b]">
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    disabled={loading}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-2 w-full h-11 rounded-full border border-[#dde5de] px-4 text-sm outline-none focus:border-[#176b50] focus:ring-2 focus:ring-[#176b50]/10 transition disabled:opacity-50 text-[#17231f]"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center">
                    <label htmlFor="login-password" className="block text-xs font-bold uppercase tracking-wider text-[#70817b]">
                      Password
                    </label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-semibold text-[#176b50] hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative mt-2">
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      required
                      disabled={loading}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full h-11 rounded-full border border-[#dde5de] pl-4 pr-11 text-sm outline-none focus:border-[#176b50] focus:ring-2 focus:ring-[#176b50]/10 transition disabled:opacity-50 text-[#17231f]"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      disabled={loading}
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-4 flex items-center text-[#6d7d77] hover:text-[#17231f]"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <Button
                  id="btn-login"
                  type="submit"
                  disabled={loading}
                  className="w-full mt-4 h-11"
                >
                  {loading ? "Signing in…" : "Sign in"} <ArrowRight size={16} />
                </Button>
              </form>

              <div className="mt-8 text-center border-t border-[#f2f4f1] pt-6">
                <p className="text-xs text-[#6d7d77]">
                  New to MoneyOS?{" "}
                  <Link
                    href="/register"
                    className="font-bold text-[#176b50] hover:underline"
                  >
                    Create your free account
                  </Link>
                </p>
              </div>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
