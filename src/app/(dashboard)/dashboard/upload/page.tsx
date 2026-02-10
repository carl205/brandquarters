"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout/header";
import { UploadZone } from "@/components/assets/upload-zone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function UploadPage() {
  const [clientId, setClientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchClient() {
      const res = await fetch("/api/clients");
      if (res.ok) {
        const data = await res.json();
        if (data.clients?.length > 0) {
          setClientId(data.clients[0].id);
        }
      }
      setLoading(false);
    }
    fetchClient();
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
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : clientId ? (
              <UploadZone
                clientId={clientId}
                onUploadComplete={() => {
                  console.log("Upload complete!");
                }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                No brand found. Create a brand guideline first.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
