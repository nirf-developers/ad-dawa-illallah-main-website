"use client";

import { useTranslations } from "next-intl";
import { CheckCircle2, MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import type { AcademicTerm } from "@/lib/api/academic-terms";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Panel } from "@/components/academics-admin/list-parts";
import { StatusBadge, type Tone } from "@/components/academics-admin/status-badge";
import { isoDate, useAcademicFormat } from "@/components/academics-admin/utils";

export type TermPhase = "current" | "upcoming" | "ongoing" | "ended";

export function termPhase(term: AcademicTerm, today = isoDate(new Date())): TermPhase {
  if (term.is_current) return "current";
  if (term.start_date > today) return "upcoming";
  if (term.end_date < today) return "ended";
  return "ongoing";
}

const phaseTone: Record<TermPhase, Tone> = {
  current: "success",
  upcoming: "info",
  ongoing: "primary",
  ended: "neutral",
};

export function AcademicTermTable({
  terms,
  onEdit,
  onSetCurrent,
  onDelete,
}: {
  terms: AcademicTerm[];
  onEdit: (term: AcademicTerm) => void;
  onSetCurrent: (term: AcademicTerm) => void;
  onDelete: (term: AcademicTerm) => void;
}) {
  const t = useTranslations("academicsAdmin");
  const f = useAcademicFormat();

  return (
    <Panel>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("terms.col_name")}</TableHead>
            <TableHead>{t("terms.col_dates")}</TableHead>
            <TableHead>{t("terms.col_status")}</TableHead>
            <TableHead className="w-12 text-right">
              <span className="sr-only">{t("common.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {terms.map((term) => {
            const phase = termPhase(term);
            return (
              <TableRow key={term.id}>
                <TableCell className="font-medium">{term.name}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{f.range(term.start_date, term.end_date)}</TableCell>
                <TableCell>
                  <StatusBadge tone={phaseTone[phase]}>{t(`terms.phase_${phase}`)}</StatusBadge>
                </TableCell>
                <TableCell className="text-right">
                  <PermissionGuard permission="ACADEMIC_TERM_MANAGE">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={t("common.actions_for", { name: term.name })}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => onEdit(term)}>
                          <Pencil aria-hidden /> {t("common.edit")}
                        </DropdownMenuItem>
                        {!term.is_current && (
                          <DropdownMenuItem onSelect={() => onSetCurrent(term)}>
                            <CheckCircle2 aria-hidden /> {t("terms.set_current")}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(term)}>
                          <Trash2 aria-hidden /> {t("common.delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </PermissionGuard>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Panel>
  );
}
