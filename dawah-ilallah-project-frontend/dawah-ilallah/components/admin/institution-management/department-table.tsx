"use client";

import { useTranslations } from "next-intl";
import { Edit, Layers, MoreHorizontal, Trash2 } from "lucide-react";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Department } from "@/lib/api/institutions";
import { useInstitutionStore } from "@/store/institution-store";

interface DepartmentTableProps {
    onEdit: (dept: Department) => void;
    onDelete: (dept: Department) => void;
    showInstitution?: boolean;
}

export function DepartmentTable({ onEdit, onDelete, showInstitution = true }: DepartmentTableProps) {
    const t = useTranslations("orgAdmin.departments");
    const tCommon = useTranslations("orgAdmin.common");
    const departments = useInstitutionStore((state) => state.departments);
    const isLoading = useInstitutionStore((state) => state.deptIsLoading);
    const error = useInstitutionStore((state) => state.deptError);

    if (isLoading && departments?.length === 0) {
        return (
            <div className="space-y-2 p-4" role="status" aria-label={tCommon("loading")}>
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
        );
    }

    if (error && departments?.length === 0) {
        return (
            <div role="alert" className="p-12 text-center">
                <p className="font-medium text-destructive">{tCommon("load_error_title")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{tCommon("load_error_body")}</p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>{t("col_name")}</TableHead>
                        <TableHead>{t("col_code")}</TableHead>
                        {showInstitution && <TableHead>{t("col_institution")}</TableHead>}
                        <TableHead>{t("col_description")}</TableHead>
                        <TableHead>{tCommon("status")}</TableHead>
                        <TableHead className="text-right">{tCommon("actions")}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {departments?.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={showInstitution ? 6 : 5} className="py-12 text-center text-muted-foreground">
                                <div className="flex flex-col items-center gap-2">
                                    <Layers className="h-10 w-10 opacity-30" aria-hidden />
                                    <p className="font-medium text-foreground">{t("empty_title")}</p>
                                    <p className="text-sm">{t("empty_body")}</p>
                                </div>
                            </TableCell>
                        </TableRow>
                    ) : (
                        departments?.map((dept) => (
                            <TableRow key={dept.id}>
                                <TableCell className="font-medium">{dept.name}</TableCell>
                                <TableCell className="font-mono text-xs">{dept.code}</TableCell>
                                {showInstitution && <TableCell className="text-sm">{dept.institution_name || "—"}</TableCell>}
                                <TableCell className="max-w-[220px] truncate">
                                    {dept.description || <span className="text-xs italic text-muted-foreground">{t("no_description")}</span>}
                                </TableCell>
                                <TableCell>
                                    {dept.is_active ? (
                                        <Badge className="border-transparent bg-success-soft text-success">{tCommon("active")}</Badge>
                                    ) : (
                                        <Badge variant="secondary">{tCommon("inactive")}</Badge>
                                    )}
                                </TableCell>
                                <TableCell className="text-right">
                                    <PermissionGuard
                                        permission="DEPARTMENT_MANAGE"
                                        fallback={<span className="text-xs text-muted-foreground">—</span>}
                                    >
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" aria-label={tCommon("more_actions_for", { name: dept.name })}>
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem onClick={() => onEdit(dept)}>
                                                    <Edit className="mr-2 h-3 w-3" aria-hidden />
                                                    {tCommon("edit")}
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => onDelete(dept)} className="text-destructive focus:text-destructive">
                                                    <Trash2 className="mr-2 h-3 w-3 text-destructive" aria-hidden />
                                                    {tCommon("delete")}
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </PermissionGuard>
                                </TableCell>
                            </TableRow>
                        ))
                    )}
                </TableBody>
            </Table>
        </div>
    );
}
