"use client";

import { useState, useRef, useEffect } from "react";
import { Trash2, Upload, Loader2, Image, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type BlockItemRow = Database["public"]["Tables"]["block_items"]["Row"];

export interface TreatmentData {
  bg_type: "color" | "image" | "video";
  bg_color: string;
  bg_storage_path: string | null;
  bg_filename: string | null;
  bg_mime_type: string | null;
  logo_color: string;
}

const DEFAULT_TREATMENT: TreatmentData = {
  bg_type: "color",
  bg_color: "#ffffff",
  bg_storage_path: null,
  bg_filename: null,
  bg_mime_type: null,
  logo_color: "#000000",
};

export function parseTreatment(content: string | null): TreatmentData {
  if (!content) return DEFAULT_TREATMENT;
  try {
    return { ...DEFAULT_TREATMENT, ...JSON.parse(content) };
  } catch {
    return DEFAULT_TREATMENT;
  }
}

interface BlockTreatmentRowProps {
  item: BlockItemRow;
  clientSlug: string;
  logoUrl?: string | null;
  onDelete: (item: BlockItemRow) => void;
  onUpdated: (item: BlockItemRow) => void;
}

export function BlockTreatmentRow({
  item,
  clientSlug,
  logoUrl,
  onDelete,
  onUpdated,
}: BlockTreatmentRowProps) {
  const treatment = parseTreatment(item.content);
  const [uploading, setUploading] = useState(false);
  const [bgPreview, setBgPreview] = useState<string | null>(null);
  const [loadingBg, setLoadingBg] = useState(!!treatment.bg_storage_path);
  const inputRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (!treatment.bg_storage_path || bgPreview) return;
    supabase.storage
      .from("assets")
      .download(treatment.bg_storage_path)
      .then(({ data, error }) => {
        if (data) setBgPreview(URL.createObjectURL(data));
        if (error) console.error("Treatment bg download:", error);
        setLoadingBg(false);
      });
  }, [treatment.bg_storage_path, bgPreview]);

  function updateTreatment(partial: Partial<TreatmentData>) {
    const updated = { ...treatment, ...partial };
    const newContent = JSON.stringify(updated);

    const updatedItem = { ...item, content: newContent };
    onUpdated(updatedItem);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      supabase
        .from("block_items")
        .update({ content: newContent })
        .eq("id", item.id)
        .then();
    }, 500);
  }

  function handleColorInput(field: "bg_color" | "logo_color", value: string) {
    let val = value.trim();
    if (val && !val.startsWith("#") && /^[0-9a-fA-F]{3,8}$/.test(val)) {
      val = "#" + val;
    }
    updateTreatment({ [field]: val });
  }

  async function handleBgFile(file: File) {
    setUploading(true);

    const timestamp = Date.now();
    const sanitized = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const storagePath = `${clientSlug}/blocks/treatments/${timestamp}-${sanitized}`;

    const { error } = await supabase.storage
      .from("assets")
      .upload(storagePath, file, { contentType: file.type, upsert: false });

    if (error) {
      console.error("Treatment bg upload error:", error);
      setUploading(false);
      return;
    }

    // Remove old bg file if exists
    if (treatment.bg_storage_path) {
      await supabase.storage.from("assets").remove([treatment.bg_storage_path]);
    }

    const isVideo = file.type.startsWith("video/");
    setBgPreview(URL.createObjectURL(file));

    updateTreatment({
      bg_type: isVideo ? "video" : "image",
      bg_storage_path: storagePath,
      bg_filename: file.name,
      bg_mime_type: file.type,
    });

    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function removeBgFile() {
    if (treatment.bg_storage_path) {
      await supabase.storage.from("assets").remove([treatment.bg_storage_path]);
    }
    setBgPreview(null);
    updateTreatment({
      bg_type: "color",
      bg_storage_path: null,
      bg_filename: null,
      bg_mime_type: null,
    });
  }

  return (
    <div className="p-4 rounded-lg border border-border bg-card space-y-3">
      {/* Preview: logo on background */}
      <div className="relative">
        <div
          className="w-full aspect-video rounded-md border border-border overflow-hidden relative flex items-center justify-center"
          style={{
            backgroundColor: treatment.bg_color,
          }}
        >
          {loadingBg && (
            <div className="absolute inset-0 flex items-center justify-center bg-muted">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {!loadingBg && bgPreview && treatment.bg_type === "image" && (
            <img
              src={bgPreview}
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          {!loadingBg && bgPreview && treatment.bg_type === "video" && (
            <video
              src={bgPreview}
              className="absolute inset-0 w-full h-full object-cover"
              muted
              loop
              autoPlay
              playsInline
            />
          )}
          {logoUrl ? (
            <div
              className="relative z-10 h-12 w-24"
              style={{
                backgroundColor: treatment.logo_color,
                WebkitMaskImage: `url(${logoUrl})`,
                maskImage: `url(${logoUrl})`,
                WebkitMaskSize: "contain",
                maskSize: "contain",
                WebkitMaskRepeat: "no-repeat",
                maskRepeat: "no-repeat",
                WebkitMaskPosition: "center",
                maskPosition: "center",
              }}
            />
          ) : (
            <span
              className="relative z-10 text-3xl font-bold tracking-tight"
              style={{ color: treatment.logo_color }}
            >
              Logo
            </span>
          )}
        </div>
      </div>

      {/* Controls row */}
      <div className="grid grid-cols-3 gap-3">
        {/* Background color */}
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">BG Color</Label>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={treatment.bg_color || "#ffffff"}
              onChange={(e) => updateTreatment({ bg_color: e.target.value })}
              className="w-8 h-8 cursor-pointer rounded border border-border shrink-0"
            />
            <Input
              value={treatment.bg_color}
              onChange={(e) => handleColorInput("bg_color", e.target.value)}
              placeholder="#ffffff"
              className="font-mono text-xs h-8"
            />
          </div>
        </div>

        {/* BG media */}
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">BG Media</Label>
          <div className="flex gap-1">
            <input
              ref={inputRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleBgFile(file);
              }}
            />
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-8"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
              ) : (
                <Upload className="h-3 w-3 mr-1" />
              )}
              {treatment.bg_storage_path ? "Replace" : "Upload"}
            </Button>
            {treatment.bg_storage_path && (
              <Button
                variant="outline"
                size="sm"
                className="text-xs h-8 px-2"
                onClick={removeBgFile}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>

        {/* Logo color */}
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Logo Color</Label>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={treatment.logo_color || "#000000"}
              onChange={(e) => updateTreatment({ logo_color: e.target.value })}
              className="w-8 h-8 cursor-pointer rounded border border-border shrink-0"
            />
            <Input
              value={treatment.logo_color}
              onChange={(e) => handleColorInput("logo_color", e.target.value)}
              placeholder="#000000"
              className="font-mono text-xs h-8"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
