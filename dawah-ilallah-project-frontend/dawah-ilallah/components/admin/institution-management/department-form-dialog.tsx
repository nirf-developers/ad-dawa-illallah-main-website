"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { errorMessage } from "@/components/gradebook/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createDepartment, updateDepartment, type Department } from "@/lib/api/institutions";
import { useInstitutionStore } from "@/store/institution-store";

interface DepartmentFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    department?: Department | null;
    institutionId?: number | null; // Optional now for global mode
    /** Only platform institution managers can choose another institution. */
    canPickInstitution?: boolean;
    mode: "create" | "edit";
}

interface FormData {
    name: string;
    code: string;
    description: string;
    is_active: boolean;
    institution: string;
}

type FormErrors = Partial<Record<keyof FormData, string>>;

export function DepartmentFormDialog({ open, onOpenChange, department, institutionId, mode, canPickInstitution = true }: DepartmentFormDialogProps) {
    const t = useTranslations("orgAdmin.departments");
    const tCommon = useTranslations("orgAdmin.common");
    const fetchDepartments = useInstitutionStore((state) => state.fetchDepartments);
    const institutions = useInstitutionStore((state) => state.institutions);
    const fetchInstitutions = useInstitutionStore((state) => state.fetchInstitutions);

    const [formData, setFormData] = useState<FormData>({ name: "", code: "", description: "", is_active: true, institution: "" });
    const [formErrors, setFormErrors] = useState<FormErrors>({});
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!open) return;
        if (canPickInstitution && institutions?.length === 0) fetchInstitutions();
        if (department && mode === "edit") {
            setFormData({
                name: department.name,
                code: department.code,
                description: department.description || "",
                is_active: department.is_active,
                institution: department.institution?.toString() || "",
            });
        } else {
            setFormData({ name: "", code: "", description: "", is_active: true, institution: institutionId?.toString() || "" });
        }
        setFormErrors({});
    }, [open, department, mode, institutionId, institutions?.length, fetchInstitutions, canPickInstitution]);

    const validateForm = (data: FormData): FormErrors => {
        const errors: FormErrors = {};
        if (!data.name?.trim()) errors.name = tCommon("error_required");
        if (!data.code?.trim()) errors.code = tCommon("error_required");
        if (!data.institution) errors.institution = canPickInstitution ? tCommon("error_required") : t("no_institution");
        return errors;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const errors = validateForm(formData);
        setFormErrors(errors);
        if (Object.keys(errors).length > 0) {
            if (errors.institution && !canPickInstitution) toast.error(errors.institution);
            return;
        }

        setSaving(true);
        try {
            const payload = { ...formData, institution: parseInt(formData.institution) };
            if (mode === "create") {
                await createDepartment(payload);
                toast.success(t("toast_created"));
            } else if (department) {
                await updateDepartment(department.id, payload);
                toast.success(t("toast_updated"));
            }
            await fetchDepartments(institutionId || undefined);
            onOpenChange(false);
        } catch (err: unknown) {
            toast.error(errorMessage(err, tCommon("toast_save_failed")));
        } finally {
            setSaving(false);
        }
    };

    const fieldError = (key: keyof FormData) =>
        formErrors[key] ? (
            <p id={`dept-${key}-error`} className="text-sm text-destructive">{formErrors[key]}</p>
        ) : null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} noValidate>
                    <DialogHeader>
                        <DialogTitle>{mode === "create" ? t("create_title") : t("edit_title")}</DialogTitle>
                        <DialogDescription>{t("form_description")}</DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4 py-4">
                        {canPickInstitution && (
                            <div className="space-y-2">
                                <Label htmlFor="dept-inst">{t("field_institution")} *</Label>
                                <Select
                                    value={formData.institution}
                                    onValueChange={(val) => setFormData({ ...formData, institution: val })}
                                    disabled={!!institutionId} // Disabled when the institution comes from context
                                >
                                    <SelectTrigger id="dept-inst" className="w-full" aria-invalid={!!formErrors.institution || undefined}>
                                        <SelectValue placeholder={t("select_institution")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {institutions?.map((inst) => (
                                            <SelectItem key={inst.id} value={inst.id.toString()}>
                                                {inst.name} ({inst.code})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {fieldError("institution")}
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label htmlFor="dept-name">{t("field_name")} *</Label>
                            <Input
                                id="dept-name"
                                value={formData.name}
                                aria-invalid={!!formErrors.name || undefined}
                                aria-describedby={formErrors.name ? "dept-name-error" : undefined}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder={t("name_placeholder")}
                            />
                            {fieldError("name")}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="dept-code">{t("field_code")} *</Label>
                            <Input
                                id="dept-code"
                                value={formData.code}
                                aria-invalid={!!formErrors.code || undefined}
                                aria-describedby={formErrors.code ? "dept-code-error" : undefined}
                                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                                placeholder={t("code_placeholder")}
                            />
                            {fieldError("code")}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="dept-desc">{t("field_description")}</Label>
                            <Textarea
                                id="dept-desc"
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                placeholder={t("description_placeholder")}
                            />
                        </div>

                        <div className="flex items-center gap-2 pt-2">
                            <Checkbox
                                id="dept-active"
                                checked={formData.is_active}
                                onCheckedChange={(checked) => setFormData({ ...formData, is_active: !!checked })}
                            />
                            <Label htmlFor="dept-active" className="text-sm font-medium leading-none">{t("field_active")}</Label>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{tCommon("cancel")}</Button>
                        <Button type="submit" disabled={saving} className="gap-2">
                            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                            {mode === "create" ? t("create_submit") : tCommon("save_changes")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
