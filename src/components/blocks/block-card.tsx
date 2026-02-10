"use client";

import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronUp, ChevronDown, Trash2, Plus, Hexagon, Palette, Upload, Loader2 } from "lucide-react";
import { BlockMediaItem } from "./block-media-item";
import { BlockTextItem } from "./block-text-item";
import { BlockMediaUpload } from "./block-media-upload";
import { BlockTreatmentRow } from "./block-treatment-row";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type BlockRow = Database["public"]["Tables"]["blocks"]["Row"];
type BlockItemRow = Database["public"]["Tables"]["block_items"]["Row"];

interface BlockCardProps {
  block: BlockRow;
  items: BlockItemRow[];
  previewUrls: Record<string, string>;
  clientSlug: string;
  isFirst: boolean;
  isLast: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onItemAdded: (item: BlockItemRow, previewUrl?: string) => void;
  onItemDeleted: (item: BlockItemRow) => void;
  onTitleChange: (title: string) => void;
  onBgColorChange: (color: string) => void;
  onItemsReordered: (reorderedItems: BlockItemRow[]) => void;
  onItemUpdated: (item: BlockItemRow) => void;
  logoUrl?: string | null;
}

export function BlockCard({
  block,
  items,
  previewUrls,
  clientSlug,
  isFirst,
  isLast,
  onMoveUp,
  onMoveDown,
  onDelete,
  onItemAdded,
  onItemDeleted,
  onTitleChange,
  onBgColorChange,
  onItemsReordered,
  onItemUpdated,
  logoUrl,
}: BlockCardProps) {
  const supabase = createClient();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const mediaItems = items
    .filter((i) => i.item_type === "media" && i.side === "left")
    .sort((a, b) => a.position - b.position);

  const textItems = items
    .filter((i) => i.item_type === "text" && i.side === "right")
    .sort((a, b) => a.position - b.position);

  const treatmentItems = items
    .filter((i) => i.item_type === "treatment")
    .sort((a, b) => a.position - b.position);

  async function addTreatmentRow() {
    const { data, error } = await supabase
      .from("block_items")
      .insert({
        block_id: block.id,
        item_type: "treatment",
        side: "left",
        position: treatmentItems.length,
        content: JSON.stringify({
          bg_type: "color",
          bg_color: "#ffffff",
          bg_storage_path: null,
          bg_filename: null,
          bg_mime_type: null,
          logo_color: "#000000",
        }),
      })
      .select()
      .returns<BlockItemRow[]>()
      .single();

    if (error) {
      alert("Add treatment error: " + error.message);
      return;
    }
    if (data) onItemAdded(data);
  }

  async function addTextItem() {
    const { data } = await supabase
      .from("block_items")
      .insert({
        block_id: block.id,
        item_type: "text",
        side: "right",
        position: textItems.length,
        content: "",
      })
      .select()
      .returns<BlockItemRow[]>()
      .single();

    if (data) onItemAdded(data);
  }

  async function handleDeleteItem(item: BlockItemRow) {
    if (item.item_type === "media" && item.storage_path) {
      await supabase.storage.from("assets").remove([item.storage_path]);
    }
    await supabase.from("block_items").delete().eq("id", item.id);
    onItemDeleted(item);
  }

  async function handleDrop(targetIndex: number) {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      setDragOverIndex(null);
      return;
    }

    const reordered = [...mediaItems];
    const [moved] = reordered.splice(dragIndex, 1);
    reordered.splice(targetIndex, 0, moved);

    const updated = reordered.map((item, i) => ({ ...item, position: i }));

    onItemsReordered(updated);

    await Promise.all(
      updated.map((item) =>
        supabase
          .from("block_items")
          .update({ position: item.position })
          .eq("id", item.id)
      )
    );

    setDragIndex(null);
    setDragOverIndex(null);
  }

  const isLogo = block.block_type === "logo";
  const isTreatment = block.block_type === "treatment";

  const blockIcon = isTreatment ? (
    <Palette className="h-4 w-4 text-muted-foreground shrink-0" />
  ) : isLogo ? (
    <Hexagon className="h-4 w-4 text-muted-foreground shrink-0" />
  ) : null;

  const placeholder = isTreatment
    ? "Logo Treatment (e.g. Primary Logo Treatments)"
    : isLogo
      ? "Logo name (e.g. Primary Logo)"
      : "Block title (optional)";

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {blockIcon}
          <Input
            value={block.title || ""}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={placeholder}
            className="text-base font-semibold border-none shadow-none p-0 h-auto focus-visible:ring-0"
          />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={onMoveUp}
            disabled={isFirst}
          >
            <ChevronUp className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onMoveDown}
            disabled={isLast}
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={onDelete}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {isTreatment ? (
          <TreatmentBlockContent
            treatmentItems={treatmentItems}
            clientSlug={clientSlug}
            logoUrl={logoUrl}
            onItemDeleted={handleDeleteItem}
            onItemUpdated={onItemUpdated}
            addTreatmentRow={addTreatmentRow}
          />
        ) : isLogo ? (
          <LogoBlockContent
            block={block}
            mediaItems={mediaItems}
            textItems={textItems}
            previewUrls={previewUrls}
            clientSlug={clientSlug}
            onItemAdded={onItemAdded}
            onItemDeleted={handleDeleteItem}
            onItemUpdated={onItemUpdated}
            addTextItem={addTextItem}
            dragIndex={dragIndex}
            dragOverIndex={dragOverIndex}
            onDragStart={setDragIndex}
            onDragOver={setDragOverIndex}
            onDrop={handleDrop}
          />
        ) : (
          <StandardBlockContent
            mediaItems={mediaItems}
            textItems={textItems}
            previewUrls={previewUrls}
            clientSlug={clientSlug}
            blockId={block.id}
            onItemAdded={onItemAdded}
            onItemDeleted={handleDeleteItem}
            addTextItem={addTextItem}
            dragIndex={dragIndex}
            dragOverIndex={dragOverIndex}
            onDragStart={setDragIndex}
            onDragOver={setDragOverIndex}
            onDrop={handleDrop}
          />
        )}
      </CardContent>
    </Card>
  );
}

