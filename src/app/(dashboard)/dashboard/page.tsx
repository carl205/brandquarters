import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FolderOpen, Users, Upload, HardDrive } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatFileSize } from "@/lib/utils";
import type { Database } from "@/types/database";

type AssetRow = Database["public"]["Tables"]["assets"]["Row"];
type ClientRow = Database["public"]["Tables"]["clients"]["Row"];

export default async function DashboardPage() {
  const supabase = await createClient();

  const [
    { count: assetCount },
    { count: clientCount },
    { data: recentAssets },
    { data: topClients },
  ] = await Promise.all([
    supabase.from("assets").select("*", { count: "exact", head: true }),
    supabase.from("clients").select("*", { count: "exact", head: true }),
    supabase
      .from("assets")
      .select("*, clients(name)")
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<(AssetRow & { clients: { name: string } })[]>(),
    supabase
      .from("clients")
      .select("*, assets(count)")
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<(ClientRow & { assets: { count: number }[] })[]>(),
  ]);

  const stats = [
    { name: "Total Assets", value: String(assetCount || 0), icon: FolderOpen },
    { name: "Brand Guidelines", value: String(clientCount || 0), icon: Users },
    { name: "Uploads", value: String(recentAssets?.length || 0), icon: Upload },
    { name: "Storage", value: "—", icon: HardDrive },
  ];

  const colors = ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6"];

  return (
    <>
      <Header title="Dashboard" />
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat) => (
            <Card key={stat.name}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      {stat.name}
                    </p>
                    <p className="text-2xl font-bold text-foreground mt-1">
                      {stat.value}
                    </p>
                  </div>
                  <div className="p-3 bg-primary/10 rounded-lg">
                    <stat.icon className="h-6 w-6 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Recent Uploads</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentAssets && recentAssets.length > 0 ? (
                  recentAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="flex items-center gap-4 p-3 bg-muted rounded-lg"
                    >
                      <div className="w-12 h-12 bg-muted-foreground/20 rounded-lg" />
                      <div className="flex-1">
                        <p className="font-medium text-foreground">
                          {asset.name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {asset.clients?.name || "—"} • {formatFileSize(asset.size)}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No uploads yet</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Brand Guidelines</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {topClients && topClients.length > 0 ? (
                  topClients.map((client, index) => (
                    <div key={client.id} className="flex items-center gap-4">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold"
                        style={{ backgroundColor: client.primary_color || colors[index % colors.length] }}
                      >
                        {client.name[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground truncate">
                          {client.name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {client.assets?.[0]?.count || 0} assets
                        </p>
                      </div>
                      <Link href={`/dashboard/clients/${client.slug}`}>
                        <Button variant="secondary" size="sm">
                          Manage
                        </Button>
                      </Link>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No brand guidelines yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
