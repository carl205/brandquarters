"use client";

import { useCallback, useState } from "react";
import { Upload, X, FileIcon, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { cn, formatFileSize } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface UploadFile {
  id: string;
  file: File;
  progress: number;
  status: "pending" | "uploading" | "complete" | "error";
  error?: string;
}

interface UploadZoneProps {
  clientId: string;
  collectionId?: string;
  onUploadComplete?: () => void;
}

export function UploadZone({ clientId, collectionId, onUploadComplete }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [files, setFiles] = useState<UploadFile[]>([]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFiles = Array.from(e.dataTransfer.files);
    addFiles(droppedFiles);
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      addFiles(selectedFiles);
    }
  }, []);

  const addFiles = (newFiles: File[]) => {
    const uploadFiles: UploadFile[] = newFiles.map((file) => ({
      id: Math.random().toString(36).slice(2),
      file,
      progress: 0,
      status: "pending",
    }));
    setFiles((prev) => [...prev, ...uploadFiles]);
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const uploadFiles = async () => {
    for (const uploadFile of files) {
      if (uploadFile.status !== "pending") continue;

      setFiles((prev) =>
        prev.map((f) =>
          f.id === uploadFile.id ? { ...f, status: "uploading" } : f
        )
      );

      try {
        const formData = new FormData();
        formData.append("file", uploadFile.file);
        formData.append("clientId", clientId);
        if (collectionId) {
          formData.append("collectionId", collectionId);
        }

        const response = await fetch("/api/assets/upload", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Upload failed");
        }

        setFiles((prev) =>
          prev.map((f) =>
            f.id === uploadFile.id ? { ...f, status: "complete", progress: 100 } : f
          )
        );
      } catch (error) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === uploadFile.id
              ? { ...f, status: "error", error: error instanceof Error ? error.message : "Upload failed" }
              : f
          )
        );
      }
    }

    onUploadComplete?.();
  };

  const pendingCount = files.filter((f) => f.status === "pending").length;
  const uploadingCount = files.filter((f) => f.status === "uploading").length;

  return (
    <div className="space-y-4">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "border-2 border-dashed rounded-xl p-8 text-center transition-colors",
          isDragging
            ? "border-primary bg-primary/5"
            : "border-border hover:border-muted-foreground"
        )}
      >
        <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-muted-foreground mb-2">
          Drag and drop files here, or{" "}
          <label className="text-primary hover:text-primary/80 cursor-pointer font-medium">
            browse
            <input
              type="file"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />
          </label>
        </p>
        <p className="text-sm text-muted-foreground">
          Supports images, videos, PDFs, and documents
        </p>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((uploadFile) => (
            <div
              key={uploadFile.id}
              className="flex items-center gap-3 p-3 bg-muted rounded-lg"
            >
              {uploadFile.file.type.startsWith("image/") ? (
                <img
                  src={URL.createObjectURL(uploadFile.file)}
                  alt={uploadFile.file.name}
                  className="h-10 w-10 rounded object-cover flex-shrink-0"
                />
              ) : uploadFile.file.type.startsWith("video/") ? (
                <video
                  src={URL.createObjectURL(uploadFile.file)}
                  className="h-10 w-10 rounded object-cover flex-shrink-0"
                  muted
                />
              ) : (
                <FileIcon className="h-8 w-8 text-muted-foreground flex-shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {uploadFile.file.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(uploadFile.file.size)}
                  {uploadFile.status === "error" && uploadFile.error && (
                    <span className="text-destructive ml-2">{uploadFile.error}</span>
                  )}
                </p>
              </div>
              {uploadFile.status === "uploading" && (
                <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
              )}
              {uploadFile.status === "complete" && (
                <CheckCircle className="h-5 w-5 text-green-500" />
              )}
              {uploadFile.status === "error" && (
                <AlertCircle className="h-5 w-5 text-red-500" />
              )}
              {uploadFile.status === "pending" && (
                <button
                  onClick={() => removeFile(uploadFile.id)}
                  className="p-1 hover:bg-accent rounded"
                >
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              )}
            </div>
          ))}

          {pendingCount > 0 && (
            <Button onClick={uploadFiles} className="w-full" disabled={uploadingCount > 0}>
              {uploadingCount > 0 ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>Upload {pendingCount} {pendingCount === 1 ? "file" : "files"}</>
              )}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
