"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Award, CircleAlert, ShieldX } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { listCourseOfferings } from "@/lib/api/course-offerings";
import { useCertificateMutations, useEligibility } from "@/lib/queries/learning";
import type { EligibilityRow } from "@/lib/api/learning";
import { formatDate } from "./certificate-sheet";

function RevokeDialog({
  row,
  onClose,
  onConfirm,
  pending,
}: {
  row: EligibilityRow | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  pending: boolean;
}) {
  const t = useTranslations("learning.certificates");
  const [reason, setReason] = useState("");
  return (
    <Dialog
      open={!!row}
      onOpenChange={(v) => {
        if (!v) {
          setReason("");
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("revoke_title")}</DialogTitle>
          <DialogDescription>{t("revoke_body", { name: row?.student.full_name ?? "" })}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="revoke-reason">{t("revoke_reason")}</Label>
          <Input id="revoke-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button variant="destructive" disabled={pending} onClick={() => onConfirm(reason.trim())}>
            {t("revoke")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function IssueCertificates() {
  const t = useTranslations("learning.certificates");
  const locale = useLocale();
  const confirm = useConfirm();
  const [offeringId, setOfferingId] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [revoking, setRevoking] = useState<EligibilityRow | null>(null);

  const offerings = useQuery({
    queryKey: ["learning", "offerings-for-certs"],
    queryFn: () => listCourseOfferings({ page_size: 200, ordering: "-created_at" }),
  });
  const elig = useEligibility(offeringId);
  const { issue, revoke } = useCertificateMutations(offeringId);

  const rows = useMemo(() => elig.data?.results ?? [], [elig.data]);
  const issuable = rows.filter((r) => r.eligible && !(r.certificate && !r.certificate.is_revoked));
  const allIssuableSelected = issuable.length > 0 && issuable.every((r) => selected.has(r.enrollment));

  const toggle = (id: number, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const runIssue = async (ids: number[], force = false) => {
    if (!offeringId || !ids.length) return;
    if (force && !(await confirm({ title: t("force_title"), description: t("force_body") }))) return;
    issue.mutate(
      { course_offering: offeringId, enrollments: ids, force },
      {
        onSuccess: (res) => {
          toast.success(t("issued_toast", { count: res.issued.length }));
          if (res.skipped.length) toast.warning(t("skipped_toast", { count: res.skipped.length }));
          setSelected(new Set());
        },
        onError: () => toast.error(t("issue_error")),
      }
    );
  };

  const doRevoke = (reason: string) => {
    const cert = revoking?.certificate;
    if (!cert) return;
    revoke.mutate(
      { id: cert.id, reason },
      {
        onSuccess: () => {
          toast.success(t("revoked_toast"));
          setRevoking(null);
        },
        onError: () => toast.error(t("revoke_error")),
      }
    );
  };

  return (
    <div className="space-y-4">
      <div className="max-w-md space-y-2">
        <Label htmlFor="cert-offering">{t("choose_offering")}</Label>
        {offerings.isPending ? (
          <Skeleton className="h-9 w-full" />
        ) : (
          <Select
            value={offeringId ? String(offeringId) : undefined}
            onValueChange={(v) => {
              setOfferingId(Number(v));
              setSelected(new Set());
            }}
          >
            <SelectTrigger id="cert-offering" className="w-full">
              <SelectValue placeholder={t("choose_offering_ph")} />
            </SelectTrigger>
            <SelectContent>
              {(offerings.data?.results ?? []).map((o) => (
                <SelectItem key={o.id} value={String(o.id)}>
                  {[o.course_name ?? o.course_details?.title, o.section_code, o.academic_term_name].filter(Boolean).join(" · ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {!offeringId ? (
        <div className="rounded-lg border border-dashed bg-card">
          <StateView className="py-12" icon={Award} title={t("pick_title")} description={t("pick_body")} />
        </div>
      ) : elig.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      ) : elig.isError ? (
        <StateView
          tone="danger"
          icon={CircleAlert}
          title={t("error_title")}
          description={t("error_body")}
          actions={
            <Button variant="outline" onClick={() => elig.refetch()}>
              {t("retry")}
            </Button>
          }
        />
      ) : !rows.length ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{t("no_students")}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {t("eligible_count", { eligible: issuable.length, total: rows.length })}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={issue.isPending || !selected.size}
                onClick={() => runIssue([...selected], rows.some((r) => selected.has(r.enrollment) && !r.eligible))}
              >
                {t("issue_selected", { count: selected.size })}
              </Button>
              <Button size="sm" disabled={issue.isPending || !issuable.length} onClick={() => runIssue(issuable.map((r) => r.enrollment))}>
                <Award aria-hidden />
                {t("issue_all_eligible")}
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      aria-label={t("select_all")}
                      checked={allIssuableSelected}
                      onCheckedChange={(v) => setSelected(v === true ? new Set(issuable.map((r) => r.enrollment)) : new Set())}
                    />
                  </TableHead>
                  <TableHead>{t("col_student")}</TableHead>
                  <TableHead className="text-right">{t("col_completion")}</TableHead>
                  <TableHead>{t("col_result")}</TableHead>
                  <TableHead>{t("col_status")}</TableHead>
                  <TableHead className="text-right">{t("col_actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const issued = r.certificate && !r.certificate.is_revoked;
                  return (
                    <TableRow key={r.enrollment}>
                      <TableCell>
                        <Checkbox
                          aria-label={t("select_row", { name: r.student.full_name })}
                          disabled={!!issued}
                          checked={selected.has(r.enrollment)}
                          onCheckedChange={(v) => toggle(r.enrollment, v === true)}
                        />
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-foreground">{r.student.full_name}</p>
                        <p className="text-xs text-muted-foreground">@{r.student.username}</p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.completion_percent}%</TableCell>
                      <TableCell className="text-sm">
                        {r.result ? `${r.result.grade} · ${r.result.result_status}` : <span className="text-muted-foreground">-</span>}
                      </TableCell>
                      <TableCell>
                        {issued ? (
                          <span className="flex flex-col gap-0.5">
                            <Badge variant="secondary" className="w-fit bg-success-soft text-success">
                              {t("status_issued")}
                            </Badge>
                            <span className="font-mono text-xs text-muted-foreground">
                              {r.certificate?.code} · {formatDate(r.certificate!.issue_date, locale)}
                            </span>
                          </span>
                        ) : r.certificate?.is_revoked ? (
                          <Badge variant="destructive">{t("revoked")}</Badge>
                        ) : r.eligible ? (
                          <Badge variant="outline">{t("status_eligible")}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">{t(`reason_${r.reason}`)}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {issued ? (
                          <Button variant="ghost" size="sm" onClick={() => setRevoking(r)}>
                            <ShieldX aria-hidden />
                            {t("revoke")}
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={issue.isPending}
                            onClick={() => runIssue([r.enrollment], !r.eligible)}
                          >
                            {r.eligible ? t("issue") : t("issue_anyway")}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <RevokeDialog row={revoking} onClose={() => setRevoking(null)} onConfirm={doRevoke} pending={revoke.isPending} />
    </div>
  );
}
