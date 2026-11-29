"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, ArrowLeft, ChevronRight, Download, ExternalLink, FileQuestion, Inbox } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useFormCounts, useFormResponses, type FormResponse } from "@/lib/queries/org";
import {
  PageShell,
  PaginationBar,
  Panel,
  SearchInput,
  TableSkeleton,
  Toolbar,
  paginate,
  useDateFormat,
} from "@/components/org-admin/shared/kit";

type FormDef = { id: string; columns: string[]; dateColumns?: string[] };

const FORMS: FormDef[] = [
  { id: "mosque-course-registrations", columns: ["full_name_english", "mosque_name", "mobile_number", "profession", "district"] },
  { id: "quran-deen-course-registrations", columns: ["full_name_english", "mobile_number", "current_age", "district"] },
  {
    id: "program-registrations",
    columns: ["responsible_person_name", "responsible_person_number", "program_type", "program_probable_date", "district"],
    dateColumns: ["program_probable_date"],
  },
  { id: "al-itisam-registrations", columns: ["your_name", "mobile_number", "how_many_copies", "delivery_medium", "district"] },
  { id: "khutba-registrations", columns: ["mosque_responsible_person_name", "responsible_person_number", "mosque_name", "district"] },
];

const formKey = (id: string) => id.replace(/-/g, "_");
const HIDDEN = new Set(["id", "updated_at"]);
const PAGE_SIZE = 20;

