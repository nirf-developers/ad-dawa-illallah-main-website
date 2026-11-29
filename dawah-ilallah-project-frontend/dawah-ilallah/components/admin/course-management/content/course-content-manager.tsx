"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Clock, FileText, LayoutList, Pencil, Plus, Trash2, Video } from "lucide-react";
import { toast } from "sonner";

import type { CourseContent, CourseModule } from "@/lib/api/course-modules";
import { useCourseContentStore } from "@/store/course-content-store";
import { Link } from "@/i18n/navigation";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminPage } from "@/components/academics-admin/list-parts";
import { StatusBadge } from "@/components/academics-admin/status-badge";
import { apiErrorMessage } from "@/components/academics-admin/utils";
import { cn } from "@/lib/utils";
import { ModuleFormDialog } from "./module-form-dialog";
import { ContentFormDialog } from "./content-form-dialog";

export function CourseContentManager({ courseId }: { courseId: number }) {
  const t = useTranslations("academicsAdmin.content");
  const tc = useTranslations("academicsAdmin.common");
  const confirm = useConfirm();
  const modules = useCourseContentStore((s) => s.modules);
  const isLoading = useCourseContentStore((s) => s.isLoading);
  const fetchModules = useCourseContentStore((s) => s.fetchModules);
  const removeModule = useCourseContentStore((s) => s.removeModule);
  const removeContent = useCourseContentStore((s) => s.removeContent);

  const [moduleDialogOpen, setModuleDialogOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<CourseModule | null>(null);
  const [contentDialogOpen, setContentDialogOpen] = useState(false);
  const [currentModule, setCurrentModule] = useState<CourseModule | null>(null);
  const [editingContent, setEditingContent] = useState<CourseContent | null>(null);

  useEffect(() => {
    if (courseId) fetchModules(courseId);
  }, [courseId, fetchModules]);

  const lessonCount = (m: CourseModule) => m.contents?.length ?? m.contents_count ?? 0;
  const totalLessons = modules?.reduce((acc, m) => acc + lessonCount(m), 0) ?? 0;

  const openNewModule = () => {
    setEditingModule(null);
    setModuleDialogOpen(true);
  };

  const openContent = (module: CourseModule, content: CourseContent | null) => {
    setCurrentModule(module);
    setEditingContent(content);
    setContentDialogOpen(true);
  };

  const handleDeleteModule = async (module: CourseModule) => {
    const ok = await confirm({ title: t("delete_module_title", { name: module.title }), description: t("delete_module_body"), destructive: true });
    if (!ok) return;
    try {
      await removeModule(module.id);
      toast.success(t("toast_module_deleted"));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("error_delete")));
    }
  };

  const handleDeleteContent = async (module: CourseModule, content: CourseContent) => {
    const ok = await confirm({ title: t("delete_lesson_title", { name: content.title }), description: t("delete_lesson_body"), destructive: true });
    if (!ok) return;
    try {
      await removeContent(module.id, content.id);
      toast.success(t("toast_lesson_deleted"));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("error_delete")));
    }
  };

  const newModuleButton = (
    <PermissionGuard permission="COURSES_MANAGE">
      <Button onClick={openNewModule}>
        <Plus aria-hidden /> {t("new_module")}
      </Button>
    </PermissionGuard>
  );

  return (
    <AdminPage>
      <PageHeader
        title={t("title")}
        description={modules?.length ? t("summary", { modules: modules.length, lessons: totalLessons }) : t("description")}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/courses">{t("back_to_courses")}</Link>
            </Button>
            {newModuleButton}
          </>
        }
      />

      {isLoading && (!modules || modules.length === 0) ? (
        <div className="space-y-3" role="status" aria-label={tc("loading")}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      ) : !modules || modules.length === 0 ? (
        <StateView icon={LayoutList} title={t("empty_title")} description={t("empty_body")} actions={newModuleButton} />
      ) : (
        <Accordion type="multiple" className="space-y-3">
          {modules.map((module, index) => (
            <AccordionItem key={module.id} value={`module-${module.id}`} className="overflow-hidden rounded-lg border bg-card last:border-b">
              <div className="flex flex-wrap items-center gap-2 px-4 sm:flex-nowrap">
                <span className="tabular flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                  {index + 1}
                </span>
                <AccordionTrigger className="min-w-0 flex-1 py-4 text-sm font-semibold hover:no-underline">
                  <span className="truncate">{module.title}</span>
                </AccordionTrigger>
                <span className="tabular shrink-0 text-xs text-muted-foreground">{t("lessons", { count: lessonCount(module) })}</span>
                <PermissionGuard permission="COURSES_MANAGE">
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t("edit_module_aria", { name: module.title })}
                      onClick={() => {
                        setEditingModule(module);
                        setModuleDialogOpen(true);
                      }}
                    >
                      <Pencil />
                    </Button>
                    <Button size="icon-sm" variant="ghost" aria-label={t("delete_module_aria", { name: module.title })} onClick={() => handleDeleteModule(module)}>
                      <Trash2 />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openContent(module, null)}>
                      <Plus aria-hidden /> {t("add_lesson")}
                    </Button>
                  </div>
                </PermissionGuard>
              </div>

              <AccordionContent className="space-y-3 px-4 pb-4">
                {module.description ? <p className="text-sm text-muted-foreground">{module.description}</p> : null}
                {module.contents && module.contents.length > 0 ? (
                  <ul className="space-y-1.5">
                    {[...module.contents]
                      .sort((a, b) => a.order - b.order)
                      .map((content, ci) => (
                        <li key={content.id} className="flex items-center gap-3 rounded-md border bg-background px-3 py-2.5">
                          <span className="tabular w-5 shrink-0 text-right text-xs text-muted-foreground">{ci + 1}</span>
                          <span
                            className={cn(
                              "flex size-7 shrink-0 items-center justify-center rounded-md",
                              content.content_type === "video" ? "bg-info-soft text-info" : "bg-success-soft text-success"
                            )}
                            aria-hidden
                          >
                            {content.content_type === "video" ? <Video className="size-3.5" /> : <FileText className="size-3.5" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{content.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {content.content_type === "video" ? t("type_video") : t("type_text")}
                            </p>
                          </div>
                          {content.is_free ? (
                            <StatusBadge tone="success" dot={false}>
                              {t("free_preview")}
                            </StatusBadge>
                          ) : null}
                          {content.duration_minutes ? (
                            <span className="tabular hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex">
                              <Clock className="size-3" aria-hidden /> {t("minutes", { count: content.duration_minutes })}
                            </span>
                          ) : null}
                          <PermissionGuard permission="COURSES_MANAGE">
                            <div className="flex shrink-0 gap-1">
                              <Button size="icon-sm" variant="ghost" aria-label={t("edit_lesson_aria", { name: content.title })} onClick={() => openContent(module, content)}>
                                <Pencil />
                              </Button>
                              <Button size="icon-sm" variant="ghost" aria-label={t("delete_lesson_aria", { name: content.title })} onClick={() => handleDeleteContent(module, content)}>
                                <Trash2 />
                              </Button>
                            </div>
                          </PermissionGuard>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <div className="flex flex-col items-center gap-2 rounded-md border border-dashed py-6 text-center">
                    <p className="text-sm text-muted-foreground">{t("no_lessons")}</p>
                    <PermissionGuard permission="COURSES_MANAGE">
                      <Button size="sm" variant="outline" onClick={() => openContent(module, null)}>
                        <Plus aria-hidden /> {t("add_first_lesson")}
                      </Button>
                    </PermissionGuard>
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}

      <ModuleFormDialog open={moduleDialogOpen} onOpenChange={setModuleDialogOpen} courseId={courseId} moduleToEdit={editingModule} />
      {currentModule ? (
        <ContentFormDialog open={contentDialogOpen} onOpenChange={setContentDialogOpen} module={currentModule} contentToEdit={editingContent} />
      ) : null}
    </AdminPage>
  );
}
