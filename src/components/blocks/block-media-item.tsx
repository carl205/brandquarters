"use client";

import { useState, useEffect } from "react";
import { X, FileIcon, Loader2, GripVertical } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type BlockItemRow = Database["public"]["Tables"]["block_items"]["Row"];

interface BlockMediaItemProps {
  item: BlockItemRow;
  previewUrl?: string;
  onDelete: (item: BlockItemRow) => void;
  draggable?: boolean;
  onDragStart?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: () => void;
  isDragOver?: boolean;
}

export function BlockMediaItem({
  item,
  previewUrl,
  onDelete,
  draggable,
  onDragStart,
  onDragOver,
  onDrop,
  isDragOver,
}: BlockMediaItemProps) {
  const [url, setUrl] = useState<string | null>(previewUrl || null);
  const [loading, setLoading] = useState(!previewUrl && !!item.storage_path);
  const supabase = createClient();

  useEffect(() => {
    if (url || !item.storage_path) return;

    supabase.storage
      .from("assets")
      .download(item.storage_path)
      .then(({ data, error }) => {
        if (error) {
          console.error("Download error:", error);
          setLoading(false);
          return;
        }
        if (data) {
          const blobUrl = URL.createObjectURL(data);
          setUrl(blobUrl);
        }
        setLoading(false);
      });
  }, [item.storage_path, url]);

  const isVideo = item.mime_type?.startsWith("video/");

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`relative group rounded-lg overflow-hidden border border-border transition-all ${
        isDragOver ? "ring-2 ring-primary border-primary" : ""
      } ${draggable ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      {draggable && (
        <div className="absolute top-2 left-2 p-1 bg-white/90 rounded-md opacity-0 group-hover:opacity-100 transition-opacity z-10">
          <GripVertical className="h-4 w-4 text-muted-foreground" />
        </div>
      )}
      {loading ? (
        <div className="p-4 bg-muted flex items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : url ? (
        isVideo ? (
          <video src={url} controls className="w-full h-auto" />
        ) : (
          <img
            src={url}
            alt={item.filename || "Media"}
            className="w-full h-auto object-cover pointer-events-none"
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
        className="absolute top-2 right-2 p-1 bg-white/90 rounded-md opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer z-10"
      >
        <X className="h-4 w-4 text-destructive" />
      </button>
    </div>
  );
}
