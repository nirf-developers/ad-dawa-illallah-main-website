"use client";

import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, Check, Clock, Loader2, TicketPercent, TriangleAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { StateView } from "@/components/app-shell/state-view";
import { RequireAuth } from "@/components/auth/require-auth";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { apiErrorMessage, validateCoupon, type CouponQuote, type EnrollmentRequest } from "@/lib/api/catalog";
import { useApply, useListing, usePaymentInstructions, useRequests } from "@/lib/queries/catalog";
import { formatBDT, formatDate } from "./format";
import { PaymentForm } from "./payment-form";
import { PaymentInstructionsPanel } from "./payment-instructions-panel";
import { PriceTag } from "./price-tag";

type Step = "batch" | "pay" | "done";

function Steps({ current }: { current: Step }) {
  const t = useTranslations("catalog.checkout");
  const order: Step[] = ["batch", "pay", "done"];
  const idx = order.indexOf(current);
  return (
    <ol className="flex items-center gap-2 text-sm" aria-label={t("steps_label")}>
      {order.map((s, i) => (
        <li key={s} className="flex items-center gap-2" aria-current={i === idx ? "step" : undefined}>
          <span
            className={cn(
              "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
              i < idx && "bg-success text-success-foreground",
              i === idx && "bg-primary text-primary-foreground",
              i > idx && "bg-muted text-muted-foreground"
            )}
          >
            {i < idx ? <Check className="size-3.5" aria-hidden /> : i + 1}
          </span>
          <span className={cn("hidden sm:inline", i === idx ? "font-medium" : "text-muted-foreground")}>{t(`step_${s}`)}</span>
          {i < order.length - 1 ? <span className="h-px w-6 bg-border sm:w-10" aria-hidden /> : null}
        </li>
      ))}
    </ol>
  );
}

