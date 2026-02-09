"use client";

import { useState, useEffect } from "react";
import { X, FileIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type BlockItemRow = Database["public"]["Tables"]["block_items"]["Row"];

interface BlockMediaItemProps {
  item: BlockItemRow;
  previewUrl?: string;
  onDelete: (item: BlockItemRow) => void;
}

export function BlockMediaItem({ item, previewUrl, onDelete }: BlockMediaItemProps) {
  const [url, setUrl] = useState<string | null>(previewUrl || null);
  const supabase = createClient();

  useEffect(() => {
    if (url) return;
    if (item.storage_path) {
      supabase.storage
        .from("assets")
        .createSignedUrl(item.storage_path, 3600)
        .then(({ data, error }) => {
          if (error) {
            console.error("Signed URL error:", error);
            return;
          }
          if (data) setUrl(data.signedUrl);
        });
    }
  }, [item.storage_path, url]);

  const isVideo = item.mime_type?.startsWith("video/");

  return (
    <div className="relative group rounded-lg overflow-hidden border border-border">
      {url ? (
        isVideo ? (
          <video src={url} controls className="w-full h-auto" />
        ) : (
          <img
            src={url}
            alt={item.filename || "Media"}
            className="w-full h-auto object-cover"
          />
        )
      ) : (
        <div className="p-4 bg-muted flex items-center gap-2">
          <FileIcon className="h-6 w-6 text-muted-foreground" />
          <span className="text-sm truncate text-muted-foreground">
            {item.filename || "File"}
          </span>
        </div>
      )}
      <button
        onClick={() => onDelete(item)}
        className="absolute top-2 right-2 p-1 bg-white/90 rounded-md opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
      >
        <X className="h-4 w-4 text-destructive" />
      </button>
    </div>
  );
}
