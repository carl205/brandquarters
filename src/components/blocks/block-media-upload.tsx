"use client";

import { useState, useRef } from "react";
import { Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type BlockItemRow = Database["public"]["Tables"]["block_items"]["Row"];

interface BlockMediaUploadProps {
  blockId: string;
  clientSlug: string;
  currentItemCount: number;
  onUploaded: (item: BlockItemRow, previewUrl: string) => void;
  accept?: string;
  label?: string;
}

export function BlockMediaUpload({
  blockId,
  clientSlug,
  currentItemCount,
  onUploaded,
  accept = "image/*,video/*",
  label = "Add Media",
}: BlockMediaUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);

    const timestamp = Date.now();
    const sanitized = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const storagePath = `${clientSlug}/blocks/${timestamp}-${sanitized}`;

    const { error: uploadError } = await supabase.storage
      .from("assets")
      .upload(storagePath, file, { contentType: file.type, upsert: false });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      setError(`Upload failed: ${uploadError.message}`);
      setUploading(false);
      return;
    }

    const { data, error: dbError } = await supabase
      .from("block_items")
      .insert({
        block_id: blockId,
        item_type: "media",
        side: "left",
        position: currentItemCount,
        filename: file.name,
        mime_type: file.type,
        size: file.size,
        storage_path: storagePath,
      })
      .select()
      .returns<BlockItemRow[]>()
      .single();

    if (dbError || !data) {
      console.error("DB insert error:", dbError);
      await supabase.storage.from("assets").remove([storagePath]);
      setError(`Failed to save: ${dbError?.message || "unknown"}`);
      setUploading(false);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    onUploaded(data, previewUrl);
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
      <Button
        variant="outline"
        size="sm"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? (
          <Loader2 className="h-4 w-4 mr-1 animate-spin" />
        ) : (
          <Upload className="h-4 w-4 mr-1" />
        )}
        {uploading ? "Uploading..." : label}
      </Button>
      {error && <p className="text-xs text-destructive mt-1">{error}</p>}
    </div>
  );
}
