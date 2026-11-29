"use client";

import { useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { parseMarkdown } from "@/lib/markdown";
import { useTranslations } from "next-intl";
import { Bold, Italic, List, Heading2, Link2, Eye, Pencil } from "lucide-react";

interface MarkdownEditorProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    minHeight?: string;
}

type Mode = "write" | "preview";

export function MarkdownEditor({ value, onChange, placeholder, minHeight = "160px" }: MarkdownEditorProps) {
    const t = useTranslations("gradebook.staffAssessments.editor");
    const [mode, setMode] = useState<Mode>("write");
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const wrapSelection = (before: string, after: string = before) => {
        const el = textareaRef.current;
        if (!el) return;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const selected = value.slice(start, end) || "text";
        const next = value.slice(0, start) + before + selected + after + value.slice(end);
        onChange(next);
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start + before.length, start + before.length + selected.length);
        });
    };

    const insertLinePrefix = (prefix: string) => {
        const el = textareaRef.current;
        if (!el) return;
        const start = el.selectionStart;
        const lineStart = value.lastIndexOf("\n", start - 1) + 1;
        const next = value.slice(0, lineStart) + prefix + value.slice(lineStart);
        onChange(next);
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start + prefix.length, start + prefix.length);
        });
    };

    type Format = "bold" | "italic" | "heading" | "bullet_list" | "link";
    const applyFormat = (kind: Format) => {
        if (kind === "bold") wrapSelection("**");
        else if (kind === "italic") wrapSelection("*");
        else if (kind === "heading") insertLinePrefix("## ");
        else if (kind === "bullet_list") insertLinePrefix("- ");
        else wrapSelection("[", "](https://)");
    };
    const toolbarButtons: { icon: typeof Bold; kind: Format }[] = [
        { icon: Bold, kind: "bold" },
        { icon: Italic, kind: "italic" },
        { icon: Heading2, kind: "heading" },
        { icon: List, kind: "bullet_list" },
        { icon: Link2, kind: "link" },
    ];

    return (
        <div className="rounded-lg border border-input overflow-hidden bg-background">
            <div className="flex items-center justify-between border-b border-border/60 bg-muted/30 px-2 py-1.5">
                <div className="flex items-center gap-0.5">
                    {mode === "write" &&
                        toolbarButtons.map(({ icon: Icon, kind }) => (
                            <button
                                key={kind}
                                type="button"
                                onClick={() => applyFormat(kind)}
                                title={t(kind)}
                                aria-label={t(kind)}
                                className="h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                            >
                                <Icon className="h-3.5 w-3.5" />
                            </button>
                        ))}
                </div>
                <div className="flex items-center gap-0.5 bg-background rounded-md border border-border/60 p-0.5">
                    <button
                        type="button"
                        onClick={() => setMode("write")}
                        aria-pressed={mode === "write"}
                        className={`flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded transition-colors ${mode === "write" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                            }`}
                    >
                        <Pencil className="h-3 w-3" /> {t("write")}
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode("preview")}
                        aria-pressed={mode === "preview"}
                        className={`flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded transition-colors ${mode === "preview" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                            }`}
                    >
                        <Eye className="h-3 w-3" /> {t("preview")}
                    </button>
                </div>
            </div>

            {mode === "write" ? (
                <Textarea
                    ref={textareaRef}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    className="border-0 rounded-none focus-visible:ring-0 resize-y font-mono text-sm"
                    style={{ minHeight }}
                />
            ) : (
                <div
                    className="p-4 text-sm overflow-y-auto"
                    style={{ minHeight }}
                    dangerouslySetInnerHTML={{
                        __html: value
                            ? parseMarkdown(value)
                            : `<p class="text-muted-foreground italic">${t("empty_preview")}</p>`,
                    }}
                />
            )}
        </div>
    );
}
