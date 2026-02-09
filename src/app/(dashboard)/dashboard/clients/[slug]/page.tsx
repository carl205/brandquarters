"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AssetCard } from "@/components/assets/asset-card";
import {
  FolderOpen,
  Upload,
  ExternalLink,
  ArrowLeft,
  Blocks,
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

interface ClientDetailProps {
  params: Promise<{ slug: string }>;
}

export default function ClientDetailPage({ params }: ClientDetailProps) {
  const [client, setClient] = useState<ClientRow | null>(null);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [loading, setLoading] = useState(true);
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
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return (
      <>
        <Header title="Client" />
        <div className="p-6">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </>
    );
  }

  if (!client) {
    return (
      <>
        <Header title="Client" />
        <div className="p-6">
          <p className="text-muted-foreground">Client not found.</p>
          <Link href="/dashboard/clients">
            <Button variant="ghost" className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Clients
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
          <div className="flex gap-2">
            <Link href={`/dashboard/upload?client=${client.id}`}>
              <Button size="sm">
                <Upload className="h-4 w-4 mr-2" />
                Upload
              </Button>
            </Link>
            <Link href={`/portal/${client.slug}`} target="_blank">
              <Button variant="ghost" size="sm">
                <ExternalLink className="h-4 w-4 mr-2" />
                Portal
              </Button>
            </Link>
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
