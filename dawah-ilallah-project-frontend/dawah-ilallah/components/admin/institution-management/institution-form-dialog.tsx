"use client";

import { useState, useEffect } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea"
import { Institution, InstitutionType, createInstitution, updateInstitution } from "@/lib/api/institutions";
import { useInstitutionStore } from "@/store/institution-store";

interface InstitutionFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    institution?: Institution | null;
    mode: "create" | "edit";
}

interface FormData {
    name: string;
    code: string;
    type: InstitutionType;
    address: string;
    phone: string;
    email: string;
    website_url: string;
    parent_institution: string; // Using string for Select component
    is_active: boolean;
}

export function InstitutionFormDialog({ open, onOpenChange, institution, mode }: InstitutionFormDialogProps) {
    const upsertInstitution = useInstitutionStore((state) => state.upsertInstitution);
    const setError = useInstitutionStore((state) => state.setError);
    const setIsLoading = useInstitutionStore((state) => state.setIsLoading);
    const institutions = useInstitutionStore((state) => state.institutions);

    const [formData, setFormData] = useState<FormData>({
        name: "",
        code: "",
        type: "main",
        address: "",
        phone: "",
        email: "",
        website_url: "",
        parent_institution: "none",
        is_active: true,
    });

    const [formErrors, setFormErrors] = useState<Partial<Record<keyof FormData, string>>>({});

    useEffect(() => {
        if (open && institution && mode === "edit") {
            setFormData({
                name: institution.name,
                code: institution.code,
                type: institution.type,
                address: institution.address || "",
                phone: institution.phone || "",
                email: institution.email || "",
                website_url: institution.website_url || "",
                parent_institution: institution.parent_institution?.toString() || "none",
                is_active: institution.is_active,
            });
        } else if (open && mode === "create") {
            setFormData({
                name: "",
                code: "",
                type: "main",
                address: "",
                phone: "",
                email: "",
                website_url: "",
                parent_institution: "none",
                is_active: true,
            });
        }
        setFormErrors({});
    }, [open, institution, mode]);

    const validateForm = (data: FormData): Partial<Record<keyof FormData, string>> => {
        const errors: Partial<Record<keyof FormData, string>> = {};

        if (!data.name?.trim()) errors.name = "Name is required";
        if (!data.code?.trim()) errors.code = "Code is required";
        if (data.type !== "main" && data.parent_institution === "none") {
            errors.parent_institution = "Parent institution is required for branches/affiliates";
        }
        if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
            errors.email = "Invalid email format";
        }

        return errors;
    };

    const handleSubmit = async () => {
        const errors = validateForm(formData);
        if (Object.keys(errors).length > 0) {
            setFormErrors(errors);
            return;
        }

        setError(null);
        setIsLoading(true);
        try {
            const payload = {
                ...formData,
                parent_institution: formData.parent_institution === "none" ? null : parseInt(formData.parent_institution),
            };

            if (mode === "create") {
                const created = await createInstitution(payload);
                upsertInstitution(created);
            } else if (institution) {
                const updated = await updateInstitution(institution.id, payload);
                upsertInstitution(updated);
            }
            onOpenChange(false);
        } catch (e: any) {
            setError(e?.response?.data?.detail || e?.message || "Failed to save institution");
        } finally {
            setIsLoading(false);
        }
    };

    // Filter potential parents (exclude self and based on type)
    const potentialParents = (institutions || []).filter(inst => {
        if (mode === "edit" && inst?.id === institution?.id) return false;
        return inst?.type === "main"; // Usually branches belong to Main
    });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{mode === "create" ? "Create Institution" : "Edit Institution"}</DialogTitle>
                    <DialogDescription>
                        Enter the details of the institution. Fields marked with * are required.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-6 py-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="name">Name *</Label>
                            <Input
                                id="name"
                                value={formData.name}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="Educational Institution Name"
                            />
                            {formErrors.name && <p className="text-destructive text-sm">{formErrors.name}</p>}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="code">Code *</Label>
                            <Input
                                id="code"
                                value={formData.code}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, code: e.target.value })}
                                placeholder="INST-001"
                            />
                            {formErrors.code && <p className="text-destructive text-sm">{formErrors.code}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="type">Type *</Label>
                            <Select
                                value={formData.type}
                                onValueChange={(value: InstitutionType) => setFormData({ ...formData, type: value })}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="main">Main</SelectItem>
                                    <SelectItem value="branch">Branch</SelectItem>
                                    <SelectItem value="affiliate">Affiliate</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="parent">Parent Institution</Label>
                            <Select
                                value={formData.parent_institution}
                                onValueChange={(value) => setFormData({ ...formData, parent_institution: value })}
                                disabled={formData.type === "main"}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select parent" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    {potentialParents.map((inst) => (
                                        <SelectItem key={inst.id} value={inst.id.toString()}>
                                            {inst.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {formErrors.parent_institution && <p className="text-destructive text-sm">{formErrors.parent_institution}</p>}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="address">Address</Label>
                        <Textarea
                            id="address"
                            value={formData.address}
                            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData({ ...formData, address: e.target.value })}
                            placeholder="Complete physical address"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="phone">Phone</Label>
                            <Input
                                id="phone"
                                value={formData.phone}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, phone: e.target.value })}
                                placeholder="+1 234 567 890"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                value={formData.email}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, email: e.target.value })}
                                placeholder="contact@institution.com"
                            />
                            {formErrors.email && <p className="text-destructive text-sm">{formErrors.email}</p>}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="website">Website URL</Label>
                        <Input
                            id="website"
                            value={formData.website_url}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({ ...formData, website_url: e.target.value })}
                            placeholder="https://www.institution.com"
                        />
                    </div>

                    <div className="flex items-center space-x-2 pt-2">
                        <Checkbox
                            id="is_active"
                            checked={formData.is_active}
                            onCheckedChange={(checked) => setFormData({ ...formData, is_active: !!checked })}
                        />
                        <Label htmlFor="is_active" className="text-sm font-medium leading-none">
                            Institution is active
                        </Label>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button onClick={handleSubmit}>
                        {mode === "create" ? "Create Institution" : "Save Changes"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
