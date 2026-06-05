import { NextResponse } from "next/server";
import { initializeApp, getApps, App } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// Lazy-init Firebase Admin
function getAdminDb() {
  let app: App;
  if (getApps().length === 0) {
    // In production use a service account JSON env var.
    // For now we use the project ID + default credentials (works with Firebase emulator
    // and GCP environments). For local dev we skip admin and use client SDK route.
    app = initializeApp({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    });
  } else {
    app = getApps()[0];
  }
  return getFirestore(app);
}

interface NormalizedTransaction {
  id: string;
  date: string;
  description: string;
  amountMinor: number;
  category: string;
  status: "confirmed" | "uncertain";
}

export async function POST(req: Request) {
  try {
    const { uid, transactions }: { uid: string; transactions: NormalizedTransaction[] } = await req.json();

    if (!uid) return NextResponse.json({ error: "uid required" }, { status: 401 });
    if (!Array.isArray(transactions) || transactions.length === 0) {
      return NextResponse.json({ error: "No transactions provided" }, { status: 400 });
    }

    const db = getAdminDb();
    const batch = db.batch();
    const colRef = db.collection(`users/${uid}/transactions`);

    for (const tx of transactions) {
      const docRef = colRef.doc(tx.id);
      batch.set(docRef, {
        ...tx,
        savedAt: new Date().toISOString(),
      }, { merge: true }); // merge so we don't overwrite existing enrichment
    }

    await batch.commit();

    return NextResponse.json({ saved: transactions.length });
  } catch (err) {
    const error = err as Error;
    console.error("Statement save error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const uid = searchParams.get("uid");

    if (!uid) return NextResponse.json({ error: "uid required" }, { status: 401 });

    const db = getAdminDb();
    const colRef = db.collection(`users/${uid}/transactions`);
    const snapshot = await colRef.orderBy("date", "desc").limit(500).get();

    const transactions: NormalizedTransaction[] = snapshot.docs.map(doc => doc.data() as NormalizedTransaction);

    return NextResponse.json({ transactions });
  } catch (err) {
    const error = err as Error;
    console.error("Statement load error:", error);
    return NextResponse.json({ error: error.message, transactions: [] }, { status: 500 });
  }
}
