"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, FolderOpen, ExternalLink } from "lucide-react";

interface ClientItem {
  id: string;
  name: string;
  slug: string;
  primaryColor: string;
  assetCount: number;
}

export default function ClientsPage() {
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [showNewClientModal, setShowNewClientModal] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [creating, setCreating] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchClients();
  }, []);

  async function fetchClients() {
    const res = await fetch("/api/clients");
    if (res.ok) {
      const data = await res.json();
      setClients(data.clients);
    }
  }

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    if (!newClientName.trim()) return;
    setCreating(true);

    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newClientName }),
    });

    if (res.ok) {
      setNewClientName("");
      setShowNewClientModal(false);
      fetchClients();
      router.refresh();
    }
    setCreating(false);
  }

  return (
    <>
      <Header title="Clients" />
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              All Clients
            </h2>
            <p className="text-sm text-muted-foreground">
              Manage your client workspaces and brand portals
            </p>
          </div>
          <Button onClick={() => setShowNewClientModal(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Client
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {clients.map((client) => (
            <Card key={client.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center text-white text-xl font-bold flex-shrink-0"
                    style={{ backgroundColor: client.primaryColor || "#3B82F6" }}
                  >
                    {client.name[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-foreground truncate">
                      {client.name}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      <FolderOpen className="h-4 w-4 inline mr-1" />
                      {client.assetCount} assets
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-border flex gap-2">
                  <Link
                    href={`/dashboard/clients/${client.slug}`}
                    className="flex-1"
                  >
                    <Button variant="secondary" className="w-full" size="sm">
                      Manage
                    </Button>
                  </Link>
                  <Link
                    href={`/portal/${client.slug}`}
                    target="_blank"
                    className="flex-1"
                  >
                    <Button variant="ghost" className="w-full" size="sm">
                      <ExternalLink className="h-4 w-4 mr-1" />
                      Portal
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
          {clients.length === 0 && (
            <p className="text-sm text-muted-foreground col-span-full">
              No clients yet. Create one to get started.
            </p>
          )}
        </div>

        {showNewClientModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <Card className="w-full max-w-md mx-4">
              <CardContent className="p-6">
                <h2 className="text-lg font-semibold mb-4">Create New Client</h2>
                <form onSubmit={handleCreateClient} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="client-name">Client Name</Label>
                    <Input
                      id="client-name"
                      placeholder="Acme Corp"
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex gap-2 mt-6">
                    <Button
                      type="button"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => setShowNewClientModal(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" className="flex-1" disabled={creating}>
                      {creating ? "Creating..." : "Create Client"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