/* ── Shared drag props type ── */

interface DragProps {
  dragIndex: number | null;
  dragOverIndex: number | null;
  onDragStart: (index: number) => void;
  onDragOver: (index: number) => void;
  onDrop: (index: number) => void;
}

/* ── Draggable media list ── */

function DraggableMediaList({
  mediaItems,
  previewUrls,
  onItemDeleted,
  dragIndex,
  dragOverIndex,
  onDragStart,
  onDragOver,
  onDrop,
}: {
  mediaItems: BlockItemRow[];
  previewUrls: Record<string, string>;
  onItemDeleted: (item: BlockItemRow) => void;
} & DragProps) {
  return (
    <>
      {mediaItems.map((item, index) => (
        <BlockMediaItem
          key={item.id}
          item={item}
          previewUrl={previewUrls[item.id]}
          onDelete={onItemDeleted}
          draggable
          onDragStart={() => onDragStart(index)}
          onDragOver={(e) => {
            e.preventDefault();
            onDragOver(index);
          }}
          onDrop={() => onDrop(index)}
          isDragOver={dragOverIndex === index && dragIndex !== index}
        />
      ))}
    </>
  );
}

/* ── Standard block: media left, text right ── */

function StandardBlockContent({
  mediaItems,
  textItems,
  previewUrls,
  clientSlug,
  blockId,
  onItemAdded,
  onItemDeleted,
  addTextItem,
  ...dragProps
}: {
  mediaItems: BlockItemRow[];
  textItems: BlockItemRow[];
  previewUrls: Record<string, string>;
  clientSlug: string;
  blockId: string;
  onItemAdded: (item: BlockItemRow, previewUrl?: string) => void;
  onItemDeleted: (item: BlockItemRow) => void;
  addTextItem: () => void;
} & DragProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Left column - Media */}
      <div className="space-y-3">
        <Label className="text-sm font-medium text-muted-foreground">
          Media
        </Label>
        <DraggableMediaList
          mediaItems={mediaItems}
          previewUrls={previewUrls}
          onItemDeleted={onItemDeleted}
          {...dragProps}
        />
        <BlockMediaUpload
          blockId={blockId}
          clientSlug={clientSlug}
          currentItemCount={mediaItems.length}
          onUploaded={onItemAdded}
        />
      </div>

      {/* Right column - Text */}
      <div className="space-y-3">
        <Label className="text-sm font-medium text-muted-foreground">
          Content
        </Label>
        {textItems.map((item) => (
          <BlockTextItem
            key={item.id}
            item={item}
            onDelete={onItemDeleted}
          />
        ))}
        <Button variant="outline" size="sm" onClick={addTextItem}>
          <Plus className="h-4 w-4 mr-1" />
          Add Text
        </Button>
      </div>
    </div>
  );
}

