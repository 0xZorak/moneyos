import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import crypto from "crypto";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Verify user session
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthenticated access. Please log in first." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No statement file provided in request." },
        { status: 400 }
      );
    }

    if (!file.name.endsWith(".csv")) {
      return NextResponse.json(
        { error: "Unsupported format. Only CSV file uploads are permitted." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    // Compute SHA-256 for deduplication
    const sha256 = crypto
      .createHash("sha256")
      .update(fileBuffer)
      .digest("hex");

    // Check for duplicate upload
    const { data: existingUpload, error: checkError } = await supabase
      .from("statement_uploads")
      .select("id")
      .eq("user_id", user.id)
      .eq("sha256", sha256)
      .maybeSingle();

    if (checkError) {
      return NextResponse.json(
        { error: "Failed to verify database deduplication check." },
        { status: 500 }
      );
    }

    if (existingUpload) {
      return NextResponse.json(
        { error: "This statement has already been uploaded." },
        { status: 409 }
      );
    }

    // Save original file to Supabase private storage bucket
    const storagePath = `${user.id}/${sha256}.csv`;
    const { error: uploadStorageError } = await supabase.storage
      .from("statements")
      .upload(storagePath, fileBuffer, {
        contentType: "text/csv",
        upsert: true,
      });

    if (uploadStorageError) {
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadStorageError.message}` },
        { status: 500 }
      );
    }

    // Create database metadata entry
    const { data: record, error: insertError } = await supabase
      .from("statement_uploads")
      .insert({
        user_id: user.id,
        filename: file.name,
        sha256,
        status: "processing",
        parser_metadata: {
          mime_type: file.type,
          file_size: file.size,
        },
      })
      .select("id")
      .single();

    if (insertError) {
      return NextResponse.json(
        { error: `Database logging failed: ${insertError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      uploadId: record.id,
      sha256,
      message: "Statement file validated, deduplicated, and securely stored.",
    });
  } catch {
    return NextResponse.json(
      { error: "An unexpected error occurred during ingestion." },
      { status: 500 }
    );
  }
}
