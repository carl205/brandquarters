"use client";

import { useState } from "react";
import Image from "next/image";
import { Download, MoreVertical, Eye, Trash2, FileIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn, formatFileSize } from "@/lib/utils";
import { getAssetType } from "@/types";

interface AssetCardProps {
  asset: {
    id: string;
    name: string;
    filename: string;
    mimeType: string;
    size: number;
    thumbnailUrl?: string;
  };
  onView?: () => void;
  onDownload?: () => void;
  onDelete?: () => void;
}

export function AssetCard({ asset, onView, onDownload, onDelete }: AssetCardProps) {
  const [showMenu, setShowMenu] = useState(false);
  const assetType = getAssetType(asset.mimeType);
  const isImage = assetType === "image";

  return (
    <Card className="group overflow-hidden hover:shadow-md transition-shadow">
      <div className="aspect-square relative bg-muted">
        {isImage && asset.thumbnailUrl ? (
          <Image
            src={asset.thumbnailUrl}
            alt={asset.name}
            fill
            className="object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <FileIcon className="h-16 w-16 text-muted-foreground" />
          </div>
        )}

        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          <button
            onClick={onView}
            className="p-2 bg-white rounded-lg hover:bg-zinc-100 transition-colors"
          >
            <Eye className="h-5 w-5 text-zinc-900" />
          </button>
          <button
            onClick={onDownload}
            className="p-2 bg-white rounded-lg hover:bg-zinc-100 transition-colors"
          >
            <Download className="h-5 w-5 text-zinc-900" />
          </button>
        </div>

        <div className="absolute top-2 right-2">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-1 bg-white/90 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <MoreVertical className="h-4 w-4 text-muted-foreground" />
          </button>

          {showMenu && (
            <div className="absolute top-8 right-0 bg-popover rounded-lg shadow-lg border border-border py-1 min-w-[120px]">
              <button
                onClick={() => {
                  onDelete?.();
                  setShowMenu(false);
                }}
                className="w-full px-3 py-2 text-left text-sm text-destructive hover:bg-destructive/10 flex items-center gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="p-3">
        <p className="font-medium text-sm text-foreground truncate">
          {asset.name}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {formatFileSize(asset.size)}
        </p>
      </div>
    </Card>
  );
}
