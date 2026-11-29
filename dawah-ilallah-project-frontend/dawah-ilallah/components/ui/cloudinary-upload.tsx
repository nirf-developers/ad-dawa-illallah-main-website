"use client";

import React, { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Upload, Loader2, Image as ImageIcon, X } from "lucide-react";
import { toast } from "sonner";
import { uploadImage, ImagePurpose } from "@/lib/api/uploads";

interface CloudinaryUploadProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  purpose: ImagePurpose;
}

export function CloudinaryUpload({
  value,
  onChange,
  label = "Cover Photo",
  purpose,
}: CloudinaryUploadProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be smaller than 5MB.");
      return;
    }

    setUploading(true);
    try {
      const url = await uploadImage(file, purpose);
      onChange(url);
      toast.success("Image uploaded successfully.");
    } catch (error: any) {
      console.error("Image upload error:", error);
      toast.error(
        error?.response?.data?.detail || "Failed to upload image. You can paste a URL manually instead."
      );
    } finally {
      setUploading(false);
      // reset input so the same file can be re-selected
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeImage = () => {
    onChange("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-semibold text-foreground">{label}</label>

      <div className="flex flex-col gap-3">
        {/* Preview + upload button */}
        <div className="flex items-center gap-4">
          <div className="relative h-24 w-40 rounded-lg overflow-hidden border border-border bg-muted flex items-center justify-center group shrink-0">
            {value ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={value}
                  alt="Preview"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
                <button
                  type="button"
                  onClick={removeImage}
                  className="absolute top-1 right-1 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10"
                >
                  <X className="h-3 w-3" />
                </button>
              </>
            ) : (
              <ImageIcon className="h-8 w-8 text-muted-foreground/30" />
            )}
          </div>

          <div className="flex flex-col gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="border-border text-foreground hover:bg-muted disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Image
                </>
              )}
            </Button>
            <p className="text-xs text-muted-foreground">PNG, JPG, GIF · max 5 MB</p>
          </div>
        </div>

        {/* URL fallback */}
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Or paste an image URL here"
          className="bg-background border-border text-sm"
        />
      </div>
    </div>
  );
}
