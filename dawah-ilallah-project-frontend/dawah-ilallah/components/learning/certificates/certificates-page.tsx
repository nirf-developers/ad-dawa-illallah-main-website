"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Award, CircleAlert, Printer, RotateCcw } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useAuthStore } from "@/store/auth-store";
import { useMyCertificates } from "@/lib/queries/learning";
import type { Certificate } from "@/lib/api/learning";
import { CertificateSheet, formatDate } from "./certificate-sheet";
import { IssueCertificates } from "./issue-certificates";

function CertificateCard({ cert, onOpen }: { cert: Certificate; onOpen: () => void }) {
  const t = useTranslations("learning.certificates");
  const locale = useLocale();
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group flex h-full w-full flex-col gap-4 rounded-lg border bg-card p-4 text-left transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="flex size-10 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <Award className="size-5" aria-hidden />
          </span>
          {cert.is_revoked ? (
            <Badge variant="destructive">{t("revoked")}</Badge>
          ) : (
            <Badge variant="secondary" className="bg-success-soft text-success">
              {t("valid")}
            </Badge>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-semibold leading-snug text-foreground">{cert.course_title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{cert.institution_name}</p>
        </div>
        <dl className="flex items-end justify-between gap-2 text-xs text-muted-foreground">
          <div>
            <dt className="sr-only">{t("issued_on")}</dt>
            <dd className="tabular-nums">{formatDate(cert.issue_date, locale)}</dd>
          </div>
          <div className="text-right">
            <dt className="sr-only">{t("code")}</dt>
            <dd className="font-mono tracking-wider text-foreground">{cert.code}</dd>
          </div>
        </dl>
      </button>
    </li>
  );
}

function MyCertificates() {
  const t = useTranslations("learning.certificates");
  const { data, isPending, isError, refetch } = useMyCertificates();
  const [open, setOpen] = useState<Certificate | null>(null);

  if (isPending) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-44 w-full rounded-lg" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <StateView
        tone="danger"
        icon={CircleAlert}
        title={t("error_title")}
        description={t("error_body")}
        actions={
          <Button variant="outline" onClick={() => refetch()}>
            <RotateCcw aria-hidden />
            {t("retry")}
          </Button>
        }
      />
    );
  }
  if (!data.length) {
    return (
      <div className="rounded-lg border border-dashed bg-card">
        <StateView
          className="py-12"
          icon={Award}
          title={t("empty_title")}
          description={t("empty_body")}
          actions={
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("go_courses")}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.map((c) => (
          <CertificateCard key={c.id} cert={c} onOpen={() => setOpen(c)} />
        ))}
      </ul>
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
          <DialogHeader className="print:hidden">
            <DialogTitle>{open?.course_title}</DialogTitle>
            <DialogDescription>{t("preview_hint")}</DialogDescription>
          </DialogHeader>
          {open && <CertificateSheet certificate={open} />}
          <div className="flex justify-end print:hidden">
            <Button onClick={() => window.print()} disabled={open?.is_revoked}>
              <Printer aria-hidden />
              {t("print")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function CertificatesPage() {
  const t = useTranslations("learning.certificates");
  const canManage = useAuthStore((s) => s.hasPermission("CERTIFICATES_MANAGE"));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <PageHeader title={t("page_title")} description={canManage ? t("page_desc_staff") : t("page_desc")} />
      {canManage ? (
        <Tabs defaultValue="manage">
          <TabsList>
            <TabsTrigger value="manage">{t("tab_manage")}</TabsTrigger>
            <TabsTrigger value="mine">{t("tab_mine")}</TabsTrigger>
          </TabsList>
          <TabsContent value="manage" className="pt-4">
            <IssueCertificates />
          </TabsContent>
          <TabsContent value="mine" className="pt-4">
            <MyCertificates />
          </TabsContent>
        </Tabs>
      ) : (
        <MyCertificates />
      )}
    </div>
  );
}
