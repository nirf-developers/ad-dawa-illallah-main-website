"use client";

import { useState, useEffect } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { Plus, Search, Building2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useInstitutionStore } from "@/store/institution-store";
import { InstitutionTable } from "./institution-table";
import { InstitutionFormDialog } from "./institution-form-dialog";
import { deleteInstitution, Institution } from "@/lib/api/institutions";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export function InstitutionManagementClient() {
    const fetchInstitutions = useInstitutionStore((state) => state.fetchInstitutions);
    const setSearchQuery = useInstitutionStore((state) => state.setSearchQuery);
    const searchQuery = useInstitutionStore((state) => state.searchQuery);
    const removeInstitution = useInstitutionStore((state) => state.removeInstitution);
    const setError = useInstitutionStore((state) => state.setError);
    const setIsLoading = useInstitutionStore((state) => state.setIsLoading);
    const isLoading = useInstitutionStore((state) => state.isLoading);

    const [showFormDialog, setShowFormDialog] = useState(false);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [formMode, setFormMode] = useState<"create" | "edit">("create");
    const [selectedInstitution, setSelectedInstitution] = useState<Institution | null>(null);

    useEffect(() => {
        fetchInstitutions();
    }, [fetchInstitutions]);

    const handleCreate = () => {
        setSelectedInstitution(null);
        setFormMode("create");
        setShowFormDialog(true);
    };

    const handleEdit = (institution: Institution) => {
        setSelectedInstitution(institution);
        setFormMode("edit");
        setShowFormDialog(true);
    };

    const handleDeleteClick = (institution: Institution) => {
        setSelectedInstitution(institution);
        setShowDeleteDialog(true);
    };

    const confirmDelete = async () => {
        if (!selectedInstitution) return;
        setIsLoading(true);
        try {
            await deleteInstitution(selectedInstitution.id);
            removeInstitution(selectedInstitution.id);
            setShowDeleteDialog(false);
        } catch (e: any) {
            setError(e?.message || "Failed to delete institution");
        } finally {
            setIsLoading(false);
        }
    };

    const onSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchQuery(e.target.value);
        // Debounce search
        const timeoutId = setTimeout(() => {
            fetchInstitutions();
        }, 500);
        return () => clearTimeout(timeoutId);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-card p-4 rounded-xl border shadow-sm">
                <div className="relative w-full sm:w-80">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Search institutions..."
                        className="pl-9 h-10 border-muted-foreground/20 focus:border-primary"
                        value={searchQuery}
                        onChange={onSearchChange}
                    />
                </div>
                <PermissionGuard permission="INSTITUTION_MANAGE">
                    <Button onClick={handleCreate} className="w-full sm:w-auto h-10 px-6 font-medium transition-all hover:shadow-md">
                        <Plus className="w-4 h-4 mr-2" />
                        Create Institution
                    </Button>
                </PermissionGuard>
            </div>

            <InstitutionTable
                onEdit={handleEdit}
                onDelete={handleDeleteClick}
            />

            <InstitutionFormDialog
                open={showFormDialog}
                onOpenChange={setShowFormDialog}
                institution={selectedInstitution}
                mode={formMode}
            />

            <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Confirm Deletion</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete <strong>{selectedInstitution?.name}</strong>?
                            This action cannot be undone and may affect related data like departments.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
                            Cancel
                        </Button>
                        <Button
                            onClick={confirmDelete}
                            variant="destructive"
                            className="bg-red-600 hover:bg-red-700"
                        >
                            Delete Institution
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
