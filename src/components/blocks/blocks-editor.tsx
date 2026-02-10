"use client";

import { useState, useEffect, useRef } from "react";
import { Plus, LayoutGrid, Hexagon, Palette, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BlockCard } from "./block-card";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type BlockRow = Database["public"]["Tables"]["blocks"]["Row"];
type BlockItemRow = Database["public"]["Tables"]["block_items"]["Row"];

const BLOCK_TYPES = [
  { value: "standard", label: "Standard", icon: LayoutGrid },
  { value: "logo", label: "Logo", icon: Hexagon },
  { value: "treatment", label: "Logo Treatment", icon: Palette },
] as const;

interface BlocksEditorProps {
  clientId: string;
  clientSlug: string;
}

export function BlocksEditor({ clientId, clientSlug }: BlocksEditorProps) {
  const [blocks, setBlocks] = useState<BlockRow[]>([]);
  const [items, setItems] = useState<BlockItemRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) setUserId(user.id);

      const { data: blocksData } = await supabase
        .from("blocks")
        .select("*")
        .eq("client_id", clientId)
        .order("position", { ascending: true })
        .returns<BlockRow[]>();

      const loadedBlocks = blocksData || [];
      setBlocks(loadedBlocks);

      if (loadedBlocks.length > 0) {
        const blockIds = loadedBlocks.map((b) => b.id);
        const { data: itemsData } = await supabase
          .from("block_items")
          .select("*")
          .in("block_id", blockIds)
          .order("position", { ascending: true })
          .returns<BlockItemRow[]>();

        setItems(itemsData || []);
      }

      setLoading(false);
    }
    load();
  }, [clientId]);

  // Find the first logo block's first media item for treatment previews
  useEffect(() => {
    const logoBlock = blocks.find((b) => b.block_type === "logo");
    if (!logoBlock) { setLogoUrl(null); return; }

    const logoItem = items.find(
      (i) =>
        i.block_id === logoBlock.id &&
        i.item_type === "media" &&
        i.storage_path
    );
    if (!logoItem) { setLogoUrl(null); return; }

    if (previewUrls[logoItem.id]) {
      setLogoUrl(previewUrls[logoItem.id]);
      return;
    }

    supabase.storage
      .from("assets")
      .download(logoItem.storage_path!)
      .then(({ data }) => {
        if (data) setLogoUrl(URL.createObjectURL(data));
      });
  }, [blocks, items, previewUrls]);

  async function addBlock(blockType: string) {
    if (!userId) return;
    const maxPos =
      blocks.length > 0 ? Math.max(...blocks.map((b) => b.position)) : -1;

    const { data } = await supabase
      .from("blocks")
      .insert({
        client_id: clientId,
        created_by_id: userId,
        position: maxPos + 1,
        block_type: blockType,
      })
      .select()
      .returns<BlockRow[]>()
      .single();

    if (data) setBlocks((prev) => [...prev, data]);
  }

  async function deleteBlock(blockId: string) {
    const blockItems = items.filter((i) => i.block_id === blockId);
    const mediaPaths = blockItems
      .filter((i) => i.item_type === "media" && i.storage_path)
      .map((i) => i.storage_path!);

    if (mediaPaths.length > 0) {
      await supabase.storage.from("assets").remove(mediaPaths);
    }

    await supabase.from("blocks").delete().eq("id", blockId);
    setBlocks((prev) => prev.filter((b) => b.id !== blockId));
    setItems((prev) => prev.filter((i) => i.block_id !== blockId));
  }

  async function moveBlock(index: number, direction: "up" | "down") {
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= blocks.length) return;

    const newBlocks = [...blocks];
    const current = { ...newBlocks[index] };
    const swap = { ...newBlocks[swapIndex] };

    const tempPos = current.position;
    current.position = swap.position;
    swap.position = tempPos;

    newBlocks[index] = swap;
    newBlocks[swapIndex] = current;
    setBlocks(newBlocks);

    await Promise.all([
      supabase
        .from("blocks")
        .update({ position: current.position })
        .eq("id", current.id),
      supabase
        .from("blocks")
        .update({ position: swap.position })
        .eq("id", swap.id),
    ]);
  }

  function debouncedUpdate(key: string, fn: () => Promise<void>) {
    if (debounceTimers.current[key]) {
      clearTimeout(debounceTimers.current[key]);
    }
    debounceTimers.current[key] = setTimeout(fn, 500);
  }

  function handleTitleChange(blockId: string, title: string) {
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId ? { ...b, title } : b))
    );
    debouncedUpdate(`title_${blockId}`, () =>
      supabase
        .from("blocks")
        .update({ title: title || null })
        .eq("id", blockId)
        .then()
    );
  }

  function handleBgColorChange(blockId: string, bgColor: string) {
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId ? { ...b, bg_color: bgColor } : b))
    );
    debouncedUpdate(`bg_${blockId}`, () =>
      supabase
        .from("blocks")
        .update({ bg_color: bgColor || null })
        .eq("id", blockId)
        .then()
    );
  }

  function handleItemAdded(item: BlockItemRow, previewUrl?: string) {
    setItems((prev) => [...prev, item]);
    if (previewUrl) {
      setPreviewUrls((prev) => ({ ...prev, [item.id]: previewUrl }));
    }
  }

  function handleItemDeleted(item: BlockItemRow) {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
  }

  function handleItemUpdated(item: BlockItemRow) {
    setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
  }

  function handleItemsReordered(reorderedItems: BlockItemRow[]) {
    setItems((prev) => {
      const otherItems = prev.filter(
        (i) => !reorderedItems.some((r) => r.id === i.id)
      );
      return [...otherItems, ...reorderedItems];
    });
  }

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">Loading blocks...</p>
    );
  }

  return (
    <div className="space-y-4">
      {blocks.map((block, index) => (
        <BlockCard
          key={block.id}
          block={block}
          items={items.filter((i) => i.block_id === block.id)}
          previewUrls={previewUrls}
          clientSlug={clientSlug}
          logoUrl={logoUrl}
          isFirst={index === 0}
          isLast={index === blocks.length - 1}
          onMoveUp={() => moveBlock(index, "up")}
          onMoveDown={() => moveBlock(index, "down")}
          onDelete={() => deleteBlock(block.id)}
          onItemAdded={handleItemAdded}
          onItemDeleted={handleItemDeleted}
          onTitleChange={(title) => handleTitleChange(block.id, title)}
          onBgColorChange={(color) => handleBgColorChange(block.id, color)}
          onItemsReordered={handleItemsReordered}
          onItemUpdated={handleItemUpdated}
        />
      ))}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            <Plus className="h-4 w-4 mr-2" />
            Add New Block
            <ChevronDown className="h-4 w-4 ml-2" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {BLOCK_TYPES.map((type) => (
            <DropdownMenuItem
              key={type.value}
              onSelect={() => addBlock(type.value)}
            >
              <type.icon className="h-4 w-4 mr-2" />
              {type.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
