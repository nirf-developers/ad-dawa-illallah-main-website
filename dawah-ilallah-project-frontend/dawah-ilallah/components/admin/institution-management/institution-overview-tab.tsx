"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Calendar, Clock, GitBranch, Globe, Info, Mail, MapPin, Phone } from "lucide-react";

import type { Institution } from "@/lib/api/institutions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function Row({ label, children, last }: { label: string; children: React.ReactNode; last?: boolean }) {
    return (
        <div className={`flex items-center justify-between gap-3 ${last ? "" : "border-b pb-2"}`}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-right text-sm font-medium">{children}</dd>
        </div>
    );
}

function IconRow({ icon: Icon, label, children, last }: { icon: typeof Mail; label: string; children: React.ReactNode; last?: boolean }) {
    return (
        <div className={`flex items-start gap-4 ${last ? "" : "border-b pb-2"}`}>
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <div className="grid min-w-0 gap-0.5">
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
                <dd className="break-words text-sm">{children}</dd>
            </div>
        </div>
    );
}

export function InstitutionOverviewTab({ institution }: { institution: Institution | null }) {
    const t = useTranslations("orgAdmin.institutionDetail");
    const tInst = useTranslations("orgAdmin.institutions");
    const tCommon = useTranslations("orgAdmin.common");
    const format = useFormatter();
    if (!institution) return null;

    const formatDate = (value?: string) =>
        value
            ? format.dateTime(new Date(value), { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })
            : t("not_available");
    const missing = (text: string) => <span className="italic text-muted-foreground">{text}</span>;

    const typeLabel = tInst.has(`type.${institution.type}`) ? tInst(`type.${institution.type}`) : institution.type || t("unknown");

    return (
        <div className="grid grid-cols-1 gap-6 py-6 md:grid-cols-2">
            <Card className="shadow-sm">
                <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm font-medium">
                        <Info className="h-4 w-4 text-info" aria-hidden />
                        {t("basic_info")}
                    </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                    <dl className="grid gap-4">
                        <Row label={tInst("field_name")}>{institution.name || t("not_available")}</Row>
                        <Row label={tInst("field_code")}>
                            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{institution.code || t("not_available")}</code>
                        </Row>
                        <Row label={tInst("field_type")}>
                            <Badge variant={institution.type === "main" ? "default" : institution.type === "affiliate" ? "outline" : "secondary"}>{typeLabel}</Badge>
                        </Row>
                        <Row label={tCommon("status")} last>
                            {institution.is_active ? (
                                <Badge className="border-transparent bg-success-soft text-success">{tCommon("active")}</Badge>
                            ) : (
                                <Badge variant="secondary">{tCommon("inactive")}</Badge>
                            )}
                        </Row>
                    </dl>
                </CardContent>
            </Card>

            <Card className="shadow-sm">
                <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm font-medium">
                        <Phone className="h-4 w-4 text-success" aria-hidden />
                        {t("contact")}
                    </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                    <dl className="grid gap-4">
                        <IconRow icon={MapPin} label={tInst("field_address")}>
                            <span className="whitespace-pre-wrap">{institution.address || missing(t("no_address"))}</span>
                        </IconRow>
                        <IconRow icon={Mail} label={tInst("field_email")}>{institution.email || missing(t("no_email"))}</IconRow>
                        <IconRow icon={Phone} label={tInst("field_phone")}>
                            <span className="tabular-nums">{institution.phone || missing(t("no_phone"))}</span>
                        </IconRow>
                        <IconRow icon={Globe} label={tInst("field_website")} last>
                            {institution.website_url ? (
                                <a href={institution.website_url} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-4 hover:underline">
                                    {institution.website_url}
                                </a>
                            ) : (
                                missing(t("none"))
                            )}
                        </IconRow>
                    </dl>
                </CardContent>
            </Card>

            <Card className="shadow-sm">
                <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm font-medium">
                        <GitBranch className="h-4 w-4 text-primary" aria-hidden />
                        {t("hierarchy")}
                    </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                    <dl className="grid gap-4">
                        <Row label={tInst("field_parent")}>{institution.parent_institution_name || missing(tInst("parent_none"))}</Row>
                        <Row label={t("level")} last>{institution.type === "main" ? t("level_primary") : t("level_subordinate")}</Row>
                    </dl>
                </CardContent>
            </Card>

            <Card className="shadow-sm">
                <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm font-medium">
                        <Clock className="h-4 w-4 text-warning" aria-hidden />
                        {t("metadata")}
                    </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                    <dl className="grid gap-4">
                        <IconRow icon={Calendar} label={t("registered_on")}>{formatDate(institution.created_at)}</IconRow>
                        <IconRow icon={Clock} label={t("last_updated")} last>{formatDate(institution.updated_at)}</IconRow>
                    </dl>
                </CardContent>
            </Card>
        </div>
    );
}
