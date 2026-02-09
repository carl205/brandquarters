"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronUp, ChevronDown, Trash2, Plus, Hexagon } from "lucide-react";
import { BlockMediaItem } from "./block-media-item";
import { BlockTextItem } from "./block-text-item";
import { BlockMediaUpload } from "./block-media-upload";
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
}: BlockCardProps) {
  const supabase = createClient();

  const mediaItems = items
    .filter((i) => i.item_type === "media" && i.side === "left")
    .sort((a, b) => a.position - b.position);

  const textItems = items
    .filter((i) => i.item_type === "text" && i.side === "right")
    .sort((a, b) => a.position - b.position);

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

  const isLogo = block.block_type === "logo";

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {isLogo && (
            <Hexagon className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
          <Input
            value={block.title || ""}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={
              isLogo ? "Logo name (e.g. Primary Logo)" : "Block title (optional)"
            }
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
        {isLogo ? (
          <LogoBlockContent
            block={block}
            mediaItems={mediaItems}
            textItems={textItems}
            previewUrls={previewUrls}
            clientSlug={clientSlug}
            onItemAdded={onItemAdded}
            onItemDeleted={handleDeleteItem}
            onBgColorChange={onBgColorChange}
            addTextItem={addTextItem}
            supabase={supabase}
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
          />
        )}
      </CardContent>
    </Card>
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
}: {
  mediaItems: BlockItemRow[];
  textItems: BlockItemRow[];
  previewUrls: Record<string, string>;
  clientSlug: string;
  blockId: string;
  onItemAdded: (item: BlockItemRow, previewUrl?: string) => void;
  onItemDeleted: (item: BlockItemRow) => void;
  addTextItem: () => void;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Left column - Media */}
      <div className="space-y-3">
        <Label className="text-sm font-medium text-muted-foreground">
          Media
        </Label>
        {mediaItems.map((item) => (
          <BlockMediaItem
            key={item.id}
            item={item}
            previewUrl={previewUrls[item.id]}
            onDelete={onItemDeleted}
          />
        ))}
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

/* ── Logo block: vector upload, text, bg color ── */

function LogoBlockContent({
  block,
  mediaItems,
  textItems,
  previewUrls,
  clientSlug,
  onItemAdded,
  onItemDeleted,
  onBgColorChange,
  addTextItem,
}: {
  block: BlockRow;
  mediaItems: BlockItemRow[];
  textItems: BlockItemRow[];
  previewUrls: Record<string, string>;
  clientSlug: string;
  onItemAdded: (item: BlockItemRow, previewUrl?: string) => void;
  onItemDeleted: (item: BlockItemRow) => void;
  onBgColorChange: (color: string) => void;
  addTextItem: () => void;
  supabase: ReturnType<typeof createClient>;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Column 1 - Vector file upload */}
      <div className="space-y-3">
        <Label className="text-sm font-medium text-muted-foreground">
          Logo File
        </Label>
        {mediaItems.map((item) => (
          <BlockMediaItem
            key={item.id}
            item={item}
            previewUrl={previewUrls[item.id]}
            onDelete={onItemDeleted}
          />
        ))}
        <BlockMediaUpload
          blockId={block.id}
          clientSlug={clientSlug}
          currentItemCount={mediaItems.length}
          onUploaded={onItemAdded}
          accept=".svg,.ai,.eps,.pdf,image/svg+xml,application/pdf,image/*"
          label="Add Logo File"
        />
      </div>

      {/* Column 2 - Text/description */}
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

      {/* Column 3 - Background color */}
      <div className="space-y-3">
        <Label className="text-sm font-medium text-muted-foreground">
          Background Color
        </Label>
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-md border border-border shrink-0"
            style={{
              backgroundColor: block.bg_color || "#ffffff",
            }}
          />
          <Input
            value={block.bg_color || ""}
            onChange={(e) => onBgColorChange(e.target.value)}
            placeholder="#000000"
            className="font-mono text-sm"
          />
        </div>
        <input
          type="color"
          value={block.bg_color || "#ffffff"}
          onChange={(e) => onBgColorChange(e.target.value)}
          className="w-full h-8 cursor-pointer rounded border border-border"
        />
      </div>
    </div>
  );
}