/* ── Logo block: vector upload, per-item bg, text ── */

interface LogoBgData {
  bg_type: "color" | "image" | "video";
  bg_color: string;
  bg_storage_path: string | null;
  bg_filename: string | null;
  bg_mime_type: string | null;
  logo_color: string | null;
}

const DEFAULT_LOGO_BG: LogoBgData = {
  bg_type: "color",
  bg_color: "#f5f5f5",
  bg_storage_path: null,
  bg_filename: null,
  bg_mime_type: null,
  logo_color: null,
};

function parseLogoBgs(content: string | null): LogoBgData[] {
  if (!content) return [{ ...DEFAULT_LOGO_BG }];
  try {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed.backgrounds) && parsed.backgrounds.length > 0) {
      return parsed.backgrounds.map((b: Partial<LogoBgData>) => ({ ...DEFAULT_LOGO_BG, ...b }));
    }
    // Old format: single bg object
    return [{ ...DEFAULT_LOGO_BG, ...parsed }];
  } catch {
    return [{ ...DEFAULT_LOGO_BG }];
  }
}

function LogoBlockContent({
  block,
  mediaItems,
  textItems,
  previewUrls,
  clientSlug,
  onItemAdded,
  onItemDeleted,
  onItemUpdated,
  addTextItem,
  ...dragProps
}: {
  block: BlockRow;
  mediaItems: BlockItemRow[];
  textItems: BlockItemRow[];
  previewUrls: Record<string, string>;
  clientSlug: string;
  onItemAdded: (item: BlockItemRow, previewUrl?: string) => void;
  onItemDeleted: (item: BlockItemRow) => void;
  onItemUpdated: (item: BlockItemRow) => void;
  addTextItem: () => void;
} & DragProps) {
  return (
    <div className="space-y-6">
      {/* Logo items with per-item backgrounds */}
      <div className="space-y-3">
        <Label className="text-sm font-medium text-muted-foreground">
          Logo Files
        </Label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {mediaItems.map((item, index) => (
          <LogoItemWithBg
            key={item.id}
            item={item}
            previewUrl={previewUrls[item.id]}
            clientSlug={clientSlug}
            onDelete={onItemDeleted}
            onUpdated={onItemUpdated}
            draggable
            onDragStart={() => dragProps.onDragStart(index)}
            onDragOver={(e: React.DragEvent) => {
              e.preventDefault();
              dragProps.onDragOver(index);
            }}
            onDrop={() => dragProps.onDrop(index)}
            isDragOver={dragProps.dragOverIndex === index && dragProps.dragIndex !== index}
          />
        ))}
        </div>
        <BlockMediaUpload
          blockId={block.id}
          clientSlug={clientSlug}
          currentItemCount={mediaItems.length}
          onUploaded={onItemAdded}
          accept=".svg,.ai,.eps,.pdf,image/svg+xml,application/pdf,image/*"
          label="Add Logo File"
        />
      </div>

      {/* Text/description */}
      <div className="space-y-3">
        <Label className="text-sm font-medium text-muted-foreground">
          Description
        </Label>
        {textItems.map((item) => (
          <BlockTextItem
            key={item.id}
            item={item}
            onDelete={onItemDeleted}
          />
        ))}
        {textItems.length === 0 && (
          <Button variant="outline" size="sm" onClick={addTextItem}>
            <Plus className="h-4 w-4 mr-1" />
            Add Text
          </Button>
        )}
      </div>
    </div>
  );
}

/* ── Logo item with multiple background controls ── */

