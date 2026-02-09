export interface AssetMetadata {
  width?: number;
  height?: number;
  duration?: number;
  format?: string;
}

export interface UploadedFile {
  name: string;
  size: number;
  type: string;
  file: File;
}

export type AssetType = "image" | "video" | "document" | "audio" | "other";

export function getAssetType(mimeType: string): AssetType {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  if (
    mimeType.includes("pdf") ||
    mimeType.includes("document") ||
    mimeType.includes("spreadsheet") ||
    mimeType.includes("presentation")
  ) {
    return "document";
  }
  return "other";
}