export function FormResponsesDashboard() {
  const t = useTranslations("orgAdmin.forms");
  const [selected, setSelected] = useState<string | null>(null);
  const counts = useFormCounts(FORMS.map((f) => f.id));

  const form = FORMS.find((f) => f.id === selected);
  if (form) return <FormResponsesTable form={form} onBack={() => setSelected(null)} />;

  return (
    <PageShell>
      <PageHeader title={t("title")} description={t("description")} />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FORMS.map((f) => {
          const count = counts.data?.[f.id];
          return (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => setSelected(f.id)}
                className="group flex h-full w-full flex-col gap-3 rounded-xl border bg-card p-5 text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <Inbox className="size-5" aria-hidden />
                  </span>
                  {counts.isLoading ? (
                    <Skeleton className="h-7 w-12" />
                  ) : (
                    <span className="text-2xl font-semibold tabular-nums text-foreground">
                      {count === null || count === undefined ? "—" : count}
                    </span>
                  )}
                </div>
                <div>
                  <h2 className="font-semibold text-foreground">{t(`names.${formKey(f.id)}.title`)}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{t(`names.${formKey(f.id)}.description`)}</p>
                </div>
                <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary">
                  {t("view_responses")}
                  <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}

function useFieldLabel() {
  const t = useTranslations("orgAdmin.forms.fields");
  return (key: string) =>
    t.has(key) ? t(key) : key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

function useValueFormatter() {
  const t = useTranslations("orgAdmin.common");
  const dates = useDateFormat();
  return (key: string, value: unknown, dateOnly = false): string => {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value === "boolean") return value ? t("yes") : t("no");
    if (Array.isArray(value)) return value.join(", ");
    if (typeof value === "object") return JSON.stringify(value);
    if (key === "created_at") return dates.dateTime(String(value));
    if (dateOnly || key === "date_of_birth") return dates.date(String(value));
    return String(value);
  };
}

function FormResponsesTable({ form, onBack }: { form: FormDef; onBack: () => void }) {
  const t = useTranslations("orgAdmin.forms");
  const tCommon = useTranslations("orgAdmin.common");
  const label = useFieldLabel();
  const fmt = useValueFormatter();
  const { data, isLoading, isError, refetch, isFetching } = useFormResponses(form.id);

  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<FormResponse | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter((r) => {
      if (q && !Object.values(r).some((v) => v !== null && String(v).toLowerCase().includes(q))) return false;
      const created = r.created_at ? String(r.created_at).slice(0, 10) : "";
      if (from && created && created < from) return false;
      if (to && created && created > to) return false;
      return true;
    });
  }, [data, search, from, to]);

  const exportCsv = () => {
    const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r)))).filter((k) => k !== "updated_at");
    const esc = (v: unknown) => {
      const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [keys.map((k) => esc(label(k))).join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\r\n");
    // BOM so Excel opens Bengali text as UTF-8.
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${form.id}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = [...form.columns, "created_at"];
  const title = t(`names.${formKey(form.id)}.title`);

  return (
    <PageShell>
      <div className="space-y-2">
        <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 text-muted-foreground">
          <ArrowLeft aria-hidden className="rtl:rotate-180" />
          {t("back")}
        </Button>
        <PageHeader
          title={title}
          description={t(`names.${formKey(form.id)}.description`)}
          actions={
            <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
              <Download aria-hidden />
              {t("export_csv", { count: rows.length })}
            </Button>
          }
        />
      </div>

      <Toolbar className="sm:items-end">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder={t("search_placeholder")}
        />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <div className="space-y-1">
            <Label htmlFor="fr-from" className="text-xs text-muted-foreground">
              {t("from")}
            </Label>
            <Input id="fr-from" type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="sm:w-40" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="fr-to" className="text-xs text-muted-foreground">
              {t("to")}
            </Label>
            <Input id="fr-to" type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="sm:w-40" />
          </div>
        </div>
        {search || from || to ? (
          <Button variant="ghost" onClick={() => { setSearch(""); setFrom(""); setTo(""); }}>
            {tCommon("clear_filters")}
          </Button>
        ) : null}
      </Toolbar>

      <Panel>
        {isLoading ? (
          <TableSkeleton columns={columns.length} />
        ) : isError ? (
          <StateView
            icon={AlertTriangle}
            tone="danger"
            title={tCommon("load_error_title")}
            description={tCommon("load_error_body")}
            actions={<Button variant="outline" onClick={() => refetch()} disabled={isFetching}>{tCommon("retry")}</Button>}
          />
        ) : rows.length === 0 ? (
          <StateView
            icon={data?.length ? FileQuestion : Inbox}
            title={data?.length ? tCommon("no_matches_title") : t("empty_title")}
            description={data?.length ? tCommon("no_matches_body") : t("empty_body")}
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    {columns.map((c) => (
                      <TableHead key={c}>{label(c)}</TableHead>
                    ))}
                    <TableHead className="w-0"><span className="sr-only">{tCommon("actions")}</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginate(rows, page, PAGE_SIZE).map((r) => (
                    <TableRow key={r.id} className="cursor-pointer" onClick={() => setOpen(r)}>
                      {columns.map((c, i) => (
                        <TableCell key={c} className={i === 0 ? "font-medium" : "tabular-nums text-muted-foreground"}>
                          {fmt(c, r[c], form.dateColumns?.includes(c))}
                        </TableCell>
                      ))}
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpen(r);
                          }}
                        >
                          {t("view")}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {/* Mobile cards */}
            <ul className="divide-y md:hidden">
              {paginate(rows, page, PAGE_SIZE).map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setOpen(r)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{fmt(columns[0], r[columns[0]])}</p>
                      <p className="truncate text-sm tabular-nums text-muted-foreground">
                        {fmt(columns[1], r[columns[1]])} · {fmt("district", r.district)}
                      </p>
                      <p className="text-xs text-muted-foreground">{fmt("created_at", r.created_at)}</p>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <PaginationBar page={page} pageSize={PAGE_SIZE} total={rows.length} onPageChange={setPage} />
          </>
        )}
      </Panel>

      <Sheet open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{open ? fmt(columns[0], open[columns[0]]) : ""}</SheetTitle>
            <SheetDescription>
              {title} · {t("submitted_at", { date: fmt("created_at", open?.created_at) })}
            </SheetDescription>
          </SheetHeader>
          {open ? (
            <dl className="divide-y px-4 pb-6">
              {Object.entries(open)
                .filter(([k]) => !HIDDEN.has(k))
                .map(([k, v]) => {
                  const isUrl = typeof v === "string" && /^https?:\/\//.test(v);
                  return (
                    <div key={k} className="grid gap-1 py-2.5 sm:grid-cols-[10rem_1fr] sm:gap-3">
                      <dt className="text-xs font-medium text-muted-foreground">{label(k)}</dt>
                      <dd className="whitespace-pre-wrap break-words text-sm text-foreground">
                        {isUrl ? (
                          <a href={v as string} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">
                            {t("open_link")}
                            <ExternalLink className="size-3.5" aria-hidden />
                          </a>
                        ) : (
                          fmt(k, v, form.dateColumns?.includes(k))
                        )}
                      </dd>
                    </div>
                  );
                })}
            </dl>
          ) : null}
        </SheetContent>
      </Sheet>
    </PageShell>
  );
}
