"use client";

import { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type BlockItemRow = Database["public"]["Tables"]["block_items"]["Row"];

interface BlockTextItemProps {
  item: BlockItemRow;
  onDelete: (item: BlockItemRow) => void;
}

export function BlockTextItem({ item, onDelete }: BlockTextItemProps) {
  const [content, setContent] = useState(item.content || "");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const supabase = createClient();

  useEffect(() => {
    setContent(item.content || "");
  }, [item.id]);

  function handleChange(value: string) {
    setContent(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      await supabase
        .from("block_items")
        .update({ content: value })
        .eq("id", item.id);
    }, 500);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div className="relative group">
      <textarea
        value={content}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Enter text content..."
        className="w-full min-h-[100px] p-3 rounded-lg border border-input bg-transparent text-sm resize-y focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] outline-none"
      />
      <button
        onClick={() => onDelete(item)}
        className="absolute top-2 right-2 p-1 bg-white/90 rounded-md opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
      >
        <X className="h-3 w-3 text-destructive" />
      </button>
    </div>
  );
}
