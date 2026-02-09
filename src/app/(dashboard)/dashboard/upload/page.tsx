"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout/header";
import { UploadZone } from "@/components/assets/upload-zone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ClientOption {
  id: string;
  name: string;
}

export default function UploadPage() {
  const [selectedClient, setSelectedClient] = useState("");
  const [clients, setClients] = useState<ClientOption[]>([]);

  useEffect(() => {
    async function fetchClients() {
      const res = await fetch("/api/clients");
      if (res.ok) {
        const data = await res.json();
        setClients(data.clients);
      }
    }
    fetchClients();
  }, []);

  return (
    <>
      <Header title="Upload Assets" />
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Upload New Assets</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Select Client
              </label>
              <select
                value={selectedClient}
                onChange={(e) => setSelectedClient(e.target.value)}
                className="w-full h-9 px-3 py-1 rounded-md border border-input bg-transparent text-foreground text-sm shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] outline-none"
              >
                <option value="">Choose a client...</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedClient && (
              <UploadZone
                clientId={selectedClient}
                onUploadComplete={() => {
                  console.log("Upload complete!");
                }}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
