"use client";

import * as React from "react";
import { useState, useMemo } from "react";
import { Link as NextLink } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import axios from "axios";

import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { TurnstileWidget } from "@/components/ui/turnstile-widget";

export default function CreateAccountPage() {
  const t = useTranslations("create_account_page");
  const router = useRouter();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  const createAccountSchema = useMemo(() => z
    .object({
      username: z.string().trim().min(1, t("errors.username_req")).max(100, t("errors.username_max")),
      full_name: z.string().trim().min(1, t("errors.fullname_req")).max(150, t("errors.fullname_max")),
      email: z.string().trim().min(1, t("errors.email_req")).email(t("errors.email_invalid")).max(150, t("errors.email_max")),
      phone: z.string().trim().min(1, t("errors.phone_req")).max(25, t("errors.phone_max")),
      gender: z.string().trim().min(1, t("errors.gender_req")).max(10, t("errors.gender_max")),
      date_of_birth: z
        .string()
        .trim()
        .min(1, t("errors.dob_req"))
        .regex(/^\d{4}-\d{2}-\d{2}$/, t("errors.dob_format")),
      address: z.string().trim().min(1, t("errors.address_req")),
      profile_photo: z.string().trim().min(1, t("errors.photo_req")).max(255, t("errors.photo_max")),
      emergency_contact_name: z
        .string()
        .trim()
        .min(1, t("errors.emergency_name_req"))
        .max(150, t("errors.emergency_name_max")),
      emergency_contact_phone: z
        .string()
        .trim()
        .min(1, t("errors.emergency_phone_req"))
        .max(25, t("errors.emergency_phone_max")),
      password: z.string().min(6, t("errors.pass_min")).max(128, t("errors.pass_max")),
      confirmPassword: z.string().min(1, t("errors.confirm_req")),
    })
    .refine((v) => v.password === v.confirmPassword, {
      message: t("errors.mismatch"),
      path: ["confirmPassword"],
    }), [t]);

  type CreateAccountFormValues = z.infer<typeof createAccountSchema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateAccountFormValues>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: {
      username: "",
      full_name: "",
      email: "",
      phone: "",
      gender: "",
      date_of_birth: "",
      address: "",
      profile_photo: "",
      emergency_contact_name: "",
      emergency_contact_phone: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: CreateAccountFormValues) {
    setSubmitError(null);
    
    if (!turnstileToken) {
      setSubmitError("Please complete the security check.");
      return;
    }

    setIsSubmitting(true);

    try {
      await apiClient.post("/accounts/users/", {
        username: values.username.trim(),
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        gender: values.gender.trim(),
        date_of_birth: values.date_of_birth.trim(),
        address: values.address.trim(),
        profile_photo: values.profile_photo.trim(),
        emergency_contact_name: values.emergency_contact_name.trim(),
        emergency_contact_phone: values.emergency_contact_phone.trim(),
        is_active: true, // Force active to true for public registrations
        password: values.password,
        cf_turnstile_response: turnstileToken,
      });

      router.push("/login");
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as unknown;

        if (data && typeof data === "object") {
          const maybeDetail = (data as any).detail;
          if (typeof maybeDetail === "string") {
            setSubmitError(maybeDetail);
            return;
          }

          const fieldMap: Record<string, keyof CreateAccountFormValues> = {
            username: "username",
            full_name: "full_name",
            email: "email",
            phone: "phone",
            gender: "gender",
            date_of_birth: "date_of_birth",
            address: "address",
            profile_photo: "profile_photo",
            emergency_contact_name: "emergency_contact_name",
            emergency_contact_phone: "emergency_contact_phone",
            password: "password",
          };

          let assignedAnyField = false;
          for (const [key, formKey] of Object.entries(fieldMap)) {
            const msg = (data as any)[key];
            if (typeof msg === "string") {
              setError(formKey, { type: "server", message: msg });
              assignedAnyField = true;
            } else if (Array.isArray(msg) && typeof msg[0] === "string") {
              setError(formKey, { type: "server", message: msg[0] });
              assignedAnyField = true;
            }
          }

          if (assignedAnyField) return;
        }

        setSubmitError(err.response?.statusText || t("errors.submit_fail"));
        return;
      }

      setSubmitError(t("errors.submit_fail"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-4 pt-28 pb-16">
        <Card className="w-full max-w-xl border-border rounded-2xl shadow-[0_24px_60px_-36px_hsl(104_100%_19%/0.45)]">
          <CardHeader className="space-y-1.5 text-center">
            <CardTitle className="font-display text-3xl font-normal text-tertiary dark:text-primary">
              {t('title')}
            </CardTitle>
            <CardDescription>{t('desc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">{t('username')}</Label>
                <Input id="username" autoComplete="username" disabled={isSubmitting} {...register("username")} />
                {errors.username?.message ? (
                  <p className="text-sm text-destructive">{errors.username.message}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="full_name">{t('full_name')}</Label>
                <Input id="full_name" autoComplete="name" disabled={isSubmitting} {...register("full_name")} />
                {errors.full_name?.message ? (
                  <p className="text-sm text-destructive">{errors.full_name.message}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="email">{t('email')}</Label>
                  <Input id="email" type="email" autoComplete="email" disabled={isSubmitting} {...register("email")} />
                  {errors.email?.message ? <p className="text-sm text-destructive">{errors.email.message}</p> : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">{t('phone')}</Label>
                  <Input id="phone" autoComplete="tel" disabled={isSubmitting} {...register("phone")} />
                  {errors.phone?.message ? <p className="text-sm text-destructive">{errors.phone.message}</p> : null}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="gender">{t('gender')}</Label>
                  <Input
                    id="gender"
                    placeholder={t('gender_placeholder')}
                    disabled={isSubmitting}
                    {...register("gender")}
                  />
                  {errors.gender?.message ? <p className="text-sm text-destructive">{errors.gender.message}</p> : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="date_of_birth">{t('dob')}</Label>
                  <Input
                    id="date_of_birth"
                    type="date"
                    disabled={isSubmitting}
                    {...register("date_of_birth")}
                  />
                  {errors.date_of_birth?.message ? (
                    <p className="text-sm text-destructive">{errors.date_of_birth.message}</p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">{t('address')}</Label>
                <Input id="address" disabled={isSubmitting} {...register("address")} />
                {errors.address?.message ? <p className="text-sm text-destructive">{errors.address.message}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile_photo">{t('profile_photo')}</Label>
                <Input
                  id="profile_photo"
                  placeholder={t('profile_photo_placeholder')}
                  disabled={isSubmitting}
                  {...register("profile_photo")}
                />
                {errors.profile_photo?.message ? (
                  <p className="text-sm text-destructive">{errors.profile_photo.message}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="emergency_contact_name">{t('emergency_contact_name')}</Label>
                  <Input
                    id="emergency_contact_name"
                    disabled={isSubmitting}
                    {...register("emergency_contact_name")}
                  />
                  {errors.emergency_contact_name?.message ? (
                    <p className="text-sm text-destructive">{errors.emergency_contact_name.message}</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="emergency_contact_phone">{t('emergency_contact_phone')}</Label>
                  <Input
                    id="emergency_contact_phone"
                    disabled={isSubmitting}
                    {...register("emergency_contact_phone")}
                  />
                  {errors.emergency_contact_phone?.message ? (
                    <p className="text-sm text-destructive">{errors.emergency_contact_phone.message}</p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">{t('password')}</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  {...register("password")}
                />
                {errors.password?.message ? (
                  <p className="text-sm text-destructive">{errors.password.message}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">{t('confirm_password')}</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  {...register("confirmPassword")}
                />
                {errors.confirmPassword?.message ? (
                  <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
                ) : null}
              </div>

              {/* Turnstile verification widget */}
              <div className="py-2">
                <TurnstileWidget
                  onSuccess={(token) => {
                    setTurnstileToken(token);
                    setSubmitError(null);
                  }}
                  onExpire={() => setTurnstileToken(null)}
                  onError={() => {
                    setTurnstileToken(null);
                    setSubmitError("Security check failed to load. Please try again.");
                  }}
                />
              </div>

              {submitError ? (
                <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive font-medium">
                  {submitError}
                </p>
              ) : null}

              <Button
                type="submit"
                className="w-full rounded-full font-semibold transition-all duration-200 hover:shadow-md active:scale-[0.98]"
                disabled={isSubmitting || !turnstileToken}
              >
                {isSubmitting ? t('creating') : t('create_btn')}
              </Button>

              <Separator className="my-2" />

              <p className="text-center text-sm text-muted-foreground">
                {t('already_account')}{" "}
                <NextLink
                  href="/login"
                  className="font-medium text-tertiary dark:text-primary underline underline-offset-4 transition-colors duration-200 hover:text-primary"
                >
                  {t('login')}
                </NextLink>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