function Inner({ slug }: { slug: string }) {
  const t = useTranslations("catalog.checkout");
  const tc = useTranslations("catalog.common");
  const locale = useLocale();
  const listingQ = useListing(slug);
  const requestsQ = useRequests({ mine: 1, listing: slug, status: "pending,approved", page_size: 5 });
  const instructionsQ = usePaymentInstructions();
  const apply = useApply();

  const [offering, setOffering] = useState<number | null>(null);
  const [coupon, setCoupon] = useState("");
  const [quote, setQuote] = useState<CouponQuote | null>(null);
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState("");
  const [created, setCreated] = useState<EnrollmentRequest | null>(null);
  const [paymentDone, setPaymentDone] = useState(false);

  const listing = listingQ.data;
  const open = useMemo(() => (listing?.batches ?? []).filter((b) => !b.is_full), [listing]);

  useEffect(() => {
    if (offering === null && open.length === 1) setOffering(open[0].id);
  }, [open, offering]);

  const existing = requestsQ.data?.results[0] ?? null;
  const request = created ?? existing;

  if (listingQ.isPending || requestsQ.isPending) {
    return (
      <div className="space-y-4" aria-busy>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (listingQ.isError || !listing) {
    return (
      <StateView
        icon={TriangleAlert}
        tone="danger"
        title={t("not_found_title")}
        description={t("not_found_body")}
        actions={<Button asChild variant="outline"><Link href="/course">{t("browse")}</Link></Button>}
      />
    );
  }

  const left = request ? Math.max(0, Number(request.amount_due) - Number(request.amount_paid)) : 0;
  const needsPayment = Boolean(request) && request!.payment_status !== "not_required" && request!.payment_status !== "verified" && request!.payment_status !== "submitted" && left > 0;
  const step: Step = !request ? "batch" : needsPayment && !paymentDone ? "pay" : "done";

  async function checkCoupon() {
    if (!coupon.trim()) return;
    setChecking(true);
    try {
      setQuote(await validateCoupon(slug, coupon.trim()));
    } catch (e) {
      setQuote({ valid: false, message: apiErrorMessage(e, t("coupon_failed")) });
    } finally {
      setChecking(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (offering === null) {
      toast.error(t("choose_batch_first"));
      return;
    }
    try {
      const req = await apply.mutateAsync({
        listing: slug,
        course_offering: offering,
        coupon_code: quote?.valid ? coupon.trim() : "",
        note: note.trim(),
      });
      setCreated(req);
      setPaymentDone(false);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("apply_failed")));
    }
  }

  const quoted = quote?.valid ? quote : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{t("enrolling_in")}</p>
          <h1 className="font-display text-2xl text-foreground md:text-3xl">{listing.title}</h1>
        </div>
        <Steps current={step} />
      </div>

      {step === "batch" ? (
        <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_22rem]">
          <div className="space-y-8">
            <fieldset>
              <legend className="mb-3 text-base font-semibold">{t("choose_batch")}</legend>
              {open.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">{t("no_open_batches")}</p>
              ) : (
                <div className="space-y-3">
                  {open.map((b) => (
                    <label
                      key={b.id}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                        offering === b.id ? "border-primary bg-accent/40" : "border-border hover:border-primary/40"
                      )}
                    >
                      <input
                        type="radio"
                        name="offering"
                        value={b.id}
                        checked={offering === b.id}
                        onChange={() => setOffering(b.id)}
                        className="mt-1 accent-primary"
                      />
                      <span className="flex-1">
                        <span className="block font-medium">
                          {b.term}
                          {b.section_code ? ` · ${b.section_code}` : ""}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">
                          {b.start_date ? t("starts", { date: formatDate(b.start_date, locale) }) : t("start_tbd")}
                          {` · ${tc(`mode.${b.mode}`)}`}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {b.seats_left === null ? t("seats_open") : t("seats_left", { count: b.seats_left })}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>

            {!listing.is_free ? (
              <div>
                <Label htmlFor="coupon" className="mb-1.5 flex items-center gap-1.5">
                  <TicketPercent className="size-4" aria-hidden />
                  {t("coupon")}
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="coupon"
                    value={coupon}
                    onChange={(e) => {
                      setCoupon(e.target.value.toUpperCase());
                      setQuote(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void checkCoupon();
                      }
                    }}
                    placeholder={t("coupon_placeholder")}
                    autoComplete="off"
                    className="max-w-xs uppercase"
                    aria-describedby="coupon-msg"
                  />
                  <Button type="button" variant="outline" onClick={checkCoupon} disabled={checking || !coupon.trim()}>
                    {checking ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                    {t("apply_coupon")}
                  </Button>
                </div>
                <p id="coupon-msg" role="status" className={cn("mt-1.5 text-sm", quote ? (quote.valid ? "text-success" : "text-destructive") : "sr-only")}>
                  {quote?.message}
                </p>
              </div>
            ) : null}

            <div>
              <Label htmlFor="note" className="mb-1.5 block">{t("note")}</Label>
              <Textarea id="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("note_placeholder")} />
            </div>
          </div>

          <aside className="h-fit space-y-4 rounded-2xl border border-border bg-card p-6 lg:sticky lg:top-28">
            <h2 className="font-semibold">{t("summary")}</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">{t("list_price")}</dt><dd><PriceTag listing={listing} /></dd></div>
              {quoted ? (
                <div className="flex justify-between text-success"><dt>{t("discount")}</dt><dd className="tabular-nums">−{formatBDT(quoted.discount, locale)}</dd></div>
              ) : null}
              <div className="flex justify-between border-t border-border pt-3 text-base font-semibold">
                <dt>{t("total")}</dt>
                <dd className="tabular-nums">
                  {listing.is_free ? tc("free") : formatBDT(quoted ? quoted.amount_due : listing.effective_price, locale)}
                </dd>
              </div>
            </dl>
            <p className="text-xs text-muted-foreground">
              {listing.is_free && !listing.requires_approval ? t("free_instant") : listing.is_free ? t("free_review") : t("pay_next")}
            </p>
            <Button type="submit" className="w-full" disabled={apply.isPending || open.length === 0}>
              {apply.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {listing.is_free ? (listing.requires_approval ? t("submit_application") : t("enroll_free")) : t("continue_to_payment")}
            </Button>
          </aside>
        </form>
      ) : null}

      {step === "pay" && request ? (
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
          <section aria-labelledby="pay-h" className="space-y-4">
            <h2 id="pay-h" className="text-base font-semibold">{t("pay_title")}</h2>
            <p className="text-sm text-muted-foreground">{t("pay_intro")}</p>
            {request.payment_status === "rejected" ? (
              <p role="alert" className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive">{t("payment_rejected")}</p>
            ) : null}
            <PaymentForm request={request} instructions={instructionsQ.data ?? []} onSubmitted={() => setPaymentDone(true)} />
          </section>
          <aside className="h-fit space-y-3 rounded-2xl border border-border bg-card p-6">
            <h2 className="font-semibold">{t("amount_to_pay")}</h2>
            <p className="text-3xl font-semibold tabular-nums">{formatBDT(left, locale)}</p>
            {Number(request.discount) > 0 ? (
              <p className="text-xs text-success">{t("discount_applied", { code: request.coupon_code, amount: formatBDT(request.discount, locale) })}</p>
            ) : null}
            <p className="text-xs text-muted-foreground">{t("no_online_payment")}</p>
          </aside>
        </div>
      ) : null}

      {step === "done" && request ? (
        <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-8 text-center">
          <span
            className={cn(
              "mx-auto mb-4 flex size-14 items-center justify-center rounded-full",
              request.status === "approved" ? "bg-success-soft text-success" : "bg-warning-soft text-warning"
            )}
          >
            {request.status === "approved" ? <BadgeCheck className="size-7" aria-hidden /> : <Clock className="size-7" aria-hidden />}
          </span>
          <h2 className="font-display text-2xl">
            {request.status === "approved" ? t("done_enrolled") : t("done_submitted")}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            {request.status === "approved"
              ? t("done_enrolled_body")
              : request.payment_status === "submitted"
                ? t("done_payment_review_body")
                : t("done_review_body")}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button asChild><Link href="/my-enrollments">{t("view_enrollments")}</Link></Button>
            {request.status === "approved" ? (
              <Button asChild variant="outline"><Link href="/course-content">{t("start_learning")}</Link></Button>
            ) : (
              <Button asChild variant="outline"><Link href="/course">{t("browse")}</Link></Button>
            )}
          </div>
        </div>
      ) : null}

      {step === "batch" && !listing.is_free ? (
        <section aria-labelledby="inst-h" className="border-t border-border pt-8">
          <h2 id="inst-h" className="mb-3 text-base font-semibold">{t("how_to_pay")}</h2>
          <p className="mb-4 text-sm text-muted-foreground">{t("how_to_pay_body")}</p>
          <PaymentInstructionsPanel instructions={instructionsQ.data ?? []} />
        </section>
      ) : null}
    </div>
  );
}

export function CheckoutFlow({ slug }: { slug: string }) {
  return (
    <RequireAuth>
      <Inner slug={slug} />
    </RequireAuth>
  );
}
