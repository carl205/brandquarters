"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { AssetCard } from "@/components/assets/asset-card";
import { Button } from "@/components/ui/button";
import { Grid, List, Filter, SortAsc, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type AssetRow = Database["public"]["Tables"]["assets"]["Row"];

interface AssetItem {
  id: string;
  name: string;
  filename: string;
  mimeType: string;
  size: number;
  thumbnailUrl?: string;
}

export default function AssetsPage() {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const supabase = createClient();

  useEffect(() => {
    async function fetchAssets() {
      const { data } = await supabase
        .from("assets")
        .select("*")
        .order("created_at", { ascending: false })
        .returns<AssetRow[]>();

      if (data) {
        const mapped = await Promise.all(
          data.map(async (a) => {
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
      }
    }
    fetchAssets();
  }, []);

  return (
    <>
      <Header title="Assets" />
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              All Assets
            </h2>
            <p className="text-sm text-muted-foreground">
              {assets.length} assets across all clients
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/upload">
              <Button size="sm">
                <Upload className="h-4 w-4 mr-2" />
                Upload
              </Button>
            </Link>
            <Button variant="ghost" size="sm">
              <Filter className="h-4 w-4 mr-2" />
              Filter
            </Button>
            <Button variant="ghost" size="sm">
              <SortAsc className="h-4 w-4 mr-2" />
              Sort
            </Button>
            <div className="flex border border-border rounded-lg overflow-hidden">
              <button
                onClick={() => setViewMode("grid")}
                className={cn(
                  "p-2 transition-colors",
                  viewMode === "grid" ? "bg-accent" : "hover:bg-accent/50"
                )}
              >
                <Grid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={cn(
                  "p-2 transition-colors",
                  viewMode === "list" ? "bg-accent" : "hover:bg-accent/50"
                )}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {assets.map((asset) => (
            <AssetCard
              key={asset.id}
              asset={asset}
              onView={() => console.log("View", asset.id)}
              onDownload={() => console.log("Download", asset.id)}
              onDelete={async () => {
                await fetch(`/api/assets/${asset.id}`, { method: "DELETE" });
                setAssets((prev) => prev.filter((a) => a.id !== asset.id));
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
    </>
  );
}
