"use client";

import React from "react";
import { Turnstile } from "@marsidev/react-turnstile";

interface TurnstileWidgetProps {
  onSuccess: (token: string) => void;
  onExpire?: () => void;
  onError?: () => void;
  theme?: "light" | "dark" | "auto";
}

export function TurnstileWidget({
  onSuccess,
  onExpire,
  onError,
  theme = "auto"
}: TurnstileWidgetProps) {
  // Turnstile site keys are bound to specific hostnames, so this must come
  // from env per-environment. Fall back to Cloudflare's official
  // always-passes TEST key for local dev only.
  const CLOUDFLARE_TEST_SITE_KEY = "1x00000000000000000000AA";
  const envSiteKey = process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY;

  if (!envSiteKey && process.env.NODE_ENV !== "production") {
    console.warn(
      "[TurnstileWidget] NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY is not set; " +
        "falling back to Cloudflare's always-passes TEST key. Set this env var " +
        "for staging/production so Turnstile actually validates."
    );
  }

  const siteKey = envSiteKey || CLOUDFLARE_TEST_SITE_KEY;

  const handleSuccess = (token: string) => {
    onSuccess(token);
  };

  const handleExpire = () => {
    onExpire?.();
  };

  const handleError = () => {
    onError?.();
  };

  return (
    <div className="flex justify-center my-3">
      <Turnstile
        siteKey={siteKey}
        options={{
          theme: theme,
          size: "normal",
        }}
        onSuccess={handleSuccess}
        onExpire={handleExpire}
        onError={handleError}
      />
    </div>
  );
}
