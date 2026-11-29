"use client";

import { useEffect, useId, useState } from "react";
import { Loader2, Search, UserRound, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  PAYMENT_METHODS,
  apiErrorMessage,
  searchStudents,
  type PaymentMethod,
  type StudentMini,
} from "@/lib/api/catalog";
import { useListing, useListings, useRecordPayment } from "@/lib/queries/catalog";
import { fieldErrors } from "./errors";
import { fromLocalInput } from "./format";

const NONE = "__none__";

/** Walk-in payment entered by staff: verified immediately and (when fully paid) enrols the student. */
export function RecordPaymentDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("catalog.record");
  const tm = useTranslations("catalog.methods");
  const uid = useId();
  const record = useRecordPayment();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StudentMini[]>([]);
  const [searching, setSearching] = useState(false);
  const [student, setStudent] = useState<StudentMini | null>(null);
  const [listingSlug, setListingSlug] = useState(NONE);
  const [offering, setOffering] = useState(NONE);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const listings = useListings({ page_size: 100 }, );
  const detail = useListing(listingSlug === NONE ? null : listingSlug);

  useEffect(() => {
    if (!open) return;
    setQuery(""); setResults([]); setStudent(null); setListingSlug(NONE); setOffering(NONE);
    setMethod("cash"); setAmount(""); setReference(""); setPaidAt(""); setNote(""); setErrors({});
  }, [open]);

  useEffect(() => {
    if (!open || student || query.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const id = window.setTimeout(async () => {
      try {
        setResults(await searchStudents(query.trim()));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => window.clearTimeout(id);
  }, [query, student, open]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!student) next.student = t("student_required");
    if (!(Number(amount) > 0)) next.amount = t("amount_required");
    if (method !== "cash" && !reference.trim()) next.reference = t("reference_required");
    if (listingSlug !== NONE && offering === NONE) next.course_offering = t("batch_required");
    setErrors(next);
    if (Object.keys(next).length) return;

    try {
      await record.mutateAsync({
        student: student!.id,
        method,
        amount: Number(amount).toFixed(2),
        reference: reference.trim(),
        paid_at: fromLocalInput(paidAt),
        note: note.trim(),
        ...(listingSlug !== NONE ? { listing: listingSlug, course_offering: Number(offering) } : {}),
      });
      toast.success(t("recorded"));
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(apiErrorMessage(err, t("failed")));
    }
  }

  const err = (k: string) =>
    errors[k] ? <p id={`${uid}-${k}-err`} role="alert" className="mt-1 text-xs text-destructive">{errors[k]}</p> : null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !record.isPending && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>

          <div>
            <Label htmlFor={`${uid}-student`}>{t("student")}</Label>
            {student ? (
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
                <span className="flex items-center gap-2 text-sm">
                  <UserRound className="size-4 text-muted-foreground" aria-hidden />
                  <span className="font-medium">{student.full_name || student.username}</span>
                  <span className="text-muted-foreground">{student.phone || student.email}</span>
                </span>
                <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={t("change_student")} onClick={() => setStudent(null)}>
                  <X className="size-4" aria-hidden />
                </Button>
              </div>
            ) : (
              <div className="relative mt-1.5">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  id={`${uid}-student`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("student_placeholder")}
                  autoComplete="off"
                  className="pl-9"
                  aria-invalid={errors.student ? true : undefined}
                />
                {query.trim().length >= 2 ? (
                  <ul role="listbox" aria-label={t("student_results")} className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-border bg-popover text-sm shadow-sm">
                    {searching ? (
                      <li className="px-3 py-2 text-muted-foreground">{t("searching")}</li>
                    ) : results.length === 0 ? (
                      <li className="px-3 py-2 text-muted-foreground">{t("no_students")}</li>
                    ) : (
                      results.map((s) => (
                        <li key={s.id} role="option" aria-selected={false}>
                          <button
                            type="button"
                            onClick={() => { setStudent(s); setQuery(""); }}
                            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-start hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                          >
                            <span className="font-medium">{s.full_name || s.username}</span>
                            <span className="text-xs text-muted-foreground">{s.phone || s.email}</span>
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                ) : null}
              </div>
            )}
            {err("student")}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>{t("course")}</Label>
              <Select value={listingSlug} onValueChange={(v) => { setListingSlug(v); setOffering(NONE); }}>
                <SelectTrigger className="mt-1.5 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("no_course")}</SelectItem>
                  {(listings.data?.results ?? []).map((l) => <SelectItem key={l.slug} value={l.slug}>{l.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("batch")}</Label>
              <Select value={offering} onValueChange={setOffering} disabled={listingSlug === NONE || detail.isPending}>
                <SelectTrigger className="mt-1.5 w-full" aria-invalid={errors.course_offering ? true : undefined}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("choose_batch")}</SelectItem>
                  {(detail.data?.batches ?? []).map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>{b.term}{b.section_code ? ` · ${b.section_code}` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {err("course_offering")}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>{t("method")}</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
                <SelectTrigger className="mt-1.5 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{tm(m)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={`${uid}-amount`}>{t("amount")}</Label>
              <Input id={`${uid}-amount`} type="number" min="0" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1.5 tabular-nums" aria-invalid={errors.amount ? true : undefined} />
              {err("amount")}
            </div>
            <div>
              <Label htmlFor={`${uid}-ref`}>{method === "cash" ? t("reference_optional") : t("reference")}</Label>
              <Input id={`${uid}-ref`} value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" className="mt-1.5" aria-invalid={errors.reference ? true : undefined} />
              {err("reference")}
            </div>
            <div>
              <Label htmlFor={`${uid}-paid`}>{t("paid_at")}</Label>
              <Input id={`${uid}-paid`} type="datetime-local" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} className="mt-1.5" />
            </div>
          </div>

          <div>
            <Label htmlFor={`${uid}-note`}>{t("note")}</Label>
            <Textarea id={`${uid}-note`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1.5" />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={record.isPending}>{t("cancel")}</Button>
            <Button type="submit" disabled={record.isPending}>
              {record.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
