"use client";

import { useMemo } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { MoreHorizontal, Edit, Trash2, Building2, Layers, Info, ExternalLink } from "lucide-react";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useInstitutionStore } from "@/store/institution-store";
import { Institution } from "@/lib/api/institutions";
import { useRouter, useParams } from "next/navigation";

interface InstitutionTableProps {
    onEdit: (institution: Institution) => void;
    onDelete: (institution: Institution) => void;
}

export function InstitutionTable({ onEdit, onDelete }: InstitutionTableProps) {
    const institutions = useInstitutionStore((state) => state.institutions);
    const isLoading = useInstitutionStore((state) => state.isLoading);
    const error = useInstitutionStore((state) => state.error);
    const router = useRouter();
    const params = useParams();
    const locale = params.locale as string;

    const getTypeBadge = (type: string) => {
        switch (type) {
            case "Main":
                return <Badge className="bg-blue-600 hover:bg-blue-700">Main</Badge>;
            case "Branch":
                return <Badge variant="secondary">Branch</Badge>;
            case "Affiliate":
                return <Badge variant="outline">Affiliate</Badge>;
            default:
                return <Badge variant="secondary">{type}</Badge>;
        }
    };

    if (isLoading && institutions?.length === 0) {
        return (
            <div className="border rounded-lg overflow-hidden">
                <div className="p-12 text-center text-muted-foreground flex flex-col items-center gap-2">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                    Loading institutions...
                </div>
            </div>
        );
    }

    if (error && institutions?.length === 0) {
        return (
            <div className="border rounded-lg overflow-hidden">
                <div className="p-12 text-center text-destructive">{error}</div>
            </div>
        );
    }

    return (
        <div className="border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Institution Name</TableHead>
                            <TableHead>Code</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Parent</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {institutions?.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                                    <div className="flex flex-col items-center gap-2">
                                        <Building2 className="w-12 h-12 opacity-20" />
                                        <p>No institutions found</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : (
                            institutions?.map((inst) => (
                                <TableRow key={inst.id}>
                                    <TableCell className="font-medium">
                                        <button
                                            onClick={() => router.push(`/${locale}/institutions/${inst?.id}`)}
                                            className="flex flex-col text-left hover:text-blue-600 transition-colors group"
                                        >
                                            <span className="flex items-center gap-1.5">
                                                {inst?.name}
                                                <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                                            </span>
                                            {inst?.email && <span className="text-xs text-muted-foreground font-normal">{inst?.email}</span>}
                                        </button>
                                    </TableCell>
                                    <TableCell>{inst.code}</TableCell>
                                    <TableCell>{getTypeBadge(inst.type)}</TableCell>
                                    <TableCell>
                                        {inst.parent_institution_name || (
                                            <span className="text-muted-foreground text-xs">None</span>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        {inst.is_active ? (
                                            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white border-transparent">
                                                Active
                                            </Badge>
                                        ) : (
                                            <Badge variant="secondary">Inactive</Badge>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon">
                                                    <MoreHorizontal className="w-4 h-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <PermissionGuard permission="INSTITUTION_MANAGE">
                                                    <DropdownMenuItem
                                                        onClick={() => router.push(`/${locale}/institutions/${inst?.id}`)}
                                                    >
                                                        <Info className="w-3 h-3 mr-2" />
                                                        View Details
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => onEdit(inst)}>
                                                        <Edit className="w-3 h-3 mr-2" />
                                                        Edit
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onClick={() => router.push(`/${locale}/institutions/${inst?.id}/departments`)}
                                                    >
                                                        <Layers className="w-3 h-3 mr-2" />
                                                        View Departments
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onClick={() => onDelete(inst)}
                                                        className="text-destructive"
                                                    >
                                                        <Trash2 className="w-3 h-3 mr-2 text-destructive" />
                                                        Delete
                                                    </DropdownMenuItem>
                                                </PermissionGuard>
                                                <PermissionGuard permission="INSTITUTION_MANAGE" fallback={
                                                    <DropdownMenuItem disabled>No Actions Available</DropdownMenuItem>
                                                } />
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
