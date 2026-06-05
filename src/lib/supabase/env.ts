import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string(),
});

export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

  return publicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
  });
}

/**
 * Returns true only when NEITHER Firebase NOR real Supabase credentials are present.
 * With Firebase configured (which is now our primary backend), this always returns false.
 */
export function isDemoMode(): boolean {
  // Firebase takes priority — if it's configured, we're in real mode
  if (
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY !== "placeholder-api-key"
  ) {
    return false;
  }

  // Supabase real credentials also disable demo mode
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (
    url &&
    key &&
    url !== "https://placeholder.supabase.co" &&
    key !== "placeholder-anon-key" &&
    key !== "your-local-anon-key"
  ) {
    return false;
  }

  // No real credentials found — demo mode
  return true;
}
