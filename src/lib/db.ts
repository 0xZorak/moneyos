import { createClient as createSupabaseClient } from "./supabase/client";
import { isFirebaseConfigured, getFirestoreDb } from "./firebase/client";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

export interface UserProfile {
  display_name: string;
  currency: string;
  timezone: string;
  onboarding_completed_at?: string | null;
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  if (isFirebaseConfigured()) {
    try {
      const db = getFirestoreDb();
      if (!db) return null;
      const docRef = doc(db, "profiles", userId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        return {
          display_name: data.displayName || data.display_name || "",
          currency: data.currency || "NGN",
          timezone: data.timezone || "Africa/Lagos",
          onboarding_completed_at: data.onboardingCompletedAt || data.onboarding_completed_at || null,
        };
      }
    } catch (err) {
      console.error("Error fetching Firebase profile:", err);
    }
    return null;
  }

  // Fallback to Supabase
  try {
    const supabase = createSupabaseClient();
    const { data } = await supabase
      .from("profiles")
      .select("display_name, currency, timezone, onboarding_completed_at")
      .eq("id", userId)
      .maybeSingle();

    if (data) {
      return {
        display_name: data.display_name || "",
        currency: data.currency || "NGN",
        timezone: data.timezone || "Africa/Lagos",
        onboarding_completed_at: data.onboarding_completed_at || null,
      };
    }
  } catch (err) {
    console.error("Error fetching Supabase profile:", err);
  }
  return null;
}

export async function updateUserProfile(userId: string, profile: Partial<UserProfile>): Promise<void> {
  if (isFirebaseConfigured()) {
    const db = getFirestoreDb();
    if (!db) throw new Error("Firebase Firestore not initialized");
    const docRef = doc(db, "profiles", userId);
    
    // Check if document exists first to decide set or update
    const docSnap = await getDoc(docRef);
    const dataToSave: Record<string, string | null | undefined> = {
      updatedAt: new Date().toISOString()
    };
    
    if (profile.display_name !== undefined) {
      dataToSave.displayName = profile.display_name;
      dataToSave.display_name = profile.display_name;
    }
    if (profile.currency !== undefined) dataToSave.currency = profile.currency;
    if (profile.timezone !== undefined) dataToSave.timezone = profile.timezone;
    if (profile.onboarding_completed_at !== undefined) {
      dataToSave.onboardingCompletedAt = profile.onboarding_completed_at;
      dataToSave.onboarding_completed_at = profile.onboarding_completed_at;
    }
    
    if (docSnap.exists()) {
      await updateDoc(docRef, dataToSave);
    } else {
      await setDoc(docRef, {
        ...dataToSave,
        createdAt: new Date().toISOString()
      });
    }
    return;
  }

  // Supabase fallback
  const supabase = createSupabaseClient();
  const { error } = await supabase
    .from("profiles")
    .upsert({
      id: userId,
      display_name: profile.display_name,
      currency: profile.currency,
      timezone: profile.timezone,
      onboarding_completed_at: profile.onboarding_completed_at,
      updated_at: new Date().toISOString()
    });

  if (error) throw error;
}
