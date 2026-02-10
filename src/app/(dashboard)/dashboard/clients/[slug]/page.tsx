"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AssetCard } from "@/components/assets/asset-card";
import {
  FolderOpen,
  ExternalLink,
  ArrowLeft,
  Blocks,
  Palette,
  Upload,
  X,
  Loader2,
} from "lucide-react";
import { BlocksEditor } from "@/components/blocks/blocks-editor";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type AssetRow = Database["public"]["Tables"]["assets"]["Row"];
type ClientRow = Database["public"]["Tables"]["clients"]["Row"];
type CollectionRow = Database["public"]["Tables"]["collections"]["Row"];
interface AssetItem {
  id: string;
  name: string;
  filename: string;
  mimeType: string;
  size: number;
  thumbnailUrl?: string;
}

const PRESET_FONTS = [
  "Inter",
  "Plus Jakarta Sans",
  "DM Sans",
  "Outfit",
  "Space Grotesk",
  "Manrope",
  "Poppins",
  "Montserrat",
  "Lato",
  "Open Sans",
  "Playfair Display",
  "Merriweather",
  "Lora",
  "Source Serif 4",
  "Roboto Slab",
  "IBM Plex Serif",
  "Crimson Text",
  "Libre Baskerville",
];

interface ClientDetailProps {
  params: Promise<{ slug: string }>;
}

