"use client";

import { useMemo, useState } from "react";
import { BookOpen, ExternalLink, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Link } from "@/i18n/navigation";
import { apiErrorMessage, type ManageListing } from "@/lib/api/catalog";
import { useDeleteListing, useManageListings } from "@/lib/queries/catalog";
import { formatBDT, formatNumber } from "../format";
import { ListingDialog } from "./listing-dialog";

function PriceCell({ l, locale, free }: { l: ManageListing; locale: string; free: string }) {
  if (l.is_free) return <span className="font-medium text-success">{free}</span>;
  const onSale = l.sale_price !== null && l.sale_price !== l.price;
  return (
    <span className="tabular-nums">
      {formatBDT(l.effective_price, locale)}
      {onSale ? <span className="ml-1.5 text-xs text-muted-foreground line-through">{formatBDT(l.price, locale)}</span> : null}
    </span>
  );
}

export function ListingsTab() {
  const t = useTranslations("catalog.manage.listings");
  const tm = useTranslations("catalog.manage");
  const locale = useLocale();
  const confirm = useConfirm();
  const q = useManageListings();
  const del = useDeleteListing();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<ManageListing | null>(null);
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    const all = q.data?.results ?? [];
    if (!s) return all;
    return all.filter((l) => [l.title, l.course_code, l.slug, l.headline].some((v) => v?.toLowerCase().includes(s)));
  }, [q.data, search]);

  const openDialog = (l: ManageListing | null) => {
    setEditing(l);
    setOpen(true);
    setNonce((n) => n + 1);
  };

  const remove = async (l: ManageListing) => {
    const ok = await confirm({ title: t("delete_title", { name: l.title }), description: t("delete_description"), destructive: true });
    if (!ok) return;
    try {
      await del.mutateAsync(l.id);
      toast.success(t("deleted"));
    } catch (err) {
      toast.error(apiErrorMessage(err, tm("delete_failed")));
    }
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("search")} aria-label={t("search")} />
        </div>
        <Button onClick={() => openDialog(null)}>
          <Plus className="size-4" />
          {t("new")}
        </Button>
      </div>

      {q.isLoading ? (
        <div className="grid gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : q.isError ? (
        <StateView
          icon={BookOpen}
          title={tm("load_failed")}
          actions={<Button variant="outline" onClick={() => q.refetch()}>{tm("retry")}</Button>}
        />
      ) : rows.length === 0 ? (
        <StateView
          icon={BookOpen}
          title={search ? t("no_match") : t("empty_title")}
          description={search ? undefined : t("empty_description")}
          actions={search ? undefined : <Button onClick={() => openDialog(null)}><Plus className="size-4" />{t("new")}</Button>}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("col_course")}</TableHead>
                <TableHead>{t("col_price")}</TableHead>
                <TableHead>{t("col_status")}</TableHead>
                <TableHead className="text-right">{t("col_pending")}</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">{tm("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="min-w-56">
                    <div className="flex items-center gap-1.5 font-medium">
                      {l.featured ? <Star className="size-3.5 fill-warning text-warning" aria-label={t("featured")} /> : null}
                      {l.title}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {l.course_code} · /{l.slug}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <PriceCell l={l} locale={locale} free={t("free")} />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant={l.is_published ? "default" : "secondary"}>{l.is_published ? t("published") : t("draft")}</Badge>
                      {!l.enrollment_open ? <Badge variant="outline">{t("closed")}</Badge> : null}
                      {l.requires_approval ? <Badge variant="outline">{t("approval")}</Badge> : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(l.pending_requests, locale)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {l.is_published ? (
                        <Button asChild variant="ghost" size="icon" aria-label={t("view_public")}>
                          <Link href={`/course/${l.slug}`} target="_blank">
                            <ExternalLink className="size-4" />
                          </Link>
                        </Button>
                      ) : null}
                      <Button variant="ghost" size="icon" aria-label={tm("edit_named", { name: l.title })} onClick={() => openDialog(l)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        aria-label={tm("delete_named", { name: l.title })}
                        onClick={() => remove(l)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <ListingDialog key={nonce} open={open} onOpenChange={setOpen} listing={editing} />
    </div>
  );
}