function LogoItemWithBg({
  item,
  previewUrl,
  clientSlug,
  onDelete,
  onUpdated,
  draggable,
  onDragStart,
  onDragOver,
  onDrop,
  isDragOver,
}: {
  item: BlockItemRow;
  previewUrl?: string;
  clientSlug: string;
  onDelete: (item: BlockItemRow) => void;
  onUpdated: (item: BlockItemRow) => void;
  draggable?: boolean;
  onDragStart?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: () => void;
  isDragOver?: boolean;
}) {
  const backgrounds = parseLogoBgs(item.content);
  const supabase = createClient();
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const bgInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [bgPreviews, setBgPreviews] = useState<Record<number, string>>({});

  useEffect(() => {
    backgrounds.forEach((bg, idx) => {
      if (!bg.bg_storage_path || bgPreviews[idx]) return;
      supabase.storage
        .from("assets")
        .download(bg.bg_storage_path)
        .then(({ data }) => {
          if (data) setBgPreviews((prev) => ({ ...prev, [idx]: URL.createObjectURL(data) }));
        });
    });
  }, [item.content]);

  function saveBackgrounds(newBgs: LogoBgData[]) {
    const newContent = JSON.stringify({ backgrounds: newBgs });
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

  function updateBgAt(index: number, partial: Partial<LogoBgData>) {
    const newBgs = backgrounds.map((bg, i) => (i === index ? { ...bg, ...partial } : bg));
    saveBackgrounds(newBgs);
  }

  function handleBgColorInput(index: number, value: string) {
    let val = value.trim();
    if (val && !val.startsWith("#") && /^[0-9a-fA-F]{3,8}$/.test(val)) {
      val = "#" + val;
    }
    updateBgAt(index, { bg_color: val });
  }

  function handleLogoColorInput(index: number, value: string) {
    let val = value.trim();
    if (!val) {
      updateBgAt(index, { logo_color: null });
      return;
    }
    if (!val.startsWith("#") && /^[0-9a-fA-F]{3,8}$/.test(val)) {
      val = "#" + val;
    }
    updateBgAt(index, { logo_color: val });
  }

  function addBackground() {
    saveBackgrounds([...backgrounds, { ...DEFAULT_LOGO_BG }]);
  }

  async function removeBackground(index: number) {
    const bg = backgrounds[index];
    if (bg.bg_storage_path) {
      await supabase.storage.from("assets").remove([bg.bg_storage_path]);
    }
    setBgPreviews((prev) => {
      const next = { ...prev };
      delete next[index];
      // Re-index previews above the removed index
      const reindexed: Record<number, string> = {};
      for (const [k, v] of Object.entries(next)) {
        const ki = Number(k);
        reindexed[ki > index ? ki - 1 : ki] = v;
      }
      return reindexed;
    });
    saveBackgrounds(backgrounds.filter((_, i) => i !== index));
  }

  async function handleBgFile(index: number, file: File) {
    setUploadingIdx(index);
    const timestamp = Date.now();
    const sanitized = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const storagePath = `${clientSlug}/blocks/logo-bg/${timestamp}-${sanitized}`;

    const { error } = await supabase.storage
      .from("assets")
      .upload(storagePath, file, { contentType: file.type, upsert: false });

    if (error) {
      console.error("Logo bg upload error:", error);
      setUploadingIdx(null);
      return;
    }

    const bg = backgrounds[index];
    if (bg.bg_storage_path) {
      await supabase.storage.from("assets").remove([bg.bg_storage_path]);
    }

    setBgPreviews((prev) => ({ ...prev, [index]: URL.createObjectURL(file) }));
    updateBgAt(index, {
      bg_type: file.type.startsWith("video/") ? "video" : "image",
      bg_storage_path: storagePath,
      bg_filename: file.name,
      bg_mime_type: file.type,
    });

    setUploadingIdx(null);
    if (bgInputRefs.current[index]) bgInputRefs.current[index]!.value = "";
  }

  async function removeBgFile(index: number) {
    const bg = backgrounds[index];
    if (bg.bg_storage_path) {
      await supabase.storage.from("assets").remove([bg.bg_storage_path]);
    }
    setBgPreviews((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
    updateBgAt(index, {
      bg_type: "color",
      bg_storage_path: null,
      bg_filename: null,
      bg_mime_type: null,
    });
  }

  return (
    <div
      className={`rounded-lg border border-border bg-card overflow-hidden ${isDragOver ? "ring-2 ring-primary border-primary" : ""}`}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {/* Logo preview */}
      <BlockMediaItem
        item={item}
        previewUrl={previewUrl}
        onDelete={onDelete}
      />

      {/* Background controls */}
      <div className="p-3 border-t border-border space-y-2">
        <Label className="text-xs text-muted-foreground block">Backgrounds</Label>
        {backgrounds.map((bg, idx) => (
          <div key={idx} className="rounded border border-border/50 p-2 space-y-1.5">
            <div className="flex items-center gap-2">
              <Label className="text-[10px] text-muted-foreground w-5 shrink-0">BG</Label>
              <input
                type="color"
                value={bg.bg_color || "#f5f5f5"}
                onChange={(e) => updateBgAt(idx, { bg_color: e.target.value })}
                className="w-7 h-7 cursor-pointer rounded border border-border shrink-0"
              />
              <Input
                value={bg.bg_color}
                onChange={(e) => handleBgColorInput(idx, e.target.value)}
                placeholder="#f5f5f5"
                className="font-mono text-xs h-7 flex-1"
              />
              <input
                ref={(el) => { bgInputRefs.current[idx] = el; }}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleBgFile(idx, file);
                }}
              />
              <Button
                variant="outline"
                size="sm"
                className="text-xs h-7 shrink-0"
                disabled={uploadingIdx === idx}
                onClick={() => bgInputRefs.current[idx]?.click()}
              >
                {uploadingIdx === idx ? (
                  <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                ) : (
                  <Upload className="h-3 w-3 mr-1" />
                )}
                {bg.bg_storage_path ? "Replace" : "Media"}
              </Button>
              {bg.bg_storage_path && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs h-7 px-2 shrink-0"
                  onClick={() => removeBgFile(idx)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              )}
              {backgrounds.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7 px-2 shrink-0"
                  onClick={() => removeBackground(idx)}
                >
                  <Trash2 className="h-3 w-3 text-destructive" />
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-[10px] text-muted-foreground w-5 shrink-0">Logo</Label>
              <input
                type="color"
                value={bg.logo_color || "#000000"}
                onChange={(e) => updateBgAt(idx, { logo_color: e.target.value })}
                className="w-7 h-7 cursor-pointer rounded border border-border shrink-0"
              />
              <Input
                value={bg.logo_color || ""}
                onChange={(e) => handleLogoColorInput(idx, e.target.value)}
                placeholder="Original"
                className="font-mono text-xs h-7 flex-1"
              />
              {bg.logo_color && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7 px-2 shrink-0"
                  onClick={() => updateBgAt(idx, { logo_color: null })}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>
        ))}
        <Button variant="outline" size="sm" className="text-xs" onClick={addBackground}>
          <Plus className="h-3 w-3 mr-1" />
          Add Background
        </Button>
      </div>
    </div>
  );
}

/* ── Treatment block: rows of bg + logo color combos ── */

function TreatmentBlockContent({
  treatmentItems,
  clientSlug,
  logoUrl,
  onItemDeleted,
  onItemUpdated,
  addTreatmentRow,
}: {
  treatmentItems: BlockItemRow[];
  clientSlug: string;
  logoUrl?: string | null;
  onItemDeleted: (item: BlockItemRow) => void;
  onItemUpdated: (item: BlockItemRow) => void;
  addTreatmentRow: () => void;
}) {
  return (
    <div className="space-y-3">
      {treatmentItems.map((item) => (
        <BlockTreatmentRow
          key={item.id}
          item={item}
          clientSlug={clientSlug}
          logoUrl={logoUrl}
          onDelete={onItemDeleted}
          onUpdated={onItemUpdated}
        />
      ))}
      <Button variant="outline" size="sm" onClick={addTreatmentRow}>
        <Plus className="h-4 w-4 mr-1" />
        Add Treatment
      </Button>
    </div>
  );
}
