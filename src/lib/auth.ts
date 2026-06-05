import { isFirebaseConfigured, getFirebaseAuth } from "./firebase/client";
import { createClient as createSupabaseClient } from "./supabase/client";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut as firebaseSignOut } from "firebase/auth";

export async function signIn(email: string, password: string) {
  if (isFirebaseConfigured()) {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase Auth not initialized");
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    // Set Firebase auth cookie for middleware protection
    document.cookie = "moneyos-firebase-session=true; path=/; max-age=86400";
    document.cookie = `moneyos-firebase-uid=${user.uid}; path=/; max-age=86400`;
    
    // Check Firestore profile to determine if onboarding is completed
    const { getUserProfile } = await import("./db");
    const profile = await getUserProfile(user.uid);
    if (profile?.onboarding_completed_at) {
      document.cookie = "moneyos-firebase-onboarding=true; path=/; max-age=86400";
    } else {
      document.cookie = "moneyos-firebase-onboarding=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    }
    
    return { user: { id: user.uid, email: user.email } };
  }

  // Supabase fallback
  const supabase = createSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { user: data.user ? { id: data.user.id, email: data.user.email } : null };
}

export async function signUp(email: string, password: string, displayName: string) {
  if (isFirebaseConfigured()) {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase Auth not initialized");
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    // Create initial profile in Firestore
    const { updateUserProfile } = await import("./db");
    await updateUserProfile(user.uid, {
      display_name: displayName,
      currency: "NGN",
      timezone: "Africa/Lagos",
      onboarding_completed_at: null
    });
    
    // Set Firebase auth cookie for middleware protection
    document.cookie = "moneyos-firebase-session=true; path=/; max-age=86400";
    document.cookie = `moneyos-firebase-uid=${user.uid}; path=/; max-age=86400`;
    document.cookie = "moneyos-firebase-onboarding=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    
    return { user: { id: user.uid, email: user.email } };
  }

  // Supabase fallback
  const supabase = createSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: displayName,
      },
    },
  });
  if (error) throw error;
  return { user: data.user ? { id: data.user.id, email: data.user.email } : null };
}

export async function signOut() {
  if (isFirebaseConfigured()) {
    const auth = getFirebaseAuth();
    if (auth) {
      await firebaseSignOut(auth);
    }
    document.cookie = "moneyos-firebase-session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = "moneyos-firebase-uid=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = "moneyos-firebase-onboarding=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    return;
  }

  // Supabase fallback
  const supabase = createSupabaseClient();
  await supabase.auth.signOut();
}
