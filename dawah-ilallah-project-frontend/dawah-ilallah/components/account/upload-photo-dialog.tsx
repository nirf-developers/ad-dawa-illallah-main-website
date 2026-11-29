"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/components/org-admin/shared/kit";
import { useTranslations } from "next-intl";
import { Loader2, Upload, User as UserIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { uploadProfilePhoto } from "@/lib/api/uploads";
import { safeImageSrc } from "@/lib/utils";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

interface UploadPhotoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPhotoUrl?: string | null;
  onUploaded: (url: string) => void;
}

export function UploadPhotoDialog({
  open,
  onOpenChange,
  currentPhotoUrl,
  onUploaded,
}: UploadPhotoDialogProps) {
  const t = useTranslations("orgAdmin.account");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setFile(null);
    setPreviewUrl(null);
    setError(null);
    setIsUploading(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    setError(null);
    if (!selected) return;

    if (!selected.type.startsWith("image/")) {
      setError(t("error_not_image"));
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
      setError(t("error_too_large"));
      return;
    }

    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setError(null);
    try {
      const photoUrl = await uploadProfilePhoto(file);
      onUploaded(photoUrl);
      toast.success(t("toast_photo"));
      handleOpenChange(false);
    } catch (e) {
      setError(apiErrorMessage(e, t("error_upload")));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("photo_title")}</DialogTitle>
          <DialogDescription>
            {t("photo_description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          <Avatar className="h-24 w-24">
            {previewUrl || currentPhotoUrl ? (
              <AvatarImage src={previewUrl || safeImageSrc(currentPhotoUrl)} alt={t("preview_alt")} />
            ) : null}
            <AvatarFallback>
              <UserIcon className="h-10 w-10 text-muted-foreground" />
            </AvatarFallback>
          </Avatar>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            {t("choose_image")}
          </Button>

          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <p className="text-xs text-muted-foreground">{t("photo_hint")}</p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button onClick={handleUpload} disabled={!file || isUploading} className="gap-2">
            {isUploading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
