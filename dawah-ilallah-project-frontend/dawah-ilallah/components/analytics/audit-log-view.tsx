"use client";

import { Fragment, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronLeft, ChevronRight, Download, ScrollText, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { exportAuditLogs, type AuditLogEntry, type AuditLogParams } from "@/lib/api/analytics";
import { useAuditLogFacets, useAuditLogs } from "@/lib/queries/analytics";
import { cn } from "@/lib/utils";
import { LoadError, TableSkeleton, useFmt } from "@/components/portal/shared";

const PAGE_SIZE = 25;
const ALL = "all";

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function isPair(v: unknown): v is [unknown, unknown] {
  return Array.isArray(v) && v.length === 2;
}

function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Renders `changes`: [old, new] pairs as a before/after diff, anything else as plain values. */
function Changes({ changes }: { changes: Record<string, unknown> }) {
  const t = useTranslations("portal.audit");
  const entries = Object.entries(changes ?? {});
  if (!entries.length) return <p className="text-sm text-muted-foreground">{t("no_details")}</p>;
  return (
    <dl className="grid gap-2 text-sm sm:grid-cols-[minmax(8rem,auto)_1fr]">
      {entries.map(([key, value]) => (
        <Fragment key={key}>
          <dt className="font-mono text-xs text-muted-foreground sm:pt-0.5">{key}</dt>
          <dd className="min-w-0 break-words">
            {isPair(value) ? (
              <span className="flex flex-wrap items-center gap-2">
                <del className="rounded bg-destructive-soft px-1.5 py-0.5 text-destructive">{show(value[0])}</del>
                <span aria-hidden>→</span>
                <span className="sr-only">{t("changed_to")}</span>
                <ins className="rounded bg-success-soft px-1.5 py-0.5 no-underline text-success">{show(value[1])}</ins>
              </span>
            ) : (
              <span>{show(value)}</span>
            )}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

function Row({ entry, open, onToggle }: { entry: AuditLogEntry; open: boolean; onToggle: () => void }) {
  const t = useTranslations("portal.audit");
  const f = useFmt();
  const detailId = `audit-detail-${entry.id}`;
  return (
    <>
      <TableRow className={cn(open && "bg-muted/40")}>
        <TableCell className="tabular whitespace-nowrap text-muted-foreground">{f.dateTime(entry.created_at)}</TableCell>
        <TableCell className="font-medium">
          {entry.actor ? entry.actor.name : <span className="font-normal text-muted-foreground">{t("system")}</span>}
        </TableCell>
        <TableCell>
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{entry.action}</code>
        </TableCell>
        <TableCell className="max-w-xs truncate" title={entry.summary}>
          {entry.summary || "—"}
        </TableCell>
        <TableCell className="hidden text-muted-foreground lg:table-cell">
          {entry.target_type ? `${entry.target_type}${entry.target_id ? ` #${entry.target_id}` : ""}` : "—"}
        </TableCell>
        <TableCell className="text-right">
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={detailId}
            aria-label={t(open ? "hide_details" : "show_details", { action: entry.action })}
          >
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
          </Button>
        </TableCell>
      </TableRow>
      {open && (
        <TableRow id={detailId} className="bg-muted/40 hover:bg-muted/40">
          <TableCell colSpan={6} className="space-y-3 px-4 py-4 whitespace-normal">
            <Changes changes={entry.changes} />
            <p className="tabular text-xs text-muted-foreground">
              {[entry.ip_address && t("ip", { ip: entry.ip_address }), entry.institution?.name, f.dateTime(entry.created_at)]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

export function AuditLogView() {
  const t = useTranslations("portal.audit");
  const f = useFmt();
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<string>(ALL);
  const [targetType, setTargetType] = useState<string>(ALL);
  const [actor, setActor] = useState<string>(ALL);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  const debouncedSearch = useDebounced(search);
  const filters: AuditLogParams = {
    search: debouncedSearch.trim() || undefined,
    action: action === ALL ? undefined : action,
    target_type: targetType === ALL ? undefined : targetType,
    actor: actor === ALL ? undefined : Number(actor),
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  };
  const { data, isPending, isError, refetch, isFetching } = useAuditLogs({ ...filters, page, page_size: PAGE_SIZE });
  const { data: facets } = useAuditLogFacets();

  const filtered = Object.values(filters).some((v) => v !== undefined);
  const setFilter = (fn: () => void) => {
    fn();
    setPage(1);
    setOpenId(null);
  };
  const clear = () =>
    setFilter(() => {
      setSearch("");
      setAction(ALL);
      setTargetType(ALL);
      setActor(ALL);
      setDateFrom("");
      setDateTo("");
    });

  const onExport = async () => {
    setExporting(true);
    try {
      await exportAuditLogs(filters);
    } catch {
      toast.error(t("export_failed"));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button variant="outline" onClick={onExport} disabled={exporting || !data?.count}>
            <Download className="size-4" aria-hidden />
            {exporting ? t("exporting") : t("export_csv")}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search" aria-label={t("filters")}>
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(e) => setFilter(() => setSearch(e.target.value))}
            placeholder={t("search_placeholder")}
            aria-label={t("search_placeholder")}
            className="pl-9"
          />
        </div>
        <Select value={action} onValueChange={(v) => setFilter(() => setAction(v))}>
          <SelectTrigger aria-label={t("filter_action")} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("all_actions")}</SelectItem>
            {facets?.action_prefixes.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
            {facets?.actions.map((a) => (
              <SelectItem key={a} value={a}>
                {a}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={actor} onValueChange={(v) => setFilter(() => setActor(v))}>
          <SelectTrigger aria-label={t("filter_actor")} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("all_actors")}</SelectItem>
            {facets?.actors.map((a) => (
              <SelectItem key={a.id} value={String(a.id)}>
                {a.name} ({f.num(a.count)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={targetType} onValueChange={(v) => setFilter(() => setTargetType(v))}>
          <SelectTrigger aria-label={t("filter_target")} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("all_targets")}</SelectItem>
            {facets?.target_types.map((x) => (
              <SelectItem key={x} value={x}>
                {x}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Label htmlFor="audit-from" className="shrink-0 text-xs text-muted-foreground">
            {t("from")}
          </Label>
          <Input id="audit-from" type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setFilter(() => setDateFrom(e.target.value))} />
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="audit-to" className="shrink-0 text-xs text-muted-foreground">
            {t("to")}
          </Label>
          <Input id="audit-to" type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setFilter(() => setDateTo(e.target.value))} />
        </div>
        {filtered && (
          <div className="flex items-center">
            <Button variant="ghost" size="sm" onClick={clear}>
              {t("clear_filters")}
            </Button>
          </div>
        )}
      </div>

      {isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : isPending ? (
        <TableSkeleton rows={10} />
      ) : data.results.length === 0 ? (
        <StateView
          icon={ScrollText}
          title={filtered ? t("no_match_title") : t("empty_title")}
          description={filtered ? t("no_match_body") : t("empty_body")}
          actions={
            filtered ? (
              <Button variant="outline" onClick={clear}>
                {t("clear_filters")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section aria-busy={isFetching} className="space-y-3">
          <div className={cn("overflow-x-auto rounded-lg border transition-opacity", isFetching && "opacity-70")}>
            <Table>
              <caption className="sr-only">{t("table_caption")}</caption>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("col_when")}</TableHead>
                  <TableHead>{t("col_actor")}</TableHead>
                  <TableHead>{t("col_action")}</TableHead>
                  <TableHead>{t("col_summary")}</TableHead>
                  <TableHead className="hidden lg:table-cell">{t("col_target")}</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">{t("col_details")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.results.map((e) => (
                  <Row key={e.id} entry={e} open={openId === e.id} onToggle={() => setOpenId((id) => (id === e.id ? null : e.id))} />
                ))}
              </TableBody>
            </Table>
          </div>
          <nav aria-label={t("pagination")} className="flex items-center justify-between gap-3">
            <p className="tabular text-sm text-muted-foreground">
              {t("page_of", { page: data.page, total: Math.max(data.total_pages, 1), count: data.count })}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                {t("previous")}
              </Button>
              <Button variant="outline" size="sm" disabled={page >= data.total_pages} onClick={() => setPage((p) => p + 1)}>
                {t("next")}
                <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
              </Button>
            </div>
          </nav>
        </section>
      )}
    </div>
  );
}
