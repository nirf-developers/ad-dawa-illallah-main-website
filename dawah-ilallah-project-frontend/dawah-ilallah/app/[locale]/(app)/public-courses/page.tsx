"use client";

import React, { useState, useEffect } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { apiClient } from "@/lib/api-client";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Loader2,
  BookOpen,
  Eye,
  EyeOff,
  Filter,
  GraduationCap,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { CloudinaryUpload } from "@/components/ui/cloudinary-upload";
import { LegacyCatalogNotice } from "@/components/catalog/manage/legacy-notice";

interface PublicCourseItem {
  id: number;
  title: string;
  description: string;
  thumbnail_url: string;
  category: string;
  level: string;
  duration: string;
  syllabus: string;
  is_published: boolean;
  order: number;
  created_at: string;
  updated_at: string;
}

const LEVELS = [
  { value: "all", label: "All Levels" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const CATEGORIES = [
  "Islamic Studies",
  "Quran",
  "Arabic",
  "Fiqh",
  "Aqeedah",
  "Seerah",
  "Tafseer",
  "Hadith",
  "Character Development",
  "Family",
  "Youth",
  "Other",
];

export default function PublicCoursesManagementPage() {
  const [courses, setCourses] = useState<PublicCourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Dialog
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [selectedCourse, setSelectedCourse] = useState<PublicCourseItem | null>(null);

  // Form fields
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [category, setCategory] = useState("Islamic Studies");
  const [level, setLevel] = useState("all");
  const [duration, setDuration] = useState("");
  const [syllabus, setSyllabus] = useState("");
  const [order, setOrder] = useState(0);
  const [isPublished, setIsPublished] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Delete dialog
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [courseToDelete, setCourseToDelete] = useState<PublicCourseItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCourses = async () => {
    setLoading(true);
    try {
      const response = await apiClient.get("/public-courses/");
      const data = response.data;
      setCourses(Array.isArray(data) ? data : data.results || []);
    } catch (error: any) {
      console.error("Failed to fetch public courses:", error);
      toast.error("Failed to load public courses.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const filteredCourses = courses.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(search.toLowerCase()));
    const matchesCategory =
      categoryFilter === "all" || item.category === categoryFilter;
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "published" && item.is_published) ||
      (statusFilter === "draft" && !item.is_published);
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setThumbnailUrl("");
    setCategory("Islamic Studies");
    setLevel("all");
    setDuration("");
    setSyllabus("");
    setOrder(0);
    setIsPublished(false);
  };

  const handleOpenCreate = () => {
    setFormMode("create");
    setSelectedCourse(null);
    resetForm();
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item: PublicCourseItem) => {
    setFormMode("edit");
    setSelectedCourse(item);
    setTitle(item.title);
    setDescription(item.description || "");
    setThumbnailUrl(item.thumbnail_url || "");
    setCategory(item.category || "Islamic Studies");
    setLevel(item.level || "all");
    setDuration(item.duration || "");
    setSyllabus(item.syllabus || "");
    setOrder(item.order ?? 0);
    setIsPublished(item.is_published);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Title is required.");
      return;
    }
    setSubmitting(true);
    const payload = {
      title,
      description,
      thumbnail_url: thumbnailUrl || null,
      category,
      level,
      duration,
      syllabus,
      order,
      is_published: isPublished,
    };
    try {
      if (formMode === "create") {
        await apiClient.post("/public-courses/", payload);
        toast.success("Course created successfully.");
      } else {
        if (!selectedCourse) return;
        await apiClient.put(`/public-courses/${selectedCourse.id}/`, payload);
        toast.success("Course updated successfully.");
      }
      setIsFormOpen(false);
      fetchCourses();
    } catch (error: any) {
      console.error("Failed to save public course:", error);
      toast.error(error?.response?.data?.detail || "Failed to save course.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!courseToDelete) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/public-courses/${courseToDelete.id}/`);
      toast.success("Course deleted successfully.");
      setIsDeleteOpen(false);
      fetchCourses();
    } catch {
      toast.error("Failed to delete course.");
    } finally {
      setDeleting(false);
      setCourseToDelete(null);
    }
  };

  const handleTogglePublish = async (item: PublicCourseItem) => {
    try {
      await apiClient.patch(`/public-courses/${item.id}/`, {
        is_published: !item.is_published,
      });
      toast.success(
        `Course ${!item.is_published ? "published" : "moved to drafts"}.`
      );
      fetchCourses();
    } catch {
      toast.error("Failed to update status.");
    }
  };

  const levelLabel = (val: string) =>
    LEVELS.find((l) => l.value === val)?.label ?? val;

  return (
    <PermissionGuard
      permission="CONTENT_MANAGE"
      fallback={<Forbidden />}
    >
      <div className="space-y-6 p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border pb-5">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <GraduationCap className="h-8 w-8 text-primary" />
              Public Courses
            </h1>
            <p className="text-muted-foreground mt-1">
              Manage the courses displayed on the public landing page. These are independent from
              the academic course catalog.
            </p>
          </div>
          <Button
            onClick={handleOpenCreate}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md"
          >
            <Plus className="h-5 w-5 mr-2" />
            Add Course
          </Button>
        </div>

        <LegacyCatalogNotice />

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-card p-4 rounded-xl border border-border">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by title or description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-background border-border"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4 w-full md:w-auto justify-end">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[180px] bg-background border-border">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px] bg-background border-border">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="flex flex-col justify-center items-center py-20 gap-4">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-muted-foreground font-medium">Loading courses…</p>
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="flex flex-col justify-center items-center py-20 text-center bg-card rounded-xl border border-border p-6">
            <BookOpen className="h-16 w-16 text-muted-foreground/50 mb-4" />
            <h3 className="text-xl font-bold text-foreground">No Courses Found</h3>
            <p className="text-muted-foreground max-w-md mt-1">
              No courses match your search. Click "Add Course" to create the first one.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((item) => (
              <div
                key={item.id}
                className="bg-card rounded-xl border border-border overflow-hidden flex flex-col hover:shadow-lg transition-all duration-300"
              >
                {/* Thumbnail */}
                <div className="relative h-48 bg-muted overflow-hidden flex items-center justify-center">
                  {item.thumbnail_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.thumbnail_url}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <GraduationCap className="h-12 w-12 text-muted-foreground/30" />
                  )}
                  {item.category && (
                    <span className="absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 bg-black/60 text-white rounded backdrop-blur-sm">
                      {item.category}
                    </span>
                  )}
                  {item.is_published ? (
                    <span className="absolute top-3 right-3 text-xs font-semibold px-2.5 py-1 bg-green-500 text-white rounded shadow flex items-center gap-1">
                      <Eye className="h-3 w-3" /> Published
                    </span>
                  ) : (
                    <span className="absolute top-3 right-3 text-xs font-semibold px-2.5 py-1 bg-gray-500 text-white rounded shadow flex items-center gap-1">
                      <EyeOff className="h-3 w-3" /> Draft
                    </span>
                  )}
                </div>

                {/* Body */}
                <div className="p-5 flex-grow flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-0.5 rounded">
                        {levelLabel(item.level)}
                      </span>
                      {item.duration && (
                        <span className="text-xs text-muted-foreground">{item.duration}</span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-foreground mt-1 line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-3 leading-relaxed">
                      {item.description || "No description provided."}
                    </p>
                  </div>

                  <div className="flex justify-between items-center mt-6 pt-4 border-t border-border">
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleTogglePublish(item)}
                        title={item.is_published ? "Move to Drafts" : "Publish"}
                        className="border-border text-foreground hover:bg-muted"
                      >
                        {item.is_published ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEdit(item)}
                        className="border-border text-foreground hover:bg-muted"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        setCourseToDelete(item);
                        setIsDeleteOpen(true);
                      }}
                      className="bg-destructive/10 hover:bg-destructive text-destructive hover:text-destructive-foreground"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create / Edit Dialog */}
        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
          <DialogContent className="max-w-2xl bg-card border border-border max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-primary" />
                {formMode === "create" ? "Add Public Course" : "Edit Public Course"}
              </DialogTitle>
              <DialogDescription>
                {formMode === "create"
                  ? "Create a new course card for the public landing page."
                  : "Update this course's details."}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleFormSubmit} className="space-y-4 py-2">
              {/* Title */}
              <div className="space-y-1">
                <label className="text-sm font-semibold text-foreground">
                  Title <span className="text-destructive">*</span>
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Fundamentals of Islamic Studies"
                  required
                  className="bg-background border-border"
                />
              </div>

              {/* Category + Level */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">Category</label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger className="bg-background border-border">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">Level</label>
                  <Select value={level} onValueChange={setLevel}>
                    <SelectTrigger className="bg-background border-border">
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                    <SelectContent>
                      {LEVELS.map((l) => (
                        <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Duration + Order */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">
                    Duration
                  </label>
                  <Input
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="e.g. 12 Weeks / Self-paced"
                    className="bg-background border-border"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">
                    Display Order
                  </label>
                  <Input
                    type="number"
                    value={order}
                    onChange={(e) => setOrder(Number(e.target.value))}
                    min={0}
                    className="bg-background border-border"
                  />
                </div>
              </div>

              {/* Thumbnail */}
              <CloudinaryUpload
                value={thumbnailUrl}
                onChange={setThumbnailUrl}
                label="Course Thumbnail"
                purpose="public_course_thumbnail"
              />

              {/* Description */}
              <div className="space-y-1">
                <label className="text-sm font-semibold text-foreground">Description</label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief description shown on the course card…"
                  rows={4}
                  className="bg-background border-border resize-none"
                />
              </div>

              {/* Syllabus */}
              <div className="space-y-1">
                <label className="text-sm font-semibold text-foreground">
                  Syllabus <span className="text-muted-foreground font-normal">(optional)</span>
                </label>
                <Textarea
                  value={syllabus}
                  onChange={(e) => setSyllabus(e.target.value)}
                  placeholder="Topics, modules, week-by-week breakdown…"
                  rows={4}
                  className="bg-background border-border resize-none"
                />
              </div>

              {/* Publish */}
              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="public_course_publish"
                  checked={isPublished}
                  onCheckedChange={(checked) => setIsPublished(checked === true)}
                />
                <label
                  htmlFor="public_course_publish"
                  className="text-sm font-medium leading-none cursor-pointer text-foreground"
                >
                  Publish immediately (visible on the landing page)
                </label>
              </div>

              <DialogFooter className="pt-4 border-t border-border mt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsFormOpen(false)}
                  disabled={submitting}
                  className="border-border text-foreground hover:bg-muted"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md"
                >
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {formMode === "create" ? "Create Course" : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Dialog */}
        <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
          <DialogContent className="bg-card border border-border">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-destructive">
                Delete Course
              </DialogTitle>
              <DialogDescription className="mt-2 text-muted-foreground">
                Are you sure you want to delete{" "}
                <strong>{courseToDelete?.title}</strong>? This action cannot be
                undone and will remove it from the landing page immediately.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="pt-4 border-t border-border mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDeleteOpen(false)}
                disabled={deleting}
                className="border-border text-foreground hover:bg-muted"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteConfirm}
                disabled={deleting}
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground font-semibold shadow-md"
              >
                {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete Course
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PermissionGuard>
  );
}
