"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { Link as NextLink } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import axios from "axios";

import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api-client";
import { User, useAuthStore } from "@/store/auth-store";
import { TurnstileWidget } from "@/components/ui/turnstile-widget";
import { rememberLoginPortal, type LoginPortal } from "@/lib/auth-portal";
import { API_BASE_URL } from "@/lib/config";

type LoginSuccessResponse = {
  access?: string;
  refresh?: string;
  user?: User;
};

export function LoginForm({ portal }: { portal: LoginPortal }) {
  const t = useTranslations("login_page");
  const locale = useLocale();
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [nirfEnabled, setNirfEnabled] = useState(false);

  useEffect(() => {
    if (portal !== "staff") return;
    let active = true;
    apiClient.get<{ enabled: boolean }>("/accounts/auth/nirf/status/")
      .then((response) => { if (active) setNirfEnabled(response.data.enabled); })
      .catch(() => { if (active) setNirfEnabled(false); });

    const url = new URL(window.location.href);
    const outcome = url.searchParams.get("nirf");
    if (outcome) queueMicrotask(() => {
      if (!active) return;
      // The query contains no token or identity. Retain it until the profile
      // request completes so React's development-mode effect retry can resume.
      const clearOutcome = () => {
        url.searchParams.delete("nirf");
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      };
      if (outcome === "success") {
        setIsSubmitting(true);
        apiClient.get<User>("/accounts/users/me/")
          .then(({ data }) => {
            if (!active) return;
            const store = useAuthStore.getState();
            clearOutcome();
            store.setUser(data);
            store.setAuthenticated(true);
            store.setHasCheckedAuth(true);
            rememberLoginPortal("staff");
            router.replace("/dashboard");
          })
          .catch(() => { if (active) { clearOutcome(); setError(t("nirf_failed")); } })
          .finally(() => { if (active) setIsSubmitting(false); });
      } else {
        clearOutcome();
        setError(t(outcome === "unavailable" ? "nirf_unavailable" : "nirf_failed"));
      }
    });
    return () => { active = false; };
  }, [locale, portal, router, t]);

  function getErrorMessage(err: unknown) {
    if (axios.isAxiosError<{ detail?: unknown; message?: unknown }>(err)) {
      if (err.response?.status === 401) return t("error_invalid");
      const detail = err.response?.data?.detail || err.response?.data?.message;
      if (typeof detail === "string") return detail;
    }
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    try {
      return JSON.stringify(err);
    } catch {
      return t("error_general");
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setError(t("error_required"));
      return;
    }

    if (!turnstileToken) {
      setError("Please complete the security check.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiClient.post<LoginSuccessResponse>(
        portal === "staff" ? "/accounts/auth/login/mihwar7k2m/" : "/accounts/auth/login/",
        {
          username: trimmedUsername,
          password,
          cf_turnstile_response: turnstileToken,
        }
      );

      const data = res.data;

      if (data?.user) {
        const store = useAuthStore.getState();
        // The login payload has no RBAC codes; load the full profile
        // (role_codes / permission_codes) so the dashboard gates correctly.
        const me = await apiClient.get<User>("/accounts/users/me/");
        store.setUser(me.data);
        store.setAuthenticated(true);
        store.setHasCheckedAuth(true);
        rememberLoginPortal(portal);
        // Note: the `dawah_auth` UX-hint cookie is now set by the backend
        // itself (on login and refresh) with the correct domain/secure/
        // samesite attributes, so we don't need to write it here.
      }

      router.push("/dashboard");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-4 pt-28 pb-16">
        <Card className="w-full max-w-md border-border rounded-2xl shadow-[0_24px_60px_-36px_hsl(104_100%_19%/0.45)]">
          <CardHeader className="space-y-1.5 text-center">
            <CardTitle className="font-display text-3xl font-normal text-tertiary dark:text-primary">
              {t(portal === "staff" ? "staff_title" : "title")}
            </CardTitle>
            <CardDescription>{t(portal === "staff" ? "staff_desc" : "desc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">{t('username')}</Label>
                <Input
                  id="username"
                  name="username"
                  autoComplete="username"
                  placeholder={t('user_placeholder')}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">{t('password')}</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder={t('pass_placeholder')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>

              {/* Turnstile verification widget */}
              <div className="py-2">
                <TurnstileWidget
                  onSuccess={(token) => {
                    setTurnstileToken(token);
                    setError(null);
                  }}
                  onExpire={() => setTurnstileToken(null)}
                  onError={() => {
                    setTurnstileToken(null);
                    setError("Security check failed to load. Please try again.");
                  }}
                />
              </div>

              {error ? (
                <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive font-medium">
                  {error}
                </p>
              ) : null}

              <Button
                type="submit"
                className="w-full rounded-full font-semibold transition-all duration-200 hover:shadow-md active:scale-[0.98]"
                disabled={isSubmitting || !turnstileToken}
              >
                {isSubmitting ? t('logging_in') : t('login_btn')}
              </Button>

              {portal === "academic" && (
                <p className="text-center text-sm text-muted-foreground pt-2">
                  {t('no_account')}{" "}
                  <NextLink
                    href="/create-account"
                    className="font-medium text-tertiary dark:text-primary underline underline-offset-4 transition-colors duration-200 hover:text-primary"
                  >
                    {t('create_account')}
                  </NextLink>
                </p>
              )}
            </form>
            {portal === "staff" && nirfEnabled && (
              <div className="mt-5 border-t pt-5">
                <Button asChild variant="outline" className="w-full rounded-full" disabled={isSubmitting}>
                  <a href={`${API_BASE_URL}/accounts/auth/nirf/start/?locale=${encodeURIComponent(locale)}`}>
                    {t("nirf_sign_in")}
                  </a>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
