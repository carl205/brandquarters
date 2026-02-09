import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type AssetRow = Database["public"]["Tables"]["assets"]["Row"];
type ClientRow = Database["public"]["Tables"]["clients"]["Row"];

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const clientId = formData.get("clientId") as string;
    const collectionId = formData.get("collectionId") as string | null;
    const name = formData.get("name") as string | null;

    if (!file || !clientId) {
      return NextResponse.json(
        { error: "Missing required fields: file and clientId" },
        { status: 400 }
      );
    }

    // Verify client exists
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("id, slug")
      .eq("id", clientId)
      .returns<Pick<ClientRow, "id" | "slug">[]>()
      .single();

    if (clientError || !client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    // Generate storage path
    const timestamp = Date.now();
    const sanitizedFilename = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const storagePath = `${client.slug}/${timestamp}-${sanitizedFilename}`;

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from("assets")
      .upload(storagePath, file, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    // Create asset record in database
    const { data: asset, error: dbError } = await supabase
      .from("assets")
      .insert({
        name: name || file.name,
        filename: file.name,
        mime_type: file.type,
        size: file.size,
        storage_path: storagePath,
        client_id: clientId,
        collection_id: collectionId || null,
        uploaded_by_id: user.id,
      })
      .select()
      .returns<AssetRow[]>()
      .single();

    if (dbError) {
      // Clean up uploaded file if DB insert fails
      await supabase.storage.from("assets").remove([storagePath]);
      return NextResponse.json(
        { error: `Database error: ${dbError.message}` },
        { status: 500 }
      );
    }

    // Get a signed URL for the file
    const { data: urlData } = await supabase.storage
      .from("assets")
      .createSignedUrl(storagePath, 3600);

    return NextResponse.json({
      success: true,
      asset: {
        id: asset.id,
        name: asset.name,
        filename: asset.filename,
        mimeType: asset.mime_type,
        size: asset.size,
        url: urlData?.signedUrl || null,
      },
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload file" },
      { status: 500 }
    );
  }
}
