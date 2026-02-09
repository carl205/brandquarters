import Link from "next/link";
import { Download, FolderOpen, Grid, Search } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatFileSize } from "@/lib/utils";
import type { Database } from "@/types/database";

type ClientRow = Database["public"]["Tables"]["clients"]["Row"];
type CollectionRow = Database["public"]["Tables"]["collections"]["Row"];
type AssetRow = Database["public"]["Tables"]["assets"]["Row"];

interface PortalPageProps {
  params: Promise<{ clientSlug: string }>;
}

export default async function ClientPortalPage({ params }: PortalPageProps) {
  const { clientSlug } = await params;
  const supabase = createAdminClient();

  // Fetch client by slug
  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("slug", clientSlug)
    .single<ClientRow>();

  if (!client) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">Portal Not Found</h1>
          <p className="text-muted-foreground mt-2">
            This brand portal does not exist or has been removed.
          </p>
        </div>
      </div>
    );
  }

  const primaryColor = client.primary_color || "#3B82F6";

  // Fetch collections and recent assets in parallel
  const [collectionsResult, assetsResult] = await Promise.all([
    supabase
      .from("collections")
      .select("*, assets(count)")
      .eq("client_id", client.id)
      .order("name")
      .returns<(CollectionRow & { assets: { count: number }[] })[]>(),
    supabase
      .from("assets")
      .select("*")
      .eq("client_id", client.id)
      .order("created_at", { ascending: false })
      .limit(8)
      .returns<AssetRow[]>(),
  ]);

  const collections = (collectionsResult.data || []).map((c) => ({
    id: c.id,
    name: c.name,
    assetCount: c.assets?.[0]?.count || 0,
  }));

  // Generate signed URLs for recent assets
  const recentAssets = await Promise.all(
    (assetsResult.data || []).map(async (a) => {
      const { data: urlData } = await supabase.storage
        .from("assets")
        .createSignedUrl(a.storage_path, 3600);

      return {
        id: a.id,
        name: a.name,
        filename: a.filename,
        size: a.size,
        mimeType: a.mime_type,
        url: urlData?.signedUrl || null,
      };
    })
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header
        className="h-16 px-6 flex items-center justify-between border-b"
        style={{ backgroundColor: primaryColor }}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center text-white font-bold">
            {client.name[0]}
          </div>
          <h1 className="text-xl font-semibold text-white">{client.name}</h1>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/60" />
          <input
            type="search"
            placeholder="Search assets..."
            className="pl-10 pr-4 py-2 bg-white/20 border border-white/20 rounded-lg text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/30 w-64"
          />
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-6">
        {/* Welcome Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-foreground">
            Welcome to your Brand Portal
          </h2>
          <p className="text-muted-foreground mt-1">
            Access and download all your brand assets in one place.
          </p>
        </div>

        {/* Collections */}
        {collections.length > 0 && (
          <section className="mb-8">
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <FolderOpen className="h-5 w-5" />
              Collections
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {collections.map((collection) => (
                <Link
                  key={collection.id}
                  href={`/portal/${clientSlug}/collection/${collection.id}`}
                  className="bg-card rounded-xl border border-border p-4 hover:shadow-md transition-shadow"
                >
                  <div
                    className="w-12 h-12 rounded-lg flex items-center justify-center mb-3"
                    style={{ backgroundColor: `${primaryColor}20` }}
                  >
                    <FolderOpen
                      className="h-6 w-6"
                      style={{ color: primaryColor }}
                    />
                  </div>
                  <h4 className="font-medium text-foreground">
                    {collection.name}
                  </h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    {collection.assetCount} assets
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Recent Assets */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Grid className="h-5 w-5" />
              Recent Assets
            </h3>
            <Link
              href={`/portal/${clientSlug}/assets`}
              className="text-sm font-medium hover:underline"
              style={{ color: primaryColor }}
            >
              View all
            </Link>
          </div>
          {recentAssets.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {recentAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="bg-card rounded-xl border border-border overflow-hidden group"
                >
                  <div className="aspect-square bg-muted flex items-center justify-center relative">
                    {asset.mimeType.startsWith("image/") && asset.url ? (
                      <img
                        src={asset.url}
                        alt={asset.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-4xl text-muted-foreground">
                        {asset.mimeType.includes("svg") && "📐"}
                        {asset.mimeType.includes("pdf") && "📄"}
                        {asset.mimeType.includes("zip") && "📦"}
                        {asset.mimeType.startsWith("video/") && "🎬"}
                        {!asset.mimeType.includes("svg") &&
                          !asset.mimeType.includes("pdf") &&
                          !asset.mimeType.includes("zip") &&
                          !asset.mimeType.startsWith("video/") &&
                          "📁"}
                      </span>
                    )}
                    {asset.url && (
                      <a
                        href={asset.url}
                        download={asset.filename}
                        className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                      >
                        <span
                          className="px-4 py-2 rounded-lg text-white text-sm font-medium flex items-center gap-2"
                          style={{ backgroundColor: primaryColor }}
                        >
                          <Download className="h-4 w-4" />
                          Download
                        </span>
                      </a>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="font-medium text-sm text-foreground truncate">
                      {asset.name}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatFileSize(asset.size)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No assets uploaded yet.
            </p>
          )}
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-12 py-6 border-t border-border">
        <p className="text-center text-sm text-muted-foreground">
          Powered by{" "}
          <span className="font-semibold text-foreground">
            BrandQuarters
          </span>
        </p>
      </footer>
    </div>
  );
}
