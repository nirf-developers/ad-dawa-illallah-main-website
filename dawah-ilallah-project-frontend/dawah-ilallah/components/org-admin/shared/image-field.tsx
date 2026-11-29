"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadImage, type ImagePurpose } from "@/lib/api/uploads";
import { apiErrorMessage } from "./kit";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Cover-image picker: uploads through the presigned image flow
 * (`lib/api/uploads.ts`), shows a live preview, and still accepts a pasted URL.
 */
export function ImageField({
  value,
  onChange,
  purpose,
  label,
  aspect = "aspect-[16/9]",
}: {
  value: string;
  onChange: (url: string) => void;
  purpose: ImagePurpose;
  label: string;
  aspect?: string;
}) {
  const t = useTranslations("orgAdmin.image");
  const inputRef = useRef<HTMLInputElement>(null);
  const urlId = useId();
  const [uploading, setUploading] = useState(false);
  const [broken, setBroken] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error(t("not_image"));
    if (file.size > MAX_BYTES) return void toast.error(t("too_large"));
    setUploading(true);
    try {
      const url = await uploadImage(file, purpose);
      setBroken(false);
      onChange(url);
      toast.success(t("uploaded"));
    } catch (error) {
      toast.error(apiErrorMessage(error, t("upload_failed")));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div
        className={cn(
          "relative flex w-full items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/40",
          aspect
        )}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void pick(e.dataTransfer.files?.[0]);
        }}
      >
        {value && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element -- arbitrary remote hosts
          <img src={value} alt={t("preview_alt")} className="size-full object-cover" onError={() => setBroken(true)} />
        ) : (
          <div className="flex flex-col items-center gap-1.5 p-4 text-center text-muted-foreground">
            <ImageIcon className="size-7" aria-hidden />
            <p className="text-xs">{broken ? t("broken") : t("empty")}</p>
          </div>
        )}
        {uploading ? (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70" role="status">
            <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
            <span className="sr-only">{t("uploading")}</span>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => void pick(e.target.files?.[0])}
        />
        <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => inputRef.current?.click()}>
          <Upload aria-hidden />
          {value ? t("replace") : t("upload")}
        </Button>
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={uploading}
            onClick={() => {
              setBroken(false);
              onChange("");
            }}
          >
            <Trash2 aria-hidden />
            {t("remove")}
          </Button>
        ) : null}
      </div>
      <div className="space-y-1">
        <Label htmlFor={urlId} className="text-xs font-normal text-muted-foreground">
          {t("or_paste")}
        </Label>
        <Input
          id={urlId}
          type="url"
          inputMode="url"
          placeholder="https://"
          value={value}
          onChange={(e) => {
            setBroken(false);
            onChange(e.target.value);
          }}
        />
      </div>
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
    </div>
  );
}