export default function ClientDetailPage({ params }: ClientDetailProps) {
  const [client, setClient] = useState<ClientRow | null>(null);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [blockColors, setBlockColors] = useState<string[]>([]);
  const [fontUploading, setFontUploading] = useState<"title" | "body" | null>(null);
  const titleFontInputRef = useRef<HTMLInputElement>(null);
  const bodyFontInputRef = useRef<HTMLInputElement>(null);
  const colorDebounce = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { slug } = await params;

      const { data: clientData } = await supabase
        .from("clients")
        .select("*")
        .eq("slug", slug)
        .returns<ClientRow[]>()
        .single();

      if (!clientData) {
        setLoading(false);
        return;
      }

      setClient(clientData);

      const [collectionsRes, assetsRes] = await Promise.all([
        supabase
          .from("collections")
          .select("*")
          .eq("client_id", clientData.id)
          .order("name")
          .returns<CollectionRow[]>(),
        supabase
          .from("assets")
          .select("*")
          .eq("client_id", clientData.id)
          .order("created_at", { ascending: false })
          .returns<AssetRow[]>(),
      ]);

      setCollections(collectionsRes.data || []);

      const mapped = await Promise.all(
        (assetsRes.data || []).map(async (a) => {
          const { data: urlData } = await supabase.storage
            .from("assets")
            .createSignedUrl(a.storage_path, 3600);

          return {
            id: a.id,
            name: a.name,
            filename: a.filename,
            mimeType: a.mime_type,
            size: a.size,
            thumbnailUrl: a.mime_type.startsWith("image/")
              ? urlData?.signedUrl
              : undefined,
          };
        })
      );

      setAssets(mapped);

      // Fetch block colors for the guidelines color picker
      const { data: allBlocks } = await supabase
        .from("blocks")
        .select("id, bg_color")
        .eq("client_id", clientData.id)
        .returns<{ id: string; bg_color: string | null }[]>();

      const colorSet = new Set<string>();
      for (const b of allBlocks || []) {
        if (b.bg_color) colorSet.add(b.bg_color.toLowerCase());
      }

      if (allBlocks && allBlocks.length > 0) {
        const { data: treatmentData } = await supabase
          .from("block_items")
          .select("content")
          .eq("item_type", "treatment")
          .in("block_id", allBlocks.map((b) => b.id))
          .returns<{ content: string | null }[]>();

        for (const t of treatmentData || []) {
          if (!t.content) continue;
          try {
            const parsed = JSON.parse(t.content);
            if (parsed.bg_color) colorSet.add(parsed.bg_color.toLowerCase());
            if (parsed.logo_color) colorSet.add(parsed.logo_color.toLowerCase());
          } catch { /* skip */ }
        }
      }

      setBlockColors(Array.from(colorSet));
      setLoading(false);
    }
    load();
  }, []);

  function updateClientColor(field: "primary_color" | "secondary_color", value: string) {
    let val = value.trim();
    if (val && !val.startsWith("#") && /^[0-9a-fA-F]{3,8}$/.test(val)) {
      val = "#" + val;
    }
    setClient((prev) => (prev ? { ...prev, [field]: val } : prev));

    const key = `color_${field}`;
    if (colorDebounce.current[key]) clearTimeout(colorDebounce.current[key]);
    colorDebounce.current[key] = setTimeout(() => {
      supabase
        .from("clients")
        .update({ [field]: val || null })
        .eq("id", client!.id)
        .then();
    }, 500);
  }

  function updateClientFont(
    fontField: "title_font" | "body_font",
    urlField: "title_font_url" | "body_font_url",
    fontName: string
  ) {
    setClient((prev) =>
      prev ? { ...prev, [fontField]: fontName, [urlField]: null } : prev
    );
    supabase
      .from("clients")
      .update({ [fontField]: fontName, [urlField]: null })
      .eq("id", client!.id)
      .then();
  }

  async function handleFontUpload(
    which: "title" | "body",
    file: File
  ) {
    if (!client) return;
    setFontUploading(which);

    const timestamp = Date.now();
    const sanitized = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const storagePath = `${client.slug}/fonts/${timestamp}-${sanitized}`;

    const { error } = await supabase.storage
      .from("assets")
      .upload(storagePath, file, { contentType: file.type, upsert: false });

    if (error) {
      console.error("Font upload error:", error);
      setFontUploading(null);
      return;
    }

    const fontName = file.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " ");
    const fontField = which === "title" ? "title_font" : "body_font";
    const urlField = which === "title" ? "title_font_url" : "body_font_url";

    setClient((prev) =>
      prev ? { ...prev, [fontField]: fontName, [urlField]: storagePath } : prev
    );
    await supabase
      .from("clients")
      .update({ [fontField]: fontName, [urlField]: storagePath })
      .eq("id", client.id);

    setFontUploading(null);
    if (which === "title" && titleFontInputRef.current) titleFontInputRef.current.value = "";
    if (which === "body" && bodyFontInputRef.current) bodyFontInputRef.current.value = "";
  }

  async function removeCustomFont(which: "title" | "body") {
    if (!client) return;
    const urlField = which === "title" ? "title_font_url" : "body_font_url";
    const fontField = which === "title" ? "title_font" : "body_font";
    const currentUrl = client[urlField];

    if (currentUrl) {
      await supabase.storage.from("assets").remove([currentUrl]);
    }

    setClient((prev) =>
      prev ? { ...prev, [fontField]: "Inter", [urlField]: null } : prev
    );
    await supabase
      .from("clients")
      .update({ [fontField]: "Inter", [urlField]: null })
      .eq("id", client.id);
  }

  if (loading) {
    return (
      <>
        <Header title="Brand" />
        <div className="p-6">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </>
    );
  }

  if (!client) {
    return (
      <>
        <Header title="Brand" />
        <div className="p-6">
          <p className="text-muted-foreground">Brand not found.</p>
          <Link href="/dashboard/clients">
            <Button variant="ghost" className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Brands
            </Button>
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <Header title={client.name} />
      <div className="p-6 space-y-6">
        {/* Client header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard/clients">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
            </Link>
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-lg font-bold"
              style={{ backgroundColor: client.primary_color || "#3B82F6" }}
            >
              {client.name[0]}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                {client.name}
              </h2>
              <p className="text-sm text-muted-foreground">
                {assets.length} assets &middot; {collections.length} collections
              </p>
            </div>
          </div>
          <div className="flex gap-1 items-center">
            <Link href={`/guidelines/${client.slug}`} target="_blank">
              <Button variant="ghost" size="sm">
                <ExternalLink className="h-4 w-4 mr-2" />
                Guidelines
              </Button>
            </Link>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1.5 px-2">
                  <Palette className="h-4 w-4 text-muted-foreground" />
                  <div
                    className="w-4 h-4 rounded-sm border border-border"
                    style={{ backgroundColor: client.primary_color || "#3B82F6" }}
                  />
                  <div
                    className="w-4 h-4 rounded-sm border border-border"
                    style={{ backgroundColor: client.secondary_color || "#1E293B" }}
                  />
                </Button>
              </SheetTrigger>
              <SheetContent className="w-80 sm:w-96 overflow-y-auto">
                <SheetHeader>
                  <SheetTitle>Guidelines Style</SheetTitle>
                </SheetHeader>
                <div className="space-y-6 px-4 pb-6">
                  {/* Colors */}
                  <div className="space-y-4">
                    <p className="text-sm font-medium">Colors</p>
                    {/* Primary color */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">
                        Primary Color
                      </Label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={client.primary_color || "#3B82F6"}
                          onChange={(e) =>
                            updateClientColor("primary_color", e.target.value)
                          }
                          className="w-8 h-8 cursor-pointer rounded border border-border shrink-0"
                        />
                        <Input
                          value={client.primary_color || ""}
                          onChange={(e) =>
                            updateClientColor("primary_color", e.target.value)
                          }
                          placeholder="#3B82F6"
                          className="font-mono text-xs h-8"
                        />
                      </div>
                      {blockColors.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {blockColors.map((color) => (
                            <button
                              key={`p-${color}`}
                              className="w-6 h-6 rounded border border-border hover:ring-2 hover:ring-primary/50 transition-all cursor-pointer shrink-0"
                              style={{ backgroundColor: color }}
                              title={color}
                              onClick={() =>
                                updateClientColor("primary_color", color)
                              }
                            />
                          ))}
                        </div>
                      )}
                    </div>
                    {/* Secondary color */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">
                        Secondary Color
                      </Label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={client.secondary_color || "#1E293B"}
                          onChange={(e) =>
                            updateClientColor("secondary_color", e.target.value)
                          }
                          className="w-8 h-8 cursor-pointer rounded border border-border shrink-0"
                        />
                        <Input
                          value={client.secondary_color || ""}
                          onChange={(e) =>
                            updateClientColor("secondary_color", e.target.value)
                          }
                          placeholder="#1E293B"
                          className="font-mono text-xs h-8"
                        />
                      </div>
                      {blockColors.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {blockColors.map((color) => (
                            <button
                              key={`s-${color}`}
                              className="w-6 h-6 rounded border border-border hover:ring-2 hover:ring-primary/50 transition-all cursor-pointer shrink-0"
                              style={{ backgroundColor: color }}
                              title={color}
                              onClick={() =>
                                updateClientColor("secondary_color", color)
                              }
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Fonts */}
                  <div className="space-y-4">
                    <p className="text-sm font-medium">Fonts</p>
                    {/* Google Fonts stylesheet for previews */}
                    {/* eslint-disable-next-line @next/next/no-page-custom-font */}
                    <link
                      rel="stylesheet"
                      href={`https://fonts.googleapis.com/css2?${PRESET_FONTS.map((f) => `family=${f.replace(/ /g, "+")}:wght@300;400;500;600;700`).join("&")}&display=swap`}
                    />
                    {/* Title font */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">
                        Title Font
                      </Label>
                      {client.title_font_url ? (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-foreground truncate flex-1">
                            Custom: {client.title_font}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 shrink-0"
                            onClick={() => removeCustomFont("title")}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <select
                          value={client.title_font || "Inter"}
                          onChange={(e) =>
                            updateClientFont("title_font", "title_font_url", e.target.value)
                          }
                          className="w-full h-9 px-3 py-1 rounded-md border border-input bg-transparent text-foreground text-sm shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] outline-none"
                        >
                          {PRESET_FONTS.map((font) => (
                            <option key={font} value={font}>
                              {font}
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="flex items-center gap-2">
                        <input
                          ref={titleFontInputRef}
                          type="file"
                          accept=".woff,.woff2,.ttf,.otf"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFontUpload("title", file);
                          }}
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs h-7"
                          disabled={fontUploading === "title"}
                          onClick={() => titleFontInputRef.current?.click()}
                        >
                          {fontUploading === "title" ? (
                            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                          ) : (
                            <Upload className="h-3 w-3 mr-1" />
                          )}
                          Upload Custom Font
                        </Button>
                      </div>
                      <p
                        className="text-lg truncate"
                        style={{ fontFamily: `"${client.title_font || "Inter"}", sans-serif` }}
                      >
                        The quick brown fox
                      </p>
                    </div>
                    {/* Body font */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">
                        Body Font
                      </Label>
                      {client.body_font_url ? (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-foreground truncate flex-1">
                            Custom: {client.body_font}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 shrink-0"
                            onClick={() => removeCustomFont("body")}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <select
                          value={client.body_font || "Inter"}
                          onChange={(e) =>
                            updateClientFont("body_font", "body_font_url", e.target.value)
                          }
                          className="w-full h-9 px-3 py-1 rounded-md border border-input bg-transparent text-foreground text-sm shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] outline-none"
                        >
                          {PRESET_FONTS.map((font) => (
                            <option key={font} value={font}>
                              {font}
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="flex items-center gap-2">
                        <input
                          ref={bodyFontInputRef}
                          type="file"
                          accept=".woff,.woff2,.ttf,.otf"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFontUpload("body", file);
                          }}
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs h-7"
                          disabled={fontUploading === "body"}
                          onClick={() => bodyFontInputRef.current?.click()}
                        >
                          {fontUploading === "body" ? (
                            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                          ) : (
                            <Upload className="h-3 w-3 mr-1" />
                          )}
                          Upload Custom Font
                        </Button>
                      </div>
                      <p
                        className="text-sm truncate"
                        style={{ fontFamily: `"${client.body_font || "Inter"}", sans-serif` }}
                      >
                        The quick brown fox jumps over the lazy dog
                      </p>
                    </div>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Collections */}
        {collections.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FolderOpen className="h-5 w-5" />
                Collections
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {collections.map((col) => (
                  <div
                    key={col.id}
                    className="p-3 bg-muted rounded-lg"
                  >
                    <p className="font-medium text-sm text-foreground">
                      {col.name}
                    </p>
                    {col.description && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {col.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Building Blocks */}
        <div>
          <h3 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
            <Blocks className="h-5 w-5" />
            Building Blocks
          </h3>
          <BlocksEditor clientId={client.id} clientSlug={client.slug} />
        </div>

        {/* Assets */}
        <div>
          <h3 className="text-base font-semibold text-foreground mb-4">
            Assets
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {assets.map((asset) => (
              <AssetCard
                key={asset.id}
                asset={asset}
                onView={() => console.log("View", asset.id)}
                onDownload={() => console.log("Download", asset.id)}
                onDelete={async () => {
                  await fetch(`/api/assets/${asset.id}`, {
                    method: "DELETE",
                  });
                  setAssets((prev) =>
                    prev.filter((a) => a.id !== asset.id)
                  );
                }}
              />
            ))}
            {assets.length === 0 && (
              <p className="text-sm text-muted-foreground col-span-full">
                No assets yet. Upload some to get started.
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
